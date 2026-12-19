import { ChevronRight, Trash2 } from 'lucide-react-native';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { FeuilleGlissante } from './FeuilleGlissante';
import { supprimerBorne } from '../../services/foncierLocal';
import { bilanContour, formaterLongueur, formaterSurface, limitesDuContour } from '../../services/geometrieBornes';
import { couleurs } from '../../theme/couleurs';
import { couleurQualite, texteSurQualite } from '../../theme/qualite';
import { NATURES_BORNE, libelleChoix, type Borne } from '../../types/foncier';
import { libelleFixGnss } from '../../types/rtk';

type Proprietes = {
  visible: boolean;
  bornes: Borne[];
  onFermer: () => void;
  onOuvrirLimite: (ordreDepart: number) => void;
  onOuvrirBorne: (ordre: number) => void;
  recharger: () => Promise<void>;
};

function couleurBorne(b: Borne) {
  return couleurQualite(b.qualiteFix, b.methode === 'RTK');
}

function precision(b: Borne) {
  if (b.precisionM === null) return 'précision inconnue';
  const valeur = b.precisionM < 1 ? `${(b.precisionM * 100).toFixed(1)} cm` : `${b.precisionM.toFixed(2)} m`;
  return `${b.precisionMesuree ? '' : '~'}${valeur}`;
}

/** Bornes levées, surface du contour et accès aux limites. */
export function FeuilleBornes({ visible, bornes, onFermer, onOuvrirLimite, onOuvrirBorne, recharger }: Proprietes) {
  const bilan = bilanContour(bornes);
  const limites = limitesDuContour(bornes);

  const supprimer = (b: Borne) => {
    Alert.alert(`Supprimer ${b.nom} ?`, 'Les bornes suivantes seront renumérotées, et la limite saisie pour cette borne sera perdue.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void supprimerBorne(b).then(recharger) },
    ]);
  };

  return (
    <FeuilleGlissante
      haute
      onFermer={onFermer}
      sousTitre={bilan.ferme
        ? `Surface ${formaterSurface(bilan.surfaceM2)} · périmètre ${formaterLongueur(bilan.perimetreM)}`
        : bilan.probleme ?? undefined}
      titre={`${bornes.length} borne${bornes.length > 1 ? 's' : ''}`}
      visible={visible}
    >
      {bornes.length === 0 ? <Text style={styles.aide}>Aucune borne levée pour l’instant.</Text> : null}

      {bornes.map((b) => {
        const limite = limites.find((l) => l.debut.ordre === b.ordre);
        const renseignee = Boolean(b.voisinNom || b.voisinType || b.limiteObstacles.length);
        return (
          <View key={b.id} style={styles.bloc}>
            <Pressable onPress={() => onOuvrirBorne(b.ordre)} style={styles.ligne}>
              <View style={[styles.pastille, { backgroundColor: couleurBorne(b) }]}>
                <Text style={[styles.textePastille, { color: texteSurQualite(b.qualiteFix, b.methode === 'RTK') }]}>
                  {b.nom}
                </Text>
              </View>
              <View style={styles.details}>
                <Text style={styles.titre}>
                  {libelleChoix(NATURES_BORNE, b.nature)} · {b.methode === 'RTK' ? libelleFixGnss(b.qualiteFix) : 'GPS téléphone'}
                </Text>
                <Text style={styles.texte}>{b.latitude.toFixed(8)}, {b.longitude.toFixed(8)}</Text>
                <Text style={styles.texte}>
                  {precision(b)}
                  {b.hauteurM !== null ? ` · h ${b.hauteurM.toFixed(2)} m` : ''}
                  {b.nombreEpoques > 1 ? ` · ${b.nombreEpoques} époques` : ''}
                  {b.donneesGnss?.forcee ? ' · forcée' : ''}
                </Text>
              </View>
              <Pressable hitSlop={8} onPress={() => supprimer(b)} style={styles.boutonSupprimer}>
                <Trash2 color={couleurs.danger} size={16} />
              </Pressable>
            </Pressable>
            {limite ? (
              <Pressable onPress={() => onOuvrirLimite(b.ordre)} style={[styles.limite, renseignee && styles.limiteRenseignee]}>
                <Text style={styles.texteLimite}>
                  {b.nom} → {limite.fin.nom} · {formaterLongueur(limite.longueurM)}
                  {renseignee ? ` · ${[b.voisinNom, b.limiteObstacles.length ? `${b.limiteObstacles.length} obstacle${b.limiteObstacles.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ')}` : ' · voisin à saisir'}
                </Text>
                <ChevronRight color={couleurs.texteSecondaire} size={16} />
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </FeuilleGlissante>
  );
}

const styles = StyleSheet.create({
  aide: { color: couleurs.texteSecondaire, fontSize: 14, marginTop: 10 },
  bloc: { backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce, borderRadius: 12, borderWidth: 1, marginTop: 10, padding: 12 },
  ligne: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  pastille: { alignItems: 'center', borderRadius: 12, height: 42, justifyContent: 'center', minWidth: 46, paddingHorizontal: 6 },
  textePastille: { fontSize: 13, fontWeight: '700' },
  details: { flex: 1 },
  titre: { color: couleurs.texteFort, fontSize: 13, fontWeight: '700' },
  texte: { color: couleurs.texteSecondaire, fontSize: 11, marginTop: 2 },
  boutonSupprimer: { alignItems: 'center', backgroundColor: couleurs.dangerClair, borderRadius: 10, height: 34, justifyContent: 'center', width: 34 },
  limite: { alignItems: 'center', backgroundColor: couleurs.primaireClair, borderRadius: 10, flexDirection: 'row', gap: 6, marginTop: 10, paddingHorizontal: 11, paddingVertical: 9 },
  limiteRenseignee: { backgroundColor: couleurs.succesClair },
  texteLimite: { color: couleurs.texteFort, flex: 1, fontSize: 11, fontWeight: '600' },
});
