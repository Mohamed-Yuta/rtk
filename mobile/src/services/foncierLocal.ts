// Accès aux 3 tables locales du levé foncier : parcelle, proprietaire, borne.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { obtenirBaseLocale } from './baseLocale';
import type { Borne, DonneesGnssBorne, MethodeLeve, Parcelle, Proprietaire, StatutParcelle } from '../types/foncier';

/** Identifiant stable (UUID v4), le même servira à la synchronisation. */
export function nouvelIdentifiant() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const maintenant = () => new Date().toISOString();

// ---------------------------------------------------------------------
// Parcelle
// ---------------------------------------------------------------------

type LigneParcelle = {
  id: string; reference: string; commune: string; douar: string;
  nature_juridique: string; usage: string; mode_acquisition: string;
  coutumier: number; superficie_declaree_m2: number | null;
  conflit: number; conflit_cause: string; observations: string;
  statut: StatutParcelle; cree_le: string; modifie_le: string;
  envoye_le: string | null; sync_erreur: string;
};

function versParcelle(l: LigneParcelle): Parcelle {
  return {
    id: l.id, reference: l.reference, commune: l.commune, douar: l.douar,
    natureJuridique: l.nature_juridique, usage: l.usage, modeAcquisition: l.mode_acquisition,
    coutumier: l.coutumier === 1, superficieDeclareeM2: l.superficie_declaree_m2,
    conflit: l.conflit === 1, conflitCause: l.conflit_cause, observations: l.observations,
    statut: l.statut, creeLe: l.cree_le, modifieLe: l.modifie_le,
  };
}

export type ResumeParcelle = Parcelle & {
  /** Dernier envoi réussi au serveur, null si le dossier n'est jamais parti. */
  envoyeLe: string | null;
  /** Motif du dernier refus du serveur, vide s'il n'y en a pas eu. */
  syncErreur: string;
  nombreBornes: number;
  nombreProprietaires: number;
  /** Limites dont le voisin ou les obstacles sont renseignés. */
  limitesRenseignees: number;
  /** Limites attendues : autant que de bornes dès que le contour peut fermer. */
  limitesAttendues: number;
};

/** Les 3 étapes d'un dossier, pour la barre d'avancement. */
export type EtapesDossier = { contour: boolean; voisins: boolean; enquete: boolean };

export function etapesDossier(p: ResumeParcelle): EtapesDossier {
  return {
    contour: p.nombreBornes >= 3,
    voisins: p.limitesAttendues > 0 && p.limitesRenseignees >= p.limitesAttendues,
    // L'enquête tient en trois réponses et au moins un ayant droit.
    enquete: Boolean(p.natureJuridique && p.usage) && p.nombreProprietaires > 0,
  };
}

export function avancementDossier(p: ResumeParcelle) {
  const etapes = etapesDossier(p);
  const faites = Object.values(etapes).filter(Boolean).length;
  return { etapes, faites, total: 3, complet: faites === 3 };
}

const CHAMPS_RESUME = `
      (SELECT count(*) FROM borne b WHERE b.parcelle_id = p.id) AS nombre_bornes,
      (SELECT count(*) FROM proprietaire o WHERE o.parcelle_id = p.id) AS nombre_proprietaires,
      (SELECT count(*) FROM borne b WHERE b.parcelle_id = p.id
         AND (b.voisin_type <> '' OR b.voisin_nom <> '' OR b.limite_obstacles <> '')) AS limites_renseignees`;

type LigneResume = LigneParcelle & {
  nombre_bornes: number; nombre_proprietaires: number; limites_renseignees: number;
};

function versResume(l: LigneResume): ResumeParcelle {
  return {
    ...versParcelle(l),
    envoyeLe: l.envoye_le,
    syncErreur: l.sync_erreur ?? '',
    nombreBornes: l.nombre_bornes,
    nombreProprietaires: l.nombre_proprietaires,
    limitesRenseignees: l.limites_renseignees,
    limitesAttendues: l.nombre_bornes >= 3 ? l.nombre_bornes : 0,
  };
}

