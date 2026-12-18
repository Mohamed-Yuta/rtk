import { cookies as lireCookies } from "next/headers";
import {
  NextRequest as RequeteNext,
  NextResponse as ReponseNext,
} from "next/server";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";
const niveauxAutorises = new Set(["regions", "provinces", "communes"]);

export async function GET(
  requete: RequeteNext,
  contexte: { params: Promise<{ niveau: string }> },
) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;
  const { niveau } = await contexte.params;

  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }
  if (!niveauxAutorises.has(niveau)) {
    return ReponseNext.json({ message: "Localité introuvable." }, { status: 404 });
  }

  const parametres = new URLSearchParams();
  for (const nom of ["region", "province"]) {
    const valeur = requete.nextUrl.searchParams.get(nom);
    if (valeur) parametres.set(nom, valeur);
  }

  try {
    const reponseApi = await fetch(
      `${adresseApi}/api/v1/localites/${niveau}/?${parametres.toString()}`,
      {
        headers: { Authorization: `Jeton ${jeton}` },
        cache: "no-store",
      },
    );
    return ReponseNext.json(await reponseApi.json(), {
      status: reponseApi.status,
    });
  } catch {
    return ReponseNext.json(
      { message: "Référentiel momentanément indisponible." },
      { status: 500 },
    );
  }
}
