// Fabrique le lien personnel d'un voyage, à partir d'un fichier de voyage gardé HORS du dépôt.
//
//   node outils/faire-lien.mjs /chemin/hors/du/depot/mon-voyage.json [--site https://exemple.github.io/tour-du-monde/]
//
// Le lien s'écrit sur la sortie standard, et nulle part ailleurs : il contient le voyage, il ne doit jamais
// être déposé dans le dépôt. Le résumé part sur la sortie d'erreur.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireLien, lireLien } from '../js/lien.js';
import { assainir, calculer } from '../js/donnees.js';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom) => { const i = args.indexOf(nom); return i < 0 ? '' : (args.splice(i, 2)[1] || ''); };
const site = option('--site') || 'https://exemple.github.io/tour-du-monde/';
const source = args[0];
if (!source) { console.error('Usage : node outils/faire-lien.mjs /chemin/hors/du/depot/mon-voyage.json [--site ADRESSE]'); process.exit(2); }
if (resolve(source).startsWith(racine + '/')) { console.error('Le fichier du voyage doit rester hors du dépôt.'); process.exit(2); }

const voyage = assainir(JSON.parse(await readFile(source, 'utf8')));
const { charge, empreinte } = await ecrireLien(voyage);
const relu = assainir((await lireLien(charge)).voyage);
const c = calculer(relu);
console.error(`Voyage : ${relu.titre}, ${relu.etapes.length} étapes, ${c.jours} jours, ${c.total} € prévus`);
console.error(`Lien : ${site.length + 9 + charge.length} signes, empreinte ${empreinte}`);
console.log(`${site}#/?voyage=${charge}`);