export async function listerParcelles(): Promise<ResumeParcelle[]> {
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<LigneResume>(
    `SELECT p.*, ${CHAMPS_RESUME} FROM parcelle p ORDER BY p.modifie_le DESC`,
  );
  return lignes.map(versResume);
}

export async function obtenirResumeParcelle(id: string): Promise<ResumeParcelle | null> {
  const db = await obtenirBaseLocale();
  const ligne = await db.getFirstAsync<LigneResume>(
    `SELECT p.*, ${CHAMPS_RESUME} FROM parcelle p WHERE p.id = ?`, [id],
  );
  return ligne ? versResume(ligne) : null;
}

export async function obtenirParcelle(id: string): Promise<Parcelle | null> {
  const db = await obtenirBaseLocale();
  const ligne = await db.getFirstAsync<LigneParcelle>('SELECT * FROM parcelle WHERE id = ?', [id]);
  return ligne ? versParcelle(ligne) : null;
}

/**
 * Référence attribuée par l'application : P-0001, P-0002... L'agent n'a rien
 * à saisir, et deux dossiers ne peuvent pas porter le même numéro.
 */
async function referenceSuivante() {
  const db = await obtenirBaseLocale();
  const ligne = await db.getFirstAsync<{ n: number | null }>(
    "SELECT MAX(CAST(substr(reference, 3) AS INTEGER)) AS n FROM parcelle WHERE reference LIKE 'P-%'",
  );
  return `P-${String((ligne?.n ?? 0) + 1).padStart(4, '0')}`;
}

/** Reprend commune et douar du dernier dossier : un agent reste sur un secteur. */
export async function creerParcelle(): Promise<Parcelle> {
  const db = await obtenirBaseLocale();
  const id = nouvelIdentifiant();
  const date = maintenant();
  const precedent = await db.getFirstAsync<{ commune: string; douar: string }>(
    'SELECT commune, douar FROM parcelle ORDER BY cree_le DESC LIMIT 1',
  );
  await db.runAsync(
    'INSERT INTO parcelle (id, reference, commune, douar, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?)',
    [id, await referenceSuivante(), precedent?.commune ?? '', precedent?.douar ?? '', date, date],
  );
  return (await obtenirParcelle(id))!;
}

export async function enregistrerParcelle(p: Parcelle) {
  const db = await obtenirBaseLocale();
  await db.runAsync(
    `UPDATE parcelle SET commune = ?, douar = ?, nature_juridique = ?, usage = ?,
       mode_acquisition = ?, coutumier = ?, superficie_declaree_m2 = ?, conflit = ?,
       conflit_cause = ?, observations = ?, statut = ?, modifie_le = ?
     WHERE id = ?`,
    [p.commune.trim(), p.douar.trim(), p.natureJuridique, p.usage, p.modeAcquisition,
      p.coutumier ? 1 : 0, p.superficieDeclareeM2, p.conflit ? 1 : 0, p.conflitCause.trim(),
      p.observations.trim(), p.statut, maintenant(), p.id],
  );
}

export async function definirStatutParcelle(id: string, statut: StatutParcelle) {
  const db = await obtenirBaseLocale();
  await db.runAsync('UPDATE parcelle SET statut = ?, modifie_le = ? WHERE id = ?',
    [statut, maintenant(), id]);
}

async function toucherParcelle(id: string) {
  const db = await obtenirBaseLocale();
  await db.runAsync('UPDATE parcelle SET modifie_le = ? WHERE id = ?', [maintenant(), id]);
}

export async function supprimerParcelle(id: string) {
  const db = await obtenirBaseLocale();
  await db.runAsync('DELETE FROM parcelle WHERE id = ?', [id]);
}

// ---------------------------------------------------------------------
// Propriétaire
// ---------------------------------------------------------------------

type LigneProprietaire = {
  id: string; parcelle_id: string; nom: string; prenom: string; cin: string;
  telephone: string; qualite: string; quote_part: string;
  cree_le: string; modifie_le: string;
};

