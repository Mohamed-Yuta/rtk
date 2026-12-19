import { History } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FeuilleGlissante } from './FeuilleGlissante';
import { ChampFormulaire } from '../ChampFormulaire';
import { SelecteurChoix } from '../SelecteurChoix';
import { SelecteurMultiple } from '../SelecteurMultiple';
import { modifierBorne, rechercherVoisins } from '../../services/foncierLocal';
import { formaterLongueur, limitesDuContour } from '../../services/geometrieBornes';
import { couleurs } from '../../theme/couleurs';
import { NATURES_LIMITE, OBSTACLES_LIMITE, TYPES_VOISIN, type Borne } from '../../types/foncier';

type Proprietes = {
  /** Ordre de la borne de départ de la limite, ou null si la feuille est fermée. */
  ordreDepart: number | null;
  bornes: Borne[];
  onFermer: () => void;
  recharger: () => Promise<void>;
};

/**
 * Voisin et obstacles de la limite entre deux bornes (B1 → B2...).
 * Les deux sont portés par la borne de départ : pas de table de plus.
 */
export function FeuilleLimite({ ordreDepart, bornes, onFermer, recharger }: Proprietes) {
  const limite = limitesDuContour(bornes).find((l) => l.debut.ordre === ordreDepart) ?? null;
  const [brouillon, definirBrouillon] = useState<Borne | null>(limite?.debut ?? null);
  const [suggestions, definirSuggestions] = useState<string[]>([]);

  useEffect(() => {
    definirBrouillon(limite?.debut ?? null);
    definirSuggestions([]);
    // Le brouillon ne suit que le changement de limite, pas chaque rechargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limite?.debut.id]);

  const champ = (cle: keyof Borne) => (valeur: string) => definirBrouillon((b) => (b ? { ...b, [cle]: valeur } : b));

  // Le meme riverain borde souvent plusieurs limites : on le propose.
  const saisirVoisin = async (nom: string) => {
    champ('voisinNom')(nom);
    definirSuggestions(await rechercherVoisins(nom));
  };

  const enregistrer = async () => {
    if (!brouillon) return;
    await modifierBorne(brouillon);
    await recharger();
    onFermer();
  };

  const passer = () => onFermer();

  return (
    <FeuilleGlissante
      haute
      onFermer={onFermer}
      pied={(
        <View style={styles.actions}>
          <Pressable onPress={passer} style={styles.boutonSecondaire}>
            <Text style={styles.texteSecondaire}>Plus tard</Text>
          </Pressable>
          <Pressable onPress={() => void enregistrer()} style={styles.boutonPrincipal}>
            <Text style={styles.textePrincipal}>Enregistrer</Text>
          </Pressable>
        </View>
      )}
      sousTitre={limite ? `Limite de ${formaterLongueur(limite.longueurM)} entre ${limite.debut.nom} et ${limite.fin.nom}.` : undefined}
      titre={limite ? `${limite.debut.nom} → ${limite.fin.nom}` : 'Limite'}
      visible={ordreDepart !== null}
    >
      {brouillon && limite ? (
        <>
          <SelecteurChoix choix={TYPES_VOISIN} libelle="Type de voisin" onChange={champ('voisinType')} valeur={brouillon.voisinType} />
          <ChampFormulaire libelle="Nom du voisin" onChangeText={(texte) => void saisirVoisin(texte)} placeholder="Nom du riverain, de la route…" valeur={brouillon.voisinNom} />
          {suggestions.length ? (
            <View style={styles.suggestions}>
              {suggestions.map((nom) => (
                <Pressable
                  key={nom}
                  onPress={() => { champ('voisinNom')(nom); definirSuggestions([]); }}
                  style={styles.suggestion}
                >
                  <History color={couleurs.primaire} size={14} />
                  <Text style={styles.texteSuggestion}>{nom}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <SelecteurChoix choix={NATURES_LIMITE} libelle="Nature de la limite" onChange={champ('limiteNature')} valeur={brouillon.limiteNature} />
          <SelecteurMultiple
            choix={OBSTACLES_LIMITE}
            libelle="Obstacles sur la limite"
            onChange={(valeurs) => definirBrouillon((b) => (b ? { ...b, limiteObstacles: valeurs } : b))}
            valeurs={brouillon.limiteObstacles}
          />
          <ChampFormulaire libelle="Observations" multiligne onChangeText={champ('observations')} placeholder="Litige, accord du riverain, remarque…" valeur={brouillon.observations} />
        </>
      ) : (
        <Text style={styles.vide}>Cette limite n’existe plus.</Text>
      )}
    </FeuilleGlissante>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10 },
  boutonSecondaire: { alignItems: 'center', backgroundColor: couleurs.fond, borderRadius: 12, justifyContent: 'center', minHeight: 56, paddingHorizontal: 22 },
  texteSecondaire: { color: couleurs.texteSecondaire, fontSize: 15, fontWeight: '700' },
  boutonPrincipal: { alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 12, flex: 1, justifyContent: 'center', minHeight: 56 },
  textePrincipal: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  vide: { color: couleurs.texteSecondaire, fontSize: 14, marginTop: 12 },
  suggestions: { backgroundColor: couleurs.primaireClair, borderRadius: 12, marginTop: 10, paddingHorizontal: 10 },
  suggestion: { alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: 40, paddingVertical: 8 },
  texteSuggestion: { color: couleurs.texteFort, flex: 1, fontSize: 13.5, fontWeight: '600' },
});
