// Envoi des dossiers levés vers la plateforme.
//
// Trois principes, qui viennent du terrain :
//
//   1. Le téléphone fait foi. Le serveur remplace le contenu d'un dossier
//      plutôt que de le fusionner, sinon une borne supprimée sur le terrain
//      survivrait côté serveur.
//   2. Un dossier part d'un bloc. Une parcelle sans ses bornes ni ses ayants
//      droit n'est pas exploitable : l'envoi aboutit ou échoue, jamais à
//      moitié. C'est l'API qui le garantit, par une transaction.
//   3. Rejouer est sans effet. L'identifiant du dossier est produit par le
//      téléphone, donc une coupure en pleine transmission ne crée jamais de
//      doublon : le même envoi réécrit le même dossier.

import { appelerApiFoncier, estErreurConnexion } from './apiFoncier';
import { obtenirBaseLocale } from './baseLocale';
import { listerBornes, listerParcelles, listerProprietaires, obtenirParcelle } from './foncierLocal';
import type { ResumeParcelle } from './foncierLocal';
import { lireSession, obtenirJetonSession, sessionUtilisable } from './session';
import type { Borne, Parcelle, Proprietaire } from '../types/foncier';

/** État d'un dossier vis-à-vis du serveur. */
export type EtatEnvoi = 'a_envoyer' | 'envoye' | 'refuse';

export type ResumeEnvoi = {
  id: string;
  reference: string;
  commune: string;
  nombre_bornes: number;
  nombre_proprietaires: number;
  surface_m2: number | null;
  contour_ferme: boolean;
};

/**
 * Un dossier est à envoyer tant qu'il a changé depuis son dernier envoi.
 * La comparaison porte sur des horodatages ISO, qui se trient comme du texte.
 */
export function etatEnvoi(p: Pick<ResumeParcelle, 'envoyeLe' | 'syncErreur' | 'modifieLe'>): EtatEnvoi {
  if (p.syncErreur) return 'refuse';
  if (!p.envoyeLe) return 'a_envoyer';
  return p.modifieLe > p.envoyeLe ? 'a_envoyer' : 'envoye';
}

export const LIBELLES_ENVOI: Record<EtatEnvoi, string> = {
  a_envoyer: 'À envoyer',
  envoye: 'Envoyé',
  refuse: 'Refusé',
};

// ---------------------------------------------------------------------
// Construction du dossier envoyé
// ---------------------------------------------------------------------

function parcelleEnvoyee(p: Parcelle) {
  return {
    id: p.id,
    reference: p.reference,
    commune: p.commune,
    douar: p.douar,
    nature_juridique: p.natureJuridique,
    usage: p.usage,
    mode_acquisition: p.modeAcquisition,
    coutumier: p.coutumier,
    superficie_declaree_m2: p.superficieDeclareeM2,
    conflit: p.conflit,
    conflit_cause: p.conflitCause,
    observations: p.observations,
    statut: p.statut,
    cree_le: p.creeLe,
    modifie_le: p.modifieLe,
  };
}

function proprietaireEnvoye(o: Proprietaire) {
  return {
    id: o.id,
    nom: o.nom,
    prenom: o.prenom,
    cin: o.cin,
    telephone: o.telephone,
    qualite: o.qualite,
    quote_part: o.quotePart,
    cree_le: o.creeLe,
    modifie_le: o.modifieLe,
  };
}

function borneEnvoyee(b: Borne) {
  return {
    id: b.id,
    ordre: b.ordre,
    nom: b.nom,
    nature: b.nature,
    latitude: b.latitude,
    longitude: b.longitude,
    hauteur_m: b.hauteurM,
    methode: b.methode,
    qualite_fix: b.qualiteFix,
    satellites: b.satellites,
    hdop: b.hdop,
    precision_m: b.precisionM,
    precision_mesuree: b.precisionMesuree,
    nombre_epoques: b.nombreEpoques,
    ecart_type_m: b.ecartTypeM,
    // Flux brut du récepteur : trame NMEA, époques du moyennage, matériel.
    donnees_gnss: b.donneesGnss,
    borne_source_id: b.borneSourceId,
    limite_nature: b.limiteNature,
    limite_obstacles: b.limiteObstacles,
    voisin_type: b.voisinType,
    voisin_nom: b.voisinNom,
    observations: b.observations,
    leve_le: b.leveLe,
    modifie_le: b.modifieLe,
  };
}

export async function construireDossier(id: string) {
  const parcelle = await obtenirParcelle(id);
  if (!parcelle) throw new Error('Dossier introuvable sur ce téléphone.');
  const [proprietaires, bornes] = await Promise.all([
    listerProprietaires(id),
    listerBornes(id),
  ]);
  return {
    parcelle: parcelleEnvoyee(parcelle),
    proprietaires: proprietaires.map(proprietaireEnvoye),
    bornes: bornes.map(borneEnvoyee),
  };
}

// ---------------------------------------------------------------------
// Envoi
// ---------------------------------------------------------------------

async function marquerEnvoye(id: string) {
  const db = await obtenirBaseLocale();
  await db.runAsync(
    "UPDATE parcelle SET envoye_le = ?, sync_erreur = '' WHERE id = ?",
    [new Date().toISOString(), id],
  );
}

async function marquerRefuse(id: string, motif: string) {
  const db = await obtenirBaseLocale();
  await db.runAsync('UPDATE parcelle SET sync_erreur = ? WHERE id = ?', [motif.slice(0, 300), id]);
}

