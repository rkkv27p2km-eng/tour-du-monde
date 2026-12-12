// Fabrique js/monde.js : le contour des terres pour l'écran Carte (projection plate carrée, de 72° N à 58° S).
// À relancer seulement si l'on veut changer le fond : npm i d3-geo topojson-client world-atlas, puis
//   node outils/fabriquer-carte.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const d3 = require('d3-geo'), topojson = require('topojson-client'), monde = require('world-atlas/land-110m.json');

const LARGEUR = 1000, NORD = 72, SUD = -58;
const echelle = LARGEUR / (2 * Math.PI), haut = echelle * (NORD * Math.PI / 180);
const HAUTEUR = Math.round(haut + echelle * (-SUD * Math.PI / 180));
const projection = d3.geoEquirectangular().scale(echelle).translate([LARGEUR / 2, haut]).clipExtent([[0, 0], [LARGEUR, HAUTEUR]]);
const brut = d3.geoPath(projection)(topojson.feature(monde, monde.objects.land));
const trace = brut.replace(/-?\d+\.\d+/g, (n) => String(Math.round(parseFloat(n) * 10) / 10));

writeFileSync(new URL('../js/monde.js', import.meta.url),
  `// Fichier fabriqué par outils/fabriquer-carte.mjs (Natural Earth, 1:110 000 000, domaine public). Ne pas modifier à la main.\n`
  + `export const LARGEUR = ${LARGEUR}, HAUTEUR = ${HAUTEUR}, NORD = ${NORD}, SUD = ${SUD};\n`
  + `export const TERRES = '${trace}';\n`);
console.log('monde.js :', trace.length, 'caractères, hauteur', HAUTEUR);
