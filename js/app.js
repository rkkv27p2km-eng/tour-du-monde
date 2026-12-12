// Douze ciels : carnet de voyage installable, utilisable hors ligne.
// Tout reste sur le téléphone : cette appli n'a pas de serveur et n'envoie rien.
import { h, icone, estIso, isoDe, aujourdHui, pluriel } from './util.js';
import * as donnees from './donnees.js';
import { assainir, calculer, exemple, chargerVoyage, enregistrerVoyage, lire, ecrire, effacer, cles, vider, toutEffacer } from './donnees.js';
import * as coffre from './coffre.js';
import { ecrireLien, lireLien, empreinteDe, ErreurLien } from './lien.js';
import { affiche } from './ciel.js';
import { vueVoyage } from './vues/voyage.js';
import { vueEtape } from './vues/etape.js';
import { vueSacoche, vuePapier } from './vues/sacoche.js';
import { vueCarte } from './vues/carte.js';
import { vueBudget } from './vues/budget.js';
import { vuePhoto } from './vues/photo.js';

const VERSION = '1.2.0';
const main = document.getElementById('vue'), nav = document.getElementById('nav'), annonces = document.getElementById('annonces');
const ONGLETS = [['voyage', '#/', 'Voyage'], ['carte', '#/carte', 'Carte'], ['budget', '#/budget', 'Budget'], ['photo', '#/photo', 'Photo'], ['sacoche', '#/sacoche', 'Sacoche']];
const ctx = { voyage: null, calcul: null, redessiner, changer, aller, toast, feuille, confirmer, avecCoffre, invitation };
let routePrecedente = null;

// Ouverte depuis son icône, ou dans un navigateur ? Et sur un iPhone (Safari et tous les navigateurs d'iPhone, bâtis sur WebKit) ?
const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pomme = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium\/|Android/.test(navigator.userAgent);
// Sur iPhone, l'icône de l'écran d'accueil retient l'adresse ouverte, donc le lien personnel et son voyage : le manifeste lié
// dans la page n'a pas de « start_url ». Ailleurs, on donne le manifeste complet, que Chrome demande pour installer.
if (!pomme) { const m = document.querySelector('link[rel="manifest"]'); if (m) m.setAttribute('href', 'manifest.webmanifest'); }

let pret = false;          // le rangement a été lu : on peut dessiner
let lien = null;           // { charge, empreinte } : le lien personnel de ce téléphone (dernier lien ouvert ou copié)
let liensVus = [];         // empreintes des liens déjà traités ici ; '*' après « Tout effacer » : ne plus rien ouvrir tout seul
let lienArrivee = null;    // lien lu dans l'adresse à l'ouverture de la page : { voyage, charge, empreinte }
let erreurArrivee = '';    // pourquoi ce lien n'a pas pu être lu
let lienCopiable = null;   // lien du voyage tel qu'il est maintenant, préparé d'avance pour le bouton « Copier mon lien »
let invite = null;         // proposition d'installation faite par le navigateur (Android, ordinateur)
let inviteFermee = false;

