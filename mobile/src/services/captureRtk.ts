// Règles de capture d'une borne au récepteur RTK, et moyennage des époques.
import { distanceM } from './geometrieBornes';
import { fixEstFrais } from './rtk';
import type { DonneesGnssBorne } from '../types/foncier';
import type { FixGnss } from '../types/rtk';

export const QUALITE_RTK_FIXE = 4;
export const QUALITE_RTK_FLOTTANT = 5;
/** Au-delà, la précision mesurée (GST) d'une borne est jugée insuffisante. */
export const SEUIL_PRECISION_M = 0.05;

export type VerdictCapture =
  | { ok: true; avertissement: string | null }
  | { ok: false; raison: string; forcable: boolean };

/**
 * Une borne se lève en RTK FIXE. Le flottant, une précision faible ou une
 * précision non mesurée ne sont acceptés que si l'opérateur force la capture.
 */
export function verifierFix(fix: FixGnss | null, forcer = false): VerdictCapture {
  if (!fix || !fixEstFrais(fix)) {
    return { ok: false, raison: 'Aucune position récente du récepteur.', forcable: false };
  }
  const qualite = fix.fixQuality ?? 0;
  if (qualite <= 0) return { ok: false, raison: 'Le récepteur n’a pas de position (fix 0).', forcable: false };

  if (qualite !== QUALITE_RTK_FIXE) {
    const raison = qualite === QUALITE_RTK_FLOTTANT
      ? 'RTK flottant : la précision n’est pas centimétrique.'
      : 'Pas de solution RTK (corrections absentes ?).';
    if (!forcer) return { ok: false, raison, forcable: true };
    return { ok: true, avertissement: `${raison} Capture forcée.` };
  }
  if (fix.precisionSource === 'gst' && fix.precisionM !== null && fix.precisionM > SEUIL_PRECISION_M) {
    const raison = `Précision ${(fix.precisionM * 100).toFixed(1)} cm, au-delà de ${SEUIL_PRECISION_M * 100} cm.`;
    if (!forcer) return { ok: false, raison, forcable: true };
    return { ok: true, avertissement: `${raison} Capture forcée.` };
  }
  if (fix.precisionSource !== 'gst') {
    return { ok: true, avertissement: 'Précision non mesurée : le récepteur n’envoie pas de trame GST.' };
  }
  return { ok: true, avertissement: null };
}

export type ResultatMoyenne = {
  latitude: number;
  longitude: number;
  hauteurM: number | null;
  /** Écart-type horizontal des époques autour de la moyenne, en mètres. */
  ecartTypeM: number | null;
  epoques: DonneesGnssBorne['epoques'];
  dernierFix: FixGnss;
};

function hauteurDuFix(fix: FixGnss): number | null {
  return fix.hauteurEllipsoidaleM ?? fix.altitudeM ?? null;
}

/** Moyenne de plusieurs fixes déjà acceptés. */
export function moyenner(fixes: FixGnss[]): ResultatMoyenne {
  if (!fixes.length) throw new Error('Aucune époque à moyenner.');
  const n = fixes.length;
  const latitude = fixes.reduce((t, f) => t + f.latitude, 0) / n;
  const longitude = fixes.reduce((t, f) => t + f.longitude, 0) / n;
  const hauteurs = fixes.map(hauteurDuFix).filter((h): h is number => h !== null);
  const hauteurM = hauteurs.length ? hauteurs.reduce((t, h) => t + h, 0) / hauteurs.length : null;
  const ecartTypeM = n > 1
    ? Math.sqrt(fixes.reduce((t, f) => t + distanceM(latitude, longitude, f.latitude, f.longitude) ** 2, 0) / (n - 1))
    : null;
  return {
    latitude, longitude, hauteurM, ecartTypeM,
    epoques: fixes.map((f) => ({
      latitude: f.latitude, longitude: f.longitude, hauteurM: hauteurDuFix(f), qualiteFix: f.fixQuality,
      precisionM: f.precisionSource === 'gst' ? f.precisionM : null, horodatage: f.horodatage,
      trameNmea: f.trameNmea,
    })),
    dernierFix: fixes[n - 1],
  };
}
