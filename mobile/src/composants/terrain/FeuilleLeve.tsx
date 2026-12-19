import { Crosshair, Link2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { EtatPosition } from './EtatPosition';
import { FeuilleGlissante } from './FeuilleGlissante';
import { ChampFormulaire } from '../ChampFormulaire';
import { SelecteurChoix } from '../SelecteurChoix';
import { useCaptureBorne } from '../../hooks/useCaptureBorne';
import type { PontRtk } from '../../hooks/usePontRtk';
import type { PositionTerrain } from '../../hooks/usePositionTerrain';
import { verifierFix } from '../../services/captureRtk';
import {
  ajouterBorne,
  bornesVoisinesProches,
  mesureDepuisBorneVoisine,
  type BorneVoisine,
} from '../../services/foncierLocal';
import { EPOQUES_MOYENNAGE, enregistrerMoyennage, lireMoyennage } from '../../services/rtk';
import { couleurs } from '../../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX } from '../../theme/mesures';
import { NATURES_BORNE, type Borne } from '../../types/foncier';

type Proprietes = {
  visible: boolean;
  parcelleId: string;
  nomPropose: string;
  position: PositionTerrain | null;
  pont: PontRtk;
  onFermer: () => void;
  /** Borne enregistrée : l'écran enchaîne sur la limite précédente. */
  onBorneLevee: (borne: Borne) => void;
  onOuvrirRecepteur: () => void;
};

export function FeuilleLeve(proprietes: Proprietes) {
  const { visible, parcelleId, nomPropose, position, pont, onFermer, onBorneLevee, onOuvrirRecepteur } = proprietes;
  const { capturer, enCours } = useCaptureBorne(pont, position);
  const [nom, definirNom] = useState(nomPropose);
  const [nature, definirNature] = useState('borne_beton');
  const [moyennage, definirMoyennage] = useState(false);
  const [erreur, definirErreur] = useState('');
  const [voisines, definirVoisines] = useState<BorneVoisine[]>([]);

  useEffect(() => {
    if (!visible) return;
    definirNom(nomPropose);
    definirErreur('');
    void lireMoyennage().then(definirMoyennage);
  }, [visible, nomPropose]);

  // Une borne deja levee tout pres appartient sans doute a la parcelle
  // mitoyenne : la reprendre evite deux points pour une seule limite.
  useEffect(() => {
    if (!visible || !position) { definirVoisines([]); return; }
    let vivant = true;
    void bornesVoisinesProches(parcelleId, position.latitude, position.longitude)
      .then((trouvees) => { if (vivant) definirVoisines(trouvees); });
    return () => { vivant = false; };
  }, [visible, parcelleId, position?.latitude, position?.longitude]);

  const changerMoyennage = (actif: boolean) => {
    definirMoyennage(actif);
    void enregistrerMoyennage(actif);
  };

  const lever = async () => {
    definirErreur('');
    try {
      const nomFinal = nom.trim() || nomPropose;
      const mesure = await capturer(nomFinal, moyennage);
      if (!mesure) return;
      onBorneLevee(await ajouterBorne(parcelleId, mesure, nature, nomFinal));
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Levé impossible.');
    }
  };

  const reprendreVoisine = async (voisine: BorneVoisine) => {
    definirErreur('');
    try {
      const nomFinal = nom.trim() || nomPropose;
      const mesure = mesureDepuisBorneVoisine(voisine.borne);
      onBorneLevee(await ajouterBorne(parcelleId, mesure, voisine.borne.nature, nomFinal));
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Reprise impossible.');
    }
  };

  const rtk = position?.source === 'RTK';
  const verdict = rtk ? verifierFix(pont.fix) : null;
  /** Ambre quand il faudra forcer : la couleur annonce ce que fera l'appui. */
  const forcageNecessaire = Boolean(verdict && !verdict.ok && verdict.forcable);

  return (
    <FeuilleGlissante
      onFermer={onFermer}
      pied={(
        <Pressable
          disabled={!position || enCours !== null}
          onPress={() => void lever()}
          style={[
            styles.bouton,
            forcageNecessaire && styles.boutonForce,
            (!position || enCours !== null) && styles.desactive,
          ]}
        >
          {enCours ? <ActivityIndicator color="#FFFFFF" /> : <Crosshair color="#FFFFFF" size={20} />}
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteBouton}>
            {enCours ?? (forcageNecessaire
              ? `Forcer ${nom.trim() || nomPropose}`
              : `Enregistrer ${nom.trim() || nomPropose}`)}
          </Text>
        </Pressable>
      )}
      sousTitre="La position est enregistrée avec toutes les données brutes du récepteur."
      titre={`Lever ${nomPropose}`}
      visible={visible}
    >
      <EtatPosition
        avertissement={verdict && !verdict.ok ? verdict.raison : null}
        onConnecter={onOuvrirRecepteur}
        position={position}
      />

      {voisines.length ? (
        <View style={styles.partage}>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.titrePartage}>
            Borne déjà levée ici
          </Text>
          {voisines.slice(0, 3).map((voisine) => (
            <Pressable
              key={voisine.borne.id}
              onPress={() => void reprendreVoisine(voisine)}
              style={styles.lignePartage}
            >
              <Link2 color={couleurs.info} size={16} />
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.textePartage}>
                {voisine.borne.nom} de {voisine.parcelleReference}
                {' · '}
                {voisine.distanceM < 1
                  ? `${Math.round(voisine.distanceM * 100)} cm`
                  : `${voisine.distanceM.toFixed(1)} m`}
              </Text>
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.lienPartage}>Reprendre</Text>
            </Pressable>
          ))}
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.notePartage}>
            Reprendre garde exactement le même point pour les deux parcelles.
          </Text>
        </View>
      ) : null}

      <ChampFormulaire libelle="Nom de la borne" onChangeText={definirNom} placeholder={nomPropose} valeur={nom} />
      <SelecteurChoix choix={NATURES_BORNE} libelle="Nature" onChange={(v) => definirNature(v || 'borne_beton')} valeur={nature} />

      {rtk ? (
        <View style={styles.ligneOption}>
          <View style={styles.details}>
            <Text style={styles.titreOption}>Moyenner {EPOQUES_MOYENNAGE} époques</Text>
            <Text style={styles.texte}>Plus précis, demande quelques secondes d’immobilité.</Text>
          </View>
          <Switch onValueChange={changerMoyennage} trackColor={{ true: couleurs.primaire }} value={moyennage} />
        </View>
      ) : null}

      {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
    </FeuilleGlissante>
  );
}

