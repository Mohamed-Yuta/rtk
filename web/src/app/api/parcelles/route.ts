import { cookies as lireCookies } from "next/headers";
import {
  NextRequest as RequeteNext,
  NextResponse as ReponseNext,
} from "next/server";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";
const parametresAutorises = new Set([
  "region_iso",
  "province_iso",
  "commune_iso",
  "statut_releve",
  "page",
  "taille",
]);

export async function GET(requete: RequeteNext) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;

  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }

  const parametres = new URLSearchParams();
  requete.nextUrl.searchParams.forEach((valeur, nom) => {
    if (parametresAutorises.has(nom)) {
      parametres.set(nom, valeur);
    }
  });
  try {
    const reponseApi = await fetch(
      `${adresseApi}/api/v1/parcelles/?${parametres.toString()}`,
      {
        headers: { Authorization: `Jeton ${jeton}` },
        cache: "no-store",
      },
    );

    if (!reponseApi.ok) {
      const statut = [400, 401, 403, 404].includes(reponseApi.status)
        ? reponseApi.status
        : 500;
      const reponse = ReponseNext.json(
        { message: "Impossible de charger les bâtiments." },
        { status: statut },
      );
      if (statut === 401) {
        reponse.cookies.delete("session_foncier");
        reponse.cookies.delete("utilisateur_foncier");
      }
      return reponse;
    }

    return ReponseNext.json(await reponseApi.json());
  } catch {
    return ReponseNext.json(
      { message: "Service momentanément indisponible." },
      { status: 500 },
    );
  }
}
