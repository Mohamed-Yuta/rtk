import { Check, Crosshair, LocateFixed, MapPin, Maximize2, Minimize2, Minus, Pentagon, Plus, RotateCcw, Search, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { rechercherLieux } from '../services/localisation';
import { couleurs } from '../theme/couleurs';
import type { SommetEmprise } from '../types/parcelle';

type Proprietes = {
  adresse?: string;
  commune?: string;
  editionEmprise: boolean;
  latitude: string;
  longitude: string;
  message: (texte: string) => void;
  onChoisirPosition: (latitude: string, longitude: string) => void;
  onChangerEditionEmprise: (active: boolean) => void;
  onInteractionTactile: (active: boolean) => void;
  onModifierSommetsEmprise: (sommets: SommetEmprise[]) => void;
  precision: string;
  province?: string;
  region?: string;
  sommetsEmprise: SommetEmprise[];
};

const LATITUDE_INITIALE = 33.5731;
const LONGITUDE_INITIALE = -7.5898;

function nombreValide(valeur: string) {
  if (!valeur.trim()) return null;
  const nombre = Number(valeur);
  return Number.isFinite(nombre) ? nombre : null;
}

function creerPageCarte(latitude: number, longitude: number, positionPresente: boolean, sommetsEmprise: SommetEmprise[], editionEmprise: boolean) {
  const positionInitiale = positionPresente
    ? `placerMarqueur(${latitude}, ${longitude}, false);`
    : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #carte { height: 100%; margin: 0; overscroll-behavior: none; width: 100%; }
    body { background: #dce9ff; }
    .leaflet-control-attribution { font-size: 9px; }
    .numero-sommet { background: transparent; border: 0; box-shadow: none; color: #fff; font-size: 9px; font-weight: 900; }
  </style>
</head>
<body>
  <div id="carte"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const carte = L.map('carte', {
      boxZoom: false,
      doubleClickZoom: true,
      dragging: true,
      scrollWheelZoom: true,
      touchZoom: 'center',
      zoomControl: false,
      zoomSnap: 0.5
    }).setView([${latitude}, ${longitude}], ${positionPresente ? 17 : 11});
    let marqueur = null;
    let coucheEmprise = null;
    let editionEmpriseActive = ${editionEmprise ? 'true' : 'false'};
    let sommetsEmprise = ${JSON.stringify(sommetsEmprise)};

    const fondPrincipal = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 20,
      subdomains: 'abcd'
    }).addTo(carte);

    let fondDeSecoursActive = false;
    fondPrincipal.on('tileerror', function () {
      if (fondDeSecoursActive) return;
      fondDeSecoursActive = true;
      carte.removeLayer(fondPrincipal);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19
      }).addTo(carte);
    });

    function envoyerPosition(position) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'position',
        latitude: position.lat,
        longitude: position.lng
      }));
    }

    function placerMarqueur(latitude, longitude, notifier) {
      const position = L.latLng(latitude, longitude);
      if (marqueur) {
        marqueur.setLatLng(position);
      } else {
        marqueur = L.marker(position, { draggable: true }).addTo(carte);
        marqueur.on('dragend', function () {
          envoyerPosition(marqueur.getLatLng());
        });
      }
      carte.setView(position, Math.max(carte.getZoom(), 17));
      if (notifier) envoyerPosition(position);
    }

    function afficherEmprise(nouveauxSommets) {
      sommetsEmprise = Array.isArray(nouveauxSommets) ? nouveauxSommets : [];
      if (coucheEmprise) carte.removeLayer(coucheEmprise);
      coucheEmprise = L.layerGroup().addTo(carte);
      const positions = sommetsEmprise.map(function (sommet) {
        return [sommet[1], sommet[0]];
      });

      if (positions.length >= 3) {
        L.polygon(positions, {
          color: '#F97316',
          fillColor: '#FDBA74',
          fillOpacity: 0.35,
          weight: 3
        }).addTo(coucheEmprise);
      } else if (positions.length >= 2) {
        L.polyline(positions, { color: '#F97316', dashArray: '6 5', weight: 3 }).addTo(coucheEmprise);
      }

      positions.forEach(function (position, index) {
        L.circleMarker(position, {
          color: '#FFFFFF',
          fillColor: '#F97316',
          fillOpacity: 1,
          radius: 6,
          weight: 2
        }).bindTooltip(String(index + 1), { permanent: true, direction: 'center', className: 'numero-sommet' }).addTo(coucheEmprise);
      });
    }

    function definirModeEditionEmprise(active) {
      editionEmpriseActive = Boolean(active);
      carte.getContainer().style.cursor = editionEmpriseActive ? 'crosshair' : '';
    }

    function modifierZoomCarte(ecart) {
      if (ecart > 0) carte.zoomIn();
      else carte.zoomOut();
    }

    function centrerSurDonnees() {
      const positions = sommetsEmprise.map(function (sommet) {
        return [sommet[1], sommet[0]];
      });
      if (marqueur) positions.push([marqueur.getLatLng().lat, marqueur.getLatLng().lng]);
      if (positions.length > 1) {
        carte.fitBounds(L.latLngBounds(positions), { maxZoom: 18, padding: [45, 45] });
      } else if (positions.length === 1) {
        carte.setView(positions[0], 18);
      }
    }

    function envoyerSommetEmprise(position) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'sommet-emprise',
        latitude: position.lat,
        longitude: position.lng
      }));
    }

    carte.on('click', function (evenement) {
      if (editionEmpriseActive) {
        envoyerSommetEmprise(evenement.latlng);
      } else {
        placerMarqueur(evenement.latlng.lat, evenement.latlng.lng, true);
      }
    });

    ${positionInitiale}
    afficherEmprise(sommetsEmprise);
    definirModeEditionEmprise(editionEmpriseActive);
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pret' }));
  </script>
