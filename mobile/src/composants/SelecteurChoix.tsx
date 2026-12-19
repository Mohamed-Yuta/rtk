import { Check } from 'lucide-react-native';
import { useState } from 'react';

import { ChampSelection, LigneChoix } from './ChampSelection';
import { couleurs } from '../theme/couleurs';
import { libelleChoix, type Choix } from '../types/foncier';

type Proprietes = {
  libelle: string;
  choix: Choix;
  valeur: string;
  onChange: (valeur: string) => void;
};

/** Liste déroulante à choix unique, présentée comme un champ de saisie. */
export function SelecteurChoix({ libelle, choix, valeur, onChange }: Proprietes) {
  const [ouvert, definirOuvert] = useState(false);

  return (
    <ChampSelection
      invite="Choisir…"
      libelle={libelle}
      onFermer={() => definirOuvert(false)}
      onOuvrir={() => definirOuvert(true)}
      ouvert={ouvert}
      resume={valeur ? libelleChoix(choix, valeur) : ''}
    >
      {choix.map(([v, texte]) => (
        <LigneChoix
          actif={v === valeur}
          key={v}
          libelle={texte}
          marque={v === valeur ? <Check color={couleurs.primaire} size={18} strokeWidth={3} /> : null}
          onPress={() => {
            // Toucher le choix déjà fait l'enlève : utile pour un champ facultatif.
            onChange(v === valeur ? '' : v);
            definirOuvert(false);
          }}
        />
      ))}
    </ChampSelection>
  );
}
