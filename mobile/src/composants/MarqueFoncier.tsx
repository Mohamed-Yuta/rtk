import Svg, { Circle } from 'react-native-svg';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  couleur?: string;
  taille?: number;
};

/**
 * Marque de la plateforme : anneaux concentriques et satellite en orbite.
 * Reprise de web/src/components/brand.tsx, pour que mobile et web montrent
 * le meme signe.
 */
export function MarqueFoncier({ couleur = couleurs.primaire, taille = 28 }: Proprietes) {
  return (
    <Svg fill="none" height={taille} viewBox="0 0 32 32" width={taille}>
      <Circle cx="16" cy="16" fill={couleur} r="3" />
      <Circle cx="16" cy="16" opacity={0.45} r="8" stroke={couleur} strokeWidth="1.5" />
      <Circle cx="16" cy="16" opacity={0.2} r="13.5" stroke={couleur} strokeWidth="1.5" />
      <Circle cx="29.5" cy="16" fill={couleur} r="2.2" />
    </Svg>
  );
}
