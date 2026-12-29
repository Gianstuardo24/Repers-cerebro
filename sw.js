// Hace que el Cerebro abra rápido y también sin internet. Solo guarda el código de la página:
// los datos del equipo (Supabase) y los videos privados (R2) nunca pasan por aquí.
const CAJA = 'cerebro-v3', ESPERA = 1500;
const FIJOS = /\/(js\/vendor|img|editor\/lib|editor\/emoji)\//;
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then((c) => c.addAll(['./', 'js/config.js', 'js/pregunta.js', 'js/taller.js', 'js/reportes.js', 'js/vendor/supabase.js', 'img/reper.png', 'img/app-192.png?v=2'])).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cerebro-') && k !== CAJA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const letra = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  if (u.origin !== location.origin && !letra) return;
  if (u.origin === location.origin && !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith(letra || FIJOS.test(u.pathname) ? primeroCopia(e, r) : primeroRed(e, r));
});
const guardar = async (r, res) => { if (res.ok) await (await caches.open(CAJA)).put(r, res.clone()); return res; };
async function primeroCopia(e, r) { const c = await caches.match(r); return c || guardar(r, await fetch(r)); }
// La versión nueva siempre gana. Si la red tarda o no hay, se usa la guardada.
async function primeroRed(e, r) {
  const red = fetch(r, r.mode === 'navigate' ? undefined : { cache: 'no-cache' }).then((x) => guardar(r, x));
  const copia = await caches.match(r, { ignoreSearch: r.mode === 'navigate' });
  if (!copia) return red;
  e.waitUntil(red.catch(() => {}));
  return Promise.race([red.catch(() => copia), new Promise((ok) => setTimeout(() => ok(copia), ESPERA))]);
}
