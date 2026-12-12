// Données : rangement sur le téléphone (IndexedDB), contrôle d'un voyage importé, calcul des dates et du budget.
// Rien ici n'envoie quoi que ce soit sur le réseau.
import { jourDe, isoDe, aujourdHui, estIso, estCouleur, identifiant, borne } from './util.js';
import { cielValide } from './ciel.js';

/* ---------- Rangement local ---------- */
const BASE = 'douze-ciels';
const MAGASINS = ['reglages', 'scans'];
let ouverture = null;
const memoire = { reglages: new Map(), scans: new Map() };   // secours si IndexedDB est indisponible (navigation privée)
export let rangementDurable = true;

function base() {
  if (!ouverture) {
    ouverture = new Promise((ok, ko) => {
      let r;
      try { r = indexedDB.open(BASE, 1); } catch (e) { ko(e); return; }
      r.onupgradeneeded = () => MAGASINS.forEach((m) => r.result.objectStoreNames.contains(m) || r.result.createObjectStore(m));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
      r.onblocked = () => ko(new Error('base occupée'));
    }).catch((e) => { rangementDurable = false; throw e; });
  }
  return ouverture;
}
function requete(magasin, mode, action) {
  return base().then((b) => new Promise((ok, ko) => {
    const tx = b.transaction(magasin, mode);
    const r = action(tx.objectStore(magasin));
    tx.oncomplete = () => ok(r ? r.result : undefined);
    tx.onerror = tx.onabort = () => ko(tx.error || new Error('écriture refusée'));
  }));
}
export const lire = (magasin, cle) => requete(magasin, 'readonly', (s) => s.get(cle)).catch(() => memoire[magasin].get(cle));
export const ecrire = (magasin, cle, valeur) => requete(magasin, 'readwrite', (s) => s.put(valeur, cle)).catch(() => { memoire[magasin].set(cle, valeur); });
export const effacer = (magasin, cle) => requete(magasin, 'readwrite', (s) => s.delete(cle)).catch(() => { memoire[magasin].delete(cle); });
export const cles = (magasin) => requete(magasin, 'readonly', (s) => s.getAllKeys()).catch(() => [...memoire[magasin].keys()]);
export const vider = (magasin) => requete(magasin, 'readwrite', (s) => s.clear()).catch(() => {}).then(() => { memoire[magasin].clear(); });
export async function toutEffacer() {
  for (const m of MAGASINS) { memoire[m].clear(); await requete(m, 'readwrite', (s) => s.clear()).catch(() => {}); }
}

/* ---------- Contrôle d'un voyage importé ---------- */
const texte = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const nb = (v, min, max, defaut = 0) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? borne(n, min, max) : defaut; };
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const SAISONS = ['ideale', 'correcte', 'mitigee'];
const GENRES = ['eclipse', 'lune', 'fete', 'autre'];

function montants(v, max) {
  return liste(v, max).map((x) => ({ libelle: texte(objet(x).libelle, 80), montant: Math.round(nb(objet(x).montant, 0, 1e6)) })).filter((x) => x.libelle);
}
function lieu(v) {
  const o = objet(v), lat = nb(o.lat, -90, 90, NaN), lon = nb(o.lon, -180, 180, NaN);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { nom: texte(o.nom, 60), lat, lon } : null;
}
function trajet(v) {
  const o = objet(v);
  return { libelle: texte(o.libelle, 120), mode: texte(o.mode, 20), cout: Math.round(nb(o.cout, 0, 1e6)) };
}
function notes(v) {
  return liste(v, 80).map((x) => ({ id: texte(objet(x).id, 24) || identifiant(), texte: texte(objet(x).texte, 240), fait: objet(x).fait === true })).filter((x) => x.texte);
}
function ciel(v) {
  if (!cielValide(v)) return null;
  const a = objet(v.astre);
  const astre = estCouleur(a.couleur) ? {
    type: a.type === 'anneau' ? 'anneau' : 'disque', couleur: a.couleur, fond: estCouleur(a.fond) ? a.fond : undefined,
    x: nb(a.x, 0, 1, 0.7), y: nb(a.y, 0, 1, 0.3), taille: nb(a.taille, 0.02, 0.6, 0.2), ancre: a.ancre === 'bas' ? 'bas' : 'centre',
  } : null;
  return { bandes: v.bandes.map((b) => [b[0], nb(b[1], 1, 100, 10)]), astre };
}

