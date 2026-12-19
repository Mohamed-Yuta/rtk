/**
 * Adresse de l'API. Elle est figée dans l'APK au moment de la construction,
 * donc elle doit pointer sur un nom stable : la Neon Function de la branche
 * visée, et non une adresse IP de machine.
 */
const URL_API = process.env.EXPO_PUBLIC_URL_API ?? 'http://localhost:3000/api';

/**
 * Le serveur n'a pas pu etre joint : la requete n'est jamais partie, ou la
 * reponse n'est jamais revenue. A distinguer d'une reponse d'erreur du
 * serveur, qui elle prouve qu'il repond.
 */
export class ErreurReseau extends Error {
  readonly reseau = true;

  constructor(cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Serveur injoignable (${detail})`);
    this.name = 'ErreurReseau';
  }
}

/**
 * Vrai quand le serveur n'a pas repondu. Le test porte sur le TYPE de
 * l'erreur, jamais sur son texte : le message de fetch change d'un telephone
 * et d'une version d'Android a l'autre.
 */
export function estErreurConnexion(erreur: unknown) {
  return erreur instanceof ErreurReseau;
}

type OptionsRequete = {
  corps?: unknown;
  formulaire?: FormData;
  jeton?: string;
  methode?: 'GET' | 'POST' | 'PUT' | 'PATCH';
};

function texteErreurApi(donnees: unknown) {
  if (!donnees) return 'Erreur API inconnue.';
  if (typeof donnees === 'string') return donnees;
  if (typeof donnees !== 'object') return String(donnees);

  const objet = donnees as Record<string, unknown>;
  if (typeof objet.detail === 'string') {
    return typeof objet.code === 'string' ? `${objet.code}: ${objet.detail}` : objet.detail;
  }

  return Object.entries(objet)
    .map(([champ, valeur]) => {
      const texte = Array.isArray(valeur) ? valeur.join(', ') : String(valeur);
      return `${champ}: ${texte}`;
    })
    .join('\n');
}

export async function appelerApiFoncier<T>(chemin: string, options: OptionsRequete = {}): Promise<T> {
  const corps = options.formulaire ?? (options.corps ? JSON.stringify(options.corps) : undefined);
  let reponse: Response;
  try {
    reponse = await fetch(`${URL_API}${chemin}`, {
      body: corps,
      headers: {
        Accept: 'application/json',
        ...(!options.formulaire ? { 'Content-Type': 'application/json' } : {}),
        ...(options.jeton ? { Authorization: `Bearer ${options.jeton}` } : {}),
      },
      method: options.methode ?? 'GET',
    });
  } catch (erreur) {
    // fetch ne rejette que si la requete n'a pas abouti : serveur absent,
    // DNS, Wi-Fi coupe, delai depasse. Un 401 ou un 500 passe par reponse.ok.
    throw new ErreurReseau(erreur);
  }

  const texte = await reponse.text();
  let donnees: unknown = null;

  try {
    donnees = texte ? JSON.parse(texte) : null;
  } catch {
    if (!reponse.ok) {
      throw new Error(texte.slice(0, 240) || `Erreur HTTP ${reponse.status}`);
    }
    throw new Error('La reponse API n est pas au format JSON.');
  }

  if (!reponse.ok) {
    throw new Error(texteErreurApi(donnees));
  }

  return donnees as T;
}
