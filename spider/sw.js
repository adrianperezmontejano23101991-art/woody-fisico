// Woody Spider-Man · guarda la app en el móvil para que abra sin conexión
const CACHE = 'woody-spider-697fddf0c5';
const ARCHIVOS = ["./", "index.html", "app.js", "style.css", "fisico.css", "movil.css", "spider.css", "catalogo.json", "manifest.webmanifest", "icono-192.png", "icono-512.png", "icono-apple.png", "marcas.json"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;  // las portadas van por la caché normal del navegador
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request)));
});
