import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let connexion: Promise<SQLiteDatabase> | null = null;

/**
 * Corps des tables du leve foncier, separe du CREATE pour pouvoir recreer
 * une table a l'identique pendant une reprise de schema.
 */
const CORPS_TABLES: Record<string, string> = {
  parcelle: `(
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL,
      commune TEXT NOT NULL DEFAULT '',
      douar TEXT NOT NULL DEFAULT '',
      nature_juridique TEXT NOT NULL DEFAULT '',
      usage TEXT NOT NULL DEFAULT '',
      mode_acquisition TEXT NOT NULL DEFAULT '',
      coutumier INTEGER NOT NULL DEFAULT 0,
      superficie_declaree_m2 REAL,
      conflit INTEGER NOT NULL DEFAULT 0,
      conflit_cause TEXT NOT NULL DEFAULT '',
      observations TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'brouillon',
      cree_le TEXT NOT NULL,
      modifie_le TEXT NOT NULL,
      -- Suivi de l'envoi au serveur. Un dossier est à envoyer tant que
      -- modifie_le est postérieur à envoye_le, ou qu'envoye_le est vide.
      envoye_le TEXT,
      sync_erreur TEXT NOT NULL DEFAULT ''
    )`,
  proprietaire: `(
      id TEXT PRIMARY KEY,
      parcelle_id TEXT NOT NULL REFERENCES parcelle (id) ON DELETE CASCADE,
      nom TEXT NOT NULL DEFAULT '',
      prenom TEXT NOT NULL DEFAULT '',
      cin TEXT NOT NULL DEFAULT '',
      telephone TEXT NOT NULL DEFAULT '',
      qualite TEXT NOT NULL DEFAULT 'proprietaire',
      quote_part TEXT NOT NULL DEFAULT '',
      cree_le TEXT NOT NULL,
      modifie_le TEXT NOT NULL
    )`,
  borne: `(
      id TEXT PRIMARY KEY,
      parcelle_id TEXT NOT NULL REFERENCES parcelle (id) ON DELETE CASCADE,
      ordre INTEGER NOT NULL,
      nom TEXT NOT NULL,
      nature TEXT NOT NULL DEFAULT '',
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      hauteur_m REAL,
      methode TEXT NOT NULL,
      qualite_fix INTEGER,
      satellites INTEGER,
      hdop REAL,
      precision_m REAL,
      precision_mesuree INTEGER NOT NULL DEFAULT 0,
      nombre_epoques INTEGER NOT NULL DEFAULT 1,
      ecart_type_m REAL,
      donnees_gnss TEXT,
      borne_source_id TEXT,
      limite_nature TEXT NOT NULL DEFAULT '',
      limite_obstacles TEXT NOT NULL DEFAULT '',
      voisin_type TEXT NOT NULL DEFAULT '',
      voisin_nom TEXT NOT NULL DEFAULT '',
      observations TEXT NOT NULL DEFAULT '',
      leve_le TEXT NOT NULL,
      modifie_le TEXT NOT NULL
    )`,
};

async function migrerBase(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    -- Les deux tables de l'ancienne file de synchronisation (releves_locaux,
    -- operations_synchronisation) sont abandonnées : l'envoi se fait
    -- désormais par dossier complet, suivi par parcelle.envoye_le. Elles
    -- n'ont jamais servi au levé foncier, donc rien n'est perdu.
    DROP TABLE IF EXISTS operations_synchronisation;
    DROP TABLE IF EXISTS releves_locaux;

    -- Levé foncier : 3 tables (voir src/types/foncier.ts).
    CREATE TABLE IF NOT EXISTS parcelle ${CORPS_TABLES.parcelle};
    CREATE TABLE IF NOT EXISTS proprietaire ${CORPS_TABLES.proprietaire};
    CREATE TABLE IF NOT EXISTS borne ${CORPS_TABLES.borne};
  `);
  await ajouterColonnesManquantes(db);
  await reprendreSchema(db);
  // Apres la reprise seulement : reconstruire une table supprime ses index.
  await db.execAsync(INDEX);
}

const INDEX = `
  CREATE INDEX IF NOT EXISTS borne_parcelle_idx ON borne (parcelle_id, ordre);
  CREATE INDEX IF NOT EXISTS borne_voisin_idx ON borne (voisin_nom);
  CREATE INDEX IF NOT EXISTS proprietaire_parcelle_idx ON proprietaire (parcelle_id);
  CREATE INDEX IF NOT EXISTS proprietaire_cin_idx ON proprietaire (cin);
  CREATE INDEX IF NOT EXISTS proprietaire_nom_idx ON proprietaire (nom);
  CREATE INDEX IF NOT EXISTS parcelle_envoi_idx ON parcelle (envoye_le, modifie_le);
