// Accueil : l'étape du moment en grande affiche, tous les ciels du voyage, les rendez-vous du ciel, la liste des étapes.
import { h, icone, jourDe, dateCourte, dateSemaine, periode, pluriel, numeroJour, moisCourt, euros, majuscule, tailleAjustee, largeurEcran } from '../util.js';
import { affiche, vignette, encres, nouvellesLunes } from '../ciel.js';
import { drapeau } from '../drapeaux.js';

const EN_LETTRES = ['Zéro', 'Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze', 'Seize'];
const titreCiels = (n) => `${EN_LETTRES[n] || n} ${n > 1 ? 'ciels' : 'ciel'}`;

// Taille du nom du pays : il doit tenir sur une ligne à côté du drapeau, quelle que soit sa longueur.
// « reserve » = marges de l'affiche + drapeau + espace entre les deux.
export const tailleNom = (nom, max, reserve) => `${tailleAjustee(nom, max, largeurEcran() - reserve)}px`;

// Rendez-vous à venir : ceux du fichier, sinon les prochaines nouvelles lunes du voyage.
export function prochainsRendezVous(ctx, combien) {
  const { voyage: v, calcul: c } = ctx;
  const depuis = Math.max(c.jour, c.depart);
  let liste = v.rendezVous.map((r) => ({ ...r, jour: jourDe(r.date) })).filter((r) => (r.fin ? jourDe(r.fin) : r.jour) >= depuis);
  if (!v.rendezVous.length) {
    liste = nouvellesLunes(depuis, c.fin).map((jour) => {
      const x = c.etapes.find((s) => jour >= s.arr && jour <= s.dep);
      return { id: `lune-${jour}`, jour, titre: 'Nuit sans lune', lieu: '', detail: 'nouvelle lune', etape: x ? x.e.id : '', genre: 'lune' };
    });
  }
  return liste.sort((a, b) => a.jour - b.jour).slice(0, combien);
}

export function rangeeRendezVous(ctx, r) {
  const x = r.etape ? ctx.calcul.parId(r.etape) : null;
  const sous = [x ? x.e.pays : r.lieu, r.detail || (x ? r.lieu : '')].filter(Boolean).join(', ');
  return h('a', { class: 'rangee', href: x ? `#/etape/${x.e.id}` : '#/photo' },
    h('div', { class: 'date-bloc' }, h('span', { class: 'date-jour' }, numeroJour(r.jour)), h('span', { class: 'date-mois' }, moisCourt(r.jour))),
    h('div', { class: 'rangee-texte' },
      h('span', { class: 'rangee-titre' }, r.titre),
      h('span', { class: 'rangee-sous avec-pastille' }, x ? drapeau(x.e.drapeau, 16) : null, sous + (r.approx ? ' (date à confirmer)' : ''))),
    x ? vignette(x.e.ciel) : null);
}

export function vueVoyage(ctx) {
  const { voyage: v, calcul: c } = ctx;
  const cible = c.enCours || (c.apres ? c.etapes[c.etapes.length - 1] : c.etapes[0]);
  const e = cible.e, encre = encres(e.ciel);
  const etat = c.avant ? `Départ dans ${pluriel(c.depart - c.jour, 'jour', 'jours')}`
    : c.apres ? 'Voyage terminé' : `Jour ${c.jour - c.depart + 1} sur ${c.jours}`;
  const fete = v.rendezVous.map((r) => ({ ...r, jour: jourDe(r.date) }))
    .filter((r) => r.etape === e.id && (r.fin ? jourDe(r.fin) : r.jour) >= c.jour).sort((a, b) => a.jour - b.jour)[0];
  const annonce = fete ? `${fete.titre} ${fete.fin ? periode(fete.jour, jourDe(fete.fin), true) : `le ${dateCourte(fete.jour)}`}` : '';

  const hero = h('section', { class: 'hero hero-accueil' },
    affiche(e.ciel),
    h('a', { class: 'hero-lien', href: `#/etape/${e.id}`, 'aria-label': `Ouvrir l'étape ${e.pays}` }),
    h('div', { class: 'hero-haut', style: { color: encre.haut } },
      h('div', { class: 'hero-marque' }, h('span', { class: 'marque' }, v.titre), h('span', {}, etat)),
      h('a', { class: 'rond rond-blanc', href: '#/reglages', 'aria-label': 'Réglages' }, icone('reglages'))),
    h('div', { class: 'hero-meta', style: { color: encre.haut } },
      h('span', { class: 'fort' }, `Étape ${cible.i + 1} sur ${c.etapes.length}`),
      annonce ? h('span', { class: 'annonce', style: { borderColor: encre.haut } }, annonce) : null),
    h('div', { class: 'hero-bas', style: { color: encre.bas } },
      h('div', { class: 'hero-nom' },
        h('h1', { style: { fontSize: tailleNom(e.pays, 72, 104) } }, e.pays),
        drapeau(e.drapeau, 44, 'blanc')),
      h('span', { class: 'hero-dates' }, `${majuscule(periode(cible.arr, cible.dep))}, ${pluriel(e.nuits, 'nuit', 'nuits')}`)));

  const n = c.etapes.length;
  const bande = h('div', { class: 'ciels', role: 'list', 'aria-label': 'Les étapes du voyage, larges selon leur durée' },
    c.etapes.map((x) => h('a', { class: 'ciels-part', role: 'listitem', href: `#/etape/${x.e.id}`, 'aria-label': `${x.e.pays}, ${pluriel(x.e.nuits, 'nuit', 'nuits')}`, style: { flex: `${Math.max(1, x.e.nuits)} 1 0` } },
      vignette(x.e.ciel, 'ciels-tuile'), n <= 14 ? drapeau(x.e.drapeau, n <= 8 ? 20 : 16) : null)));

  const rdv = prochainsRendezVous(ctx, 3);
  return h('div', { class: 'vue vue-voyage' },
    hero,
    h('div', { class: 'corps' },
      ctx.invitation(),
      h('section', { class: 'bloc' },
        h('div', { class: 'entete' }, h('h2', {}, titreCiels(n)), h('span', { class: 'gris' }, `${pluriel(c.jours, 'jour', 'jours')}, jusqu'au ${dateCourte(c.fin)}`)),
        bande),
      rdv.length ? h('section', { class: 'bloc' },
        h('div', { class: 'entete' }, h('h2', {}, 'Rendez-vous du ciel'), h('a', { class: 'lien', href: '#/photo' }, 'Tout voir')),
        h('div', { class: 'liste' }, rdv.map((r) => rangeeRendezVous(ctx, r)))) : null,
      h('section', { class: 'bloc' },
        h('div', { class: 'entete' }, h('h2', {}, 'Étapes'), h('a', { class: 'lien', href: '#/budget' }, `${euros(c.total)} prévus`)),
        h('div', { class: 'liste' }, c.etapes.map((x) => h('a', { class: 'rangee', href: `#/etape/${x.e.id}` },
          vignette(x.e.ciel),
          h('div', { class: 'rangee-texte' },
            h('span', { class: 'rangee-titre avec-pastille' }, drapeau(x.e.drapeau, 18), x.e.pays),
            h('span', { class: 'rangee-sous' }, majuscule(periode(x.arr, x.dep)))),
          h('span', { class: 'gris nombre' }, pluriel(x.e.nuits, 'nuit', 'nuits'))))),
        h('p', { class: 'pied gris' }, `Retour le ${dateSemaine(c.fin)} ${new Date(c.fin * 86400000).getUTCFullYear()}.`))));
}
