# Application mobile — Foncier RTK

Application Expo / React Native pour l'agent technicien foncier sur le terrain.

## Objectif

Relever l'emprise d'une parcelle et la transmettre à la plateforme :

- levé des sommets de la parcelle, quatre méthodes de capture :
  - **RTK** — récepteur externe, précision centimétrique *(non implémenté, voir `ETAT_AVANCEMENT.md`)*
  - GPS du téléphone
  - dessin sur carte
  - saisie manuelle des coordonnées
- calcul de superficie et contrôle géométrique de l'emprise
- enregistrement local en SQLite, utilisable sans réseau
- synchronisation différée vers l'API

## Installation

```bash
cp .env.example .env
npm install
```

## Démarrage

```bash
npm run demarrer
```

Autres commandes :

```bash
npm run android              # build natif Android
npm run construire-apk-test  # APK de test via EAS
npx tsc --noEmit             # vérification du typage
```

## Configuration

`EXPO_PUBLIC_URL_API` dans `.env` pointe vers l'API foncière.
Par défaut `http://localhost:8000/api/v1`.

## Structure

```
src/
├── ecrans/       EcranConnexion, EcranLeveParcelle, EcranSynchronisation, EcranReglages
├── composants/   CartePosition (WebView Leaflet), ChampFormulaire, NavigationBasse…
├── services/     apiFoncier, parcelles, empriseParcelle, moteurSynchronisation, baseLocale
├── hooks/        useSessionUtilisateur, useSynchronisationLocale
├── types/        parcelle, releveParcelle, synchronisation, session
└── theme/        couleurs
```

## Notes

- La carte est une **WebView Leaflet**, pas un SDK natif. Hors ligne, elle laisse
  place à la saisie manuelle des coordonnées.
- Le Bluetooth classique n'est pas accessible depuis Expo Go : la connexion RTK
  nécessitera un *development build* (`expo-dev-client` est déjà installé).