// Rend un voyage propre, ou lève une erreur dont le message peut être montré tel quel.
export function assainir(brut) {
  const o = objet(brut);
  if (o.format !== 'douze-ciels') throw new Error("Ce fichier n'est pas un voyage Douze ciels.");
  if (!estIso(o.depart)) throw new Error('La date de départ du fichier est illisible.');
  const ids = new Set();
  const unique = (v, prefixe) => {
    let id = texte(v, 40).toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!id || ids.has(id)) id = `${prefixe}-${identifiant()}`;
    ids.add(id);
    return id;
  };
  const etapes = liste(o.etapes, 60).map((x) => {
    const e = objet(x);
    return {
      id: unique(e.id, 'etape'), pays: texte(e.pays, 60) || 'Étape', drapeau: texte(e.drapeau, 8).toUpperCase(),
      nuits: Math.round(nb(e.nuits, 0, 730)), parJour: Math.round(nb(e.parJour, 0, 100000)), extras: montants(e.extras, 12),
      arrivee: trajet(e.arrivee), deplacements: Math.round(nb(e.deplacements, 0, 1e6)),
      saison: SAISONS.includes(e.saison) ? e.saison : '', noteSaison: texte(e.noteSaison, 160),
      lieu: lieu(e.lieu), ciel: ciel(e.ciel), aFaire: notes(e.aFaire), photo: notes(e.photo),
    };
  });
  if (!etapes.length) throw new Error('Ce voyage ne contient aucune étape.');
  const idEtape = (v) => (etapes.some((e) => e.id === v) ? v : '');
  const rendezVous = liste(o.rendezVous, 120).map((x) => {
    const r = objet(x);
    if (!estIso(r.date)) return null;
    return {
      id: texte(r.id, 24) || identifiant(), date: r.date, fin: estIso(r.fin) && r.fin >= r.date ? r.fin : '',
      titre: texte(r.titre, 80), lieu: texte(r.lieu, 80), detail: texte(r.detail, 200), etape: idEtape(r.etape),
      genre: GENRES.includes(r.genre) ? r.genre : 'autre', approx: r.approx === true,
    };
  }).filter((r) => r && r.titre);
  const idsPapiers = new Set();
  const papiers = liste(o.papiers, 80).map((x) => {
    const p = objet(x);
    let id = texte(p.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!id || idsPapiers.has(id)) id = `papier-${identifiant()}`;
    idsPapiers.add(id);
    return { id, nom: texte(p.nom, 80), detail: texte(p.detail, 200), etape: idEtape(p.etape), regle: p.regle === 'retour+6mois' ? 'retour+6mois' : '' };
  }).filter((p) => p.nom);
  const suiviBrut = objet(objet(o.suivi).papiers), suivi = { papiers: {} };
  for (const p of papiers) {
    const s = objet(suiviBrut[p.id]);
    suivi.papiers[p.id] = {
      pret: s.pret === true, expire: estIso(s.expire) ? s.expire : '', note: texte(s.note, 600),
      scans: liste(s.scans, 30).map((x) => texte(x, 24)).filter(Boolean),
    };
  }
  return {
    format: 'douze-ciels', version: 1, titre: texte(o.titre, 80) || 'Mon voyage', depart: o.depart,
    plafond: o.plafond == null ? null : Math.round(nb(o.plafond, 0, 1e7)), origine: lieu(o.origine),
    frais: montants(o.frais, 20), retour: o.retour ? trajet(o.retour) : null,
    etapes, rendezVous, papiers, suivi,
  };
}

/* ---------- Calcul : dates en cascade et budget ---------- */
const somme = (t) => t.reduce((s, x) => s + (x.montant || 0), 0);

