# Plateforme web — Foncier RTK

Interface Next.js de visualisation des parcelles et des levés RTK.

## Prérequis

- Node.js 20 ou plus
- API foncière accessible sur `http://localhost:8000` *(backend à créer, voir `ETAT_AVANCEMENT.md`)*

## Configuration

```bash
cp .env.example .env.local
```

`URL_API_FONCIER` pointe vers le backend.

## Commandes

```bash
npm install
npm run dev          # développement
npm run build        # build de production
npm start            # serveur de production
npx tsc --noEmit     # vérification du typage
npx eslint src       # lint
```

## Pages

| Route | Contenu |
|---|---|
| `/connexion` | Authentification |
| `/changer-mot-de-passe` | Changement de mot de passe imposé |
| `/portail-sig` | Carte des parcelles, fonds standard/satellite, limites administratives |
| `/parcelles` | Liste des relevés, filtres géographiques |
| `/leves-rtk` | Consultation des sommets RTK d'une parcelle |
| `/profil` | Profil de l'utilisateur connecté |

## Structure

```
src/
├── app/
│   ├── (espace)/    pages protégées, sous la coquille applicative
│   └── api/         routes proxy vers le backend
├── composants/      carte-leaflet, consultation-leves-rtk, barre-laterale…
├── services/        parcelles, leves-rtk, authentification, client-http
├── types/           parcelle, leve-rtk, session, localite
└── donnees/         navigation et rôles
```

## Accès par rôle

La navigation et les gardes de route s'appuient sur `src/donnees/navigation.ts`.
Rôles : `ADMIN`, `AGENT_TECHNICIEN_FONCIER`, `GEOMETRE_EXPERT`, `CONSERVATION_FONCIERE`.
