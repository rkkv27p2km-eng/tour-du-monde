// Coffre de la sacoche : les scans sont chiffrés avec une clé tirée du code, et restent sur le téléphone.
// AES-GCM 256 bits ; clé dérivée par PBKDF2-SHA-256. La clé ne vit qu'en mémoire, le temps que le coffre est ouvert.
import { lire, ecrire, effacer } from './donnees.js';
import { identifiant } from './util.js';

const TOURS = 600000;
const TEMOIN = 'douze-ciels';
const enc = new TextEncoder(), dec = new TextDecoder();
let cle = null;          // CryptoKey quand le coffre est ouvert
let fiche = null;        // { sel, tours, iv, temoin } enregistrée sur le téléphone

async function deriver(code, sel, tours) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: tours, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function chiffrer(octets) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, donnees: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, octets) };
}
const dechiffrer = (iv, donnees) => crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cle, donnees);

export const disponible = () => !!(globalThis.crypto && crypto.subtle);
export async function charger() { fiche = (await lire('reglages', 'coffre')) || null; return fiche; }
export const existe = () => !!fiche;
export const ouvert = () => !!cle;
export function verrouiller() { cle = null; }

export async function creer(code) {
  const sel = crypto.getRandomValues(new Uint8Array(16));
  cle = await deriver(code, sel, TOURS);
  const t = await chiffrer(enc.encode(TEMOIN));
  fiche = { sel, tours: TOURS, iv: t.iv, temoin: t.donnees };
  await ecrire('reglages', 'coffre', fiche);
}

// Vrai si le code est le bon : le coffre est alors ouvert.
export async function ouvrir(code) {
  if (!fiche) return false;
  const candidate = await deriver(code, fiche.sel, fiche.tours);
  try {
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fiche.iv }, candidate, fiche.temoin);
    if (dec.decode(clair) !== TEMOIN) return false;
  } catch { return false; }
  cle = candidate;
  return true;
}

// Range un fichier chiffré (contenu et nom). Rend son identifiant.
export async function deposer(fichier) {
  if (!cle) throw new Error('coffre fermé');
  const id = identifiant();
  const corps = await chiffrer(await fichier.arrayBuffer());
  const meta = await chiffrer(enc.encode(JSON.stringify({ nom: fichier.name || 'scan', type: fichier.type || 'application/octet-stream', taille: fichier.size, ajout: new Date().toISOString().slice(0, 10) })));
  await ecrire('scans', id, { iv: corps.iv, donnees: corps.donnees, ivMeta: meta.iv, meta: meta.donnees });
  return id;
}
export async function decrire(id) {
  if (!cle) throw new Error('coffre fermé');
  const s = await lire('scans', id);
  if (!s) return null;
  return JSON.parse(dec.decode(await dechiffrer(s.ivMeta, s.meta)));
}
export async function retirer(id) {
  if (!cle) throw new Error('coffre fermé');
  const s = await lire('scans', id);
  if (!s) return null;
  const meta = JSON.parse(dec.decode(await dechiffrer(s.ivMeta, s.meta)));
  return new File([await dechiffrer(s.iv, s.donnees)], meta.nom, { type: meta.type });
}
export const jeter = (id) => effacer('scans', id);
