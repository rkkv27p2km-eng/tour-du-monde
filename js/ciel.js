// Le ciel de chaque étape : affiche en aplats de couleur, astre, et calcul des nouvelles lunes.
import { h, JOUR, encreSur, estCouleur } from './util.js';

const RAD = Math.PI / 180;

// Lune : fraction éclairée et nouvelles lunes (Meeus, termes principaux ; précision d'environ une heure).
export function luneA(ms) {
  const d = ms / JOUR - 10957.5;                         // jours depuis J2000.0
  const D = (297.8501921 + 12.19074912 * d) * RAD;       // élongation moyenne
  const M = (357.5291092 + 0.98560028 * d) * RAD;        // anomalie du Soleil
  const Mp = (134.9633964 + 13.06499295 * d) * RAD;      // anomalie de la Lune
  let psi = D / RAD + 6.289 * Math.sin(Mp) - 2.100 * Math.sin(M) + 1.274 * Math.sin(2 * D - Mp)
          + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * Mp) + 0.110 * Math.sin(D);
  psi = ((psi % 360) + 360) % 360;
  return { phase: psi / 360, eclairee: (1 - Math.cos(psi * RAD)) / 2 };
}

// Jours (UTC) des nouvelles lunes entre deux jours inclus.
export function nouvellesLunes(duJour, auJour) {
  const res = [], pas = JOUR / 4, fin = (auJour + 1) * JOUR;
  let t = duJour * JOUR, p0 = luneA(t).phase;
  for (t += pas; t <= fin; t += pas) {
    const p = luneA(t).phase;
    if (p0 > 0.75 && p < 0.25) {
      let a = t - pas, b = t;
      for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (luneA(m).phase > 0.5) a = m; else b = m; }
      res.push(Math.floor(b / JOUR));
    }
    p0 = p;
  }
  return res;
}

// Ciel par défaut quand une étape n'en fournit pas.
export const CIEL_NEUTRE = { bandes: [['#1D2B6B', 50], ['#7A8FB8', 30], ['#D9DCE3', 20]], astre: null };

export function cielValide(c) {
  return !!c && Array.isArray(c.bandes) && c.bandes.length >= 2 && c.bandes.length <= 6
    && c.bandes.every((b) => Array.isArray(b) && estCouleur(b[0]) && b[1] > 0 && b[1] <= 100);
}

// Encres lisibles en haut et en bas de l'affiche (blanc ou noir selon la bande dessous).
export function encres(ciel) {
  const b = (cielValide(ciel) ? ciel : CIEL_NEUTRE).bandes;
  return { haut: encreSur(b[0][0]), bas: encreSur(b[b.length - 1][0]) };
}

// La dernière bande est le « sol » : c'est elle qui porte le nom du pays sur les grandes affiches.
function bandes(ciel) {
  const b = (cielValide(ciel) ? ciel : CIEL_NEUTRE).bandes;
  return b.map(([couleur, part], i) => h('div', { class: i === b.length - 1 ? 'ciel-sol' : null, style: { flex: `${part} 1 0`, background: couleur } }));
}

// Grande affiche : bandes + astre (disque ou anneau d'éclipse).
// L'astre est placé en fractions de l'affiche ; avec ancre « bas », il est posé sur l'horizon (le haut du sol).
export function affiche(ciel) {
  const parts = bandes(ciel), el = h('div', { class: 'ciel', 'aria-hidden': 'true' }, parts);
  const a = cielValide(ciel) ? ciel.astre : null;
  if (a && estCouleur(a.couleur) && a.taille > 0) {
    const t = Math.min(0.6, a.taille), x = a.x ?? 0.7;
    const style = { width: `${t * 100}%`, left: `${(x - t / 2) * 100}%` };
    if (a.type === 'anneau') Object.assign(style, { background: estCouleur(a.fond) ? a.fond : '#0C0B1E', border: `3px solid ${a.couleur}` });
    else style.background = a.couleur;
    if (a.ancre === 'bas') parts[parts.length - 1].append(h('div', { class: 'astre', style: { ...style, bottom: '100%' } }));
    else el.append(h('div', { class: 'astre', style: { ...style, top: `${(a.y ?? 0.4) * 100}%`, transform: 'translateY(-50%)' } }));
  }
  return el;
}

// Petite vignette : les bandes seules.
export function vignette(ciel, classe = 'vignette') {
  return h('div', { class: classe, 'aria-hidden': 'true' }, bandes(ciel));
}
