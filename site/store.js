// ספריית השירים. נשמרת תמיד במכשיר, וכשמחוברים היא גם מסתנכרנת עם החשבון
(function () {
  const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const full = e => { throw e?.name === 'QuotaExceededError' ? Object.assign(new Error('quota'), { code: 'quota_exceeded' }) : e; };
  const nameOf = uid => (uid ? 'harmonia-' + uid : 'harmonia');
  async function base(uid) {
    try {
      const r = indexedDB.open(nameOf(uid), 2); r.onupgradeneeded = () => ['songs', 'todo'].forEach(n => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); });
      const db = await ask(r); db.onversionchange = () => db.close();
      const T = (n, m, f) => new Promise((ok, no) => { const t = db.transaction(n, m), q = f(...[].concat(n).map(x => t.objectStore(x))); t.oncomplete = () => ok(q?.result); t.onabort = t.onerror = () => no(t.error); });
      const list = async n => { const [k, v] = await Promise.all([T(n, 'readonly', s => s.getAllKeys()), T(n, 'readonly', s => s.getAll())]); return k.map((id, i) => ({ id, d: v[i] })); }, both = ['songs', 'todo'];
      return {
        all: () => list('songs'), get: id => T('songs', 'readonly', s => s.get(id)), todo: () => list('todo'),
        // השיר והסימון "עוד לא עלה" נכתבים יחד, כדי שסגירת הדף באמצע לא תאבד שינוי
        set: (id, d, mark) => T(both, 'readwrite', (s, t) => { s.put(d, id); if (mark) t.put({ ed: d.ed }, id); else t.delete(id); }).catch(full),
        del: (id, mark) => T(both, 'readwrite', (s, t) => { s.delete(id); if (mark) t.put({ ed: mark, gone: true }, id); else t.delete(id); }),
        done: (id, ed) => T('todo', 'readwrite', t => { const q = t.get(id); q.onsuccess = () => { if (q.result && q.result.ed <= ed) t.delete(id); }; }),
        close: () => db.close(),
      };
    } catch (e) { // גלישה פרטית בדפדפן ישן: שומרים רק עד סגירת הדף
      console.error(e); const M = new Map(), Q = new Map(), L = m => [...m].map(([id, d]) => ({ id, d }));
      return { temp: true, all: async () => L(M), get: async id => M.get(id), todo: async () => L(Q), async set(id, d, k) { M.set(id, d); k ? Q.set(id, { ed: d.ed }) : Q.delete(id); }, async del(id, k) { M.delete(id); k ? Q.set(id, { ed: k, gone: true }) : Q.delete(id); }, async done(id, ed) { if (Q.get(id)?.ed <= ed) Q.delete(id); }, close() {} };
    }
  }
  const valid = (id, d) => typeof id === 'string' && /^\w{3,40}$/.test(id) && Array.isArray(d?.song?.bars) && d.song.bars.every(b => Array.isArray(b?.ev)) && !!window.Core.TUNINGS[d.song.tun];
  const tidy = d => { const ed = +d.ed || 1; return { title: String(d.title || 'שיר בלי שם').slice(0, 80), song: d.song, view: d.view && typeof d.view === 'object' ? d.view : {}, imgs: [], ed, made: +d.made || ed }; };
  async function open() {
    const cloud = await window.Cloud.ready, uid = cloud?.uid || null, B = await base(uid); let cb = null, ch = null; try { ch = new BroadcastChannel(nameOf(uid)); } catch {}
    const emit = async () => cb?.((await B.all()).sort((a, b) => b.d.ed - a.d.ed), true), said = async () => { await emit(); ch?.postMessage(1); };
    if (ch) ch.onmessage = emit;
    // ---------- סנכרון ----------
    const tbl = () => cloud.client.from('harmonia_songs'), ok = r => { if (r.error) throw r.error; return r.data; };
    let busy = null, again = false;
    const tell = async (state, err) => window.Cloud.sync({ state, err, left: (await B.todo()).length });
    async function push() {
      for (const { id, d: q } of await B.todo()) {
        const d = q.gone ? null : await B.get(id); if (!q.gone && !d) { await B.done(id, q.ed); continue; }
        ok(await tbl().upsert({ user_id: uid, id, data: d, ed: q.gone ? q.ed : d.ed, gone: !!q.gone }, { onConflict: 'user_id,id' })); await B.done(id, q.gone ? q.ed : d.ed);
      }
    }
    async function pull() {
      const far = []; for (let i = 0; ; i += 500) { const r = ok(await tbl().select('id,ed,gone').order('id').range(i, i + 499)); far.push(...r); if (r.length < 500) break; }
      const here = new Map((await B.all()).map(x => [x.id, x.d.ed || 0])), todo = new Map((await B.todo()).map(x => [x.id, x.d.ed])), want = []; let ch_ = false;
      for (const x of far) { const mine = Math.max(here.get(x.id) || 0, todo.get(x.id) || 0); if (+x.ed <= mine) continue; if (!x.gone) want.push(x.id); else if (here.has(x.id)) { await B.del(x.id); ch_ = true; } }
      for (let i = 0; i < want.length; i += 15) for (const x of ok(await tbl().select('id,data').in('id', want.slice(i, i + 15)))) {
        if (!valid(x.id, x.data)) continue; const d = tidy(x.data); if (((await B.get(x.id))?.ed || 0) >= d.ed) continue; await B.set(x.id, d); ch_ = true; }
      const known = new Set(far.map(x => x.id)); let up = false; for (const x of await B.all()) if (!known.has(x.id) && !todo.has(x.id)) { await B.set(x.id, x.d, true); up = true; }
      if (ch_) await said(); return up;
    }
    async function sync(down) {
      if (!cloud || cloud.stale) return; if (busy) { again = again || (down ? 2 : 1); return busy; }
      busy = (async () => {
        try { await tell('work'); await push(); if (down && (await pull())) await push(); await tell('ok'); }
        catch (e) { console.error(e); await tell(navigator.onLine === false || /fetch|network|load failed/i.test(e?.message || '') ? 'off' : 'err', e?.message === 'song limit reached' ? 'full' : ''); }
      })(); await busy; busy = null; if (again) { const a = again; again = false; return sync(a === 2); }
    }
    if (cloud) { addEventListener('online', () => sync(true)); addEventListener('visibilitychange', () => { if (!document.hidden) sync(true); }); setInterval(async () => { if (!document.hidden && (await B.todo()).length) sync(); }, 60000); }
    const me = {
      kind: cloud ? 'cloud' : 'local', temp: !!B.temp, upload: null, async drop() {},
      watch(f, err) { cb = f; emit().then(() => sync(true)).catch(err); },
      async set(id, d) { if (!(await B.get(id))) window.Cloud.log('save', d.title); await B.set(id, d, !!cloud); await said(); sync(); if (!me.asked) { me.asked = true; navigator.storage?.persist?.().catch(() => {}); } },
      async del(id) { await B.del(id, cloud ? Date.now() : 0); await said(); sync(); },
      async dump() { return JSON.stringify({ app: 'harmonia', v: 1, at: Date.now(), songs: await B.all() }); },
      // שיר שקיים כבר מוחלף רק אם הגרסה בקובץ חדשה יותר
      async load(text) {
        const j = JSON.parse(text); if (j?.app !== 'harmonia' || !Array.isArray(j.songs)) throw { code: 'file' };
        const have = new Map((await B.all()).map(x => [x.id, x.d.ed || 0])); let n = 0, same = 0;
        for (const x of j.songs) { if (!valid(x?.id, x?.d)) continue; const d = tidy(x.d); if (have.has(x.id) && have.get(x.id) >= d.ed) { same++; continue; } await B.set(x.id, d, !!cloud); n++; }
        await said(); sync(); return { n, same };
      },
      // שירים שנכתבו במכשיר לפני הכניסה
      async guests() { if (!cloud) return 0; const G = await base(null); if (G.temp) return 0; const n = (await G.all()).length; G.close(); return n; },
      async adopt() {
        const G = await base(null), have = new Map((await B.all()).map(x => [x.id, x.d.ed || 0])); let n = 0;
        for (const { id, d } of await G.all()) { if (!(have.get(id) >= d.ed)) { await B.set(id, d, true); n++; } await G.del(id); } G.close(); await said(); sync(); return n;
      },
      sync, left: async () => (await B.todo()).length,
      async wipe() { cb = null; ch?.close(); B.close(); if (uid) await new Promise(r => { const q = indexedDB.deleteDatabase(nameOf(uid)); q.onsuccess = q.onerror = q.onblocked = r; }); },
    };
    window.Cloud.store(me); return me;
  }
  window.Store = { open };
})();
