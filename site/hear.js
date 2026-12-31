// משמע לתווים: Basic Pitch מזהה צלילים, ואז בחירת קו המנגינה, טרמולו, פעמה וחלוקה לתיבות
(function (root) {
  const K = { HP: .1, JP: .13, J4: .05, VP: .12, VF: .25, sp: .8, si: .55, q8: .25, q16: 1.1, d3: 1.2, od: 1.2, o3: 1.2, sm: 2.5, tq: .098, tn: 3, to: .5, tj: .118, tw: .092, tm: 2.1, ts: .3, bt: 90, mo: 0 };
  const HO = .62, HD = .1, SR = 22050, HOP = 256, WIN = 43844, OV = 7680, STEP = WIN - OV, FPS = SR / HOP;
  let LO = 48, HI = 86, MID = 57; // טווח הכלי: מהמיתר הנמוך הפתוח ועד הסריג הגבוה
  const range = s => { LO = Math.max(21, Math.min(...s)); HI = Math.min(108, Math.max(...s) + (s[0] > 90 ? 12 : 24)); MID = Math.min(57, LO + 9); };

  // ---------- הרצת הרשת ----------
  // המעבד הגרפי של טלפונים מחשב בחצי דיוק, ואז חלק מהרשת מחזיר ערכים ריקים. לכן המנוע הראשי הוא WASM: אותו חישוב מלא בכל מכשיר
  let model = null, eng = '', script = null; const bad = new Set();
  async function wasm() {
    const tf = root.tf; await script('tf-wasm.js'); const simd = await tf.env().getAsync('WASM_HAS_SIMD_SUPPORT'); await script(simd ? 'wasm-simd.js' : 'wasm-plain.js');
    // הקובץ מגיע מהזיכרון, ולכן עובד גם בלי רשת
    const b = atob(root.TFW), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const F = root.fetch;
    root.fetch = (p, o) => (/tfw\/.*\.wasm$/.test(p?.url || p) ? Promise.resolve(new Response(u, { headers: { 'Content-Type': 'application/wasm' } })) : F.call(root, p, o)); tf.wasm.setWasmPaths('tfw/'); tf.env().set('WASM_HAS_MULTITHREAD_SUPPORT', false);
    try { if (!(await tf.setBackend('wasm'))) throw Error('wasm'); await tf.ready(); } finally { root.fetch = F; root.TFW = 1; }
  }
  async function setup(load_) {
    script = load_ || script; if (script) { await script('tf.js'); await script('pitch-model.js'); } const tf = root.tf; if (eng && !bad.has(eng)) return eng;
    for (const k of ['wasm', 'webgl', 'cpu']) {
      if (bad.has(k) || (k === 'wasm' && !script)) continue;
      try { if (k === 'wasm') await wasm(); else { if (!(await tf.setBackend(k))) throw Error(k); await tf.ready(); if (k === 'webgl' && !tf.env().getBool('WEBGL_RENDER_FLOAT32_ENABLED')) throw Error('half'); } model = null; return (eng = k); } catch (e) { console.warn('engine', k, e?.message || e); bad.add(k); }
    }
    throw { code: 'engine' };
  }
  async function load() {
    if (model) return model;
    const tf = root.tf, M = root.PITCH_MODEL, b = atob(M.w), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    await tf.ready();
    return (model = await tf.loadGraphModel({ load: async () => ({ modelTopology: M.t, weightSpecs: M.s, weightData: u.buffer }) }));
  }
  // ערך ריק בתוצאה הוא תקלה בחישוב ולא שקט בהקלטה: עוברים למנוע הבא ומתחילים מחדש
  async function infer(x, on, signal) {
    for (;;) { await setup(); try { return await pass(x, on, signal); } catch (e) { if (e?.code === 'cancelled') throw e; console.warn('engine failed', eng, e?.message || e); bad.add(eng); model = null; } }
  }
  async function pass(x, on, signal) {
    const tf = root.tf, m = await load(), N = Math.ceil(x.length / HOP) + 1, F = new Float32Array(N * 88), O = new Float32Array(N * 88);
    const W = Math.ceil(x.length / STEP);
    for (let w = 0; w < W; w++) {
      if (signal?.aborted) throw { code: 'cancelled' };
      const a = new Float32Array(WIN), s = w * STEP - OV / 2;
      for (let i = Math.max(0, -s); i < WIN && s + i < x.length; i++) a[i] = x[s + i];
      const [f, o] = tf.tidy(() => m.execute(tf.tensor(a, [1, WIN, 1]), ['Identity_1', 'Identity_2']));
      const [fd, od] = await Promise.all([f.data(), o.data()]); f.dispose(); o.dispose();
      const T = fd.length / 88;
      for (let i = 0; i < fd.length; i += 7) if (fd[i] !== fd[i] || od[i] !== od[i]) throw Error('nan');
      for (let t = 15; t < T - 15; t++) {
        const g = Math.round((s + t * HOP) / HOP); if (g < 0 || g >= N) continue;
        for (let p = 0; p < 88; p++) { F[g * 88 + p] = Math.max(F[g * 88 + p], fd[t * 88 + p]); O[g * 88 + p] = Math.max(O[g * 88 + p], od[t * 88 + p]); }
      }
      on?.((w + 1) / W); await new Promise(r => setTimeout(r));
    }
    return { F, O, N };
  }

  // ---------- צלילים בודדים ----------
  function notesOf({ F, O, N }, sens = 0, band = false, poly = false) {
    const on = .42 - sens * .12, fr = .28 - sens * .08, D = new Float32Array(N * 88); let mO = 0, mD = 0;
    for (let i = 0; i < O.length; i++) if (O[i] > mO) mO = O[i];
    for (let t = 2; t < N; t++) for (let p = 0; p < 88; p++) { const i = t * 88 + p, d = Math.min(F[i] - F[i - 88], F[i] - F[i - 176]); if (d > 0) { D[i] = d; if (d > mD) mD = d; } }
    const E = O.map((o, i) => Math.max(o, mD ? D[i] / mD * mO * .8 : 0)), out = [];
    for (let p = LO - 21; p <= HI - 21; p++) {
      const pk = [];
      for (let t = 1; t < N - 1; t++) { const v = E[t * 88 + p]; if (v >= on && v >= E[(t - 1) * 88 + p] && v > E[(t + 1) * 88 + p] && (!pk.length || t - pk.at(-1) > 4)) pk.push(t); }
      pk.forEach((t, k) => {
        const lim = pk[k + 1] ?? N; let e = t + 1, low = 0, sum = 0, top = 0;
        for (; e < lim && low < 8; e++) { const v = F[e * 88 + p]; if (v < fr) low++; else low = 0; sum += v; if (v > top) top = v; }
        e -= low; if (e - t < 4) return;
        out.push({ t: t / FPS, e: e / FPS, m: p + 21, o: O[t * 88 + p], up: top - Math.min(F[Math.max(0, t - 2) * 88 + p], F[Math.max(0, t - 3) * 88 + p]), a: .5 * Math.min(1, E[t * 88 + p]) + .5 * top });
      });
    }
    out.sort((a, b) => a.t - b.t || a.m - b.m);
    // הד של צליל קודם: אותו גובה, בלי פריטה ברורה ובלי עלייה בעוצמה, בזמן שתו אחר נפרט
    const real = out.filter(n => !(n.o < HO && out.some(q => q !== n && q.m !== n.m && Math.abs(q.t - n.t) < .06 && q.o > n.o + HD) && out.some(q => q.m === n.m && q.t < n.t && n.t - q.t < 1.2)));
    // צליל עילי של צליל נמוך: לא נמחק, רק מקבל פחות משקל. ההמשכיות של המנגינה תכריע באיזו אוקטבה היא
    real.forEach(n => { n.h = real.some(q => q !== n && [12, 19, 24].includes(n.m - q.m) && q.t < n.t + .05 && q.e > n.t + .02 && q.a > n.a * .8) ? 1 : 0; });
    if (poly) return real.filter(n => !n.h);
    // אותו תו באוקטבה מעל, כשיש שם צליל שהרשת שמעה אבל לא סימנה כפריטה
    const up = [];
    for (const n of real) {
      if (n.m + 12 > HI || real.some(q => q.m === n.m + 12 && Math.abs(q.t - n.t) < .09)) continue;
      const a = Math.round(n.t * FPS), z = Math.max(a + 3, Math.min(N, Math.round(n.e * FPS))); let v = 0; for (let t = a; t < z; t++) v = Math.max(v, F[t * 88 + n.m - 9]);
      if (v > K.VF) up.push({ ...n, m: n.m + 12, a: Math.min(n.a, .35 + v * .6), v: 1 });
    }
    return [...real, ...up].sort((a, b) => a.t - b.t || a.m - b.m);
  }

  // קו מנגינה אחד: השרשרת החזקה והרציפה ביותר
  function melody(ns) {
    const S = [], P = [];
    let bi = -1, bs = -1e9;
    for (let j = 0; j < ns.length; j++) {
      const n = ns[j], w = n.a - .22 + K.mo * (Math.min(1, n.o) - .6) + Math.min(.25, (n.e - n.t) * .5) + (n.m >= MID ? .12 : 0) + Math.max(-.1, Math.min(.14, (n.m - MID) * .008)) - (n.h ? K.HP : 0) - (n.v ? K.VP : 0);
      let best = 0, from = -1;
      for (let i = j - 1; i >= 0 && j - i < 90; i--) {
        const q = ns[i], g = n.t - q.t; if (g < .055) continue;
        const J = Math.abs(n.m - q.m), fade = g > 2 ? .5 : 1;
        // יציאה וחזרה ממרחק של אוקטבה בשביל צליל אחד או שניים היא כלי אחר, לא המנגינה
        const c = S[i] - fade * (.012 * J + (J > 4 ? K.J4 * (J - 4) : 0) + (J > 7 ? K.JP * (J - 7) : 0));
        if (c > best) { best = c; from = i; }
      }
      S[j] = best + w; P[j] = from; if (S[j] > bs) { bs = S[j]; bi = j; }
    }
    const r = []; for (let i = bi; i >= 0; i = P[i]) r.push({ ...ns[i] });
    r.reverse(); r.forEach((n, i) => { if (r[i + 1]) n.e = Math.min(n.e, r[i + 1].t); });
    return r;
  }
  // גלישה על המיתר: שרשרת צלילים קצרצרים בחצאי טונים היא דרך אל התו, לא תווים
  function clean(ns, all) {
    const out = [];
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i], a = ns[i + 1], p = out.at(-1), len = a ? a.t - n.t : 9;
      const J = q => Math.abs(q.m - n.m);
      if (a && p && len < .1 && Math.abs(a.m - p.m) <= 2 && J(a) >= 3 && J(p) >= 3) { p.e = a.t; continue; }
      if (a && p && len < .07 && a.m === p.m && n.o < .55) { p.e = a.t; continue; }
      if (a && len < .16 && J(a) && J(a) <= 4 && all.some(q => J(q) === 1 && Math.abs(q.t - n.t) < .05  && q.m !== a.m)) { ns[i + 1] = { ...a, t: n.t, gl: 1 }; continue; }
      out.push({ ...n });
    }
    return out;
  }
  function slides(ns) {
    const out = [];
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i], a = ns[i + 1], p = out.at(-1), len = a ? a.t - n.t : 9;
      if (a && len < .085 && a.m !== n.m && Math.abs(a.m - n.m) <= 2 && !n.tr && ((ns[i + 2] && ns[i + 2].t - a.t < .085 && Math.sign(ns[i + 2].m - a.m) === Math.sign(a.m - n.m)) || (p && p.sl && n.t - p.t < .09) || (p && Math.sign(n.m - p.m) === Math.sign(a.m - n.m) && Math.abs(a.m - n.m) === 1 && len < .07))) { n.sl = 1; ns[i + 1] = { ...a, t: a.sl ? a.t : n.t, gl: 1 }; continue; }
      out.push(n);
    }
    return out;
  }
  // רעד של אותו מיתר מיד אחרי הפריטה אינו תו חדש
  function settle(ns) {
    const out = [];
    for (const n of ns) { const p = out.at(-1); if (p && p.m === n.m && !n.tr && ((n.t - (p.tr ? p.e : p.t) < .17 && n.o < .6 && n.up < .13) || (n.o < .62 && n.up < .06 && n.t - p.e < .12))) p.e = n.e; else out.push(n); }
    return out;
  }
  // מיתר כפול או מפרט שנוגע פעמיים: שתי התחלות על אותו צליל בתוך פחות מעשירית שנייה הן פריטה אחת. הזמן הוא של החזקה מביניהן
  function twice(ns) {
    const out = [];
    for (const n of ns) { const p = out.at(-1); if (p && p.m === n.m && !p.tr && !n.tr && n.t - (p.t2 ?? p.t) < K.tw) { p.t2 = n.t; p.e = n.e; if (n.a > p.a + .08) p.t = n.t; p.a = Math.max(p.a, n.a); p.o = Math.max(p.o, n.o); } else out.push({ ...n }); }
    return out;
  }
  // טרמולו: רצף פריטות צפוף ושווה על אותו צליל הוא תו ארוך אחד. חזרה איטית יותר, או פריטה ברורה אחרי הפסקה, היא תו חדש
  function tremolo(ns) {
    const out = [], join = (i, j) => out.push({ ...ns[i], e: ns[j].e, a: Math.max(...ns.slice(i, j + 1).map(x => x.a)), tr: 1 });
    for (let i = 0; i < ns.length;) {
      let j = i; const G = []; while (ns[j + 1] && ns[j + 1].m === ns[i].m && ns[j + 1].t - ns[j].t < .36) { G.push(ns[j + 1].t - ns[j].t); j++; }
      // ברעד חלק מהפריטות לא נשמעות, ואז הרווחים הם כפולות של פריטה אחת. לכן מספיק שחלק מהרווחים צפופים
      const qk = G.map(g => g < K.tq), q = qk.filter(Boolean).length;
      if (q >= 2 && q / G.length >= K.ts) { let a = qk.indexOf(true), b = qk.lastIndexOf(true) + 1; while (a > 0 && G[a - 1] < K.tq * K.tm) a--; while (b < G.length && G[b] < K.tq * K.tm) b++; if (b - a >= K.tn) { for (let k = 0; k < a; k++) out.push(ns[i + k]); join(i + a, i + b); for (let k = b + 1; k <= G.length; k++) out.push(ns[i + k]); i = j + 1; continue; } }
      out.push(...ns.slice(i, j + 1)); i = j + 1;
    }
    const r = [];
    for (const n of out) { const p = r.at(-1); if (p && p.m === n.m && n.t - (p.tr ? p.e : p.t) < K.tj && !n.tr && n.o < K.to) p.e = n.e; else r.push({ ...n }); }
    return r;
  }

  // ---------- פעמה ----------
  // עד כמה התחלות התווים יושבות על רשת במחזור T (0 עד 1), נמדד מקומית כדי לסבול סטיות קטנות
  function lock(ns, T, span = 6) {
    if (ns.length < 3) return 0; let tot = 0, c = 0; const end = ns.at(-1).t, step = Math.max(span / 2, T);
    // מעט תווים נראים תמיד מסודרים במקרה, ולכן מורידים את מה שהיה יוצא גם מתווים אקראיים
    for (let s = 0; s < end; s += step) { let re = 0, im = 0, W = 0, Q = 0; for (const n of ns) { if (n.t < s || n.t > s + Math.max(span, T * 2.5)) continue; const z = 2 * Math.PI * n.t / T, w = n.w ?? n.a; re += w * Math.cos(z); im += w * Math.sin(z); W += w; Q += w * w; } if (W > 1.2 && Q < W * W * .9) { const r = (re * re + im * im - Q) / (W * W - Q); tot += Math.sqrt(Math.max(0, r)) * W; c += W; } }
    return c ? tot / c : 0;
  }
  // הליווי הנמוך מחזיק את הקצב גם כשהמנגינה חופשית, ולכן הוא מכריע כשהוא קיים
  function tempo(ns, bass = []) {
    if (ns.length < 4) return { bpm: 100, sure: 0 };
    // ליווי דליל אינו מחזיק קצב, ולכן משקלו לפי הצפיפות שלו
    const low = bass.length >= 6, bw = low ? Math.min(1, bass.length / Math.max(1, ns.at(-1).t - ns[0].t) / .9) : 0; let best = 100, bs = -1, bl = 0;
    for (let bpm = 50; bpm <= 210; bpm += .5) {
      const T = 60 / bpm, m = lock(ns, T) + lock(ns, T / 2) + .45 * lock(ns, T / 4);
      let v = m; if (low) v += bw * (1.6 * Math.max(lock(bass, T * 4, 12), .92 * lock(bass, T * 3, 12)) + .8 * lock(bass, T, 12));
      v *= Math.exp(-.5 * (Math.log2(bpm / 112) / .75) ** 2);
      if (v > bs) { bs = v; best = bpm; bl = bw > .6 ? Math.max(lock(bass, T * 4, 12), lock(bass, T, 12)) : m / 2.45; }
    }
    // המהירות המדויקת: שיפוע הפעמות שנמצאו בפועל לאורך כל הקטע
    const bt = beats(ns, best, bass).filter(t => t >= ns[0].t - .1 && t <= ns.at(-1).t + .1), n = bt.length; let fb = best;
    if (n > 7) { const mx = (n - 1) / 2, my = bt.reduce((a, b) => a + b, 0) / n; let u = 0, v = 0; bt.forEach((t, i) => { u += (i - mx) * (t - my); v += (i - mx) ** 2; }); const b = 60 * v / u; if (Math.abs(b / best - 1) < .04) fb = b; }
    return { bpm: Math.round(fb * 10) / 10, sure: bl };
  }
  // מעקב פעמות: ממשיך אחרי הנגן גם כשהקצב זז מעט
  function beats(ns, bpm, bass = []) {
    const T = 60 / bpm, f = 100, end = Math.max(...ns.map(n => n.e)) + T, L = Math.ceil((end + T) * f), env = new Float32Array(L);
    for (const n of ns) for (let k = -4; k <= 4; k++) { const i = Math.round(n.t * f) + k; if (i >= 0 && i < L) env[i] += (n.a + Math.min(.6, n.e - n.t)) * Math.exp(-.5 * (k / 1.8) ** 2); }
    for (const n of bass) for (let k = -4; k <= 4; k++) { const i = Math.round(n.t * f) + k; if (i >= 0 && i < L) env[i] += 1.5 * Math.min(1, n.w) * Math.exp(-.5 * (k / 1.8) ** 2); }
    const C = new Float32Array(L), B = new Int32Array(L).fill(-1), P = T * f;
    for (let i = 0; i < L; i++) {
      let b = 0, w = -1;
      for (let j = Math.max(0, Math.round(i - 1.6 * P)); j <= i - .6 * P; j++) { const v = C[j] - K.bt * Math.log2((i - j) / P) ** 2; if (v > b) { b = v; w = j; } }
      C[i] = env[i] + b; B[i] = w;
    }
    let e = Math.max(0, Math.floor(L - 1.4 * P)); for (let i = e; i < L; i++) if (C[i] > C[e]) e = i;
    const r = []; for (let i = e; i >= 0; i = B[i]) r.push(i / f); r.reverse();
    while (r[0] > ns[0].t - .02) r.unshift(r[0] - T);
    while (r.at(-1) < end) r.push(r.at(-1) + T);
    return r;
  }

  // ---------- תיבות ----------
  const VAL = [[16, 'w'], [12, 'h.'], [8, 'h'], [6, 'q.'], [4, 'q'], [3, '8.'], [2, '8'], [1, '16']];
  // au: {raw, bpm, grid, off, one}; מחזיר תיבות עם זמן מקורי לכל תו
  // איך מפצלים תו ארוך כדי שהפעמות ייראו לעין: תו שלא מתחיל על הפעמה נקשר אל הפעמה הבאה, חוץ מסינקופה רגילה
  function piece(p, n) {
    const b = p % 4; if (!b) return n < 5 || n === 6 || n % 4 === 0 ? n : n - n % 4;
    if (n <= 4 - b || (b === 2 && n === 4)) return n; return 4 - b;
  }
  function toBars(au, time) {
    const ns = au.raw.map(([t, e, m, a, tr, b, bn, alt, why]) => ({ t, e, m, a, tr, bn, alt, why }));
    if (!ns.length) return { bars: [], off: 0 };
    // צלילים שהתחילו יחד הם אירוע אחד
    const ev = []; for (const n of ns) { const p = ev.at(-1); if (p && n.t - p.t < .05 && !p.ms.includes(n.m)) { p.ms.push(n.m); p.e = Math.max(p.e, n.e); p.a = Math.min(p.a, n.a); } else ev.push({ t: n.t, e: n.e, ms: [n.m], a: n.a, bn: n.bn, alt: n.alt, why: n.why, tr: n.tr }); }
    const low = (au.bass || []).map(([t, w]) => ({ t, w })), g = au.grid || 4, st = 4 / g; let bt = beats(ns, au.bpm, low), k = 0;
    const pos = t => { while (k + 2 < bt.length && bt[k + 1] <= t) k++; while (k && bt[k] > t) k--; return (k + (t - bt[k]) / (bt[k + 1] - bt[k])) * 4; };
    // תו קישוט: נגיעה קצרצרה שנוחתת ישר על התו הבא, בצעד קטן. הוא נכתב כתו קטן לפני התו, ולא מקבל זמן משלו
    const T16 = 15 / au.bpm, main = []; let hang = [];
    ev.forEach((x, i) => {
      const y = ev[i + 1], p = ev[i - 1], d = y ? y.t - x.t : 9;
      if (y && x.ms.length === 1 && y.ms.length === 1 && d < Math.min(.095, T16 * .72) && Math.abs(y.ms[0] - x.ms[0]) <= 4 && y.ms[0] !== x.ms[0] && !x.tr && hang.length < 2 && y.e - y.t > d * 1.15 && (!p || x.t - p.t > d * 1.3 || hang.length)) { hang.push([x.t, x.e, x.ms[0]]); return; }
      if (hang.length) x.gr = hang; hang = []; main.push(x);
    });
    if (hang.length) main.push(...ev.slice(-hang.length)); ev.splice(0, ev.length, ...main);
    // הקצב: מחפשים את הכתיבה הסבירה ביותר לכל הרצף יחד, ולא מעגלים כל תו לבד.
    // שוקלים מרחק מהרשת, מרחק של ההפרש בין שכנים, ומחיר לכתיבה מסורבלת. אחר כך מיישרים את הפעמות לפי מה שנמצא וחוזרים
    const fit = () => {
      k = 0; const P = ev.map(x => pos(x.t)), n = P.length, R = Math.max(2, Math.ceil(1.6 / st)), S = [], B = [];
      const beatCost = q => { const m = ((q % 4) + 4) % 4; return m === 0 ? 0 : m === 2 ? K.q8 : m % 1 ? K.q16 * 1.6 : K.q16; };
      for (let i = 0; i < n; i++) {
        const c0 = Math.round(P[i] / st), C = []; for (let z = -R; z <= R; z++) C.push((c0 + z) * st); S[i] = []; B[i] = [];
        C.forEach((q, a) => {
          let best = i ? 1e9 : 0, from = -1; const own = ((P[i] - q) / K.sp) ** 2 + beatCost(q);
          if (i) S[i - 1].C.forEach((r, b) => { const L = q - r; if (L < st - .01 || S[i - 1][b] > 1e8) return; const w = P[i] - P[i - 1], odd = ((r % 2) + 2) % 2 !== 0, sg = K.si * Math.max(1, Math.sqrt(w / 4));
            const v = S[i - 1][b] + ((w - L) / sg) ** 2 + (L === 3 && !odd ? K.d3 : 0) + (odd && L !== 1 ? (L === 3 ? K.o3 : K.od) : 0) + (L > 4 && L % 2 ? K.od : 0); if (v < best) { best = v; from = b; } });
          S[i][a] = best + own; B[i][a] = from;
        }); S[i].C = C;
      }
      let a = 0; const l = S[n - 1]; l.forEach((v, i) => { if (v < l[a]) a = i; }); for (let i = n - 1; i >= 0; i--) { ev[i].q = Math.round(S[i].C[a] * 64) / 64; a = B[i][a]; }
    };
    fit();
    for (let r = 0; r < 2 && ev.length > 8; r++) { // המהירות המקומית: ישר שעובר דרך התווים הקרובים
      const N = bt.length, nb = []; for (let b = 0; b < N; b++) { let w = 0, x = 0, y = 0, xx = 0, xy = 0; for (const e of ev) { const u = e.q / 4 - b; if (Math.abs(u) > 7) continue; const v = Math.exp(-.5 * (u / K.sm) ** 2); w += v; x += v * u; y += v * e.t; xx += v * u * u; xy += v * u * e.t; } const D = w * xx - x * x; nb.push(w > 1.5 && D > 1e-3 ? (xx * y - x * xy) / D : null); }
      const T = 60 / au.bpm; if (!nb.some((v, i) => v != null && i && nb[i - 1] != null && (v - nb[i - 1] < T * .6 || v - nb[i - 1] > T * 1.7))) { nb.forEach((v, i) => { if (v == null) nb[i] = bt[i]; }); if (nb.every((v, i) => !i || v > nb[i - 1] + T * .3)) { bt = nb; fit(); } }
    }
    k = 0;
    ev.forEach((x, i) => { const nx = ev[i + 1]?.q, len = Math.max(st, Math.round((pos(x.e) - x.q) / st) * st); x.len = nx == null ? Math.min(16, len) : nx - x.q - len >= 4 ? len : nx - x.q; });
    const L = time ? time[0] * 16 / time[1] : 0;
    let off = au.off;
    if (L && off == null) { // תחילת התיבה: איפה יושבים התווים הארוכים והחזקים
      const w = new Float32Array(L); ev.forEach(x => (w[x.q % L] += (x.a + Math.min(8, x.len) * .16) * (low.length < 6 ? 1 : .4))); if (low.length < 4) w[ev[0].q % L] += .8;
      k = 0; for (const b of low) { const q = Math.round(pos(b.t)); w[((q % L) + L) % L] += 6 * b.w; } k = 0;
      off = 0; for (let i = 0; i < L; i += L % 4 ? 2 : 4) if (w[i] > w[off]) off = i;
    }
    off = L ? ((off % L) + L) % L : 0;
    const bars = []; let bar = null, at = 0;
    const base = L ? Math.floor((ev[0].q - off) / L) * L + off : ev[0].q;
    const put = (x, q, len, rest) => {
      let first = true;
      while (len > 0) {
        const bi = L ? Math.floor((q - base) / L) : 0; if (!bars[bi]) bars[bi] = { sys: 0, ev: [] };
        const room = L ? L - ((q - base) % L) : 1e9, n = Math.min(len, room), [v, d] = VAL.find(z => z[0] <= (st === 1 && L && L % 4 === 0 ? piece((((q - base) % L) + L) % L, n) : n)); len -= v; q += v;
        bars[bi].ev.push(rest ? { rest: 1, d } : { x, d, t: first ? x.t : null, tie: len > 0, ...(first && x.gr ? { gr: x.gr } : {}) }); first = false;
      }
    };
    ev.forEach((x, i) => { const nx = ev[i + 1]?.q ?? x.q + x.len; if (!i && x.q > base && L) put(null, base, x.q - base, true); put(x, x.q, x.len); if (nx > x.q + x.len) put(null, x.q + x.len, nx - x.q - x.len, true); });
    for (let i = 0; i < bars.length; i++) bars[i] ??= { sys: 0, ev: [{ rest: 1, d: 'w' }] };
    return { bars, off };
  }

  // כיוון ההקלטה: כמה סנט היא מוסטת מלה 440. הקלטות ישנות כמעט תמיד מוסטות
  function detune(x) {
    const n = 8192, W = new Float32Array(n).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n)); let re = 0, im = 0, tot = 0;
    const hop = Math.max(n, Math.floor((x.length - n) / 60));
    for (let s = 0; s + n <= x.length; s += hop) {
      const R = new Float64Array(n), I = new Float64Array(n); for (let i = 0; i < n; i++) R[i] = x[s + i] * W[i];
      for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = R[i]; R[i] = R[j]; R[j] = t; } }
      for (let L = 2; L <= n; L <<= 1) { const a = -2 * Math.PI / L, h = L >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), d = Math.sin(a * k); for (let i = k; i < n; i += L) { const p = i + h, u = R[p] * c - I[p] * d, v = R[p] * d + I[p] * c; R[p] = R[i] - u; I[p] = I[i] - v; R[i] += u; I[i] += v; } } }
      const M = k => Math.log(Math.hypot(R[k], I[k]) + 1e-9), lo = Math.ceil(220 * n / SR), hi = Math.floor(1400 * n / SR); let mx = 0; for (let k = lo; k < hi; k++) mx = Math.max(mx, Math.hypot(R[k], I[k]));
      for (let k = lo; k < hi; k++) { const m = Math.hypot(R[k], I[k]); if (m < mx * .15) continue; const a = M(k - 1), b = M(k), c = M(k + 1); if (b <= a || b < c) continue; const f = (k + .5 * (a - c) / (a - 2 * b + c)) * SR / n, z = 2 * Math.PI * 12 * Math.log2(f / 440), w = Math.sqrt(m / mx); re += w * Math.cos(z); im += w * Math.sin(z); tot += w; }
    }
    return tot && Math.hypot(re, im) / tot > .3 ? Math.atan2(im, re) / (2 * Math.PI) * 100 : 0;
  }
  // אימות: מודדים את התדר האמיתי של כל תו, לפי שלושה צלילים עיליים. סטייה ברורה של חצי טון ומעלה מתקנת את התו, וספק מסומן.
  // תו שיושב בין שני צלילים הוא מתיחה של המיתר: מתיחה רק מעלה, ולכן התו הכתוב הוא הצליל שמתחת. מהלך הגובה נשמר בסנטים ב-b
  function verify(ns, x) {
    const probe = (t, dur, m) => {
      const a = Math.floor(t * SR), len = Math.min(x.length - a, Math.floor(dur * SR)); if (len < 1100) return null;
      const st = len > 3300 ? 2 : 1, M = Math.floor(len / st), y = new Float32Array(M); for (let i = 0; i < M; i++) y[i] = (st === 2 ? x[a + 2 * i] + (x[a + 2 * i + 1] || 0) : x[a + i]) * (.5 - .5 * Math.cos(2 * Math.PI * i / M));
      const mag = f => { const w = 2 * Math.PI * f * st / SR; if (w > 2.6) return 0; const c = 2 * Math.cos(w); let p = 0, q = 0; for (let i = 0; i < M; i++) { const z = y[i] + c * p - q; q = p; p = z; } return Math.sqrt(Math.max(0, p * p + q * q - c * p * q)) / M; };
      const S = c => { const f = 440 * 2 ** ((c - 69) / 12); return Math.log(2e-5 + mag(f)) + .8 * Math.log(2e-5 + mag(2 * f)) + .5 * Math.log(2e-5 + mag(3 * f)); };
      const v = []; let k = 0; for (let i = 0; i <= 32; i++) { v[i] = S(m - 1.6 + i * .1); if (v[i] > v[k]) k = i; }
      const [l, c, r] = [v[k - 1], v[k], v[k + 1]], fine = l != null && r != null && l - 2 * c + r < 0 ? .5 * (l - r) / (l - 2 * c + r) : 0;
      const me = Math.max(v[15], v[16], v[17]), lo = Math.max(v[5], v[6], v[7]), hi = Math.max(v[25], v[26], v[27]); return { d: -1.6 + (k + fine) * .1, gain: v[k] - me, side: Math.max(lo, hi) > me - .35 ? (hi > lo ? 1 : -1) : 0 };
    };
    const z = ns.map(n => probe(n.t + .02, Math.min(.3, n.e - n.t - .01), n.m)), ok = z.filter(Boolean).map(q => q.d).sort((a, b) => a - b), med = ok.length > 5 ? ok[ok.length >> 1] : 0;
    ns.fixed = ns.bent = 0;
    ns.forEach((n, i) => {
      const q = z[i]; if (!q) return; const d = q.d - med, len = n.e - n.t;
      // מהלך הגובה לאורך התו, רק כשיש סימן לתזוזה
      if (len >= .13 && q.gain > .5) {
        const w = Math.max(.07, Math.min(.12, len / 2.2)), K = Math.max(2, Math.min(6, Math.round(len / .09))), c = [];
        for (let k = 0; k < K; k++) { const r = probe(n.t + .015 + (len - w - .02) * k / (K - 1), w, n.m); if (r) c.push(r.d - med); }
        const jump = c.some((v, k) => k && Math.abs(v - c[k - 1]) > .85), top = c.length ? [...c].sort((a, b) => a - b)[Math.floor((c.length - 1) * .6)] : 0;
        if (c.length > 1 && !jump) {
          const f = top - Math.floor(top), base = f >= .28 && f <= .8 && !(top < 0 && top > -.4) ? Math.floor(top) : Math.round(top);
          if (Math.abs(base) <= 1 && Math.abs(top) >= .28) {
            if (base) { n.m += base; ns.fixed++; }
            const b = c.map(v => Math.round((v - base) * 100)); if (b.some(v => Math.abs(v) >= 25)) { n.b = b; if (top - base >= .28) { n.bn = Math.round((top - base) * 100); ns.bent++; } }
            return;
          }
        }
      }
      if (Math.abs(d) >= .75 && q.gain > 1.2) { n.m += Math.sign(d) * Math.round(Math.abs(d)); n.a = Math.min(n.a, .45); ns.fixed++; } else if (Math.abs(d) > .36 && q.gain > .5) { n.why = 1; n.alt = n.m + Math.sign(d); } else if (q.side && q.gain > -.35) { n.why = 2; n.alt = n.m + q.side; }
    });
    return ns;
  }
  // צליל מעבר: האצבע החליקה בין שני תווים, ובדרך נשמע לרגע צליל שלא שייך לשיר. הוא נבלע בתו שלפניו
  function glides(ns, mark) {
    const w = Array(12).fill(0); let tot = 0; for (const n of ns) { const d = Math.min(1, n.e - n.t); w[n.m % 12] += d; tot += d; }
    // שבעת הצלילים שמכסים הכי הרבה מהשיר לעולם אינם צלילי מעבר
    let home = null, hv = -1; for (const D of [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 11], [0, 1, 4, 5, 7, 8, 11]]) for (let k = 0; k < 12; k++) { const c = D.reduce((a, d) => a + w[(d + k) % 12], 0); if (c > hv) { hv = c; home = new Set(D.map(d => (d + k) % 12)); } }
    const out = []; let cut = 0;
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i], p = out.at(-1); let j = i; while (ns[j + 1] && ns[j + 1].m === n.m && ns[j + 1].t - ns[j].e < .06) j++;
      const q = ns[j + 1], z = ns[j], odd = !home.has(n.m % 12) && w[n.m % 12] / tot < .025;
      if (odd && p && q && z.e - n.t < .32 && n.t - p.e < .08 && q.t - z.e < .08 && (n.m - p.m) * (q.m - n.m) > 0 && Math.abs(q.m - p.m) <= 4) { cut += j - i + 1; if (mark) { for (let k = i; k <= j; k++) { ns[k].why = 4; ns[k].alt = p.m; out.push(ns[k]); } } else p.e = z.e; i = j; continue; }
      out.push(n);
    }
    return Object.assign(out, { cut });
  }
  // samples: מונו 22050
  async function run(x, { on, signal, ...opt } = {}) {
    // עוצמה אחידה לפני הזיהוי
    let mx = 0; for (const v of x) if (Math.abs(v) > mx) mx = Math.abs(v);
    if (mx < 1e-4) throw { code: 'silent' };
    if (mx < .5) x = x.map(v => v * .7 / mx);
    const cents = detune(x), k = Math.abs(cents) > 14 ? 2 ** (-cents / 1200) : 1;
    if (k !== 1) { const y = new Float32Array(Math.floor((x.length - 1) / k)); for (let i = 0; i < y.length; i++) { const p = i * k, j = p | 0; y[i] = x[j] + (x[j + 1] - x[j]) * (p - j); } x = y; }
    const all = finish(await infer(x, on, signal), opt); if (!opt.poly) { verify(all, x); glides(all, true); }
    // בוחרים את הדגימות לצליל הכלי לפני שמחזירים את הזמנים למקור
    const tone = opt.poly || opt.band || typeof Tone === 'undefined' ? null : Tone.analyze(x, all);
    // רשרושים לפני הנגינה ואחריה: צליל שקט פי שמונה ומעלה מהרגיל אינו תו
    const rms = n => { const a = Math.max(0, Math.floor(n.t * SR)), z = Math.min(x.length, a + Math.floor(Math.min(.2, Math.max(.06, n.e - n.t)) * SR)); let e = 0; for (let i = a; i < z; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, z - a)); };
    const lv = all.map(rms), md = [...lv].sort((a, b) => a - b)[lv.length >> 1] || 0, ns = Object.assign(all.filter((_, i) => lv[i] > md * .125), { bass: all.bass, ch: all.ch, bs: all.bs, post: all.post }); ns.forEach(n => { n.t *= k; n.e *= k; }); ns.bass.forEach(b => (b.t *= k)); return { notes: ns, tone, cents: k === 1 ? 0 : Math.round(cents) };
  }
  // צליל בודד הרבה לפני תחילת הנגינה הוא רעש של ההקלטה, לא תו
  const head = ns => { while (ns.length > 24 && ns[1].t - ns[0].t > 2.5 && ns[0].e - ns[0].t < .6) ns.shift(); return ns; };
  function finish(post, { poly, sens, band, trem = true } = {}) {
    const all = notesOf(post, sens, false, poly); let ns = band ? all.filter(n => n.m >= MID - 2) : all;
    if (!poly) ns = melody(ns).filter((n, i, z) => !(z[i - 1] && z[i + 1] && z[i - 1].m === z[i + 1].m && z[i + 1].t - z[i - 1].t < .45 && [12, 19, 24].includes(n.m - z[i - 1].m)));
    if (!poly) ns = slides(clean(ns, all)); if (trem) ns = tremolo(ns); if (!poly) ns = twice(settle(ns));
    // נקישת סיום של ההקלטה אינה תו
    if (ns.length > 3 && ns.at(-1).e - ns.at(-1).t < .3 && ns.at(-1).t - ns.at(-2).t > .3) ns.pop();
    // הליווי: צלילים נמוכים שלא שייכים למנגינה
    ns.bass = poly ? [] : all.filter(n => !n.v && n.m <= MID && n.a > .45 && n.e - n.t > .14 && !ns.some(q => q.t < n.t + .06 && q.e > n.t - .06 && (q.m === n.m || q.m < MID + 5))).map(n => ({ t: n.t, m: n.m, w: Math.min(1, n.a) * (.3 + Math.min(1.7, n.e - n.t)) * (n.m < MID - 2 ? 1 : .5) }));
    // כמה זמן נשמע כל צליל מתוך 12, לזיהוי הסולם
    const ch = Array(12).fill(0), bs = Array(12).fill(0); for (const n of all) if (!n.v && !n.h) ch[n.m % 12] += n.a * Math.min(1, n.e - n.t); for (const b of ns.bass) bs[b.m % 12] += b.w;
    ns.ch = ch; ns.bs = bs; ns.post = post; return ns;
  }
  const api = { K, setup, engine: () => eng, head, range, verify, glides, SR, run, detune, finish, infer, load, notesOf, melody, settle, slides, tremolo, twice, tempo, lock, beats, toBars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Hear = api;
})(typeof self !== 'undefined' ? self : this);
