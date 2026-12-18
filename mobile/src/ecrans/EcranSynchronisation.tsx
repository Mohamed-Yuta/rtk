import { ClipboardList } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BanniereHorsLigne } from '../composants/BanniereHorsLigne';
import { CarteLiaison } from '../composants/CarteLiaison';
import { CarteProgressionSync } from '../composants/CarteProgressionSync';
import { EnteteApplication } from '../composants/EnteteApplication';
import { LigneSynchronisation } from '../composants/LigneSynchronisation';
import { NavigationBasse } from '../composants/NavigationBasse';
import { creerLigneSynchronisation, creerProgressionSynchronisation, regrouperOperations } from '../donnees/synchronisation';
import { utiliserSynchronisationLocale } from '../hooks/useSynchronisationLocale';
import { couleurs } from '../theme/couleurs';
import type { OperationSynchronisation } from '../types/synchronisation';

type Proprietes = {
  onLeve: () => void;
  onReglages: () => void;
};

export function EcranSynchronisation({ onLeve, onReglages }: Proprietes) {
  const { chargement, message, operations, synchroniser } = utiliserSynchronisationLocale();
  const progression = creerProgressionSynchronisation(operations);
  const groupes = regrouperOperations(operations);

  return (
    <View style={styles.ecran}>
      <EnteteApplication />

      <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
        <View>
          <Text style={styles.titre}>Synchronisation</Text>
          <Text style={styles.description}>Controlez les releves locaux avant l'envoi vers la plateforme.</Text>
        </View>
        <BanniereHorsLigne />
        <CarteProgressionSync {...progression} chargement={chargement} onSynchroniser={synchroniser} />
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <SectionOperations operations={groupes.aEnvoyer} titre="A envoyer" vide="Aucun releve en attente." />
        <SectionOperations operations={groupes.erreurs} onRelancer={synchroniser} titre="Erreurs" vide="Aucune erreur de synchronisation." />
        <SectionOperations operations={groupes.envoyees} titre="Envoyees" vide="Aucun historique pour le moment." />

        <CarteLiaison />
      </ScrollView>

      <View style={styles.barreSynchronisation} />
      <NavigationBasse ongletActif="sync" onLeve={onLeve} onReglages={onReglages} />
    </View>
  );
}

function SectionOperations({ onRelancer, operations, titre, vide }: { onRelancer?: () => void; operations: OperationSynchronisation[]; titre: string; vide: string }) {
  return (
    <View>
      <View style={styles.enteteListe}>
        <ClipboardList color="#8A8D94" size={19} strokeWidth={2.4} />
        <Text style={styles.titreListe}>{titre}</Text>
      </View>
      <View style={styles.liste}>
        {operations.length === 0 ? <Text style={styles.texteVide}>{vide}</Text> : null}
        {operations.map((operation) => (
          <LigneSynchronisation key={operation.id} {...creerLigneSynchronisation(operation)} onRelancer={onRelancer} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1 },
  contenu: { gap: 18, paddingBottom: 112, paddingHorizontal: 20, paddingTop: 20 },
  titre: { color: couleurs.texteFort, fontSize: 26, fontWeight: '900' },
  description: { color: couleurs.texteSecondaire, fontSize: 15, lineHeight: 22, marginTop: 4 },
  enteteListe: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 4 },
  titreListe: { color: couleurs.texteSecondaire, fontSize: 14, fontWeight: '900' },
  liste: { gap: 12 },
  message: { backgroundColor: '#FFF4EA', borderRadius: 14, color: couleurs.orangeFonce, fontSize: 13, fontWeight: '900', padding: 12 },
  texteVide: { backgroundColor: couleurs.surface, borderColor: '#E3E7EF', borderRadius: 14, borderWidth: 1, color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '700', padding: 14, textAlign: 'center' },
  barreSynchronisation: {
    backgroundColor: couleurs.orange,
    bottom: 79,
    height: 5,
    left: 0,
    position: 'absolute',
    right: 0,
  },
});
