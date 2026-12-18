export interface PointGeoJson {
  type: "Point";
  coordinates: [number, number];
}

export interface SommetLeveRtk {
  id: number;
  parcelle: number;
  ordre: number;
  geometrie: PointGeoJson;
  source: "RTK" | "TELEPHONE" | "CARTE" | "MANUELLE";
  fix_quality: number | null;
  satellites: number | null;
  hdop: string | number | null;
  precision_m: string | number | null;
  altitude_m: string | number | null;
  leve_le: string | null;
  date_creation: string;
}

export interface ListeSommetsLevesRtk {
  parcelle: number;
  nombre_sommets: number;
  sommets: SommetLeveRtk[];
}

export interface PrecisionRtkParcelle {
  parcelle: number;
  precision_m: string | null;
}

export interface DonneesRtkParcelle {
  liste: ListeSommetsLevesRtk;
  precision: PrecisionRtkParcelle;
}
