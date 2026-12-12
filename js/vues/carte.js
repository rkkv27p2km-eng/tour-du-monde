// Carte : le trajet sur un planisphère, puis la liste des trajets d'une étape à l'autre.
import { h, dateCourte, euros } from '../util.js';
import { LARGEUR, HAUTEUR, NORD, SUD, TERRES } from '../monde.js';
import { drapeau } from '../drapeaux.js';

const NS = 'http://www.w3.org/2000/svg';
function s(nom, attributs, ...enfants) {
  const el = document.createElementNS(NS, nom);
  for (const [k, v] of Object.entries(attributs || {})) el.setAttribute(k, v);
  el.append(...enfants);
  return el;
}
const X = (lon) => ((lon + 180) / 360) * LARGEUR;
const Y = (lat) => ((NORD - lat) / (NORD - SUD)) * HAUTEUR;

// Où couper le planisphère : au milieu du plus grand vide entre deux longitudes du trajet,
// pour qu'un tour du monde ne soit coupé qu'une fois, loin des étapes.
function coupure(points) {
  const lons = [...new Set(points.map((p) => p.lon))].sort((a, b) => a - b);
  if (lons.length < 2) return -180;
  let meilleur = -1, coupe = -180;
  lons.forEach((a, i) => {
    const b = i + 1 < lons.length ? lons[i + 1] : lons[0] + 360;
    if (b - a > meilleur) { meilleur = b - a; coupe = a + (b - a) / 2; }
  });
  return ((coupe + 540) % 360) - 180;
}

export function vueCarte(ctx) {
  const { voyage: v, calcul: c } = ctx;
  const etapes = c.etapes.filter((x) => x.e.lieu);
  const points = [];
  if (v.origine) points.push({ ...v.origine, origine: true });
  etapes.forEach((x) => points.push({ ...x.e.lieu, x }));
  if (v.origine && etapes.length) points.push({ ...v.origine, origine: true, retour: true });

  let carte;
  if (!etapes.length) carte = h('p', { class: 'vide' }, "Aucune étape de ce voyage n'a de position : la carte ne peut pas être tracée.");
  else {
    const coupe = coupure(points), x0 = X(coupe);
    const u = (lon) => (((lon - coupe) % 360) + 360) % 360;
    const PX = (lon) => x0 + (u(lon) / 360) * LARGEUR;
    const traits = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i], b = points[i + 1], ua = u(a.lon), ub = u(b.lon), classe = b.retour ? 'carte-trait carte-retour' : 'carte-trait';
      if (Math.abs(ub - ua) <= 180) traits.push(s('path', { class: classe, d: `M${PX(a.lon).toFixed(1)} ${Y(a.lat).toFixed(1)}L${PX(b.lon).toFixed(1)} ${Y(b.lat).toFixed(1)}` }));
      else {
        // Le plus court chemin sort par un bord de la carte et rentre par l'autre.
        const parGauche = ub > ua, total = parGauche ? ua + 360 - ub : 360 - ua + ub, part = (parGauche ? ua : 360 - ua) / total;
        const bord = Y(a.lat + (b.lat - a.lat) * part).toFixed(1);
        const sortie = parGauche ? x0 : x0 + LARGEUR, entree = parGauche ? x0 + LARGEUR : x0;
        traits.push(s('path', { class: classe, d: `M${PX(a.lon).toFixed(1)} ${Y(a.lat).toFixed(1)}L${sortie.toFixed(1)} ${bord}M${entree.toFixed(1)} ${bord}L${PX(b.lon).toFixed(1)} ${Y(b.lat).toFixed(1)}` }));
      }
    }
    const reperes = etapes.map((x) => {
      const titre = s('title', {}); titre.textContent = x.e.pays;
      const numero = s('text', { x: PX(x.e.lieu.lon).toFixed(1), y: (Y(x.e.lieu.lat) + 3.4).toFixed(1), class: 'carte-numero' }); numero.textContent = String(x.i + 1);
      return s('a', { href: `#/etape/${x.e.id}`, 'aria-label': `Étape ${x.i + 1}, ${x.e.pays}` }, titre,
        s('circle', { cx: PX(x.e.lieu.lon).toFixed(1), cy: Y(x.e.lieu.lat).toFixed(1), r: 8.5, class: c.enCours === x ? 'carte-point carte-point-ici' : 'carte-point' }), numero);
    });
    const depart = v.origine ? s('circle', { cx: PX(v.origine.lon).toFixed(1), cy: Y(v.origine.lat).toFixed(1), r: 5, class: 'carte-origine' }) : '';
    const dessin = s('svg', { viewBox: `${x0.toFixed(1)} 0 ${LARGEUR} ${HAUTEUR}`, class: 'carte-monde', role: 'img', 'aria-label': 'Planisphère du trajet, étape par étape' },
      s('path', { class: 'carte-terres', d: TERRES }), s('path', { class: 'carte-terres', d: TERRES, transform: `translate(${LARGEUR} 0)` }),
      ...traits, depart, ...reperes);
    const defile = h('div', { class: 'carte-defile', tabindex: '0', 'aria-label': 'Carte du trajet, à faire défiler' }, dessin);
    // Ouvre la carte centrée sur l'étape du moment (ou la première).
    const cible = (c.enCours && c.enCours.e.lieu ? c.enCours : etapes[0]).e.lieu;
    requestAnimationFrame(() => { defile.scrollLeft = (u(cible.lon) / 360) * defile.scrollWidth - defile.clientWidth / 2; });
    carte = defile;
  }

  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' }, h('div', {}, h('h1', {}, 'Carte'), h('p', { class: 'gris' }, v.origine ? `Départ et retour à ${v.origine.nom}` : 'Le trajet, étape par étape'))),
    carte,
    h('section', { class: 'bloc' },
      h('h2', {}, 'Trajets'),
      h('div', { class: 'liste' },
        c.etapes.map((x) => h('a', { class: 'rangee', href: `#/etape/${x.e.id}` },
          h('span', { class: 'numero' }, x.i + 1),
          h('div', { class: 'rangee-texte' },
            h('span', { class: 'rangee-titre' }, x.e.arrivee.libelle || `Arrivée en ${x.e.pays}`),
            h('span', { class: 'rangee-sous avec-pastille' }, drapeau(x.e.drapeau, 16), `${x.e.pays}, le ${dateCourte(x.arr)}`)),
          h('span', { class: 'montant' }, euros(x.e.arrivee.cout)))),
        v.retour ? h('div', { class: 'rangee rangee-fixe' },
          h('span', { class: 'numero numero-creux' }, ''),
          h('div', { class: 'rangee-texte' }, h('span', { class: 'rangee-titre' }, v.retour.libelle || 'Retour'), h('span', { class: 'rangee-sous' }, `Retour le ${dateCourte(c.fin)}`)),
          h('span', { class: 'montant' }, euros(v.retour.cout))) : null)));
}
