import * as Location from 'expo-location';

export type PositionTelephone = {
  latitude: string;
  longitude: string;
  precision: string;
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

export type PositionSuivie = {
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  precisionM: number | null;
  horodatage: number;
};

/**
 * Suit la position du téléphone en continu. Renvoie la fonction d'arrêt.
 * Utilisé quand aucun récepteur GNSS n'est connecté.
 */
export async function suivrePositionTelephone(
  surPosition: (position: PositionSuivie) => void,
  surErreur: (message: string) => void,
) {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    surErreur('Autorisation de localisation refusée.');
    return () => undefined;
  }
  const abonnement = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 0, timeInterval: 1000 },
    (position) => surPosition({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      altitudeM: position.coords.altitude ?? null,
      precisionM: position.coords.accuracy ?? null,
      horodatage: position.timestamp,
    }),
  );
  return () => abonnement.remove();
}
