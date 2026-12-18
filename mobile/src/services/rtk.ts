import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

import type {
  AppareilBluetooth,
  DonneesRecepteurGnss,
  EtatPontRtk,
  FixGnss,
} from '../types/rtk';

const CLE_APPAREIL_PREFERE = 'rtk_appareil_bluetooth_prefere';

/** Sans GGA valide depuis cette fenêtre, le signal du récepteur est perdu. */
export const FENETRE_FRAICHEUR_FIX_MS = 3_000;

type AppareilNatif = { nom: string | null; adresse: string; appaire?: boolean };

type ModuleNmeaBridge = {
  listerAppareilsAppaires: () => Promise<AppareilNatif[]>;
  rechercherAppareils: () => Promise<boolean>;
  arreterRecherche: () => Promise<boolean>;
  appairer: (adresse: string) => Promise<boolean>;
  connecter: (adresse: string) => Promise<EtatPontRtk>;
  deconnecter: () => Promise<EtatPontRtk>;
  obtenirEtat: () => Promise<EtatPontRtk>;
  injecterNmea: (trame: string) => Promise<boolean>;
  obtenirDonneesRecepteur: () => Promise<DonneesRecepteurGnss>;
};

function obtenirModuleNatif(): ModuleNmeaBridge {
  const moduleNatif = NativeModules.NmeaBridge as ModuleNmeaBridge | undefined;
  if (!moduleNatif) {
    throw new Error(
      'Pont GNSS indisponible : recompilez l’application Android (expo run:android).',
    );
  }
  return moduleNatif;
}

export function ressembleRecepteurGnss(appareil: AppareilBluetooth) {
  const texte = `${appareil.nom ?? ''} ${appareil.adresse}`.toLowerCase();
  // Les Leica s'annoncent par leur numero de serie (ex. GS16 -> "GS3713008").
  return ['gnss', 'gps', 'chc', 'tersus', 'oscar', 'rtk', 'nmea', 'leica']
    .some((motif) => texte.includes(motif))
    || /^gs\d/.test((appareil.nom ?? '').toLowerCase());
}

export async function demanderPermissionBluetooth() {
  if (Platform.OS !== 'android' || Platform.Version < 31) return true;
  const resultats = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
  ]);
  // BLUETOOTH_CONNECT est indispensable ; BLUETOOTH_SCAN est un bonus
  // (cancelDiscovery), la connexion à un appareil appairé marche sans.
  return (
    resultats[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
    PermissionsAndroid.RESULTS.GRANTED
  );
}

export async function listerAppareilsAppaires(): Promise<AppareilBluetooth[]> {
  if (!(await demanderPermissionBluetooth())) {
    throw new Error('Permission Bluetooth refusée.');
  }
  const appareils = await obtenirModuleNatif().listerAppareilsAppaires();
  return appareils.filter((appareil) => appareil.adresse).map(versAppareil);
}

function versAppareil(appareil: AppareilNatif): AppareilBluetooth {
  return { nom: appareil.nom, adresse: appareil.adresse, appaire: appareil.appaire ?? true };
}

/**
 * La recherche d'appareils non appairés exige BLUETOOTH_SCAN (Android 12+),
 * ou la localisation précise avant Android 12.
 */
async function demanderPermissionRecherche() {
  if (Platform.OS !== 'android') return true;
  if (Platform.Version >= 31) {
    const resultats = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ]);
    return Object.values(resultats).every((resultat) => resultat === PermissionsAndroid.RESULTS.GRANTED);
  }
  const resultat = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return resultat === PermissionsAndroid.RESULTS.GRANTED;
}

/** Lance la recherche des appareils Bluetooth à proximité (environ 12 s). */
export async function rechercherAppareilsProches() {
  if (!(await demanderPermissionRecherche())) {
    throw new Error('Permission refusée : autorisez les appareils à proximité pour rechercher le récepteur.');
  }
  await obtenirModuleNatif().rechercherAppareils();
}

export async function arreterRechercheAppareils() {
  await obtenirModuleNatif().arreterRecherche();
}

/** Appaire un appareil trouvé ; Android affiche la demande de code PIN. */
export async function appairerAppareil(adresse: string) {
  if (!(await demanderPermissionBluetooth())) {
    throw new Error('Permission Bluetooth refusée.');
  }
  await obtenirModuleNatif().appairer(adresse);
}

