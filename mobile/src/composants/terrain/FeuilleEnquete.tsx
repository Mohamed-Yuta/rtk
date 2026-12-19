import { Check, History, Plus, Trash2, UserRound } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { FeuilleGlissante } from './FeuilleGlissante';
import { ChampFormulaire } from '../ChampFormulaire';
import { SelecteurChoix } from '../SelecteurChoix';
import {
  enregistrerParcelle,
  enregistrerProprietaire,
  nouveauProprietaire,
  rechercherPersonnes,
  supprimerProprietaire,
  type PersonneConnue,
} from '../../services/foncierLocal';
import { couleurs, ombreLegere } from '../../theme/couleurs';
import { CIBLE_TACTILE, MULTIPLICATEUR_MAX } from '../../theme/mesures';
import {
  MODES_ACQUISITION,
  NATURES_JURIDIQUES,
  QUALITES_PROPRIETAIRE,
  USAGES,
  libelleChoix,
  type Parcelle,
  type Proprietaire,
} from '../../types/foncier';

type Proprietes = {
  visible: boolean;
  parcelle: Parcelle;
  proprietaires: Proprietaire[];
  /** Surface calculée depuis les bornes, pour la comparer au déclaré. */
  surfaceMesureeM2: number | null;
  onFermer: () => void;
  recharger: () => Promise<void>;
};

type Etape = 'terrain' | 'droit' | 'personnes';

const ETAPES: { cle: Etape; titre: string }[] = [
  { cle: 'terrain', titre: 'Terrain' },
  { cle: 'droit', titre: 'Droit' },
  { cle: 'personnes', titre: 'Ayants droit' },
];

/**
 * Enquête parcellaire, réduite à ce qu'un agent ne peut relever que sur
 * place. Trois étapes, et chacune indique si elle est complète : l'enquête
 * s'enregistre même inachevée, pour pouvoir reprendre plus tard.
 */
