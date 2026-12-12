// Lien personnel : le voyage tient tout entier dans le lien, après le « # ».
// Cette partie d'une adresse n'est jamais envoyée au serveur : rien du voyage ne passe par le site, rien n'y est déposé.
// Le voyage (sans l'état des papiers ni les scans) est compressé, puis écrit en blocs de lettres et de chiffres séparés
// par des points. Chaque bloc porte son propre contrôle, et douze blocs de secours (code de Reed-Solomon à matrice de
// Cauchy) permettent de réparer un lien recopié avec des fautes : jusqu'à douze blocs faux ou perdus, où qu'ils soient.
// Ce module ne touche ni à la page ni au rangement : il sert aussi à l'outil outils/faire-lien.mjs.

const SIGNES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';   // rien d'autre : aucun signe qu'une messagerie pourrait transformer
const BASE = 62n;
const TAILLE = 12;       // octets par bloc
const LARGEUR = 17;      // signes par bloc (62^17 dépasse 2^96)
const SECOURS = 12;      // blocs de secours par groupe : autant de blocs faux ou perdus réparables, où qu'ils soient
const GROUPE = 256 - SECOURS;   // blocs de données par groupe, au plus (le calcul se fait sur des octets : 256 valeurs)
const MARQUE = 'v1';
const ENTETE = 0xFFFF;   // numéro donné à l'en-tête dans son contrôle
const FENETRES = [8, 0, 1, 3];   // jusqu'où chercher la vraie place d'un bloc quand des blocs manquent ou sont répétés
const FORMATS = [[1, 'deflate-raw'], [2, 'deflate']];   // 0 : non compressé
const enc = new TextEncoder(), dec = new TextDecoder();

// Erreur dont le message peut être montré tel quel au voyageur.
export class ErreurLien extends Error {}

