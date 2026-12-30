// מסע השיר: הרעיון שממנו הוא נולד, איך הוא מתפתח, איפה השיא ולאן הוא שואף. הכול נמדד מול צליל הבית של הסולם שנבחר
(function (root) {
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; }, mod = (a, n) => ((a % n) + n) % n;
  // כמה הצליל רוצה לזוז: 0 בית, 1 מושך חזק. נגזר ממקומו מול צליל הבית
  const PULL = [0, .9, .65, .25, .3, .6, .95, .15, .6, .5, .7, .9];
  function phrases(q) {
    const m = med(q.map(x => x.d)), L = []; let a = 0; const brk = i => i === q.length - 1 || q[i + 1].t - q[i].e > .4 || q[i].d > Math.max(.62, m * 2.3);
    for (let i = 0; i < q.length; i++) if (brk(i)) { L.push([a, i]); a = i + 1; }
    const len = r => q[r[1]].e - q[r[0]].t; for (let i = 0; i < L.length; i++) if (len(L[i]) < 1.6 || L[i][1] - L[i][0] < 2) { const j = i && (i === L.length - 1 || q[L[i][0]].t - q[L[i - 1][1]].e <= q[L[i + 1][0]].t - q[L[i][1]].e) ? i - 1 : i; if (L[j + 1]) { L.splice(j, 2, [L[j][0], L[j + 1][1]]); i = Math.max(-1, j - 1); } }
    const out = []; const cut = r => { if (len(r) <= 10 || r[1] - r[0] < 7) return out.push(r); let b = -1, at = 0; const mid = (r[0] + r[1]) / 2; for (let i = r[0] + 2; i < r[1] - 2; i++) { const v = q[i].d * (1 - Math.abs(i - mid) / (r[1] - r[0]) * .9); if (v > b) { b = v; at = i; } } cut([r[0], at]); cut([at + 1, r[1]]); }; L.forEach(cut); return out;
  }
  function motif(q, sc, pc) {
    // צעדים בתוך הסולם, כדי שאותו רעיון יזוהה גם כשהוא עולה או יורד מדרגה
    const deg = q.map(x => { const k = sc.indexOf(mod(x.m - pc, 12)); return k < 0 ? null : Math.floor((x.m - pc) / 12) * sc.length + k; }); let best = null;
    for (let n = 6; n >= 3; n--) {
      const M = new Map(); for (let i = 0; i + n <= q.length; i++) { const w = deg.slice(i, i + n); if (w.includes(null) || new Set(w).size < 3) continue; if (q.slice(i + 1, i + n).some((x, k) => x.t - q[i + k].e > .5)) continue; const k = w.slice(1).map((v, j) => v - w[j]).join(); if (!M.has(k)) M.set(k, []); const L = M.get(k); if (!L.length || i - L.at(-1) >= n) L.push(i); }
      for (const [k, at] of M) { if (at.length < 3) continue; const v = at.length * (n - 1.4) * (1 + .12 * (new Set(at.map(i => deg[i])).size > 1)); if (!best || v > best.v) best = { v, n, at, k }; }
    }
    if (!best) return null; const base = deg[best.at[0]]; return { k: best.k, n: best.n, at: best.at, same: best.at.filter(i => deg[i] === base).length, moved: best.at.filter(i => deg[i] !== base) };
  }
  function analyse(q, key, sc) {
    if (q.length < 20) return null; const pc = key.pc, rel = m => mod(m - pc, 12), lo = Math.min(...q.map(x => x.m)), hi = Math.max(...q.map(x => x.m));
    const P = phrases(q).map(r => { const e = q[r[1]], k = rel(e.m); return { r, end: e.m, rest: k === 0 ? 2 : k === 7 || k === 3 || k === 4 ? 1 : 0, top: Math.max(...q.slice(r[0], r[1] + 1).map(x => x.m)), len: e.e - q[r[0]].t }; });
    const pairs = []; for (let i = 0; i + 1 < P.length; i++) if (P[i].rest < 2 && P[i + 1].rest === 2) { pairs.push([i, i + 1]); i++; }
    // קו המתח: גובה, משיכה הביתה וצפיפות, מוחלקים על כשלוש שניות
    const T0 = q[0].t, T1 = q.at(-1).e, N = 120, dens = t => q.filter(x => Math.abs(x.t - t) < 1.5).length, dm = Math.max(...q.map(x => dens(x.t))), curve = Array.from({ length: N }, (_, i) => { const t = T0 + (T1 - T0) * i / (N - 1); let s = 0, w = 0; for (const x of q) { const d = Math.exp(-(((x.t + x.d / 2 - t) / 1.6) ** 2)) * Math.min(1, x.d); s += d * (.45 * (x.m - lo) / Math.max(1, hi - lo) + .35 * PULL[rel(x.m)]); w += d; } return { t, v: (w ? s / w : 0) + .2 * dens(t) / dm }; });
    // שיא: הצליל הגבוה שגם נשאר, לא נגיעה חולפת
    const md = med(q.map(x => x.d)), c = q.map((x, i) => ({ i, m: x.m, d: x.d })).filter(x => x.d >= md * .8), top = Math.max(...c.map(x => x.m)), peak = c.filter(x => x.m === top).reduce((a, b) => (b.d > a.d ? b : a));
    // לאן הולכים מכל צליל
    const go = {}; for (let i = 0; i + 1 < q.length; i++) { if (q[i + 1].t - q[i].e > .5) continue; const a = rel(q[i].m), b = rel(q[i + 1].m); if (a === b) continue; (go[a] ??= { n: 0, to: {} }).n++; go[a].to[b] = (go[a].to[b] || 0) + 1; }
    const flow = Object.entries(go).filter(([, g]) => g.n >= 8).map(([a, g]) => { const [b, k] = Object.entries(g.to).sort((x, y) => y[1] - x[1])[0]; return { a: +a, b: +b, p: k / g.n, n: g.n, home: (g.to[0] || 0) / g.n }; }), pull = flow.filter(f => f.a !== 0 && f.home >= .3).sort((a, b) => b.home - a.home)[0] || null;
    const W = Array(12).fill(0); q.forEach(x => (W[rel(x.m)] += x.d)); const all = W.reduce((a, b) => a + b, 0), last = P.at(-1);
    return { P, pairs, curve, peak: { i: peak.i, m: top, at: (q[peak.i].t - T0) / (T1 - T0) }, motif: motif(q, sc, pc), flow, pull, home: W[0] / all, ends: [0, 1, 2].map(k => P.filter(p => p.rest === k).length), last, lo, hi, cont: next(q, pc, P, hi) };
  }
  // המשכים אפשריים, רק מצעדים שכבר נוגנו בשיר: כל שלושה תווים רצופים מבוססים על מה שהופיע בו
  function next(q, pc, P, hi) {
    const T = new Map(), B = new Map(), add = (M, k, m) => { if (!M.has(k)) M.set(k, new Map()); const z = M.get(k); z.set(m, (z.get(m) || 0) + 1); }; for (let i = 1; i < q.length; i++) { add(B, q[i - 1].m, q[i].m); if (i > 1) add(T, q[i - 2].m + '_' + q[i - 1].m, q[i].m); }
    const n = Math.max(7, Math.min(12, med(P.map(p => p.r[1] - p.r[0] + 1)))), rel = m => mod(m - pc, 12), s0 = [q.at(-2).m, q.at(-1).m], prob = (a, b) => { const t = T.get(a + '_' + b), u = B.get(b), o = new Map(); if (u) { const z = [...u.values()].reduce((x, y) => x + y, 0); u.forEach((v, m) => o.set(m, .35 * v / z)); } if (t) { const z = [...t.values()].reduce((x, y) => x + y, 0); t.forEach((v, m) => o.set(m, (o.get(m) || 0) + .65 * v / z)); } return o; };
    const goal = { home: (m, k) => rel(m) === 0, open: m => [2, 7, 5].includes(rel(m)), rise: m => m >= hi - 2 }, out = {};
    for (const g in goal) {
      let beam = [{ s: [...s0], v: 0 }]; for (let i = 0; i < n; i++) { const nx = []; for (const b of beam) for (const [m, p] of prob(b.s.at(-2), b.s.at(-1))) { const w = b.s.slice(2), rep = w.filter(x => x === m).length, aba = b.s.at(-2) === m ? .55 : 0, up = g === 'rise' ? .22 * (m - b.s.at(-1)) * (i > 1 ? 1 : .3) : 0; nx.push({ s: [...b.s, m], v: b.v + Math.log(p + 1e-6) * .6 - aba - rep * .28 + up }); } const seen = new Set(); beam = nx.sort((a, b) => b.v - a.v).filter(b => { const k = b.s.slice(-3).join() + '|' + b.s.length; const c = [...seen].filter(x => x === k).length; seen.add(k); return !c; }).slice(0, 90); }
      const ok = beam.filter(b => goal[g](b.s.at(-1))); if (ok.length) out[g] = ok[0].s.slice(2);
    }
    // המקצב נלקח ממשפט אמיתי בשיר
    const src = [...P].sort((a, b) => Math.abs(a.r[1] - a.r[0] + 1 - n) - Math.abs(b.r[1] - b.r[0] + 1 - n))[0], D = q.slice(src.r[0], src.r[1] + 1).map(x => Math.min(.8, x.d)); while (D.length < n) D.push(D[D.length % 4]); D.length = n; D[n - 1] = Math.max(1, D[n - 1]); return { m: out, d: D };
  }
  // האם המשפטים נחים על צליל הבית שנבחר? אם הם נחים בבירור על בית של סולם אחר שגם הוא מתאים, מתריעים ולא משנים
  function doubt(J, key, cands) {
    const n = J.P.length, W = Array(12).fill(0); J.P.forEach(p => W[mod(p.end, 12)]++); if (n < 8) return null; const f = pc => (W[pc] + .5 * W[(pc + 7) % 12]) / n, me = f(key.pc);
    const b = cands.filter(c => c.pc !== key.pc).map(c => ({ ...c, f: f(c.pc), n: W[c.pc] })).sort((x, y) => y.f - x.f)[0]; return b && b.f - me > .22 && b.n >= 3 ? { ...b, mine: W[key.pc], total: n, fifth: W[(b.pc + 7) % 12] } : null;
  }
  // מה משותף לכמה שירים
  function common(L) {
    if (L.length < 2) return null; const a = L.map(x => x.J), avg = f => a.reduce((s, x) => s + f(x), 0) / a.length; const ends = a.reduce((s, x) => s.map((v, i) => v + x.ends[i]), [0, 0, 0]), n = ends.reduce((x, y) => x + y, 0);
    return { n: L.length, len: med(a.flatMap(x => x.P.map(p => p.len))), home: ends[2] / n, open: ends[0] / n, peak: a.map(x => x.peak.at), seeds: Object.entries(L.reduce((o, x) => { const k = x.J.motif?.k; if (k) (o[k] ??= []).push(x); return o; }, {})).filter(([, v]) => v.length > 1).sort((x, y) => y[1].length - x[1].length)[0]?.[1] || null, moved: avg(x => (x.motif ? x.motif.moved.length / x.motif.at.length : 0)) };
  }
  const api = { analyse, phrases, motif, common, doubt, PULL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Journey = api;
})(typeof self !== 'undefined' ? self : this);
