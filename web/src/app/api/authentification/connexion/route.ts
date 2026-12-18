import { NextResponse as ReponseNext } from "next/server";

import {
  demanderConnexionApi,
  extraireConnexion,
} from "@/services/api-foncier-serveur";
import type { IdentifiantsConnexion } from "@/types/session";

const dureeSessionSecondes = 60 * 60 * 8;

export async function POST(requete: Request) {
  let identifiants: IdentifiantsConnexion;

  try {
    identifiants = (await requete.json()) as IdentifiantsConnexion;
  } catch {
    return ReponseNext.json(
      { formulaire: ["Les informations envoyées sont invalides."] },
      { status: 400 },
    );
  }

  try {
    const reponseApi = await demanderConnexionApi(identifiants);

    if (!reponseApi.ok) {
      if (reponseApi.status === 400) {
        return ReponseNext.json(await reponseApi.json(), { status: 400 });
      }
      return ReponseNext.json(
        { message: "Connexion impossible." },
        { status: reponseApi.status === 401 ? 401 : 500 },
      );
    }

    const connexion = await extraireConnexion(reponseApi);
    const reponse = ReponseNext.json({ utilisateur: connexion.utilisateur });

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
