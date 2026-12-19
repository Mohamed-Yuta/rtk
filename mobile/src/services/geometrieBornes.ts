import { calculerSurfaceEmprise, creerGeometrieDepuisSommets } from './empriseParcelle';
import type { Borne } from '../types/foncier';
import type { SommetEmprise } from '../types/parcelle';

const RAYON_TERRE_M = 6_371_008.8;

/** Distance horizontale entre deux points (formule de haversine), en mètres. */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function sommetsDesBornes(bornes: Borne[]): SommetEmprise[] {
  return bornes.map((b) => [b.longitude, b.latitude]);
}

/** Une limite relie une borne à la suivante ; la dernière ferme sur la première. */
export type Limite = { debut: Borne; fin: Borne; longueurM: number };

export function limitesDuContour(bornes: Borne[]): Limite[] {
  if (bornes.length < 2) return [];
  const nombre = bornes.length === 2 ? 1 : bornes.length;
  return Array.from({ length: nombre }, (_, i) => {
    const debut = bornes[i];
    const fin = bornes[(i + 1) % bornes.length];
    return { debut, fin, longueurM: distanceM(debut.latitude, debut.longitude, fin.latitude, fin.longitude) };
  });
}

/** Deux bornes plus proches que cela sont le même point, levé deux fois. */
export const SEUIL_BORNES_CONFONDUES_M = 0.2;

/** En dessous, c'est presque toujours une erreur de levé, pas une parcelle. */
export const SURFACE_MINIMALE_M2 = 10;

/**
 * Compacité (4·π·surface / périmètre²) : 1 pour un cercle, 0,79 pour un
 * carré, et proche de 0 pour une bande très fine. Une valeur basse trahit
 * des bornes presque alignées, donc une parcelle qui n'en est pas une.
 */
export const SEUIL_COMPACITE = 0.05;

export type BilanContour = {
  surfaceM2: number;
  perimetreM: number;
  ferme: boolean;
  /** Raison pour laquelle le contour n'est pas un polygone valide, ou null. */
  probleme: string | null;
  /** Anomalies qui n'empêchent pas d'enregistrer, mais méritent un regard. */
  alertes: string[];
};

/**
 * Bornes trop proches les unes des autres, quelle que soit leur place dans
 * le contour : un double appui sur « Lever » en produit deux au même endroit.
 */
function bornesConfondues(bornes: Borne[]) {
  const paires: string[] = [];
  for (let i = 0; i < bornes.length; i += 1) {
    for (let j = i + 1; j < bornes.length; j += 1) {
      const d = distanceM(bornes[i].latitude, bornes[i].longitude, bornes[j].latitude, bornes[j].longitude);
      if (d <= SEUIL_BORNES_CONFONDUES_M) {
        paires.push(`${bornes[i].nom} et ${bornes[j].nom} sont au même point (${(d * 100).toFixed(0)} cm)`);
      }
    }
  }
  return paires;
}

export function bilanContour(bornes: Borne[]): BilanContour {
  const limites = limitesDuContour(bornes);
  const perimetreM = bornes.length >= 3 ? limites.reduce((t, l) => t + l.longueurM, 0) : 0;
  const confondues = bornesConfondues(bornes);

  if (bornes.length < 3) {
    return {
      surfaceM2: 0, perimetreM, ferme: false, alertes: confondues,
      probleme: '3 bornes minimum pour fermer la parcelle.',
    };
  }
  if (confondues.length) {
    return {
      surfaceM2: 0, perimetreM, ferme: false, alertes: [],
      probleme: `${confondues[0]}. Supprimez-en une ou reprenez sa mesure.`,
    };
  }
  const sommets = sommetsDesBornes(bornes);
  if (!creerGeometrieDepuisSommets(sommets)) {
    return {
      surfaceM2: 0, perimetreM, ferme: false, alertes: [],
      probleme: 'Le contour se croise : vérifiez l’ordre des bornes.',
    };
  }

  const surfaceM2 = calculerSurfaceEmprise(sommets);
  const alertes: string[] = [];
  if (surfaceM2 < SURFACE_MINIMALE_M2) {
    alertes.push(`Surface de ${surfaceM2.toFixed(1)} m² seulement : vérifiez les bornes.`);
  } else if (perimetreM > 0 && (4 * Math.PI * surfaceM2) / perimetreM ** 2 < SEUIL_COMPACITE) {
    alertes.push('Parcelle très allongée : les bornes sont presque alignées.');
  }
  return { surfaceM2, perimetreM, ferme: true, probleme: null, alertes };
}

export function formaterLongueur(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(3)} km` : `${m.toFixed(2)} m`;
}

export function formaterSurface(m2: number) {
  if (m2 >= 10_000) return `${(m2 / 10_000).toFixed(4)} ha (${Math.round(m2)} m²)`;
  return `${m2.toFixed(2)} m²`;
}
