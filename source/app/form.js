// מבנה השיר: אילו קטעים חוזרים, במה החזרה שונה, ומה אפשר ללמוד מזה על הנגינה
(function (root) {
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // חזרות על אותו צליל (טרמולו) נספרות כתו אחד ארוך
  function melody(raw) {
    const q = []; for (let i = 0; i < raw.length; i++) { const [t, e, m] = raw[i], p = q.at(-1); if (p && p.m === m && t - p.e < .3) { p.e = e; p.z = i; p.n++; } else q.push({ m, t, e, a: i, z: i, n: 1 }); }
    q.forEach((x, i) => (x.d = Math.min(1.6, (q[i + 1]?.t ?? x.e) - x.t))); return q;
  }
  const W = x => Math.min(1.5, .45 + 1.2 * Math.sqrt(x.d)), pair = (a, b) => { const d = Math.abs(a.m - b.m); return d === 0 ? (W(a) + W(b)) / 2 * (Math.min(a.d, b.d) / Math.max(a.d, b.d) > .3 ? 1 : .75) : d <= 2 ? -1.6 : -2.2; }, gap = x => -1.5 - .35 * Math.min(1, x.d);
  // יישור מקומי: שני הקטעים הדומים ביותר. free=false כשמשווים רצף לעצמו, ואז הם לא חופפים
  function local(A, B, self, mask) {
    const n = A.length, m = B.length, H = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)), T = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); let best = 0, bi = 0, bj = 0;
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      if ((self && B[j - 1].t - A[i - 1].t < 4) || mask?.(i - 1, j - 1)) continue;
      const d = H[i - 1][j - 1] + pair(A[i - 1], B[j - 1]), u = H[i - 1][j] + gap(A[i - 1]), l = H[i][j - 1] + gap(B[j - 1]), v = Math.max(0, d, u, l); H[i][j] = v; T[i][j] = v <= 0 ? 0 : v === d ? 1 : v === u ? 2 : 3; if (v > best) { best = v; bi = i; bj = j; }
    }
    const P = []; let i = bi, j = bj; while (i > 0 && j > 0 && T[i][j]) { const k = T[i][j]; P.push([k === 3 ? -1 : i - 1, k === 2 ? -1 : j - 1]); if (k !== 3) i--; if (k !== 2) j--; } return { s: best, P: P.reverse() };
  }
  // רף מקריות: מערבבים את השיר בגושים של שישה תווים ובודקים כמה דמיון נשאר. רק חזרה חזקה מזה נחשבת
  function chance(q) {
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, v = [];
    for (let k = 0; k < 6; k++) { const c = []; for (let i = 0; i < q.length; i += 6) c.push(q.slice(i, i + 6)); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } const r = c.flat().map((x, i) => ({ ...x, t: q[i].t })); v.push(local(q, r, false).s); }
    return v.reduce((a, b) => a + b, 0) / v.length;
  }
  function repeats(q) {
    const floor = Math.max(7, chance(q) * 1.15), out = [], used = [];
    for (let k = 0; k < 14; k++) {
      const r = local(q, q, true, (i, j) => used.some(u => i >= u[0] && i <= u[1] && j >= u[2] && j <= u[3])); if (r.s < Math.max(9, floor * .6)) break;
      const A = r.P.map(p => p[0]).filter(x => x >= 0), B = r.P.map(p => p[1]).filter(x => x >= 0), a = [A[0], A.at(-1)], b = [B[0], B.at(-1)]; used.push([a[0], a[1], b[0], b[1]]);
      if (a[1] >= b[0]) continue; const len = Math.min(q[a[1]].e - q[a[0]].t, q[b[1]].e - q[b[0]].t); if (len < 4.5) continue;
      const same = r.P.filter(([i, j]) => i >= 0 && j >= 0 && q[i].m === q[j].m).length / r.P.length; if (same < .5) continue; out.push({ a, b, P: r.P, s: r.s, same, len, sure: r.s >= floor });
    }
    return { list: out, floor };
  }

  // קבוצות: כל הפעמים שבהן אותו קטע חוזר
  function parts(q, list) {
    const G = [], span = r => [q[r[0]].t, q[r[1]].e], ov = (x, y) => { const [a, b] = span(x), [c, d] = span(y); return Math.max(0, Math.min(b, d) - Math.max(a, c)) / Math.min(b - a, d - c); };
    for (const x of [...list].sort((p, r) => r.s - p.s)) {
      const find = r => G.find(g => g.at.some(z => ov(z.r, r) > .6)), ga = find(x.a), gb = find(x.b), hit = r => G.some(g => g.at.some(z => ov(z.r, r) > .15));
      if (ga && gb) continue; const g = ga || gb;
      if (g) { const r = ga ? x.b : x.a; if (!hit(r)) { g.at.push({ r, sure: x.sure }); g.pairs.push(x); } } else if (!hit(x.a) && !hit(x.b)) G.push({ at: [{ r: x.a, sure: true }, { r: x.b, sure: x.sure }], pairs: [x], sure: x.sure });
    }
    G.forEach(g => g.at.sort((a, b) => a.r[0] - b.r[0])); return G.sort((a, b) => a.at[0].r[0] - b.at[0].r[0]);
  }
  // סוף משפט: שקט, או תו ארוך בהרבה מהרגיל
  function rests(q) { const m = med(q.map(x => x.d)); return q.map((x, i) => i === q.length - 1 || q[i + 1].t - x.e > .4 || x.d > Math.max(.7, m * 2.6)); }
  // מה קורה אחרי שהקטע החוזר נגמר, עד סוף המשפט
  function tail(q, R, from, stop) { let j = from; const t0 = q[from].t; while (j + 1 < q.length && j + 1 < stop && !(R[j] && q[j].e - t0 > 1.2) && q[j + 1].t - t0 < 6.5) j++; return [from, j]; }
  const shape = (q, r) => { const w = q.slice(r[0], r[1] + 1), k = Math.max(1, Math.round(w.length / 3)), avg = a => a.reduce((s, x) => s + x.m * x.d, 0) / a.reduce((s, x) => s + x.d, 0), d = avg(w.slice(-k)) - avg(w.slice(0, k)); return { d, dir: d > 1 ? 1 : d < -1 ? -1 : 0, end: w.at(-1).m, top: Math.max(...w.map(x => x.m)), n: w.length }; };
  function endings(q, x) {
    const R = rests(q), a0 = Math.min(q.length - 1, x.a[1] + 1), b0 = Math.min(q.length - 1, x.b[1] + 1); if (a0 >= x.b[0] || b0 >= q.length - 2 || a0 === x.a[1]) return null;
    const a = tail(q, R, a0, x.b[0]), b = tail(q, R, b0, q.length); if (a[1] - a[0] < 2 || b[1] - b[0] < 2) return null; return { a, b, A: shape(q, a), B: shape(q, b), cut: b[1] === q.length - 1 };
  }
  // שינויים בתוך הקטע: רצפים של תווים שלא זהים בשתי הפעמים
  function changes(q, x) { const out = []; let c = null; for (const [i, j] of x.P) { const eq = i >= 0 && j >= 0 && q[i].m === q[j].m; if (eq) { if (c) out.push(c); c = null; } else { c ??= { a: [], b: [] }; if (i >= 0) c.a.push(i); if (j >= 0) c.b.push(j); } } if (c) out.push(c); return out; }

  // ---------- טיפים ----------
  // S: השיר. כל טיפ נשען על מדידה, ויש לו סף שמעל רעש המדידה (כ-15 אלפיות השנייה לתחילת תו)
  function tips(S, q, groups) {
    const raw = S.au.raw, T = [], ev = new Map(); for (const b of S.bars) for (const e of b.ev) if (e.t != null && e.n.length) ev.set(e.t, e);
    const ioi = raw.map((x, i) => (raw[i + 1]?.[0] ?? x[1]) - x[0]), cv = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length) / m; }, pct = v => Math.round(v * 100),
      // ארוך-קצר-ארוך-קצר הוא סגנון ולא חוסר אחידות, לכן משווים גם כל תו שני
      unev = a => (a.length < 6 ? cv(a) : Math.min(cv(a), (cv(a.filter((_, k) => k % 2)) + cv(a.filter((_, k) => !(k % 2)))) / 2));
    // 1. מהירות שונה בין הפעמים
    for (const g of groups) for (const x of g.pairs) {
      const d = x.P.filter(([i, j]) => i >= 0 && j >= 0 && q[i].m === q[j].m && i < x.a[1] && j < x.b[1]).map(([i, j]) => Math.log(q[j].d / q[i].d)); if (d.length < 10) continue; const r = Math.exp(med(d)), la = q[x.a[1]].t - q[x.a[0]].t, lb = q[x.b[1]].t - q[x.b[0]].t, tot = lb / la, z = Math.abs(Math.log(r)) < Math.abs(Math.log(tot)) ? r : tot;
      if (Math.abs(z - 1) >= .06 && (r - 1) * (tot - 1) > 0) T.push({ k: 'tempo', w: Math.abs(z - 1) * 6, v: pct(Math.abs(1 - z)), fast: z < 1, at: [q[x.b[0]].a, q[x.b[1]].z], ref: [q[x.a[0]].a, q[x.a[1]].z] });
    }
    // 2. רצפים מהירים לא אחידים
    let runs = [], i = 0; while (i < raw.length - 6) { let j = i, m = ioi[i]; if (m > .42) { i++; continue; } while (j + 1 < raw.length - 1 && ioi[j + 1] < Math.min(.45, m * 1.75) && ioi[j + 1] > m * .5) { j++; m = med(ioi.slice(i, j + 1)); } if (j - i >= 7) { runs.push({ i, j, cv: unev(ioi.slice(i, j + 1)), m }); i = j + 1; } else i++; }
    const all = med(runs.map(r => r.cv)); runs.filter(r => r.cv > .26 && r.cv > all * 1.15 && r.m > .09).sort((a, b) => b.cv - a.cv).slice(0, 1).forEach(r => T.push({ k: 'even', w: r.cv * 2.2, v: pct(r.cv), base: pct(all), n: r.j - r.i + 1, at: [r.i, r.j] }));
    // 3. אצבע שנשמעת חלשה יותר
    const F = {}; raw.forEach((x, k) => { const e = ev.get(x[0]); if (e?.fg && x[1] - x[0] > .06) (F[e.fg] ??= []).push([x[3], k]); }); const am = med(raw.map(x => x[3])), fs = Object.entries(F).filter(([, v]) => v.length >= 12).map(([f, v]) => ({ f: +f, a: med(v.map(z => z[0])) / am, n: v.length, v }));
    if (fs.length >= 2) { const lo = fs.reduce((a, b) => (b.a < a.a ? b : a)), rest = fs.filter(z => z !== lo), hi = med(rest.map(z => z.a)); if (lo.a < hi * .87) { const w = lo.v.sort((a, b) => a[0] - b[0])[0][1]; T.push({ k: 'finger', w: (1 - lo.a / hi) * 4, v: pct(1 - lo.a / hi), f: lo.f, n: lo.n, at: [Math.max(0, w - 4), Math.min(raw.length - 1, w + 4)] }); } }
    // 4. קפיצות יד שמעכבות
    const J = []; for (let k = 1; k < raw.length - 1; k++) { const a = ev.get(raw[k - 1][0]), b = ev.get(raw[k][0]); if (a?.n.length !== 1 || b?.n.length !== 1 || a.pf < 2 || b.pf < 2 || !a.n[0][1] || !b.n[0][1]) continue; const d = Math.abs(a.n[0][1] - b.n[0][1]); if (d < 5) continue; const loc = med(ioi.slice(Math.max(0, k - 6), k + 6)), g = raw[k][0] - raw[k - 1][1]; if (ioi[k - 1] > loc * 1.35 && g > .08 && g < .5) J.push({ k, d, f: a.n[0][1], to: b.n[0][1], g }); }
    if (J.length >= 2) { const z = J.sort((a, b) => b.g - a.g)[0]; T.push({ k: 'jump', w: .45 + J.length * .06, n: J.length, f: z.f, to: z.to, v: Math.round(z.g * 1000), at: [Math.max(0, z.k - 4), Math.min(raw.length - 1, z.k + 4)] }); }
    // 5. תווים שנחתכים לפני הזמן
    const S_ = raw.map((x, k) => (k < raw.length - 1 && ioi[k] < .6 && raw[k + 1][2] !== x[2] ? (x[1] - x[0]) / ioi[k] : null)), sh = S_.filter(v => v != null), cut = S_.map((v, k) => [v, k]).filter(([v]) => v != null && v < .6); if (sh.length > 30 && cut.length / sh.length > .12) { const w = cut.map(([, k]) => cut.filter(([, z]) => Math.abs(z - k) < 8).length), z = cut[w.indexOf(Math.max(...w))][1]; T.push({ k: 'short', w: cut.length / sh.length * 3, v: pct(cut.length / sh.length), n: cut.length, at: [Math.max(0, z - 5), Math.min(raw.length - 1, z + 5)] }); }
    // 6. טרמולו לא אחיד
    let tr = null; q.forEach(x => { if (x.n < 6) return; const c = unev(ioi.slice(x.a, x.z)); if (c > .28 && (!tr || c > tr.c)) tr = { c, x }; }); if (tr) T.push({ k: 'trem', w: tr.c * 1.6, v: pct(tr.c), n: tr.x.n, m: tr.x.m, at: [tr.x.a, tr.x.z] });
    // 7. כיוון הכלי
    if (Math.abs(S.au.cents || 0) >= 12) T.push({ k: 'tune', w: Math.abs(S.au.cents) / 25, v: Math.abs(S.au.cents), up: S.au.cents > 0 });
    // מה טוב: נמדד באותה דרך
    const good = []; for (const g of groups) for (const x of g.pairs) if (x.sure && x.same >= .8 && !T.some(t => t.k === 'tempo')) good.push({ k: 'same', v: pct(x.same) }); if (runs.length >= 3 && all < .2) good.push({ k: 'even', v: pct(all), n: runs.length }); const cam = raw.filter(x => ev.get(x[0])?.pf >= 2).length / raw.length; 
    return { tips: T.sort((a, b) => b.w - a.w).slice(0, 5), good: good.slice(0, 2), runs: runs.length, all: pct(all || 0), cam };
  }
  function analyse(S) { const raw = S.au?.raw || []; if (raw.length < 24) return null; if (raw.some((x, i) => i && x[0] - raw[i - 1][0] < .03)) return null; const q = melody(raw), r = repeats(q), G = parts(q, r.list); G.forEach(g => g.pairs.forEach(x => { x.end = endings(q, x); x.ch = changes(q, x); })); return { q, groups: G, ...tips(S, q, G) }; }
  const api = { melody, repeats, local, chance, med, analyse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Form = api;
})(typeof self !== 'undefined' ? self : this);
