import { RefreshCw } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  chargement?: boolean;
  onSynchroniser: () => void;
  pourcentage: number;
  totalEnAttente: number;
};

export function CarteProgressionSync({ chargement, onSynchroniser, pourcentage, totalEnAttente }: Proprietes) {
  return (
    <View style={styles.carte}>
      <View style={styles.ligneTitre}>
        <View>
          <Text style={styles.surtitre}>Synchronisation</Text>
          <Text style={styles.titre}>File locale</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.pourcentage}>{pourcentage}%</Text>
        </View>
      </View>

      <View style={styles.barre}>
        <View style={[styles.remplissage, { width: `${pourcentage}%` }]} />
      </View>

      <View style={styles.actions}>
        <View>
          <Text style={styles.valeur}>{totalEnAttente}</Text>
          <Text style={styles.attente}>fiches en attente</Text>
        </View>
        <Pressable disabled={chargement} onPress={onSynchroniser} style={[styles.bouton, chargement && styles.boutonDesactive]}>
          <RefreshCw color={couleurs.texteFort} size={22} strokeWidth={3} />
          <Text style={styles.texteBouton}>{chargement ? 'En cours' : 'Synchroniser'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: {
    backgroundColor: couleurs.surface,
    borderColor: '#E3E7EF',
    borderRadius: 18,
    borderWidth: 1,
    elevation: 2,
    padding: 18,
    shadowColor: '#0B1C30',
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  ligneTitre: { alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  surtitre: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '800' },
  titre: { color: couleurs.texteFort, fontSize: 25, fontWeight: '900', marginTop: 4 },
  badge: { backgroundColor: '#FFF4EA', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pourcentage: {
    color: couleurs.orangeFonce,
    fontSize: 15,
    fontWeight: '900',
  },
  barre: {
    backgroundColor: '#EEF2F8',
    borderRadius: 999,
    height: 12,
    marginTop: 18,
    overflow: 'hidden',
  },
  remplissage: { backgroundColor: couleurs.orange, height: '100%' },
  actions: { alignItems: 'center', flexDirection: 'row', gap: 14, marginTop: 18 },
  valeur: { color: couleurs.texteFort, fontSize: 28, fontWeight: '900' },
  attente: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '700' },
  bouton: {
    alignItems: 'center',
    backgroundColor: couleurs.orange,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginLeft: 'auto',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  boutonDesactive: { opacity: 0.62 },
  texteBouton: { color: couleurs.texteFort, fontSize: 14, fontWeight: '900' },
});
