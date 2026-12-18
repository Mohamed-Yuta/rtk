import { ShieldCheck } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

export function CarteLiaison() {
  return (
    <View style={styles.carte}>
      <ShieldCheck color={couleurs.vert} size={24} strokeWidth={2.8} />
      <View style={styles.texte}>
        <Text style={styles.titre}>Connexion serveur</Text>
        <Text style={styles.detail}>Les operations en attente seront envoyees ici.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderColor: '#E3E7EF',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    minHeight: 76,
    padding: 16,
  },
  texte: { flex: 1 },
  titre: { color: couleurs.texteFort, fontSize: 15, fontWeight: '900' },
  detail: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '700', lineHeight: 18, marginTop: 3 },
});
