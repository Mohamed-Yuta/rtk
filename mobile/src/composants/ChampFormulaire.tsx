import { StyleSheet, Text, TextInput, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  clavier?: 'default' | 'numeric';
  libelle: string;
  onChangeText?: (texte: string) => void;
  placeholder: string;
  unite?: string;
  valeur?: string;
};

export function ChampFormulaire(proprietes: Proprietes) {
  const { clavier, libelle, onChangeText, placeholder, unite, valeur } = proprietes;

  return (
    <View style={[styles.groupe, !libelle && styles.groupeCompact]}>
      {libelle ? <Text style={styles.libelle}>{libelle}</Text> : null}
      <View style={styles.zoneSaisie}>
        <TextInput
          keyboardType={clavier ?? 'default'}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#7C839B"
          style={styles.champ}
          value={valeur}
        />
        {unite ? <Text style={styles.unite}>{unite}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  groupe: { marginTop: 18 },
  groupeCompact: { marginTop: 8 },
  libelle: {
    color: couleurs.texteSecondaire,
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 8,
  },
  zoneSaisie: {
    alignItems: 'center',
    backgroundColor: couleurs.fond,
    borderColor: '#DDE3EE',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 58,
    paddingHorizontal: 16,
  },
  champ: { color: couleurs.texteFort, flex: 1, fontSize: 16, fontWeight: '600' },
  unite: { color: couleurs.texteSecondaire, fontSize: 16, fontWeight: '900' },
});
