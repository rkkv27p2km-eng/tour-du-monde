// Lien personnel : un voyage chiffré est déposé sur le site, et seul son code l'ouvre.
// Le code (douze signes) n'existe que dans le lien remis au voyageur, après le « # » : cette partie d'une adresse
// n'est jamais envoyée au serveur. Du code sortent deux choses, par PBKDF2-SHA-256 : la clé AES-GCM qui déchiffre
// le fichier déposé, et le nom de ce fichier. Sans le code, le fichier est introuvable par son nom et illisible.
// Ce module ne touche ni à la page ni au rangement : il sert aussi à l'outil outils/deposer-voyage.mjs.

const SIGNES = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // 32 signes ; ni I, ni L, ni O, ni U, qui se confondent
const LONGUEUR = 12;                                 // 60 bits tirés au hasard, puis étirés par 600 000 tours
const TOURS = 600000;
const SEL = 'douze-ciels/voyage/v1';
const FORME = 1;                                     // premier octet du fichier déposé
const enc = new TextEncoder(), dec = new TextDecoder();

export function nouveauCode() {
  const o = crypto.getRandomValues(new Uint8Array(LONGUEUR));
  return Array.from(o, (x) => SIGNES[x & 31]).join('');
}

// Lit un code tapé ou collé : avec ou sans tirets, en minuscules, seul, dans une phrase ou dans un lien entier.
// Rend les douze signes, ou '' si ce n'est pas un code.
export function lireCode(saisie) {
  let s = String(saisie || '');
  const trouve = /code=([0-9A-Za-z-]+)/.exec(s) || /(?:^|[^0-9A-Za-z])([0-9A-Za-z]{4}-[0-9A-Za-z]{4}-[0-9A-Za-z]{4})(?![0-9A-Za-z])/.exec(s);
  if (trouve) s = trouve[1];
  s = s.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return s.length === LONGUEUR && [...s].every((c) => SIGNES.includes(c)) ? s : '';
}

// « K7QM2XHD9FTR » → « K7QM-2XHD-9FTR »
export const ecrireCode = (code) => String(code).replace(/(.{4})(?=.)/g, '$1-');

async function deriver(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  // 48 octets : les 32 premiers font la clé, les 16 suivants le nom du fichier (deux blocs indépendants de PBKDF2,
  // donc connaître le nom n'apprend rien sur la clé, et essayer un code coûte toujours les 600 000 tours).
  const octets = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SEL), iterations: TOURS }, base, 384));
  const cle = await crypto.subtle.importKey('raw', octets.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const nom = Array.from(octets.slice(32), (o) => o.toString(16).padStart(2, '0')).join('');
  return { nom, cle };
}

// Chiffre un voyage. Rend le nom du fichier à déposer (voyages/<nom>.bin) et ses octets.
export async function chiffrer(code, voyage) {
  const { nom, cle } = await deriver(code);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(SEL) }, cle, enc.encode(JSON.stringify(voyage))));
  const octets = new Uint8Array(13 + corps.length);
  octets[0] = FORME;
  octets.set(iv, 1);
  octets.set(corps, 13);
  return { nom, octets };
}

async function dechiffrerAvec(cle, octets) {
  if (octets.length < 30 || octets[0] !== FORME) throw new Error('forme inconnue');
  const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: octets.subarray(1, 13), additionalData: enc.encode(SEL) }, cle, octets.subarray(13));
  return JSON.parse(dec.decode(clair));
}
export async function dechiffrer(code, octets) {
  return dechiffrerAvec((await deriver(code)).cle, octets);
}

// Erreur dont le message peut être montré tel quel au voyageur.
export class ErreurLien extends Error {
  constructor(raison, message) { super(message); this.raison = raison; }
}

// Va chercher sur le site le voyage que ce code ouvre, et le rend déchiffré. Rien n'est envoyé : c'est une simple lecture.
export async function chercher(code) {
  if (!(globalThis.crypto && crypto.subtle)) throw new ErreurLien('chiffrement', "Le chiffrement n'est pas disponible dans ce navigateur.");
  const { nom, cle } = await deriver(code);
  let reponse;
  try { reponse = await fetch(`voyages/${nom}.bin`, { cache: 'no-store' }); } catch { throw new ErreurLien('reseau', 'Pas de connexion. Il en faut une pour ouvrir ton voyage la première fois.'); }
  if (reponse.status === 404) throw new ErreurLien('inconnu', "Ce code n'ouvre aucun voyage. Vérifie ses douze caractères.");
  if (!reponse.ok) throw new ErreurLien('reseau', 'Le site ne répond pas. Réessaie dans un instant.');
  try { return await dechiffrerAvec(cle, new Uint8Array(await reponse.arrayBuffer())); } catch { throw new ErreurLien('illisible', "Ce voyage n'a pas pu être lu."); }
}
