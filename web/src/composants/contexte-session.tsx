"use client";

import {
  createContext as creerContexte,
  useCallback as utiliserRappel,
  useContext as utiliserContexte,
  useEffect as utiliserEffet,
  useMemo as utiliserMemoire,
  useState as utiliserEtat,
} from "react";
import type { ReactNode as NoeudReact } from "react";

import {
  deconnecter as demanderDeconnexion,
  lireSession,
} from "@/services/authentification";
import type { Utilisateur } from "@/types/session";

interface ValeurContexteSession {
  utilisateur: Utilisateur | null;
  chargement: boolean;
  definirUtilisateur: (utilisateur: Utilisateur) => void;
  deconnecter: () => Promise<void>;
}

const ContexteSession = creerContexte<ValeurContexteSession | undefined>(
  undefined,
);

export function FournisseurSession({ enfants }: { enfants: NoeudReact }) {
  const [utilisateur, definirUtilisateurInterne] =
    utiliserEtat<Utilisateur | null>(null);
  const [chargement, definirChargement] = utiliserEtat(true);

  utiliserEffet(() => {
    lireSession()
      .then((session) => definirUtilisateurInterne(session.utilisateur))
      .catch(() => definirUtilisateurInterne(null))
      .finally(() => definirChargement(false));
  }, []);

  const deconnecter = utiliserRappel(async () => {
    await demanderDeconnexion();
    definirUtilisateurInterne(null);
  }, []);

  const valeur = utiliserMemoire(
    () => ({
      utilisateur,
      chargement,
      definirUtilisateur: definirUtilisateurInterne,
      deconnecter,
    }),
    [utilisateur, chargement, deconnecter],
  );

  return (
    <ContexteSession.Provider value={valeur}>
      {enfants}
    </ContexteSession.Provider>
  );
}

export function utiliserSession() {
  const contexte = utiliserContexte(ContexteSession);
  if (!contexte) {
    throw new Error(
      "Le contexte de session doit être utilisé dans son fournisseur.",
    );
  }
  return contexte;
}
