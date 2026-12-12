// Dépose un voyage chiffré dans voyages/, à partir d'un fichier de voyage gardé HORS du dépôt.
//
//   node outils/deposer-voyage.mjs chemin/vers/mon-voyage.json [--code XXXX-XXXX-XXXX] [--dossier voyages]
//
// Sans --code, un code neuf est tiré au hasard. Avec le code d'un voyage déjà déposé, le fichier est remplacé
// (même nom, nouveau contenu) : c'est la façon de mettre à jour un voyage sans changer le lien.
// Le code s'affiche ici et nulle part ailleurs : ne jamais l'écrire dans le dépôt.
// L'état des papiers (dates, notes, scans) n'est jamais déposé : il reste sur le téléphone.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nouveauCode, lireCode, ecrireCode, chiffrer, dechiffrer } from '../js/lien.js';
import { assainir, calculer } from '../js/donnees.js';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i < 0 ? '' : (args.splice(i, 2)[1] || ''); };
const codeDonne = option('--code'), dossier = resolve(option('--dossier') || join(racine, 'voyages'));
const source = args[0];
if (!source) { console.error('Usage : node outils/deposer-voyage.mjs chemin/vers/mon-voyage.json [--code CODE] [--dossier DOSSIER]'); process.exit(2); }
if (resolve(source).startsWith(racine + '/')) { console.error('Le fichier du voyage doit rester hors du dépôt.'); process.exit(2); }

const code = codeDonne ? lireCode(codeDonne) : nouveauCode();
if (!code) { console.error("Ce code n'a pas la bonne forme (douze signes)."); process.exit(2); }

const voyage = assainir(JSON.parse(await readFile(source, 'utf8')));
delete voyage.suivi;
const { nom, octets } = await chiffrer(code, voyage);
const relu = assainir(await dechiffrer(code, octets));
const c = calculer(relu);
await mkdir(dossier, { recursive: true });
await writeFile(join(dossier, `${nom}.bin`), octets);

console.log(`Voyage : ${relu.titre}, ${relu.etapes.length} étapes, ${c.jours} jours, ${c.total} € prévus`);
console.log(`Fichier : ${join(dossier, `${nom}.bin`)} (${octets.length} octets)`);
console.log(`Code : ${ecrireCode(code)}`);
console.log(`Lien : <adresse du site>#/?code=${ecrireCode(code)}`);
