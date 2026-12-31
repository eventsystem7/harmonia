// עובד גם בלי אינטרנט: קבצי האתר מהרשת כשיש, ומהמכשיר כשאין. מנועים וצלילים כבדים נטענים פעם אחת
const V = 'harmonia-__V__', HEAVY = /\/(snd-|mp-|tf\.js|tf-wasm|wasm-|pitch-model|hands|vexflow|supabase|bouzouki)/, CORE = __CORE__;
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('harmonia-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || r.headers.has('range')) return;
  const font = /^fonts\.(none)\.com$/.test(u.hostname); if ((u.origin !== location.origin && !font) || u.pathname.startsWith('/dz/')) return;
  const keep = x => { if ((x.ok || x.type === "opaque") && !(r.mode === "navigate" && u.search)) { const y = x.clone(); e.waitUntil(caches.open(V).then(c => c.put(r, y)).catch(() => {})); } return x; };
  e.respondWith(font || HEAVY.test(u.pathname) ? caches.match(r).then(x => x || fetch(r).then(keep)) : fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
