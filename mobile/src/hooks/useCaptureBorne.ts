import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { PontRtk } from './usePontRtk';
import type { PositionTerrain } from './usePositionTerrain';
import { moyenner, verifierFix } from '../services/captureRtk';
import type { MesureBorne } from '../services/foncierLocal';
import { EPOQUES_MOYENNAGE, detecterMarque } from '../services/rtk';

function demanderForcage(raison: string, nom: string) {
  return new Promise<boolean>((resoudre) => {
    Alert.alert('Qualité insuffisante', `${raison}\n\nEnregistrer ${nom} quand même ?`, [
      { text: 'Annuler', style: 'cancel', onPress: () => resoudre(false) },
      { text: 'Forcer', style: 'destructive', onPress: () => resoudre(true) },
    ], { cancelable: true, onDismiss: () => resoudre(false) });
  });
}

/**
 * Mesure d'une borne depuis la source de position courante, avec les règles
 * de qualité RTK et le moyennage. Partagé par le levé et la reprise de mesure.
 */
export function useCaptureBorne(pont: PontRtk, position: PositionTerrain | null) {
  const [enCours, definirEnCours] = useState<string | null>(null);

  /** Renvoie la mesure, ou null si l'agent a refusé de forcer. */
  const capturer = useCallback(async (nom: string, moyennage: boolean): Promise<MesureBorne | null> => {
    if (!position) throw new Error('Aucune position disponible.');

    if (position.source !== 'RTK') {
      definirEnCours('Capture…');
      try {
        return {
          latitude: position.latitude, longitude: position.longitude, hauteurM: position.hauteurM,
          methode: position.source, qualiteFix: null, satellites: null, hdop: null,
          precisionM: position.precisionM, precisionMesuree: false, nombreEpoques: 1,
          ecartTypeM: null, donneesGnss: null,
        };
      } finally {
        definirEnCours(null);
      }
    }

    let forcer = false;
    const verdict = verifierFix(pont.fix);
    if (!verdict.ok) {
      if (!verdict.forcable) throw new Error(verdict.raison);
      forcer = await demanderForcage(verdict.raison, nom);
      if (!forcer) return null;
    }

    const nombre = moyennage ? EPOQUES_MOYENNAGE : 1;
    definirEnCours(nombre > 1 ? `Moyennage ${nombre} époques…` : 'Capture…');
    try {
      const fixes = await pont.collecterEpoques(nombre, forcer);
      const m = moyenner(fixes);
      const f = m.dernierFix;
      return {
        latitude: m.latitude, longitude: m.longitude, hauteurM: m.hauteurM, methode: 'RTK',
        qualiteFix: f.fixQuality, satellites: f.satellites ?? f.satellitesUtilises ?? null, hdop: f.hdop,
        precisionM: f.precisionSource === 'gst' ? f.precisionM : null,
        precisionMesuree: f.precisionSource === 'gst' && f.precisionM !== null,
        nombreEpoques: fixes.length, ecartTypeM: m.ecartTypeM,
        donneesGnss: {
          // Données brutes du récepteur, conservées telles quelles.
          fix: f as unknown as Record<string, unknown>,
          epoques: m.epoques,
          recepteur: {
            nom: pont.etat.nomAppareil,
            adresse: pont.etat.adresseAppareil,
            marque: detecterMarque(pont.etat.nomAppareil),
          },
          forcee: forcer,
        },
      };
    } finally {
      definirEnCours(null);
    }
  }, [pont, position]);

  return { capturer, enCours };
}
