import { cookies as lireCookies } from "next/headers";
import { NextResponse as ReponseNext } from "next/server";

import type { Utilisateur } from "@/types/session";

export async function GET() {
  const cookies = await lireCookies();
  const jeton = cookies.get("session_foncier")?.value;
  const utilisateurEncode = cookies.get("utilisateur_foncier")?.value;

  if (!jeton || !utilisateurEncode) {
    return ReponseNext.json({ message: "Session absente." }, { status: 401 });
  }

  try {
    const utilisateur = JSON.parse(
      decodeURIComponent(utilisateurEncode),
    ) as Utilisateur;
    return ReponseNext.json({ utilisateur });
  } catch {
    const reponse = ReponseNext.json(
      { message: "Session invalide." },
      { status: 401 },
    );
    reponse.cookies.delete("session_foncier");
    reponse.cookies.delete("utilisateur_foncier");
    return reponse;
  }
}
