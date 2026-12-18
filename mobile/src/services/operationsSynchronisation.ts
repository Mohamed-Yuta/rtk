import { obtenirBaseLocale } from './baseLocale';
import type { CorpsOperationSynchronisation, OperationSynchronisation, TypeOperationSynchronisation } from '../types/synchronisation';
import type { ReleveParcelleMobile } from '../types/releveParcelle';

type LigneOperation = {
  corps_json: string;
  date_creation: string;
  date_modification: string;
  id: number;
  message_erreur: string | null;
  statut: OperationSynchronisation['statut'];
  tentatives: number;
  type_operation: TypeOperationSynchronisation;
};

type LigneReleveLocal = {
  date_creation: string;
  date_modification: string;
  donnees_json: string;
  id_serveur: number | null;
  reference_fonciere: string;
  statut_local: string;
};

export type ReleveLocal = {
  dateCreation: string;
  dateModification: string;
  idServeur: number | null;
  releve: ReleveParcelleMobile;
  statutLocal: string;
};

function transformerOperation(ligne: LigneOperation): OperationSynchronisation {
  return {
    corps: JSON.parse(ligne.corps_json), dateCreation: ligne.date_creation, dateModification: ligne.date_modification,
    id: ligne.id, messageErreur: ligne.message_erreur, statut: ligne.statut, tentatives: ligne.tentatives, type: ligne.type_operation,
  };
}

function transformerReleveLocal(ligne: LigneReleveLocal): ReleveLocal {
  return {
    dateCreation: ligne.date_creation, dateModification: ligne.date_modification,
    idServeur: ligne.id_serveur, releve: JSON.parse(ligne.donnees_json), statutLocal: ligne.statut_local,
  };
}

export async function enregistrerReleveLocal(releve: ReleveParcelleMobile, statutLocal: string, idServeur?: number) {
  const db = await obtenirBaseLocale();
  const date = new Date().toISOString();
  await db.runAsync(
    `INSERT OR REPLACE INTO releves_locaux VALUES (?, ?, ?, ?, COALESCE((SELECT date_creation FROM releves_locaux WHERE reference_fonciere = ?), ?), ?)`,
    releve.referenceFonciere,
    JSON.stringify(releve),
    statutLocal,
    idServeur ?? null,
    releve.referenceFonciere,
    date,
    date,
  );
}

export async function creerOperation(type: TypeOperationSynchronisation, corps: CorpsOperationSynchronisation) {
  const db = await obtenirBaseLocale();
  const date = new Date().toISOString();
  await enregistrerReleveLocal(corps.releve, 'EN_ATTENTE', corps.idParcelle);
  await db.runAsync(
    `INSERT INTO operations_synchronisation (type_operation, statut, corps_json, date_creation, date_modification) VALUES (?, 'EN_ATTENTE', ?, ?, ?)`,
    type,
    JSON.stringify(corps),
    date,
    date,
  );
}

export async function associerParcelleOperation(idOperation: number, identifiantParcelle: number) {
  const db = await obtenirBaseLocale();
  const ligne = await db.getFirstAsync<{ corps_json: string }>(
    'SELECT corps_json FROM operations_synchronisation WHERE id = ?',
    idOperation,
  );
  if (!ligne) throw new Error('Operation de synchronisation introuvable.');

  const corps = JSON.parse(ligne.corps_json) as CorpsOperationSynchronisation;
  corps.idParcelle = identifiantParcelle;
  await db.runAsync(
    'UPDATE operations_synchronisation SET corps_json = ?, date_modification = ? WHERE id = ?',
    JSON.stringify(corps),
    new Date().toISOString(),
    idOperation,
  );
}

export async function mettreAJourReleveOperation(idOperation: number, releve: ReleveParcelleMobile) {
  const db = await obtenirBaseLocale();
  const ligne = await db.getFirstAsync<{ corps_json: string }>(
    'SELECT corps_json FROM operations_synchronisation WHERE id = ?',
    idOperation,
  );
  if (!ligne) throw new Error('Opération de synchronisation introuvable.');

  const corps = JSON.parse(ligne.corps_json) as CorpsOperationSynchronisation;
  corps.releve = releve;
  await db.runAsync(
    'UPDATE operations_synchronisation SET corps_json = ?, date_modification = ? WHERE id = ?',
    JSON.stringify(corps),
    new Date().toISOString(),
    idOperation,
  );
}

export async function listerOperationsSynchronisation() {
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<LigneOperation>('SELECT * FROM operations_synchronisation ORDER BY id DESC');
  return lignes.map(transformerOperation);
}

export async function listerRelevesLocaux() {
  const db = await obtenirBaseLocale();
  const lignes = await db.getAllAsync<LigneReleveLocal>('SELECT * FROM releves_locaux ORDER BY date_modification DESC');
  return lignes.map(transformerReleveLocal);
}

export async function changerStatutOperation(id: number, statut: OperationSynchronisation['statut'], messageErreur: string | null) {
  const db = await obtenirBaseLocale();
  await db.runAsync(
    `UPDATE operations_synchronisation SET statut = ?, message_erreur = ?, tentatives = tentatives + CASE WHEN ? = 'EN_COURS' THEN 1 ELSE 0 END, date_modification = ? WHERE id = ?`,
    statut,
    messageErreur,
    statut,
    new Date().toISOString(),
    id,
  );
}
