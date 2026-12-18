import { creerGeometrieDepuisSommets, normaliserSommetsEmprise } from './empriseParcelle';
import type { ReleveParcelleMobile } from '../types/releveParcelle';

export function validerReleveParcelle(releve: ReleveParcelleMobile) {
  const erreurs: string[] = [];

  if (!releve.referenceFonciere.trim()) {
    erreurs.push('La reference fonciere est obligatoire.');
  }

  const sommets = normaliserSommetsEmprise(releve.sommetsEmprise);
  const geometrie = releve.geometrie ?? creerGeometrieDepuisSommets(sommets);
  const positionRenseignee = Boolean(releve.latitude && releve.longitude);

  if (!geometrie && !positionRenseignee) {
    erreurs.push("Relevez au moins une position ou une emprise de 3 sommets avant l'envoi.");
  }

  if (sommets.length >= 3 && !geometrie) {
    erreurs.push("L'emprise est invalide : les cotes de la parcelle se croisent.");
  }

  return erreurs;
}
