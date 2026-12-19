# Foncier RTK — application de terrain

Application Android de **levé parcellaire et de bornage au GNSS/RTK**, pour la
sécurisation foncière au Maroc. L'agent lève les bornes d'une parcelle avec un
récepteur centimétrique, mène l'enquête parcellaire, et envoie le dossier au
serveur quand le réseau revient.

Elle fonctionne **entièrement hors ligne** : dans un douar sans couverture, la
carte s'affiche, le levé se fait et les dossiers s'empilent sur le téléphone.

## Les trois dépôts

| Dépôt | Rôle |
|---|---|
| **ce dépôt** (`mobile/`) | l'application de terrain, Expo / React Native |
| [`gnss-platform-api`](https://github.com/Mohamed-Yuta/gnss-platform-api) | l'API, Bun + Hono, déployée en Neon Function |
| [`gnss-platform-web`](https://github.com/Mohamed-Yuta/gnss-platform-web) | le géoportail du bureau, React + MapLibre |

Les trois partagent la même base **Neon Postgres + PostGIS**.

## Ce que fait l'application

**Récepteur GNSS** — pont Bluetooth **générique, toutes marques**. Il décode
trois familles de trames, ce qui couvre la quasi-totalité du marché :

| Famille | Trames | Récepteurs |
|---|---|---|
| NMEA standard | `GGA`, `GNS`, `RMC` | CHCNAV, Stonex, South, Emlid, u-blox, Leica, Tersus… |
| Ashtech | `$PASHR,POS` | Spectra, ProMark, Magellan |
| Trimble | `$PTNL,GGK` | Trimble et compatibles |

Toutes les valeurs reçues sont conservées, et la dernière trame brute de chaque
type est gardée telle quelle — y compris les trames non décodées.

**Levé** — carte plein écran, deux boutons : *Lever* et *Enquêter*. Une borne
n'est acceptée qu'en **RTK fixe avec une précision mesurée ≤ 5 cm** ; tout le
reste exige de forcer la capture, et la borne est alors marquée comme telle.
Moyennage possible sur 10 époques. Entre deux bornes, on saisit le voisin et
les obstacles (oued, séguia, mur, piste, ligne électrique…).

**Sans fond de carte** — faute d'orthophotos, la carte bascule sur un
quadrillage métrique quand le réseau manque. Leaflet est embarqué dans
l'application, donc la carte s'affiche même sans internet.

**Envoi** — un dossier part d'un bloc : parcelle, bornes, propriétaires,
riverains et données brutes du récepteur. L'envoi est **rejouable sans
doublon** (l'identifiant vient du téléphone) et reprend après une coupure.
Chaque dossier porte son état : à envoyer, envoyé, refusé avec le motif.

## Démarrer

```bash
cd mobile
npm install
cp .env.example .env     # puis renseigner EXPO_PUBLIC_URL_API
npx expo start
```

Le pont Bluetooth **ne fonctionne pas dans Expo Go** : il faut un APK.

```bash
cd mobile/android
./gradlew assembleRelease
```

> Sous Windows, si le chemin du projet dépasse 260 caractères, la compilation
> native échoue. Passez `-PcheminNatifCourt=C:/n` pour déporter les objets C++.

## Tests

```bash
cd mobile && npx tsc --noEmit        # typage
```

Le parseur NMEA est en Kotlin pur, sans dépendance Android :
`mobile/android/app/src/test/.../AnalyseurNmeaGnssTest.kt` tourne sur la JVM.

## À savoir

- La **surface** est calculée en projection équirectangulaire : suffisante pour
  l'affichage, **pas pour une valeur juridique**. Le passage en Lambert Maroc
  reste à faire.
- Sans serveur joignable, la session s'ouvre en **mode terrain** et le mot de
  passe n'est pas vérifié — il n'y a pas de serveur pour le faire. Les vrais
  identifiants sont exigés à l'envoi.
