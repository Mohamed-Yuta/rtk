import type {
  IdentifiantsConnexion,
  ReponseConnexion,
} from "@/types/session";

const adresseApi = process.env.URL_API_FONCIER ?? "http://localhost:8000";

export async function demanderConnexionApi(
  identifiants: IdentifiantsConnexion,
): Promise<Response> {
  return fetch(`${adresseApi}/api/v1/connexion/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(identifiants),
    cache: "no-store",
  });
}

export async function extraireConnexion(
  reponse: Response,
): Promise<ReponseConnexion> {
  return reponse.json() as Promise<ReponseConnexion>;
}
