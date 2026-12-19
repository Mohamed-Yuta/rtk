import { CheckCircle2, CloudOff, CloudUpload, RefreshCw, TriangleAlert } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EnteteApplication } from '../composants/EnteteApplication';
import { NavigationBasse } from '../composants/NavigationBasse';
import type { useSynchronisation } from '../hooks/useSynchronisation';
import { avancementDossier, type ResumeParcelle } from '../services/foncierLocal';
import { etatEnvoi, LIBELLES_ENVOI, type EtatEnvoi } from '../services/synchronisation';
import { couleurs, ombreLegere } from '../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX, useTaille } from '../theme/mesures';

type Proprietes = {
  onLeve: () => void;
  onReglages: () => void;
  /**
   * La synchronisation vit au niveau de l'application : elle écoute le réseau
   * et envoie en arrière-plan quel que soit l'écran ouvert. L'écran ne fait
   * que l'afficher, pour qu'il n'y ait jamais deux files en parallèle.
   */
  sync: ReturnType<typeof useSynchronisation>;
};

const TEINTES: Record<EtatEnvoi, { fond: string; texte: string }> = {
  a_envoyer: { fond: couleurs.alerteClair, texte: couleurs.alerteFonce },
  envoye: { fond: couleurs.succesClair, texte: couleurs.succesFonce },
  refuse: { fond: couleurs.dangerClair, texte: couleurs.danger },
};

function heure(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function EcranSynchronisation({ onLeve, onReglages, sync }: Proprietes) {
  const t = useTaille();

  const aEnvoyer = sync.dossiers.filter((p) => etatEnvoi(p) === 'a_envoyer');
  const refuses = sync.dossiers.filter((p) => etatEnvoi(p) === 'refuse');
  const envoyes = sync.dossiers.filter((p) => etatEnvoi(p) === 'envoye');
  const rien = sync.dossiers.length === 0;

  return (
    <View style={styles.ecran}>
      <EnteteApplication />

      <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
        <View>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.titre, { fontSize: t(26) }]}>
            Envoi des dossiers
          </Text>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.description, { fontSize: t(15) }]}>
            Les dossiers partent tout seuls dès qu'il y a du réseau. Vous pouvez aussi forcer l'envoi.
          </Text>
        </View>

        {!sync.enLigne ? (
          <View style={[styles.banniere, { backgroundColor: couleurs.surfaceDouce }]}>
            <CloudOff color={couleurs.texteSecondaire} size={t(18)} strokeWidth={2.2} />
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.texteBanniere, { fontSize: t(13) }]}>
              Hors réseau. Vous pouvez continuer à lever : l'envoi reprendra tout seul.
            </Text>
          </View>
        ) : null}

        <View style={[styles.carte, ombreLegere]}>
          <View style={styles.compteurs}>
            <Compteur libelle="À envoyer" valeur={sync.enAttente} teinte={couleurs.alerteFonce} t={t} />
            <Compteur libelle="Envoyés" valeur={sync.envoyes} teinte={couleurs.succesFonce} t={t} />
            <Compteur libelle="Refusés" valeur={sync.refuses} teinte={couleurs.danger} t={t} />
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={sync.enCours || rien}
            onPress={() => {
              void sync.envoyer().catch(() => {
                // Le message d'erreur est déjà porté par le hook.
              });
            }}
            style={({ pressed }) => [
              styles.bouton,
              { opacity: sync.enCours || rien ? 0.5 : pressed ? 0.85 : 1 },
            ]}
          >
            {sync.enCours ? (
              <ActivityIndicator color={couleurs.texteInverse} size="small" />
            ) : (
              <CloudUpload color={couleurs.texteInverse} size={t(19)} strokeWidth={2.4} />
            )}
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.texteBouton, { fontSize: t(15) }]}>
              {sync.enCours ? 'Envoi en cours…' : 'Envoyer maintenant'}
            </Text>
          </Pressable>

          {sync.message ? (
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.message, { fontSize: t(13) }]}>
              {sync.message}
            </Text>
          ) : null}
        </View>

        {rien ? (
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.vide, { fontSize: t(14) }]}>
            Aucun dossier sur ce téléphone. Levez une parcelle pour commencer.
          </Text>
        ) : null}

        <Section dossiers={refuses} onRenvoyer={sync.renvoyer} t={t} titre="Refusés par la plateforme" />
        <Section dossiers={aEnvoyer} t={t} titre="En attente d'envoi" />
        <Section dossiers={envoyes} t={t} titre="Déjà envoyés" />
      </ScrollView>

      <NavigationBasse enAttente={sync.enAttente} ongletActif="sync" onLeve={onLeve} onReglages={onReglages} />
    </View>
  );
}

function Compteur({ libelle, teinte, t, valeur }: { libelle: string; teinte: string; t: (n: number) => number; valeur: number }) {
  return (
    <View style={styles.compteur}>
      <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.compteurValeur, { color: teinte, fontSize: t(24) }]}>
        {valeur}
      </Text>
      <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.compteurLibelle, { fontSize: t(12) }]}>
        {libelle}
      </Text>
    </View>
  );
}

