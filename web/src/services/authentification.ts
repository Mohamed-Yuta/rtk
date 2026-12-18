import { demander } from "@/services/client-http";
import type {
  ChangementMotDePasse,
  IdentifiantsConnexion,
  Session,
} from "@/types/session";

export function connecter(identifiants: IdentifiantsConnexion): Promise<Session> {
  return demander<Session>("/api/authentification/connexion", {
    method: "POST",
    body: JSON.stringify(identifiants),
  });
}

export function lireSession(): Promise<Session> {
  return demander<Session>("/api/authentification/session", {
    cache: "no-store",
  });
}

export function deconnecter(): Promise<void> {
  return demander<void>("/api/authentification/deconnexion", {
    method: "POST",
  });
}

export function changerMotDePasseTemporaire(
  donnees: ChangementMotDePasse,
): Promise<Session> {
  return demander<Session>("/api/authentification/changer-mot-de-passe", {
    method: "POST",
    body: JSON.stringify(donnees),
  });
}
