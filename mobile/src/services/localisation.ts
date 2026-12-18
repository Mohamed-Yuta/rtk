import * as Location from 'expo-location';

export type PositionTelephone = {
  latitude: string;
  longitude: string;
  precision: string;
};

export type LieuRecherche = {
  adresse: string;
  latitude: string;
  longitude: string;
};

export type ContexteRechercheLieu = {
  commune?: string;
  province?: string;
  region?: string;
};

function arrondir(valeur: number, decimales: number) {
  return valeur.toFixed(decimales);
}

export async function obtenirPositionTelephone(): Promise<PositionTelephone> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new Error('Autorisation GPS refusee.');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });

  return {
    latitude: arrondir(position.coords.latitude, 7),
    longitude: arrondir(position.coords.longitude, 7),
    precision: arrondir(position.coords.accuracy ?? 0, 2),
  };
}

export async function rechercherLieux(texte: string, contexte: ContexteRechercheLieu = {}): Promise<LieuRecherche[]> {
  const requete = texte.trim();
  if (requete.length < 3) {
    throw new Error('Saisissez au moins trois caracteres pour rechercher un lieu.');
  }

  const contexteLocal = [contexte.commune, contexte.province, contexte.region, 'Maroc']
    .filter((valeur): valeur is string => Boolean(valeur?.trim()))
    .join(', ');
  const rechercheContextuelle = contexteLocal ? `${requete}, ${contexteLocal}` : requete;
  const parametres = [
    'limit=5',
    'lang=fr',
    'bbox=-17.5,20.5,-0.9,36.2',
    `q=${encodeURIComponent(rechercheContextuelle)}`,
  ].join('&');
  const reponse = await fetch(`https://photon.komoot.io/api/?${parametres}`, {
    headers: { Accept: 'application/json' },
  });
  if (!reponse.ok) {
    throw new Error(`Recherche de lieu indisponible (${reponse.status}).`);
  }

  const donnees = await reponse.json() as {
    features?: Array<{
      geometry?: { coordinates?: [number, number] };
      properties?: Record<string, string | undefined>;
    }>;
  };
  return (donnees.features ?? []).flatMap((lieu) => {
    const coordonnees = lieu.geometry?.coordinates;
    if (!coordonnees || !Number.isFinite(coordonnees[0]) || !Number.isFinite(coordonnees[1])) return [];
    const proprietes = lieu.properties ?? {};
    const rue = [proprietes.housenumber, proprietes.street].filter(Boolean).join(' ');
    const adresse = [proprietes.name, rue, proprietes.district, proprietes.city, proprietes.county, proprietes.state, proprietes.country]
      .filter((valeur, index, valeurs) => Boolean(valeur) && valeurs.indexOf(valeur) === index)
      .join(', ');
    return [{
      adresse: adresse || requete,
      latitude: String(coordonnees[1]),
      longitude: String(coordonnees[0]),
    }];
  });
}
