/**
 * Palette de la plateforme, reprise telle quelle de web/src/index.css.
 *
 * Le web est en oklch ; les valeurs ci-dessous en sont la conversion exacte
 * en sRGB. Surfaces neutres (shadcn neutral), accent turquoise, et une
 * couleur par qualite de fix partagee avec la carte du web.
 */
export const couleurs = {
  // --- Surfaces ---
  /** --background des zones d'application (bg-muted/30 cote web). */
  fond: '#FAFAF5',
  /** --card */
  surface: '#FFFFFF',
  /** --muted / --secondary */
  surfaceDouce: '#F5F5F5',
  /** Teinte tres claire de l'accent, pour un element selectionne. */
  surfaceActive: '#E6F2EF',
  surfaceDesactivee: '#F5F5F5',

  // --- Texte ---
  /** --foreground */
  texteFort: '#0A0A0A',
  /** --muted-foreground */
  texteSecondaire: '#737373',
  /** --primary-foreground, sur un fond accent ou sombre. */
  texteInverse: '#FAFAFA',

  // --- Traits ---
  /** --border / --input */
  bordure: '#E5E5E5',
  bordureDouce: '#F0F0F0',
  /** Neutre sombre des surfaces pleines (--card du theme sombre). */
  encre: '#171717',

  // --- Accent de la plateforme (turquoise) ---
  /** --primary */
  primaire: '#007763',
  /** Variante foncee, lisible sur primaireClair. */
  primaireFonce: '#00584A',
  /** --ring */
  primaireVif: '#169B86',
  primaireClair: '#E6F2EF',

  // --- Qualite de fix : memes couleurs que la carte du web ---
  /** --fix-rtk : RTK fixe */
  fixRtk: '#2E9E52',
  /** --fix-float : RTK flottant */
  fixFlottant: '#288DD4',
  /** --fix-dgps : DGPS / SBAS */
  fixDgps: '#E49E22',
  /** --fix-gps : GPS autonome */
  fixGps: '#E75C3A',
  /** --fix-none : aucune position */
  fixAucun: '#8F8F8F',

  // --- Etats ---
  succes: '#2E9E52',
  succesFonce: '#1F6F3A',
  succesClair: '#E9F6ED',
  info: '#288DD4',
  infoClair: '#E8F2FB',
  alerte: '#E49E22',
  alerteFonce: '#9A6508',
  alerteClair: '#FDF3E2',
  /** --destructive */
  danger: '#E7000B',
  dangerClair: '#FDECEC',

  grisDesactive: '#A3A3A3',
  voile: 'rgba(10, 10, 10, 0.45)',
} as const;

/** Ombre portee douce, identique sur Android et iOS. */
export const ombre = {
  elevation: 6,
  shadowColor: '#0A0A0A',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.10,
  shadowRadius: 12,
} as const;

export const ombreLegere = {
  elevation: 2,
  shadowColor: '#0A0A0A',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.07,
  shadowRadius: 4,
} as const;
