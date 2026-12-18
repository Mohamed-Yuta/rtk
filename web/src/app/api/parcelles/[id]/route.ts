import { cookies as lireCookies } from "next/headers";
import { NextResponse as ReponseNext } from "next/server";
import type { Parcelle } from "@/types/parcelle";
import type { Utilisateur } from "@/types/session";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";

export async function GET(
  _requete: Request,
  contexte: { params: Promise<{ id: string }> },
) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;

  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }

  const { id } = await contexte.params;
  if (!/^\d+$/.test(id)) {
    return ReponseNext.json(
      { message: "Identifiant de bâtiment invalide." },
      { status: 404 },
    );
  }

  try {
    const reponseApi = await fetch(`${adresseApi}/api/v1/parcelles/${id}/`, {
      headers: { Authorization: `Jeton ${jeton}` },
      cache: "no-store",
    });

    if (!reponseApi.ok) {
      const statut = [401, 403, 404].includes(reponseApi.status)
        ? reponseApi.status
        : 500;
      const reponse = ReponseNext.json(
        { message: "Impossible de charger ce dossier." },
        { status: statut },
      );
      if (statut === 401) {
        reponse.cookies.delete("session_foncier");
        reponse.cookies.delete("utilisateur_foncier");
      }
      return reponse;
    }

    const parcelle = await reponseApi.json() as Parcelle;
    const utilisateurEncode = cookies.get("utilisateur_foncier")?.value;
    if (utilisateurEncode) {
      try {
        const utilisateur = JSON.parse(decodeURIComponent(utilisateurEncode)) as Utilisateur;
        if (
          utilisateur.role === "AGENT_TECHNICIEN_FONCIER" &&
          parcelle.cree_par.id !== utilisateur.id
        ) {
          return ReponseNext.json({ message: "Dossier introuvable." }, { status: 404 });
        }
      } catch {
        return ReponseNext.json({ message: "Session invalide." }, { status: 401 });
      }
    }
    return ReponseNext.json(parcelle);
  } catch {
    return ReponseNext.json(
      { message: "Service momentanément indisponible." },
      { status: 500 },
    );
  }
}