/* ---------- Navigation ---------- */
// L'adresse après le « # » : l'écran demandé, puis au besoin « ?voyage=… », le voyage d'un lien personnel.
// Cette partie de l'adresse n'est jamais envoyée au serveur.
// Certaines applis réécrivent « ? » et « = » en %3F et %3D en ouvrant un lien : on les relit.
function adresse() {
  const brut = location.hash.replace(/^#/, '').replace(/%3F/gi, '?').replace(/%3D/gi, '=');
  const coupe = brut.indexOf('?');
  const trouve = coupe < 0 ? null : /(?:^|&)voyage=([^&]*)/.exec(brut.slice(coupe + 1));
  return { chemin: (coupe < 0 ? brut : brut.slice(0, coupe)) || '/', charge: trouve ? trouve[1] : '' };
}
function route() {
  let morceaux = [];
  try { morceaux = adresse().chemin.split('/').filter(Boolean).map(decodeURIComponent); } catch { morceaux = []; }
  return { nom: morceaux[0] || 'voyage', arg: morceaux[1] || '' };
}
function aller(lien) { if (`#${adresse().chemin}` === lien) redessiner(); else location.hash = lien; }

// Sur iPhone, hors de l'appli installée, l'adresse garde le lien personnel à chaque écran :
// c'est elle que l'icône retient au moment de l'ajout à l'écran d'accueil.
function marquerAdresse() {
  if (installee || !pomme || !lien) return;
  const voulue = `#${adresse().chemin}?voyage=${lien.charge}`;
  if (location.hash !== voulue) history.replaceState(history.state, '', voulue);
}

function redessiner() {
  if (!pret) return;
  const r = route(), cle = `${r.nom}/${r.arg}`;
  ctx.calcul = ctx.voyage ? calculer(ctx.voyage) : null;
  let vue, actif = 'voyage';
  if (!ctx.voyage) vue = vueBienvenue();
  else if (r.nom === 'etape') vue = vueEtape(ctx, r.arg);
  else if (r.nom === 'carte') { vue = vueCarte(ctx); actif = 'carte'; }
  else if (r.nom === 'budget') { vue = vueBudget(ctx); actif = 'budget'; }
  else if (r.nom === 'photo') { vue = vuePhoto(ctx); actif = 'photo'; }
  else if (r.nom === 'sacoche') { vue = r.arg ? vuePapier(ctx, r.arg) : vueSacoche(ctx); actif = 'sacoche'; }
  else if (r.nom === 'reglages') vue = vueReglages();
  else vue = vueVoyage(ctx);
  const y = window.scrollY;
  main.replaceChildren(vue);
  nav.hidden = !ctx.voyage;
  nav.replaceChildren(...ONGLETS.map(([nom, lien, libelle]) => (nom === actif
    ? h('a', { class: 'nav-actif', href: lien, 'aria-current': 'page' }, icone(nom), libelle)
    : h('a', { class: 'nav-lien', href: lien, 'aria-label': libelle }, icone(nom)))));
  if (cle !== routePrecedente) { window.scrollTo(0, 0); if (routePrecedente !== null) main.focus({ preventScroll: true }); } else window.scrollTo(0, y);
  routePrecedente = cle;
  marquerAdresse();
}

// Redessine sans interrompre une saisie en cours (police chargée, écran tourné, installation proposée).
function redessinerSiLibre() {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  redessiner();
}

// Modifie le voyage, l'enregistre sur le téléphone, puis redessine l'écran.
function changer(modifier) {
  modifier(ctx.voyage);
  enregistrerVoyage(ctx.voyage);
  redessiner();
}

/* ---------- Messages, feuilles, confirmations ---------- */
let minuterie = 0;
function toast(message) {
  annonces.textContent = message;
  annonces.classList.add('visible');
  clearTimeout(minuterie);
  minuterie = setTimeout(() => annonces.classList.remove('visible'), 3600);
}

function feuille(titre, contenu, { annuler } = {}) {
  const avant = document.activeElement;
  const fond = h('div', { class: 'feuille-fond' });
  // La feuille suit la partie visible de l'écran : elle reste au-dessus du clavier du téléphone.
  const vv = window.visualViewport;
  const caler = () => { fond.style.top = `${vv.offsetTop}px`; fond.style.height = `${vv.height}px`; };
  if (vv) { vv.addEventListener('resize', caler); vv.addEventListener('scroll', caler); caler(); }
  const fermer = () => {
    fond.remove();
    document.removeEventListener('keydown', touche);
    if (vv) { vv.removeEventListener('resize', caler); vv.removeEventListener('scroll', caler); }
    if (avant && avant.isConnected) avant.focus();
  };
  const quitter = () => { fermer(); if (annuler) annuler(); };
  const touche = (ev) => { if (ev.key === 'Escape') quitter(); };
  fond.append(h('div', { class: 'feuille', role: 'dialog', 'aria-modal': 'true', 'aria-label': titre },
    h('div', { class: 'feuille-tete' }, h('h2', {}, titre), h('button', { class: 'rond rond-nu', type: 'button', 'aria-label': 'Fermer', onclick: quitter }, icone('fermer', 22, 2))),
    contenu));
  fond.addEventListener('click', (ev) => { if (ev.target === fond) quitter(); });
  document.addEventListener('keydown', touche);
  document.body.append(fond);
  return { fermer };
}

function confirmer(message, action = 'Confirmer') {
  return new Promise((ok) => {
    const f = feuille('Confirmer', h('div', { class: 'formulaire' },
      h('p', {}, message),
      h('button', { class: 'bouton bouton-danger', type: 'button', onclick: () => { f.fermer(); ok(true); } }, action),
      h('button', { class: 'bouton bouton-clair', type: 'button', onclick: () => { f.fermer(); ok(false); } }, 'Annuler')), { annuler: () => ok(false) });
  });
}

// Ouvre le coffre de la sacoche : crée le code la première fois, le demande ensuite. Rend vrai si le coffre est ouvert.
function avecCoffre() {
  if (!coffre.disponible()) { toast("Le chiffrement n'est pas disponible dans ce navigateur."); return Promise.resolve(false); }
  if (coffre.ouvert()) return Promise.resolve(true);
  return new Promise((ok) => {
    const creation = !coffre.existe();
    const champ = (id, auto) => h('input', { class: 'champ', id, type: 'password', autocomplete: auto, maxlength: 64 });
    const code = champ('code', creation ? 'new-password' : 'current-password'), encore = creation ? champ('code-encore', 'new-password') : null;
    const erreur = h('p', { class: 'erreur', role: 'alert' });
    const valider = h('button', { class: 'bouton', type: 'submit' }, creation ? 'Créer le code' : 'Déverrouiller');
    const f = feuille(creation ? 'Choisis un code' : 'Ton code', h('form', { class: 'formulaire', onsubmit: async (ev) => {
      ev.preventDefault();
      if (code.value.length < 4) { erreur.textContent = 'Le code doit compter au moins 4 caractères.'; return; }
      if (creation && code.value !== encore.value) { erreur.textContent = 'Les deux codes ne sont pas identiques.'; return; }
      valider.disabled = true;
      erreur.textContent = '';
      try {
        if (creation) await coffre.creer(code.value);
        else if (!(await coffre.ouvrir(code.value))) { erreur.textContent = "Ce n'est pas le bon code."; valider.disabled = false; code.select(); return; }
      } catch { erreur.textContent = 'Le chiffrement a échoué sur ce téléphone.'; valider.disabled = false; return; }
      f.fermer();
      ok(true);
    } },
    creation ? h('p', { class: 'gris' }, "Ce code chiffre tes scans sur ce téléphone. Personne ne peut le retrouver : si tu l'oublies, les scans rangés sont perdus. Six caractères ou plus, c'est mieux.") : null,
    h('label', { for: 'code' }, 'Code'), code,
    creation ? [h('label', { for: 'code-encore' }, 'Encore une fois'), encore] : null,
    erreur, valider), { annuler: () => ok(false) });
    code.focus();
  });
}

/* ---------- Import, export ---------- */
// Ne garde que les scans réellement présents sur ce téléphone, et jette ceux qu'aucun papier ne cite plus.
async function accorderScans(v) {
  const presents = new Set(await cles('scans'));
  const cites = new Set();
  for (const s of Object.values(v.suivi.papiers)) { s.scans = s.scans.filter((id) => presents.has(id)); s.scans.forEach((id) => cites.add(id)); }
  for (const id of presents) if (!cites.has(id)) await effacer('scans', id);
}

async function importer(fichier) {
  if (!fichier) return false;
  try {
    if (fichier.size > 2000000) throw new Error('Ce fichier est trop gros pour être un voyage.');
    const v = assainir(JSON.parse(await fichier.text()));
    await accorderScans(v);
    ctx.voyage = v;
    await enregistrerVoyage(v);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    toast(`Voyage importé : ${pluriel(v.etapes.length, 'étape', 'étapes')}.`);
    aller('#/');
    return true;
  } catch (e) {
    toast(e instanceof SyntaxError ? "Ce fichier n'est pas lisible." : e.message);
    return false;
  }
}

/* ---------- Lien personnel : le voyage arrive dans l'adresse ---------- */
const MESSAGE_REMPLACER = "Ce lien contient un autre voyage, ou une autre version du tien. Le mettre à la place de celui de ce téléphone ? L'état de tes papiers et tes scans sont gardés, tes autres modifications sont perdues.";
// Message à montrer pour une erreur : celles du lien et du contrôle du voyage sont déjà écrites pour le voyageur.
const messageDe = (e) => (e instanceof ErreurLien || (e instanceof Error && e.constructor === Error) ? e.message : "Ce lien n'a pas pu être lu.");

// Retient qu'un lien a été traité sur ce téléphone. Un lien ouvert lève aussi le « ne plus rien ouvrir tout seul ».
async function noter(empreinte, ouvert) {
  liensVus = liensVus.filter((x) => x !== empreinte && !(ouvert && x === '*')).concat(empreinte).slice(-40);
  await ecrire('reglages', 'liensVus', liensVus);
}
async function adopter(l) {
  lien = { charge: l.charge, empreinte: l.empreinte };
  await ecrire('reglages', 'lien', lien);
}

// Range sur ce téléphone le voyage d'un lien.
// Si un voyage est déjà là, l'état de ses papiers (dates, notes, scans) est gardé pour les papiers qui existent encore.
async function ouvrirLien(l) {
  const v = assainir(l.voyage);
  if (ctx.voyage) for (const p of v.papiers) { const suivi = ctx.voyage.suivi.papiers[p.id]; if (suivi) v.suivi.papiers[p.id] = suivi; }
  await accorderScans(v);
  ctx.voyage = v;
  await enregistrerVoyage(v);
  await adopter(l);
  await noter(l.empreinte, true);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Que faire d'un lien : rien s'il a déjà été traité ici, l'ouvrir s'il n'y a pas de voyage, demander avant de remplacer.
// « demande » : le voyageur vient de le coller ou de toucher « Ouvrir ». Rend vrai si le voyage du lien est celui du téléphone.
async function recevoirLien(l, { demande = false } = {}) {
  if (ctx.voyage && empreinteDe(ctx.voyage) === l.empreinte) {   // le même voyage : on retient le lien, sans rien changer
    await adopter(l);
    await noter(l.empreinte, false);
    if (demande) toast('Ce lien contient déjà le voyage de ce téléphone.');
    return true;
  }
  if (!demande && liensVus.includes(l.empreinte)) return false;   // déjà ouvert, ou déjà refusé
  if (!ctx.voyage) {
    if (!demande && liensVus.includes('*')) return false;         // après « Tout effacer », rien ne se rouvre tout seul
    await ouvrirLien(l);
    return true;
  }
  if (!(await confirmer(MESSAGE_REMPLACER, 'Remplacer'))) { await noter(l.empreinte, false); return false; }
  await ouvrirLien(l);
  toast('Voyage remplacé.');
  return true;
}

// Après l'ouverture d'un lien dans un navigateur d'iPhone, on recharge la page à l'adresse du lien :
// l'icône ajoutée ensuite à l'écran d'accueil la retiendra.
function apresOuverture() {
  erreurArrivee = '';
  if (pomme && !installee && lien) { history.replaceState(null, '', `#/?voyage=${lien.charge}`); location.reload(); return; }
  aller('#/');
}

async function copierLien() {
  try {
    const l = lienCopiable || await ecrireLien(ctx.voyage);
    await navigator.clipboard.writeText(`${location.origin}${location.pathname}#/?voyage=${l.charge}`);
    await adopter(l);
    await noter(l.empreinte, false);
    marquerAdresse();
    toast("Lien copié. Il contient ton voyage tel qu'il est maintenant.");
  } catch (e) { toast(e instanceof ErreurLien ? e.message : 'Copie impossible ici.'); }
}

// Champ où coller un lien personnel, avec son bouton. « apres » est appelé quand le voyage du lien est sur le téléphone.
function formulaireLien(apres) {
  const peutLire = !!(navigator.clipboard && navigator.clipboard.readText);
  const champ = h('input', { class: 'champ', id: 'lien-voyage', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: 'Colle ici ton lien' });
  const erreur = h('p', { class: 'erreur', role: 'alert' });
  const libelle = () => (champ.value.trim() || !peutLire ? 'Ouvrir mon voyage' : 'Coller mon lien');
  const bouton = h('button', { class: 'bouton', type: 'submit' }, libelle());
  champ.addEventListener('input', () => { bouton.textContent = libelle(); });
  return h('form', { class: 'formulaire', onsubmit: async (ev) => {
    ev.preventDefault();
    erreur.textContent = '';
    let texte = champ.value.trim();
    if (!texte && peutLire) {
      try { texte = (await navigator.clipboard.readText()).trim(); } catch { texte = ''; }
      if (!texte) { erreur.textContent = "Rien à coller. Copie d'abord ton lien, ou colle-le dans le champ."; return; }
    }
    if (!texte) { erreur.textContent = "Colle d'abord ton lien dans le champ."; return; }
    bouton.disabled = true;
    try {
      const pris = await recevoirLien(await lireLien(texte), { demande: true });
      bouton.disabled = false;
      if (pris) apres();
    } catch (e) {
      erreur.textContent = messageDe(e);
      bouton.disabled = false;
    }
  } }, h('label', { for: 'lien-voyage' }, 'Lien personnel'), champ, erreur, bouton,
  h('p', { class: 'aide' }, "Pour le copier : appui long sur le lien reçu, puis «\u00a0Copier le lien\u00a0»."));
}

function exporter() {
  const nom = `mon-voyage-${isoDe(aujourdHui())}.json`;
  const fichier = new File([JSON.stringify(ctx.voyage, null, 1)], nom, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [fichier] })) { navigator.share({ files: [fichier], title: nom }).catch(() => {}); return; }
  const url = URL.createObjectURL(fichier), a = h('a', { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ---------- Écran de bienvenue (aucun voyage sur ce téléphone) ---------- */
const CIEL_MAISON = { bandes: [['#3A2A78', 40], ['#D4477A', 20], ['#F5A742', 13], ['#14463A', 27]], astre: { type: 'disque', couleur: '#FFE3A6', x: 0.74, y: 0.73, taille: 0.26, ancre: 'bas' } };

const hautBienvenue = () => h('section', { class: 'hero hero-bienvenue' }, affiche(CIEL_MAISON), h('div', { class: 'hero-bas' }, h('h1', {}, 'Douze ciels')));

function vueBienvenue() {
  const choix = h('input', { class: 'cache', id: 'import', type: 'file', accept: '.json,application/json' });
  choix.addEventListener('change', () => importer(choix.files[0]));
  // Un lien est arrivé dans l'adresse sans s'ouvrir tout seul (après « Tout effacer ») : un bouton suffit.
  const rouvrir = lienArrivee ? h('button', { class: 'bouton', type: 'button', onclick: async () => {
    try { if (await recevoirLien(lienArrivee, { demande: true })) apresOuverture(); } catch (e) { toast(messageDe(e)); }
  } }, 'Ouvrir le voyage de mon lien') : null;
  return h('div', { class: 'vue vue-bienvenue' }, hautBienvenue(),
    h('div', { class: 'corps' },
      h('p', { class: 'accroche' }, 'Ton carnet de voyage, rangé sur ton téléphone. Rien ne part sur Internet.'),
      erreurArrivee ? h('p', { class: 'erreur', role: 'alert' }, erreurArrivee) : null,
      rouvrir || formulaireLien(apresOuverture),
      choix, h('label', { class: 'bouton bouton-clair', for: 'import' }, icone('importer', 20, 2), 'Importer un fichier de voyage'),
      h('button', { class: 'bouton bouton-clair', type: 'button', onclick: () => { ctx.voyage = exemple(); enregistrerVoyage(ctx.voyage); aller('#/'); } }, 'Essayer avec un exemple'),
      invitation(),
      h('p', { class: 'pied gris' }, `Version ${VERSION}`)));
}

/* ---------- Invitation à installer (dans un navigateur seulement) ---------- */
function invitation() {
  if (installee || inviteFermee) return null;
  const fermer = h('button', { class: 'rond rond-nu', type: 'button', 'aria-label': 'Masquer ce conseil', onclick: () => { inviteFermee = true; ecrire('reglages', 'inviteFermee', true); redessiner(); } }, icone('fermer', 20, 2));
  const suite = "Elle s'ouvrira comme une appli, même sans réseau.";
  const conseil = invite ? h('p', {}, suite)
    : pomme ? h('p', {}, 'Touche ', icone('partage', 18, 2), " Partager, puis «\u00a0Sur l'écran d'accueil\u00a0». ", suite)
      : h('p', {}, "Dans le menu du navigateur, choisis «\u00a0Installer l'application\u00a0» ou «\u00a0Ajouter à l'écran d'accueil\u00a0». ", suite);
  return h('aside', { class: 'encart encart-installer', 'aria-label': 'Installation' },
    h('div', { class: 'encart-tete' }, h('strong', {}, "Mets-la sur ton écran d'accueil"), fermer),
    conseil,
    invite ? h('button', { class: 'bouton', type: 'button', onclick: installer }, 'Installer') : null);
}

async function installer() {
  if (!invite) return;
  const proposition = invite;
  invite = null;
  try { proposition.prompt(); await proposition.userChoice; } catch { /* le navigateur a refusé d'afficher sa fenêtre */ }
  redessiner();
}

/* ---------- Réglages ---------- */
function vueReglages() {
  const v = ctx.voyage;
  lienCopiable = null;
  ecrireLien(v).then((l) => { if (ctx.voyage === v) lienCopiable = l; }).catch(() => {});
  const titre = h('input', { class: 'champ', id: 'reglage-titre', type: 'text', maxlength: 80, value: v.titre, autocomplete: 'off' });
  titre.addEventListener('change', () => changer(() => { v.titre = titre.value.trim().slice(0, 80) || 'Mon voyage'; }));
  const depart = h('input', { class: 'champ', id: 'reglage-depart', type: 'date', value: v.depart });
  depart.addEventListener('change', () => { if (estIso(depart.value)) changer(() => { v.depart = depart.value; }); });
  const plafond = h('input', { class: 'champ', id: 'reglage-plafond', type: 'number', inputmode: 'numeric', min: 0, step: 100, value: v.plafond == null ? '' : v.plafond });
  plafond.addEventListener('change', () => changer(() => { const n = parseFloat(plafond.value); v.plafond = Number.isFinite(n) && n > 0 ? Math.round(n) : null; }));
  const choix = h('input', { class: 'cache', id: 'import', type: 'file', accept: '.json,application/json' });
  choix.addEventListener('change', async () => {
    const fichier = choix.files[0];
    if (fichier && await confirmer('Remplacer le voyage de ce téléphone par celui du fichier ?', 'Remplacer')) await importer(fichier);
    choix.value = '';
  });
  const durable = h('span', { class: 'gris' }, '');
  if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((oui) => { durable.textContent = oui ? 'Rangement protégé contre le nettoyage automatique.' : "Le téléphone peut nettoyer ce rangement s'il manque de place : exporte ton voyage de temps en temps."; }).catch(() => {});
  if (!donnees.rangementDurable) durable.textContent = "Navigation privée : rien n'est conservé à la fermeture.";

  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' }, h('a', { class: 'rond rond-contour', href: '#/', 'aria-label': 'Retour au voyage' }, icone('retour', 22, 2))),
    h('h1', {}, 'Réglages'),
    h('section', { class: 'bloc formulaire' },
      h('h2', {}, 'Voyage'),
      h('label', { for: 'reglage-titre' }, 'Titre'), titre,
      h('label', { for: 'reglage-depart' }, 'Date de départ'), depart,
      h('label', { for: 'reglage-plafond' }, 'Plafond de budget, en euros (facultatif)'), plafond),
    h('section', { class: 'bloc formulaire' },
      h('h2', {}, 'Sauvegarde'),
      h('p', { class: 'gris' }, "L'export contient ton voyage, tes notes et l'état de tes papiers. Les scans de la sacoche n'en font pas partie."),
      h('button', { class: 'bouton', type: 'button', onclick: exporter }, icone('exporter', 20, 2), 'Exporter mon voyage'),
      choix, h('label', { class: 'bouton bouton-clair', for: 'import' }, icone('importer', 20, 2), 'Importer un autre voyage')),
    h('section', { class: 'bloc formulaire' },
      h('h2', {}, 'Lien personnel'),
      h('p', { class: 'gris' }, "Ton voyage tient dans un lien, qui le rouvre sur un autre appareil ou dans l'appli installée. L'état de tes papiers et tes scans n'en font pas partie. Garde ce lien pour toi : il contient ton itinéraire et ton budget."),
      h('button', { class: 'bouton bouton-clair', type: 'button', onclick: copierLien }, 'Copier mon lien'),
      h('button', { class: 'bouton bouton-clair', type: 'button', onclick: () => { const f = feuille('Ouvrir un lien', formulaireLien(() => { f.fermer(); aller('#/'); })); } }, 'Ouvrir un autre lien')),
    h('section', { class: 'bloc formulaire' },
      h('h2', {}, 'Sacoche'),
      h('p', { class: 'gris' }, coffre.existe() ? 'Un code protège tes scans.' : "Aucun code n'est encore défini."),
      h('button', { class: 'bouton bouton-danger', type: 'button', onclick: async () => {
        if (!(await confirmer('Effacer tous les scans de la sacoche et son code ? Les papiers restent dans la liste.', 'Tout effacer'))) return;
        await vider('scans');
        await effacer('reglages', 'coffre');
        coffre.verrouiller();
        await coffre.charger();
        changer((w) => { Object.values(w.suivi.papiers).forEach((s) => { s.scans = []; }); });
        toast('Scans et code effacés.');
      } }, 'Effacer les scans et le code')),
    h('section', { class: 'bloc formulaire' },
      h('h2', {}, 'Appli'),
      h('p', { class: 'gris' }, `Version ${VERSION}. Cette appli n'envoie rien : tes modifications, tes notes et tes scans restent sur ce téléphone.`),
      durable,
      h('button', { class: 'bouton bouton-danger', type: 'button', onclick: async () => {
        if (!(await confirmer('Effacer de ce téléphone le voyage, les notes, les scans et le code ?', 'Tout effacer'))) return;
        await toutEffacer();
        // Seule trace gardée : « ne plus rien ouvrir tout seul ». Sans elle, le lien personnel ramènerait le voyage à la prochaine ouverture.
        liensVus = ['*'];
        await ecrire('reglages', 'liensVus', liensVus);
        coffre.verrouiller();
        await coffre.charger();
        ctx.voyage = null;
        lien = null;
        inviteFermee = false;
        history.replaceState(null, '', '#/');
        redessiner();
      } }, 'Tout effacer sur ce téléphone')));
}

/* ---------- Démarrage ---------- */
let masque = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { masque = Date.now(); return; }
  if (coffre.ouvert() && masque && Date.now() - masque > 120000) { coffre.verrouiller(); redessiner(); toast('Sacoche verrouillée.'); }
});