`;

/**
 * Colonnes ajoutées après la première version : CREATE TABLE IF NOT EXISTS
 * ne les ajoute pas aux bases déjà installées sur un téléphone.
 */
const COLONNES_AJOUTEES: { table: string; colonne: string; definition: string }[] = [
  { table: 'borne', colonne: 'limite_obstacles', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'borne', colonne: 'borne_source_id', definition: 'TEXT' },
  { table: 'parcelle', colonne: 'envoye_le', definition: 'TEXT' },
  { table: 'parcelle', colonne: 'sync_erreur', definition: "TEXT NOT NULL DEFAULT ''" },
];

async function colonnes(db: SQLiteDatabase, table: string) {
  const lignes = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return lignes.map((l) => l.name);
}

async function ajouterColonnesManquantes(db: SQLiteDatabase) {
  for (const { table, colonne, definition } of COLONNES_AJOUTEES) {
    const presentes = await colonnes(db, table);
    if (!presentes.length || presentes.includes(colonne)) continue;
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${colonne} ${definition}`);
  }
}

/**
 * Le questionnaire a été ramené à l'essentiel : les colonnes abandonnées
 * doivent disparaître des bases déjà installées.
 *
 * `temoin` est une colonne de l'ancienne version : sa présence déclenche la
 * reprise. `renommees` traite les colonnes qui ont changé de nom.
 */
const TABLES_A_REPRENDRE: {
  table: string;
  temoin: string;
  renommees?: Record<string, string>;
}[] = [
  { table: 'parcelle', temoin: 'lieu_dit', renommees: { douar: 'douar_quartier' } },
  { table: 'proprietaire', temoin: 'situation_familiale' },
  { table: 'borne', temoin: 'voisin_reference' },
];

/**
 * Reconstruit une table pour en retirer des colonnes, selon la procédure
 * recommandée par SQLite : table neuve, recopie, suppression, renommage.
 *
 * Deux pièges évités ici. Les clés étrangères doivent être coupées, sinon
 * supprimer `parcelle` efface en cascade bornes et propriétaires. Et le
 * renommage doit rester « legacy », sinon SQLite réécrit les références des
 * tables enfants vers le nom temporaire.
 */
async function reprendreSchema(db: SQLiteDatabase) {
  for (const { table, temoin, renommees } of TABLES_A_REPRENDRE) {
    const anciennes = await colonnes(db, table);
    if (!anciennes.includes(temoin)) continue;

    const corps = CORPS_TABLES[table];
    await db.execAsync('PRAGMA foreign_keys = OFF; PRAGMA legacy_alter_table = ON;');
    const [{ foreign_keys: actives }] = await db.getAllAsync<{ foreign_keys: number }>(
      'PRAGMA foreign_keys',
    );
    // Sans cette garantie, la reprise détruirait des données : on s'abstient.
    if (actives) continue;

    await db.withTransactionAsync(async () => {
      await db.execAsync(`CREATE TABLE ${table}_neuve ${corps}`);
      const neuves = await colonnes(db, `${table}_neuve`);
      const source = (c: string) => (renommees?.[c] && anciennes.includes(renommees[c]) ? renommees[c] : c);
      const reprises = neuves.filter((c) => anciennes.includes(source(c)));
      await db.execAsync(
        `INSERT INTO ${table}_neuve (${reprises.join(', ')})`
        + ` SELECT ${reprises.map(source).join(', ')} FROM ${table}`,
      );
      await db.execAsync(`DROP TABLE ${table}`);
      await db.execAsync(`ALTER TABLE ${table}_neuve RENAME TO ${table}`);
    });
    await db.execAsync('PRAGMA legacy_alter_table = OFF; PRAGMA foreign_keys = ON;');
  }
}

export async function obtenirBaseLocale() {
  if (!connexion) {
    connexion = openDatabaseAsync('foncier_terrain.db').then(async (db) => {
      await migrerBase(db);
      return db;
    });
  }
  return connexion;
}
