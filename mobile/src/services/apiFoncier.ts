const URL_API = process.env.EXPO_PUBLIC_URL_API ?? 'http://localhost:8000/api/v1';

export function estErreurConnexion(erreur: unknown) {
  const message = erreur instanceof Error ? erreur.message : String(erreur);
  return message.includes('Network request failed')
    || message.includes('Failed to fetch')
    || message.includes('Connexion')
    || message.includes('Serveur indisponible');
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
  const reponse = await fetch(`${URL_API}${chemin}`, {
    body: corps,
    headers: {
      Accept: 'application/json',
      ...(!options.formulaire ? { 'Content-Type': 'application/json' } : {}),
      ...(options.jeton ? { Authorization: `Jeton ${options.jeton}` } : {}),
    },
    method: options.methode ?? 'GET',
  });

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