const styles = StyleSheet.create({
  details: { flex: 1 },
  titreOption: { color: couleurs.texteFort, fontSize: 14, fontWeight: '700' },
  texte: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 18, marginTop: 2 },
  ligneOption: { alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 10, flexDirection: 'row', gap: 10, marginTop: 18, paddingHorizontal: 14, paddingVertical: 8 },
  erreur: { backgroundColor: couleurs.dangerClair, borderRadius: 12, color: couleurs.danger, fontSize: 13, fontWeight: '600', marginTop: 14, padding: 12 },
  bouton: { alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 12, flexDirection: 'row', gap: 10, justifyContent: 'center', minHeight: 56 },
  boutonForce: { backgroundColor: couleurs.alerteFonce },
  partage: { backgroundColor: couleurs.infoClair, borderRadius: 12, marginTop: 16, padding: 12 },
  titrePartage: { color: couleurs.texteFort, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  lignePartage: { alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: CIBLE_TACTILE - 8, paddingVertical: 6 },
  textePartage: { color: couleurs.texteFort, flex: 1, fontSize: 13.5, fontWeight: '600' },
  lienPartage: { color: couleurs.info, fontSize: 13, fontWeight: '700' },
  notePartage: { color: couleurs.texteSecondaire, fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  desactive: { opacity: 0.5 },
  texteBouton: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
