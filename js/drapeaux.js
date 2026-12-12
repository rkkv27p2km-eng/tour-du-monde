// Drapeaux en pastille ronde, redessinés en version simplifiée (aucune image extérieure).
// Chaque dessin tient dans un carré de 24 unités ; la pastille le découpe en rond.
import { h } from './util.js';

const UNION = '<svg width="12" height="12" viewBox="0 0 12 12"><path d="M0 0l12 12M12 0 0 12" stroke="#FFFFFF" stroke-width="2.4"/><path d="M0 0l12 12M12 0 0 12" stroke="#C8102E" stroke-width=".9"/><path d="M6 0v12M0 6h12" stroke="#FFFFFF" stroke-width="3.4"/><path d="M6 0v12M0 6h12" stroke="#C8102E" stroke-width="1.8"/></svg>';
const fond = (c) => `<rect width="24" height="24" fill="${c}"/>`;
const bandeH = (y, haut, c) => `<rect y="${y}" width="24" height="${haut}" fill="${c}"/>`;
const bandeV = (x, large, c) => `<rect x="${x}" width="${large}" height="24" fill="${c}"/>`;

const DESSINS = {
  BR: fond('#009739') + '<path d="M12 4.5 21.5 12 12 19.5 2.5 12z" fill="#FEDD00"/><circle cx="12" cy="12" r="4.4" fill="#012169"/><path d="M7.9 11.1c3-.8 6.1-.2 8.4 1.7" fill="none" stroke="#FFFFFF" stroke-width="1"/>',
  CO: fond('#FFCD00') + bandeH(12, 6, '#003087') + bandeH(18, 6, '#C8102E'),
  CR: fond('#002B7F') + bandeH(4, 16, '#FFFFFF') + bandeH(8, 8, '#CE1126'),
  PF: fond('#CE1126') + bandeH(6, 12, '#FFFFFF') + '<circle cx="12" cy="12" r="3.8" fill="#FF9C10"/><path d="M8.2 12h7.6a3.8 3.8 0 0 1-7.6 0z" fill="#083D9C"/><path d="M9.8 11.2h4.4l-.9 1.5h-2.6z" fill="#CE1126"/>',
  NZ: fond('#012169') + UNION + '<g fill="#C8102E" stroke="#FFFFFF" stroke-width=".7"><circle cx="17.2" cy="6.4" r="1.3"/><circle cx="19.6" cy="10.6" r="1.3"/><circle cx="15.4" cy="12.2" r="1.3"/><circle cx="17.4" cy="17.6" r="1.5"/></g>',
  AU: fond('#012169') + UNION + '<g fill="#FFFFFF"><circle cx="6.4" cy="17.6" r="2"/><circle cx="17.6" cy="5.6" r="1.2"/><circle cx="14.8" cy="10.8" r="1.2"/><circle cx="20.4" cy="9.8" r="1.2"/><circle cx="17.8" cy="18.4" r="1.3"/><circle cx="19.2" cy="13.4" r=".7"/></g>',
  PH: '<rect width="24" height="12" fill="#0038A8"/>' + bandeH(12, 12, '#CE1126') + '<path d="M0 0v24l14-12z" fill="#FFFFFF"/><circle cx="5.6" cy="12" r="2.5" fill="#FCD116"/>',
  KH: fond('#032EA1') + bandeH(6, 12, '#E00025') + '<path d="M6.5 16v-1.6h1V11l1-1.4 1 1.4v2.2h1.3V9.6L12 7.6l1.2 2v3.6h1.3V11l1-1.4 1 1.4v3.4h1V16z" fill="#FFFFFF"/>',
  VN: fond('#DA251D') + '<path d="M12 6.1l1.41 4.26 4.49.02-3.62 2.66 1.36 4.28L12 14.7l-3.64 2.62 1.36-4.28-3.62-2.66 4.49-.02z" fill="#FFDD00"/>',
  // Tibet : les cinq couleurs des drapeaux de prières. Le drapeau au lion des neiges est interdit en Chine :
  // mieux vaut ne pas l'afficher sur un téléphone qui passe des contrôles là-bas.
  TIBET: fond('#FFFFFF') + bandeV(0, 4.8, '#1F5FBF') + bandeV(9.6, 4.8, '#D62828') + bandeV(14.4, 4.8, '#2E9B57') + bandeV(19.2, 4.8, '#F2C230'),
  NP: fond('#FFFFFF') + '<path d="M7 3.2 17.4 11.2h-6.6l6.6 9.6H7z" fill="#DC143C" stroke="#003893" stroke-width="1.3"/><circle cx="9.8" cy="8.8" r="1.3" fill="#FFFFFF"/><circle cx="10" cy="17" r="1.7" fill="#FFFFFF"/>',
  CN: fond('#EE1C25') + '<path d="M8 5.4l.82 2.47 2.6.02-2.09 1.54.79 2.48L8 10.4l-2.12 1.51.79-2.48-2.09-1.54 2.6-.02z" fill="#FFDD00"/><g fill="#FFDD00"><circle cx="13.6" cy="5.4" r=".9"/><circle cx="15.8" cy="7.8" r=".9"/><circle cx="15.8" cy="11" r=".9"/><circle cx="13.6" cy="13.4" r=".9"/></g>',
  FR: fond('#FFFFFF') + bandeV(0, 8, '#0055A4') + bandeV(16, 8, '#EF4135'),
  ID: fond('#FFFFFF') + bandeH(0, 12, '#CE1126'),
  JP: fond('#FFFFFF') + '<circle cx="12" cy="12" r="5.5" fill="#BC002D"/>',
  PE: fond('#FFFFFF') + bandeV(0, 8, '#D91023') + bandeV(16, 8, '#D91023'),
  TH: fond('#A51931') + bandeH(4, 16, '#FFFFFF') + bandeH(8, 8, '#2D2A4A'),
  LA: fond('#CE1126') + bandeH(6, 12, '#002868') + '<circle cx="12" cy="12" r="4" fill="#FFFFFF"/>',
  IN: fond('#FFFFFF') + bandeH(0, 8, '#FF9933') + bandeH(16, 8, '#138808') + '<circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" stroke-width="1"/>',
  AR: fond('#74ACDF') + bandeH(8, 8, '#FFFFFF') + '<circle cx="12" cy="12" r="2.4" fill="#F6B40E"/>',
  BO: fond('#F9E300') + bandeH(0, 8, '#D52B1E') + bandeH(16, 8, '#007934'),
  CL: fond('#FFFFFF') + bandeH(12, 12, '#D52B1E') + '<rect width="12" height="12" fill="#0039A6"/><circle cx="7" cy="7" r="1.8" fill="#FFFFFF"/>',
  IS: fond('#02529C') + '<path d="M9.6 0v24M0 12h24" stroke="#FFFFFF" stroke-width="5.4"/><path d="M9.6 0v24M0 12h24" stroke="#DC1E35" stroke-width="2.6"/>',
};
const INCONNU = fond('#D9DCE3') + '<circle cx="12" cy="12" r="6.5" fill="none" stroke="#5A5E6A" stroke-width="1.4"/><path d="M5.5 12h13M12 5.5c-3 3.5-3 9.5 0 13M12 5.5c3 3.5 3 9.5 0 13" fill="none" stroke="#5A5E6A" stroke-width="1.2"/>';

export const drapeauConnu = (code) => Object.prototype.hasOwnProperty.call(DESSINS, String(code || '').toUpperCase());

// anneau : 'gris' sur fond blanc, 'blanc' sur une affiche de couleur.
export function drapeau(code, taille = 18, anneau = 'gris') {
  const dessin = DESSINS[String(code || '').toUpperCase()] || INCONNU;
  return h('span', {
    class: `pastille pastille-${anneau}`, 'aria-hidden': 'true',
    style: { width: `${taille}px`, height: `${taille}px` },
    html: `<svg width="100%" height="100%" viewBox="0 0 24 24">${dessin}</svg>`,
  });
}
