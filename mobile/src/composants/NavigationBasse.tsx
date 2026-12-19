import { Pressable, StyleSheet, Text, View } from 'react-native';

import { navigation, type OngletNavigation } from '../donnees/navigation';
import { couleurs } from '../theme/couleurs';

export type { OngletNavigation };

type Proprietes = {
  ongletActif: OngletNavigation;
  onLeve?: () => void;
  onReglages?: () => void;
  onSync?: () => void;
  /**
   * Dossiers en attente d'envoi. Affiché sur l'onglet de synchronisation :
   * l'agent voit qu'il lui reste du travail à remonter sans ouvrir l'écran.
   */
  enAttente?: number;
};

export function NavigationBasse(proprietes: Proprietes) {
  const { enAttente = 0, ongletActif, onLeve, onReglages, onSync } = proprietes;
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
            <View>
              <Icone color={actif ? couleurs.primaireFonce : '#737373'} size={25} strokeWidth={2.6} />
              {cle === 'sync' && enAttente > 0 ? (
                <View style={styles.compteur}>
                  <Text style={styles.texteCompteur}>{enAttente > 9 ? '9+' : enAttente}</Text>
                </View>
              ) : null}
            </View>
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
    borderTopColor: '#E5E5E5',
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
    shadowColor: '#0A0A0A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  item: {
    alignItems: 'center',
    borderRadius: 12,
    gap: 4,
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 76,
  },
  itemActif: {
    backgroundColor: '#E6F2EF',
    borderColor: '#BFDED7',
    borderWidth: 1,
  },
  compteur: {
    alignItems: 'center',
    backgroundColor: couleurs.alerte,
    borderRadius: 999,
    justifyContent: 'center',
    minWidth: 18,
    paddingHorizontal: 4,
    paddingVertical: 1,
    position: 'absolute',
    right: -8,
    top: -5,
  },
  texteCompteur: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  texte: { color: '#737373', fontSize: 11, fontWeight: '700' },
  texteActif: { color: couleurs.primaireFonce },
});
