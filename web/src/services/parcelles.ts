import { demander } from "@/services/client-http";
import type {
  FiltresParcelles,
  PageParcelles,
  Parcelle,
} from "@/types/parcelle";

export function listerParcelles(
  filtres: FiltresParcelles,
): Promise<PageParcelles> {
  const parametres = new URLSearchParams();

  for (const [nom, valeur] of Object.entries(filtres)) {
    if (valeur !== undefined && valeur !== "") {
      parametres.set(nom, String(valeur));
    }
  }

  return demander<PageParcelles>(
    `/api/parcelles?${parametres.toString()}`,
    { cache: "no-store" },
  );
}

export function consulterParcelle(identifiant: number): Promise<Parcelle> {
  return demander<Parcelle>(`/api/parcelles/${identifiant}`, {
    cache: "no-store",
  });
}
