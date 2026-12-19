import { Image, StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

export function EnteteApplication() {
  return (
    <View style={styles.entete}>
      <View style={styles.marque}>
        <Image source={require('../../assets/logo-interface-foncier.png')} style={styles.logo} />
        <View>
          <Text style={styles.nomApplication}>FONCIER FIELD OPS</Text>
        </View>
      </View>

      <View style={styles.zoneDroite}>
        <View style={styles.badgeConnexion}>
          <View style={styles.pointConnexion} />
          <Text style={styles.texteBadge}>ONLINE</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarTexte}>AT</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entete: {
    alignItems: 'center',
    backgroundColor: couleurs.fond,
    borderBottomColor: couleurs.bordure,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 70,
    paddingHorizontal: 18,
  },
  marque: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  logo: { borderRadius: 10, height: 34, width: 34 },
  nomApplication: { color: couleurs.texteFort, fontSize: 20, fontWeight: '700' },
  zoneDroite: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  badgeConnexion: {
    alignItems: 'center',
    backgroundColor: couleurs.surfaceActive,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 7,
    minHeight: 32,
    paddingHorizontal: 12,
  },
  pointConnexion: { backgroundColor: couleurs.succes, borderRadius: 999, height: 9, width: 9 },
  texteBadge: { color: couleurs.texteSecondaire, fontSize: 12, fontWeight: '700' },
  avatar: {
    alignItems: 'center',
    backgroundColor: couleurs.encre,
    borderColor: couleurs.bordure,
    borderRadius: 999,
    borderWidth: 1,
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  avatarTexte: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
