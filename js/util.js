// Outils communs : dates (en jours UTC), formats, petite fabrique d'éléments, contraste des couleurs.

export const JOUR = 86400000;

// « 2030-06-15 » → numéro de jour (jours depuis 1970, en UTC). Aucune heure, aucun fuseau : pas de décalage possible.
export function jourDe(iso) {
  const [a, m, j] = String(iso).split('-').map(Number);
  return Math.round(Date.UTC(a, (m || 1) - 1, j || 1) / JOUR);
}
export const isoDe = (n) => new Date(n * JOUR).toISOString().slice(0, 10);
export function aujourdHui() {
  const d = new Date();
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR);
}
export const estIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDe(jourDe(s)) === s;

const UTC = { timeZone: 'UTC' };
const fCourt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', ...UTC });
const fCourtAn = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', ...UTC });
const fLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', ...UTC });
const fLongAn = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', ...UTC });
const fSemaine = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...UTC });
const fMois = new Intl.DateTimeFormat('fr-FR', { month: 'short', ...UTC });
const fMoisAn = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', ...UTC });
const date = (n) => new Date(n * JOUR);

export const dateCourte = (n, avecAn) => (avecAn ? fCourtAn : fCourt).format(date(n));      // 22 juil.
export const dateLongue = (n, avecAn) => (avecAn ? fLongAn : fLong).format(date(n));        // 22 juillet
export const dateSemaine = (n) => fSemaine.format(date(n));                                 // samedi 22 juillet
export const numeroJour = (n) => date(n).getUTCDate();
export const moisCourt = (n) => fMois.format(date(n));
export const moisAn = (n) => fMoisAn.format(date(n));
export const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// « du 15 au 27 juillet » quand le mois ne change pas, sinon « du 19 février au 5 avril ».
export function periode(a, b, court) {
  const da = date(a), db = date(b);
  const memeMois = da.getUTCMonth() === db.getUTCMonth() && da.getUTCFullYear() === db.getUTCFullYear();
  const fin = court ? dateCourte(b) : dateLongue(b);
  const debut = memeMois ? String(da.getUTCDate()) : (court ? dateCourte(a) : dateLongue(a));
  return `du ${debut === '1' ? '1er' : debut} au ${fin}`;
}

// Ajoute des mois à un jour (pour « six mois après le retour »).
export function plusMois(n, mois) {
  const d = date(n);
  return Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + mois, d.getUTCDate()) / JOUR);
}

const fNombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const nombre = (n) => fNombre.format(Math.round(n));
export const euros = (n) => `${nombre(n)} €`;
export const pluriel = (n, un, plusieurs) => `${nombre(n)} ${Math.abs(n) > 1 ? plusieurs : un}`;
export const borne = (v, min, max) => Math.max(min, Math.min(max, v));

export function identifiant() {
  const t = new Uint8Array(6);
  crypto.getRandomValues(t);
  return Array.from(t, (o) => o.toString(16).padStart(2, '0')).join('');
}

// Fabrique d'éléments. Le texte passe toujours par des nœuds texte (jamais interprété comme du HTML).
// « html » est réservé à nos propres dessins (icônes, drapeaux) ; « style » est un objet, jamais une chaîne.
export function h(balise, attributs, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, v] of Object.entries(attributs || {})) {
    if (v == null || v === false) continue;
    if (cle === 'class') el.className = v;
    else if (cle === 'style') for (const [p, val] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val);
    else if (cle === 'html') el.innerHTML = v;
    else if (cle.startsWith('on')) el.addEventListener(cle.slice(2), v);
    else el.setAttribute(cle, v === true ? '' : v);
  }
  for (const e of enfants.flat(Infinity)) {
    if (e == null || e === false || e === '') continue;
    el.append(e.nodeType ? e : document.createTextNode(String(e)));
  }
  return el;
}

// Taille de police pour qu'un nom tienne sur une ligne dans la largeur donnée (mesure réelle du texte).
let toile = null;
export function tailleAjustee(texte, max, largeurDispo) {
  toile ||= document.createElement('canvas').getContext('2d');
  toile.font = `500 ${max}px Jost, Futura, "Avenir Next", system-ui, sans-serif`;
  const largeur = toile.measureText(texte).width - 0.02 * max * texte.length;   // interlettrage de -0,02 em
  return Math.max(18, Math.floor(Math.min(max, (max * largeurDispo) / Math.max(1, largeur))));
}
export const largeurEcran = () => Math.min(document.documentElement.clientWidth || 390, 480);

// Icônes au trait, dessinées ici (aucune image extérieure).
const TRAITS = {
  voyage: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5',
  carte: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  budget: 'M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zM4 7a2 2 0 0 1 2-2h10M16 13h2',
  photo: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  sacoche: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  reglages: 'M5 7h8M17 7h2M5 17h2M11 17h8M15 5v4M9 15v4',
  retour: 'M15 5l-7 7 7 7',
  suite: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  cadenas: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3',
  ouvert: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 5.6-1.5',
  coche: 'M5 12l4 4 10-10',
  fermer: 'M6 6l12 12M18 6 6 18',
  corbeille: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12',
  importer: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  exporter: 'M12 15V4M7 9l5-5 5 5M5 20h14',
  alerte: 'M12 4 3 20h18L12 4zM12 10v5M12 17.5v.5',
  partage: 'M12 15V4M8 8l4-4 4 4M6 12v8h12v-8',
};
export function icone(nom, taille = 22, epaisseur = 1.8) {
  return h('span', {
    class: 'icone', 'aria-hidden': 'true',
    html: `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${epaisseur}" stroke-linecap="round" stroke-linejoin="round"><path d="${TRAITS[nom] || ''}"/></svg>`,
  });
}

// Contraste (WCAG) pour choisir une encre lisible sur une bande de couleur.
function luminance(hex) {
  const c = hex.replace('#', '');
  const v = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
export function contraste(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
export const ENCRE = '#101014';
export const encreSur = (fond) => (contraste('#FFFFFF', fond) >= contraste(ENCRE, fond) ? '#FFFFFF' : ENCRE);
export const estCouleur = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
