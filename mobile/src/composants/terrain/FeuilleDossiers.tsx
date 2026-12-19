import { BadgeCheck, Check, CloudAlert, CloudCheck, CloudUpload, Plus, Search, SquareDashed, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FeuilleGlissante } from './FeuilleGlissante';
import {
  avancementDossier,
  creerParcelle,
  definirStatutParcelle,
  listerParcelles,
  supprimerParcelle,
  type EtapesDossier,
  type ResumeParcelle,
} from '../../services/foncierLocal';
import { etatEnvoi, LIBELLES_ENVOI } from '../../services/synchronisation';
import { couleurs } from '../../theme/couleurs';

type Proprietes = {
  visible: boolean;
  parcelleCouranteId: string | null;
  onChoisir: (id: string) => void;
  onFermer: () => void;
};

const ETAPES: { cle: keyof EtapesDossier; libelle: string }[] = [
  { cle: 'contour', libelle: 'Contour' },
  { cle: 'voisins', libelle: 'Voisins' },
  { cle: 'enquete', libelle: 'Enquête' },
];

/** Dossiers de levé : plusieurs parcelles menées en parallèle sur le terrain. */
export function FeuilleDossiers({ visible, parcelleCouranteId, onChoisir, onFermer }: Proprietes) {
  const [parcelles, definirParcelles] = useState<ResumeParcelle[] | null>(null);
  const [recherche, definirRecherche] = useState('');
  const [erreur, definirErreur] = useState('');

  const charger = useCallback(async () => {
    try {
      definirParcelles(await listerParcelles());
    } catch (e) {
      definirParcelles([]);
      definirErreur(e instanceof Error ? e.message : 'Lecture impossible.');
    }
  }, []);

  useEffect(() => {
    if (visible) {
      definirRecherche('');
      void charger();
    }
  }, [visible, charger]);

  const filtrees = useMemo(() => {
    const texte = recherche.trim().toLowerCase();
    if (!texte || !parcelles) return parcelles ?? [];
    return parcelles.filter((p) => [p.reference, p.commune, p.douar]
      .some((valeur) => valeur.toLowerCase().includes(texte)));
  }, [parcelles, recherche]);

  const creer = async () => {
    try {
      const p = await creerParcelle();
      onChoisir(p.id);
      onFermer();
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Création impossible.');
    }
  };

  const supprimer = (p: ResumeParcelle) => {
    Alert.alert(`Supprimer ${p.reference} ?`, 'Ses bornes, propriétaires et riverains seront supprimés du téléphone.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => void supprimerParcelle(p.id).then(charger) },
    ]);
  };

  return (
    <FeuilleGlissante
      haute
      onFermer={onFermer}
      pied={(
        <Pressable onPress={() => void creer()} style={styles.boutonPrincipal}>
          <Plus color="#FFFFFF" size={20} />
          <Text style={styles.textePrincipal}>Nouveau dossier</Text>
        </Pressable>
      )}
      sousTitre={parcelles?.length
        ? `${parcelles.length} dossier${parcelles.length > 1 ? 's' : ''} sur le téléphone. Touchez pour reprendre le levé.`
        : 'Tout est enregistré sur le téléphone, même sans réseau.'}
      titre="Dossiers"
      visible={visible}
    >
      {(parcelles?.length ?? 0) > 3 ? (
        <View style={styles.recherche}>
          <Search color={couleurs.grisDesactive} size={18} />
          <TextInput
            onChangeText={definirRecherche}
            placeholder="Référence, commune, douar…"
            placeholderTextColor="#9AA0B0"
            style={styles.saisie}
            value={recherche}
          />
        </View>
      ) : null}

      {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}
      {parcelles === null ? <ActivityIndicator color={couleurs.primaire} style={styles.chargement} /> : null}
      {parcelles?.length === 0 ? <Text style={styles.aide}>Aucun dossier. Créez-en un pour commencer le levé.</Text> : null}
      {parcelles?.length && filtrees.length === 0 ? <Text style={styles.aide}>Aucun dossier ne correspond.</Text> : null}

      {filtrees.map((p) => {
        const active = p.id === parcelleCouranteId;
        const { etapes, faites, total, complet } = avancementDossier(p);
        const validee = p.statut === 'validee';
        return (
          <Pressable key={p.id} onPress={() => { onChoisir(p.id); onFermer(); }} style={[styles.carte, active && styles.carteActive]}>
            <View style={styles.ligne}>
              <View style={[styles.icone, active && styles.iconeActive]}>
                {active ? <Check color="#FFFFFF" size={18} /> : <SquareDashed color={couleurs.primaireFonce} size={18} />}
              </View>
              <View style={styles.details}>
                <View style={styles.ligneReference}>
                  <Text style={styles.reference}>{p.reference}</Text>
                  {validee ? (
                    <View style={styles.badge}>
                      <BadgeCheck color={couleurs.succesFonce} size={13} />
                      <Text style={styles.texteBadge}>Validé</Text>
                    </View>
                  ) : null}
                  <PastilleEnvoi dossier={p} />
                </View>
                <Text style={styles.texte}>
                  {[p.commune, p.douar].filter(Boolean).join(' · ') || 'Localisation non renseignée'}
                </Text>
                <Text style={styles.texte}>
                  {p.nombreBornes} borne{p.nombreBornes > 1 ? 's' : ''} · {p.nombreProprietaires} propriétaire{p.nombreProprietaires > 1 ? 's' : ''}
                </Text>
              </View>
              <Pressable hitSlop={8} onPress={() => supprimer(p)} style={styles.boutonSupprimer}>
                <Trash2 color={couleurs.danger} size={16} />
              </Pressable>
            </View>

            <View style={styles.avancement}>
              {ETAPES.map(({ cle, libelle }) => (
                <View key={cle} style={styles.etape}>
                  <View style={[styles.barre, etapes[cle] && styles.barreFaite]} />
                  <Text style={[styles.libelleEtape, etapes[cle] && styles.libelleFait]}>{libelle}</Text>
                </View>
              ))}
            </View>
            <View style={styles.pied}>
              <Text style={styles.compte}>{faites}/{total} étapes</Text>
              {complet ? (
                <Pressable
                  hitSlop={8}
                  onPress={async () => {
                    await definirStatutParcelle(p.id, validee ? 'brouillon' : 'validee');
                    await charger();
                  }}
                  style={[styles.boutonValider, validee && styles.boutonDevalider]}
                >
                  <Text style={[styles.texteValider, validee && styles.texteDevalider]}>
                    {validee ? 'Repasser en brouillon' : 'Valider le dossier'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </FeuilleGlissante>
  );
}

/**
 * État d'envoi du dossier, lu là où l'agent travaille. « Envoyé » reste
 * discret : c'est le cas normal, et seuls « à envoyer » et « refusé »
 * demandent une action.
 */
const TEINTES_ENVOI = {
  a_envoyer: { fond: couleurs.alerteClair, texte: couleurs.alerteFonce },
  envoye: { fond: couleurs.surfaceDouce, texte: couleurs.texteSecondaire },
  refuse: { fond: couleurs.dangerClair, texte: couleurs.danger },
} as const;

function PastilleEnvoi({ dossier }: { dossier: ResumeParcelle }) {
  const etat = etatEnvoi(dossier);
  const teinte = TEINTES_ENVOI[etat];
  return (
    <View style={[styles.badge, { backgroundColor: teinte.fond }]}>
      {etat === 'envoye' ? <CloudCheck color={teinte.texte} size={13} /> : null}
      {etat === 'a_envoyer' ? <CloudUpload color={teinte.texte} size={13} /> : null}
      {etat === 'refuse' ? <CloudAlert color={teinte.texte} size={13} /> : null}
      <Text style={[styles.texteBadge, { color: teinte.texte }]}>{LIBELLES_ENVOI[etat]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ligneReference: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  badge: {
    alignItems: 'center', backgroundColor: couleurs.succesClair, borderRadius: 999,
    flexDirection: 'row', gap: 4, paddingHorizontal: 8, paddingVertical: 2,
  },
  texteBadge: { color: couleurs.succesFonce, fontSize: 11, fontWeight: '700' },
  pied: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  boutonValider: {
    backgroundColor: couleurs.primaire, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7,
  },
  boutonDevalider: { backgroundColor: couleurs.surfaceDouce },
  texteValider: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  texteDevalider: { color: couleurs.texteSecondaire },
  recherche: { alignItems: 'center', backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce, borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 9, marginTop: 8, minHeight: 48, paddingHorizontal: 14 },
  saisie: { color: couleurs.texteFort, flex: 1, fontSize: 14, fontWeight: '600' },
  chargement: { marginTop: 24 },
  aide: { color: couleurs.texteSecondaire, fontSize: 14, lineHeight: 20, marginTop: 14 },
  erreur: { backgroundColor: couleurs.dangerClair, borderRadius: 12, color: couleurs.danger, fontSize: 13, fontWeight: '600', marginTop: 10, padding: 12 },
  carte: { backgroundColor: couleurs.fond, borderColor: couleurs.bordureDouce, borderRadius: 12, borderWidth: 1, marginTop: 10, padding: 13 },
  carteActive: { backgroundColor: couleurs.primaireClair, borderColor: '#FDBA74' },
  ligne: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  icone: { alignItems: 'center', backgroundColor: couleurs.primaireClair, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 },
  iconeActive: { backgroundColor: couleurs.primaire },
  details: { flex: 1 },
  reference: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },
  texte: { color: couleurs.texteSecondaire, fontSize: 12, marginTop: 2 },
  boutonSupprimer: { alignItems: 'center', backgroundColor: couleurs.dangerClair, borderRadius: 10, height: 34, justifyContent: 'center', width: 34 },
  avancement: { flexDirection: 'row', gap: 6, marginTop: 12 },
  etape: { flex: 1, gap: 4 },
  barre: { backgroundColor: couleurs.bordureDouce, borderRadius: 2, height: 4 },
  barreFaite: { backgroundColor: couleurs.succes },
  libelleEtape: { color: couleurs.grisDesactive, fontSize: 9, fontWeight: '600' },
  libelleFait: { color: couleurs.succesFonce },
  compte: { color: couleurs.texteSecondaire, fontSize: 11, fontWeight: '600', marginTop: 8 },
  boutonPrincipal: { alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 12, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 56 },
  textePrincipal: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