export function FeuilleEnquete({
  visible, parcelle, proprietaires, surfaceMesureeM2, onFermer, recharger,
}: Proprietes) {
  const [fiche, definirFiche] = useState(parcelle);
  const [etape, definirEtape] = useState<Etape>('terrain');
  const [personne, definirPersonne] = useState<Proprietaire | null>(null);
  const [suggestions, definirSuggestions] = useState<PersonneConnue[]>([]);
  const [message, definirMessage] = useState('');

  useEffect(() => {
    if (visible) {
      definirFiche(parcelle);
      definirEtape('terrain');
      definirPersonne(null);
      definirSuggestions([]);
      definirMessage('');
    }
  }, [visible, parcelle]);

  const champ = (cle: keyof Parcelle) => (valeur: string) => definirFiche((f) => ({ ...f, [cle]: valeur }));
  const champPersonne = (cle: keyof Proprietaire) => (valeur: string) => definirPersonne((o) => (o ? { ...o, [cle]: valeur } : o));

  const completes: Record<Etape, boolean> = {
    terrain: Boolean(fiche.commune.trim() && fiche.douar.trim() && fiche.usage),
    droit: Boolean(fiche.natureJuridique && fiche.modeAcquisition),
    personnes: proprietaires.length > 0,
  };

  const enregistrerFiche = async () => {
    await enregistrerParcelle(fiche);
    await recharger();
    onFermer();
  };

  // --- Ayants droit ----------------------------------------------------

  const chercherPersonne = async (nom: string) => {
    champPersonne('nom')(nom);
    definirSuggestions(await rechercherPersonnes(nom));
  };

  const reprendrePersonne = (connue: PersonneConnue) => {
    definirPersonne((o) => (o ? {
      ...o, nom: connue.nom, prenom: connue.prenom, cin: connue.cin, telephone: connue.telephone,
    } : o));
    definirSuggestions([]);
  };

  const enregistrerPersonne = async () => {
    if (!personne) return;
    if (!personne.nom.trim()) {
      definirMessage('Le nom est obligatoire.');
      return;
    }
    await enregistrerProprietaire(personne);
    await recharger();
    definirPersonne(null);
    definirSuggestions([]);
    definirMessage('');
  };

  const retirerPersonne = (o: Proprietaire) => {
    Alert.alert('Retirer cette personne ?', `${o.prenom} ${o.nom}`.trim(), [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => { await supprimerProprietaire(o); await recharger(); },
      },
    ]);
  };

  const ecartSurface = fiche.superficieDeclareeM2 !== null && surfaceMesureeM2
    ? fiche.superficieDeclareeM2 - surfaceMesureeM2
    : null;

  return (
    <FeuilleGlissante
      haute
      onFermer={onFermer}
      pied={personne ? undefined : (
        <Pressable onPress={enregistrerFiche} style={styles.boutonPrincipal}>
          <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteBoutonPrincipal}>
            Enregistrer l’enquête
          </Text>
        </Pressable>
      )}
      sousTitre={parcelle.reference}
      titre="Enquête parcellaire"
      visible={visible}
    >
      {/* Avancement : l'agent voit tout de suite ce qu'il reste à remplir. */}
      <View style={styles.etapes}>
        {ETAPES.map(({ cle, titre }) => {
          const actif = etape === cle;
          return (
            <Pressable
              key={cle}
              onPress={() => definirEtape(cle)}
              style={[styles.etape, actif && styles.etapeActive]}
            >
              {completes[cle] ? <Check color={actif ? '#FFFFFF' : couleurs.succes} size={14} strokeWidth={3} /> : null}
              <Text
                maxFontSizeMultiplier={MULTIPLICATEUR_MAX}
                style={[styles.texteEtape, actif && styles.texteEtapeActive]}
              >
                {titre}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {etape === 'terrain' ? (
        <>
          <ChampFormulaire
            libelle="Commune"
            onChangeText={champ('commune')}
            placeholder="Bouskoura"
            valeur={fiche.commune}
          />
          <ChampFormulaire
            libelle="Douar ou quartier"
            onChangeText={champ('douar')}
            placeholder="Ouled Salah"
            valeur={fiche.douar}
          />
          <SelecteurChoix choix={USAGES} libelle="Usage du terrain" onChange={champ('usage')} valeur={fiche.usage} />
          <ChampFormulaire
            libelle="Observations"
            multiligne
            onChangeText={champ('observations')}
            placeholder="Ce qui ne rentre dans aucune case"
            valeur={fiche.observations}
          />
        </>
      ) : null}

      {etape === 'droit' ? (
        <>
          <SelecteurChoix
            choix={NATURES_JURIDIQUES}
            libelle="Nature juridique"
            onChange={champ('natureJuridique')}
            valeur={fiche.natureJuridique}
          />
          <SelecteurChoix
            choix={MODES_ACQUISITION}
            libelle="Mode d’acquisition"
            onChange={champ('modeAcquisition')}
            valeur={fiche.modeAcquisition}
          />

          <Interrupteur
            actif={fiche.coutumier}
            description="Droit reconnu localement, sans acte écrit"
            libelle="Droit coutumier"
            onChange={(actif) => definirFiche((f) => ({ ...f, coutumier: actif }))}
          />

          <ChampFormulaire
            clavier="numeric"
            libelle="Superficie déclarée"
            onChangeText={(texte) => definirFiche((f) => ({
              ...f, superficieDeclareeM2: texte.trim() ? Number(texte.replace(',', '.')) || null : null,
            }))}
            placeholder="0"
            unite="m²"
            valeur={fiche.superficieDeclareeM2 !== null ? String(fiche.superficieDeclareeM2) : ''}
          />
          {surfaceMesureeM2 ? (
            <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.note}>
              Mesurée au récepteur : {Math.round(surfaceMesureeM2)} m²
              {ecartSurface !== null
                ? ` · écart ${ecartSurface > 0 ? '+' : ''}${Math.round(ecartSurface)} m²`
                : ''}
            </Text>
          ) : null}

          <Interrupteur
            actif={fiche.conflit}
            description="Limite contestée, occupation, indivision disputée"
            libelle="Litige signalé"
            onChange={(actif) => definirFiche((f) => ({ ...f, conflit: actif }))}
          />
          {fiche.conflit ? (
            <ChampFormulaire
              libelle="Nature du litige"
              multiligne
              onChangeText={champ('conflitCause')}
              placeholder="Qui conteste quoi"
              valeur={fiche.conflitCause}
            />
          ) : null}
        </>
      ) : null}

      {etape === 'personnes' ? (
        personne ? (
          <>
            <ChampFormulaire
              libelle="Nom"
              onChangeText={chercherPersonne}
              placeholder="Alami"
              valeur={personne.nom}
            />
            {suggestions.length ? (
              <View style={styles.suggestions}>
                <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.titreSuggestions}>
                  Déjà enregistré
                </Text>
                {suggestions.map((connue) => (
                  <Pressable
                    key={`${connue.nom}-${connue.prenom}-${connue.cin}`}
                    onPress={() => reprendrePersonne(connue)}
                    style={styles.suggestion}
                  >
                    <History color={couleurs.primaire} size={15} />
                    <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteSuggestion}>
                      {`${connue.prenom} ${connue.nom}`.trim()}
                      {connue.cin ? ` · ${connue.cin}` : ''}
                    </Text>
                    <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.compteurSuggestion}>
                      {connue.dossiers} dossier{connue.dossiers > 1 ? 's' : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <ChampFormulaire
              libelle="Prénom"
              onChangeText={champPersonne('prenom')}
              placeholder="Said"
              valeur={personne.prenom}
            />
            <ChampFormulaire
              libelle="CIN"
              onChangeText={champPersonne('cin')}
              placeholder="AB123456"
              valeur={personne.cin}
            />
            <ChampFormulaire
              clavier="phone-pad"
              libelle="Téléphone"
              onChangeText={champPersonne('telephone')}
              placeholder="06 00 00 00 00"
              valeur={personne.telephone}
            />
            <SelecteurChoix
              choix={QUALITES_PROPRIETAIRE}
              libelle="Qualité"
              onChange={champPersonne('qualite')}
              valeur={personne.qualite}
            />
            <ChampFormulaire
              libelle="Quote-part"
              onChangeText={champPersonne('quotePart')}
              placeholder="1/3 — à laisser vide si seul"
              valeur={personne.quotePart}
            />
            {message ? (
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.erreur}>{message}</Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                onPress={() => { definirPersonne(null); definirSuggestions([]); definirMessage(''); }}
                style={styles.boutonSecondaire}
              >
                <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteBoutonSecondaire}>Annuler</Text>
              </Pressable>
              <Pressable onPress={enregistrerPersonne} style={[styles.boutonPrincipal, styles.boutonSerre]}>
                <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteBoutonPrincipal}>Ajouter</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            {proprietaires.length === 0 ? (
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.vide}>
                Personne n’est encore rattaché à cette parcelle.
              </Text>
            ) : null}
            {proprietaires.map((o) => (
              <View key={o.id} style={styles.carte}>
                <UserRound color={couleurs.primaire} size={18} />
                <View style={styles.identite}>
                  <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.nom}>
                    {`${o.prenom} ${o.nom}`.trim() || 'Sans nom'}
                  </Text>
                  <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.detail}>
                    {[libelleChoix(QUALITES_PROPRIETAIRE, o.qualite), o.cin, o.quotePart]
                      .filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Pressable onPress={() => definirPersonne(o)} hitSlop={8} style={styles.action}>
                  <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.lien}>Modifier</Text>
                </Pressable>
                <Pressable onPress={() => retirerPersonne(o)} hitSlop={8} style={styles.action}>
                  <Trash2 color={couleurs.danger} size={17} />
                </Pressable>
              </View>
            ))}
            <Pressable onPress={() => definirPersonne(nouveauProprietaire(parcelle.id))} style={styles.ajout}>
              <Plus color={couleurs.primaire} size={17} strokeWidth={2.5} />
              <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.texteAjout}>
                Ajouter une personne
              </Text>
            </Pressable>
          </>
        )
      ) : null}
    </FeuilleGlissante>
  );
}