export class SansReseau extends Error {
  readonly reseau = true;
  constructor() {
    super("Pas de réseau : l'envoi reprendra tout seul.");
    this.name = 'SansReseau';
  }
}

export class SessionRequise extends Error {
  constructor(message = 'Connectez-vous pour envoyer vos dossiers.') {
    super(message);
    this.name = 'SessionRequise';
  }
}

/**
 * Envoie un dossier. Renvoie le résumé calculé par le serveur, qui permet de
 * confronter ce qu'il a enregistré à ce que le téléphone a envoyé.
 *
 * Une panne de réseau ne marque rien : le dossier reste simplement à envoyer.
 * Un refus du serveur, lui, est enregistré avec son motif, parce qu'il ne
 * disparaîtra pas tout seul et que l'agent doit pouvoir le lire.
 */
export async function envoyerDossier(id: string): Promise<ResumeEnvoi> {
  const jeton = await obtenirJetonSession().catch(() => {
    throw new SessionRequise();
  });
  const dossier = await construireDossier(id);

  try {
    const resume = await appelerApiFoncier<ResumeEnvoi>(`/foncier/collecte/dossiers/${id}`, {
      corps: dossier,
      jeton,
      methode: 'PUT',
    });
    await marquerEnvoye(id);
    return resume;
  } catch (erreur) {
    if (estErreurConnexion(erreur)) throw new SansReseau();
    const motif = erreur instanceof Error ? erreur.message : String(erreur);
    await marquerRefuse(id, motif);
    throw erreur;
  }
}

export type BilanEnvoi = {
  envoyes: number;
  refuses: { reference: string; motif: string }[];
  /** Vrai si l'envoi s'est arrêté faute de réseau : il reprendra plus tard. */
  interrompu: boolean;
};

// ---------------------------------------------------------------------
// Un seul envoi à la fois, et des abonnés prévenus à la fin
// ---------------------------------------------------------------------

/**
 * L'envoi peut être déclenché par l'agent, par le retour du réseau ou par le
 * minuteur : sans verrou, deux envois du même dossier se croiseraient. On
 * renvoie donc l'envoi déjà en cours au lieu d'en lancer un second.
 */
let envoiEnCours: Promise<BilanEnvoi> | null = null;

const abonnes = new Set<(bilan: BilanEnvoi) => void>();

/** Prévenu à la fin de chaque envoi, automatique ou manuel. */
export function sAbonnerEnvois(abonne: (bilan: BilanEnvoi) => void) {
  abonnes.add(abonne);
  return () => {
    abonnes.delete(abonne);
  };
}

export function envoiActif() {
  return envoiEnCours !== null;
}

export type OptionsEnvoi = {
  /**
   * Ne pas envoyer un dossier modifié il y a moins de tant de millisecondes.
   * L'envoi automatique laisse l'agent finir sa saisie : inutile d'envoyer
   * un dossier qui changera encore dans dix secondes.
   */
  reposMinimalMs?: number;
};

/**
 * Envoie tous les dossiers en attente, un par un.
 *
 * Séquentiel à dessein : sur un réseau de campagne, plusieurs envois
 * simultanés se gênent et échouent tous. Et dès qu'un envoi tombe faute de
 * réseau, on s'arrête : les suivants échoueraient de la même façon.
 */
export function envoyerDossiersEnAttente(options: OptionsEnvoi = {}): Promise<BilanEnvoi> {
  if (envoiEnCours) return envoiEnCours;
  envoiEnCours = executerEnvoi(options)
    .then((bilan) => {
      abonnes.forEach((abonne) => abonne(bilan));
      return bilan;
    })
    .finally(() => {
      envoiEnCours = null;
    });
  return envoiEnCours;
}

async function executerEnvoi({ reposMinimalMs = 0 }: OptionsEnvoi): Promise<BilanEnvoi> {
  const session = await lireSession();
  if (!sessionUtilisable(session)) throw new SessionRequise();

  const limite = new Date(Date.now() - reposMinimalMs).toISOString();
  const dossiers = (await listerParcelles()).filter(
    // Un dossier refusé n'est pas renvoyé en boucle : il attend que l'agent
    // le corrige ou demande explicitement une nouvelle tentative.
    (p) => etatEnvoi(p) === 'a_envoyer' && p.modifieLe <= limite,
  );
  const bilan: BilanEnvoi = { envoyes: 0, refuses: [], interrompu: false };

  for (const dossier of dossiers) {
    try {
      await envoyerDossier(dossier.id);
      bilan.envoyes += 1;
    } catch (erreur) {
      if (erreur instanceof SansReseau) {
        bilan.interrompu = true;
        break;
      }
      bilan.refuses.push({
        reference: dossier.reference,
        motif: erreur instanceof Error ? erreur.message : String(erreur),
      });
    }
  }
  return bilan;
}

/** Nombre de dossiers en attente d'envoi, pour l'indicateur de l'écran. */
export async function compterEnAttente() {
  const dossiers = await listerParcelles();
  return dossiers.filter((p) => etatEnvoi(p) === 'a_envoyer').length;
}

/**
 * Efface le refus enregistré, pour que le dossier reparte à la prochaine
 * tentative. Sert après correction de ce que le serveur avait refusé.
 */
export async function reessayerDossier(id: string) {
  const db = await obtenirBaseLocale();
  await db.runAsync("UPDATE parcelle SET sync_erreur = '' WHERE id = ?", [id]);
}
