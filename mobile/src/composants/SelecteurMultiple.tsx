import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChampSelection, LigneChoix } from './ChampSelection';
import { couleurs } from '../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX } from '../theme/mesures';
import { libelleChoix, type Choix } from '../types/foncier';

type Proprietes = {
  libelle: string;
  choix: Choix;
  valeurs: string[];
  onChange: (valeurs: string[]) => void;
};

/** Liste déroulante à choix multiple, présentée comme un champ de saisie. */
export function SelecteurMultiple({ libelle, choix, valeurs, onChange }: Proprietes) {
  const [ouvert, definirOuvert] = useState(false);

  const basculer = (v: string) => {
    onChange(valeurs.includes(v) ? valeurs.filter((x) => x !== v) : [...valeurs, v]);
  };

  return (
    <ChampSelection
      invite="Aucun"
      libelle={libelle}
      onFermer={() => definirOuvert(false)}
      onOuvrir={() => definirOuvert(true)}
      ouvert={ouvert}
      pied={(
        <Pressable onPress={() => definirOuvert(false)} style={styles.bouton}>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteBouton}>
            {valeurs.length ? `Valider (${valeurs.length})` : 'Fermer'}
          </Text>
        </Pressable>
      )}
      resume={valeurs.map((v) => libelleChoix(choix, v)).join(', ')}
    >
      {choix.map(([v, texte]) => {
        const actif = valeurs.includes(v);
        return (
          <LigneChoix
            actif={actif}
            key={v}
            libelle={texte}
            marque={(
              <View style={[styles.case, actif && styles.caseCochee]}>
                {actif ? <Check color="#FFFFFF" size={13} strokeWidth={3.5} /> : null}
              </View>
            )}
            onPress={() => basculer(v)}
          />
        );
      })}
    </ChampSelection>
  );
}

const styles = StyleSheet.create({
  case: {
    alignItems: 'center', borderColor: couleurs.bordure, borderRadius: 6, borderWidth: 1.5,
    height: 22, justifyContent: 'center', width: 22,
  },
  caseCochee: { backgroundColor: couleurs.primaire, borderColor: couleurs.primaire },
  bouton: {
    alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 10,
    justifyContent: 'center', minHeight: CIBLE_TACTILE, paddingVertical: 12,
  },
  texteBouton: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
