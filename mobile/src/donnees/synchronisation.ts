import { AlertTriangle, CheckCircle2, Clock3, LandPlot, RefreshCw } from 'lucide-react-native';

import { couleurs } from '../theme/couleurs';
import type { OperationSynchronisation } from '../types/synchronisation';

export function regrouperOperations(operations: OperationSynchronisation[]) {
  return {
    aEnvoyer: operations.filter((operation) => operation.statut === 'EN_ATTENTE' || operation.statut === 'EN_COURS'),
    erreurs: operations.filter((operation) => operation.statut === 'ECHEC'),
    envoyees: operations.filter((operation) => operation.statut === 'REUSSI'),
  };
}

export function creerProgressionSynchronisation(operations: OperationSynchronisation[]) {
  const total = operations.length;
  const reussies = operations.filter((operation) => operation.statut === 'REUSSI').length;
  return { pourcentage: total ? Math.round((reussies / total) * 100) : 0, totalEnAttente: total - reussies };
}

export function creerLigneSynchronisation(operation: OperationSynchronisation) {
  const erreur = operation.statut === 'ECHEC';
  const enCours = operation.statut === 'EN_COURS';
  const reussi = operation.statut === 'REUSSI';
  const couleur = erreur ? couleurs.rouge : reussi ? couleurs.vert : enCours ? couleurs.bleu : couleurs.grisDesactive;
  return {
    bordure: couleur,
    couleur,
    details: operation.messageErreur ?? `Tentative ${operation.tentatives || 1}`,
    fondIcone: erreur ? '#FFFFFF' : couleurs.surfaceActive,
    Icone: erreur ? AlertTriangle : LandPlot,
    IconeStatut: reussi ? CheckCircle2 : enCours ? RefreshCw : Clock3,
    identifiant: operation.corps.releve.referenceFonciere,
    statut: operation.statut === 'REUSSI' ? 'Envoyee' : operation.statut === 'EN_ATTENTE' ? 'A envoyer' : operation.statut === 'EN_COURS' ? 'Envoi' : 'Erreur',
  };
}
