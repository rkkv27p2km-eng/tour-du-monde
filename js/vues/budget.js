// Budget : le total face au plafond, les trois postes, puis le détail par étape.
import { h, euros, pluriel, icone } from '../util.js';
import { vignette } from '../ciel.js';
import { drapeau } from '../drapeaux.js';

// Ruban aux couleurs du ciel de l'étape, long en proportion de son coût.
function ruban(x, plusGros) {
  const bande = vignette(x.e.ciel, 'ruban');
  bande.style.width = `${Math.max(3, (x.total / plusGros) * 100)}%`;
  return h('div', { class: 'ruban-piste' }, bande);
}

export function vueBudget(ctx) {
  const { voyage: v, calcul: c } = ctx;
  const plusGros = Math.max(1, ...c.etapes.map((x) => x.total));
  const reste = v.plafond == null ? null : v.plafond - c.total;
  const poste = (nom, sous, montant) => h('div', { class: 'rangee rangee-fixe' },
    h('div', { class: 'rangee-texte' }, h('span', { class: 'rangee-titre' }, nom), sous ? h('span', { class: 'rangee-sous' }, sous) : null),
    h('span', { class: 'montant' }, euros(montant)));

  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' }, h('div', {}, h('h1', {}, 'Budget'),
      h('p', { class: 'gris' }, `${pluriel(c.jours, 'jour', 'jours')}, ${euros(c.total / Math.max(1, c.jours))} par jour en moyenne`))),
    h('section', { class: 'somme' },
      h('span', { class: 'somme-total' }, euros(c.total)),
      reste == null ? null : h('div', { class: 'jauge', role: 'img', 'aria-label': `${Math.round((c.total / Math.max(1, v.plafond)) * 100)} % du plafond` },
        h('div', { class: reste < 0 ? 'jauge-plein jauge-depasse' : 'jauge-plein', style: { width: `${Math.min(100, (c.total / Math.max(1, v.plafond)) * 100)}%` } })),
      reste == null ? null : h('span', { class: reste < 0 ? 'verdict alerte' : 'verdict' }, reste < 0 ? icone('alerte', 18) : null,
        reste < 0 ? `${euros(-reste)} au-dessus de ton plafond de ${euros(v.plafond)}` : `${euros(reste)} sous ton plafond de ${euros(v.plafond)}`)),
    h('section', { class: 'bloc' },
      h('h2', {}, 'Par poste'),
      h('div', { class: 'liste' },
        poste('Sur place', 'Logement, repas, visites', c.surPlace),
        poste('Transports', v.retour ? `Arrivées, déplacements, retour (${euros(v.retour.cout)})` : 'Arrivées et déplacements', c.transports),
        v.frais.length ? poste('Frais', v.frais.map((f) => f.libelle).join(', '), c.frais) : null)),
    h('section', { class: 'bloc' },
      h('h2', {}, 'Par étape'),
      h('div', { class: 'liste' }, c.etapes.map((x) => h('a', { class: 'rangee rangee-budget', href: `#/etape/${x.e.id}` },
        h('div', { class: 'rangee-ligne' },
          h('div', { class: 'rangee-texte' },
            h('span', { class: 'rangee-titre avec-pastille' }, drapeau(x.e.drapeau, 18), x.e.pays),
            h('span', { class: 'rangee-sous' }, `${pluriel(x.e.nuits, 'nuit', 'nuits')}, ${euros(x.surPlace)} sur place, ${euros(x.transports)} de transport`)),
          h('span', { class: 'montant' }, euros(x.total))),
        ruban(x, plusGros))))),
    h('p', { class: 'pied gris' }, 'Pour changer un montant, ouvre une étape puis son onglet Budget.'));
}
