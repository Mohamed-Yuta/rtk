import { Pressable, StyleSheet, Text, View } from 'react-native';

import { navigation, type OngletNavigation } from '../donnees/navigation';
import { couleurs } from '../theme/couleurs';

export type { OngletNavigation };

type Proprietes = {
  ongletActif: OngletNavigation;
  onLeve?: () => void;
  onReglages?: () => void;
  onSync?: () => void;
};

export function NavigationBasse(proprietes: Proprietes) {
  const { ongletActif, onLeve, onReglages, onSync } = proprietes;
  const actions: Partial<Record<OngletNavigation, () => void>> = {
    leve: onLeve,
    reglages: onReglages,
    sync: onSync,
  };

  return (
    <View style={styles.navigation}>
      {navigation.map(({ Icone, cle, libelle }) => {
        const actif = cle === ongletActif;

        return (
          <Pressable key={cle} onPress={actions[cle]} style={[styles.item, actif && styles.itemActif]}>
            <Icone color={actif ? couleurs.orangeFonce : '#76777D'} size={25} strokeWidth={2.6} />
            <Text style={[styles.texte, actif && styles.texteActif]}>{libelle}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  navigation: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderTopColor: '#E3E7EF',
    borderTopWidth: 1,
    bottom: 0,
    elevation: 14,
    flexDirection: 'row',
    height: 78,
    justifyContent: 'space-around',
    left: 0,
    paddingHorizontal: 10,
    position: 'absolute',
    right: 0,
    shadowColor: '#0B1C30',
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  item: {
    alignItems: 'center',
    borderRadius: 18,
    gap: 4,
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 76,
  },
  itemActif: {
    backgroundColor: '#FFF4EA',
    borderColor: '#FED7AA',
    borderWidth: 1,
  },
  texte: { color: '#76777D', fontSize: 11, fontWeight: '900' },
  texteActif: { color: couleurs.orangeFonce },
});
