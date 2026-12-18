import { demander } from "@/services/client-http";
import type { DonneesRtkParcelle } from "@/types/leve-rtk";

export function consulterLevesRtk(
  identifiantParcelle: number,
): Promise<DonneesRtkParcelle> {
  return demander<DonneesRtkParcelle>(
    `/api/parcelles/${identifiantParcelle}/leves-rtk`,
    { cache: "no-store" },
  );
}
