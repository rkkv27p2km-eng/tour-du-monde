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

Ce dépôt ne contient **que le code**. Il ne contient ni voyage, ni lien personnel, ni note, ni document.

- L'appli n'envoie rien, et le site ne garde rien : le voyage, les notes et les scans sont rangés dans la mémoire du téléphone (IndexedDB).
- Un voyage arrive de deux façons : par un lien personnel qui le contient (voir plus bas), ou par un fichier `.json` importé depuis le téléphone. Ni l'un ni l'autre ne doit être déposé ici (le `.gitignore` écarte les noms habituels).
- Le lien personnel porte le voyage après le `#` de l'adresse. Cette partie d'une adresse n'est jamais envoyée au serveur : le site ne voit pas le voyage.
- Qui a le lien a le voyage qu'il contient (étapes, dates, budget, rendez-vous, liste des papiers). L'état des papiers, les notes sur les papiers et les scans n'y sont jamais.
- Les scans de la sacoche sont chiffrés sur le téléphone (AES-GCM 256 bits, clé tirée du code de la sacoche par PBKDF2-SHA-256, 600 000 tours). Ce code n'est écrit nulle part : s'il est oublié, les scans sont perdus.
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

## Le lien personnel

Un lien personnel a cette forme : `https://<site>/#/?voyage=v1….….…` (quelques milliers de signes).
Il contient le voyage, compressé puis écrit en blocs de lettres et de chiffres. À son ouverture, l'appli le lit et range le voyage sur le téléphone, sans réseau ni serveur.

- Chaque bloc porte un contrôle, et douze blocs de secours (code de Reed-Solomon) réparent un lien recopié avec des fautes : jusqu'à douze blocs faux ou perdus, où qu'ils soient. Au-delà, le lien est refusé : jamais de voyage faux.
- S'il y a déjà un autre voyage sur le téléphone, l'appli demande avant de le remplacer. L'état des papiers et les scans sont alors gardés.
- Un lien déjà ouvert ou déjà refusé sur un téléphone n'y repose plus la question. « Tout effacer » n'est pas défait par le lien : le voyage ne se rouvre qu'à la demande.
- Sans lien dans l'adresse, l'écran de bienvenue propose de le coller. Dans les réglages : « Copier mon lien » (le voyage tel qu'il est à cet instant) et « Ouvrir un autre lien ».

Pour fabriquer le lien d'un voyage (le fichier reste hors du dépôt, le lien s'écrit sur la sortie standard et nulle part ailleurs) :

```
node outils/faire-lien.mjs /chemin/hors/du/depot/mon-voyage.json --site https://<site>/
```

## Installer sur le téléphone

1. Ouvrir le lien personnel dans Safari (iPhone) ou Chrome (Android). Le voyage s'affiche.
2. Android : bouton « Installer » proposé sur l'accueil, ou menu du navigateur puis « Installer l'application ». iPhone : bouton Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir l'appli depuis son icône. Ensuite elle s'ouvre sans réseau.

Sur iPhone, l'appli installée a sa propre mémoire, séparée de celle de Safari. Deux précautions font suivre le voyage :
dans Safari, l'adresse garde le lien personnel à chaque écran, et le manifeste lié dans la page (`manifest-apple.webmanifest`) n'a pas de `start_url`,
si bien que l'icône retient cette adresse. À sa première ouverture, l'appli installée y lit le voyage.
Si l'icône n'a pas retenu le lien, l'appli s'ouvre sur l'écran de bienvenue : il suffit d'y coller le lien. Ce comportement n'a pas été vérifié sur un iPhone réel.

## Mettre à jour l'appli

À chaque changement du code, modifier la ligne `VERSION` de `sw.js` (et celle de `js/app.js`, affichée dans les réglages).
Sans cela, les téléphones gardent l'ancienne version en mémoire. À l'ouverture suivante avec du réseau, l'appli propose de recharger.

## Organisation du code

Pas d'outil de construction : du HTML, du CSS et des modules JavaScript servis tels quels.

| Fichier | Rôle |
| --- | --- |
| `index.html`, `sw.js` | Page, fonctionnement hors ligne |
| `manifest-apple.webmanifest`, `manifest.webmanifest` | Installation : le premier (sans `start_url`) est lié dans la page pour l'iPhone, `js/app.js` donne le second aux autres navigateurs |
| `css/app.css` | Toute la mise en forme |
| `js/app.js` | Démarrage, navigation, bienvenue, réglages, arrivée par lien personnel, import et export |
| `js/donnees.js` | Rangement sur le téléphone, contrôle d'un voyage importé, calcul des dates et du budget |
| `js/ciel.js` | Affiches de ciel, nouvelles lunes |
| `js/drapeaux.js` | Drapeaux redessinés en pastille |
| `js/coffre.js` | Chiffrement des scans |
| `js/lien.js` | Lien personnel : écrit un voyage dans un lien et le relit, avec réparation des fautes |
| `outils/faire-lien.mjs` | Fabrique le lien d'un voyage gardé hors du dépôt |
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
