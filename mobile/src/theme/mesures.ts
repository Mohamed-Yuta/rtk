import { useWindowDimensions } from 'react-native';

/** Largeur de reference : un telephone courant (Pixel 7, iPhone 14). */
const LARGEUR_REFERENCE = 390;

/**
 * Facteur d'echelle tire de la largeur reelle de l'ecran, borne pour rester
 * lisible partout : un petit Galaxy A (320 dp) ne descend pas sous 0,88, une
 * tablette ne gonfle pas le texte au-dela de 1,15.
 */
export function useEchelle() {
  const { width } = useWindowDimensions();
  return Math.min(1.15, Math.max(0.88, width / LARGEUR_REFERENCE));
}

/** Vrai sur les ecrans etroits : 320 a 360 dp (Galaxy A0x, vieux iPhone SE). */
export function useEcranEtroit() {
  const { width } = useWindowDimensions();
  return width < 360;
}

/**
 * Taille mise a l'echelle de l'ecran, arrondie au demi-point.
 * `t(16)` donne 14 sur un petit telephone et 18 sur une tablette.
 */
export function useTaille() {
  const echelle = useEchelle();
  return (valeur: number) => Math.round(valeur * echelle * 2) / 2;
}

/**
 * Plafond d'agrandissement du texte systeme. Un agent peut regler son
 * telephone en tres grandes polices ; sans plafond, les libelles debordent
 * et les boutons deviennent inutilisables. 1,3 reste confortable.
 */
export const MULTIPLICATEUR_MAX = 1.3;

/** Hauteur minimale d'une zone tactile (recommandation Android). */
export const CIBLE_TACTILE = 48;
