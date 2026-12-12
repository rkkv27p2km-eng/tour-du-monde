// Sacoche : la liste des papiers (tout le voyage, par pays), leurs échéances tirées du calendrier,
// et les scans, chiffrés par un code et gardés sur ce téléphone.
import { h, icone, jourDe, dateCourte, dateLongue, moisAn, plusMois, pluriel, identifiant, estIso, nombre } from '../util.js';
import { drapeau } from '../drapeaux.js';
import * as coffre from '../coffre.js';

const POIDS_MAX = 20 * 1024 * 1024;
const suivi = (v, id) => (v.suivi.papiers[id] ||= { pret: false, expire: '', note: '', scans: [] });
const pret = (s) => s.pret || s.scans.length > 0;
const poids = (o) => (o > 1048576 ? `${(o / 1048576).toFixed(1).replace('.', ',')} Mo` : `${nombre(Math.max(1, o / 1024))} Ko`);

// Jusqu'à quand un papier doit rester valable, et la phrase qui le dit.
function exigence(ctx, p) {
  const c = ctx.calcul;
  if (p.regle === 'retour+6mois') { const j = plusMois(c.fin, 6); return { jour: j, texte: `Valable au moins jusqu'en ${moisAn(j)}`, pourquoi: `Six mois après ton retour du ${dateLongue(c.fin, true)}.` }; }
  const x = p.etape ? c.parId(p.etape) : null;
  if (x) return { jour: x.dep, texte: `À obtenir avant le ${dateLongue(x.arr)}`, pourquoi: `Tu arrives le ${dateLongue(x.arr)} et repars le ${dateLongue(x.dep)}.` };
  return { jour: c.fin, texte: '', pourquoi: `Doit couvrir tout le voyage, jusqu'au ${dateLongue(c.fin, true)}.` };
}
function verdict(ctx, p, s) {
  if (!s.expire) return null;
  const besoin = exigence(ctx, p).jour, fin = jourDe(s.expire);
  return fin >= besoin ? { bon: true, texte: `Expire le ${dateLongue(fin, true)} : c'est bon.` } : { bon: false, texte: `Expire le ${dateLongue(fin, true)} : trop tôt, à refaire avant le départ.` };
}

function rangee(ctx, p) {
  const v = ctx.voyage, s = suivi(v, p.id), x = p.etape ? ctx.calcul.parId(p.etape) : null;
  const ok = pret(s), alerte = verdict(ctx, p, s);
  const sous = s.scans.length ? pluriel(s.scans.length, 'scan ajouté', 'scans ajoutés') : x ? `${x.e.pays}, avant le ${dateCourte(x.arr)}` : p.detail;
  return h('a', { class: 'rangee', href: `#/sacoche/${p.id}` },
    x ? drapeau(x.e.drapeau, 40) : h('span', { class: ok ? 'etat etat-pret' : 'etat' }, ok ? icone('coche', 20, 2.2) : null),
    h('div', { class: 'rangee-texte' }, h('span', { class: 'rangee-titre' }, p.nom),
      h('span', { class: alerte && !alerte.bon ? 'rangee-sous alerte' : 'rangee-sous' }, alerte && !alerte.bon ? 'Expire trop tôt' : sous)),
    h('span', { class: ok ? 'statut gris' : 'statut fort' }, ok ? (s.scans.length ? 'Ouvrir' : 'Prêt') : x ? 'À demander' : 'Ajouter'));
}

function boutonCoffre(ctx) {
  if (coffre.ouvert()) return h('button', { class: 'rond rond-contour', type: 'button', 'aria-label': 'Verrouiller la sacoche', onclick: () => { coffre.verrouiller(); ctx.toast('Sacoche verrouillée.'); ctx.redessiner(); } }, icone('ouvert'));
  return h('button', { class: 'rond rond-plein', type: 'button', 'aria-label': coffre.existe() ? 'Déverrouiller la sacoche' : 'Choisir le code de la sacoche', onclick: () => ctx.avecCoffre().then((ok) => ok && ctx.redessiner()) }, icone('cadenas'));
}

