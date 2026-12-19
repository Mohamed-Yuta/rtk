import { StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

type Proprietes = {
  equipe: string;
  nom: string;
  role: string;
  session: string;
};

export function CarteProfilAgent({ equipe, nom, role, session }: Proprietes) {
  return (
    <View style={styles.carte}>
      <View style={styles.avatar}>
        <Text style={styles.initiales}>AT</Text>
      </View>
      <View style={styles.contenu}>
        <Text style={styles.nom}>{nom}</Text>
        <Text style={styles.role}>{role}</Text>
        <Text style={styles.equipe}>{equipe}</Text>
        <Text style={styles.session}>{session}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: {
    alignItems: 'center',
    backgroundColor: couleurs.surface,
    borderColor: '#E5E5E5',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    padding: 16,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: couleurs.texteFort,
    borderRadius: 10,
    height: 58,
    justifyContent: 'center',
    width: 58,
  },
  initiales: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  contenu: { flex: 1 },
  nom: { color: couleurs.texteFort, fontSize: 20, fontWeight: '700' },
  role: { color: couleurs.primaireFonce, fontSize: 13, fontWeight: '700', marginTop: 2 },
  equipe: { color: couleurs.texteSecondaire, fontSize: 13, marginTop: 6 },
  session: { color: couleurs.grisDesactive, fontSize: 12, marginTop: 4 },
});