export function sAbonnerALaRecherche(
  surAppareil: (appareil: AppareilBluetooth) => void,
  surFin: () => void,
) {
  const emetteur = new NativeEventEmitter(NativeModules.NmeaBridge);
  const abonnementAppareil = emetteur.addListener(
    'onAppareilBluetoothTrouve',
    (appareil: AppareilNatif) => {
      if (appareil.adresse) surAppareil(versAppareil(appareil));
    },
  );
  const abonnementFin = emetteur.addListener('onRechercheBluetoothTerminee', () => surFin());
  return () => {
    abonnementAppareil.remove();
    abonnementFin.remove();
  };
}

export async function connecterRecepteur(adresse: string): Promise<EtatPontRtk> {
  if (!(await demanderPermissionBluetooth())) {
    throw new Error('Permission Bluetooth refusée.');
  }
  return obtenirModuleNatif().connecter(adresse);
}

export async function deconnecterRecepteur(): Promise<EtatPontRtk> {
  return obtenirModuleNatif().deconnecter();
}

export async function obtenirEtatPont(): Promise<EtatPontRtk> {
  return obtenirModuleNatif().obtenirEtat();
}

/** Injecte une trame NMEA (mode démo / tests) via le parseur natif. */
export async function injecterTrameNmea(trame: string): Promise<boolean> {
  return obtenirModuleNatif().injecterNmea(trame);
}

/**
 * Toutes les données décodées du récepteur (position, DOP, satellites,
 * précision GST, identification...) et la dernière trame brute de chaque
 * type reçu, y compris les trames propriétaires non décodées.
 */
export async function obtenirDonneesRecepteur(): Promise<DonneesRecepteurGnss> {
  return obtenirModuleNatif().obtenirDonneesRecepteur();
}

export type TrameNmeaBrute = {
  trame: string;
  compteur: number;
  lignes: number;
  octets: number;
  /**
   * Trames de position reçues, toutes familles (GGA, GNS, $PASHR,POS,
   * $PTNL,GGK, RMC), et celles sans position (fix 0).
   */
  position?: number;
  positionSansFix?: number;
  /** Alias historiques de position / positionSansFix. */
  gga?: number;
  ggaSansFix?: number;
  /** Nombre de trames reçues par type (GNGGA, PASHR,POS...). */
  types?: Record<string, number>;
  methode: string | null;
};

export type DiagnosticFlux = { niveau: 'info' | 'alerte'; texte: string };

/**
 * Explique à l'agent ce que le récepteur envoie réellement quand aucun fix
 * n'arrive : rien, un format non NMEA, du NMEA sans GGA, ou des GGA sans
 * position. Sans ce retour, « en attente de fix » ne dit pas quoi corriger.
 */
export function diagnostiquerFlux(
  trame: TrameNmeaBrute | null,
  secondesDepuisConnexion: number,
): DiagnosticFlux | null {
  if (!trame || trame.octets === 0) {
    if (secondesDepuisConnexion < 5) return { niveau: 'info', texte: 'En attente des données du récepteur…' };
    return {
      niveau: 'alerte',
      texte: 'Le récepteur n’envoie aucune donnée. Activez la sortie NMEA sur son port Bluetooth '
        + '(Captivate : Connexions → Sortie NMEA, trames GGA + GST à 1 s), puis reconnectez.',
    };
  }
  if (trame.compteur === 0) {
    return {
      niveau: 'alerte',
      texte: `Données reçues (${trame.octets} octets) mais pas au format NMEA. `
        + 'Réglez la sortie du récepteur en NMEA 0183 (et non en format Leica).',
    };
  }
  const position = trame.position ?? trame.gga ?? 0;
  const positionSansFix = trame.positionSansFix ?? trame.ggaSansFix ?? 0;
  if (!position) {
    return {
      niveau: 'alerte',
      texte: `${trame.compteur} trames NMEA reçues, mais aucune trame de position `
        + '(GGA, GNS, $PASHR,POS ou $PTNL,GGK). Activez la trame GGA (1 s) sur le récepteur.',
    };
  }
  if (positionSansFix >= position) {
    return {
      niveau: 'alerte',
      texte: 'Le récepteur envoie bien du NMEA mais n’a pas encore de position (fix 0). '
        + 'Placez-le dehors, ciel dégagé, et attendez 1 à 2 minutes.',
    };
  }
  return null;
}

