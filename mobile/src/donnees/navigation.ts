import { Crosshair, RefreshCw, Settings } from 'lucide-react-native';

import type { IconeMobile } from '../types/icones';

export type OngletNavigation = 'leve' | 'sync' | 'reglages';

export const navigation: { cle: OngletNavigation; Icone: IconeMobile; libelle: string }[] = [
  { cle: 'leve', Icone: Crosshair, libelle: 'Leve' },
  { cle: 'sync', Icone: RefreshCw, libelle: 'Synchro' },
  { cle: 'reglages', Icone: Settings, libelle: 'Reglages' },
];
