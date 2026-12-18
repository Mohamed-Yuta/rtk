import { useEffect, useState } from 'react';

import { connecterAgent, fermerSession, lireSession } from '../services/session';
import type { SessionUtilisateur } from '../types/session';

export function useSessionUtilisateur() {
  const [chargement, definirChargement] = useState(true);
  const [session, definirSession] = useState<SessionUtilisateur | null>(null);

  useEffect(() => {
    lireSession()
      .then(definirSession)
      .finally(() => definirChargement(false));
  }, []);

  const connecter = async (courriel: string, motDePasse: string) => {
    const nouvelleSession = await connecterAgent(courriel, motDePasse);
    definirSession(nouvelleSession);
  };

  const deconnecter = async () => {
    await fermerSession();
    definirSession(null);
  };

  return { chargement, connecter, deconnecter, session };
}