export function sAbonnerAuPont(
  surFix: (fix: FixGnss) => void,
  surEtat: (etat: EtatPontRtk) => void,
  surTrame?: (trame: TrameNmeaBrute) => void,
  surSansPosition?: (horodatage: number) => void,
) {
  const emetteur = new NativeEventEmitter(NativeModules.NmeaBridge);
  const abonnementFix = emetteur.addListener('onGnssFix', (fix: FixGnss) => surFix(fix));
  const abonnementEtat = emetteur.addListener('onEtatPontRtk', (etat: EtatPontRtk) => surEtat(etat));
  const abonnementTrame = emetteur.addListener(
    'onTrameNmeaBrute',
    (trame: TrameNmeaBrute) => surTrame?.(trame),
  );
  // Trame de position sans fix (GGA qualite 0, $PASHR,POS vide...) : le
  // recepteur est vivant mais n'a pas encore de position.
  const abonnementSansPosition = emetteur.addListener(
    'onGgaSansPosition',
    (evenement: { horodatage: number }) => surSansPosition?.(evenement.horodatage),
  );
  return () => {
    abonnementFix.remove();
    abonnementEtat.remove();
    abonnementTrame.remove();
    abonnementSansPosition.remove();
  };
}

export function fixEstFrais(fix: FixGnss | null, maintenant = Date.now()) {
  if (!fix) return false;
  return maintenant - fix.horodatage <= FENETRE_FRAICHEUR_FIX_MS;
}

export async function memoriserAppareilPrefere(appareil: AppareilBluetooth) {
  await AsyncStorage.setItem(CLE_APPAREIL_PREFERE, JSON.stringify(appareil));
}

export async function obtenirAppareilPrefere(): Promise<AppareilBluetooth | null> {
  const brut = await AsyncStorage.getItem(CLE_APPAREIL_PREFERE);
  if (!brut) return null;
  try {
    const appareil = JSON.parse(brut) as AppareilBluetooth;
    return appareil.adresse ? appareil : null;
  } catch {
    return null;
  }
}

export async function oublierAppareilPrefere() {
  await AsyncStorage.removeItem(CLE_APPAREIL_PREFERE);
}

/**
 * Réglage de levé booléen, partagé par tous les écrans qui lisent le pont et
 * mémorisé entre deux lancements.
 */
function reglageLeve(cle: string) {
  const abonnes = new Set<(actif: boolean) => void>();
  return {
    lire: async () => (await AsyncStorage.getItem(cle)) === '1',
    enregistrer: async (actif: boolean) => {
      await AsyncStorage.setItem(cle, actif ? '1' : '0');
      abonnes.forEach((abonne) => abonne(actif));
    },
    sAbonner: (abonne: (actif: boolean) => void) => {
      abonnes.add(abonne);
      return () => {
        abonnes.delete(abonne);
      };
    },
  };
}

/** Mode autonome : un seul récepteur, sans corrections RTK. */
const modeAutonome = reglageLeve('rtk_mode_autonome');
export const lireModeAutonome = modeAutonome.lire;
export const enregistrerModeAutonome = modeAutonome.enregistrer;
export const sAbonnerModeAutonome = modeAutonome.sAbonner;

/** Moyennage : chaque sommet est la moyenne de plusieurs époques du récepteur. */
export const EPOQUES_MOYENNAGE = 10;
const moyennage = reglageLeve('rtk_moyennage');
export const lireMoyennage = moyennage.lire;
export const enregistrerMoyennage = moyennage.enregistrer;
export const sAbonnerMoyennage = moyennage.sAbonner;

/**
 * Choisit automatiquement le récepteur : appareil préféré s'il est encore
 * appairé, sinon l'unique appareil ressemblant à un récepteur GNSS.
 */
export async function resoudreAppareilAuto(): Promise<AppareilBluetooth | null> {
  const appareils = await listerAppareilsAppaires();
  if (!appareils.length) return null;

  const prefere = await obtenirAppareilPrefere();
  if (prefere) {
    const retrouve = appareils.find((appareil) => appareil.adresse === prefere.adresse);
    if (retrouve) return retrouve;
  }

  const candidats = appareils.filter(ressembleRecepteurGnss);
  if (candidats.length === 1) {
    await memoriserAppareilPrefere(candidats[0]);
    return candidats[0];
  }
  return null;
}