export function calculer(v) {
  const depart = jourDe(v.depart);
  let curseur = depart;
  const etapes = v.etapes.map((e, i) => {
    const arr = curseur, dep = arr + e.nuits;
    curseur = dep;
    const sejour = e.nuits * e.parJour, extras = somme(e.extras);
    const surPlace = sejour + extras, transports = e.arrivee.cout + e.deplacements;
    return { e, i, arr, dep, sejour, extras, surPlace, transports, total: surPlace + transports };
  });
  const surPlace = etapes.reduce((s, x) => s + x.surPlace, 0);
  const transports = etapes.reduce((s, x) => s + x.transports, 0) + (v.retour ? v.retour.cout : 0);
  const frais = somme(v.frais);
  const jour = aujourdHui();
  const enCours = etapes.find((x) => jour >= x.arr && jour < x.dep) || null;
  return {
    depart, fin: curseur, jours: curseur - depart, etapes, surPlace, transports, frais, total: surPlace + transports + frais,
    jour, enCours, avant: jour < depart, apres: jour >= curseur,
    parId: (id) => etapes.find((x) => x.e.id === id) || null,
  };
}

/* ---------- Voyage d'exemple (générique, sans rapport avec un voyage réel) ---------- */
export function exemple() {
  return assainir({
    format: 'douze-ciels', version: 1, titre: "Voyage d'exemple", depart: isoDe(aujourdHui() + 45), plafond: 5500,
    origine: { nom: 'Paris', lat: 48.86, lon: 2.35 },
    frais: [{ libelle: 'Visas et taxes', montant: 60 }],
    retour: { libelle: 'Vol retour', mode: 'avion', cout: 700 },
    etapes: [
      { id: 'islande', pays: 'Islande', drapeau: 'IS', nuits: 8, parJour: 110, arrivee: { libelle: 'Vol aller', mode: 'avion', cout: 180 }, deplacements: 150,
        saison: 'correcte', noteSaison: 'Nuits longues, aurores possibles', lieu: { nom: 'Reykjavik', lat: 64.15, lon: -21.94 },
        ciel: { bandes: [['#0B1E3F', 55], ['#3FD0A0', 8], ['#DDE6EE', 37]], astre: { type: 'disque', couleur: '#E8EEF5', x: 0.26, y: 0.38, taille: 0.1 } } },
      { id: 'japon', pays: 'Japon', drapeau: 'JP', nuits: 14, parJour: 80, arrivee: { libelle: 'Vol long-courrier', mode: 'avion', cout: 620 },
        saison: 'ideale', lieu: { nom: 'Tokyo', lat: 35.68, lon: 139.69 },
        ciel: { bandes: [['#FBE4D8', 50], ['#F2A7A0', 20], ['#3A3F5C', 30]], astre: { type: 'disque', couleur: '#D93A4A', x: 0.5, y: 0.42, taille: 0.24 } } },
      { id: 'perou', pays: 'Pérou', drapeau: 'PE', nuits: 12, parJour: 45, extras: [{ libelle: 'Entrée du site', montant: 60 }], arrivee: { libelle: 'Vol transpacifique', mode: 'avion', cout: 780 },
        saison: 'mitigee', noteSaison: 'Saison des pluies en altitude', lieu: { nom: 'Cuzco', lat: -13.53, lon: -71.97 },
        ciel: { bandes: [['#2F6FB5', 45], ['#C9A27C', 25], ['#6B4A3A', 30]], astre: { type: 'disque', couleur: '#FFF2C4', x: 0.74, y: 0.4, taille: 0.14 } } },
    ],
    papiers: [
      { id: 'passeport', nom: 'Passeport', detail: 'Valable au moins six mois après le retour', regle: 'retour+6mois' },
      { id: 'assurance', nom: 'Assurance voyage', detail: "Attestation et numéro d'assistance" },
    ],
  });
}

/* ---------- État enregistré ---------- */
export async function chargerVoyage() {
  const brut = await lire('reglages', 'voyage');
  if (!brut) return null;
  try { return assainir(brut); } catch { return null; }
}
export const enregistrerVoyage = (v) => ecrire('reglages', 'voyage', v);
