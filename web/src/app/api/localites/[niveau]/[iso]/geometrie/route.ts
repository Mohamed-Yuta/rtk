import { cookies as lireCookies } from "next/headers";
import { NextResponse as ReponseNext } from "next/server";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";
const niveauxAutorises = new Set(["regions", "provinces", "communes"]);
const formatIso = /^MA(?:-[A-Z0-9]+)+$/i;

export async function GET(
  _requete: Request,
  contexte: { params: Promise<{ niveau: string; iso: string }> },
) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;
  const { niveau, iso } = await contexte.params;

  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }
  if (!niveauxAutorises.has(niveau) || !formatIso.test(iso)) {
    return ReponseNext.json(
      { message: "Limite administrative introuvable." },
      { status: 404 },
    );
  }

  try {
    const reponseApi = await fetch(
      `${adresseApi}/api/v1/localites/${niveau}/${encodeURIComponent(iso)}/geometrie/`,
      {
        headers: { Authorization: `Jeton ${jeton}` },
        cache: "no-store",
      },
    );

    if (!reponseApi.ok) {
      const statut = [401, 403, 404].includes(reponseApi.status)
        ? reponseApi.status
        : 500;
      return ReponseNext.json(
        {
          message:
            statut === 404
              ? "La limite administrative demandée n’est pas disponible."
              : "Impossible de charger la limite administrative.",
        },
        { status: statut },
      );
    }

    return ReponseNext.json(await reponseApi.json());
  } catch {
    return ReponseNext.json(
      { message: "Service cartographique momentanément indisponible." },
      { status: 500 },
    );
  }
}
