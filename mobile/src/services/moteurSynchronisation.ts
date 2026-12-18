import NetInfo from '@react-native-community/netinfo';

import { estErreurConnexion } from './apiFoncier';
import { creerParcelleDepuisMobile, modifierParcelleDepuisMobile } from './parcelles';
import { associerParcelleOperation, changerStatutOperation, enregistrerReleveLocal, listerOperationsSynchronisation } from './operationsSynchronisation';
import { validerReleveParcelle } from './validationReleve';
import type { OperationSynchronisation } from '../types/synchronisation';

export type ResultatSynchronisation = {
  attentes: number;
  echecs: number;
  reussites: number;
  total: number;
};

async function connexionDisponible() {
  const etat = await NetInfo.fetch();
  return Boolean(etat.isConnected && etat.isInternetReachable !== false);
}

function validerOperation(operation: OperationSynchronisation) {
  const erreurs = validerReleveParcelle(operation.corps.releve);
  if (operation.type === 'MODIFIER_PARCELLE' && !operation.corps.idParcelle) {
    erreurs.push('Identifiant serveur manquant.');
  }
  return erreurs;
}

async function executerOperation(operation: OperationSynchronisation) {
  const erreurs = validerOperation(operation);
  if (erreurs.length) throw new Error(erreurs[0]);

  if (operation.type === 'MODIFIER_PARCELLE') {
    const id = operation.corps.idParcelle as number;
    const parcelle = await modifierParcelleDepuisMobile(id, operation.corps.releve, operation.corps.statutReleve);
    await enregistrerReleveLocal(operation.corps.releve, 'SYNCHRONISE', parcelle.id);
    return;
  }

  let identifiantParcelle = operation.corps.idParcelle;
  if (!identifiantParcelle) {
    const parcelle = await creerParcelleDepuisMobile(operation.corps.releve, operation.corps.statutReleve);
    identifiantParcelle = parcelle.id;
    await associerParcelleOperation(operation.id, identifiantParcelle);
  }

  await enregistrerReleveLocal(operation.corps.releve, 'SYNCHRONISE', identifiantParcelle);
}

export async function synchroniserOperationsLocales(): Promise<ResultatSynchronisation> {
  const operations = (await listerOperationsSynchronisation()).filter((operation) => operation.statut !== 'REUSSI');
  const resultat = { attentes: 0, echecs: 0, reussites: 0, total: operations.length };

  if (!(await connexionDisponible())) {
    for (const operation of operations) {
      await changerStatutOperation(operation.id, 'EN_ATTENTE', 'Connexion indisponible, synchronisation reportee.');
    }
    return { ...resultat, attentes: operations.length };
  }

  for (const operation of operations) {
    try {
      await changerStatutOperation(operation.id, 'EN_COURS', null);
      await executerOperation(operation);
      await changerStatutOperation(operation.id, 'REUSSI', null);
      resultat.reussites += 1;
    } catch (erreur) {
      const message = erreur instanceof Error ? erreur.message : 'Synchronisation impossible.';
      if (estErreurConnexion(erreur)) {
        await changerStatutOperation(operation.id, 'EN_ATTENTE', 'Serveur indisponible, synchronisation reportee.');
        resultat.attentes += 1;
        continue;
      }
      await changerStatutOperation(operation.id, 'ECHEC', message);
      resultat.echecs += 1;
    }
  }

  return resultat;
}
