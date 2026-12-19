import * as SecureStore from 'expo-secure-store';

import { appelerApiFoncier, estErreurConnexion } from './apiFoncier';
import type { RoleUtilisateur, SessionUtilisateur } from '../types/session';

const CLE_SESSION = 'session_foncier_agent';

/** Seul rôle autorisé sur le mobile : l'API refuse les autres de son côté. */
const ROLE_TERRAIN: RoleUtilisateur = 'operateur';

/**
 * Réponse de POST /api/mobile/login. Le compte est sous la clé `utilisateur`,
 * pas `user` : l'API mélange l'anglais et le français, et se tromper ici fait
 * échouer toute connexion pourtant réussie.
 */
type ReponseConnexion = {
  token: string;
  expires_in: number;
  utilisateur: { id: number; email: string; nom: string; role: RoleUtilisateur };
};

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

/**
 * Session de terrain ouverte sans serveur joignable. Le mot de passe n'est pas
 * vérifié : l'agent doit pouvoir lever dans un douar sans couverture, et les
 * données ne quitteront le téléphone qu'à la synchronisation, qui exigera les
 * vrais identifiants.
 */
function sessionHorsLigne(courriel: string): SessionUtilisateur {
  const email = courriel.trim();
  return {
    horsLigne: true,
    jeton: '',
    expireLe: 0,
    utilisateur: {
      id: 0,
      email,
      nom: email.split('@')[0] || 'Agent terrain',
      role: ROLE_TERRAIN,
    },
  };
}

export async function connecterAgent(courriel: string, motDePasse: string) {
  let reponse: ReponseConnexion;
  try {
    reponse = await appelerApiFoncier<ReponseConnexion>('/mobile/login', {
      corps: { email: courriel.trim(), password: motDePasse },
      methode: 'POST',
    });
  } catch (erreur) {
    // Serveur injoignable : l'application est conçue pour le hors ligne.
    if (!estErreurConnexion(erreur)) throw erreur;
    const locale = sessionHorsLigne(courriel);
    await enregistrerSession(locale);
    return locale;
  }

  if (reponse.utilisateur.role !== ROLE_TERRAIN) {
    throw new Error("Ce compte n'est pas autorisé sur l'application de terrain.");
  }

  const session: SessionUtilisateur = {
    jeton: reponse.token,
    // expires_in est une durée en secondes ; on garde l'instant, plus simple
    // à comparer au moment d'envoyer.
    expireLe: Date.now() + reponse.expires_in * 1000,
    utilisateur: reponse.utilisateur,
  };
  await enregistrerSession(session);
  return session;
}

/** Vrai quand la session peut encore parler au serveur. */
export function sessionUtilisable(session: SessionUtilisateur | null) {
  return Boolean(session && !session.horsLigne && session.jeton && session.expireLe > Date.now());
}

export async function obtenirJetonSession() {
  const session = await lireSession();
  if (!sessionUtilisable(session)) {
    throw new Error('Session expirée. Reconnectez-vous pour synchroniser.');
  }
  return session!.jeton;
}

export async function fermerSession() {
  await SecureStore.deleteItemAsync(CLE_SESSION);
}
