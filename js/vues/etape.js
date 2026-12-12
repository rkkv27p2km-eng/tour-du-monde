// Fiche d'une étape : affiche du ciel, rendez-vous, durée modifiable (les dates et le budget suivent), carnets, budget.
import { h, icone, jourDe, dateCourte, dateSemaine, periode, pluriel, euros, majuscule, identifiant, borne } from '../util.js';
import { affiche, encres, nouvellesLunes } from '../ciel.js';
import { drapeau } from '../drapeaux.js';
import { tailleNom } from './voyage.js';

const ONGLETS = [['resume', 'Résumé'], ['afaire', 'À faire'], ['photo', 'Photo'], ['budget', 'Budget']];
const SAISONS = { ideale: 'Saison idéale', correcte: 'Saison correcte', mitigee: 'Saison mitigée' };
const choisi = new Map();   // onglet ouvert, par étape

function ligne(titre, sous, valeur) {
  return h('div', { class: 'rangee rangee-fixe' },
    h('div', { class: 'rangee-texte' }, h('span', { class: 'rangee-titre' }, titre), sous ? h('span', { class: 'rangee-sous' }, sous) : null),
    valeur != null ? h('span', { class: 'montant' }, valeur) : null);
}

function resume(ctx, x) {
  const e = x.e;
  const rdv = ctx.voyage.rendezVous.filter((r) => r.etape === e.id).map((r) => ({ ...r, jour: jourDe(r.date) })).sort((a, b) => a.jour - b.jour);
  const cartes = rdv.map((r) => {
    const dedans = r.jour >= x.arr && r.jour <= x.dep;
    const quand = r.fin ? majuscule(periode(r.jour, jourDe(r.fin))) : majuscule(dateSemaine(r.jour));
    const ou = [r.lieu, r.detail].filter(Boolean).join(', ');
    return h('div', { class: 'carte-sombre' },
      h('span', { class: 'carte-label' }, r.genre === 'fete' ? 'Rendez-vous' : 'Rendez-vous du ciel'),
      h('span', { class: 'carte-titre' }, r.titre),
      h('span', { class: 'carte-texte' }, `${quand}.${ou ? ` ${ou}.` : ''}${r.approx ? ' Date à confirmer.' : ''}`),
      dedans ? null : h('span', { class: 'carte-alerte' }, icone('alerte', 18), `Hors de l'étape avec ces dates : tu y es ${periode(x.arr, x.dep)}.`));
  });
  const lunes = nouvellesLunes(x.arr, x.dep);
  const changer = (delta) => ctx.changer(() => { e.nuits = borne(e.nuits + delta, 0, 730); });
  return [
    ...cartes,
    h('div', { class: 'liste' },
      h('div', { class: 'rangee rangee-fixe' },
        h('span', { class: 'rangee-titre' }, 'Durée du séjour'),
        h('div', { class: 'pas' },
          h('button', { class: 'rond rond-contour', type: 'button', 'aria-label': 'Retirer une nuit', disabled: e.nuits <= 0, onclick: () => changer(-1) }, icone('moins', 20, 2)),
          h('span', { class: 'pas-valeur', 'aria-live': 'polite' }, pluriel(e.nuits, 'nuit', 'nuits')),
          h('button', { class: 'rond rond-contour', type: 'button', 'aria-label': 'Ajouter une nuit', onclick: () => changer(1) }, icone('plus', 20, 2)))),
      lunes.length ? ligne('Nuits sans lune', 'Les plus noires pour le ciel', `${lunes.length > 1 ? 'vers les' : 'vers le'} ${lunes.map((j) => dateCourte(j)).join(' et ')}`) : null,
      ligne('Arrivée', e.arrivee.libelle || 'Trajet à préciser', euros(e.arrivee.cout)),
      ligne('Sur place', `${euros(e.parJour)} par jour${x.extras ? `, ${euros(x.extras)} en plus` : ''}`, euros(x.surPlace)),
      e.deplacements ? ligne('Déplacements sur place', null, euros(e.deplacements)) : null,
      e.saison ? ligne(SAISONS[e.saison], e.noteSaison || null, null) : null),
  ];
}

// Carnet à cocher (choses à faire, idées de photos) : ce que tu notes ici reste dans ton voyage.
function carnet(ctx, e, champ, invite, vide) {
  const idSaisie = `saisie-${champ}`;
  const saisie = h('input', { class: 'champ', id: idSaisie, type: 'text', maxlength: 240, placeholder: invite, 'aria-label': invite, enterkeyhint: 'done', autocomplete: 'off' });
  const ajouter = () => {
    const t = saisie.value.trim();
    if (!t) { saisie.focus(); return; }
    ctx.changer(() => { e[champ].push({ id: identifiant(), texte: t, fait: false }); });
    requestAnimationFrame(() => document.getElementById(idSaisie)?.focus());
  };
  saisie.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ajouter(); } });
  return [
    h('div', { class: 'ajout' }, saisie, h('button', { class: 'rond rond-plein', type: 'button', 'aria-label': 'Ajouter', onclick: ajouter }, icone('plus', 22, 2))),
    e[champ].length
      ? h('div', { class: 'liste' }, e[champ].map((n) => h('div', { class: 'rangee rangee-fixe' },
        h('label', { class: 'coche' },
          h('input', { type: 'checkbox', checked: n.fait, onchange: () => ctx.changer(() => { n.fait = !n.fait; }) }),
          h('span', { class: 'coche-case' }, icone('coche', 16, 2.6)),
          h('span', { class: n.fait ? 'coche-texte fait' : 'coche-texte' }, n.texte)),
        h('button', { class: 'rond rond-nu', type: 'button', 'aria-label': `Supprimer « ${n.texte} »`, onclick: () => ctx.changer(() => { e[champ] = e[champ].filter((y) => y.id !== n.id); }) }, icone('corbeille', 20)))))
      : h('p', { class: 'vide' }, vide),
  ];
}

