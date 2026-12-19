import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { LEAFLET_CSS, LEAFLET_JS } from './carte/leafletEmbarque';
import type { PositionTerrain } from '../hooks/usePositionTerrain';
import { couleurs } from '../theme/couleurs';
import { couleurQualite, texteSurQualite } from '../theme/qualite';
import type { Borne } from '../types/foncier';

/**
 * `aucun` : pas de fond du tout. Aucune orthophoto n'existe pour les communes
 * levées, et un douar n'a pas de réseau : le levé doit marcher sans image,
 * la position et les bornes suffisent à se repérer.
 */
export type FondCarte = 'plan' | 'satellite' | 'aucun';

type Proprietes = {
  position: PositionTerrain | null;
  bornes: Borne[];
  fond: FondCarte;
  suivi: boolean;
  /** Touche une limite entre deux bornes : index de la borne de départ. */
  onToucherLimite: (ordreDepart: number) => void;
  /** Touche une borne : ouvre sa correction. */
  onToucherBorne: (ordre: number) => void;
  /** L'agent a déplacé la carte : le suivi automatique s'arrête. */
  onDeplacement: () => void;
  /** Les tuiles ne répondent pas : hors réseau, on passe sans fond. */
  onFondIndisponible: () => void;
};

/** Repère de départ si aucune position n'est encore connue (Casablanca). */
const VUE_INITIALE = { latitude: 33.5731, longitude: -7.5898, zoom: 6 };