function Interrupteur({ actif, description, libelle, onChange }: {
  actif: boolean; description: string; libelle: string; onChange: (actif: boolean) => void;
}) {
  return (
    <Pressable onPress={() => onChange(!actif)} style={styles.interrupteur}>
      <View style={styles.texteInterrupteur}>
        <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.libelleInterrupteur}>{libelle}</Text>
        <Text maxFontSizeMultiplier={MULTIPLICATEUR_MAX} style={styles.detail}>{description}</Text>
      </View>
      <Switch
        onValueChange={onChange}
        thumbColor="#FFFFFF"
        trackColor={{ false: couleurs.bordure, true: couleurs.primaire }}
        value={actif}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  etapes: {
    backgroundColor: couleurs.surfaceDouce, borderRadius: 12, flexDirection: 'row', gap: 4,
    marginBottom: 4, padding: 4,
  },
  etape: {
    alignItems: 'center', borderRadius: 9, flex: 1, flexDirection: 'row', gap: 5,
    justifyContent: 'center', paddingVertical: 9,
  },
  etapeActive: { backgroundColor: couleurs.primaire, ...ombreLegere },
  texteEtape: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '700' },
  texteEtapeActive: { color: '#FFFFFF' },

  note: { color: couleurs.texteSecondaire, fontSize: 13, fontWeight: '600', marginTop: 8 },
  erreur: { color: couleurs.danger, fontSize: 13, fontWeight: '600', marginTop: 14 },
  vide: { color: couleurs.texteSecondaire, fontSize: 14, marginTop: 18 },

  carte: {
    alignItems: 'center', backgroundColor: couleurs.surface, borderColor: couleurs.bordure,
    borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 10,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  identite: { flex: 1, gap: 2 },
  nom: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },
  detail: { color: couleurs.texteSecondaire, fontSize: 12.5, fontWeight: '500' },
  action: { alignItems: 'center', justifyContent: 'center', minHeight: CIBLE_TACTILE / 2, paddingHorizontal: 4 },
  lien: { color: couleurs.primaire, fontSize: 13, fontWeight: '700' },

  ajout: {
    alignItems: 'center', borderColor: couleurs.primaire, borderRadius: 12, borderStyle: 'dashed',
    borderWidth: 1.5, flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 14,
    minHeight: CIBLE_TACTILE, paddingVertical: 13,
  },
  texteAjout: { color: couleurs.primaire, fontSize: 14, fontWeight: '700' },

  suggestions: {
    backgroundColor: couleurs.primaireClair, borderRadius: 12, marginTop: 10, padding: 10,
  },
  titreSuggestions: {
    color: couleurs.primaireFonce, fontSize: 11.5, fontWeight: '700', marginBottom: 6,
  },
  suggestion: {
    alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: CIBLE_TACTILE - 8, paddingVertical: 8,
  },
  texteSuggestion: { color: couleurs.texteFort, flex: 1, fontSize: 13.5, fontWeight: '600' },
  compteurSuggestion: { color: couleurs.texteSecondaire, fontSize: 11.5, fontWeight: '600' },

  interrupteur: {
    alignItems: 'center', flexDirection: 'row', gap: 14, justifyContent: 'space-between',
    marginTop: 18, minHeight: CIBLE_TACTILE,
  },
  texteInterrupteur: { flex: 1, gap: 2 },
  libelleInterrupteur: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },

  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  boutonPrincipal: {
    alignItems: 'center', backgroundColor: couleurs.primaire, borderRadius: 12,
    justifyContent: 'center', minHeight: CIBLE_TACTILE, paddingVertical: 14,
  },
  boutonSerre: { flex: 1 },
  texteBoutonPrincipal: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  boutonSecondaire: {
    alignItems: 'center', backgroundColor: couleurs.surfaceDouce, borderRadius: 12, flex: 1,
    justifyContent: 'center', minHeight: CIBLE_TACTILE, paddingVertical: 14,
  },
  texteBoutonSecondaire: { color: couleurs.texteFort, fontSize: 15, fontWeight: '700' },
});
