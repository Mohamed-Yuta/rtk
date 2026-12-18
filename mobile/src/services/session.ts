import * as SecureStore from 'expo-secure-store';

import { appelerApiFoncier } from './apiFoncier';
import type { SessionUtilisateur } from '../types/session';

const CLE_SESSION = 'session_foncier_agent';
const ROLE_AGENT = 'AGENT_TECHNICIEN_FONCIER';

async function enregistrerSession(session: SessionUtilisateur) {
  await SecureStore.setItemAsync(CLE_SESSION, JSON.stringify(session));
}

export async function lireSession() {
  const valeur = await SecureStore.getItemAsync(CLE_SESSION);
  if (!valeur) return null;

  try {
    return JSON.parse(valeur) as SessionUtilisateur;
  } catch {
    await SecureStore.deleteItemAsync(CLE_SESSION);
    return null;
  }
}

export async function connecterAgent(courriel: string, motDePasse: string) {
  const session = await appelerApiFoncier<SessionUtilisateur>('/connexion/', {
    corps: { courriel: courriel.trim(), mot_de_passe: motDePasse },
    methode: 'POST',
  });

  if (session.utilisateur.role !== ROLE_AGENT) {
    throw new Error("Ce compte n'est pas autorise sur l'application mobile terrain.");
  }

  await enregistrerSession(session);
  return session;
}

export async function obtenirJetonSession() {
  const session = await lireSession();
  if (!session) throw new Error('Session absente. Veuillez vous reconnecter.');
  return session.jeton;
}

export async function fermerSession() {
  await SecureStore.deleteItemAsync(CLE_SESSION);
}
