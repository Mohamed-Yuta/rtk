# Plateforme Foncier RTK

Socle technique pour un projet de **sécurisation foncière** : relevé de parcelles au
récepteur **RTK** depuis le terrain, et plateforme web de visualisation.

Le dépôt contient deux applications :

| Dossier | Rôle | Pile |
|---|---|---|
| [`mobile/`](mobile/) | Application terrain : connexion agent, levé de parcelle (RTK / GPS / carte / saisie), synchronisation hors ligne | Expo · React Native · TypeScript · SQLite |
| [`web/`](web/) | Plateforme de visualisation : connexion, portail SIG, liste des parcelles, consultation des levés RTK | Next.js · React · TypeScript · Leaflet |

Le backend n'existe pas encore : voir [ETAT_AVANCEMENT.md](ETAT_AVANCEMENT.md).

---

## Origine du code

Ce projet repart du socle technique de la plateforme BMR (gestion des bâtiments
menaçant ruine). Tout le métier BMR a été retiré — enquête sociale, fiches
bâtiment, expertises, attestations, backend Django. Ne subsistent que la
connexion, la capture de position, la synchronisation hors ligne et la carte.

Voir [CONTEXTE.md](CONTEXTE.md) pour le périmètre fonctionnel visé.

---

## Démarrage

### Prérequis

- Node.js 20+
- Docker (pour PostGIS)
- Un téléphone Android avec Expo Go, ou un émulateur

### Base de données

```bash
cp .env.example .env
docker compose up -d db
```

### Application mobile

```bash
cd mobile
cp .env.example .env
npm install
npm run demarrer
```

### Plateforme web

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

L'interface est servie sur `http://localhost:3000`.

> Les deux applications appellent une API qui n'est pas encore écrite. Elles
> démarrent et s'affichent, mais toute requête réseau échoue tant que le backend
> n'existe pas. Le levé mobile, lui, fonctionne hors ligne : il s'enregistre en
> SQLite et attend la synchronisation.

---

## Vérifications

```bash
cd mobile && npx tsc --noEmit    # typage de l'app mobile
cd web   && npx tsc --noEmit     # typage de la plateforme web
cd web   && npm run lint         # ESLint Next.js
```

---

## Structure

```
mobile/src/
├── ecrans/          EcranConnexion, EcranLeveParcelle, EcranSynchronisation, EcranReglages
├── composants/      CartePosition (WebView Leaflet), ChampFormulaire, NavigationBasse…
├── services/        apiFoncier, parcelles, empriseParcelle (géométrie), moteurSynchronisation
├── types/           parcelle, releveParcelle, synchronisation, session
└── theme/           couleurs

web/src/
├── app/
│   ├── connexion/              authentification
│   ├── (espace)/portail-sig/   carte des parcelles
│   ├── (espace)/parcelles/     liste des relevés
│   ├── (espace)/leves-rtk/     consultation des sommets RTK
│   └── api/                    routes proxy vers le backend
├── composants/      carte-leaflet, consultation-leves-rtk, barre-laterale…
├── services/        parcelles, leves-rtk, authentification, client-http
└── types/           parcelle, leve-rtk, session, localite
```

---

## Licence

Voir [LICENSE](LICENSE).