function versProprietaire(l: LigneProprietaire): Proprietaire {
  return {
    id: l.id, parcelleId: l.parcelle_id, nom: l.nom, prenom: l.prenom, cin: l.cin,
    telephone: l.telephone, qualite: l.qualite, quotePart: l.quote_part,
    creeLe: l.cree_le, modifieLe: l.modifie_le,
  };
}

export function nouveauProprietaire(parcelleId: string): Proprietaire {
  const date = maintenant();
  return {
    id: nouvelIdentifiant(), parcelleId, nom: '', prenom: '', cin: '',
    telephone: '', qualite: 'proprietaire', quotePart: '', creeLe: date, modifieLe: date,
  };
}

export async function listerProprietaires(parcelleId: string): Promise<Proprietaire[]> {
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<LigneProprietaire>(
    'SELECT * FROM proprietaire WHERE parcelle_id = ? ORDER BY cree_le', [parcelleId],
  );
  return lignes.map(versProprietaire);
}

export async function enregistrerProprietaire(o: Proprietaire) {
  const db = await obtenirBaseLocale();
  await db.runAsync(
    `INSERT INTO proprietaire (id, parcelle_id, nom, prenom, cin, telephone, qualite,
       quote_part, cree_le, modifie_le)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET nom = excluded.nom, prenom = excluded.prenom,
       cin = excluded.cin, telephone = excluded.telephone, qualite = excluded.qualite,
       quote_part = excluded.quote_part, modifie_le = excluded.modifie_le`,
    [o.id, o.parcelleId, o.nom.trim(), o.prenom.trim(), o.cin.trim().toUpperCase(),
      o.telephone.trim(), o.qualite, o.quotePart.trim(), o.creeLe, maintenant()],
  );
  await toucherParcelle(o.parcelleId);
}

export async function supprimerProprietaire(o: Proprietaire) {
  const db = await obtenirBaseLocale();
  await db.runAsync('DELETE FROM proprietaire WHERE id = ?', [o.id]);
  await toucherParcelle(o.parcelleId);
}

/** Une personne déjà saisie, proposée à la ressaisie sur un autre dossier. */
export type PersonneConnue = {
  nom: string;
  prenom: string;
  cin: string;
  telephone: string;
  /** Nombre de dossiers où elle apparaît : un voisin fréquent remonte en tête. */
  dossiers: number;
};

/**
 * Dans un douar, le même propriétaire est riverain de plusieurs parcelles.
 * Le ressaisir chaque fois produit des orthographes différentes pour une
 * seule personne : on propose donc celles déjà enregistrées.
 */
export async function rechercherPersonnes(terme: string, limite = 8): Promise<PersonneConnue[]> {
  const recherche = terme.trim();
  if (recherche.length < 2) return [];
  const db = await obtenirBaseLocale();
  const motif = `%${recherche}%`;
  return db.getAllAsync<PersonneConnue>(
    `SELECT nom, prenom, cin, MAX(telephone) AS telephone, COUNT(DISTINCT parcelle_id) AS dossiers
     FROM proprietaire
     WHERE nom <> '' AND (nom LIKE ? OR prenom LIKE ? OR cin LIKE ?)
     GROUP BY lower(nom), lower(prenom), cin
     ORDER BY dossiers DESC, nom
     LIMIT ?`,
    [motif, motif, motif, limite],
  );
}

/** Voisins déjà cités, pour ne pas les ressaisir d'une limite à l'autre. */
export async function rechercherVoisins(terme: string, limite = 8): Promise<string[]> {
  const recherche = terme.trim();
  if (recherche.length < 2) return [];
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<{ voisin_nom: string }>(
    `SELECT voisin_nom, COUNT(*) AS n FROM borne
     WHERE voisin_nom <> '' AND voisin_nom LIKE ?
     GROUP BY lower(voisin_nom) ORDER BY n DESC LIMIT ?`,
    [`%${recherche}%`, limite],
  );
  return lignes.map((l) => l.voisin_nom);
}

