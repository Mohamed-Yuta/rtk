import {
  ChevronDown,
  ClipboardList,
  Crosshair,
  Layers,
  LocateFixed,
  Maximize2,
  RefreshCw,
  Satellite,
  Settings,
  Smartphone,
  Undo2,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CarteTerrain, type CommandesCarte, type FondCarte } from '../composants/CarteTerrain';
import { FeuilleBorne } from '../composants/terrain/FeuilleBorne';
import { FeuilleBornes } from '../composants/terrain/FeuilleBornes';
import { FeuilleDossiers } from '../composants/terrain/FeuilleDossiers';
import { FeuilleEnquete } from '../composants/terrain/FeuilleEnquete';
import { FeuilleLeve } from '../composants/terrain/FeuilleLeve';
import { FeuilleLimite } from '../composants/terrain/FeuilleLimite';
import { FeuilleRecepteur } from '../composants/terrain/FeuilleRecepteur';
import { usePontRtk } from '../hooks/usePontRtk';
import { usePositionTerrain } from '../hooks/usePositionTerrain';
import {
  listerBornes,
  listerProprietaires,
  memoriserParcelleActive,
  obtenirParcelle,
  resoudreParcelleActive,
  supprimerBorne,
} from '../services/foncierLocal';
import { bilanContour, formaterSurface } from '../services/geometrieBornes';
import { couleurs, ombre, ombreLegere } from '../theme/couleurs';
import { MULTIPLICATEUR_MAX, useTaille } from '../theme/mesures';
import type { Borne, Parcelle, Proprietaire } from '../types/foncier';
import { libelleFixGnss } from '../types/rtk';

type Proprietes = {
  /** Dossiers en attente d'envoi, montré sur le bouton de synchronisation. */
  enAttente: number;
  onReglages: () => void;
  onSync: () => void;
};

type Feuille = 'dossiers' | 'recepteur' | 'leve' | 'enquete' | 'bornes' | null;

function formaterPrecision(m: number | null, mesuree: boolean) {
  if (m === null) return '--';
  const valeur = m < 1 ? `${(m * 100).toFixed(0)} cm` : `${m.toFixed(1)} m`;
  return mesuree ? valeur : `~${valeur}`;
}

