// ספריית השירים: מסד פרטי לכל משתמש, התמונות נשמרות בנפרד. מחוץ ל-Claude: שמירה בדפדפן הזה בלבד
(function () {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function local() {
    let cb = null; const K = 'bzlib';
    const all = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
    const emit = () => cb?.(Object.entries(all()).map(([id, d]) => ({ id, d })).sort((a, b) => b.d.ed - a.d.ed), true);
    const put = o => { localStorage.setItem(K, JSON.stringify(o)); emit(); };
    return { kind: 'local', watch(f) { cb = f; emit(); }, async set(id, d) { const o = all(); o[id] = d; put(o); }, async del(id) { const o = all(); delete o[id]; put(o); }, upload: null, async drop() {} };
  }
  async function open(use) {
    const [db, user] = await Promise.all([use('db'), use('user')]);
    const uid = db && user ? await user.id().catch(() => null) : null;
    if (!uid) return local();
    const col = db.collection('data/users/' + uid), assets = await use('assets');
    const once = async f => { try { return await f(); } catch (e) { if (e?.code !== 'unavailable') throw e; await wait(800 + Math.random() * 900); return f(); } };
    return {
      kind: 'db',
      watch(f, err) { return col.orderBy('ed', 'desc').limit(1000).onSnapshot(s => f(s.docs.map(x => ({ id: x.id, d: x.data() })), !s.metadata.fromCache), err); },
      set: (id, d) => once(() => col.doc(id).set(d)),
      del: id => once(() => col.doc(id).delete()),
      upload: assets && (async url => {
        const b = atob(url.split(',')[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        return (await assets.upload(new Blob([u], { type: 'image/jpeg' }))).id;
      }),
      drop: async id => { try { await assets?.delete(id); } catch {} },
    };
  }
  window.Store = { open };
})();
