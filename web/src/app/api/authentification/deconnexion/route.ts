import { NextResponse as ReponseNext } from "next/server";

export async function POST() {
  const reponse = new ReponseNext(null, { status: 204 });
  reponse.cookies.delete("session_foncier");
  reponse.cookies.delete("utilisateur_foncier");
  return reponse;
}
