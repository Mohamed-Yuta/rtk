import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { EcranConnexion } from './src/ecrans/EcranConnexion';
import { EcranLeveParcelle } from './src/ecrans/EcranLeveParcelle';
import { EcranReglages } from './src/ecrans/EcranReglages';
import { EcranSynchronisation } from './src/ecrans/EcranSynchronisation';
import { useSessionUtilisateur } from './src/hooks/useSessionUtilisateur';
import { couleurs } from './src/theme/couleurs';

export default function ApplicationMobile() {
  const { chargement, connecter, deconnecter, session } = useSessionUtilisateur();
  const [ecran, definirEcran] = useState<'leve' | 'sync' | 'reglages'>('leve');

  const ouvrirLeve = () => definirEcran('leve');
  const ouvrirSync = () => definirEcran('sync');
  const ouvrirReglages = () => definirEcran('reglages');
  const fermerCompte = async () => {
    await deconnecter();
    definirEcran('leve');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ backgroundColor: couleurs.fond, flex: 1 }}>
        <StatusBar style="dark" />
        {!session ? (
          <EcranConnexion chargementInitial={chargement} onConnexion={connecter} />
        ) : ecran === 'sync' ? (
          <EcranSynchronisation onLeve={ouvrirLeve} onReglages={ouvrirReglages} />
        ) : ecran === 'reglages' ? (
          <EcranReglages onDeconnexion={fermerCompte} onLeve={ouvrirLeve} onSync={ouvrirSync} utilisateur={session.utilisateur} />
        ) : (
          <EcranLeveParcelle onReglages={ouvrirReglages} onSync={ouvrirSync} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