/** Écran principal de l'agent : la carte, et deux actions — lever, enquêter. */
export function EcranTerrain({ enAttente, onReglages, onSync }: Proprietes) {
  const marges = useSafeAreaInsets();
  const pont = usePontRtk();
  const { position, erreurGps } = usePositionTerrain(pont);
  const carte = useRef<CommandesCarte>(null);

  const [parcelleId, definirParcelleId] = useState<string | null>(null);
  const [parcelle, definirParcelle] = useState<Parcelle | null>(null);
  const [bornes, definirBornes] = useState<Borne[]>([]);
  const [proprietaires, definirProprietaires] = useState<Proprietaire[]>([]);
  const [feuille, definirFeuille] = useState<Feuille>(null);
  const [limiteOuverte, definirLimiteOuverte] = useState<number | null>(null);
  const [borneOuverte, definirBorneOuverte] = useState<number | null>(null);
  /** Dernière borne levée, pour pouvoir l'annuler tout de suite. */
  const [derniereBorne, definirDerniereBorne] = useState<Borne | null>(null);
  const [fond, definirFond] = useState<FondCarte>('plan');
  /** Vrai dès que les tuiles ont échoué : on ne les redemande plus. */
  const [fondsHorsLigne, definirFondsHorsLigne] = useState(false);
  const [suivi, definirSuivi] = useState(true);
  /** Hauteur réelle du panneau du bas, mesurée pour placer les outils. */
  const [hauteurActions, definirHauteurActions] = useState(150);
  const t = useTaille();

  useEffect(() => {
    void resoudreParcelleActive().then(definirParcelleId);
  }, []);

  const recharger = useCallback(async () => {
    if (!parcelleId) return;
    const [p, b, o] = await Promise.all([
      obtenirParcelle(parcelleId), listerBornes(parcelleId), listerProprietaires(parcelleId),
    ]);
    definirParcelle(p);
    definirBornes(b);
    definirProprietaires(o);
  }, [parcelleId]);

  useEffect(() => { void recharger(); }, [recharger]);

  const choisirParcelle = (id: string) => {
    definirParcelleId(id);
    definirDerniereBorne(null);
    void memoriserParcelleActive(id);
  };

  const bilan = bilanContour(bornes);

  /**
   * Un seul message a la fois, du plus urgent au moins urgent : un agent
   * debout au soleil ne lit pas trois avertissements empiles.
   */
  const avertissement = pont.diagnostic?.texte
    ?? erreurGps
    ?? bilan.probleme
    ?? bilan.alertes[0]
    ?? (fondsHorsLigne ? 'Hors réseau : la carte est sans fond, le levé fonctionne normalement.' : null);

  /** Plan → satellite → sans fond. Hors réseau, seul « sans fond » reste. */
  const changerFond = () => {
    if (fondsHorsLigne) return;
    definirFond(fond === 'plan' ? 'satellite' : fond === 'satellite' ? 'aucun' : 'plan');
  };
  const rtk = position?.source === 'RTK';

  // Une borne levée enchaîne sur la limite qui la relie à la précédente.
  const apresLeve = async (borne: Borne) => {
    definirFeuille(null);
    definirDerniereBorne(borne);
    await recharger();
    if (borne.ordre > 1) definirLimiteOuverte(borne.ordre - 1);
  };

  // La borne a pu etre renumerotee entre-temps : on la retrouve par son id.
  const borneAnnulable = derniereBorne
    ? bornes.find((b) => b.id === derniereBorne.id) ?? null
    : null;

  const annulerDerniereBorne = async () => {
    if (!borneAnnulable) return;
    definirDerniereBorne(null);
    definirLimiteOuverte(null);
    await supprimerBorne(borneAnnulable);
    await recharger();
  };

  if (!parcelle) {
    return (
      <View style={[styles.ecran, styles.centre]}>
        <ActivityIndicator color={couleurs.primaire} />
      </View>
    );
  }

  return (
    <View style={styles.ecran}>
      <CarteTerrain
        bornes={bornes}
        fond={fond}
        onDeplacement={() => definirSuivi(false)}
        onFondIndisponible={() => { definirFondsHorsLigne(true); definirFond('aucun'); }}
        onToucherBorne={definirBorneOuverte}
        onToucherLimite={definirLimiteOuverte}
        position={position}
        ref={carte}
        suivi={suivi}
      />

      {/* Bandeau du haut : dossier, état de la position, accès annexes.
          Empilé dans un seul bloc : rien ne se chevauche, quelle que soit la
          taille du texte ou de l'écran. */}
      <View style={[styles.haut, { top: marges.top + 10 }]} pointerEvents="box-none">
      <View style={styles.rangeeHaut} pointerEvents="box-none">
        <Pressable onPress={() => definirFeuille('dossiers')} style={styles.chipParcelle}>
          <View style={styles.chipTextes}>
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} numberOfLines={1} style={[styles.chipTitre, { fontSize: t(14) }]}>
              {parcelle.reference}
            </Text>
            <Text numberOfLines={1} style={styles.chipTexte}>
              {bornes.length} borne{bornes.length > 1 ? 's' : ''}
              {bilan.ferme ? ` · ${formaterSurface(bilan.surfaceM2)}` : ''}
            </Text>
          </View>
          <ChevronDown color={couleurs.texteSecondaire} size={16} />
        </Pressable>
        <Pressable onPress={onSync} style={styles.boutonRond}>
          <RefreshCw color={couleurs.texteFort} size={18} />
          {enAttente > 0 ? (
            <View style={styles.pastilleEnvoi}>
              <Text style={styles.textePastilleEnvoi}>{enAttente > 9 ? '9+' : enAttente}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={onReglages} style={styles.boutonRond}>
          <Settings color={couleurs.texteFort} size={18} />
        </Pressable>
      </View>

      <Pressable onPress={() => definirFeuille('recepteur')} style={styles.chipPosition}>
        {rtk ? <Satellite color={couleurs.succesFonce} size={15} /> : <Smartphone color={couleurs.info} size={15} />}
        <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} numberOfLines={2} style={[styles.textePosition, { fontSize: t(12) }]}>
          {position
            ? `${rtk ? libelleFixGnss(position.qualiteFix) : 'GPS téléphone'} · ${formaterPrecision(position.precisionM, position.precisionMesuree)}`
            : pont.connecte ? 'Récepteur connecté, en attente de position' : 'Recherche de la position…'}
        </Text>
      </Pressable>
      </View>

      {/* Outils de carte, posés juste au-dessus du panneau du bas, dont la
          hauteur varie avec le bandeau d'annulation et les avertissements. */}
      <View style={[styles.outils, { bottom: hauteurActions + 12 }]}>
        <Pressable onPress={changerFond} style={styles.outil}>
          <Layers color={fond === 'aucun' ? couleurs.texteSecondaire : couleurs.texteFort} size={19} />
        </Pressable>
        <Pressable onPress={() => carte.current?.cadrer()} style={styles.outil}>
          <Maximize2 color={couleurs.texteFort} size={19} />
        </Pressable>
        <Pressable onPress={() => definirSuivi(true)} style={[styles.outil, suivi && styles.outilActif]}>
          <LocateFixed color={suivi ? '#FFFFFF' : couleurs.texteFort} size={19} />
        </Pressable>
        <Pressable onPress={() => definirFeuille('bornes')} style={styles.outil}>
          <Text style={styles.compteurBornes}>{bornes.length}</Text>
        </Pressable>
      </View>

      {/* Les deux actions de l'agent. */}
      <View
        onLayout={(e) => definirHauteurActions(e.nativeEvent.layout.height)}
        style={[styles.actions, { paddingBottom: marges.bottom + 16 }]}
      >
        {borneAnnulable ? (
          <View style={styles.bandeauAnnuler}>
            <Text numberOfLines={1} style={styles.texteAnnuler}>{borneAnnulable.nom} enregistrée</Text>
            <Pressable onPress={() => void annulerDerniereBorne()} style={styles.boutonAnnuler}>
              <Undo2 color={couleurs.primaireFonce} size={15} />
              <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
            </Pressable>
            <Pressable hitSlop={8} onPress={() => definirDerniereBorne(null)}>
              <X color={couleurs.texteSecondaire} size={16} />
            </Pressable>
          </View>
        ) : null}

        {avertissement ? (
          <Text style={styles.avertissement} numberOfLines={3}>{avertissement}</Text>
        ) : null}
        <View style={styles.boutons}>
          <Pressable onPress={() => definirFeuille('leve')} style={styles.boutonLever}>
            <Crosshair color={couleurs.texteInverse} size={t(20)} />
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} numberOfLines={1} style={[styles.texteLever, { fontSize: t(16) }]}>
              Lever
            </Text>
          </Pressable>
          <Pressable onPress={() => definirFeuille('enquete')} style={styles.boutonEnqueter}>
            <ClipboardList color={couleurs.texteFort} size={t(20)} />
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} numberOfLines={1} style={[styles.texteEnqueter, { fontSize: t(15) }]}>
              Enquêter
            </Text>
          </Pressable>
        </View>
      </View>

      <FeuilleDossiers
        onChoisir={choisirParcelle}
        onFermer={() => definirFeuille(null)}
        parcelleCouranteId={parcelleId}
        visible={feuille === 'dossiers'}
      />
      <FeuilleRecepteur onFermer={() => definirFeuille(null)} pont={pont} visible={feuille === 'recepteur'} />
      <FeuilleLeve
        nomPropose={`B${bornes.length + 1}`}
        onBorneLevee={(b) => void apresLeve(b)}
        onFermer={() => definirFeuille(null)}
        onOuvrirRecepteur={() => definirFeuille('recepteur')}
        parcelleId={parcelle.id}
        pont={pont}
        position={position}
        visible={feuille === 'leve'}
      />
      <FeuilleEnquete
        onFermer={() => definirFeuille(null)}
        parcelle={parcelle}
        proprietaires={proprietaires}
        recharger={recharger}
        surfaceMesureeM2={bilan.ferme ? bilan.surfaceM2 : null}
        visible={feuille === 'enquete'}
      />
      <FeuilleBornes
        bornes={bornes}
        onFermer={() => definirFeuille(null)}
        onOuvrirBorne={(ordre) => { definirFeuille(null); definirBorneOuverte(ordre); }}
        onOuvrirLimite={(ordre) => { definirFeuille(null); definirLimiteOuverte(ordre); }}
        recharger={recharger}
        visible={feuille === 'bornes'}
      />
      <FeuilleBorne
        borne={bornes.find((b) => b.ordre === borneOuverte) ?? null}
        onFermer={() => definirBorneOuverte(null)}
        onOuvrirLimite={definirLimiteOuverte}
        pont={pont}
        position={position}
        recharger={recharger}
      />
      <FeuilleLimite
        bornes={bornes}
        onFermer={() => definirLimiteOuverte(null)}
        ordreDepart={limiteOuverte}
        recharger={recharger}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  haut: { gap: 8, left: 16, position: 'absolute', right: 16 },
  rangeeHaut: { flexDirection: 'row', gap: 8 },
  chipParcelle: {
    alignItems: 'center', backgroundColor: couleurs.surface, borderRadius: 12, flex: 1,
    flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 9, ...ombre,
  },
  chipTextes: { flex: 1 },
  chipTitre: { color: couleurs.texteFort, fontWeight: '600' },
  chipTexte: { color: couleurs.texteSecondaire, fontSize: 11, marginTop: 1 },
  boutonRond: {
    alignItems: 'center', backgroundColor: couleurs.surface, borderRadius: 999, height: 44,
    justifyContent: 'center', width: 44, ...ombre,
  },
  pastilleEnvoi: {
    alignItems: 'center', backgroundColor: couleurs.alerte, borderColor: couleurs.surface,
    borderRadius: 999, borderWidth: 2, justifyContent: 'center', minWidth: 20,
    paddingHorizontal: 4, position: 'absolute', right: -3, top: -3,
  },
  textePastilleEnvoi: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  chipPosition: {
    alignItems: 'center', alignSelf: 'flex-start', backgroundColor: couleurs.surface, borderRadius: 999,
    flexDirection: 'row', gap: 7, maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 7,
    ...ombreLegere,
  },
  textePosition: { color: couleurs.texteFort, flexShrink: 1, fontWeight: '500' },
  outils: { gap: 8, position: 'absolute', right: 16 },
  outil: {
    alignItems: 'center', backgroundColor: couleurs.surface, borderRadius: 10, height: 46,
    justifyContent: 'center', width: 46, ...ombre,
  },
  outilActif: { backgroundColor: couleurs.primaire },
  compteurBornes: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },
  actions: {
    backgroundColor: couleurs.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, bottom: 0,
    gap: 10, left: 0, paddingHorizontal: 16, paddingTop: 14, position: 'absolute', right: 0, ...ombre,
  },
  avertissement: {
    backgroundColor: couleurs.primaireClair, borderRadius: 12, color: couleurs.primaireFonce,
    fontSize: 12, fontWeight: '700', lineHeight: 17, paddingHorizontal: 12, paddingVertical: 9,
  },
  bandeauAnnuler: {
    alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 12, flexDirection: 'row',
    gap: 10, paddingHorizontal: 12, paddingVertical: 8,
  },
  texteAnnuler: { color: couleurs.texteFort, flex: 1, fontSize: 12, fontWeight: '600' },
  boutonAnnuler: {
    alignItems: 'center', backgroundColor: couleurs.primaireClair, borderRadius: 999,
    flexDirection: 'row', gap: 5, paddingHorizontal: 11, paddingVertical: 6,
  },
  texteBoutonAnnuler: { color: couleurs.primaireFonce, fontSize: 12, fontWeight: '700' },
  boutons: { flexDirection: 'row', gap: 10 },
  boutonLever: {
    alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 10, flex: 1.2,
    flexDirection: 'row', gap: 9, justifyContent: 'center', minHeight: 56,
  },
  texteLever: { color: couleurs.texteInverse, fontWeight: '600' },
  boutonEnqueter: {
    alignItems: 'center', backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce,
    borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 56,
  },
  texteEnqueter: { color: couleurs.texteFort, fontWeight: '600' },
});
