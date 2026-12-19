import { useEffect, useState } from 'react';

import { suivrePositionTelephone } from '../services/localisation';
import type { PontRtk } from './usePontRtk';
import type { FixGnss } from '../types/rtk';

/**
 * Position affichée sur la carte : celle du récepteur GNSS dès qu'il est
 * connecté et qu'un fix arrive, sinon celle du GPS du téléphone.
 */
export type PositionTerrain = {
  latitude: number;
  longitude: number;
  hauteurM: number | null;
  precisionM: number | null;
  /** true si la précision vient du récepteur (trame GST). */
  precisionMesuree: boolean;
  source: 'RTK' | 'TELEPHONE';
  qualiteFix: number | null;
  satellites: number | null;
  hdop: number | null;
  horodatage: number;
  /** Fix complet du récepteur, pour l'enregistrement des données brutes. */
  fix: FixGnss | null;
};

function depuisFix(fix: FixGnss): PositionTerrain {
  return {
    latitude: fix.latitude,
    longitude: fix.longitude,
    hauteurM: fix.hauteurEllipsoidaleM ?? fix.altitudeM ?? null,
    precisionM: fix.precisionSource === 'gst' ? fix.precisionM : fix.precisionEstimeeM,
    precisionMesuree: fix.precisionSource === 'gst' && fix.precisionM !== null,
    source: 'RTK',
    qualiteFix: fix.fixQuality,
    satellites: fix.satellites ?? fix.satellitesUtilises ?? null,
    hdop: fix.hdop,
    horodatage: fix.horodatage,
    fix,
  };
}

export function usePositionTerrain(pont: PontRtk) {
  const [positionTelephone, definirPositionTelephone] = useState<PositionTerrain | null>(null);
  const [erreurGps, definirErreurGps] = useState<string | null>(null);
  const rtkActif = pont.connecte && pont.fix !== null;

  useEffect(() => {
    // Le GPS du téléphone ne tourne que si le récepteur ne fournit pas de position.
    if (rtkActif) return;
    let arreter: (() => void) | null = null;
    let annule = false;
    void suivrePositionTelephone(
      (p) => definirPositionTelephone({
        latitude: p.latitude,
        longitude: p.longitude,
        hauteurM: p.altitudeM,
        precisionM: p.precisionM,
        precisionMesuree: false,
        source: 'TELEPHONE',
        qualiteFix: null,
        satellites: null,
        hdop: null,
        horodatage: p.horodatage,
        fix: null,
      }),
      definirErreurGps,
    ).then((stop) => {
      if (annule) stop();
      else arreter = stop;
    });
    return () => {
      annule = true;
      arreter?.();
    };
  }, [rtkActif]);

  const position = rtkActif && pont.fix ? depuisFix(pont.fix) : positionTelephone;
  return { position, erreurGps };
}