</body>
</html>`;
}

export function CartePosition({ adresse, commune, editionEmprise, latitude, longitude, message, onChangerEditionEmprise, onChoisirPosition, onInteractionTactile, onModifierSommetsEmprise, precision, province, region, sommetsEmprise }: Proprietes) {
  const carte = useRef<WebView>(null);
  const sommetsEmpriseCourants = useRef(sommetsEmprise);
  const champRecherche = useRef<TextInput>(null);
  const identifiantRecherche = useRef(0);
  const ignorerProchaineRecherche = useRef(false);
  const [cartePrete, definirCartePrete] = useState(false);
  const [carteEtendue, definirCarteEtendue] = useState(false);
  const [erreurCarte, definirErreurCarte] = useState(false);
  const [recherche, definirRecherche] = useState(() => {
    const positionDejaPresente = nombreValide(latitude) !== null && nombreValide(longitude) !== null;
    return positionDejaPresente ? '' : adresse?.trim() ?? '';
  });
  const [rechercheEnCours, definirRechercheEnCours] = useState(false);
  const [rechercheEffectuee, definirRechercheEffectuee] = useState('');
  const [erreurRecherche, definirErreurRecherche] = useState('');
  const [resultats, definirResultats] = useState<Array<{ adresse: string; latitude: string; longitude: string }>>([]);
  const latitudeNombre = nombreValide(latitude);
  const longitudeNombre = nombreValide(longitude);
  const positionPresente = latitudeNombre !== null && longitudeNombre !== null;
  const latitudeCarte = latitudeNombre ?? LATITUDE_INITIALE;
  const longitudeCarte = longitudeNombre ?? LONGITUDE_INITIALE;
  const sourceCarte = useRef({ html: creerPageCarte(latitudeCarte, longitudeCarte, positionPresente, sommetsEmprise, editionEmprise) });
  const valeurLatitude = latitude.trim() ? latitude : '--';
  const valeurLongitude = longitude.trim() ? longitude : '--';
  const valeurPrecision = precision.trim() ? `${precision} m` : '--';

  useEffect(() => {
    if (!cartePrete || !positionPresente) return;
    carte.current?.injectJavaScript(`placerMarqueur(${latitudeNombre}, ${longitudeNombre}, false); true;`);
  }, [cartePrete, latitudeNombre, longitudeNombre, positionPresente]);

  useEffect(() => {
    sommetsEmpriseCourants.current = sommetsEmprise;
    if (!cartePrete) return;
    carte.current?.injectJavaScript(`afficherEmprise(${JSON.stringify(sommetsEmprise)}); true;`);
  }, [cartePrete, sommetsEmprise]);

  useEffect(() => {
    if (!cartePrete) return;
    carte.current?.injectJavaScript(`definirModeEditionEmprise(${editionEmprise ? 'true' : 'false'}); true;`);
  }, [cartePrete, editionEmprise]);

  useEffect(() => {
    if (!cartePrete) return;
    carte.current?.injectJavaScript('setTimeout(function () { carte.invalidateSize(); }, 120); true;');
  }, [carteEtendue, cartePrete]);

  const lancerRecherche = async (texteRecherche = recherche) => {
    const requete = texteRecherche.trim();
    if (requete.length < 3) {
      definirResultats([]);
      definirRechercheEffectuee('');
      definirErreurRecherche('Saisissez au moins trois caractères.');
      return;
    }
    const identifiant = ++identifiantRecherche.current;
    try {
      definirRechercheEnCours(true);
      definirErreurRecherche('');
      const lieux = await rechercherLieux(requete, { commune, province, region });
      if (identifiant !== identifiantRecherche.current) return;
      definirResultats(lieux);
      definirRechercheEffectuee(requete);
    } catch (erreur) {
      if (identifiant !== identifiantRecherche.current) return;
      definirResultats([]);
      definirRechercheEffectuee(requete);
      definirErreurRecherche(erreur instanceof Error ? erreur.message : 'Recherche de lieu impossible.');
    } finally {
      if (identifiant === identifiantRecherche.current) definirRechercheEnCours(false);
    }
  };

  useEffect(() => {
    if (ignorerProchaineRecherche.current) {
      ignorerProchaineRecherche.current = false;
      return;
    }
    const requete = recherche.trim();
    if (requete.length < 3) {
      identifiantRecherche.current += 1;
      definirResultats([]);
      definirRechercheEffectuee('');
      definirErreurRecherche('');
      definirRechercheEnCours(false);
      return;
    }
    const temporisateur = setTimeout(() => void lancerRecherche(requete), 450);
    return () => clearTimeout(temporisateur);
  }, [recherche]);

  const traiterMessageCarte = (texte: string) => {
    try {
      const donnees = JSON.parse(texte) as { latitude?: number; longitude?: number; type?: string };
      if (donnees.type === 'pret') {
        definirCartePrete(true);
        definirErreurCarte(false);
      }
      if (donnees.type === 'position' && donnees.latitude !== undefined && donnees.longitude !== undefined) {
        onChoisirPosition(donnees.latitude.toFixed(7), donnees.longitude.toFixed(7));
      }
      if (donnees.type === 'sommet-emprise' && donnees.latitude !== undefined && donnees.longitude !== undefined) {
        const nouveauxSommets = [
          ...sommetsEmpriseCourants.current,
          [Number(donnees.longitude.toFixed(7)), Number(donnees.latitude.toFixed(7))] as SommetEmprise,
        ];
        sommetsEmpriseCourants.current = nouveauxSommets;
        onModifierSommetsEmprise(nouveauxSommets);
      }
    } catch {
      message('La carte a retourne une position invalide.');
    }
  };

  const choisirResultat = (resultat: { adresse: string; latitude: string; longitude: string }) => {
    const latitudeResultat = Number(resultat.latitude);
    const longitudeResultat = Number(resultat.longitude);
    onChoisirPosition(latitudeResultat.toFixed(7), longitudeResultat.toFixed(7));
    carte.current?.injectJavaScript(`placerMarqueur(${latitudeResultat}, ${longitudeResultat}, false); true;`);
    definirResultats([]);
    ignorerProchaineRecherche.current = true;
    definirRecherche(resultat.adresse);
    definirRechercheEffectuee('');
    champRecherche.current?.blur();
    Keyboard.dismiss();
  };

  return (
    <View style={styles.carte}>
      <View onTouchCancel={() => onInteractionTactile(false)} onTouchEnd={() => onInteractionTactile(false)} onTouchStart={() => onInteractionTactile(true)} style={[styles.visuel, carteEtendue && styles.visuelEtendu]}>
        <WebView
          bounces={false}
          javaScriptEnabled
          nestedScrollEnabled
          overScrollMode="never"
          onError={() => definirErreurCarte(true)}
          onHttpError={() => definirErreurCarte(true)}
          onMessage={(evenement) => traiterMessageCarte(evenement.nativeEvent.data)}
          originWhitelist={['*']}
          ref={carte}
          source={sourceCarte.current}
          style={styles.carteWeb}
        />

        <View pointerEvents="none" style={styles.badgeGps}>
          <Crosshair color="#FFFFFF" size={16} strokeWidth={3} />
          <Text style={styles.texteBadgeGps}>EPSG:4326</Text>
        </View>

        <View style={styles.controlesCarte}>
          <Pressable disabled={!cartePrete} onPress={() => carte.current?.injectJavaScript('modifierZoomCarte(1); true;')} style={styles.controleCarte}>
            <Plus color={couleurs.texteFort} size={20} />
          </Pressable>
          <Pressable disabled={!cartePrete} onPress={() => carte.current?.injectJavaScript('modifierZoomCarte(-1); true;')} style={styles.controleCarte}>
            <Minus color={couleurs.texteFort} size={20} />
          </Pressable>
          <Pressable disabled={!cartePrete} onPress={() => carte.current?.injectJavaScript('centrerSurDonnees(); true;')} style={styles.controleCarte}>
            <LocateFixed color={couleurs.bleu} size={19} />
          </Pressable>
          <Pressable onPress={() => definirCarteEtendue((etendue) => !etendue)} style={styles.controleCarte}>
            {carteEtendue ? <Minimize2 color={couleurs.orangeFonce} size={19} /> : <Maximize2 color={couleurs.orangeFonce} size={19} />}
          </Pressable>
        </View>

        <View style={styles.rechercheCarte}>
          <TextInput
            onChangeText={definirRecherche}
            onSubmitEditing={() => void lancerRecherche()}
            placeholder="Rechercher une adresse ou un lieu"
            placeholderTextColor="#6B7280"
            ref={champRecherche}
            style={styles.champRecherche}
            value={recherche}
          />
          <Pressable disabled={rechercheEnCours} onPress={() => void lancerRecherche()} style={styles.boutonRecherche}>
            {rechercheEnCours ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Search color="#FFFFFF" size={18} />}
          </Pressable>
        </View>

        {resultats.length ? (
          <View style={styles.resultats}>
            {resultats.map((resultat) => (
              <Pressable key={`${resultat.latitude}-${resultat.longitude}`} onPress={() => choisirResultat(resultat)} style={styles.resultat}>
                <MapPin color={couleurs.orangeFonce} size={16} />
                <Text numberOfLines={2} style={styles.texteResultat}>{resultat.adresse}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {!resultats.length && (erreurRecherche || (rechercheEffectuee && rechercheEffectuee === recherche.trim() && !rechercheEnCours)) ? (
          <View style={styles.etatRecherche}>
            <Text numberOfLines={2} style={styles.texteEtatRecherche}>{erreurRecherche || 'Aucun lieu trouvé. Essayez une adresse plus précise.'}</Text>
          </View>
        ) : null}

        {!cartePrete && !erreurCarte ? (
          <View pointerEvents="none" style={styles.chargementCarte}>
            <ActivityIndicator color={couleurs.orange} />
            <Text style={styles.texteChargement}>Chargement de la carte...</Text>
          </View>
        ) : null}
        {erreurCarte ? (
          <View pointerEvents="none" style={styles.chargementCarte}>
            <MapPin color={couleurs.orangeFonce} size={24} />
            <Text style={styles.texteChargement}>Carte indisponible. Verifiez la connexion Internet.</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.outilsEmprise}>
        <Pressable onPress={() => onChangerEditionEmprise(!editionEmprise)} style={[styles.boutonEmprise, editionEmprise && styles.boutonEmpriseActif]}>
          {editionEmprise ? <Check color="#FFFFFF" size={17} /> : <Pentagon color={couleurs.orangeFonce} size={17} />}
          <Text style={[styles.texteBoutonEmprise, editionEmprise && styles.texteBoutonEmpriseActif]}>{editionEmprise ? 'Terminer le dessin' : "Dessiner l'emprise"}</Text>
        </Pressable>
        <Pressable disabled={!sommetsEmprise.length} onPress={() => onModifierSommetsEmprise(sommetsEmprise.slice(0, -1))} style={[styles.boutonOutil, !sommetsEmprise.length && styles.boutonDesactive]}>
          <RotateCcw color={couleurs.texteFort} size={17} />
        </Pressable>
        <Pressable disabled={!sommetsEmprise.length} onPress={() => onModifierSommetsEmprise([])} style={[styles.boutonOutil, !sommetsEmprise.length && styles.boutonDesactive]}>
          <Trash2 color={couleurs.rouge} size={17} />
        </Pressable>
      </View>

      <View style={styles.coordonnees}>
        <BlocMesure libelle="LAT" valeur={valeurLatitude} />
        <BlocMesure libelle="LON" valeur={valeurLongitude} />
        <BlocMesure accent libelle="PREC." valeur={valeurPrecision} />
      </View>
    </View>
  );
}

function BlocMesure({ accent, libelle, valeur }: { accent?: boolean; libelle: string; valeur: string }) {
  return (
    <View>
      <Text style={styles.libelleMesure}>{libelle}</Text>
      <Text style={[styles.valeurMesure, accent && styles.valeurAccent]}>{valeur}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { backgroundColor: couleurs.surface, borderColor: '#E3E7EF', borderRadius: 16, borderWidth: 1, marginTop: 10, overflow: 'hidden' },
  visuel: { backgroundColor: '#DCE9FF', height: 380, overflow: 'hidden' },
  visuelEtendu: { height: 580 },
  carteWeb: { backgroundColor: '#DCE9FF', flex: 1 },
  badgeGps: { alignItems: 'center', backgroundColor: couleurs.texteFort, borderRadius: 999, flexDirection: 'row', gap: 6, left: 10, paddingHorizontal: 9, paddingVertical: 6, position: 'absolute', top: 10 },
  texteBadgeGps: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  controlesCarte: { gap: 7, position: 'absolute', right: 10, top: 102, zIndex: 4 },
  controleCarte: { alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#D8DFEA', borderRadius: 10, borderWidth: 1, elevation: 3, height: 42, justifyContent: 'center', width: 42 },
  rechercheCarte: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 11, elevation: 3, flexDirection: 'row', left: 10, overflow: 'hidden', position: 'absolute', right: 10, top: 46 },
  champRecherche: { color: couleurs.texteFort, flex: 1, fontSize: 13, minHeight: 42, paddingHorizontal: 12 },
  boutonRecherche: { alignItems: 'center', backgroundColor: couleurs.orange, height: 42, justifyContent: 'center', width: 46 },
  resultats: { backgroundColor: '#FFFFFF', borderRadius: 11, elevation: 5, left: 10, maxHeight: 220, position: 'absolute', right: 10, top: 94, zIndex: 6 },
  resultat: { alignItems: 'center', borderBottomColor: '#E8EDF5', borderBottomWidth: 1, flexDirection: 'row', gap: 8, padding: 10 },
  texteResultat: { color: couleurs.texteFort, flex: 1, fontSize: 12, fontWeight: '700' },
  etatRecherche: { backgroundColor: '#FFFFFF', borderRadius: 10, elevation: 5, left: 10, padding: 10, position: 'absolute', right: 10, top: 94, zIndex: 6 },
  texteEtatRecherche: { color: couleurs.texteSecondaire, fontSize: 12, fontWeight: '700' },
  chargementCarte: { alignItems: 'center', backgroundColor: '#F4F7FC', bottom: 0, justifyContent: 'center', left: 0, padding: 24, position: 'absolute', right: 0, top: 0 },
  texteChargement: { color: couleurs.texteSecondaire, fontSize: 12, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  outilsEmprise: { alignItems: 'center', borderTopColor: '#E3E7EF', borderTopWidth: 1, flexDirection: 'row', gap: 8, padding: 10 },
  boutonEmprise: { alignItems: 'center', backgroundColor: '#FFF4EA', borderColor: '#FDBA74', borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 7, justifyContent: 'center', minHeight: 40, paddingHorizontal: 10 },
  boutonEmpriseActif: { backgroundColor: couleurs.orange, borderColor: couleurs.orange },
  texteBoutonEmprise: { color: couleurs.orangeFonce, fontSize: 12, fontWeight: '900' },
  texteBoutonEmpriseActif: { color: '#FFFFFF' },
  boutonOutil: { alignItems: 'center', backgroundColor: '#F3F5F9', borderRadius: 10, height: 40, justifyContent: 'center', width: 42 },
  boutonDesactive: { opacity: 0.35 },
  coordonnees: { backgroundColor: '#EAF1FF', flexDirection: 'row', justifyContent: 'space-between', padding: 11 },
  libelleMesure: { color: '#777A80', fontSize: 10, fontWeight: '900' },
  valeurMesure: { color: couleurs.texteFort, fontSize: 13, fontWeight: '900', marginTop: 3 },
  valeurAccent: { color: couleurs.orangeFonce },
});
