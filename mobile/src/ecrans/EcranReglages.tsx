import { CloudUpload, LogOut, Smartphone } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CarteProfilAgent } from '../composants/CarteProfilAgent';
import { LigneReglage } from '../composants/LigneReglage';
import { NavigationBasse } from '../composants/NavigationBasse';
import { EnteteApplication } from '../composants/EnteteApplication';
import { couleurs } from '../theme/couleurs';
import type { UtilisateurConnecte } from '../types/session';

type Proprietes = {
  onDeconnexion: () => void;
  onLeve: () => void;
  onSync: () => void;
  utilisateur: UtilisateurConnecte;
};

function nomComplet(utilisateur: UtilisateurConnecte) {
  return `${utilisateur.prenom} ${utilisateur.nom}`.trim();
}

export function EcranReglages({ onDeconnexion, onLeve, onSync, utilisateur }: Proprietes) {
  return (
    <View style={styles.ecran}>
      <EnteteApplication />
      <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
        <View>
          <Text style={styles.titre}>Réglages</Text>
          <Text style={styles.description}>Gérez votre session et le travail hors ligne.</Text>
        </View>

        <CarteProfilAgent
          equipe={utilisateur.organisme ?? 'Equipe terrain foncier'}
          nom={nomComplet(utilisateur)}
          role="Agent technicien foncier"
          session={`Compte actif : ${utilisateur.email}`}
        />

        <View style={styles.section}>
          <Text style={styles.surtitre}>Terrain</Text>
          <LigneReglage
            description="Les releves de parcelles restent disponibles sans connexion."
            Icone={Smartphone}
            titre="Travail hors ligne"
            valeur="Actif"
          />
          <LigneReglage
            description="Consultez les releves en attente et envoyez-les lorsque la connexion revient."
            Icone={CloudUpload}
            onPress={onSync}
            titre="Synchronisation"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.surtitre}>Session</Text>
          <LigneReglage
            description="Fermer la session sur cet appareil."
            Icone={LogOut}
            onPress={onDeconnexion}
            titre="Déconnexion"
            valeur="Sortir"
          />
        </View>
      </ScrollView>

      <NavigationBasse ongletActif="reglages" onLeve={onLeve} onSync={onSync} />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1 },
  contenu: { gap: 18, paddingBottom: 108, paddingHorizontal: 20, paddingTop: 20 },
  titre: { color: couleurs.texteFort, fontSize: 26, fontWeight: '900' },
  description: { color: couleurs.texteSecondaire, fontSize: 15, lineHeight: 22, marginTop: 4 },
  section: { gap: 10 },
  surtitre: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '900' },
});
