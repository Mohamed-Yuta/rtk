import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LockKeyhole, Mail } from 'lucide-react-native';
import { useState } from 'react';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  chargementInitial: boolean;
  onConnexion: (courriel: string, motDePasse: string) => Promise<void>;
};

export function EcranConnexion({ chargementInitial, onConnexion }: Proprietes) {
  const [courriel, definirCourriel] = useState('');
  const [erreur, definirErreur] = useState('');
  const [motDePasse, definirMotDePasse] = useState('');
  const [soumission, definirSoumission] = useState(false);
  const chargement = chargementInitial || soumission;

  const soumettre = async () => {
    if (!courriel.trim() || !motDePasse) return definirErreur('Courriel et mot de passe obligatoires.');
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
      <View style={styles.marque}>
        <Image source={require('../../assets/logo-interface-foncier.png')} style={styles.logo} />
        <Text style={styles.titre}>Plateforme Foncier RTK</Text>
        <Text style={styles.sousTitre}>Acces agent terrain</Text>
      </View>

      <View style={styles.formulaire}>
        <Text style={styles.libelle}>Courriel professionnel</Text>
        <View style={styles.champ}>
          <Mail color={couleurs.grisDesactive} size={20} />
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            editable={!chargement}
            keyboardType="email-address"
            onChangeText={definirCourriel}
            placeholder="agent@plateforme-fonciere.ma"
            style={styles.saisie}
            value={courriel}
          />
        </View>

        <Text style={styles.libelle}>Mot de passe</Text>
        <View style={styles.champ}>
          <LockKeyhole color={couleurs.grisDesactive} size={20} />
          <TextInput
            editable={!chargement}
            onChangeText={definirMotDePasse}
            placeholder="Mot de passe recu par email"
            secureTextEntry
            style={styles.saisie}
            value={motDePasse}
          />
        </View>

        {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}

        <Pressable disabled={chargement} onPress={soumettre} style={[styles.bouton, chargement && styles.boutonInactif]}>
          {chargement ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.texteBouton}>Se connecter</Text>}
        </Pressable>
        <Text style={styles.aide}>Les identifiants sont crees par l'administrateur et envoyes par email.</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1, justifyContent: 'center', padding: 24 },
  marque: { alignItems: 'center', gap: 8, marginBottom: 34 },
  logo: { height: 96, width: 96 },
  titre: { color: couleurs.texteFort, fontSize: 28, fontWeight: '900' },
  sousTitre: { color: couleurs.texteSecondaire, fontSize: 15, fontWeight: '700' },
  formulaire: { gap: 12 },
  libelle: { color: couleurs.texteFort, fontSize: 13, fontWeight: '900' },
  champ: { alignItems: 'center', backgroundColor: couleurs.surface, borderColor: couleurs.bordure, borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 10, minHeight: 58, paddingHorizontal: 14 },
  saisie: { color: couleurs.texteFort, flex: 1, fontSize: 15, fontWeight: '700' },
  erreur: { backgroundColor: couleurs.rougeClair, borderRadius: 12, color: couleurs.rouge, fontSize: 13, fontWeight: '800', padding: 12 },
  bouton: { alignItems: 'center', backgroundColor: couleurs.orange, borderRadius: 18, minHeight: 58, justifyContent: 'center', marginTop: 8 },
  boutonInactif: { opacity: 0.7 },
  texteBouton: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  aide: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
