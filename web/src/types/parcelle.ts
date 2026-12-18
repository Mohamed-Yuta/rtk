import type { Utilisateur } from "@/types/session";

export type StatutReleve =
  | "BROUILLON"
  | "LEVE"
  | "EN_VERIFICATION"
  | "A_CORRIGER"
  | "VALIDE"
  | "ARCHIVE";

export type StatutImmatriculation =
  | "TITRE"
  | "EN_REQUISITION"
  | "NON_TITRE";

export interface GeometriePolygone {
  type: "Polygon";
  coordinates: number[][][];
}

export interface Parcelle {
  id: number;
  reference_fonciere: string;
  titre_foncier: string | null;
  statut_immatriculation: StatutImmatriculation | null;
  region_iso: string;
  province_iso: string;
  commune_iso: string;
  quartier: string | null;
  adresse: string;
  geometrie: GeometriePolygone | null;
  superficie_mesuree: string | null;
  superficie_titre: string | null;
  nature_juridique: string | null;
  usage: string | null;
  methode_position: "RTK" | "TELEPHONE" | "CARTE" | "MANUELLE" | null;
  precision_position: string | null;
  statut_releve: StatutReleve;
  cree_par: Utilisateur;
  modifie_par: Utilisateur;
  date_creation: string;
  date_modification: string;
}

export interface PageParcelles {
  count: number;
  next: string | null;
  previous: string | null;
  results: Parcelle[];
}

export interface FiltresParcelles {
  region_iso?: string;
  province_iso?: string;
  commune_iso?: string;
  statut_releve?: StatutReleve | "";
  page?: number;
  taille?: number;
}