function nouveauPapier(ctx) {
  const nom = h('input', { class: 'champ', type: 'text', maxlength: 80, placeholder: 'Permis de conduire, billet…', id: 'papier-nom', autocomplete: 'off' });
  const detail = h('input', { class: 'champ', type: 'text', maxlength: 200, placeholder: 'Facultatif', id: 'papier-detail', autocomplete: 'off' });
  const portee = h('select', { class: 'champ', id: 'papier-portee' }, h('option', { value: '' }, 'Tout le voyage'), ctx.voyage.etapes.map((e) => h('option', { value: e.id }, e.pays)));
  const f = ctx.feuille('Nouveau papier', h('form', { class: 'formulaire', onsubmit: (ev) => {
    ev.preventDefault();
    if (!nom.value.trim()) { nom.focus(); return; }
    const id = `papier-${identifiant()}`;
    ctx.changer((v) => { v.papiers.push({ id, nom: nom.value.trim().slice(0, 80), detail: detail.value.trim().slice(0, 200), etape: portee.value, regle: '' }); suivi(v, id); });
    f.fermer();
  } },
  h('label', { for: 'papier-nom' }, 'Nom du papier'), nom,
  h('label', { for: 'papier-detail' }, 'Précision'), detail,
  h('label', { for: 'papier-portee' }, 'Pour'), portee,
  h('button', { class: 'bouton', type: 'submit' }, 'Ajouter ce papier')));
  nom.focus();
}

export function vueSacoche(ctx) {
  const v = ctx.voyage, c = ctx.calcul;
  const prets = v.papiers.filter((p) => pret(suivi(v, p.id))).length;
  const passeport = v.papiers.find((p) => p.regle === 'retour+6mois');
  const general = v.papiers.filter((p) => !p.etape || !c.parId(p.etape));
  const parPays = c.etapes.flatMap((x) => v.papiers.filter((p) => p.etape === x.e.id));
  let carte = null;
  if (passeport) {
    const ex = exigence(ctx, passeport), s = suivi(v, passeport.id), a = verdict(ctx, passeport, s);
    carte = h('a', { class: a && !a.bon ? 'carte-papier carte-alerte-fond' : 'carte-papier', href: `#/sacoche/${passeport.id}` },
      h('span', { class: 'carte-label' }, passeport.nom), h('span', { class: 'carte-titre' }, ex.texte),
      h('span', { class: 'carte-texte' }, a ? a.texte : `${ex.pourquoi} Ajoute la date du tien pour être alerté.`));
  }
  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' },
      h('div', {}, h('h1', {}, 'Sacoche'), h('p', { class: 'gris' }, 'Sur ce téléphone, sans réseau')),
      h('div', { class: 'groupe' },
        h('button', { class: 'rond rond-contour', type: 'button', 'aria-label': 'Ajouter un papier', onclick: () => nouveauPapier(ctx) }, icone('plus', 22, 2)),
        boutonCoffre(ctx))),
    v.papiers.length ? h('p', { class: 'compte' }, `${pluriel(prets, 'papier prêt', 'papiers prêts')} sur ${v.papiers.length}`) : null,
    carte,
    general.length ? h('section', { class: 'bloc' }, h('h2', {}, 'Pour tout le voyage'), h('div', { class: 'liste' }, general.map((p) => rangee(ctx, p)))) : null,
    parPays.length ? h('section', { class: 'bloc' }, h('h2', {}, 'Par pays'), h('div', { class: 'liste' }, parPays.map((p) => rangee(ctx, p)))) : null,
    v.papiers.length ? null : h('p', { class: 'vide' }, 'Aucun papier pour ce voyage. Ajoute le premier avec le bouton plus.'),
    h('p', { class: 'pied gris' }, "Les scans sont chiffrés par ton code et ne quittent pas ce téléphone. C'est une copie de voyage : garde les originaux ailleurs."));
}

