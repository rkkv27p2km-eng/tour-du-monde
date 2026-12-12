// Douze ciels : carnet de voyage installable, utilisable hors ligne.
// Tout reste sur le téléphone : cette appli n'a pas de serveur et n'envoie rien.
import { h, icone, estIso, isoDe, aujourdHui, pluriel } from './util.js';
import * as donnees from './donnees.js';
import { assainir, calculer, exemple, chargerVoyage, enregistrerVoyage, effacer, cles, vider, toutEffacer } from './donnees.js';
import * as coffre from './coffre.js';
import { affiche } from './ciel.js';
import { vueVoyage } from './vues/voyage.js';
import { vueEtape } from './vues/etape.js';
import { vueSacoche, vuePapier } from './vues/sacoche.js';
import { vueCarte } from './vues/carte.js';
import { vueBudget } from './vues/budget.js';
import { vuePhoto } from './vues/photo.js';

const VERSION = '1.0.0';
const main = document.getElementById('vue'), nav = document.getElementById('nav'), annonces = document.getElementById('annonces');
const ONGLETS = [['voyage', '#/', 'Voyage'], ['carte', '#/carte', 'Carte'], ['budget', '#/budget', 'Budget'], ['photo', '#/photo', 'Photo'], ['sacoche', '#/sacoche', 'Sacoche']];
const ctx = { voyage: null, calcul: null, redessiner, changer, aller, toast, feuille, confirmer, avecCoffre };
let routePrecedente = null;

/* ---------- Navigation ---------- */
function route() {
  let morceaux = [];
  try { morceaux = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); } catch { morceaux = []; }
  return { nom: morceaux[0] || 'voyage', arg: morceaux[1] || '' };
}
function aller(lien) { if (location.hash === lien) redessiner(); else location.hash = lien; }

function redessiner() {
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

function vueBienvenue() {
  const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const choix = h('input', { class: 'cache', id: 'import', type: 'file', accept: '.json,application/json' });
  choix.addEventListener('change', () => importer(choix.files[0]));
  return h('div', { class: 'vue vue-bienvenue' },
    h('section', { class: 'hero hero-bienvenue' }, affiche(CIEL_MAISON), h('div', { class: 'hero-bas' }, h('h1', {}, 'Douze ciels'))),
    h('div', { class: 'corps' },
      h('p', { class: 'accroche' }, 'Ton carnet de voyage, rangé sur ton téléphone. Rien ne part sur Internet.'),
      installee ? null : h('div', { class: 'encart' }, h('strong', {}, "D'abord, installe l'appli"),
        h('p', {}, iphone
          ? "Dans Safari, touche le bouton Partager, puis « Sur l'écran d'accueil ». Ouvre ensuite l'appli depuis son icône : c'est là que ton voyage sera rangé."
          : "Dans le menu du navigateur, choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ». Ouvre ensuite l'appli depuis son icône : c'est là que ton voyage sera rangé.")),
      choix, h('label', { class: 'bouton', for: 'import' }, icone('importer', 20, 2), 'Importer mon voyage'),
      h('button', { class: 'bouton bouton-clair', type: 'button', onclick: () => { ctx.voyage = exemple(); enregistrerVoyage(ctx.voyage); aller('#/'); } }, 'Essayer avec un exemple'),
      h('p', { class: 'pied gris' }, `Version ${VERSION}`)));
}

/* ---------- Réglages ---------- */
function vueReglages() {
  const v = ctx.voyage;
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
      h('p', { class: 'gris' }, `Version ${VERSION}. Cette appli n'a pas de serveur : ton voyage et tes scans restent sur ce téléphone.`),
      durable,
      h('button', { class: 'bouton bouton-danger', type: 'button', onclick: async () => {
        if (!(await confirmer('Effacer de ce téléphone le voyage, les notes, les scans et le code ?', 'Tout effacer'))) return;
        await toutEffacer();
        coffre.verrouiller();
        await coffre.charger();
        ctx.voyage = null;
        aller('#/');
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

(async () => {
  await coffre.charger().catch(() => {});
  ctx.voyage = await chargerVoyage();
  window.addEventListener('hashchange', redessiner);
  redessiner();
  // Les noms de pays sont mesurés pour tenir sur une ligne : on redessine quand la police est chargée,
  // et quand la largeur de l'écran change (rotation du téléphone).
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(redessiner);
  let largeur = window.innerWidth, attente = 0;
  window.addEventListener('resize', () => {
    if (window.innerWidth === largeur) return;
    largeur = window.innerWidth;
    clearTimeout(attente);
    attente = setTimeout(redessiner, 150);
  });
})();
