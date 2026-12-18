import donneesLocalites from '../donnees/localitesMaroc.json';
import { appelerApiFoncier } from './apiFoncier';

export type RegionLocalite = {
  chef_lieu: string | null;
  id: string;
  nom: string;
  nom_ar?: string | null;
};

export type ProvinceLocalite = {
  id: string;
  nom: string;
  nom_ar?: string | null;
  type: string;
};

export type CommuneLocalite = {
  id: string;
  nom: string;
  nom_ar?: string | null;
};

type ProvinceIntegree = {
  communes: string[];
  nom: string;
  type: string;
};

type RegionIntegree = {
  chef_lieu: string;
  id: number;
  nom: string;
  provinces_prefectures: ProvinceIntegree[];
};

const regionsIntegrees: RegionIntegree[] = donneesLocalites.regions;

function trouverRegion(nomRegion: string) {
  return regionsIntegrees.find((region) => region.nom.localeCompare(nomRegion, 'fr', { sensitivity: 'base' }) === 0);
}

export async function listerRegions() {
  try {
    return await appelerApiFoncier<RegionLocalite[]>('/localites/regions/');
  } catch {
    return regionsIntegrees.map(({ chef_lieu, id, nom }) => ({ chef_lieu, id: String(id), nom }));
  }
}

export async function listerProvinces(region: string) {
  try {
    return await appelerApiFoncier<ProvinceLocalite[]>(`/localites/provinces/?region=${encodeURIComponent(region)}`);
  } catch {
    return (trouverRegion(region)?.provinces_prefectures ?? []).map(({ nom, type }) => ({ id: nom, nom, type }));
  }
}

export async function listerCommunes(region: string, province: string): Promise<CommuneLocalite[]> {
  try {
    return await appelerApiFoncier<CommuneLocalite[]>(`/localites/communes/?region=${encodeURIComponent(region)}&province=${encodeURIComponent(province)}`);
  } catch {
    const nomRegion = regionsIntegrees.find((element) => String(element.id) === region)?.nom ?? region;
    const nomProvince = province;
    const provinces = trouverRegion(nomRegion)?.provinces_prefectures ?? [];
    return provinces.find((element) => element.nom.localeCompare(nomProvince, 'fr', { sensitivity: 'base' }) === 0)?.communes.map((nom) => ({ id: nom, nom })) ?? [];
  }
}

export async function listerNomsCommunes(region: string, province: string) {
  const provinces = trouverRegion(region)?.provinces_prefectures ?? [];
  return provinces.find((element) => element.nom.localeCompare(province, 'fr', { sensitivity: 'base' }) === 0)?.communes ?? [];
}
