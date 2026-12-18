import NetInfo from '@react-native-community/netinfo';
import { Crosshair, Edit3, LocateFixed, Map as Carte, MapPinOff, Pentagon, Smartphone, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BanniereHorsLigne } from '../composants/BanniereHorsLigne';
import { CartePosition } from '../composants/CartePosition';
import { ChampFormulaire } from '../composants/ChampFormulaire';
import { EnteteApplication } from '../composants/EnteteApplication';
import { NavigationBasse } from '../composants/NavigationBasse';
import { calculerSurfaceEmprise, creerGeometrieDepuisSommets, extraireSommetsEmprise } from '../services/empriseParcelle';
import { obtenirPositionTelephone } from '../services/localisation';
import { creerOperation } from '../services/operationsSynchronisation';
import { validerReleveParcelle } from '../services/validationReleve';
import { couleurs } from '../theme/couleurs';
import type { SommetEmprise } from '../types/parcelle';
import type { ChampReleveParcelle, MethodePosition, ReleveParcelleMobile } from '../types/releveParcelle';
import { creerReleveParcelleInitial } from '../types/releveParcelle';

const options = [
  ['RTK', 'RTK'],
  ['TELEPHONE', 'Telephone'],
  ['MANUELLE', 'Manuelle'],
  ['CARTE', 'Carte'],
] as const;

type Proprietes = {
  onReglages: () => void;
  onSync: () => void;
};

