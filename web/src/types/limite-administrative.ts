import type { GeoJsonObject as ObjetGeoJson } from "geojson";

export type NiveauLimiteAdministrative = "REGION" | "PROVINCE" | "COMMUNE";

export interface LimiteAdministrative {
  iso: string;
  nom: string;
  niveau: NiveauLimiteAdministrative;
  geometrie: ObjetGeoJson;
}
