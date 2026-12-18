export type SommetEmprise = [longitude: number, latitude: number];

export type GeometriePolygoneGeoJSON = {
  coordinates: SommetEmprise[][];
  type: 'Polygon';
};

export type ReponseParcelle = {
  commune?: string;
  commune_iso: string;
  date_creation: string;
  geometrie: GeometriePolygoneGeoJSON | null;
  id: number;
  latitude?: string | null;
  longitude?: string | null;
  reference_fonciere: string;
  province?: string;
  province_iso: string;
  region?: string | null;
  region_iso: string;
  statut_releve: string;
  superficie_mesuree: string | null;
};

export type ReponseListe<T> = {
  count: number;
  results: T[];
};
