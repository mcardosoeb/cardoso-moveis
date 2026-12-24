// Guarda só a casca do aplicativo. Dados e fotos nunca entram neste cache.
const NOME = 'oficina-__VERSAO__', CASCA = ['/', '/app.css', '/app.js', '/util.js', '/busca.js', '/cliente-tela.js', '/tema.js', '/inter.woff2', '/icone.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(NOME).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n !== NOME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !CASCA.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(NOME).then(x => x.put(u.pathname, c)); } return r; }).catch(() => caches.match(u.pathname)));
});
