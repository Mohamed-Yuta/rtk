export interface RegionLocalite {
  id: string;
  nom: string;
  nom_ar: string;
  chef_lieu: string | null;
}

export interface ProvinceLocalite {
  id: string;
  nom: string;
  nom_ar: string;
  type: string | null;
}

export interface CommuneLocalite {
  id: string;
  nom: string;
  nom_ar: string | null;
}
