export type AppareilBluetooth = {
  adresse: string;
  nom: string | null;
  /** false pour un appareil trouvé par la recherche mais pas encore appairé. */
  appaire?: boolean;
};

/**
 * Qualité de fix NMEA (champ 6 de la trame GGA) :
 * 0 = invalide, 1 = GPS autonome, 2 = DGPS, 4 = RTK fixe, 5 = RTK flottant.
 */
export type FixGnss = {
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  fixQuality: number | null;
  satellites: number | null;
  hdop: number | null;
  /** Précision MESURÉE (trame GST). null si le récepteur n'émet pas de GST. */
  precisionM: number | null;
  /** 'gst' = mesurée ; 'estimation' = aucune mesure disponible. */
  precisionSource: 'gst' | 'estimation';
  /** Repère indicatif issu du HDOP — affiché, jamais enregistré. */
  precisionEstimeeM: number | null;
  vitesseMs: number | null;
  capDeg: number | null;
  horodatage: number;
  trameNmea: string | null;
} & Partial<DonneesGnss>;

/** Trame de position d'origine (toutes marques). */
export type SourcePositionGnss = 'GGA' | 'GNS' | 'PASHR,POS' | 'PTNL,GGK' | 'RMC';

/**
 * Toutes les données décodées du récepteur par le pont natif
 * (AnalyseurNmeaGnss.kt). null = jamais reçu ou non fourni par le récepteur.
 */
export type DonneesGnss = {
  source: SourcePositionGnss | null;
  latitude: number | null;
  longitude: number | null;
  /** Qualité normalisée sur l'échelle GGA (4 = RTK fixe, 5 = RTK flottant). */
  qualiteFix: number | null;
  /** Qualité telle qu'envoyée par le récepteur (mode Ashtech, modes GNS...). */
  qualiteBrute: string | null;
  heureUtc: string | null;
  /** aaaa-mm-jj */
  dateUtc: string | null;
  /** Altitude historique du pont (H + N pour GGA/GNS). */
  altitudeM: number | null;
  hauteurOrthometriqueM: number | null;
  separationGeoidaleM: number | null;
  hauteurEllipsoidaleM: number | null;
  referenceAltitude: 'ellipsoide' | 'geoide' | 'inconnue' | null;
  satellitesUtilises: number | null;
  satellitesVisibles: number | null;
  satellitesVisiblesParSysteme: Record<string, number>;
  prnUtilisesParSysteme: Record<string, string[]>;
  modeGsa: string | null;
  /** 1 = pas de fix, 2 = 2D, 3 = 3D. */
  typeFixGsa: number | null;
  modeGns: string | null;
  hdop: number | null;
  pdop: number | null;
  vdop: number | null;
  tdop: number | null;
  ageCorrectionS: number | null;
  idStationBase: string | null;
  rmsResidusM: number | null;
  ellipseDemiGrandAxeM: number | null;
  ellipseDemiPetitAxeM: number | null;
  ellipseOrientationDeg: number | null;
  sigmaLatM: number | null;
  sigmaLonM: number | null;
  sigmaAltM: number | null;
  precisionM: number | null;
  vitesseMs: number | null;
  capDeg: number | null;
  declinaisonMagnetiqueDeg: number | null;
  statutRmc: string | null;
  modeRmc: string | null;
  recepteur: {
    modele: string | null;
    firmware: string | null;
    numeroSerie: string | null;
    options: string | null;
    port: string | null;
    nomBluetooth: string | null;
    adresseBluetooth: string | null;
  };
};

/** Dernière trame brute reçue pour un type (clé : GNGGA, PASHR,POS...). */
export type TrameGnssConservee = {
  trame: string;
  champs: string[];
  horodatage: number;
  compteur: number;
};

export type DonneesRecepteurGnss = DonneesGnss & {
  trames: Record<string, TrameGnssConservee>;
  compteurs: {
    trames: number;
    corrompues: number;
    position: number;
    positionSansFix: number;
    lignes: number;
    octets: number;
    types: Record<string, number>;
  };
};

export type StatutPontRtk =
  | 'inactif'
  | 'connexion'
  | 'connecte'
  | 'flux_nmea'
  | 'deconnecte'
  | 'erreur';

export type EtatPontRtk = {
  statut: StatutPontRtk;
  messageErreur: string | null;
  nomAppareil: string | null;
  adresseAppareil: string | null;
};

/** Échelle GGA complète (le pont y ramène toutes les marques). */
export const LIBELLES_FIX_GNSS: Record<number, string> = {
  0: 'Invalide',
  1: 'GPS autonome',
  2: 'DGPS',
  3: 'PPS',
  4: 'RTK FIXE',
  5: 'RTK Flottant',
  6: 'Estime',
  7: 'Saisie manuelle',
  8: 'Simulation',
};

export function libelleFixGnss(fixQuality: number | null) {
  if (fixQuality === null) return 'Aucun fix';
  return LIBELLES_FIX_GNSS[fixQuality] ?? `Fix ${fixQuality}`;
}
