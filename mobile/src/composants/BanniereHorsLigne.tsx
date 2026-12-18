import NetInfo from '@react-native-community/netinfo';
import { Wifi, WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { couleurs } from '../theme/couleurs';

export function BanniereHorsLigne() {
  const [connexionDisponible, definirConnexionDisponible] = useState<boolean | null>(null);

  useEffect(() => NetInfo.addEventListener((etat) => {
    definirConnexionDisponible(Boolean(etat.isConnected && etat.isInternetReachable !== false));
  }), []);

  const horsLigne = connexionDisponible === false;
  return (
    <View style={[styles.banniere, !horsLigne && styles.banniereConnectee]}>
      {horsLigne ? <WifiOff color={couleurs.bleu} size={21} strokeWidth={2.4} /> : <Wifi color={couleurs.vert} size={21} strokeWidth={2.4} />}
      <Text style={styles.texte}>{horsLigne ? 'Hors ligne — les fiches restent en attente.' : 'Connexion disponible — vous pouvez synchroniser.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banniere: {
    alignItems: 'center',
    backgroundColor: '#EAF1FF',
    borderColor: '#C9D8F2',
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  banniereConnectee: { backgroundColor: '#ECFDF3', borderColor: '#BBE8CC' },
  texte: {
    color: couleurs.texteFort,
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0,
  },
});