/* ---------- Contrôles et écriture des blocs ---------- */
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(octets) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < octets.length; i++) c = TABLE[(c ^ octets[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// Deux signes de contrôle, calculés sur le numéro du bloc et son contenu : un bloc déplacé est reconnu comme faux.
function controle(numero, octets) {
  const t = new Uint8Array(octets.length + 2);
  t[0] = numero >> 8;
  t[1] = numero & 255;
  t.set(octets, 2);
  const v = crc32(t) % 3844;
  return SIGNES[Math.floor(v / 62)] + SIGNES[v % 62];
}
function ecrireBloc(octets, largeur) {
  let n = 0n;
  for (const o of octets) n = (n << 8n) | BigInt(o);
  let s = '';
  for (let i = 0; i < largeur; i++) { s = SIGNES[Number(n % BASE)] + s; n /= BASE; }
  return s;
}
function lireBloc(texte, taille) {
  let n = 0n;
  for (const c of texte) { const v = SIGNES.indexOf(c); if (v < 0) return null; n = n * BASE + BigInt(v); }
  if (n >> BigInt(8 * taille)) return null;
  const o = new Uint8Array(taille);
  for (let i = taille - 1; i >= 0; i--) { o[i] = Number(n & 255n); n >>= 8n; }
  return o;
}
const jeton = (numero, octets) => ecrireBloc(octets, LARGEUR) + controle(numero, octets);

/* ---------- En-tête : compression, longueur, contrôle du texte entier ---------- */
function ecrireEntete(format, longueur, crc) {
  const h = Uint8Array.of(format, longueur >> 8, longueur & 255, crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255);
  return MARQUE + ecrireBloc(h, 10) + controle(ENTETE, h);
}
function lireEntete(texte) {
  if (typeof texte !== 'string' || texte.length !== 14 || !texte.startsWith(MARQUE)) return null;
  const h = lireBloc(texte.slice(2, 12), 7);
  if (!h || controle(ENTETE, h) !== texte.slice(12)) return null;
  return { format: h[0], longueur: (h[1] << 8) | h[2], crc: ((h[3] << 24) | (h[4] << 16) | (h[5] << 8) | h[6]) >>> 0 };
}

async function passer(octets, flux) {
  return new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());
}

/* ---------- Blocs de secours : arithmétique sur les octets (corps fini à 256 éléments) ---------- */
const PUISSANCE = new Uint8Array(510), LOGARITHME = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { PUISSANCE[i] = PUISSANCE[i + 255] = x; LOGARITHME[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
const fois = (a, b) => (a && b ? PUISSANCE[LOGARITHME[a] + LOGARITHME[b]] : 0);
const inverse = (a) => PUISSANCE[255 - LOGARITHME[a]];
// Coefficient du bloc de secours j pour le bloc de données de rang p dans son groupe (matrice de Cauchy :
// n'importe quel choix de lignes et de colonnes donne un système qui se résout).
const coefficient = (j, p) => inverse(j ^ (SECOURS + p));
// Les blocs de données sont répartis en groupes entrelacés : le bloc i va dans le groupe i % g, au rang i / g.
const groupes = (n) => Math.max(1, Math.ceil(n / GROUPE));

function secours(blocs, n) {
  const g = groupes(n), tous = [];
  for (let groupe = 0; groupe < g; groupe++) {
    for (let j = 0; j < SECOURS; j++) {
      const x = new Uint8Array(TAILLE);
      for (let i = groupe, p = 0; i < n; i += g, p++) { const c = coefficient(j, p); for (let o = 0; o < TAILLE; o++) x[o] ^= fois(c, blocs[i][o]); }
      tous.push(x);
    }
  }
  return tous;
}

// Retrouve les blocs de données absents d'un groupe à partir de ses blocs de secours présents. Rend leur nombre, ou -1 si c'est impossible.
function reparer(blocs, n, groupe) {
  const g = groupes(n), rangs = [];
  for (let i = groupe; i < n; i += g) rangs.push(i);
  const absents = rangs.map((i, p) => (blocs[i] ? -1 : p)).filter((p) => p >= 0);
  if (!absents.length) return 0;
  const lignes = [];
  for (let j = 0; j < SECOURS && lignes.length < absents.length; j++) if (blocs[n + groupe * SECOURS + j]) lignes.push(j);
  if (lignes.length < absents.length) return -1;
  // Système : pour chaque bloc de secours retenu, sa valeur moins la part des blocs présents = la part des blocs absents.
  const e = absents.length;
  const A = lignes.map((j) => absents.map((p) => coefficient(j, p)));
  const B = lignes.map((j) => {
    const x = Uint8Array.from(blocs[n + groupe * SECOURS + j]);
    rangs.forEach((i, p) => { if (blocs[i]) { const c = coefficient(j, p); for (let o = 0; o < TAILLE; o++) x[o] ^= fois(c, blocs[i][o]); } });
    return x;
  });
  for (let col = 0; col < e; col++) {
    let pivot = col;
    while (pivot < e && !A[pivot][col]) pivot++;
    if (pivot === e) return -1;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [B[col], B[pivot]] = [B[pivot], B[col]];
    const inv = inverse(A[col][col]);
    for (let c = 0; c < e; c++) A[col][c] = fois(A[col][c], inv);
    for (let o = 0; o < TAILLE; o++) B[col][o] = fois(B[col][o], inv);
    for (let r = 0; r < e; r++) {
      const f = A[r][col];
      if (r === col || !f) continue;
      for (let c = 0; c < e; c++) A[r][c] ^= fois(f, A[col][c]);
      for (let o = 0; o < TAILLE; o++) B[r][o] ^= fois(f, B[col][o]);
    }
  }
  absents.forEach((p, k) => { blocs[rangs[p]] = B[k]; });
  return e;
}

function ecrireCharge(format, corps, crc) {
  const n = Math.ceil(corps.length / TAILLE);
  const blocs = [];
  for (let i = 0; i < n; i++) { const b = new Uint8Array(TAILLE); b.set(corps.subarray(i * TAILLE, (i + 1) * TAILLE)); blocs.push(b); }
  blocs.push(...secours(blocs, n));
  const entete = ecrireEntete(format, corps.length, crc);
  return [entete, ...blocs.map((b, i) => jeton(i, b)), entete].join('.');
}

/* ---------- Du voyage au lien, et retour ---------- */
// Le texte qui voyage : le voyage sans l'état des papiers (dates, notes, scans), qui ne quitte jamais le téléphone.
function texteDe(voyage) {
  const copie = { ...voyage };
  delete copie.suivi;
  return enc.encode(JSON.stringify(copie));
}
const hexa = (n) => n.toString(16).padStart(8, '0');

// Empreinte d'un voyage : deux voyages identiques (hors état des papiers) ont la même.
export const empreinteDe = (voyage) => hexa(crc32(texteDe(voyage)));

// Rend { charge, empreinte } : la charge est ce qui s'écrit dans l'adresse après « ?voyage= ».
export async function ecrireLien(voyage) {
  const clair = texteDe(voyage);
  let corps = clair, format = 0;
  if (typeof CompressionStream === 'function') {
    for (const [numero, nom] of FORMATS) {
      try {
        const serre = await passer(clair, new CompressionStream(nom));
        if (serre.length < clair.length) { corps = serre; format = numero; }
        break;
      } catch { /* ce format manque dans ce navigateur : on essaie le suivant */ }
    }
  }
  if (corps.length > 60000) throw new ErreurLien('Ce voyage est trop gros pour tenir dans un lien.');
  const crc = crc32(clair);
  return { charge: ecrireCharge(format, corps, crc), empreinte: hexa(crc) };
}

// Lit un lien collé ou reçu dans l'adresse : la charge seule, un lien entier, ou un message qui le contient.
// Rend { voyage (objet à contrôler ensuite), charge (remise au propre), empreinte, repares (blocs réparés) }.
export async function lireLien(texte) {
  let s = String(texte || '');
  const dans = /voyage=([0-9A-Za-z.%\s]+)/.exec(s);
  if (dans) s = dans[1];
  const jetons = s.replace(/%2E/gi, '.').replace(/[^0-9A-Za-z.]/g, '').split('.').filter(Boolean);
  const entete = [jetons[0], jetons[jetons.length - 1], ...jetons].map(lireEntete).find(Boolean);
  if (!entete) throw new ErreurLien("Ce n'est pas un lien de voyage, ou il lui manque le début et la fin.");

  const abime = new ErreurLien('Ce lien est trop abîmé pour être réparé. Il faut le redemander.');
  const n = Math.ceil(entete.longueur / TAILLE), total = n + groupes(n) * SECOURS;
  const nom = entete.format ? (FORMATS.find(([numero]) => numero === entete.format) || [])[1] : '';
  if (entete.format && !nom) throw abime;
  if (nom && typeof DecompressionStream !== 'function') throw new ErreurLien('Ce navigateur est trop ancien pour lire ce lien. Importe plutôt le fichier du voyage.');

  // Chaque bloc est rangé à la place que son contrôle confirme. S'il manque des blocs ou s'il y en a en double, la place
  // attendue est décalée : on cherche alors autour. Un bloc faux peut, rarement, être confirmé à une mauvaise place ;
  // le contrôle du texte entier le révèle, et l'on recommence en cherchant moins loin.
  const lus = jetons.filter((j) => !lireEntete(j)).map((j) => (j.length === LARGEUR + 2 ? { octets: lireBloc(j.slice(0, LARGEUR), TAILLE), c: j.slice(LARGEUR) } : { octets: null }));
  const colle = (b, i) => !!b && !!b.octets && i >= 0 && i < total && controle(i, b.octets) === b.c;
  let clair = null, utile = null, repares = 0;
  for (const fenetre of FENETRES) {
    const blocs = new Array(total).fill(null);
    let attendu = 0;
    lus.forEach((b, k) => {
      let place = -1;
      if (b.octets) {
        for (let pas = 0; pas <= 2 * fenetre && place < 0; pas++) { const i = attendu + (pas % 2 ? (pas + 1) / 2 : -pas / 2); if (colle(b, i)) place = i; }
        // Loin de la place attendue (une longue suite de blocs perdus) : on n'y croit que si le bloc suivant le confirme.
        if (place < 0 && fenetre) for (let i = 0; i < total && place < 0; i++) if (colle(b, i) && colle(lus[k + 1], i + 1)) place = i;
      }
      if (place < 0) { attendu++; return; }   // bloc illisible : il tenait une place
      if (!blocs[place]) blocs[place] = b.octets;
      attendu = place + 1;
    });
    repares = 0;
    let possible = true;
    for (let groupe = 0; groupe < groupes(n) && possible; groupe++) { const r = reparer(blocs, n, groupe); if (r < 0) possible = false; else repares += r; }
    if (!possible) continue;
    const corps = new Uint8Array(n * TAILLE);
    for (let i = 0; i < n; i++) corps.set(blocs[i], i * TAILLE);
    utile = corps.subarray(0, entete.longueur);
    let essai = utile;
    if (nom) { try { essai = await passer(utile, new DecompressionStream(nom)); } catch { continue; } }
    if (crc32(essai) === entete.crc) { clair = essai; break; }
  }
  if (!clair) throw abime;
  let voyage;
  try { voyage = JSON.parse(dec.decode(clair)); } catch { throw abime; }
  return { voyage, charge: ecrireCharge(entete.format, utile, entete.crc), empreinte: hexa(entete.crc), repares };
}
