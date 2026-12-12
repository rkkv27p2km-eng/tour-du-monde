// Photo : le calendrier du ciel, étape par étape (rendez-vous du voyage et nuits sans lune calculées).
import { h, jourDe, numeroJour, moisCourt, periode, pluriel, majuscule } from '../util.js';
import { nouvellesLunes } from '../ciel.js';
import { drapeau } from '../drapeaux.js';

function rangee(r) {
  return h('div', { class: 'rangee rangee-fixe' },
    h('div', { class: 'date-bloc' }, h('span', { class: 'date-jour' }, numeroJour(r.jour)), h('span', { class: 'date-mois' }, moisCourt(r.jour))),
    h('div', { class: 'rangee-texte' },
      h('span', { class: 'rangee-titre' }, r.titre),
      h('span', { class: 'rangee-sous' }, [r.lieu, r.detail, r.approx ? 'date à confirmer' : ''].filter(Boolean).join(', '))));
}

export function vuePhoto(ctx) {
  const { voyage: v, calcul: c } = ctx;
  const tous = v.rendezVous.map((r) => ({ ...r, jour: jourDe(r.date) }));
  const blocs = c.etapes.map((x) => {
    const prevus = tous.filter((r) => r.etape === x.e.id);
    // Une nouvelle lune déjà couverte par un rendez-vous (à un jour près) n'est pas répétée.
    const lunes = nouvellesLunes(x.arr, x.dep).filter((j) => !prevus.some((r) => (r.genre === 'lune' || r.genre === 'eclipse') && Math.abs(r.jour - j) <= 1))
      .map((jour) => ({ jour, titre: 'Nuit sans lune', lieu: '', detail: 'nouvelle lune, ciel le plus noir' }));
    const lignes = [...prevus, ...lunes].sort((a, b) => a.jour - b.jour);
    const idees = x.e.photo.length;
    return h('section', { class: 'bloc' },
      h('div', { class: 'entete' },
        h('a', { class: 'entete-pays avec-pastille', href: `#/etape/${x.e.id}` }, drapeau(x.e.drapeau, 22), h('h2', {}, x.e.pays)),
        h('span', { class: 'gris' }, idees ? pluriel(idees, 'idée notée', 'idées notées') : majuscule(periode(x.arr, x.dep, true)))),
      lignes.length ? h('div', { class: 'liste' }, lignes.map(rangee)) : h('p', { class: 'vide' }, 'Pas de nouvelle lune pendant ce séjour.'));
  });
  const ailleurs = tous.filter((r) => !r.etape).sort((a, b) => a.jour - b.jour);
  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' }, h('div', {}, h('h1', {}, 'Photo'), h('p', { class: 'gris' }, 'Le calendrier du ciel de ton voyage'))),
    blocs,
    ailleurs.length ? h('section', { class: 'bloc' }, h('h2', {}, 'Hors étapes'), h('div', { class: 'liste' }, ailleurs.map(rangee))) : null,
    h('p', { class: 'pied gris' }, 'Les nouvelles lunes sont calculées à une heure près, en temps universel. Tes idées de photos se notent dans chaque étape, onglet Photo.'));
}
