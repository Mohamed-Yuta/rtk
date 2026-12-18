import { appelerApiFoncier } from './apiFoncier';
import { creerGeometrieDepuisSommets } from './empriseParcelle';
import { obtenirJetonSession } from './session';
import type { ReponseParcelle } from '../types/parcelle';
import type { ReleveParcelleMobile } from '../types/releveParcelle';

function corpsParcelle(releve: ReleveParcelleMobile, statutReleve: string) {
  return {
    adresse: releve.adresse,
    commune_iso: releve.communeIso,
    geometrie: releve.geometrie ?? creerGeometrieDepuisSommets(releve.sommetsEmprise),
    latitude: releve.latitude || null,
    longitude: releve.longitude || null,
    methode_position: releve.methodePosition,
    precision_position: releve.precision || null,
    province_iso: releve.provinceIso,
    quartier: releve.quartier,
    reference_fonciere: releve.referenceFonciere,
    region_iso: releve.regionIso,
    statut_releve: statutReleve,
    superficie_mesuree: releve.superficieMesuree || null,
  };
}

export async function creerParcelleDepuisMobile(releve: ReleveParcelleMobile, statutReleve: string) {
  return appelerApiFoncier<ReponseParcelle>('/parcelles/', {
    corps: corpsParcelle(releve, statutReleve),
    jeton: await obtenirJetonSession(),
    methode: 'POST',
  });
}

export async function modifierParcelleDepuisMobile(id: number, releve: ReleveParcelleMobile, statutReleve: string) {
  return appelerApiFoncier<ReponseParcelle>(`/parcelles/${id}/`, {
    corps: corpsParcelle(releve, statutReleve),
    jeton: await obtenirJetonSession(),
    methode: 'PATCH',
  });
}