/* ---------- Un papier ---------- */
async function montrer(ctx, id) {
  let fichier;
  try { fichier = await coffre.retirer(id); } catch { fichier = null; }
  if (!fichier) { ctx.toast("Ce scan n'est plus lisible."); return; }
  const url = URL.createObjectURL(fichier);
  const partager = async () => {
    try {
      if (navigator.canShare && navigator.canShare({ files: [fichier] })) await navigator.share({ files: [fichier], title: fichier.name });
      else { const a = h('a', { href: url, download: fichier.name }); document.body.append(a); a.click(); a.remove(); }
    } catch { /* partage annulé */ }
  };
  const image = fichier.type.startsWith('image/');
  const vue = h('div', { class: 'visionneuse', role: 'dialog', 'aria-modal': 'true', 'aria-label': fichier.name },
    h('div', { class: 'visionneuse-barre' },
      h('button', { class: 'rond rond-blanc', type: 'button', 'aria-label': 'Fermer', onclick: () => { vue.remove(); URL.revokeObjectURL(url); } }, icone('fermer', 22, 2)),
      h('span', { class: 'visionneuse-nom' }, fichier.name),
      h('button', { class: 'rond rond-blanc', type: 'button', 'aria-label': 'Ouvrir dans une autre appli', onclick: partager }, icone('partage', 22, 2))),
    image
      ? h('div', { class: 'visionneuse-zone' }, h('img', { src: url, alt: fichier.name, onclick: (ev) => ev.currentTarget.classList.toggle('agrandi') }))
      : h('div', { class: 'visionneuse-zone visionneuse-fichier' }, h('p', {}, "Ce fichier s'ouvre avec la visionneuse du téléphone."), h('button', { class: 'bouton bouton-clair', type: 'button', onclick: partager }, 'Ouvrir le fichier')));
  document.body.append(vue);
}

