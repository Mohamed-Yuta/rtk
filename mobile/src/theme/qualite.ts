import { couleurs } from './couleurs';

/**
 * Couleur d'une position selon sa qualite, avec le meme code que la carte de
 * la plateforme web (variables --fix-* de web/src/index.css) : carte, liste
 * des bornes et bandeau d'etat disent donc la meme chose.
 *
 * Echelle NMEA du champ 6 de la trame GGA :
 * 0 aucune, 1 GPS autonome, 2 DGPS/SBAS, 4 RTK fixe, 5 RTK flottant.
 */
export function couleurQualite(qualiteFix: number | null, rtk = true) {
  if (!rtk) return couleurs.fixGps;
  switch (qualiteFix) {
    case 4: return couleurs.fixRtk;
    case 5: return couleurs.fixFlottant;
    case 2:
    case 9: return couleurs.fixDgps;
    case 1: return couleurs.fixGps;
    default: return couleurs.fixAucun;
  }
}

/** Fond pale assorti, pour un bandeau ou une pastille. */
export function fondQualite(qualiteFix: number | null, rtk = true) {
  if (rtk && qualiteFix === 4) return couleurs.succesClair;
  if (rtk && qualiteFix === 5) return couleurs.infoClair;
  if (rtk && (qualiteFix === 2 || qualiteFix === 9)) return couleurs.alerteClair;
  return couleurs.surfaceDouce;
}

/**
 * Couleur de texte lisible sur la couleur de qualite. On ne devine pas avec
 * un seuil : on garde, de l'encre ou du blanc, celle qui contraste le plus.
 * Sans cela le blanc sur l'ambre du DGPS tombe a 2,3:1, donc illisible.
 */
export function texteSurQualite(qualiteFix: number | null, rtk = true) {
  const fond = couleurQualite(qualiteFix, rtk);
  return contraste(couleurs.texteFort, fond) >= contraste(couleurs.texteInverse, fond)
    ? couleurs.texteFort
    : couleurs.texteInverse;
}

/** Rapport de contraste WCAG entre deux couleurs #RRGGBB. */
function contraste(a: string, b: string) {
  const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
}

/** Luminance relative WCAG d'une couleur #RRGGBB. */
function luminance(hex: string) {
  const canaux = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lineaires = canaux.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lineaires[0] + 0.7152 * lineaires[1] + 0.0722 * lineaires[2];
}
