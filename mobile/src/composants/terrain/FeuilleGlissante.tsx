import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { couleurs, ombre } from '../../theme/couleurs';

type Proprietes = {
  visible: boolean;
  titre: string;
  sousTitre?: string;
  onFermer: () => void;
  children: ReactNode;
  /** Barre d'action collée en bas, toujours visible. */
  pied?: ReactNode;
  /** Occupe presque tout l'écran (formulaires longs). */
  haute?: boolean;
};

/** Panneau qui monte depuis le bas de l'écran. */
export function FeuilleGlissante({ visible, titre, sousTitre, onFermer, children, pied, haute }: Proprietes) {
  return (
    <Modal animationType="slide" onRequestClose={onFermer} statusBarTranslucent transparent visible={visible}>
      <View style={styles.voile}>
        <Pressable onPress={onFermer} style={styles.zoneFermeture} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.panneau, haute && styles.panneauHaut]}>
          <View style={styles.poignee} />
          <View style={styles.entete}>
            <View style={styles.titres}>
              <Text style={styles.titre}>{titre}</Text>
              {sousTitre ? <Text style={styles.sousTitre}>{sousTitre}</Text> : null}
            </View>
            <Pressable hitSlop={10} onPress={onFermer} style={styles.fermer}>
              <X color={couleurs.texteSecondaire} size={20} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {pied ? <View style={styles.pied}>{pied}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  voile: { backgroundColor: couleurs.voile, flex: 1, justifyContent: 'flex-end' },
  zoneFermeture: { flex: 1 },
  panneau: {
    backgroundColor: couleurs.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    maxHeight: '82%', paddingTop: 10, ...ombre,
  },
  panneauHaut: { minHeight: '82%' },
  poignee: { alignSelf: 'center', backgroundColor: couleurs.bordureDouce, borderRadius: 3, height: 5, width: 44 },
  entete: { alignItems: 'flex-start', flexDirection: 'row', gap: 12, paddingHorizontal: 22, paddingTop: 14 },
  titres: { flex: 1 },
  titre: { color: couleurs.texteFort, fontSize: 21, fontWeight: '700', letterSpacing: -0.3 },
  sousTitre: { color: couleurs.texteSecondaire, fontSize: 13, lineHeight: 19, marginTop: 3 },
  fermer: { alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 999, height: 34, justifyContent: 'center', width: 34 },
  contenu: { paddingBottom: 18, paddingHorizontal: 22, paddingTop: 6 },
  pied: { borderTopColor: couleurs.bordureDouce, borderTopWidth: 1, paddingBottom: 26, paddingHorizontal: 22, paddingTop: 14 },
});
