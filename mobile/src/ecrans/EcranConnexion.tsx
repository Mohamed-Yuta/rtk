import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MarqueFoncier } from '../composants/MarqueFoncier';
import { couleurs } from '../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX, useTaille } from '../theme/mesures';

type Proprietes = {
  chargementInitial: boolean;
  onConnexion: (courriel: string, motDePasse: string) => Promise<void>;
};

export function EcranConnexion({ chargementInitial, onConnexion }: Proprietes) {
  const [courriel, definirCourriel] = useState('');
  const [motDePasse, definirMotDePasse] = useState('');
  const [visible, definirVisible] = useState(false);
  const [erreur, definirErreur] = useState('');
  const [soumission, definirSoumission] = useState(false);
  const [champActif, definirChampActif] = useState<'courriel' | 'motDePasse' | null>(null);
  const chargement = chargementInitial || soumission;
  const t = useTaille();

  const soumettre = async () => {
    if (!courriel.trim() || !motDePasse) {
      definirErreur('Courriel et mot de passe obligatoires.');
      return;
    }
    definirErreur('');
    definirSoumission(true);
    try {
      await onConnexion(courriel, motDePasse);
    } catch (e) {
      definirErreur(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      definirSoumission(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.ecran}>
      <ScrollView contentContainerStyle={styles.contenu} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.bloc}>
          <View style={styles.marque}>
            <MarqueFoncier taille={t(30)} />
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.nomPlateforme, { fontSize: t(18) }]}>
              Foncier RTK
            </Text>
          </View>

          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.titre, { fontSize: t(26) }]}>
            Connexion
          </Text>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.sousTitre, { fontSize: t(14) }]}>
            Comptes opérateurs de terrain. Les administrateurs passent par la plateforme web.
          </Text>

          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.libelle, { fontSize: t(13) }]}>
            Courriel
          </Text>
          <View style={[styles.champ, champActif === 'courriel' && styles.champActif]}>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              editable={!chargement}
              keyboardType="email-address"
              maxFontSizeMultiplier={MULTIPLICATEUR_MAX}
              onBlur={() => definirChampActif(null)}
              onChangeText={definirCourriel}
              onFocus={() => definirChampActif('courriel')}
              placeholder="agent@plateforme-fonciere.ma"
              placeholderTextColor={couleurs.grisDesactive}
              style={[styles.saisie, { fontSize: t(15) }]}
              value={courriel}
            />
          </View>

          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.libelle, { fontSize: t(13) }]}>
            Mot de passe
          </Text>
          <View style={[styles.champ, champActif === 'motDePasse' && styles.champActif]}>
            <TextInput
              editable={!chargement}
              maxFontSizeMultiplier={MULTIPLICATEUR_MAX}
              onBlur={() => definirChampActif(null)}
              onChangeText={definirMotDePasse}
              onFocus={() => definirChampActif('motDePasse')}
              onSubmitEditing={() => void soumettre()}
              placeholder="••••••••"
              placeholderTextColor={couleurs.grisDesactive}
              secureTextEntry={!visible}
              style={[styles.saisie, { fontSize: t(15) }]}
              value={motDePasse}
            />
            <Pressable hitSlop={12} onPress={() => definirVisible(!visible)}>
              {visible
                ? <EyeOff color={couleurs.texteSecondaire} size={t(18)} />
                : <Eye color={couleurs.texteSecondaire} size={t(18)} />}
            </Pressable>
          </View>

          {erreur ? (
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.erreur, { fontSize: t(13) }]}>
              {erreur}
            </Text>
          ) : null}

          <Pressable disabled={chargement} onPress={() => void soumettre()} style={[styles.bouton, chargement && styles.boutonInactif]}>
            {chargement
              ? <ActivityIndicator color={couleurs.texteInverse} />
              : <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.texteBouton, { fontSize: t(15) }]}>Se connecter</Text>}
          </Pressable>

          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={[styles.aide, { fontSize: t(12) }]}>
            Sans réseau, la session s’ouvre en mode terrain : les levés restent sur le téléphone
            jusqu’à la synchronisation.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.surface, flex: 1 },
  contenu: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  /** Colonne centree, bornee comme le formulaire du web (max-w-sm). */
  bloc: { alignSelf: 'center', maxWidth: 420, width: '100%' },
  marque: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 32 },
  nomPlateforme: { color: couleurs.texteFort, fontWeight: '600' },
  titre: { color: couleurs.texteFort, fontWeight: '600', letterSpacing: -0.5 },
  sousTitre: { color: couleurs.texteSecondaire, lineHeight: 20, marginBottom: 26, marginTop: 4 },
  libelle: { color: couleurs.texteFort, fontWeight: '500', marginBottom: 7, marginTop: 16 },
  champ: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderColor: couleurs.bordure,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: CIBLE_TACTILE,
    paddingHorizontal: 13,
  },
  /** Anneau de focus du web (--ring), rendu par la bordure. */
  champActif: { borderColor: couleurs.primaireVif, borderWidth: 1.5 },
  saisie: { color: couleurs.texteFort, flex: 1, fontWeight: '400', paddingVertical: 10 },
  erreur: { color: couleurs.danger, fontWeight: '500', lineHeight: 19, marginTop: 14 },
  bouton: {
    alignItems: 'center',
    backgroundColor: couleurs.primaire,
    borderRadius: 10,
    justifyContent: 'center',
    marginTop: 24,
    minHeight: CIBLE_TACTILE,
  },
  boutonInactif: { opacity: 0.55 },
  texteBouton: { color: couleurs.texteInverse, fontWeight: '600' },
  aide: { color: couleurs.texteSecondaire, lineHeight: 18, marginTop: 20 },
});
