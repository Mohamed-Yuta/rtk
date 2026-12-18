import { cookies as lireCookies } from "next/headers";
import { NextResponse as ReponseNext } from "next/server";

import type {
  ChangementMotDePasse,
  ReponseConnexion,
} from "@/types/session";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";
const dureeSessionSecondes = 60 * 60 * 8;

export async function POST(requete: Request) {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;
  if (!jeton) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }

  let donnees: ChangementMotDePasse;
  try {
    donnees = (await requete.json()) as ChangementMotDePasse;
  } catch {
    return ReponseNext.json(
      { formulaire: ["Les informations envoyées sont invalides."] },
      { status: 400 },
    );
  }

  try {
    const reponseApi = await fetch(
      `${adresseApi}/api/v1/utilisateurs/changer-mot-de-passe/`,
      {
        method: "POST",
        headers: {
          Authorization: `Jeton ${jeton}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(donnees),
        cache: "no-store",
      },
    );
    const contenu = (await reponseApi.json()) as
      | ReponseConnexion
      | Record<string, unknown>;

    if (!reponseApi.ok) {
      const statut = [400, 401, 403].includes(reponseApi.status)
        ? reponseApi.status
        : 500;
      const reponse = ReponseNext.json(contenu, { status: statut });
      if (statut === 401) {
        reponse.cookies.delete("session_foncier");
        reponse.cookies.delete("utilisateur_foncier");
      }
      return reponse;
    }

    const connexion = contenu as ReponseConnexion;
    const reponse = ReponseNext.json({
      utilisateur: connexion.utilisateur,
    });
    reponse.cookies.set("session_foncier", connexion.jeton, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: dureeSessionSecondes,
      path: "/",
    });
    reponse.cookies.set(
      "utilisateur_foncier",
      encodeURIComponent(JSON.stringify(connexion.utilisateur)),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: dureeSessionSecondes,
        path: "/",
      },
    );
    return reponse;
  } catch {
    return ReponseNext.json(
      { message: "Service momentanément indisponible." },
      { status: 500 },
    );
  }
}
