import type { ErreurInterface } from "@/types/erreur";

const messagesParStatut: Record<number, string> = {
  400: "Certaines informations sont invalides. Vérifiez les champs indiqués.",
  401: "Votre session a expiré. Veuillez vous reconnecter.",
  403: "Vous n’avez pas l’autorisation d’effectuer cette action.",
  404: "La ressource demandée est introuvable.",
  409: "Ces informations ont été modifiées entre-temps. Actualisez puis réessayez.",
  500: "Le service est momentanément indisponible. Réessayez dans un instant.",
  503: "Le service est momentanément indisponible. Réessayez dans un instant.",
};

function normaliserErreursChamps(
  valeur: unknown,
): Record<string, string[]> | undefined {
  if (!valeur || typeof valeur !== "object" || Array.isArray(valeur)) {
    return undefined;
  }

  const erreurs: Record<string, string[]> = {};
  for (const [champ, contenu] of Object.entries(valeur)) {
    if (Array.isArray(contenu)) {
      erreurs[champ] = contenu.map(String);
    } else if (typeof contenu === "string") {
      erreurs[champ] = [contenu];
    }
  }
  return Object.keys(erreurs).length > 0 ? erreurs : undefined;
}

export async function demander<T>(
  adresse: string,
  options?: RequestInit,
): Promise<T> {
  let reponse: Response;

  try {
    reponse = await fetch(adresse, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });
  } catch {
    throw {
      statut: 0,
      message:
        "Impossible de joindre le service. Vérifiez votre connexion puis réessayez.",
    } satisfies ErreurInterface;
  }

  if (!reponse.ok) {
    let contenu: unknown;
    try {
      contenu = await reponse.json();
    } catch {
      contenu = undefined;
    }

    if (typeof window !== "undefined") {
      if (
        reponse.status === 401 &&
        window.location.pathname !== "/connexion"
      ) {
        window.location.replace("/connexion");
      } else if (
        reponse.status === 403 &&
        JSON.stringify(contenu).includes("CHANGEMENT_MOT_DE_PASSE_REQUIS")
      ) {
        window.location.replace("/changer-mot-de-passe");
      } else if (reponse.status === 403) {
        window.location.replace("/acces-refuse");
      }
    }

    throw {
      statut: reponse.status,
      message:
        messagesParStatut[reponse.status] ??
        "Une erreur inattendue est survenue. Veuillez réessayer.",
      erreursChamps:
        reponse.status === 400 ? normaliserErreursChamps(contenu) : undefined,
    } satisfies ErreurInterface;
  }

  if (reponse.status === 204) {
    return undefined as T;
  }

  return reponse.json() as Promise<T>;
}