function budget(ctx, x) {
  const e = x.e;
  const saisie = (libelle, valeur, appliquer, sous) => {
    const champ = h('input', { class: 'champ champ-nombre', type: 'number', inputmode: 'numeric', min: 0, step: 1, value: valeur, 'aria-label': libelle });
    champ.addEventListener('change', () => ctx.changer(() => appliquer(Math.round(borne(parseFloat(champ.value) || 0, 0, 1e6)))));
    return h('div', { class: 'rangee rangee-fixe' },
      h('div', { class: 'rangee-texte' }, h('span', { class: 'rangee-titre' }, libelle), sous ? h('span', { class: 'rangee-sous' }, sous) : null),
      h('div', { class: 'champ-euro' }, champ, h('span', {}, '€')));
  };
  return [
    h('div', { class: 'liste' },
      saisie('Budget par jour', e.parJour, (n) => { e.parJour = n; }, `${pluriel(e.nuits, 'nuit', 'nuits')}, soit ${euros(x.sejour)}`),
      e.extras.map((extra) => saisie(extra.libelle, extra.montant, (n) => { extra.montant = n; })),
      saisie('Arrivée', e.arrivee.cout, (n) => { e.arrivee.cout = n; }, e.arrivee.libelle || null),
      saisie('Déplacements sur place', e.deplacements, (n) => { e.deplacements = n; })),
    h('div', { class: 'total' }, h('span', {}, "Total de l'étape"), h('span', { class: 'total-montant' }, euros(x.total))),
    h('p', { class: 'vide' }, `Sur place ${euros(x.surPlace)}, transports ${euros(x.transports)}. Le total du voyage se met à jour dans Budget.`),
  ];
}

export function vueEtape(ctx, id) {
  const c = ctx.calcul, x = c.parId(id);
  if (!x) {
    return h('div', { class: 'vue vue-simple' }, h('h1', {}, 'Étape introuvable'),
      h('p', { class: 'gris' }, "Cette étape n'existe pas dans ton voyage."), h('a', { class: 'bouton', href: '#/' }, 'Revenir au voyage'));
  }
  const e = x.e, encre = encres(e.ciel), onglet = choisi.get(id) || 'resume';
  const avant = c.etapes[x.i - 1], apres = c.etapes[x.i + 1];
  const contenu = onglet === 'afaire' ? carnet(ctx, e, 'aFaire', 'Ajouter une chose à faire', 'Rien de noté pour cette étape. Ajoute ce que tu ne veux pas manquer.')
    : onglet === 'photo' ? carnet(ctx, e, 'photo', 'Ajouter une idée de photo', 'Aucune idée de photo notée pour cette étape.')
      : onglet === 'budget' ? budget(ctx, x) : resume(ctx, x);

  return h('div', { class: 'vue vue-etape' },
    h('section', { class: 'hero hero-etape' },
      affiche(e.ciel),
      h('div', { class: 'hero-haut', style: { color: encre.haut } },
        h('a', { class: 'rond rond-blanc', href: '#/', 'aria-label': 'Retour au voyage' }, icone('retour', 22, 2)),
        h('span', { class: 'fort' }, `Étape ${x.i + 1} sur ${c.etapes.length}`)),
      h('div', { class: 'hero-bas', style: { color: encre.bas } },
        h('div', { class: 'hero-nom' }, h('h1', { style: { fontSize: tailleNom(e.pays, 40, 96) } }, e.pays), drapeau(e.drapeau, 36, 'blanc')),
        h('span', { class: 'hero-dates' }, `${majuscule(periode(x.arr, x.dep))}, ${pluriel(e.nuits, 'nuit', 'nuits')}`))),
    h('div', { class: 'corps' },
      h('div', { class: 'onglets', role: 'tablist', 'aria-label': "Parties de l'étape" },
        ONGLETS.map(([cle, nom]) => h('button', {
          class: cle === onglet ? 'pilule pilule-active' : 'pilule', type: 'button', role: 'tab', 'aria-selected': cle === onglet ? 'true' : 'false',
          onclick: () => { choisi.set(id, cle); ctx.redessiner(); },
        }, nom))),
      h('div', { class: 'bloc', role: 'tabpanel' }, contenu),
      h('div', { class: 'voisines' },
        avant ? h('a', { class: 'voisine', href: `#/etape/${avant.e.id}` }, icone('retour', 18, 2), h('span', {}, avant.e.pays)) : h('span', {}),
        apres ? h('a', { class: 'voisine voisine-suite', href: `#/etape/${apres.e.id}` }, h('span', {}, apres.e.pays), icone('suite', 18, 2)) : h('span', {}))));
}