export function vuePapier(ctx, id) {
  const v = ctx.voyage, p = v.papiers.find((y) => y.id === id);
  if (!p) return h('div', { class: 'vue vue-simple' }, h('h1', {}, 'Papier introuvable'), h('a', { class: 'bouton', href: '#/sacoche' }, 'Revenir à la sacoche'));
  const s = suivi(v, id), ex = exigence(ctx, p), a = verdict(ctx, p, s), x = p.etape ? ctx.calcul.parId(p.etape) : null;

  const date = h('input', { class: 'champ', id: 'papier-expire', type: 'date', value: s.expire });
  date.addEventListener('change', () => ctx.changer(() => { s.expire = estIso(date.value) ? date.value : ''; }));
  const note = h('textarea', { class: 'champ', id: 'papier-note', rows: 3, maxlength: 600, placeholder: 'Numéro de dossier, contact, où est rangé l’original…' }, s.note);
  note.addEventListener('change', () => ctx.changer(() => { s.note = note.value.slice(0, 600); }));

  // Scans : la liste des noms n'est lisible qu'une fois le coffre ouvert.
  const zone = h('div', { class: 'liste' });
  if (!coffre.disponible()) zone.append(h('p', { class: 'vide' }, "Le chiffrement n'est pas disponible dans ce navigateur : ouvre l'appli depuis son adresse en https."));
  else if (!coffre.ouvert()) {
    zone.append(h('p', { class: 'vide' }, s.scans.length ? `${pluriel(s.scans.length, 'scan rangé', 'scans rangés')} ici, sous clé.` : 'Aucun scan pour ce papier.'),
      h('button', { class: 'bouton', type: 'button', onclick: () => ctx.avecCoffre().then((ok) => ok && ctx.redessiner()) }, coffre.existe() ? 'Déverrouiller la sacoche' : 'Choisir un code pour ranger des scans'));
  } else {
    for (const sid of s.scans) {
      const nom = h('span', { class: 'rangee-titre' }, 'Scan'), sous = h('span', { class: 'rangee-sous' }, '');
      coffre.decrire(sid).then((m) => { if (m) { nom.textContent = m.nom; sous.textContent = `${poids(m.taille)}, ajouté le ${dateLongue(jourDe(m.ajout), true)}`; } else sous.textContent = 'Illisible'; }).catch(() => { sous.textContent = 'Illisible'; });
      zone.append(h('div', { class: 'rangee rangee-fixe' },
        h('button', { class: 'rangee-bouton', type: 'button', onclick: () => montrer(ctx, sid) }, h('div', { class: 'rangee-texte' }, nom, sous)),
        h('button', { class: 'rond rond-nu', type: 'button', 'aria-label': 'Supprimer ce scan', onclick: async () => {
          if (!(await ctx.confirmer('Supprimer ce scan du téléphone ?', 'Supprimer'))) return;
          await coffre.jeter(sid);
          ctx.changer(() => { s.scans = s.scans.filter((y) => y !== sid); });
        } }, icone('corbeille', 20))));
    }
    const choix = h('input', { class: 'cache', type: 'file', accept: 'image/*,application/pdf', multiple: true, id: 'papier-scan' });
    choix.addEventListener('change', async () => {
      const fichiers = Array.from(choix.files || []);
      let ranges = 0;
      for (const f of fichiers) {
        if (f.size > POIDS_MAX) { ctx.toast(`« ${f.name} » dépasse 20 Mo : non rangé.`); continue; }
        try { const sid = await coffre.deposer(f); s.scans.push(sid); ranges += 1; } catch { ctx.toast("Le rangement a échoué : la mémoire du téléphone est peut-être pleine."); }
      }
      if (ranges) { ctx.changer(() => {}); ctx.toast(`${pluriel(ranges, 'scan rangé', 'scans rangés')} sous clé.`); }
    });
    zone.append(choix, h('label', { class: 'bouton', for: 'papier-scan' }, 'Ajouter un scan ou une photo'));
  }

  return h('div', { class: 'vue vue-page' },
    h('header', { class: 'page-tete' },
      h('a', { class: 'rond rond-contour', href: '#/sacoche', 'aria-label': 'Retour à la sacoche' }, icone('retour', 22, 2)),
      boutonCoffre(ctx)),
    h('div', { class: 'titre-papier' }, x ? drapeau(x.e.drapeau, 40) : null, h('div', {}, h('h1', {}, p.nom), p.detail && !p.regle ? h('p', { class: 'gris' }, p.detail) : null)),
    h('p', { class: 'gris' }, [ex.texte, ex.pourquoi].filter(Boolean).join('. ')),
    h('label', { class: 'bascule' },
      h('input', { type: 'checkbox', checked: s.pret, onchange: () => ctx.changer(() => { s.pret = !s.pret; }) }),
      h('span', { class: 'bascule-piste' }), h('span', {}, "J'ai ce papier, il est prêt")),
    h('section', { class: 'bloc' },
      h('label', { class: 'etiquette', for: 'papier-expire' }, "Date d'expiration (facultatif)"), date,
      a ? h('p', { class: a.bon ? 'verdict' : 'verdict alerte' }, a.bon ? null : icone('alerte', 18), a.texte) : null),
    h('section', { class: 'bloc' }, h('label', { class: 'etiquette', for: 'papier-note' }, 'Note'), note),
    h('section', { class: 'bloc' }, h('h2', {}, 'Scans'), zone),
    h('button', { class: 'bouton bouton-danger', type: 'button', onclick: async () => {
      if (!(await ctx.confirmer(`Retirer « ${p.nom} » de la sacoche, avec ses scans ?`, 'Retirer'))) return;
      for (const sid of s.scans) await coffre.jeter(sid);
      ctx.changer((w) => { w.papiers = w.papiers.filter((y) => y.id !== id); delete w.suivi.papiers[id]; });
      ctx.aller('#/sacoche');
    } }, 'Retirer ce papier'));
}
