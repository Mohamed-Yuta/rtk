import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { listerParcelles, type ResumeParcelle } from '../services/foncierLocal';
import {
  envoiActif,
  envoyerDossier,
  envoyerDossiersEnAttente,
  etatEnvoi,
  reessayerDossier,
  sAbonnerEnvois,
  SansReseau,
  SessionRequise,
  type BilanEnvoi,
} from '../services/synchronisation';

/**
 * Un dossier qui vient d'être modifié attend un peu avant de partir : l'agent
 * est probablement encore en train de le remplir, et un envoi par borne levée
 * n'aurait aucun intérêt.
 */
const REPOS_AVANT_ENVOI_MS = 20_000;

/**
 * Filet de sécurité : si le réseau revient sans que NetInfo le signale (cela
 * arrive au passage d'une cellule à l'autre), on retente périodiquement.
 */
const RYTHME_FILET_MS = 5 * 60_000;

export type EtatSynchronisation = {
  dossiers: ResumeParcelle[];
  enAttente: number;
  refuses: number;
  envoyes: number;
  enCours: boolean;
  enLigne: boolean;
  /** Message court à montrer à l'agent après un envoi. */
  message: string;
  dernierEnvoiLe: string | null;
};

export function useSynchronisation() {
  const [dossiers, definirDossiers] = useState<ResumeParcelle[]>([]);
  const [enCours, definirEnCours] = useState(envoiActif());
  const [enLigne, definirEnLigne] = useState(true);
  const [message, definirMessage] = useState('');
  const [dernierEnvoiLe, definirDernierEnvoiLe] = useState<string | null>(null);
  const monte = useRef(true);

  const actualiser = useCallback(async () => {
    const liste = await listerParcelles();
    if (monte.current) definirDossiers(liste);
    return liste;
  }, []);

  const resumerBilan = useCallback((bilan: BilanEnvoi) => {
    const morceaux: string[] = [];
    if (bilan.envoyes) morceaux.push(`${bilan.envoyes} dossier${bilan.envoyes > 1 ? 's' : ''} envoyé${bilan.envoyes > 1 ? 's' : ''}`);
    if (bilan.refuses.length) morceaux.push(`${bilan.refuses.length} refusé${bilan.refuses.length > 1 ? 's' : ''}`);
    if (bilan.interrompu) morceaux.push('réseau perdu, reprise automatique');
    return morceaux.join(' · ');
  }, []);

  /** Lance un envoi. `auto` reste silencieux quand il n'y a rien à dire. */
  const envoyer = useCallback(
    async (auto = false) => {
      definirEnCours(true);
      try {
        const bilan = await envoyerDossiersEnAttente(
          auto ? { reposMinimalMs: REPOS_AVANT_ENVOI_MS } : {},
        );
        if (!monte.current) return bilan;
        const texte = resumerBilan(bilan);
        if (texte) {
          definirMessage(texte);
          definirDernierEnvoiLe(new Date().toISOString());
        } else if (!auto) {
          definirMessage('Tout est déjà envoyé.');
        }
        return bilan;
      } catch (erreur) {
        if (!monte.current) throw erreur;
        if (erreur instanceof SansReseau) {
          if (!auto) definirMessage("Pas de réseau : l'envoi reprendra tout seul.");
        } else if (erreur instanceof SessionRequise) {
          definirMessage(erreur.message);
        } else {
          definirMessage(erreur instanceof Error ? erreur.message : String(erreur));
        }
        throw erreur;
      } finally {
        if (monte.current) definirEnCours(false);
        await actualiser();
      }
    },
    [actualiser, resumerBilan],
  );

  /** Renvoie un dossier précis, après correction d'un refus. */
  const renvoyer = useCallback(
    async (id: string) => {
      definirEnCours(true);
      try {
        await reessayerDossier(id);
        const resume = await envoyerDossier(id);
        if (monte.current) {
          definirMessage(`${resume.reference} envoyé · ${resume.nombre_bornes} borne(s)`);
          definirDernierEnvoiLe(new Date().toISOString());
        }
      } catch (erreur) {
        if (monte.current) {
          definirMessage(erreur instanceof Error ? erreur.message : String(erreur));
        }
      } finally {
        if (monte.current) definirEnCours(false);
        await actualiser();
      }
    },
    [actualiser],
  );

  useEffect(() => {
    monte.current = true;
    void actualiser();
    const retirer = sAbonnerEnvois(() => {
      void actualiser();
    });
    return () => {
      monte.current = false;
      retirer();
    };
  }, [actualiser]);

  // Retour du réseau, retour au premier plan, et filet périodique : trois
  // occasions de vider la file sans que l'agent ait à y penser.
  useEffect(() => {
    const tenter = () => {
      void envoyer(true).catch(() => {
        // Un envoi automatique qui échoue n'a rien à signaler : il reprendra.
      });
    };

    const retirerReseau = NetInfo.addEventListener((etat) => {
      const joignable = Boolean(etat.isConnected) && etat.isInternetReachable !== false;
      definirEnLigne(joignable);
      if (joignable) tenter();
    });

    const retirerApp = AppState.addEventListener('change', (statut) => {
      if (statut === 'active') tenter();
    });

    const minuteur = setInterval(tenter, RYTHME_FILET_MS);
    return () => {
      retirerReseau();
      retirerApp.remove();
      clearInterval(minuteur);
    };
  }, [envoyer]);

  const enAttente = dossiers.filter((p) => etatEnvoi(p) === 'a_envoyer').length;
  const refuses = dossiers.filter((p) => etatEnvoi(p) === 'refuse').length;

  const etat: EtatSynchronisation = {
    dossiers,
    enAttente,
    refuses,
    envoyes: dossiers.length - enAttente - refuses,
    enCours,
    enLigne,
    message,
    dernierEnvoiLe,
  };

  return { ...etat, actualiser, envoyer, renvoyer };
}
