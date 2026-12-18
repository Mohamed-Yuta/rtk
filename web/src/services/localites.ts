import { demander } from "@/services/client-http";
import type {
  CommuneLocalite,
  ProvinceLocalite,
  RegionLocalite,
} from "@/types/localite";
import type {
  LimiteAdministrative,
  NiveauLimiteAdministrative,
} from "@/types/limite-administrative";

export function listerRegions(): Promise<RegionLocalite[]> {
  return demander<RegionLocalite[]>("/api/localites/regions");
}

export function listerProvinces(region: string): Promise<ProvinceLocalite[]> {
  return demander<ProvinceLocalite[]>(
    `/api/localites/provinces?region=${encodeURIComponent(region)}`,
  );
}

export function listerCommunes(
  region: string,
  province: string,
): Promise<CommuneLocalite[]> {
  return demander<CommuneLocalite[]>(
    `/api/localites/communes?region=${encodeURIComponent(region)}&province=${encodeURIComponent(province)}`,
  );
}

const cheminsGeometries: Record<NiveauLimiteAdministrative, string> = {
  REGION: "regions",
  PROVINCE: "provinces",
  COMMUNE: "communes",
};

export function consulterGeometrieLocalite(
  niveau: NiveauLimiteAdministrative,
  iso: string,
): Promise<LimiteAdministrative> {
  return demander<LimiteAdministrative>(
    `/api/localites/${cheminsGeometries[niveau]}/${encodeURIComponent(iso)}/geometrie`,
    { cache: "no-store" },
  );
}