if ('serviceWorker' in navigator) {
  const dejaServie = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!dejaServie) return;
    const barre = h('div', { class: 'mise-a-jour', role: 'status' }, h('span', {}, 'Nouvelle version prête.'), h('button', { class: 'pilule pilule-active', type: 'button', onclick: () => location.reload() }, 'Recharger'));
    document.body.append(barre);
  });
}

// Installation proposée par le navigateur (Android, ordinateur) : on garde la proposition pour notre bouton « Installer ».
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); invite = ev; redessinerSiLibre(); });
window.addEventListener('appinstalled', () => { invite = null; inviteFermee = true; ecrire('reglages', 'inviteFermee', true); redessinerSiLibre(); });

// Ce que dit l'adresse à l'ouverture. L'appli installée s'ouvre toujours sur l'accueil ;
// ailleurs que sur iPhone, le voyage du lien personnel ne reste pas dans l'adresse.
const arrivee = adresse();
if (installee) history.replaceState(null, '', '#/');
else if (!pomme && arrivee.charge) history.replaceState(null, '', `#${arrivee.chemin}`);

(async () => {
  await coffre.charger().catch(() => {});
  ctx.voyage = await chargerVoyage();
  const garde = await lire('reglages', 'lien'), vus = await lire('reglages', 'liensVus');
  lien = garde && typeof garde.charge === 'string' && typeof garde.empreinte === 'string' ? garde : null;
  liensVus = Array.isArray(vus) ? vus.filter((x) => typeof x === 'string') : [];
  inviteFermee = (await lire('reglages', 'inviteFermee')) === true;
  if (arrivee.charge) { try { lienArrivee = await lireLien(arrivee.charge); } catch (e) { erreurArrivee = messageDe(e); } }
  pret = true;
  window.addEventListener('hashchange', () => {
    // Un autre lien personnel arrive dans l'adresse pendant que l'appli est ouverte : on repart du début pour le traiter.
    const a = adresse();
    if (a.charge && a.charge !== arrivee.charge && !(lien && a.charge === lien.charge)) { location.reload(); return; }
    redessiner();
  });
  // Arrivée par un lien personnel : sans voyage sur ce téléphone, il s'ouvre tout de suite ;
  // s'il y en a déjà un autre, on demande avant de le remplacer.
  const vide = !ctx.voyage;
  if (lienArrivee && vide) { try { await recevoirLien(lienArrivee); } catch (e) { erreurArrivee = messageDe(e); } }
  redessiner();
  if (lienArrivee && !vide) recevoirLien(lienArrivee).then((pris) => { if (pris) aller('#/'); }).catch((e) => toast(messageDe(e)));
  else if (erreurArrivee && ctx.voyage) toast(erreurArrivee);
  // Les noms de pays sont mesurés pour tenir sur une ligne : on redessine quand la police est chargée,
  // et quand la largeur de l'écran change (rotation du téléphone).
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redessinerSiLibre);
  let largeur = window.innerWidth, minuteur = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === largeur) return;
    largeur = window.innerWidth;
    clearTimeout(minuteur);
    minuteur = setTimeout(redessinerSiLibre, 150);
  });
})();
