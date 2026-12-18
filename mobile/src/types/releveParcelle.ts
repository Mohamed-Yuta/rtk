import type { GeometriePolygoneGeoJSON, SommetEmprise } from './parcelle';

export type MethodePosition = 'RTK' | 'TELEPHONE' | 'MANUELLE' | 'CARTE';

export type ReleveParcelleMobile = {
  adresse: string;
  commune: string;
  communeIso: string;
  geometrie: GeometriePolygoneGeoJSON | null;
  latitude: string;
  longitude: string;
  methodePosition: MethodePosition;
  precision: string;
  province: string;
  provinceIso: string;
  quartier: string;
  referenceFonciere: string;
  region: string;
  regionIso: string;
  sommetsEmprise: SommetEmprise[];
  superficieMesuree: string;
};

export type ChampReleveParcelle = keyof Omit<
  ReleveParcelleMobile,
  'geometrie' | 'sommetsEmprise'
>;

export function creerReferenceReleveMobile() {
  const date = new Date();
  const horodatage = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0'),
    String(date.getSeconds()).padStart(2, '0'),
  ].join('');
  const aleatoire = Math.floor(1000 + Math.random() * 9000);
  return `PARC-MOB-${horodatage}-${aleatoire}`;
}

export function creerReleveParcelleInitial(): ReleveParcelleMobile {
  return {
    adresse: '',
    commune: '',
    communeIso: '',
    geometrie: null,
    latitude: '',
    longitude: '',
    methodePosition: 'RTK',
    precision: '',
    province: '',
    provinceIso: '',
    quartier: '',
    referenceFonciere: creerReferenceReleveMobile(),
    region: '',
    regionIso: '',
    sommetsEmprise: [],
    superficieMesuree: '',
  };
}