export function EcranLeveParcelle({ onReglages, onSync }: Proprietes) {
  const [releve, definirReleve] = useState<ReleveParcelleMobile>(creerReleveParcelleInitial);
  const [message, definirMessage] = useState('');
  const [gpsEnCours, definirGpsEnCours] = useState(false);
  const [sommetGpsEnCours, definirSommetGpsEnCours] = useState(false);
  const [envoiEnCours, definirEnvoiEnCours] = useState(false);
  const [editionEmprise, definirEditionEmprise] = useState(false);
  const [interactionTactile, definirInteractionTactile] = useState(false);
  const [connexionDisponible, definirConnexionDisponible] = useState<boolean | null>(null);
  const methodeCourante = useRef(releve.methodePosition);
  methodeCourante.current = releve.methodePosition;
  const sommetsEmprise = releve.sommetsEmprise ?? extraireSommetsEmprise(releve.geometrie);
  const surfaceEmprise = calculerSurfaceEmprise(sommetsEmprise);

  useEffect(() => NetInfo.addEventListener((etat) => {
    definirConnexionDisponible(Boolean(etat.isConnected && etat.isInternetReachable !== false));
  }), []);

  const modifier = (champ: ChampReleveParcelle, valeur: string) => {
    definirReleve((precedent) => ({ ...precedent, [champ]: valeur }));
  };

  const modifierSommetsEmprise = (sommets: SommetEmprise[]) => {
    definirReleve((precedent) => ({
      ...precedent,
      geometrie: creerGeometrieDepuisSommets(sommets),
      sommetsEmprise: sommets,
    }));
  };

  const capturerPositionTelephone = async () => {
    try {
      definirGpsEnCours(true);
      const position = await obtenirPositionTelephone();
      if (methodeCourante.current !== 'TELEPHONE') return;
      definirReleve((precedent) => ({
        ...precedent,
        latitude: position.latitude,
        longitude: position.longitude,
        precision: position.precision,
      }));
      definirMessage('Position GPS du telephone enregistree.');
    } catch (erreur) {
      definirMessage(erreur instanceof Error ? erreur.message : 'Position indisponible.');
    } finally {
      definirGpsEnCours(false);
    }
  };

  const choisirMethode = async (methode: MethodePosition) => {
    methodeCourante.current = methode;
    if (methode !== 'CARTE') definirEditionEmprise(false);
    definirMessage('');
    modifier('methodePosition', methode);
    if (methode === 'TELEPHONE') {
      await capturerPositionTelephone();
    }
  };

  const capturerSommetEmprise = async () => {
    try {
      definirSommetGpsEnCours(true);
      const position = await obtenirPositionTelephone();
      const sommet: SommetEmprise = [Number(position.longitude), Number(position.latitude)];
      modifierSommetsEmprise([...sommetsEmprise, sommet]);
      definirMessage(`Sommet ${sommetsEmprise.length + 1} ajoute a l'emprise de la parcelle.`);
    } catch (erreur) {
      definirMessage(erreur instanceof Error ? erreur.message : 'Sommet GPS indisponible.');
    } finally {
      definirSommetGpsEnCours(false);
    }
  };

  const ouvrirDessinEmprise = () => {
    methodeCourante.current = 'CARTE';
    modifier('methodePosition', 'CARTE');
    definirEditionEmprise(true);
    definirMessage("Touchez la carte pour ajouter les sommets de la parcelle.");
  };

  const definirPositionCarte = (latitude: string, longitude: string) => {
    definirReleve((precedent) => ({
      ...precedent, latitude, longitude, methodePosition: 'CARTE', precision: '',
    }));
    definirMessage('Position enregistree dans le releve.');
  };

  const enregistrerReleve = async () => {
    const erreurs = validerReleveParcelle(releve);
    if (erreurs.length) {
      definirMessage(erreurs[0]);
      return;
    }

    try {
      definirEnvoiEnCours(true);
      await creerOperation('CREER_PARCELLE', {
        releve: { ...releve, superficieMesuree: surfaceEmprise > 0 ? surfaceEmprise.toFixed(2) : '' },
        statutReleve: 'EN_ATTENTE',
      });
      definirReleve(creerReleveParcelleInitial());
      definirMessage('Releve enregistre localement, en attente de synchronisation.');
    } catch (erreur) {
      definirMessage(erreur instanceof Error ? erreur.message : 'Enregistrement local impossible.');
    } finally {
      definirEnvoiEnCours(false);
    }
  };

  return (
    <View style={styles.ecran}>
      <EnteteApplication />

      <ScrollView contentContainerStyle={styles.contenu} scrollEnabled={!interactionTactile} showsVerticalScrollIndicator={false}>
        <Text style={styles.titre}>Leve de parcelle</Text>
        <Text style={styles.description}>Choisissez la methode de capture des coordonnees.</Text>

        <BanniereHorsLigne />

        <ChampFormulaire
          libelle="Reference fonciere"
          onChangeText={(valeur) => modifier('referenceFonciere', valeur)}
          placeholder="Ex. : TF 12345/06"
          valeur={releve.referenceFonciere}
        />

        <View style={styles.options}>
          {options.map(([methode, titre], index) => (
            <Pressable key={titre} onPress={() => void choisirMethode(methode)} style={[styles.option, releve.methodePosition === methode && styles.optionActive]}>
              {index === 0 ? <Crosshair color={releve.methodePosition === methode ? '#FFFFFF' : couleurs.orangeFonce} size={19} /> : null}
              {index === 1 ? <Smartphone color={releve.methodePosition === methode ? '#FFFFFF' : couleurs.texteFort} size={19} /> : null}
              {index === 2 ? <Edit3 color={releve.methodePosition === methode ? '#FFFFFF' : couleurs.texteFort} size={19} /> : null}
              {index === 3 ? <Carte color={releve.methodePosition === methode ? '#FFFFFF' : couleurs.texteSecondaire} size={19} /> : null}
              <Text style={[styles.titreOption, releve.methodePosition === methode && styles.titreOptionActive]}>{titre}</Text>
            </Pressable>
          ))}
        </View>

        {releve.methodePosition === 'RTK' ? (
          <View style={styles.blocRtk}>
            <Crosshair color={couleurs.orangeFonce} size={28} />
            <View style={styles.detailsRtk}>
              <Text style={styles.titreBloc}>Connexion au recepteur RTK</Text>
              <Text style={styles.descriptionRtk}>
                Aucun recepteur appaire. La connexion RTK (Bluetooth / NTRIP) reste a implementer.
              </Text>
            </View>
          </View>
        ) : null}

        {releve.methodePosition === 'TELEPHONE' ? (
          <View style={styles.blocTelephone}>
            <LocateFixed color={couleurs.orangeFonce} size={28} />
            <View style={styles.detailsTelephone}>
              <Text style={styles.titreBloc}>Position GPS du telephone</Text>
              <Text style={styles.valeurGps}>Latitude : {releve.latitude || '--'}</Text>
              <Text style={styles.valeurGps}>Longitude : {releve.longitude || '--'}</Text>
              <Text style={styles.valeurGps}>Precision : {releve.precision ? `${releve.precision} m` : '--'}</Text>
            </View>
            <Pressable disabled={gpsEnCours} onPress={() => void capturerPositionTelephone()} style={styles.boutonGps}>
              {gpsEnCours ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.texteBoutonGps}>Actualiser</Text>}
            </Pressable>
          </View>
        ) : null}

        {releve.methodePosition === 'MANUELLE' ? (
          <View style={styles.coordonnees}>
            <ChampFormulaire clavier="numeric" libelle="Latitude" onChangeText={(valeur) => modifier('latitude', valeur)} placeholder="Ex: 33.5969000" valeur={releve.latitude} />
            <ChampFormulaire clavier="numeric" libelle="Longitude" onChangeText={(valeur) => modifier('longitude', valeur)} placeholder="Ex: -7.6186000" valeur={releve.longitude} />
          </View>
        ) : null}

        <View style={styles.blocEmprise}>
          <View style={styles.enteteEmprise}>
            <View style={styles.iconeEmprise}>
              <Pentagon color={couleurs.orangeFonce} size={24} />
            </View>
            <View style={styles.detailsEmprise}>
              <Text style={styles.titreBloc}>Emprise de la parcelle</Text>
              <Text style={styles.descriptionEmprise}>
                {sommetsEmprise.length} sommet{sommetsEmprise.length > 1 ? 's' : ''} - {surfaceEmprise > 0 ? `${surfaceEmprise.toFixed(1)} m2` : '3 sommets minimum'}
              </Text>
              <Text style={[styles.etatEmprise, releve.geometrie ? styles.empriseValide : styles.empriseIncomplete]}>
                {releve.geometrie ? 'Emprise fermee et prete' : 'Emprise incomplete'}
              </Text>
            </View>
          </View>
          <View style={styles.actionsEmprise}>
            <Pressable disabled={sommetGpsEnCours} onPress={() => void capturerSommetEmprise()} style={styles.boutonSommetGps}>
              {sommetGpsEnCours ? <ActivityIndicator color="#FFFFFF" size="small" /> : <LocateFixed color="#FFFFFF" size={17} />}
              <Text style={styles.texteActionEmprise}>Ajouter le point GPS</Text>
            </Pressable>
            <Pressable onPress={ouvrirDessinEmprise} style={styles.boutonDessin}>
              <Pentagon color={couleurs.orangeFonce} size={17} />
              <Text style={styles.texteBoutonDessin}>Dessiner</Text>
            </Pressable>
            <Pressable disabled={!sommetsEmprise.length} onPress={() => modifierSommetsEmprise([])} style={[styles.boutonEffacer, !sommetsEmprise.length && styles.boutonEffacerDesactive]}>
              <Trash2 color={couleurs.rouge} size={17} />
            </Pressable>
          </View>
          <Text style={styles.aideEmprise}>Chaque ajout GPS enregistre un sommet sans deplacer le marqueur principal.</Text>
        </View>

        {releve.methodePosition === 'CARTE' ? (
          <>
            <Text style={styles.titreCarte}>Repere sur la carte</Text>
            {connexionDisponible === false ? (
              <View style={styles.carteIndisponible}>
                <MapPinOff color={couleurs.orangeFonce} size={25} />
                <View style={styles.texteInfo}>
                  <Text style={styles.titreInfo}>Carte indisponible hors ligne</Text>
                  <Text style={styles.descriptionInfo}>Saisissez les coordonnées ci-dessous ou utilisez le GPS du téléphone.</Text>
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.aideCarte}>{editionEmprise ? "Touchez la carte pour tracer l'emprise." : 'Recherchez, touchez la carte ou deplacez le repere.'}</Text>
                <CartePosition adresse={releve.adresse} commune={releve.commune} editionEmprise={editionEmprise} latitude={releve.latitude} longitude={releve.longitude} message={definirMessage} onChangerEditionEmprise={definirEditionEmprise} onChoisirPosition={definirPositionCarte} onInteractionTactile={definirInteractionTactile} onModifierSommetsEmprise={modifierSommetsEmprise} precision={releve.precision} province={releve.province} region={releve.region} sommetsEmprise={sommetsEmprise} />
              </>
            )}
            {connexionDisponible === false ? (
              <View style={styles.coordonnees}>
                <ChampFormulaire clavier="numeric" libelle="Latitude" onChangeText={(valeur) => modifier('latitude', valeur)} placeholder="Ex. : 33.5969000" valeur={releve.latitude} />
                <ChampFormulaire clavier="numeric" libelle="Longitude" onChangeText={(valeur) => modifier('longitude', valeur)} placeholder="Ex. : -7.6186000" valeur={releve.longitude} />
              </View>
            ) : null}
          </>
        ) : null}

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Pressable disabled={envoiEnCours} onPress={() => void enregistrerReleve()} style={[styles.boutonEnregistrer, envoiEnCours && styles.boutonEnregistrerDesactive]}>
          {envoiEnCours ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.texteBoutonEnregistrer}>Enregistrer le releve</Text>}
        </Pressable>

        <View style={styles.infoHorsLigne}>
          <MapPinOff color="#777A80" size={26} strokeWidth={2.5} />
          <View style={styles.texteInfo}>
            <Text style={styles.titreInfo}>{connexionDisponible === false ? 'MODE HORS LIGNE' : 'SAUVEGARDE LOCALE'}</Text>
            <Text style={styles.descriptionInfo}>La position reste enregistrée sur le téléphone jusqu'à la synchronisation.</Text>
          </View>
        </View>
      </ScrollView>

      <NavigationBasse ongletActif="leve" onLeve={() => undefined} onReglages={onReglages} onSync={onSync} />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { backgroundColor: couleurs.fond, flex: 1 },
  contenu: { paddingBottom: 112, paddingHorizontal: 20, paddingTop: 8 },
  titre: { color: couleurs.texteFort, fontSize: 25, fontWeight: '900', marginTop: 16 },
  description: { color: couleurs.texteSecondaire, fontSize: 16, lineHeight: 23, marginBottom: 14, marginTop: 6 },
  options: { flexDirection: 'row', gap: 8, marginTop: 18 },
  option: { alignItems: 'center', backgroundColor: couleurs.surface, borderColor: '#E3E7EF', borderRadius: 13, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 4, justifyContent: 'center', minHeight: 46, paddingHorizontal: 5 },
  optionActive: { backgroundColor: couleurs.orange, borderColor: couleurs.orange },
  titreOption: { color: couleurs.texteFort, fontSize: 11, fontWeight: '900' },
  titreOptionActive: { color: '#FFFFFF' },
  titreCarte: { color: couleurs.texteFort, fontSize: 16, fontWeight: '900', marginTop: 16 },
  aideCarte: { color: couleurs.texteSecondaire, fontSize: 12, lineHeight: 17, marginTop: 3 },
  coordonnees: { gap: 10, marginTop: 12 },
  blocRtk: { alignItems: 'center', backgroundColor: couleurs.surface, borderColor: '#FDBA74', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 18, padding: 14 },
  detailsRtk: { flex: 1 },
  descriptionRtk: { color: couleurs.texteSecondaire, fontSize: 13, lineHeight: 19 },
  blocTelephone: { alignItems: 'center', backgroundColor: couleurs.surface, borderColor: '#E3E7EF', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 18, padding: 14 },
  detailsTelephone: { flex: 1 },
  titreBloc: { color: couleurs.texteFort, fontSize: 14, fontWeight: '900', marginBottom: 5 },
  valeurGps: { color: couleurs.texteSecondaire, fontSize: 12, fontWeight: '700', marginTop: 2 },
  boutonGps: { alignItems: 'center', backgroundColor: couleurs.orange, borderRadius: 10, justifyContent: 'center', minHeight: 38, minWidth: 78, paddingHorizontal: 10 },
  texteBoutonGps: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  blocEmprise: { backgroundColor: couleurs.surface, borderColor: '#E3E7EF', borderRadius: 16, borderWidth: 1, marginTop: 18, padding: 14 },
  enteteEmprise: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  iconeEmprise: { alignItems: 'center', backgroundColor: '#FFF4EA', borderRadius: 12, height: 46, justifyContent: 'center', width: 46 },
  detailsEmprise: { flex: 1 },
  descriptionEmprise: { color: couleurs.texteSecondaire, fontSize: 12, fontWeight: '700' },
  etatEmprise: { fontSize: 12, fontWeight: '900', marginTop: 3 },
  empriseValide: { color: '#15803D' },
  empriseIncomplete: { color: couleurs.orangeFonce },
  actionsEmprise: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  boutonSommetGps: { alignItems: 'center', backgroundColor: couleurs.orange, borderRadius: 10, flex: 1, flexDirection: 'row', gap: 7, justifyContent: 'center', minHeight: 42, paddingHorizontal: 9 },
  texteActionEmprise: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  boutonDessin: { alignItems: 'center', backgroundColor: '#FFF4EA', borderColor: '#FDBA74', borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 6, justifyContent: 'center', minHeight: 42, paddingHorizontal: 11 },
  texteBoutonDessin: { color: couleurs.orangeFonce, fontSize: 11, fontWeight: '900' },
  boutonEffacer: { alignItems: 'center', backgroundColor: '#FFF1F0', borderRadius: 10, justifyContent: 'center', minHeight: 42, width: 42 },
  boutonEffacerDesactive: { opacity: 0.35 },
  aideEmprise: { color: couleurs.texteSecondaire, fontSize: 11, lineHeight: 16, marginTop: 9 },
  message: { backgroundColor: '#FFF4EA', borderRadius: 14, color: couleurs.orangeFonce, fontSize: 13, fontWeight: '900', marginTop: 16, padding: 12 },
  boutonEnregistrer: { alignItems: 'center', backgroundColor: couleurs.orange, borderRadius: 14, justifyContent: 'center', marginTop: 16, minHeight: 50 },
  boutonEnregistrerDesactive: { opacity: 0.5 },
  texteBoutonEnregistrer: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  carteIndisponible: { alignItems: 'center', backgroundColor: '#FFF7ED', borderColor: '#FED7AA', borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 11, marginTop: 10, padding: 13 },
  infoHorsLigne: { alignItems: 'center', backgroundColor: '#EAF1FF', borderColor: '#C9D8F2', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 16, padding: 14 },
  texteInfo: { flex: 1 },
  titreInfo: { color: couleurs.texteFort, fontSize: 15, fontWeight: '900' },
  descriptionInfo: { color: couleurs.texteSecondaire, fontSize: 14, lineHeight: 20 },
});
