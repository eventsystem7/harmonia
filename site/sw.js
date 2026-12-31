// עובד גם בלי אינטרנט: קבצי האתר מהרשת כשיש, ומהמכשיר כשאין. מנועים וצלילים כבדים נטענים פעם אחת
const V = 'harmonia-4a91036286', HEAVY = /\/(snd-|mp-|tf\.js|tf-wasm|wasm-|pitch-model|hands|vexflow|supabase|bouzouki)/, CORE = ["./", "frank-ruhl-libre-hebrew-wght-normal.woff2", "frank-ruhl-libre-latin-wght-normal.woff2", "heebo-hebrew-wght-normal.woff2", "heebo-latin-wght-normal.woff2", "config.js", "vexflow.js", "core.js", "numbers.js", "theory.js", "scan.js", "demux.js", "neck.js", "eyes.js", "hear.js", "cloud.js", "store.js", "learn.js", "study.js", "form.js", "journey.js", "school.js", "tone.js", "drill.js", "studio.js", "bouzouki.js", "app.js", "keyer.js", "find.js", "privacy.html", "manifest.webmanifest", "icon-192.png"];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('harmonia-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || r.headers.has('range')) return;
  const font = /^fonts\.(none)\.com$/.test(u.hostname); if ((u.origin !== location.origin && !font) || u.pathname.startsWith('/dz/')) return;
  const keep = x => { if ((x.ok || x.type === "opaque") && !(r.mode === "navigate" && u.search)) { const y = x.clone(); e.waitUntil(caches.open(V).then(c => c.put(r, y)).catch(() => {})); } return x; };
  e.respondWith(font || HEAVY.test(u.pathname) ? caches.match(r).then(x => x || fetch(r).then(keep)) : fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
