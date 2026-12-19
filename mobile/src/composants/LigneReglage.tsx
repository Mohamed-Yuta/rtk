import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  description: string;
  Icone: LucideIcon;
  onPress?: () => void;
  titre: string;
  valeur?: string;
};

export function LigneReglage({ description, Icone, onPress, titre, valeur }: Proprietes) {
  return (
    <Pressable onPress={onPress} style={styles.ligne}>
      <View style={styles.icone}>
        <Icone color={couleurs.primaireFonce} size={22} strokeWidth={2.5} />
      </View>
      <View style={styles.contenu}>
        <Text style={styles.titre}>{titre}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      {valeur ? <Text style={styles.valeur}>{valeur}</Text> : null}
      {onPress ? <ChevronRight color={couleurs.grisDesactive} size={20} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ligne: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 74,
    padding: 12,
  },
  icone: {
    alignItems: 'center',
    backgroundColor: '#E6F2EF',
    borderRadius: 10,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  contenu: { flex: 1 },
  titre: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },
  description: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 17, marginTop: 3 },
  valeur: { color: couleurs.info, fontSize: 12, fontWeight: '700' },
});
