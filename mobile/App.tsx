import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { EcranConnexion } from './src/ecrans/EcranConnexion';
import { EcranReglages } from './src/ecrans/EcranReglages';
import { EcranSynchronisation } from './src/ecrans/EcranSynchronisation';
import { EcranTerrain } from './src/ecrans/EcranTerrain';
import { useSessionUtilisateur } from './src/hooks/useSessionUtilisateur';
import { useSynchronisation } from './src/hooks/useSynchronisation';
import { couleurs } from './src/theme/couleurs';

export default function ApplicationMobile() {
  const { chargement, connecter, deconnecter, session } = useSessionUtilisateur();
  // Une seule file d'envoi pour toute l'application : elle écoute le réseau et
  // envoie en arrière-plan, quel que soit l'écran affiché.
  const sync = useSynchronisation();
  const [ecran, definirEcran] = useState<'leve' | 'sync' | 'reglages'>('leve');
  const carteBordAbord = Boolean(session) && ecran === 'leve';

  const ouvrirLeve = () => definirEcran('leve');
  const ouvrirSync = () => definirEcran('sync');
  const ouvrirReglages = () => definirEcran('reglages');
  const fermerCompte = async () => {
    await deconnecter();
    definirEcran('leve');
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView edges={carteBordAbord ? [] : ['top', 'bottom']} style={{ backgroundColor: couleurs.fond, flex: 1 }}>
        <StatusBar style="dark" />
        {!session ? (
          <EcranConnexion chargementInitial={chargement} onConnexion={connecter} />
        ) : ecran === 'sync' ? (
          <EcranSynchronisation onLeve={ouvrirLeve} onReglages={ouvrirReglages} sync={sync} />
        ) : ecran === 'reglages' ? (
          <EcranReglages enAttente={sync.enAttente} onDeconnexion={fermerCompte} onLeve={ouvrirLeve} onSync={ouvrirSync} utilisateur={session.utilisateur} />
        ) : (
          <EcranTerrain enAttente={sync.enAttente} onReglages={ouvrirReglages} onSync={ouvrirSync} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