function Section({
  dossiers, onRenvoyer, t, titre,
}: {
  dossiers: ResumeParcelle[];
  onRenvoyer?: (id: string) => void;
  t: (n: number) => number;
  titre: string;
}) {
  if (!dossiers.length) return null;
  return (
    <View style={styles.section}>
      <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.surtitre, { fontSize: t(13) }]}>
        {titre}
      </Text>
      {dossiers.map((dossier) => (
        <LigneDossier dossier={dossier} key={dossier.id} onRenvoyer={onRenvoyer} t={t} />
      ))}
    </View>
  );
}

function LigneDossier({
  dossier, onRenvoyer, t,
}: {
  dossier: ResumeParcelle;
  onRenvoyer?: (id: string) => void;
  t: (n: number) => number;
}) {
  const etat = etatEnvoi(dossier);
  const teinte = TEINTES[etat];
  const avancement = avancementDossier(dossier);

  return (
    <View style={[styles.ligne, ombreLegere]}>
      <View style={styles.ligneHaut}>
        <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} numberOfLines={1} style={[styles.reference, { fontSize: t(15) }]}>
          {dossier.reference}
        </Text>
        <View style={[styles.pastille, { backgroundColor: teinte.fond }]}>
          {etat === 'envoye' ? <CheckCircle2 color={teinte.texte} size={t(13)} strokeWidth={2.6} /> : null}
          {etat === 'refuse' ? <TriangleAlert color={teinte.texte} size={t(13)} strokeWidth={2.6} /> : null}
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.textePastille, { color: teinte.texte, fontSize: t(11) }]}>
            {LIBELLES_ENVOI[etat]}
          </Text>
        </View>
      </View>

      <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.detail, { fontSize: t(12) }]}>
        {[
          dossier.commune || 'Commune non renseignée',
          `${dossier.nombreBornes} borne${dossier.nombreBornes > 1 ? 's' : ''}`,
          `${avancement.faites}/${avancement.total} étapes`,
          etat === 'envoye' ? `envoyé à ${heure(dossier.envoyeLe)}` : '',
        ].filter(Boolean).join(' · ')}
      </Text>

      {dossier.syncErreur ? (
        <>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.motif, { fontSize: t(12) }]}>
            {dossier.syncErreur}
          </Text>
          {onRenvoyer ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onRenvoyer(dossier.id)}
              style={({ pressed }) => [styles.boutonRenvoi, { opacity: pressed ? 0.8 : 1 }]}
            >
              <RefreshCw color={couleurs.primaire} size={t(15)} strokeWidth={2.4} />
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.texteRenvoi, { fontSize: t(13) }]}>
                Réessayer ce dossier
              </Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1 },
  contenu: { gap: 16, paddingBottom: 112, paddingHorizontal: 20, paddingTop: 20 },
  titre: { color: couleurs.texteFort, fontWeight: '700' },
  description: { color: couleurs.texteSecondaire, lineHeight: 22, marginTop: 4 },

  banniere: { alignItems: 'center', borderRadius: 10, flexDirection: 'row', gap: 10, padding: 12 },
  texteBanniere: { color: couleurs.texteSecondaire, flex: 1, fontWeight: '600', lineHeight: 18 },

  carte: { backgroundColor: couleurs.surface, borderColor: couleurs.bordure, borderRadius: 12, borderWidth: 1, gap: 14, padding: 16 },
  compteurs: { flexDirection: 'row', gap: 12 },
  compteur: { alignItems: 'center', backgroundColor: couleurs.surfaceDouce, borderRadius: 10, flex: 1, paddingVertical: 10 },
  compteurValeur: { fontWeight: '700' },
  compteurLibelle: { color: couleurs.texteSecondaire, fontWeight: '600', marginTop: 2 },

  bouton: {
    alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 10, flexDirection: 'row',
    gap: 10, justifyContent: 'center', minHeight: CIBLE_TACTILE, paddingHorizontal: 16,
  },
  texteBouton: { color: couleurs.texteInverse, fontWeight: '700' },
  message: { backgroundColor: couleurs.primaireClair, borderRadius: 8, color: couleurs.primaireFonce, fontWeight: '600', lineHeight: 18, padding: 10 },

  vide: { backgroundColor: couleurs.surface, borderColor: couleurs.bordure, borderRadius: 10, borderWidth: 1, color: couleurs.texteSecondaire, fontWeight: '600', padding: 16, textAlign: 'center' },

  section: { gap: 10 },
  surtitre: { color: couleurs.texteSecondaire, fontWeight: '700' },

  ligne: { backgroundColor: couleurs.surface, borderColor: couleurs.bordure, borderRadius: 12, borderWidth: 1, gap: 6, padding: 14 },
  ligneHaut: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  reference: { color: couleurs.texteFort, flex: 1, fontWeight: '700' },
  pastille: { alignItems: 'center', borderRadius: 999, flexDirection: 'row', gap: 4, paddingHorizontal: 9, paddingVertical: 4 },
  textePastille: { fontWeight: '700' },
  detail: { color: couleurs.texteSecondaire, fontWeight: '600' },
  motif: { backgroundColor: couleurs.dangerClair, borderRadius: 8, color: couleurs.danger, fontWeight: '600', lineHeight: 17, marginTop: 4, padding: 10 },
  boutonRenvoi: { alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: CIBLE_TACTILE, paddingVertical: 6 },
  texteRenvoi: { color: couleurs.primaire, fontWeight: '700' },
});