// ---------------------------------------------------------------------
// Borne (et limite / voisin vers la borne suivante)
// ---------------------------------------------------------------------

type LigneBorne = {
  id: string; parcelle_id: string; ordre: number; nom: string; nature: string;
  latitude: number; longitude: number; hauteur_m: number | null; methode: MethodeLeve;
  qualite_fix: number | null; satellites: number | null; hdop: number | null;
  precision_m: number | null; precision_mesuree: number; nombre_epoques: number;
  ecart_type_m: number | null; donnees_gnss: string | null; borne_source_id: string | null;
  limite_nature: string; limite_obstacles: string;
  voisin_type: string; voisin_nom: string; observations: string;
  leve_le: string; modifie_le: string;
};

function versBorne(l: LigneBorne): Borne {
  let donnees: DonneesGnssBorne | null = null;
  if (l.donnees_gnss) {
    try { donnees = JSON.parse(l.donnees_gnss) as DonneesGnssBorne; } catch { donnees = null; }
  }
  return {
    id: l.id, parcelleId: l.parcelle_id, ordre: l.ordre, nom: l.nom, nature: l.nature,
    latitude: l.latitude, longitude: l.longitude, hauteurM: l.hauteur_m, methode: l.methode,
    qualiteFix: l.qualite_fix, satellites: l.satellites, hdop: l.hdop, precisionM: l.precision_m,
    precisionMesuree: l.precision_mesuree === 1, nombreEpoques: l.nombre_epoques,
    ecartTypeM: l.ecart_type_m, donneesGnss: donnees, borneSourceId: l.borne_source_id,
    limiteNature: l.limite_nature,
    limiteObstacles: l.limite_obstacles ? l.limite_obstacles.split(',').filter(Boolean) : [],
    voisinType: l.voisin_type, voisinNom: l.voisin_nom,
    observations: l.observations, leveLe: l.leve_le, modifieLe: l.modifie_le,
  };
}

export async function listerBornes(parcelleId: string): Promise<Borne[]> {
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<LigneBorne>(
    'SELECT * FROM borne WHERE parcelle_id = ? ORDER BY ordre', [parcelleId],
  );
  return lignes.map(versBorne);
}

export type MesureBorne = Pick<Borne,
  'latitude' | 'longitude' | 'hauteurM' | 'methode' | 'qualiteFix' | 'satellites' | 'hdop'
  | 'precisionM' | 'precisionMesuree' | 'nombreEpoques' | 'ecartTypeM' | 'donneesGnss'>
  & { borneSourceId?: string | null };

const CHAMPS_INSERTION = `id, parcelle_id, ordre, nom, nature, latitude, longitude, hauteur_m,
  methode, qualite_fix, satellites, hdop, precision_m, precision_mesuree, nombre_epoques,
  ecart_type_m, donnees_gnss, borne_source_id, leve_le, modifie_le`;

function valeursInsertion(id: string, parcelleId: string, ordre: number, nom: string,
  nature: string, m: MesureBorne, date: string) {
  return [id, parcelleId, ordre, nom, nature, m.latitude, m.longitude, m.hauteurM, m.methode,
    m.qualiteFix, m.satellites, m.hdop, m.precisionM, m.precisionMesuree ? 1 : 0,
    m.nombreEpoques, m.ecartTypeM, m.donneesGnss ? JSON.stringify(m.donneesGnss) : null,
    m.borneSourceId ?? null, date, date];
}

