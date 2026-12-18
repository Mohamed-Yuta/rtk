import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  identifiant: string;
  details: string;
  statut: string;
  couleur: string;
  bordure: string;
  fondIcone: string;
  Icone: LucideIcon;
  IconeStatut?: LucideIcon;
  onRelancer?: () => void;
};

export function LigneSynchronisation(proprietes: Proprietes) {
  const { Icone, IconeStatut, bordure, couleur, details, fondIcone, identifiant, onRelancer, statut } = proprietes;
  const enErreur = statut === 'Erreur';

  const fond = enErreur ? styles.ligneErreur : null;

  return (
    <View style={[styles.ligne, fond]}>
      <View style={[styles.bordure, { backgroundColor: bordure }]} />
      <View style={[styles.iconeBloc, { backgroundColor: fondIcone }]}>
        <Icone color={couleur} size={30} strokeWidth={2.4} />
      </View>

      <View style={styles.contenu}>
        <Text style={[styles.identifiant, enErreur && styles.texteErreur]}>{identifiant}</Text>
        <Text style={[styles.details, enErreur && styles.texteErreur]}>{details}</Text>
      </View>

      <View style={styles.zoneStatut}>
        <View style={styles.statut}>
          {IconeStatut ? <IconeStatut color={couleur} size={24} strokeWidth={3} /> : null}
          <Text style={[styles.texteStatut, { color: couleur }]}>{statut}</Text>
        </View>
        {enErreur ? (
          <Pressable onPress={onRelancer} style={styles.boutonErreur}>
            <Text style={styles.texteBouton}>Relancer</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderColor: '#E3E7EF',
    borderRadius: 16,
    borderWidth: 1,
    elevation: 1,
    flexDirection: 'row',
    minHeight: 92,
    overflow: 'hidden',
    shadowColor: '#0B1C30',
    shadowOpacity: 0.04,
    shadowRadius: 10,
  },
  ligneErreur: { backgroundColor: couleurs.rougeClair, borderColor: couleurs.rouge },
  bordure: { alignSelf: 'stretch', width: 5 },
  iconeBloc: {
    alignItems: 'center',
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    marginLeft: 14,
    width: 52,
  },
  contenu: { flex: 1, paddingHorizontal: 12 },
  identifiant: { color: couleurs.texteFort, fontSize: 14, fontWeight: '900' },
  details: { color: '#737780', fontSize: 12, fontWeight: '700', lineHeight: 18, marginTop: 4 },
  texteErreur: { color: couleurs.rouge },
  zoneStatut: { alignItems: 'flex-end', gap: 8, paddingRight: 12 },
  statut: { alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 999, flexDirection: 'row', gap: 5, paddingHorizontal: 8, paddingVertical: 6 },
  texteStatut: { fontSize: 10, fontWeight: '900' },
  boutonErreur: {
    backgroundColor: couleurs.rouge,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  texteBouton: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
});
