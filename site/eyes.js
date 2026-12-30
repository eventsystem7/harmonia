// מצלמה: MediaPipe מוצא את הידיים, neck.js נועל על הסריגים, והתוצאה היא באיזה סריגים היד בכל רגע
(function () {
  const N = window.Neck, base = u => String(u).split(/[?#]/)[0].split('/').pop();
  const MIME = { wasm: 'application/wasm' }, raw = {};
  const unpack = n => (raw[n] ??= (async () => { const z = window.MPK[n], b = atob(z), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); window.MPK[n] = 1; return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })());
  // הקבצים של MediaPipe ארוזים בתוך הדף, אז מגישים אותם מהזיכרון
  let patched = false;
  function serve() {
    if (patched) return; patched = true; const F = window.fetch, X = XMLHttpRequest.prototype, op = X.open, sd = X.send, has = u => window.MPK && base(u) in window.MPK;
    window.fetch = async function (u, o) { const url = u?.url || u; if (!has(url)) return F.call(window, u, o); const n = base(url); return new Response(await unpack(n), { status: 200, headers: { 'Content-Type': MIME[n.split('.').pop()] || 'application/octet-stream' } }); };
    X.open = function (m, u, ...r) { this.__n = has(u) ? base(u) : null; return op.call(this, m, u, ...r); };
    X.send = function (b) {
      if (!this.__n) return sd.call(this, b);
      unpack(this.__n).then(a => { for (const [k, v] of Object.entries({ status: 200, readyState: 4, response: a.slice(0) })) Object.defineProperty(this, k, { value: v, configurable: true }); const e = { loaded: a.byteLength, total: a.byteLength, target: this }; this.onprogress?.(e); this.onload?.(e); }, () => this.onerror?.({}));
    };
  }
  let hands = null, last = null, loading = null;
  function load(script) {
    return (loading ??= (async () => {
      if (typeof DecompressionStream === 'undefined') throw { code: 'eyes' };
      await Promise.all(['mp-1.js', 'mp-2.js', 'mp-3.js', 'mp-4.js', 'hands.js'].map(script)); serve();
      const h = new window.Hands({ locateFile: f => f }); h.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: .4, minTrackingConfidence: .4 }); h.onResults(r => (last = r));
      await h.initialize(); hands = h; return h;
    })().catch(e => { loading = null; console.error(e); throw { code: 'eyes' }; }));
  }
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  function gray(src, sw, sh, to) {
    const k = to ? to / sw : Math.min(1, 720 / Math.min(sw, sh), Math.sqrt(9.3e5 / (sw * sh))), w = Math.round(sw * k), h = Math.round(sh * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cx.drawImage(src, 0, 0, w, h); const d = cx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = d[4 * i] * .3 + d[4 * i + 1] * .59 + d[4 * i + 2] * .11;
    return { g, w, h };
  }
  // תמונה אפורה בגודל עבודה, והידיים שבה
  async function look(src, sw, sh, to) {
    const { g, w, h } = gray(src, sw, sh, to); last = null; await hands.send({ image: cv });
    return { g, w, h, hands: (last?.multiHandLandmarks || []).map(l => l.map(p => [p.x, p.y])) };
  }
  // רוחב העבודה שבו כף היד היא כ-78 פיקסלים: שם קווי הסריגים הכי ברורים למסרק
  function fit(P, sw) {
    const z = P.filter(f => f.hands.length === 2).flatMap(f => f.hands.map(l => Math.hypot((l[0][0] - l[9][0]) * f.w, (l[0][1] - l[9][1]) * f.h) / f.w)).sort((a, b) => a - b); if (!z.length) return null;
    return Math.round(Math.max(360, Math.min(sw * 1.5, 1500, 78 / z[z.length >> 1])));
  }
  const seek = (v, t) => new Promise((ok, no) => { const T = setTimeout(() => no({ code: 'video' }), 8000), f = () => { clearTimeout(T); v.removeEventListener('seeked', f); ok(); }; v.addEventListener('seeked', f); v.currentTime = Math.min(Math.max(0, t), (v.duration || 1e9) - .02); });
  // קפיצה שנתקעה פעם אחת לא מפילה את כל הסרטון
  const jump = async (v, t) => { try { await seek(v, t); return true; } catch { try { await seek(v, t + .03); return true; } catch { return false; } } };
  const pack = (t, b, W, f, w, h) => ({ t, k: N.TIPS.map(j => N.along(b, f[j][0] * w, f[j][1] * h).k), b: { ax: b.ax, ay: b.ay, th: b.th, xb: b.xb, d0: b.d0, p: b.p || 0, from: b.from, n: b.n }, W, w, h, half: b.half, len: b.len, pol: b.pol, top: b.s, tip: N.TIPS.map(j => [f[j][0] * w, f[j][1] * h]) });

  // times: רגעי התווים בסרטון. notes: [{t, m}] לאימות מספרי הסריגים מול השמע
  async function watch(v, times, { on, signal, open, pat }) {
    const stop = () => { if (signal?.aborted) throw { code: 'cancelled' }; }, S = []; let seed = null, pv = null;
    const vw = v.videoWidth, vh = v.videoHeight; if (!vw) throw { code: 'video' };
    let ro = null, to = null, n = 0; const P = []; const ROUNDS = 3, per = Math.min(12, times.length);
    // מחפשים את הצוואר ברגעים שונים לאורך הסרטון. אם לא נמצא, מנסים עוד רגעים, ולא מוותרים אחרי סיבוב אחד
    for (let r = 0; r < ROUNDS && !(seed && seed.s >= 130 && seed.hit >= 9); r++) {
      const at = [...Array(per)].map((_, i) => times[Math.floor((i + [.5, .2, .8][r]) * times.length / per)]), Q = [];
      for (const t of at) { stop(); if (!(await jump(v, t))) continue; const f = await look(v, vw, vh); f.at = t; P.push(f); Q.push(f); on?.('scan', Math.min(1, ++n / per / (r + 1))); }
      ro = N.roles(P); if (!ro) continue;
      to = fit(P, vw); if (Math.abs(to / (Q[0]?.w || to) - 1) > .15) for (let i = 0; i < Q.length; i++) { stop(); if (!(await jump(v, Q[i].at))) continue; const hs = Q[i].hands; Q[i] = { ...gray(v, vw, vh, to), hands: hs }; }
      for (const f of Q) { if (f.hands.length < 2) continue; let b = N.find(f.g, f.w, f.h, N.split(f.hands, ro.pickLeft)); if (!b) continue; b = N.refine(f.g, f.w, f.h, b); if (!seed || b.s > seed.s) { seed = b; seed.f = f; } await new Promise(q => setTimeout(q)); stop(); }
      P.forEach(f => { if (f !== seed?.f) f.g = null; });
    }
    if (!ro) throw { code: 'nohands' };
    // נעילה חלשה מותרת, כי אחר כך בודקים אותה מול הצלילים שנשמעו
    if (!seed || seed.s < 95 || seed.hit < 8) throw { code: 'noneck' };
    { const f = seed.f; seed = N.refine(f.g, f.w, f.h, seed, [1, .5, .25], false, N.split(f.hands, ro.pickLeft).fret); delete seed.f; } P.length = 0;
    let b = seed, bad = 0, dead = 0; const top = seed.s, rows = [];
    async function track(ts, from) {
      for (let i = 0; i < ts.length; i++) {
        stop(); if (!(await jump(v, ts[i]))) { if (++dead > 12) break; continue; } dead = 0;
        if (from) b = from(ts[i]) || b;
        const f = await look(v, vw, vh, to), s = N.split(f.hands, ro.pickLeft, pv); pv = { pick: s.pick || pv?.pick, fret: s.fret || pv?.fret };
        let z = N.refine(f.g, f.w, f.h, b, [1.2, .5], true, s.fret);
        if (z.s < top * .45 && (i === 0 || bad % 6 === 3) && s.fret && s.pick) { const q = N.find(f.g, f.w, f.h, s); if (q) { const y = N.refine(f.g, f.w, f.h, q); if (y.s > z.s && y.s > top * .45) { // אותו צוואר, ייתכן מספור מוזז: ניישר לפי המרחק מהגשר
          const k = Math.round(Math.log(y.d0 / b.d0) / Math.log(1 / N.R12)); y.d0 *= N.R12 ** k; y.from += k; z = y; } } }
        if (z.s >= top * .45) { b = z; bad = 0; if (s.fret) { const T = N.dots(f.g, f.w, f.h, b, pat), q = pack(ts[i], b, null, s.fret, f.w, f.h), km = [...q.k].sort((x, y) => x - y)[1], best = Object.keys(T).sort((x, y) => T[y] - T[x])[0]; q.C = Object.fromEntries(Object.keys(T).map(F => [F, 0])); q.line = T.line; q.km = km; q.f = s.fret; q.W = N.band(f.g, f.w, f.h, b, T, best, km); rows.push(T); S.push(q); } } else bad++;
        on?.(from ? 'again' : 'track', (i + 1) / ts.length); if (i % 3 === 0) await new Promise(r => setTimeout(r));
      }
    }
    await track(times);
    if (S.length < Math.max(10, times.length * .1)) throw { code: 'noneck' };
    const cam = { S, rows, seen: S.length / times.length, right: Math.cos(seed.th) > 0 };
    // מבט נוסף ברגעים אחרים, רק לתווים שהמבט הראשון לא הכריע. מתחילים מהצוואר כפי שנראה בתמונה הקרובה
    cam.more = async (ts, F) => {
      const n0 = S.length, old = S.slice(), near = t => { let q = null; for (const x of old) if (!q || Math.abs(x.t - t) < Math.abs(q.t - t)) q = x; return q && { ...q.b, half: q.half, len: q.len, pol: q.pol, at: [], s: q.top }; };
      await track(ts, near); for (let i = n0; i < S.length; i++) settle(cam, i, F); return S.length - n0;
    };
    return cam;
  }
  const move = (cam, i, m) => { const s = cam.S[i]; if (m) { s.k0m = (s.k0m || 0) + m; s.k = s.k.map(k => k + m); N.shift(s.b, m); cam.rows[i] = Object.fromEntries(Object.entries(cam.rows[i]).map(([f, v]) => [+f + m, v])); } return m; };
  // סימונים ברורים מאוד אומרים את המספר בכל תמונה בנפרד: מחזיר אותו רק כשאין מועמד קרוב שמתחרה
  const plain = (T, ref) => { const L = Object.entries(T).map(([f, v]) => [+f, v]).filter(x => ref == null || Math.abs(x[0] - ref) <= 5).sort((a, b) => b[1] - a[1]); if (!L.length || L[0][1] < 20) return null; const z = L.find(x => Math.abs(x[0] - L[0][0]) !== 12 && x[0] !== L[0][0]); return !z || L[0][1] - z[1] > 7 ? L[0][0] : null; };
  // כשהמצלמה או הכלי זזים המעקב יכול להחליק בכמה סריגים. מיישרים את כל התמונות לאותו מספור
  // המסלול הסביר ביותר לכל הסרטון יחד: מה שרואים על הצוואר, מה ששומעים, והעובדה שהמספור כמעט לא משתנה מתמונה לתמונה
  function gauge(cam, notes, open) {
    const n = cam.rows.filter(T => plain(T) != null).length, L = cam.S.length; if (n < Math.max(5, L * .15)) return 0;
    const O = cam.S.map((s, i) => i).sort((a, b) => cam.S[a].t - cam.S[b].t), Fs = [...Array(37)].map((_, i) => 12 + i), ev = heard(cam, notes, open), B = []; let V = null;
    for (const i of O) {
      const T = cam.rows[i], top = Math.max(1, ...Object.values(T)), e = Fs.map(F => Math.max(-10, Math.min(35, T[F] ?? -10)) / 7 * Math.min(1, top / 20) + 1.3 * (ev[i] ? ev[i](F) : 0));
      if (!V) { V = e; B.push(null); continue; } const W = [], b = [];
      Fs.forEach((F, j) => { let v = -1e9, q = j; for (let k = 0; k < Fs.length; k++) { const d = Math.abs(j - k), c = V[k] - (d ? 2 + 1.5 * Math.min(d, 8) : 0); if (c > v) { v = c; q = k; } } W.push(v + e[j]); b.push(q); }); V = W; B.push(b);
    }
    let j = V.indexOf(Math.max(...V)); const path = []; for (let x = O.length - 1; x >= 0; x--) { path[O[x]] = Fs[j]; if (B[x]) j = B[x][j]; }
    const near = [...path].sort((x, y) => x - y)[L >> 1]; let k = 0; path.forEach((F, i) => { if (move(cam, i, near - F)) k++; }); return k;
  }
  // לכל תמונה: כמה סביר שאצבע נמצאת על התו שנשמע באותו רגע, לכל מספור אפשרי
  function heard(cam, notes, open) {
    const S = [...notes].sort((a, b) => a.t - b.t); return cam.S.map(s => { let n = null; for (const x of S) { if (x.t > s.t + .01) break; n = x; } if (!n || s.t - n.t > .35) return null; const k = s.k.filter(Number.isFinite), f = open.map(o => n.m - o).filter(f => f > 0 && f <= 26); return G => Math.log(.05 + Math.max(0, ...f.flatMap(x => k.map(q => Math.exp(-.5 * ((G - q + .5 - x) / .45) ** 2))))); });
  }
  const slide = (cam, i, F) => { const b = plain(cam.rows[i], F); return move(cam, i, b != null ? F - b : N.slip(cam.rows[i], F)); };
  const centre = (s, F, half) => { const L = s.line?.[F - Math.round(s.k0m || 0)]; s.W = [L ? L[0] + L[1] * (s.km - L[2]) : s.W[0], half]; delete s.line; delete s.C; };
  const settle = (cam, i, F) => { slide(cam, i, F); centre(cam.S[i], F, cam.half ?? cam.S[i].W[1]); };
  // מספר הסריג: נקודות הסימון על הצוואר + התאמה בין היד לצלילים שנשמעו
  function calibrate(cam, notes, open) {
    const near = s => notes.find(n => Math.abs(n.t - s.t) < .2);
    const fit = () => { const ev = {}, rows = cam.S.map(s => ({ s, n: near(s) })).filter(x => x.n); for (let F = 12; F <= 48; F++) { let e = 0; for (const { s, n } of rows) e += Math.min(3, ...open.map(o => n.m - o).filter(f => f >= 0 && f <= 26).flatMap(f => (f === 0 ? [1.2] : s.k.filter(Number.isFinite).map(k => Math.abs(F - k + .5 - f))))); ev[F] = rows.length ? e / rows.length : 1.5; } return ev; };
    let fixed = gauge(cam, notes, open), ev = fit(), R = N.number(cam.rows, ev); let F = R[0].F;
    // אותו מערך סימונים מתאים גם 12 סריגים הצידה. התווים שנשמעו מכריעים: באיזה מהם אצבע באמת נמצאת על הצליל
    { const rows = heard(cam, notes, open).filter(Boolean), dot = Object.fromEntries(R.map(x => [x.F, x.dot])), lik = G => rows.reduce((v, f) => v + f(G), 0) / (rows.length || 1);
      const c = [F - 12, F, F + 12].filter(G => G >= 6 && (G === F || (dot[G] ?? 99) > dot[F] * .3)).map(G => [G, lik(G) + (G === F ? .12 : 0)]).sort((a, b) => b[1] - a[1]); if (rows.length >= 20 && c[0][0] !== F) { F = c[0][0]; R = N.number(cam.rows, ev); } }
    cam.S.forEach((s, i) => { if (slide(cam, i, F)) fixed++; });
    const hs = cam.S.map(s => s.W[1]).sort((x, y) => x - y), half = hs[hs.length >> 1];
    cam.half = half; cam.S.forEach(s => centre(s, F, half));
    ev = fit(); R = N.number(cam.rows, ev); const a = R.find(x => x.F === F) || { dot: 0, s: 0 }, two = R.find(x => x.F !== F && Math.abs(x.F - F) !== 12);
    return { F, sure: a.dot > 6 && a.s - two.s > 3, off: ev[F], dot: a.dot, gap: a.s - two.s, two, fixed };
  }
  // ארבע האצבעות: מקום לאורך הצוואר (k), ומקום לרוחב (1 = הצד של המיתר הגבוה)
  const fingers = (s, right) => N.TIPS.map((j, i) => { const q = N.along(s.b, s.tip[i][0], s.tip[i][1]); return [q.k, (q.v - s.W[0]) / Math.max(4, s.W[1]) * (right ? 1 : -1)]; });
  window.Eyes = { fingers, load, gray, fit, look, watch, calibrate, pack };
})();
