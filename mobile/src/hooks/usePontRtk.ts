import { useCallback, useEffect, useRef, useState } from 'react';

import { verifierFix } from '../services/captureRtk';
import {
  pontDisponible,
  connecterRecepteur,
  deconnecterRecepteur,
  detecterMarque,
  diagnostiquerFlux,
  fixEstFrais,
  listerAppareilsAppaires,
  memoriserAppareilPrefere,
  obtenirEtatPont,
  resoudreAppareilAuto,
  sAbonnerAuPont,
  type DiagnosticFlux,
  type TrameNmeaBrute,
} from '../services/rtk';
import type { AppareilBluetooth, EtatPontRtk, FixGnss } from '../types/rtk';

const ETAT_INITIAL: EtatPontRtk = { statut: 'inactif', messageErreur: null, nomAppareil: null, adresseAppareil: null };

/**
 * Connexion au récepteur GNSS (toutes marques) et dernier fix reçu.
 * Le pont natif est unique : chaque écran qui utilise ce hook lit le même flux.
 */
export function usePontRtk() {
  const [etat, definirEtat] = useState<EtatPontRtk>(ETAT_INITIAL);
  const [fix, definirFix] = useState<FixGnss | null>(null);
  const [trame, definirTrame] = useState<TrameNmeaBrute | null>(null);
  const [disponible, definirDisponible] = useState(pontDisponible);
  const [erreur, definirErreur] = useState<string | null>(null);
  const [, definirTic] = useState(0);
  const connecteDepuis = useRef<number | null>(null);
  const ecouteursFix = useRef(new Set<(f: FixGnss) => void>());

  useEffect(() => {
    let desabonner: (() => void) | null = null;
    try {
      desabonner = sAbonnerAuPont(
        (f) => {
          definirFix(f);
          ecouteursFix.current.forEach((e) => e(f));
        },
        (e) => {
          definirEtat(e);
          if (e.statut === 'connecte' && connecteDepuis.current === null) connecteDepuis.current = Date.now();
          if (e.statut === 'deconnecte' || e.statut === 'erreur' || e.statut === 'inactif') connecteDepuis.current = null;
        },
        definirTrame,
      );
      obtenirEtatPont().then(definirEtat).catch(() => definirDisponible(false));
    } catch {
      definirDisponible(false);
    }
    // Rafraîchit la fraîcheur du fix et le diagnostic chaque seconde.
    const minuterie = setInterval(() => definirTic((t) => t + 1), 1000);
    return () => {
      desabonner?.();
      clearInterval(minuterie);
    };
  }, []);

  const connecter = useCallback(async (appareil?: AppareilBluetooth) => {
    definirErreur(null);
    try {
      const cible = appareil ?? await resoudreAppareilAuto();
      if (!cible) {
        throw new Error('Aucun récepteur choisi : appairez le récepteur dans les réglages Bluetooth du téléphone, puis choisissez-le.');
      }
      await memoriserAppareilPrefere(cible);
      connecteDepuis.current = Date.now();
      definirTrame(null);
      definirEtat(await connecterRecepteur(cible.adresse));
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Connexion impossible.');
    }
  }, []);

  const deconnecter = useCallback(async () => {
    try {
      definirEtat(await deconnecterRecepteur());
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Déconnexion impossible.');
    }
    connecteDepuis.current = null;
    definirFix(null);
  }, []);

  const listerAppareils = useCallback(async () => {
    const appareils = await listerAppareilsAppaires();
    // Les récepteurs GNSS reconnus en premier.
    return [...appareils].sort((a, b) => Number(detecterMarque(b.nom) !== null) - Number(detecterMarque(a.nom) !== null));
  }, []);

  /**
   * Attend `nombre` fixes acceptés par les règles de capture, puis les
   * renvoie. Échoue si le fix se dégrade ou si le délai est dépassé.
   */
  const collecterEpoques = useCallback((nombre: number, forcer: boolean) => new Promise<FixGnss[]>((resoudre, rejeter) => {
    const fixes: FixGnss[] = [];
    const delai = setTimeout(() => {
      fin();
      rejeter(new Error(`Seulement ${fixes.length}/${nombre} époques valides reçues : vérifiez le récepteur.`));
    }, (nombre * 2 + 5) * 1000);
    const ecouteur = (f: FixGnss) => {
      const verdict = verifierFix(f, forcer);
      if (!verdict.ok) {
        fin();
        rejeter(new Error(`Capture interrompue : ${verdict.raison}`));
        return;
      }
      fixes.push(f);
      if (fixes.length >= nombre) {
        fin();
        resoudre(fixes);
      }
    };
    function fin() {
      clearTimeout(delai);
      ecouteursFix.current.delete(ecouteur);
    }
    ecouteursFix.current.add(ecouteur);
  }), []);

  const frais = fixEstFrais(fix);
  const connecte = etat.statut === 'connecte' || etat.statut === 'flux_nmea';
  const secondes = connecteDepuis.current ? (Date.now() - connecteDepuis.current) / 1000 : 0;
  const diagnostic: DiagnosticFlux | null = connecte && !frais ? diagnostiquerFlux(trame, secondes) : null;

  return {
    etat, fix: frais ? fix : null, dernierFix: fix, connecte, disponible, erreur, diagnostic,
    connecter, deconnecter, listerAppareils, collecterEpoques,
  };
}

export type PontRtk = ReturnType<typeof usePontRtk>;
