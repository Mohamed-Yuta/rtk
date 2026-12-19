import { CornerDownRight, Fence, RefreshCw, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { EtatPosition, formaterPrecision } from './EtatPosition';
import { FeuilleGlissante } from './FeuilleGlissante';
import { ChampFormulaire } from '../ChampFormulaire';
import { SelecteurChoix } from '../SelecteurChoix';
import { useCaptureBorne } from '../../hooks/useCaptureBorne';
import type { PontRtk } from '../../hooks/usePontRtk';
import type { PositionTerrain } from '../../hooks/usePositionTerrain';
import {
  insererBorneApres,
  modifierBorne,
  remplacerMesureBorne,
  supprimerBorne,
} from '../../services/foncierLocal';
import { EPOQUES_MOYENNAGE, lireMoyennage } from '../../services/rtk';
import { couleurs } from '../../theme/couleurs';
import { NATURES_BORNE, type Borne } from '../../types/foncier';
import { libelleFixGnss } from '../../types/rtk';

type Proprietes = {
  borne: Borne | null;
  position: PositionTerrain | null;
  pont: PontRtk;
  onFermer: () => void;
  recharger: () => Promise<void>;
  onOuvrirLimite: (ordreDepart: number) => void;
};

function confirmer(titre: string, message: string, action: string) {
  return new Promise<boolean>((resoudre) => {
    Alert.alert(titre, message, [
      { text: 'Annuler', style: 'cancel', onPress: () => resoudre(false) },
      { text: action, style: 'destructive', onPress: () => resoudre(true) },
    ], { cancelable: true, onDismiss: () => resoudre(false) });
  });
}

/** Correction d'une borne déjà levée : nom, nature, reprise de mesure, insertion, suppression. */
export function FeuilleBorne({ borne, position, pont, onFermer, recharger, onOuvrirLimite }: Proprietes) {
  const { capturer, enCours } = useCaptureBorne(pont, position);
  const [brouillon, definirBrouillon] = useState<Borne | null>(borne);
  const [moyennage, definirMoyennage] = useState(false);
  const [erreur, definirErreur] = useState('');

  useEffect(() => {
    definirBrouillon(borne);
    definirErreur('');
    if (borne) void lireMoyennage().then(definirMoyennage);
  }, [borne]);

  const champ = (cle: keyof Borne) => (valeur: string) => definirBrouillon((b) => (b ? { ...b, [cle]: valeur } : b));

  const enregistrer = async () => {
    if (!brouillon) return;
    await modifierBorne(brouillon);
    await recharger();
    onFermer();
  };

  const reprendreMesure = async () => {
    if (!borne) return;
    definirErreur('');
    try {
      if (!(await confirmer(`Reprendre ${borne.nom} ?`, 'L’ancienne mesure et ses données brutes seront remplacées par la position actuelle.', 'Reprendre'))) return;
      const mesure = await capturer(borne.nom, moyennage);
      if (!mesure) return;
      await remplacerMesureBorne(borne, mesure);
      await recharger();
      onFermer();
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Reprise impossible.');
    }
  };

  const insererApres = async () => {
    if (!borne) return;
    definirErreur('');
    try {
      const mesure = await capturer(`la borne après ${borne.nom}`, moyennage);
      if (!mesure) return;
      await insererBorneApres(borne, mesure, borne.nature);
      await recharger();
      onFermer();
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Insertion impossible.');
    }
  };

  const supprimer = async () => {
    if (!borne) return;
    if (!(await confirmer(`Supprimer ${borne.nom} ?`, 'Les bornes suivantes seront renumérotées, et la limite saisie pour cette borne sera perdue.', 'Supprimer'))) return;
    await supprimerBorne(borne);
    await recharger();
    onFermer();
  };

  return (
    <FeuilleGlissante
      haute
      onFermer={onFermer}
      pied={(
        <View style={styles.actions}>
          <Pressable onPress={onFermer} style={styles.boutonSecondaire}>
            <Text style={styles.texteSecondaire}>Fermer</Text>
          </Pressable>
          <Pressable onPress={() => void enregistrer()} style={styles.boutonPrincipal}>
            <Text style={styles.textePrincipal}>Enregistrer</Text>
          </Pressable>
        </View>
      )}
      sousTitre={borne
        ? `${borne.methode === 'RTK' ? libelleFixGnss(borne.qualiteFix) : 'GPS téléphone'} · ${formaterPrecision(borne.precisionM, borne.precisionMesuree)}`
          + (borne.nombreEpoques > 1 ? ` · ${borne.nombreEpoques} époques` : '')
          + (borne.donneesGnss?.forcee ? ' · forcée' : '')
        : undefined}
      titre={borne ? `Borne ${borne.nom}` : 'Borne'}
      visible={borne !== null}
    >
      {brouillon && borne ? (
        <>
          <View style={styles.coordonnees}>
            <Text style={styles.coordonnee}>{borne.latitude.toFixed(8)}, {borne.longitude.toFixed(8)}</Text>
            {borne.hauteurM !== null ? <Text style={styles.hauteur}>Hauteur {borne.hauteurM.toFixed(3)} m</Text> : null}
            {borne.ecartTypeM !== null ? <Text style={styles.hauteur}>Écart-type {(borne.ecartTypeM * 100).toFixed(1)} cm</Text> : null}
          </View>

          <ChampFormulaire libelle="Nom" onChangeText={champ('nom')} placeholder={`B${borne.ordre}`} valeur={brouillon.nom} />
          <SelecteurChoix choix={NATURES_BORNE} libelle="Nature" onChange={(v) => champ('nature')(v || 'borne_beton')} valeur={brouillon.nature} />

          <Pressable onPress={() => { onFermer(); onOuvrirLimite(borne.ordre); }} style={styles.lienLimite}>
            <Fence color={couleurs.primaireFonce} size={18} />
            <Text style={styles.texteLien}>
              Voisin et obstacles après {borne.nom}
              {borne.voisinNom ? ` · ${borne.voisinNom}` : ''}
            </Text>
          </Pressable>

          <Text style={styles.section}>Corriger la mesure</Text>
          <EtatPosition position={position} />

          {position?.source === 'RTK' ? (
            <View style={styles.ligneOption}>
              <Text style={styles.titreOption}>Moyenner {EPOQUES_MOYENNAGE} époques</Text>
              <Switch onValueChange={definirMoyennage} trackColor={{ true: couleurs.primaire }} value={moyennage} />
            </View>
          ) : null}

          <Pressable disabled={!position || enCours !== null} onPress={() => void reprendreMesure()} style={[styles.action, (!position || enCours !== null) && styles.desactive]}>
            {enCours ? <ActivityIndicator color={couleurs.texteFort} size="small" /> : <RefreshCw color={couleurs.texteFort} size={18} />}
            <Text style={styles.texteAction}>{enCours ?? 'Reprendre la mesure ici'}</Text>
          </Pressable>

          <Pressable disabled={!position || enCours !== null} onPress={() => void insererApres()} style={[styles.action, (!position || enCours !== null) && styles.desactive]}>
            <CornerDownRight color={couleurs.texteFort} size={18} />
            <Text style={styles.texteAction}>Insérer une borne après {borne.nom}</Text>
          </Pressable>

          <Pressable onPress={() => void supprimer()} style={[styles.action, styles.actionDanger]}>
            <Trash2 color={couleurs.danger} size={18} />
            <Text style={[styles.texteAction, styles.texteDanger]}>Supprimer {borne.nom}</Text>
          </Pressable>

          {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
        </>
      ) : null}
    </FeuilleGlissante>
  );
}

const styles = StyleSheet.create({
  coordonnees: { backgroundColor: couleurs.fond, borderRadius: 10, gap: 3, marginTop: 8, padding: 13 },
  coordonnee: { color: couleurs.texteFort, fontSize: 13, fontWeight: '600' },
  hauteur: { color: couleurs.texteSecondaire, fontSize: 12 },
  lienLimite: { alignItems: 'center', backgroundColor: couleurs.primaireClair, borderRadius: 10, flexDirection: 'row', gap: 9, marginTop: 18, padding: 13 },
  texteLien: { color: couleurs.primaireFonce, flex: 1, fontSize: 13, fontWeight: '600' },
  section: { color: couleurs.texteFort, fontSize: 16, fontWeight: '700', marginTop: 24 },
  ligneOption: { alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 10, flexDirection: 'row', gap: 10, marginTop: 12, paddingHorizontal: 14, paddingVertical: 8 },
  titreOption: { color: couleurs.texteFort, flex: 1, fontSize: 13, fontWeight: '700' },
  action: { alignItems: 'center', backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 10, marginTop: 10, minHeight: 52, paddingHorizontal: 14 },
  actionDanger: { backgroundColor: couleurs.dangerClair, borderColor: '#F3C3BE' },
  desactive: { opacity: 0.5 },
  texteAction: { color: couleurs.texteFort, flex: 1, fontSize: 14, fontWeight: '600' },
  texteDanger: { color: couleurs.danger },
  erreur: { backgroundColor: couleurs.dangerClair, borderRadius: 12, color: couleurs.danger, fontSize: 13, fontWeight: '600', marginTop: 14, padding: 12 },
  actions: { flexDirection: 'row', gap: 10 },
  boutonSecondaire: { alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 12, justifyContent: 'center', minHeight: 56, paddingHorizontal: 22 },
  texteSecondaire: { color: couleurs.texteSecondaire, fontSize: 15, fontWeight: '700' },
  boutonPrincipal: { alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 12, flex: 1, justifyContent: 'center', minHeight: 56 },
  textePrincipal: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
