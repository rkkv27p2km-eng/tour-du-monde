// Service worker : garde tous les fichiers de l'appli sur le téléphone pour qu'elle s'ouvre sans réseau.
// À CHAQUE MISE À JOUR de l'appli, changer VERSION : c'est ce qui fait télécharger les nouveaux fichiers.
const VERSION = 'douze-ciels-1.1.0';
const FICHIERS = [
  './', 'index.html', 'manifest.webmanifest', 'manifest-apple.webmanifest', 'css/app.css',
  'js/app.js', 'js/util.js', 'js/ciel.js', 'js/drapeaux.js', 'js/donnees.js', 'js/coffre.js', 'js/lien.js', 'js/monde.js',
  'js/vues/voyage.js', 'js/vues/etape.js', 'js/vues/sacoche.js', 'js/vues/carte.js', 'js/vues/budget.js', 'js/vues/photo.js',
  'fonts/jost-latin-wght-normal.woff2', 'fonts/jost-latin-ext-wght-normal.woff2',
  'icons/favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (ev) => {
  // « reload » : chaque fichier est relu sur le réseau, pas dans la mémoire du navigateur, qui peut garder l'ancienne version.
  ev.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Les fichiers gardés d'abord ; le réseau seulement pour ce qui manque. Rien n'est jamais envoyé.
self.addEventListener('fetch', (ev) => {
  const requete = ev.request;
  const url = new URL(requete.url);
  if (requete.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/voyages/')) return;   // un voyage déposé se lit toujours sur le réseau, jamais dans les fichiers gardés
  ev.respondWith(caches.open(VERSION).then(async (cache) => {
    const garde = await cache.match(requete, { ignoreSearch: true });
    if (garde) return garde;
    try {
      return await fetch(requete);
    } catch (e) {
      if (requete.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  }));
});
