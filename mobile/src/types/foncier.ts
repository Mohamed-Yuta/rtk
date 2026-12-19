/**
 * Modele du leve foncier, volontairement court.
 *
 * Regle de tri des champs : on ne garde que ce qu'un agent ne peut pas
 * retrouver au bureau. La reference, les dates, l'agent et la superficie
 * mesuree sont calcules ; la region et la province se deduisent de la
 * commune ; le titre foncier et les pieces se traitent au bureau.
 */

/** Etat du leve. L'enquete, elle, se mesure a sa completude. */
export type StatutParcelle = 'brouillon' | 'validee';

export type MethodeLeve = 'RTK' | 'TELEPHONE' | 'SAISIE' | 'CARTE';

export type Parcelle = {
  id: string;
  /** Attribuee par l'application : P-0001, P-0002... */
  reference: string;
  commune: string;
  douar: string;
  // --- Enquete : situation juridique ---
  natureJuridique: string;
  usage: string;
  modeAcquisition: string;
  /** Droit coutumier invoque, sans titre ecrit. */
  coutumier: boolean;
  /** Superficie annoncee par le declarant, a comparer a celle mesuree. */
  superficieDeclareeM2: number | null;
  // --- Enquete : voisinage et litiges ---
  conflit: boolean;
  conflitCause: string;
  observations: string;
  // --- Suivi ---
  statut: StatutParcelle;
  creeLe: string;
  modifieLe: string;
};

export type Proprietaire = {
  id: string;
  parcelleId: string;
  nom: string;
  prenom: string;
  /** Carte nationale, principal identifiant d'une personne au Maroc. */
  cin: string;
  telephone: string;
  qualite: string;
  /** Quote-part en indivision : 1/3, 1/2... Vide si seul proprietaire. */
  quotePart: string;
  creeLe: string;
  modifieLe: string;
};

/** Donnees brutes du recepteur conservees pour chaque borne. */
export type DonneesGnssBorne = {
  fix: Record<string, unknown> | null;
  epoques: Array<{
    latitude: number;
    longitude: number;
    hauteurM: number | null;
    qualiteFix: number | null;
    precisionM: number | null;
    trameNmea: string | null;
    horodatage: number;
  }>;
  recepteur: { nom: string | null; adresse: string | null; marque: string | null } | null;
  forcee: boolean;
};

export type Borne = {
  id: string;
  parcelleId: string;
  ordre: number;
  nom: string;
  nature: string;
  latitude: number;
  longitude: number;
  hauteurM: number | null;
  methode: MethodeLeve;
  qualiteFix: number | null;
  satellites: number | null;
  hdop: number | null;
  precisionM: number | null;
  precisionMesuree: boolean;
  nombreEpoques: number;
  ecartTypeM: number | null;
  donneesGnss: DonneesGnssBorne | null;
  /**
   * Borne d'une parcelle voisine reprise telle quelle : les deux limites
   * partagent exactement le meme point, sans doublon a quelques centimetres.
   */
  borneSourceId: string | null;
  /** Limite allant de cette borne a la suivante. */
  limiteNature: string;
  limiteObstacles: string[];
  voisinType: string;
  voisinNom: string;
  observations: string;
  leveLe: string;
  modifieLe: string;
};

export type Choix = readonly (readonly [valeur: string, libelle: string])[];

export const NATURES_JURIDIQUES: Choix = [
  ['melk', 'Melk'], ['collectif', 'Collectif'], ['habous', 'Habous'],
  ['domanial', 'Domanial'], ['guich', 'Guich'], ['autre', 'Autre'],
];

export const USAGES: Choix = [
  ['agricole', 'Agricole'], ['habitation', 'Habitation'], ['commercial', 'Commercial'],
  ['mixte', 'Mixte'], ['non_bati', 'Terrain nu'], ['autre', 'Autre'],
];

export const MODES_ACQUISITION: Choix = [
  ['heritage', 'Héritage'], ['achat', 'Achat'], ['donation', 'Donation'],
  ['possession', 'Possession'], ['autre', 'Autre'],
];

export const QUALITES_PROPRIETAIRE: Choix = [
  ['proprietaire', 'Propriétaire'], ['coproprietaire', 'Copropriétaire'],
  ['heritier', 'Héritier'], ['occupant', 'Occupant'], ['mandataire', 'Mandataire'],
];

export const NATURES_BORNE: Choix = [
  ['borne_beton', 'Borne béton'], ['piquet_fer', 'Piquet fer'], ['borne_existante', 'Borne existante'],
  ['angle_mur', 'Angle de mur'], ['arbre', 'Arbre'], ['autre', 'Autre'],
];

export const NATURES_LIMITE: Choix = [
  ['mur', 'Mur'], ['cloture', 'Clôture'], ['haie', 'Haie'], ['seguia', 'Séguia'],
  ['piste', 'Piste / route'], ['oued', 'Oued'], ['non_materialisee', 'Non matérialisée'],
];

/** Obstacles rencontres sur une limite : plusieurs peuvent coexister. */
export const OBSTACLES_LIMITE: Choix = [
  ['oued', 'Oued / rivière'], ['seguia', 'Séguia / canal'], ['fosse', 'Fossé'],
  ['mur', 'Mur'], ['cloture', 'Clôture'], ['haie', 'Haie / arbres'],
  ['piste', 'Piste / route'], ['ligne_electrique', 'Ligne électrique'],
  ['batiment', 'Bâtiment'], ['talus', 'Talus / pente'], ['rochers', 'Rochers'],
  ['cultures', 'Cultures'],
];

export const TYPES_VOISIN: Choix = [
  ['particulier', 'Particulier'], ['parcelle', 'Parcelle connue'], ['route', 'Route / piste'],
  ['oued', 'Oued / séguia'], ['domaine_public', 'Domaine public'], ['collectif', 'Terre collective'],
  ['autre', 'Autre'],
];

export function libelleChoix(choix: Choix, valeur: string) {
  return choix.find(([v]) => v === valeur)?.[1] ?? (valeur || '—');
}
