# Contexte du projet

## Objet

Construire une chaîne complète de **sécurisation foncière** : relever des
parcelles sur le terrain avec une précision centimétrique (récepteur RTK),
rattacher chaque parcelle à ses propriétaires et à ses droits, puis consulter
l'ensemble sur une plateforme de visualisation cartographique.

## Les deux volets

### 1. Application mobile terrain

Utilisée par l'agent technicien foncier, en zone souvent sans couverture réseau.

- Connexion de l'agent
- Levé de la parcelle : capture des sommets de l'emprise
  - **RTK** — récepteur externe, précision centimétrique *(à implémenter)*
  - GPS du téléphone — précision métrique
  - Dessin sur carte
  - Saisie manuelle des coordonnées
- Calcul de superficie et validation géométrique (polygone fermé, non auto-sécant)
- Enregistrement local en SQLite, puis synchronisation différée vers l'API

### 2. Plateforme web de visualisation

Utilisée par le géomètre expert et la conservation foncière.

- Portail SIG : parcelles sur fond OpenStreetMap ou satellite, limites administratives
- Liste des parcelles relevées, avec filtres géographiques
- Consultation des sommets RTK : ordre, coordonnées, satellites, précision, altitude

## Modèle de données visé

| Entité | État |
|---|---|
| **Parcelle** — référence foncière, titre, emprise, superficie, statut d'immatriculation | Type défini côté mobile et web |
| **Sommet levé** — ordre, point, source, précision, satellites, altitude | Type défini côté web |
| **Propriétaire** | À concevoir |
| **Droit de propriété** — nature juridique, quote-part, justificatif | À concevoir |
| **Utilisateur** — rôles ci-dessous | Type défini |

## Rôles

| Rôle | Portée |
|---|---|
| `ADMIN` | Administration de la plateforme |
| `AGENT_TECHNICIEN_FONCIER` | Levé terrain via l'application mobile |
| `GEOMETRE_EXPERT` | Contrôle et validation des levés |
| `CONSERVATION_FONCIERE` | Consultation et immatriculation |

## Décisions de conception

- **Code en français.** Noms de variables, fonctions, types, fichiers et routes en
  français — convention héritée du socle et conservée pour la cohérence.
- **Hors ligne d'abord.** Le terrain prime : tout levé s'écrit en local avant
  d'être poussé. Le moteur de synchronisation gère les reprises et les échecs.
- **Géométrie côté client.** Fermeture du polygone, détection d'auto-intersection
  et calcul de surface se font dans l'application, sans dépendance serveur.
- **La carte mobile est une WebView Leaflet**, pas un SDK natif : même rendu que
  le web, et fonctionnement dégradé hors ligne assumé (saisie de coordonnées).

## Ce qui a été volontairement écarté

Le socle provenait de la plateforme BMR. Ont été retirés :

- l'enquête sociale complète (ménage, personnes, vulnérabilité) et ses 7 étapes
- les fiches bâtiment, expertises, interventions, remarques, affectations
- les attestations d'auxiliaire d'autorité et les signatures
- la gestion des photos et des médias
- l'intégralité du backend Django/GeoDjango et du schéma PostGIS
- les rapports, exports et le GeoServer

Ces suppressions sont assumées : le métier BMR ne recoupe pas la sécurisation
foncière. Seule la mécanique réutilisable a été gardée.