/** Ajoute une borne à la fin du contour (B1, B2...) et la renvoie. */
export async function ajouterBorne(parcelleId: string, mesure: MesureBorne, nature = 'borne_beton', nomChoisi = '') {
  const db = await obtenirBaseLocale();
  const { ordre } = (await db.getFirstAsync<{ ordre: number }>(
    'SELECT COALESCE(MAX(ordre), 0) + 1 AS ordre FROM borne WHERE parcelle_id = ?', [parcelleId],
  ))!;
  const date = maintenant();
  const id = nouvelIdentifiant();
  await db.runAsync(
    `INSERT INTO borne (${CHAMPS_INSERTION}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    valeursInsertion(id, parcelleId, ordre, nomChoisi.trim() || `B${ordre}`, nature, mesure, date),
  );
  await toucherParcelle(parcelleId);
  const ligne = await db.getFirstAsync<LigneBorne>('SELECT * FROM borne WHERE id = ?', [id]);
  return versBorne(ligne!);
}

/** Champs descriptifs d'une borne et de sa limite (pas la mesure). */
export async function modifierBorne(b: Borne) {
  const db = await obtenirBaseLocale();
  await db.runAsync(
    `UPDATE borne SET nom = ?, nature = ?, limite_nature = ?, limite_obstacles = ?, voisin_type = ?,
       voisin_nom = ?, observations = ?, modifie_le = ? WHERE id = ?`,
    [b.nom.trim() || `B${b.ordre}`, b.nature, b.limiteNature, b.limiteObstacles.join(','),
      b.voisinType, b.voisinNom.trim(), b.observations.trim(), maintenant(), b.id],
  );
  await toucherParcelle(b.parcelleId);
}

/**
 * Insère une borne oubliée juste après une autre : les suivantes sont
 * décalées, et les noms automatiques « Bn » suivent la nouvelle numérotation.
 */
export async function insererBorneApres(borne: Borne, mesure: MesureBorne, nature = 'borne_beton', nomChoisi = '') {
  const db = await obtenirBaseLocale();
  const ordre = borne.ordre + 1;
  const id = nouvelIdentifiant();
  const date = maintenant();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE borne SET
         nom = CASE WHEN nom = 'B' || ordre THEN 'B' || (ordre + 1) ELSE nom END,
         ordre = ordre + 1
       WHERE parcelle_id = ? AND ordre >= ?`,
      [borne.parcelleId, ordre],
    );
    await db.runAsync(
      `INSERT INTO borne (${CHAMPS_INSERTION}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      valeursInsertion(id, borne.parcelleId, ordre, nomChoisi.trim() || `B${ordre}`, nature, mesure, date),
    );
  });
  await toucherParcelle(borne.parcelleId);
  const ligne = await db.getFirstAsync<LigneBorne>('SELECT * FROM borne WHERE id = ?', [id]);
  return versBorne(ligne!);
}

/** Reprend la mesure d'une borne sans toucher à son nom ni à sa limite. */
export async function remplacerMesureBorne(borne: Borne, mesure: MesureBorne) {
  const db = await obtenirBaseLocale();
  const date = maintenant();
  await db.runAsync(
    `UPDATE borne SET latitude = ?, longitude = ?, hauteur_m = ?, methode = ?, qualite_fix = ?,
       satellites = ?, hdop = ?, precision_m = ?, precision_mesuree = ?, nombre_epoques = ?,
       ecart_type_m = ?, donnees_gnss = ?, borne_source_id = ?, leve_le = ?, modifie_le = ?
     WHERE id = ?`,
    [mesure.latitude, mesure.longitude, mesure.hauteurM, mesure.methode, mesure.qualiteFix,
      mesure.satellites, mesure.hdop, mesure.precisionM, mesure.precisionMesuree ? 1 : 0,
      mesure.nombreEpoques, mesure.ecartTypeM,
      mesure.donneesGnss ? JSON.stringify(mesure.donneesGnss) : null,
      mesure.borneSourceId ?? null, date, date, borne.id],
  );
  await toucherParcelle(borne.parcelleId);
}

/** Supprime une borne et renumérote les suivantes (les noms « Bn » automatiques suivent). */
export async function supprimerBorne(b: Borne) {
  const db = await obtenirBaseLocale();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM borne WHERE id = ?', [b.id]);
    await db.runAsync(
      `UPDATE borne SET
         nom = CASE WHEN nom = 'B' || ordre THEN 'B' || (ordre - 1) ELSE nom END,
         ordre = ordre - 1
       WHERE parcelle_id = ? AND ordre > ?`,
      [b.parcelleId, b.ordre],
    );
  });
  await toucherParcelle(b.parcelleId);
}

/** Borne d'un autre dossier, proposée à la reprise parce qu'elle est tout près. */
export type BorneVoisine = {
  borne: Borne;
  parcelleReference: string;
  distanceM: number;
};

/**
 * Deux parcelles mitoyennes partagent une limite : la borne doit être le même
 * point, pas deux relevés distants de quelques centimètres. On propose donc
 * les bornes déjà levées à proximité, pour les reprendre telles quelles.
 */
export async function bornesVoisinesProches(
  parcelleId: string, latitude: number, longitude: number, rayonM = 3,
): Promise<BorneVoisine[]> {
  const db = await obtenirBaseLocale();
  // Fenêtre large en degrés, puis distance exacte : évite de tout parcourir.
  const dLat = rayonM / 111_320;
  const dLon = rayonM / (111_320 * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));
  const lignes = await db.getAllAsync<LigneBorne & { parcelle_reference: string }>(
    `SELECT b.*, p.reference AS parcelle_reference
     FROM borne b JOIN parcelle p ON p.id = b.parcelle_id
     WHERE b.parcelle_id <> ?
       AND b.latitude BETWEEN ? AND ? AND b.longitude BETWEEN ? AND ?`,
    [parcelleId, latitude - dLat, latitude + dLat, longitude - dLon, longitude + dLon],
  );
  return lignes
    .map((l) => ({
      borne: versBorne(l),
      parcelleReference: l.parcelle_reference,
      distanceM: distanceM(latitude, longitude, l.latitude, l.longitude),
    }))
    .filter((v) => v.distanceM <= rayonM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6_371_000;
  const f = Math.PI / 180;
  const x = (lon2 - lon1) * f * Math.cos(((lat1 + lat2) / 2) * f);
  const y = (lat2 - lat1) * f;
  return Math.sqrt(x * x + y * y) * R;
}

/**
 * Reprend la borne d'une parcelle voisine : mêmes coordonnées, mêmes données
 * brutes du récepteur, et un lien vers l'originale pour que le bureau sache
 * que les deux parcelles s'appuient sur un seul relevé.
 */
export function mesureDepuisBorneVoisine(b: Borne): MesureBorne {
  return {
    latitude: b.latitude, longitude: b.longitude, hauteurM: b.hauteurM, methode: b.methode,
    qualiteFix: b.qualiteFix, satellites: b.satellites, hdop: b.hdop, precisionM: b.precisionM,
    precisionMesuree: b.precisionMesuree, nombreEpoques: b.nombreEpoques,
    ecartTypeM: b.ecartTypeM, donneesGnss: b.donneesGnss,
    borneSourceId: b.borneSourceId ?? b.id,
  };
}

// ---------------------------------------------------------------------
// Parcelle en cours de levé (retrouvée au lancement suivant)
// ---------------------------------------------------------------------

const CLE_PARCELLE_ACTIVE = 'foncier_parcelle_active';

export async function lireParcelleActive() {
  const id = await AsyncStorage.getItem(CLE_PARCELLE_ACTIVE);
  if (!id) return null;
  // La parcelle a pu être supprimée depuis.
  return (await obtenirParcelle(id)) ? id : null;
}

export async function memoriserParcelleActive(id: string | null) {
  if (id) await AsyncStorage.setItem(CLE_PARCELLE_ACTIVE, id);
  else await AsyncStorage.removeItem(CLE_PARCELLE_ACTIVE);
}

/** Parcelle active, la plus récente, ou une nouvelle si la base est vide. */
export async function resoudreParcelleActive(): Promise<string> {
  const active = await lireParcelleActive();
  if (active) return active;
  const [derniere] = await listerParcelles();
  const id = derniere ? derniere.id : (await creerParcelle()).id;
  await memoriserParcelleActive(id);
  return id;
}
