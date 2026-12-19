import { ChevronDown, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { couleurs, ombre } from '../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX } from '../theme/mesures';

type Proprietes = {
  libelle: string;
  /** Ce que le champ affiche une fois fermé : le choix fait, ou rien. */
  resume: string;
  /** Texte grisé quand rien n'est choisi. */
  invite: string;
  ouvert: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  children: ReactNode;
  /** Bouton de validation, pour un choix multiple. */
  pied?: ReactNode;
};

/**
 * Champ de sélection ayant exactement l'allure des champs de saisie :
 * même cadre, même hauteur, même libellé. Le formulaire reste d'un seul
 * tenant, au lieu d'alterner lignes de saisie et grappes de pastilles.
 *
 * La liste s'ouvre par-dessus, ce qui tient quel que soit le nombre de
 * choix et ne pousse jamais le reste du formulaire vers le bas.
 */
export function ChampSelection(proprietes: Proprietes) {
  const { libelle, resume, invite, ouvert, onOuvrir, onFermer, children, pied } = proprietes;

  return (
    <View style={styles.groupe}>
      <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.libelle}>{libelle}</Text>
      <Pressable onPress={onOuvrir} style={styles.zone}>
        <Text
          maxFontSizeMultiplier={MULTIPLICATEUR_MAX}
          numberOfLines={1}
          style={[styles.valeur, !resume && styles.invite]}
        >
          {resume || invite}
        </Text>
        <ChevronDown color={couleurs.texteSecondaire} size={18} />
      </Pressable>

      <Modal animationType="fade" onRequestClose={onFermer} transparent visible={ouvert}>
        <Pressable onPress={onFermer} style={styles.voile}>
          {/* Un appui dans la liste ne doit pas la refermer. */}
          <Pressable onPress={(e) => e.stopPropagation()} style={styles.panneau}>
            <View style={styles.entete}>
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.titre}>{libelle}</Text>
              <Pressable hitSlop={10} onPress={onFermer} style={styles.fermer}>
                <X color={couleurs.texteSecondaire} size={18} />
              </Pressable>
            </View>
            <ScrollView bounces={false} style={styles.liste}>{children}</ScrollView>
            {pied ? <View style={styles.pied}>{pied}</View> : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Une ligne de la liste : libellé à gauche, marque de sélection à droite. */
export function LigneChoix({ actif, libelle, marque, onPress }: {
  actif: boolean; libelle: string; marque: ReactNode; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.ligne, actif && styles.ligneActive]}>
      <Text
        maxFontSizeMultiplier={MULTIPLICATEUR_MAX}
        style={[styles.texteLigne, actif && styles.texteLigneActif]}
      >
        {libelle}
      </Text>
      {marque}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  groupe: { marginTop: 18 },
  libelle: { color: couleurs.texteSecondaire, fontSize: 14, fontWeight: '700', marginBottom: 8 },
  zone: {
    alignItems: 'center', backgroundColor: couleurs.fond, borderColor: couleurs.bordure,
    borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 10,
    minHeight: 58, paddingHorizontal: 16,
  },
  valeur: { color: couleurs.texteFort, flex: 1, fontSize: 16, fontWeight: '600' },
  invite: { color: couleurs.grisDesactive, fontWeight: '500' },

  voile: { backgroundColor: couleurs.voile, flex: 1, justifyContent: 'center', padding: 24 },
  panneau: {
    backgroundColor: couleurs.surface, borderRadius: 16, maxHeight: '78%', overflow: 'hidden',
    ...ombre,
  },
  entete: {
    alignItems: 'center', borderBottomColor: couleurs.bordureDouce, borderBottomWidth: 1,
    flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingVertical: 14,
  },
  titre: { color: couleurs.texteFort, flex: 1, fontSize: 16, fontWeight: '700' },
  fermer: { alignItems: 'center', height: 28, justifyContent: 'center', width: 28 },
  liste: { paddingHorizontal: 8 },
  ligne: {
    alignItems: 'center', borderRadius: 10, flexDirection: 'row', gap: 12,
    justifyContent: 'space-between', minHeight: CIBLE_TACTILE, paddingHorizontal: 12,
    paddingVertical: 12,
  },
  ligneActive: { backgroundColor: couleurs.primaireClair },
  texteLigne: { color: couleurs.texteFort, flex: 1, fontSize: 15, fontWeight: '600' },
  texteLigneActif: { color: couleurs.primaireFonce, fontWeight: '700' },
  pied: {
    borderTopColor: couleurs.bordureDouce, borderTopWidth: 1, paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
