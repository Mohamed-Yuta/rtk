import { Satellite, Smartphone, TriangleAlert } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PositionTerrain } from '../../hooks/usePositionTerrain';
import { couleurs } from '../../theme/couleurs';
import { libelleFixGnss } from '../../types/rtk';

export function formaterPrecision(m: number | null, mesuree: boolean) {
  if (m === null) return '--';
  const valeur = m < 1 ? `${(m * 100).toFixed(1)} cm` : `${m.toFixed(2)} m`;
  return mesuree ? valeur : `~${valeur}`;
}

type Proprietes = {
  position: PositionTerrain | null;
  /** Affiché quand aucun récepteur n'est connecté. */
  onConnecter?: () => void;
  avertissement?: string | null;
};

/** Bandeau de la source de position, repris par les feuilles de levé. */
export function EtatPosition({ position, onConnecter, avertissement }: Proprietes) {
  const rtk = position?.source === 'RTK';

  return (
    <>
      <View style={[styles.bandeau, rtk ? styles.bandeauRtk : styles.bandeauTelephone]}>
        {rtk ? <Satellite color={couleurs.succesFonce} size={20} /> : <Smartphone color={couleurs.info} size={20} />}
        <View style={styles.details}>
          <Text style={styles.titre}>{rtk ? `Récepteur · ${libelleFixGnss(position.qualiteFix)}` : 'GPS du téléphone'}</Text>
          <Text style={styles.texte}>
            {position
              ? `Précision ${formaterPrecision(position.precisionM, position.precisionMesuree)}`
                + (position.satellites !== null ? ` · ${position.satellites} satellites` : '')
                + (position.hdop !== null ? ` · HDOP ${position.hdop.toFixed(1)}` : '')
              : 'Recherche de la position…'}
          </Text>
        </View>
        {!rtk && onConnecter ? (
          <Pressable onPress={onConnecter} style={styles.bouton}>
            <Text style={styles.texteBouton}>Connecter</Text>
          </Pressable>
        ) : null}
      </View>

      {!rtk && position ? (
        <Avertissement texte="Le GPS du téléphone donne une précision métrique, insuffisante pour un bornage réglementaire." />
      ) : null}
      {avertissement ? <Avertissement texte={avertissement} /> : null}
    </>
  );
}

export function Avertissement({ texte }: { texte: string }) {
  return (
    <View style={styles.avertissement}>
      <TriangleAlert color={couleurs.primaireFonce} size={17} />
      <Text style={styles.texteAvertissement}>{texte}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bandeau: { alignItems: 'center', borderRadius: 12, flexDirection: 'row', gap: 12, marginTop: 8, padding: 14 },
  bandeauRtk: { backgroundColor: couleurs.succesClair },
  bandeauTelephone: { backgroundColor: couleurs.surfaceDouce },
  details: { flex: 1 },
  titre: { color: couleurs.texteFort, fontSize: 14, fontWeight: '700' },
  texte: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 18, marginTop: 2 },
  bouton: { backgroundColor: couleurs.surface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  texteBouton: { color: couleurs.info, fontSize: 12, fontWeight: '700' },
  avertissement: { alignItems: 'flex-start', backgroundColor: couleurs.primaireClair, borderRadius: 12, flexDirection: 'row', gap: 9, marginTop: 10, padding: 12 },
  texteAvertissement: { color: couleurs.primaireFonce, flex: 1, fontSize: 12, fontWeight: '700', lineHeight: 18 },
});
