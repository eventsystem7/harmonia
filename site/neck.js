// מהתמונה למיקום: איתור הצוואר, קווי הסריגים, ומקום היד עליהם
(function (root) {
  const TIPS = [8, 12, 16, 20], R12 = 2 ** (-1 / 12);
  const lerp = (g, w, h, x, y) => { const i = x | 0, j = y | 0; if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return -1; const a = x - i, b = y - j, k = j * w + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b; };

  // איזו יד פורטת ואיזו על הצוואר: היד הפורטת כמעט לא זזה לאורך הזמן
  function roles(frames) {
    const two = frames.filter(f => f.hands.length === 2); if (two.length < 3) return null;
    const c = l => [(l[0][0] + l[5][0] + l[17][0]) / 3, (l[0][1] + l[5][1] + l[17][1]) / 3];
    const L = [], R = []; for (const f of two) { const a = f.hands.map(l => ({ l, c: c(l) })).sort((x, y) => x.c[0] - y.c[0]); L.push(a[0].c); R.push(a[1].c); }
    const sd = a => { const m = [0, 1].map(i => a.reduce((s, p) => s + p[i], 0) / a.length); return Math.sqrt(a.reduce((s, p) => s + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2, 0) / a.length); };
    return { pickLeft: sd(L) <= sd(R), ratio: sd(L) / (sd(R) || 1) };
  }
  function split(hands, pickLeft, prev) {
    if (!hands.length) return {};
    const a = [...hands].sort((x, y) => x[9][0] - y[9][0]);
    if (a.length > 1) return pickLeft ? { pick: a[0], fret: a.at(-1) } : { pick: a.at(-1), fret: a[0] };
    if (!prev?.pick) return {}; const d = (p, q) => Math.hypot(p[9][0] - q[9][0], p[9][1] - q[9][1]);
    return d(a[0], prev.pick) < d(a[0], prev.fret) ? { pick: a[0] } : { fret: a[0] };
  }

  // פרופיל לאורך הצוואר: כמה חזק קו שחוצה את כל הרצועה בכל נקודה
  function profile(g, w, h, ax, ay, th, half, len, pol = 1) {
    const c = Math.cos(th), s = Math.sin(th), P = new Float32Array(len), V = [], n = 7;
    for (let k = 0; k < n; k++) V.push((k / (n - 1) - .5) * 2 * half);
    const row = V.map(v => { const r = new Float32Array(len); for (let u = 0; u < len; u++) r[u] = lerp(g, w, h, ax + u * c - v * s, ay + u * s + v * c); return r; });
    for (let u = 2; u < len - 2; u++) {
      let p = 0, m = 0; const q = [];
      for (const r of row) { if (r[u - 2] < 0 || r[u + 2] < 0) { q.length = 0; break; } q.push(pol * (r[u] * 2 + r[u - 1] * .5 + r[u + 1] * .5 - 1.5 * (r[u - 2] + r[u + 2]))); }
      if (q.length) { q.sort((a, b) => a - b); p = (q[2] + q[3] + q[4]) / 3; m = q[1]; P[u] = Math.max(0, Math.min(60, .6 * p + .4 * m)); } else P[u] = -1;
    }
    return P;
  }
  // מסרק סריגים: x(f) = xb + S * r^f, כש-xb הוא הגשר. ציון = כמה הקווים יושבים על המסרק ולא ביניהם
  function comb(P, xb, d0, p = 0, sk = null) {
    // הרצף הטוב ביותר של סריגים עוקבים. קו חסר (יד שמכסה) עולה קצת, קו באמצע המרווח עולה יותר
    let cur = 0, st = 0, bs = 0, ba = 0, bz = -1; const xs = [], vs = [], L = P.length - 3;
    for (let k = 0, d = d0; k < 58; k++, d /= R12) {
      const x = xb + d / (1 + p * d); if (x > L || 1 + p * d < .4) break; if (x < 3) { xs.push(x); vs.push(0); continue; }
      const i = Math.round(x), v = Math.max(P[i], .85 * Math.max(P[i - 1], P[i + 1])); let c;
      if (sk && x > sk[0] && x < sk[1]) { c = 0; } else if (P[i] < 0) c = -3; else { const e = d / R12, gap = e / (1 + p * e) - d / (1 + p * d); let o = 0; for (const q of [.3, .5, .7]) { const z = Math.round(x + gap * q); if (z < L) o += Math.max(0, P[z]); } c = Math.min(v, 26) - .55 * Math.min(o, 60) - 5; }
      xs.push(x); vs.push(v);
      if (cur <= 0) { cur = 0; st = k; } cur += c; if (cur > bs) { bs = cur; ba = st; bz = k; }
    }
    if (bz - ba < 7) return { s: -1 }; let hit = 0; for (let k = ba; k <= bz; k++) if (vs[k] > 7 || (sk && xs[k] > sk[0] && xs[k] < sk[1])) hit++;
    return { s: bs * hit / (bz - ba + 1), p, n: bz - ba + 1, hit, from: ba, at: xs.slice(ba, bz + 1) };
  }

  // כיוון הצוואר: מיתרים ושולי הצוואר הם הרבה קווים ארוכים ומקבילים. Hough סביב הקו שבין הידיים
  function lines(g, w, h, cx, cy, t0, R, spread) {
    const nT = Math.round(spread * 2 / .25) + 1, nR = 2 * R + 1, H = new Float32Array(nT * nR), D = Math.PI / 180, cs = [], sn = [];
    for (let i = 0; i < nT; i++) { const t = t0 + (i * .25 - spread) * D; cs.push(Math.cos(t)); sn.push(Math.sin(t)); }
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const v0 = -(x - cx) * sn[nT >> 1] + (y - cy) * cs[nT >> 1]; if (Math.abs(v0) > R * 1.6) continue;
      const k = y * w + x, gx = g[k + 1] - g[k - 1] + .5 * (g[k + w + 1] - g[k + w - 1] + g[k - w + 1] - g[k - w - 1]), gy = g[k + w] - g[k - w] + .5 * (g[k + w + 1] - g[k - w + 1] + g[k + w - 1] - g[k - w - 1]), m = Math.hypot(gx, gy);
      if (m < 24) continue; const a = Math.atan2(gx, -gy); // כיוון הקו
      let d = (a - t0) / D; d = ((d + 90) % 180 + 180) % 180 - 90; if (Math.abs(d) > spread + 5) continue;
      const c = Math.round((d + spread) / .25); for (let i = Math.max(0, c - 18); i <= Math.min(nT - 1, c + 18); i++) { const r = Math.round(-(x - cx) * sn[i] + (y - cy) * cs[i]) + R; if (r >= 0 && r < nR) H[i * nR + r] += Math.min(m, 90); }
    }
    return { H, nT, nR, at: i => t0 + (i * .25 - spread) * D };
  }
  // חיפוש מלא בפריים אחד, בעזרת הידיים. הכול בפיקסלים של התמונה
  function find(g, w, h, hands) {
    const px = l => l.map(p => [p[0] * w, p[1] * h]), F = hands.fret && px(hands.fret), K = hands.pick && px(hands.pick); if (!F || !K) return null;
    const size = (Math.hypot(F[0][0] - F[9][0], F[0][1] - F[9][1]) + Math.hypot(K[0][0] - K[9][0], K[0][1] - K[9][1])) / 2, len = Math.round(Math.hypot(w, h));
    const tip = [(F[8][0] + F[12][0] + F[4][0]) / 3, (F[8][1] + F[12][1] + F[4][1]) / 3], pk = [(K[4][0] + K[8][0]) / 2, (K[4][1] + K[8][1]) / 2], t0 = Math.atan2(tip[1] - pk[1], tip[0] - pk[0]);
    const R = Math.round(size * 1.1), L = lines(g, w, h, tip[0], tip[1], t0, R, 22), sc = [];
    for (let i = 0; i < L.nT; i++) { let e = 0; for (let r = 0; r < L.nR; r++) e += L.H[i * L.nR + r] ** 2; sc.push(e); }
    const top = sc.map((v, i) => i).filter(i => sc[i] >= (sc[i - 1] || 0) && sc[i] >= (sc[i + 1] || 0)).sort((a, b) => sc[b] - sc[a]).slice(0, 5);
    let best = { s: 0 };
    for (const i of top) for (const dt of [0, -1, 1]) {
      const th = L.at(i) + dt * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), back = Math.hypot(tip[0] - pk[0], tip[1] - pk[1]) + size * 1.2;
      for (let o = -size * .8; o <= size * .8; o += 4) {
        const ax = tip[0] - o * s - back * c, ay = tip[1] + o * c - back * s;
        for (const pol of [1, -1]) {
          const half = size * .16, P = profile(g, w, h, ax, ay, th, half, len, pol); let e = 0; for (const v of P) if (v > 9) e++; if (e < 12) continue;
          for (let xb = -size * .8; xb <= size * 1.7; xb += 5) for (let k = 0; k < 14; k++) { const d0 = 105 * 2 ** (k / 14 / 12), r = comb(P, xb, d0); if (r.s > best.s) best = { ...r, xb, d0, th, half, ax, ay, len, pol }; }
        }
      }
    }
    return best.s > 0 ? best : null;
  }
  // כוונון מקומי, וגם מעקב מפריים לפריים
  function refine(g, w, h, b, steps = [1.5, .7, .35], keep, fret) {
    let r = { ...b, s: keep ? 0 : b.s }, sk = null;
    if (fret) { const u = fret.map(p => (p[0] * w - b.ax) * Math.cos(b.th) + (p[1] * h - b.ay) * Math.sin(b.th)); sk = [Math.min(...u) - 6, Math.max(...u.filter((_, i) => i > 4)) + 6]; if (!keep) r.s = 0; }
    for (const st of steps) {
      const z = r.s ? r : b, base = { ...z };
      for (const dt of [-1, -.5, 0, .5, 1]) for (const o of [-4, -2, 0, 2, 4]) {
        const th = base.th + dt * st * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), m = base.xb + 260, mx = base.ax + m * Math.cos(base.th) - o * st * s, my = base.ay + m * Math.sin(base.th) + o * st * c, ax = mx - m * c, ay = my - m * s, P = profile(g, w, h, ax, ay, th, base.half, base.len, base.pol);
        for (let dx = -3; dx <= 3; dx++) for (let k = -3; k <= 3; k++) { const xb = base.xb + dx * 2 * st, d0 = base.d0 * (1 + k * .008 * st); for (const dp of fret ? [-1, 0, 1] : [0]) { const q = comb(P, xb, d0, (base.p || 0) + dp * .00012 * st, sk); if (q.s > r.s) r = { ...q, xb, d0, th, half: base.half, ax, ay, len: base.len, pol: base.pol }; } }
      }
    }
    return r;
  }

  // שולי הצוואר: עד איפה לרוחב קווי הסריגים ממשיכים
  function width(g, w, h, b, mid = 0) {
    const c = Math.cos(b.th), s = Math.sin(b.th), R = Math.round(b.half * 4), Z = R + Math.round(Math.max(-b.half * 3, Math.min(b.half * 3, mid))), at = b.at.filter((_, i) => i % 2 === 0), E = [];
    for (let v = -R; v <= R; v++) { let e = 0; for (const x of at) { const L = q => lerp(g, w, h, b.ax + (x + q) * c - v * s, b.ay + (x + q) * s + v * c); e += Math.max(0, b.pol * (2 * L(0) - L(-3) - L(3))); } E.push(e / at.length); }
    const m = E.slice(Z - 6, Z + 7).sort((a, z) => a - z)[6] || 1, lo = m * .3; let a = Z, z = Z, miss = 0;
    for (let i = Z; i >= 0; i--) { if (E[i] > lo) { a = i; miss = 0; } else if (++miss > 3) break; } miss = 0; for (let i = Z; i < E.length; i++) { if (E[i] > lo) { z = i; miss = 0; } else if (++miss > 3) break; }
    return [a - R, z - R];
  }
  // מיקום נקודה לאורך הצוואר, ביחידות סריג מהקו הראשון של המסרק והלאה מהגשר
  function along(b, x, y) {
    const c = Math.cos(b.th), s = Math.sin(b.th), u = (x - b.ax) * c + (y - b.ay) * s - b.xb, v = -(x - b.ax) * s + (y - b.ay) * c, d = u / (1 - (b.p || 0) * u);
    return { k: d > 1 ? Math.log(d / b.d0) / Math.log(1 / R12) : NaN, v };
  }
  const place = (b, k) => { const d = b.d0 / R12 ** k, u = b.xb + d / (1 + (b.p || 0) * d); return [b.ax + u * Math.cos(b.th), b.ay + u * Math.sin(b.th)]; };
  // נקודות הסימון על הצוואר (3, 5, 7, 9 או 10, 12 כפול...) מגלות איזה סריג הוא איזה מספר
  const DOTS = { nine: [3, 5, 7, 9, 12, 15, 17, 19, 21, 24], ten: [3, 5, 7, 10, 12, 15, 17, 19, 22, 24] };
  // לכל תא בין סריגים ולכל גובה: כמה האמצע בהיר (או כהה) מהצדדים שלו באותו גובה. כך המיתרים, שעוברים ישר, מתבטלים
  function dots(g, w, h, b, pat) {
    const c = Math.cos(b.th), s = Math.sin(b.th), R = Math.round(b.half * 3.2), nv = 2 * R + 1, X = k => { const d = b.d0 / R12 ** k; return b.xb + d / (1 + (b.p || 0) * d); }, M = [];
    const at = (x, v) => lerp(g, w, h, b.ax + x * c - v * s, b.ay + x * s + v * c);
    for (let k = b.from; k < b.from + 34; k++) {
      const x0 = X(k), gap = X(k + 1) - x0; if (gap < 7) continue; if (gap > 1e3) break; const r = Math.max(1, gap * .07), A = new Float32Array(nv); let ok = 0;
      for (let i = 0; i < nv; i++) { const v = i - R, m = [at(x0 + gap * .5 - r, v), at(x0 + gap * .5, v), at(x0 + gap * .5 + r, v)], a = at(x0 + gap * .2, v), z = at(x0 + gap * .8, v); if (Math.min(...m, a, z) < 0) { A[i] = -99; continue; } ok++; const q = (m[0] + m[1] + m[2]) / 3; A[i] = Math.max(-25, Math.min(60, q - Math.max(a, z))); }
      if (ok < nv * .5) { if (M.length) break; continue; } const B = new Float32Array(nv); for (let i = 1; i < nv - 1; i++) B[i] = (A[i - 1] + A[i] + A[i + 1]) / 3;
      // סימון מלבני שממלא את כל התא: הבהירות האופיינית של התא כולו, לכל גובה
      const L = new Float32Array(nv); for (let i = 0; i < nv; i++) { const q = [.2, .35, .5, .65, .8].map(z => at(x0 + gap * z, i - R)).sort((x, y) => x - y); L[i] = q[0] < 0 ? -99 : (q[1] + q[2] + q[3]) / 3; } M.push({ k, B, L });
    }
    // תא מלבני בהיר מהתאים שסביבו. סימונים אף פעם לא צמודים, ולכן השכן הכהה הוא נקודת ההשוואה
    M.forEach((m, q) => { m.K = m.L.map((v, i) => { if (v < 0) return -25; const z = [-1, 1].map(d => M[q + d]?.L[i]).filter(x => x >= 0); return z.length ? Math.max(-25, Math.min(60, v - Math.max(...z))) : -25; }); });
    const T = {}, G = {}; if (M.length < 9) return T; const mid = M[M.length >> 1].k, S = b.half * .5;
    for (let al = -R + 4; al <= R - 4; al++) for (const be of [-.9, -.6, -.3, 0, .3, .6, .9]) {
      const one = M.map(({ k, B }) => { const i = Math.round(al + be * (k - mid)) + R; return i > 0 && i < nv - 1 ? Math.max(B[i - 1], B[i], B[i + 1]) : -25; });
      // שני סוגי סימון: נקודות או מלבנים. לכל תמונה נבחר הסוג שמסביר אותה טוב יותר
      const blk = M.map(({ k, K }) => { const i = Math.round(al + be * (k - mid)) + R; return i > 1 && i < nv - 2 ? (K[i - 2] + K[i] + K[i + 2]) / 3 : -25; });
      for (let F = 12; F <= 48; F++) {
        let on = 0, n = 0, off = 0, m = 0;
        for (let q = 0; q < M.length; q++) { const f = F - M[q].k; if (f < 1) break; if (f > 24 || f === 12) continue; if (DOTS[pat].includes(f)) { on += Math.min(35, one[q]); n++; } else { off += Math.max(0, one[q]); m++; } }
        if (n < 3 || m < 3) continue; let v = on / n - 1.3 * off / m;
        let bo = 0, bn = 0, bf = 0, bm = 0; for (let q = 1; q < M.length - 1; q++) { const f = F - M[q].k; if (f < 1) break; if (f > 24) continue; if (DOTS[pat].includes(f)) { bo += Math.min(35, blk[q]); bn++; } else { bf += Math.max(0, blk[q]); bm++; } }
        const vb = bn < 3 || bm < 3 ? -99 : (bo / bn - 1.3 * bf / bm) * Math.min(1, bn / 5);
        // סימון כפול בסריג 12
        const q12 = M.findIndex(x => F - x.k === 12); if (q12 >= 0) { const i = Math.round(al + be * (M[q12].k - mid)) + R; let d = -10; for (let e = Math.round(S); e < b.half * 2.2; e++) if (i - e > 0 && i + e < nv) d = Math.max(d, Math.min(M[q12].B[i - e], M[q12].B[i + e])); v += Math.max(-9, Math.min(16, (d - Math.max(0, one[q12]) * .8) * .6)); }
        v = Math.max(v * Math.min(1, n / 5), vb); if (!(T[F] >= v)) { T[F] = v; G[F] = [al, be, mid]; }
      }
    }
    // אותה תבנית חוזרת אחרי 12 סריגים. קווי סריגים שנמצאו מעבר לראש הצוואר פוסלים את המספור הנמוך
    if (b.n) for (const F in T) { const over = b.from + b.n - 1 - F; if (over > 1) T[F] -= Math.min(24, 4 * over); }
    Object.defineProperty(T, 'line', { value: G }); return T; // קו האמצע של הצוואר לכל F
  }
  // F: מספר הסריג של קו 0 במסרק. tables = טבלאות ציון מהרבה תמונות, ev = התאמה לשמע לכל F (נמוך = טוב)
  function number(tables, ev = {}) {
    const res = [], n = tables.filter(t => Object.keys(t).length).length || 1;
    for (let F = 12; F <= 48; F++) { let v = 0; for (const t of tables) v += Math.max(-10, t[F] ?? -10); const dot = v / n; res.push({ F, dot, s: dot - 5 * (ev[F] ?? 1.5) }); }
    return res.sort((a, b) => b.s - a.s);
  }
  // המעקב יכול להחליק בסריג שלם. נקודות הסימון בכל תמונה מתקנות את זה: מחזיר בכמה להזיז
  function slip(t, F) { let b = F; for (let q = F - 2; q <= F + 2; q++) if ((t[q] ?? -99) > (t[b] ?? -99)) b = q; return b !== F && t[b] > 7 && t[b] - (t[F] ?? -99) > 5 ? F - b : 0; }
  // הצוואר סביב היד: קו האמצע מנקודות הסימון, ורוחב
  function band(g, w, h, b, T, F, k) {
    const L = T.line?.[F], c = L ? L[0] + L[1] * ((Number.isFinite(k) ? k : L[2]) - L[2]) : 0, W = width(g, w, h, b, c); return L ? [c, Math.max(c - W[0], W[1] - c)] : [(W[0] + W[1]) / 2, (W[1] - W[0]) / 2];
  }
  const shift = (b, m) => { b.d0 *= R12 ** m; b.from += m; return b; };
  const api = { roles, split, profile, comb, find, refine, width, along, place, lines, dots, number, slip, shift, band, DOTS, R12, TIPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Neck = api;
})(typeof self !== 'undefined' ? self : this);