function pageCarte() {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <style>${LEAFLET_CSS}</style>
  <style>
    html, body, #carte { height: 100%; margin: 0; overscroll-behavior: none; width: 100%; }
    body { background: ${couleurs.fond}; font-family: -apple-system, Roboto, sans-serif; }
    /* Sans fond de carte : papier neutre, pour que les bornes restent lisibles. */
    #carte.sans-fond {
      background-color: ${couleurs.fond};
      background-image: radial-gradient(${couleurs.bordure} 1px, transparent 1px);
      background-size: 22px 22px;
    }
    .leaflet-control-attribution { background: rgba(255,255,255,0.72); font-size: 9px; }
    .leaflet-control-scale-line {
      background: rgba(255,255,255,0.88); border: 1px solid ${couleurs.bordure}; border-top: none;
      color: ${couleurs.texteFort}; font-size: 10px; font-weight: 600; padding: 1px 6px;
    }
    .etiquette-borne {
      align-items: center; background: #0A0A0A; border: 2px solid #fff; border-radius: 999px;
      box-shadow: 0 2px 6px rgba(11,28,48,0.35); color: #fff; display: flex; font-size: 11px;
      font-weight: 800; height: 26px; justify-content: center; min-width: 26px; padding: 0 5px;
    }
    .etiquette-borne.partagee { border-color: ${couleurs.info}; border-width: 3px; }
    .etiquette-limite {
      background: rgba(255,255,255,0.95); border: 1px solid ${couleurs.bordure}; border-radius: 999px;
      box-shadow: 0 2px 6px rgba(11,28,48,0.18); color: ${couleurs.texteFort}; font-size: 10px;
      font-weight: 700; padding: 3px 8px; white-space: nowrap;
    }
    .etiquette-limite.vide { background: ${couleurs.primaire}; border-color: ${couleurs.primaire}; color: #fff; }
    .point-position { border-radius: 50%; box-shadow: 0 0 0 3px rgba(255,255,255,0.95), 0 2px 8px rgba(11,28,48,0.4); height: 16px; width: 16px; }
    .leaflet-div-icon { background: transparent; border: 0; }
  </style>
</head>
<body>
  <div id="carte"></div>
  <script>${LEAFLET_JS}</script>
  <script>
    var envoyer = function (donnees) { window.ReactNativeWebView.postMessage(JSON.stringify(donnees)); };

    var carte = L.map('carte', { attributionControl: true, zoomControl: false, zoomSnap: 0.5 })
      .setView([${VUE_INITIALE.latitude}, ${VUE_INITIALE.longitude}], ${VUE_INITIALE.zoom});

    // Sans image de fond, l'echelle est le seul repere de distance.
    L.control.scale({ imperial: false, maxWidth: 120, position: 'bottomleft' }).addTo(carte);

    var fonds = {
      plan: L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO', maxZoom: 20, subdomains: 'abcd'
      }),
      satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Imagerie &copy; Esri', maxZoom: 19
      })
    };

    // Hors reseau, les tuiles echouent en silence et la carte reste vide :
    // on le detecte et on previent l'application, qui passera sans fond.
    var tuilesChargees = 0, tuilesEnErreur = 0, signale = false;
    Object.keys(fonds).forEach(function (nom) {
      fonds[nom].on('tileload', function () { tuilesChargees += 1; });
      fonds[nom].on('tileerror', function () {
        tuilesEnErreur += 1;
        if (!signale && tuilesChargees === 0 && tuilesEnErreur >= 5) {
          signale = true;
          envoyer({ type: 'fond_indisponible' });
        }
      });
    });

    var conteneur = document.getElementById('carte');
    var fondActif = 'plan';
    fonds.plan.addTo(carte);

    function basculerFond(nom) {
      if (nom === fondActif) return;
      if (fonds[fondActif]) carte.removeLayer(fonds[fondActif]);
      fondActif = nom;
      if (fonds[nom]) {
        fonds[nom].addTo(carte);
        conteneur.classList.remove('sans-fond');
      } else {
        conteneur.classList.add('sans-fond');
      }
    }

    // --- Position courante -------------------------------------------------
    var marqueurPosition = null, cerclePrecision = null, positionConnue = null, suiviActif = true;

    function iconePosition(couleur) {
      return L.divIcon({ className: '', html: '<div class="point-position" style="background:' + couleur + '"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
    }

    function majPosition(lat, lon, precision, couleur) {
      positionConnue = [lat, lon];
      if (!marqueurPosition) {
        marqueurPosition = L.marker(positionConnue, { icon: iconePosition(couleur), interactive: false, zIndexOffset: 1000 }).addTo(carte);
        cerclePrecision = L.circle(positionConnue, { color: couleur, fillColor: couleur, fillOpacity: 0.12, interactive: false, radius: 0, weight: 1 }).addTo(carte);
      } else {
        marqueurPosition.setLatLng(positionConnue);
        marqueurPosition.setIcon(iconePosition(couleur));
        cerclePrecision.setLatLng(positionConnue);
        cerclePrecision.setStyle({ color: couleur, fillColor: couleur });
      }
      cerclePrecision.setRadius(precision > 0 ? precision : 0);
      if (suiviActif) carte.setView(positionConnue, Math.max(carte.getZoom(), 18), { animate: true });
    }

    function definirSuivi(actif) {
      suiviActif = Boolean(actif);
      if (suiviActif && positionConnue) carte.setView(positionConnue, Math.max(carte.getZoom(), 18));
    }

    // --- Bornes, limites et contour ---------------------------------------
    var coucheContour = L.layerGroup().addTo(carte);
    var bornesConnues = [];

    function majBornes(bornes) {
      bornesConnues = bornes || [];
      coucheContour.clearLayers();
      var positions = bornesConnues.map(function (b) { return [b.latitude, b.longitude]; });

      if (positions.length >= 3) {
        L.polygon(positions, { color: '${couleurs.primaire}', fillColor: '${couleurs.primaire}', fillOpacity: 0.14, weight: 0 }).addTo(coucheContour);
      }

      // Une limite par paire de bornes consécutives ; la dernière ferme le contour.
      var nombreLimites = positions.length < 2 ? 0 : (positions.length === 2 ? 1 : positions.length);
      for (var i = 0; i < nombreLimites; i++) {
        (function (index) {
          var depart = bornesConnues[index];
          var arrivee = bornesConnues[(index + 1) % bornesConnues.length];
          var trace = [[depart.latitude, depart.longitude], [arrivee.latitude, arrivee.longitude]];
          var renseignee = Boolean(depart.resume);
          var ouvrirLimite = function (e) {
            L.DomEvent.stopPropagation(e);
            envoyer({ type: 'limite', ordre: depart.ordre });
          };
          L.polyline(trace, {
            color: renseignee ? '${couleurs.succesFonce}' : '${couleurs.primaire}',
            dashArray: renseignee ? null : '7 5', weight: 4
          }).addTo(coucheContour).on('click', ouvrirLimite);
          var milieu = [(trace[0][0] + trace[1][0]) / 2, (trace[0][1] + trace[1][1]) / 2];
          L.marker(milieu, {
            icon: L.divIcon({
              className: '',
              html: '<div class="etiquette-limite' + (renseignee ? '' : ' vide') + '">'
                + (renseignee ? depart.resume : '+ voisin') + '</div>',
              iconSize: null
            })
          }).addTo(coucheContour).on('click', ouvrirLimite);
        })(i);
      }

      bornesConnues.forEach(function (b) {
        L.marker([b.latitude, b.longitude], {
          icon: L.divIcon({
            className: '',
            html: '<div class="etiquette-borne' + (b.partagee ? ' partagee' : '') + '" style="background:'
              + b.couleur + ';color:' + b.couleurTexte + '">' + b.nom + '</div>',
            iconSize: null, iconAnchor: [13, 13]
          }),
          zIndexOffset: 500
        }).addTo(coucheContour).on('click', function (e) {
          L.DomEvent.stopPropagation(e);
          envoyer({ type: 'borne', ordre: b.ordre });
        });
      });
    }

    function cadrerContour() {
      var positions = bornesConnues.map(function (b) { return [b.latitude, b.longitude]; });
      if (positionConnue) positions.push(positionConnue);
      if (positions.length > 1) carte.fitBounds(L.latLngBounds(positions), { maxZoom: 19, padding: [60, 60] });
      else if (positions.length === 1) carte.setView(positions[0], 18);
    }

    function zoomer(sens) { if (sens > 0) carte.zoomIn(); else carte.zoomOut(); }

    carte.on('dragstart', function () { envoyer({ type: 'deplacement' }); });

    envoyer({ type: 'pret' });
  </script>
</body>
</html>`;
}

function couleurDeBorne(b: Borne) {
  return couleurQualite(b.qualiteFix, b.methode === 'RTK');
}

function couleurDePosition(position: PositionTerrain | null) {
  if (!position) return couleurs.fixAucun;
  return couleurQualite(position.qualiteFix, position.source === 'RTK');
}

export type CommandesCarte = {
  /** Cadre la vue sur le contour levé et la position courante. */
  cadrer: () => void;
  zoomer: (sens: number) => void;
};

export const CarteTerrain = forwardRef<CommandesCarte, Proprietes>(function CarteTerrain(proprietes, reference) {
  const {
    position, bornes, fond, suivi, onToucherLimite, onToucherBorne, onDeplacement, onFondIndisponible,
  } = proprietes;
  const vue = useRef<WebView>(null);
  const [prete, definirPrete] = useState(false);
  const source = useRef({ html: pageCarte() });

  const executer = (code: string) => vue.current?.injectJavaScript(`${code} true;`);

  useImperativeHandle(reference, () => ({
    cadrer: () => executer('cadrerContour();'),
    zoomer: (sens: number) => executer(`zoomer(${sens});`),
  }), []);

  useEffect(() => {
    if (!prete || !position) return;
    executer(`majPosition(${position.latitude}, ${position.longitude}, ${position.precisionM ?? 0}, '${couleurDePosition(position)}');`);
  }, [prete, position]);

  useEffect(() => {
    if (!prete) return;
    const charge = bornes.map((b) => ({
      ordre: b.ordre,
      nom: b.nom,
      latitude: b.latitude,
      longitude: b.longitude,
      couleur: couleurDeBorne(b),
      couleurTexte: texteSurQualite(b.qualiteFix, b.methode === 'RTK'),
      partagee: Boolean(b.borneSourceId),
      resume: [b.voisinNom, b.limiteObstacles.length ? `${b.limiteObstacles.length} obstacle${b.limiteObstacles.length > 1 ? 's' : ''}` : '']
        .filter(Boolean).join(' · '),
    }));
    executer(`majBornes(${JSON.stringify(charge)});`);
  }, [prete, bornes]);

  useEffect(() => {
    if (prete) executer(`definirSuivi(${suivi});`);
  }, [prete, suivi]);

  useEffect(() => {
    if (prete) executer(`basculerFond('${fond}');`);
  }, [prete, fond]);

  return (
    <View style={styles.conteneur}>
      <WebView
        allowFileAccess={false}
        onMessage={(evenement) => {
          try {
            const donnees = JSON.parse(evenement.nativeEvent.data) as { type: string; ordre?: number };
            if (donnees.type === 'pret') definirPrete(true);
            if (donnees.type === 'limite' && donnees.ordre !== undefined) onToucherLimite(donnees.ordre);
            if (donnees.type === 'borne' && donnees.ordre !== undefined) onToucherBorne(donnees.ordre);
            if (donnees.type === 'deplacement') onDeplacement();
            if (donnees.type === 'fond_indisponible') onFondIndisponible();
          } catch {
            // Message non exploitable : ignoré.
          }
        }}
        originWhitelist={['*']}
        ref={vue}
        setBuiltInZoomControls={false}
        source={source.current}
        style={styles.vue}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  conteneur: { backgroundColor: couleurs.fond, flex: 1 },
  vue: { backgroundColor: 'transparent', flex: 1 },
});
