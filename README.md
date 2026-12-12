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

Ce dépôt contient le code de l'appli. Il peut aussi contenir, dans `voyages/`, des voyages **chiffrés**. Il ne contient aucun voyage lisible, aucune note, aucun document.

- L'appli n'envoie rien. Le voyage, les notes et les scans sont rangés dans la mémoire du téléphone (IndexedDB).
- Un voyage arrive de deux façons : par un lien personnel (voir plus bas), ou par un fichier `.json` importé depuis le téléphone. Un fichier de voyage en clair ne doit jamais être déposé ici (le `.gitignore` l'écarte).
- Un fichier de `voyages/` est illisible sans le code de son lien (AES-GCM 256 bits ; la clé et le nom du fichier sont tirés du code par PBKDF2-SHA-256, 600 000 tours). Le code compte douze signes tirés au hasard, soit 60 bits. Il n'est écrit nulle part dans ce dépôt.
- Ce qui est déposé est le voyage de départ : étapes, dates, budget, rendez-vous, liste des papiers. L'état des papiers, les notes ajoutées et les scans ne quittent jamais le téléphone.
- Qui a le lien a le voyage de départ. Pour retirer un voyage du site, supprimer son fichier de `voyages/` et publier ; l'historique git en garde une copie, toujours chiffrée.
- Les scans de la sacoche sont chiffrés sur le téléphone (AES-GCM 256 bits, clé tirée du code de la sacoche par PBKDF2-SHA-256, 600 000 tours). Ce code, distinct du code de voyage, n'est écrit nulle part : s'il est oublié, les scans sont perdus.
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

Un lien personnel a cette forme : `https://<site>/#/?code=XXXX-XXXX-XXXX`.
À son ouverture, l'appli lit le code, télécharge le fichier chiffré correspondant, le déchiffre sur le téléphone et y range le voyage.
Le code est placé après le `#` : cette partie d'une adresse n'est jamais envoyée au serveur.

- S'il y a déjà un autre voyage sur le téléphone, l'appli demande avant de le remplacer. L'état des papiers et les scans sont alors gardés.
- Sans lien, l'écran de bienvenue propose de taper le code.
- « Tout effacer » n'est pas défait par le lien : le voyage ne se rouvre qu'à la demande.

Pour déposer ou mettre à jour un voyage (le fichier en clair reste hors du dépôt) :

```
node outils/deposer-voyage.mjs /chemin/hors/du/depot/mon-voyage.json                         # nouveau code, affiché une fois
node outils/deposer-voyage.mjs /chemin/hors/du/depot/mon-voyage.json --code XXXX-XXXX-XXXX   # même lien, contenu remplacé
git add voyages && git commit -m "Voyage déposé" && git push origin main main:gh-pages
```

Un téléphone qui a déjà ouvert le voyage garde sa version : il ne reprend pas le fichier déposé de lui-même.

## Installer sur le téléphone

1. Ouvrir le lien personnel dans Safari (iPhone) ou Chrome (Android). Le voyage s'affiche.
2. Android : bouton « Installer » proposé sur l'accueil, ou menu du navigateur puis « Installer l'application ». iPhone : bouton Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir l'appli depuis son icône. Ensuite elle s'ouvre sans réseau.

Sur iPhone, l'appli installée a sa propre mémoire, séparée de celle de Safari. Deux précautions font suivre le voyage :
dans Safari, l'adresse garde le code du lien à chaque écran, et le manifeste lié dans la page (`manifest-apple.webmanifest`) n'a pas de `start_url`,
si bien que l'icône retient cette adresse. À sa première ouverture, l'appli installée y lit le code et rouvre le voyage.
Si l'icône n'a pas retenu le code, l'appli le demande une fois. Ce comportement n'a pas été vérifié sur un iPhone réel.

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
| `js/app.js` | Démarrage, navigation, bienvenue, réglages, lien personnel, import et export |
| `js/donnees.js` | Rangement sur le téléphone, contrôle d'un voyage importé, calcul des dates et du budget |
| `js/ciel.js` | Affiches de ciel, nouvelles lunes |
| `js/drapeaux.js` | Drapeaux redessinés en pastille |
| `js/coffre.js` | Chiffrement des scans |
| `js/lien.js` | Lien personnel : code, chiffrement et lecture d'un voyage déposé |
| `voyages/` | Voyages déposés, chiffrés (le dossier n'existe que s'il y en a) |
| `outils/deposer-voyage.mjs` | Chiffre un voyage et le dépose dans `voyages/` |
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
