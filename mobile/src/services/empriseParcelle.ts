import type { GeometriePolygoneGeoJSON, SommetEmprise } from '../types/parcelle';

const RAYON_TERRE_METRES = 6_378_137;

function sommetsIdentiques(premier: SommetEmprise, second: SommetEmprise) {
  return premier[0] === second[0] && premier[1] === second[1];
}

export function normaliserSommetsEmprise(sommets: SommetEmprise[]) {
  const resultat = sommets.filter((sommet, index) => (
    Number.isFinite(sommet[0])
    && Number.isFinite(sommet[1])
    && sommet[0] >= -180
    && sommet[0] <= 180
    && sommet[1] >= -90
    && sommet[1] <= 90
    && (index === 0 || !sommetsIdentiques(sommet, sommets[index - 1]))
  ));

  if (resultat.length > 1 && sommetsIdentiques(resultat[0], resultat[resultat.length - 1])) {
    resultat.pop();
  }
  return resultat;
}

function aireSignee(sommets: SommetEmprise[]) {
  return sommets.reduce((total, sommet, index) => {
    const suivant = sommets[(index + 1) % sommets.length];
    return total + sommet[0] * suivant[1] - suivant[0] * sommet[1];
  }, 0) / 2;
}

function orientation(premier: SommetEmprise, deuxieme: SommetEmprise, troisieme: SommetEmprise) {
  return (deuxieme[1] - premier[1]) * (troisieme[0] - deuxieme[0])
    - (deuxieme[0] - premier[0]) * (troisieme[1] - deuxieme[1]);
}

function pointSurSegment(point: SommetEmprise, debut: SommetEmprise, fin: SommetEmprise) {
  return point[0] <= Math.max(debut[0], fin[0])
    && point[0] >= Math.min(debut[0], fin[0])
    && point[1] <= Math.max(debut[1], fin[1])
    && point[1] >= Math.min(debut[1], fin[1]);
}

function segmentsSeCroisent(debutPremier: SommetEmprise, finPremier: SommetEmprise, debutSecond: SommetEmprise, finSecond: SommetEmprise) {
  const premiereOrientation = orientation(debutPremier, finPremier, debutSecond);
  const deuxiemeOrientation = orientation(debutPremier, finPremier, finSecond);
  const troisiemeOrientation = orientation(debutSecond, finSecond, debutPremier);
  const quatriemeOrientation = orientation(debutSecond, finSecond, finPremier);

  if (
    Math.sign(premiereOrientation) !== Math.sign(deuxiemeOrientation)
    && Math.sign(troisiemeOrientation) !== Math.sign(quatriemeOrientation)
  ) return true;
  if (premiereOrientation === 0 && pointSurSegment(debutSecond, debutPremier, finPremier)) return true;
  if (deuxiemeOrientation === 0 && pointSurSegment(finSecond, debutPremier, finPremier)) return true;
  if (troisiemeOrientation === 0 && pointSurSegment(debutPremier, debutSecond, finSecond)) return true;
  return quatriemeOrientation === 0 && pointSurSegment(finPremier, debutSecond, finSecond);
}

function empriseSeCroise(sommets: SommetEmprise[]) {
  for (let premier = 0; premier < sommets.length; premier += 1) {
    const finPremier = (premier + 1) % sommets.length;
    for (let second = premier + 1; second < sommets.length; second += 1) {
      const finSecond = (second + 1) % sommets.length;
      const segmentsAdjacents = premier === second
        || finPremier === second
        || finSecond === premier;
      if (segmentsAdjacents) continue;
      if (segmentsSeCroisent(sommets[premier], sommets[finPremier], sommets[second], sommets[finSecond])) return true;
    }
  }
  return false;
}

export function creerGeometrieDepuisSommets(sommetsRecus: SommetEmprise[]): GeometriePolygoneGeoJSON | null {
  const sommets = normaliserSommetsEmprise(sommetsRecus);
  if (sommets.length < 3 || Math.abs(aireSignee(sommets)) < 1e-12 || empriseSeCroise(sommets)) return null;

  return {
    type: 'Polygon',
    coordinates: [[...sommets, [...sommets[0]] as SommetEmprise]],
  };
}

export function extraireSommetsEmprise(geometrie: GeometriePolygoneGeoJSON | null | undefined): SommetEmprise[] {
  const anneau = geometrie?.coordinates?.[0] ?? [];
  return normaliserSommetsEmprise(anneau.map((position) => [position[0], position[1]]));
}

export function calculerSurfaceEmprise(sommetsRecus: SommetEmprise[]) {
  const sommets = normaliserSommetsEmprise(sommetsRecus);
  if (sommets.length < 3) return 0;

  const latitudeMoyenne = sommets.reduce((total, sommet) => total + sommet[1], 0) / sommets.length;
  const facteurLongitude = Math.cos(latitudeMoyenne * Math.PI / 180);
  const sommetsMetres = sommets.map(([longitude, latitude]) => [
    longitude * Math.PI / 180 * RAYON_TERRE_METRES * facteurLongitude,
    latitude * Math.PI / 180 * RAYON_TERRE_METRES,
  ] as SommetEmprise);
  return Math.abs(aireSignee(sommetsMetres));
}
