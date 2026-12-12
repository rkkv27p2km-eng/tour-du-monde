# Douze ciels

Carnet de voyage installable sur téléphone, utilisable hors ligne.
Chaque étape a son ciel en aplats de couleur et le drapeau de son pays.

- **Voyage** : l'étape du moment, tous les ciels du voyage, les rendez-vous du ciel, la liste des étapes.
- **Fiche d'étape** : durée modifiable (les dates et le budget de tout le voyage suivent), nouvelles lunes calculées, carnets « À faire » et « Photo », budget.
- **Carte** : le trajet sur un planisphère et la liste des trajets.
- **Budget** : total face au plafond, par poste et par étape.
- **Photo** : le calendrier du ciel, étape par étape.
- **Sacoche** : la liste des papiers, leurs échéances tirées du calendrier, et des scans chiffrés par un code.

## Vie privée

Ce dépôt ne contient **que le code**. Il ne contient ni voyage, ni note, ni document.

- L'appli n'a pas de serveur. Le voyage, les notes et les scans sont rangés dans la mémoire du téléphone (IndexedDB).
- Le voyage arrive par un fichier `.json` importé depuis le téléphone. Ce fichier ne doit jamais être déposé ici (le `.gitignore` l'écarte).
- Les scans de la sacoche sont chiffrés sur le téléphone (AES-GCM 256 bits, clé tirée du code par PBKDF2-SHA-256, 600 000 tours). Le code n'est écrit nulle part : s'il est oublié, les scans sont perdus.
- La page interdit toute ressource et tout envoi hors de son propre site (`Content-Security-Policy` dans `index.html`). Aucune police, aucun script, aucune mesure d'audience ne vient d'ailleurs.
- Ce que le chiffrement ne couvre pas : la liste des papiers, leurs dates et les notes sont en clair sur le téléphone. La protection de ces données est celle du téléphone lui-même.

## Mise en ligne

L'appli est un site statique, publié par GitHub Pages depuis la branche `gh-pages`.
GitHub a activé Pages de lui-même au premier envoi de cette branche : aucun réglage n'est à faire.
L'adresse du site figure dans la rubrique « Deployments » du dépôt.

Pour publier une nouvelle version, envoyer le même contenu sur les deux branches :

```
git push origin main main:gh-pages
```

Pages n'est gratuit que pour les dépôts publics : si le dépôt repasse en privé, le site s'arrête.

## Installer sur le téléphone

1. Ouvrir l'adresse du site dans Safari (iPhone) ou Chrome (Android).
2. iPhone : bouton Partager, puis « Sur l'écran d'accueil ». Android : menu, puis « Installer l'application ».
3. Ouvrir l'appli **depuis son icône**, puis importer le fichier du voyage. Sur iPhone, l'appli installée a sa propre mémoire : un voyage importé dans Safari n'y apparaît pas.

Ensuite l'appli s'ouvre sans réseau.

## Mettre à jour l'appli

À chaque changement du code, modifier la ligne `VERSION` de `sw.js` (et celle de `js/app.js`, affichée dans les réglages).
Sans cela, les téléphones gardent l'ancienne version en mémoire. À l'ouverture suivante avec du réseau, l'appli propose de recharger.

## Organisation du code

Pas d'outil de construction : du HTML, du CSS et des modules JavaScript servis tels quels.

| Fichier | Rôle |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `sw.js` | Page, installation, fonctionnement hors ligne |
| `css/app.css` | Toute la mise en forme |
| `js/app.js` | Démarrage, navigation, réglages, import et export |
| `js/donnees.js` | Rangement sur le téléphone, contrôle d'un voyage importé, calcul des dates et du budget |
| `js/ciel.js` | Affiches de ciel, nouvelles lunes |
| `js/drapeaux.js` | Drapeaux redessinés en pastille |
| `js/coffre.js` | Chiffrement des scans |
| `js/vues/*.js` | Un fichier par écran |
| `js/monde.js` | Contour des terres, fabriqué par `outils/fabriquer-carte.mjs` |

## Le fichier d'un voyage

Un objet JSON : `format: "douze-ciels"`, `depart` (date), `etapes` (pays, drapeau, nuits, budget par jour, trajet d'arrivée, position, ciel), et au besoin `rendezVous`, `papiers`, `frais`, `retour`, `plafond`, `origine`.
La fonction `exemple()` de `js/donnees.js` en donne un modèle complet, et `assainir()` décrit tout ce qui est accepté.
Le ciel d'une étape : `bandes` (couleurs du haut vers le bas, avec leur part) et `astre` (disque ou anneau, position en fractions, ou `ancre: "bas"` pour le poser sur l'horizon).

## Essayer en local

```
python3 -m http.server 8765
```

puis ouvrir `http://localhost:8765/`. Le chiffrement et le hors-ligne demandent `localhost` ou `https`.

## Crédits

- Police Jost (SIL Open Font License 1.1, voir `fonts/LICENCE-Jost.txt`).
- Contours des terres : Natural Earth, domaine public.
- Les drapeaux sont redessinés en version simplifiée. Pour le Tibet, la pastille reprend les cinq couleurs des drapeaux de prières.
