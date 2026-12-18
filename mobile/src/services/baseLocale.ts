import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let connexion: Promise<SQLiteDatabase> | null = null;

async function migrerBase(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS releves_locaux (
      reference_fonciere TEXT PRIMARY KEY,
      donnees_json TEXT NOT NULL,
      statut_local TEXT NOT NULL,
      id_serveur INTEGER,
      date_creation TEXT NOT NULL,
      date_modification TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS operations_synchronisation (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_operation TEXT NOT NULL,
      statut TEXT NOT NULL,
      corps_json TEXT NOT NULL,
      tentatives INTEGER NOT NULL DEFAULT 0,
      message_erreur TEXT,
      date_creation TEXT NOT NULL,
      date_modification TEXT NOT NULL
    );
  `);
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
