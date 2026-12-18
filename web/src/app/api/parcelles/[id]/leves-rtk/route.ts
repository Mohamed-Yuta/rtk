import { cookies as lireCookies } from "next/headers";
import { NextResponse as ReponseNext } from "next/server";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";

export async function GET(
  _requete: Request,
  contexte: { params: Promise<{ id: string }> },
) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;
  const { id } = await contexte.params;

  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }
  if (!/^\d+$/.test(id)) {
    return ReponseNext.json({ message: "Bâtiment introuvable." }, { status: 404 });
  }

  const entetes = { Authorization: `Jeton ${jeton}` };
  try {
    const [reponseListe, reponsePrecision] = await Promise.all([
      fetch(`${adresseApi}/api/v1/parcelles/${id}/sommets-leves/`, {
        headers: entetes,
        cache: "no-store",
      }),
      fetch(`${adresseApi}/api/v1/parcelles/${id}/precision-rtk/`, {
        headers: entetes,
        cache: "no-store",
      }),
    ]);

    const reponseEnErreur = !reponseListe.ok
      ? reponseListe
      : !reponsePrecision.ok
        ? reponsePrecision
        : null;
    if (reponseEnErreur) {
      const statut = [401, 403, 404].includes(reponseEnErreur.status)
        ? reponseEnErreur.status
        : 500;
      return ReponseNext.json(
        { message: "Impossible de charger les informations RTK." },
        { status: statut },
      );
    }

    return ReponseNext.json({
      liste: await reponseListe.json(),
      precision: await reponsePrecision.json(),
    });
  } catch {
    return ReponseNext.json(
      { message: "Service RTK momentanément indisponible." },
      { status: 500 },
    );
  }
}
