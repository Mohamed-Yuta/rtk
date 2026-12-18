# État d'avancement

*Dernière mise à jour : 18 décembre 2026*

## Résumé

Le socle technique est en place et compile. Les deux applications démarrent.
**Aucun backend n'existe** : toute requête réseau échoue. La connexion RTK
elle-même n'est pas implémentée — c'est le prochain chantier.

| Volet | État |
|---|---|
| Application mobile | Coquille fonctionnelle, levé hors ligne opérationnel |
| Plateforme web | Coquille fonctionnelle, 4 pages |
| Backend | **Inexistant** |
| Connexion RTK | **Non implémentée** |
| Propriétaires / droits | **Non commencé** |

---

## Fait

### Mobile — `mobile/`

- [x] Écran de connexion agent (`EcranConnexion`) — à retravailler, voir plus bas
- [x] Écran de levé de parcelle (`EcranLeveParcelle`) avec 4 méthodes de position
- [x] Capture GPS téléphone, sommet par sommet
- [x] Dessin de l'emprise sur carte Leaflet en WebView
- [x] Saisie manuelle de coordonnées (mode hors ligne)
- [x] Géométrie : fermeture du polygone, détection d'auto-intersection, calcul de surface
- [x] Validation du relevé avant enregistrement (`validationReleve`)
- [x] Base locale SQLite (`releves_locaux`, `operations_synchronisation`)
- [x] Moteur de synchronisation avec reprise sur échec et report hors connexion
- [x] Écran de synchronisation : à envoyer / erreurs / envoyées
- [x] Écran de réglages et déconnexion
- [x] Navigation basse à 3 onglets — Levé, Synchro, Réglages
- [x] `npx tsc --noEmit` passe sans erreur

### Web — `web/`

- [x] Page de connexion et changement de mot de passe
- [x] Contexte de session, garde de route par rôle, page d'accès refusé
- [x] Portail SIG : carte des parcelles, fonds standard/satellite, limites administratives
- [x] Liste des parcelles avec filtres géographiques
- [x] Consultation des sommets RTK d'une parcelle (tableau détaillé)
- [x] Routes proxy `/api/parcelles`, `/api/parcelles/[id]/leves-rtk`, `/api/localites`
- [x] `npx tsc --noEmit` passe sans erreur

### Nettoyage du socle BMR

- [x] Suppression de l'enquête sociale (7 étapes, ~38 fichiers mobile)
- [x] Suppression du bouton « nouvelle fiche » et de la navigation associée
- [x] Suppression du backend Django/GeoDjango et du schéma PostGIS
- [x] Suppression des pages web BMR (bâtiments, expertises, volet social, rapports, administration, remarques, affectations)
- [x] Renommage complet `batiment` → `parcelle`, `fiche` → `releve`
- [x] Retrait du nommage BMR : identifiants, libellés, cookies, assets, rôles
- [x] Nouveaux rôles métier foncier

---

## À faire

### 1. Connexion RTK — priorité

C'est le cœur du projet et il est vide. Dans
[`EcranLeveParcelle.tsx`](mobile/src/ecrans/EcranLeveParcelle.tsx), l'onglet RTK
n'affiche qu'un encart « Aucun récepteur appairé ».

À décider et construire :

- [ ] Choix du protocole : Bluetooth SPP vers récepteur, ou client **NTRIP** vers caster
- [ ] Appairage et sélection du récepteur
- [ ] Parsing des trames **NMEA** (`GGA` pour position et qualité de fix, `GST` pour précision)
- [ ] Affichage temps réel : qualité du fix, nombre de satellites, HDOP, précision
- [ ] Capture d'un sommet depuis la position RTK plutôt que depuis le GPS du téléphone
- [ ] Gestion de la perte de fix en cours de levé

> Note : Expo Go ne donne pas accès au Bluetooth classique. Il faudra un
> *development build* (`expo-dev-client` est déjà installé) et probablement un
> module natif.

### 2. Backend

Rien n'existe. Les deux applications appellent une API absente.

- [ ] Choix de la pile — Django/GeoDjango reste cohérent avec PostGIS
- [ ] Modèles : `Parcelle`, `SommetLeve`, `Proprietaire`, `DroitPropriete`, `Utilisateur`
- [ ] Authentification par jeton, compatible avec le format attendu (`Authorization: Jeton <...>`)
- [ ] Endpoints attendus par le code existant :
  - `POST /api/v1/connexion/`
  - `GET|POST /api/v1/parcelles/`
  - `GET|PATCH /api/v1/parcelles/{id}/`
  - `GET /api/v1/parcelles/{id}/sommets-leves/`
  - `GET /api/v1/parcelles/{id}/precision-rtk/`
  - `GET /api/v1/localites/{regions,provinces,communes}/`
- [ ] Schéma PostGIS et migrations

### 3. Propriétaires et droits

Le volet « sécurisation » n'est pas commencé.

- [ ] Modélisation propriétaire / droit de propriété / quote-part
- [ ] Rattachement d'un propriétaire à une parcelle
- [ ] Pièces justificatives
- [ ] Écrans mobile et web correspondants

### 4. Connexion — à retravailler

Décidé reporté lors de la refonte. L'écran et le flux actuels sont hérités du
socle BMR et fonctionnent, mais doivent être repris :

- [ ] Revoir l'écran de connexion mobile
- [ ] Revoir le flux d'authentification web
- [ ] Aligner les rôles sur le métier foncier définitif

---

## Points de vigilance

- **Les assets sont restés visuellement BMR.** Les fichiers ont été renommés
  (`logo-foncier.png`, `icone-foncier.png`…) mais les images elles-mêmes sont
  toujours celles de BMR. À remplacer.
- **`localitesMaroc.json`** est conservé dans le mobile comme référentiel
  géographique de secours hors ligne. Vérifier qu'il correspond au besoin.
- **Le dossier `mobile/android/`** contient un build natif hérité. Il faudra
  probablement le régénérer après le changement de `package` applicatif
  (`com.anonymous.foncierterrain`).
- **Aucun test** n'existe dans le dépôt. Les tests du socle BMR portaient sur le
  backend supprimé.
