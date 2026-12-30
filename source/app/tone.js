// הצליל של הכלי שהוקלט: חותכים מההקלטה תווים נקיים, ומהם מנגנים. תו שחסר נלקח מהשכן הקרוב, ואחרי סוף הדגימה הצליל דועך בקצב שנמדד
(function (root) {
  const SR = 22050, H = 16, KEEP = .62;
  // עוצמה ומופע של תדר אחד סביב נקודה
  function comp(x, c, f, W = 1024) { let r = 0, q = 0, s = 0; const a = c - (W >> 1), w = 2 * Math.PI * f / SR; for (let i = 0; i < W; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * i / W), v = (x[a + i] || 0) * h; r += v * Math.cos(w * (a + i - c)); q -= v * Math.sin(w * (a + i - c)); s += h; } return [Math.hypot(r, q) * 2 / s, Math.atan2(q, r)]; }
  // הצליל הזר החזק ביותר בתוך הדגימה, יחסית לתו עצמו. דגימה עם שני תווים תישמע מזויפת
  function alien(x, c, m, f0, W) {
    let own = 0, o = 0; for (let h = 1; h <= 8; h++) own = Math.max(own, comp(x, c, f0 * h, W)[0]);
    for (let k = -19; k < 24; k++) { const g = f0 * 2 ** (k / 12); if (g < 70 || [1, 2, 3, 4].some(h => Math.abs(12 * Math.log2(g / f0 / h)) < .7)) continue; o = Math.max(o, comp(x, c, g, W)[0]); }
    return 20 * Math.log10((o + 1e-9) / (own + 1e-9));
  }
  const energy = (x, a, z) => { let e = 0; for (let i = Math.max(0, a); i < z; i++) e += (x[i] || 0) ** 2; return e / Math.max(1, z - a); };
  function analyze(x, notes) {
    const best = new Map();
    notes.forEach((n, i) => {
      const nx = notes[i + 1]?.t ?? n.e + 1, len = Math.min(n.e, nx - .015) - n.t; if (n.b || n.a < .5 || len < .2 || n.tr) return;
      const a = Math.round(n.t * SR), f0 = 440 * 2 ** ((n.m - 69) / 12), c = a + Math.round(.1 * SR);
      const LW = Math.min(8192, Math.floor(len * SR * .9)) & ~1, lc = a + 200 + (LW >> 1); let fine = 1, bv = -1; for (let k = -30; k <= 30; k += 2) { const r = 2 ** (k / 1200), v = comp(x, lc, f0 * r, LW)[0] + comp(x, lc, 2 * f0 * r, LW)[0]; if (v > bv) { bv = v; fine = r; } }
      // כמה מהאנרגיה שייכת לתו עצמו, וכמה כבר צלצל לפניו
      let har = 0; for (let h = 1; h <= H && f0 * h < 10000; h++) har += comp(x, c, f0 * fine * h, 3072)[0] ** 2 / 2; const pure = har / (energy(x, c - 1536, c + 1536) + 1e-12), before = energy(x, a - 900, a - 100) / (energy(x, a + 200, a + 1800) + 1e-12);
      const al = Math.max(alien(x, a + 1500 + 2048, n.m, f0 * fine, 4096), alien(x, a + 500 + 1024, n.m, f0 * fine, 2048) - 5); if (al > -19) return;
      const v = -al * .03 + Math.min(1.1, pure) + .5 * Math.min(len, KEEP) - .6 * Math.min(1, before); if (!best.has(n.m) || v > best.get(n.m).v) best.set(n.m, { v, pure, before, m: n.m, a, f: f0 * fine, len: Math.min(len, KEEP) });
    });
    const out = []; for (const b of [...best.values()].sort((p, q) => p.m - q.m)) {
      if (b.pure < .5 || b.before > .75) continue; const pre = Math.round(.004 * SR), n = Math.floor(b.len * SR), y = new Float32Array(n + pre); let mx = 0; for (let i = 0; i < y.length; i++) { y[i] = x[b.a - pre + i] || 0; mx = Math.max(mx, Math.abs(y[i])); } if (mx < 1e-4) continue;
      for (let i = 0; i < y.length; i++) y[i] *= .9 / mx; for (let i = 0; i < pre; i++) y[i] *= i / pre; out.push({ m: b.m, f: b.f, y });
    }
    return out.length >= 3 ? out : null;
  }
  const near = (bank, m) => bank.reduce((a, b) => (Math.abs(b.m - m) + (b.m < m ? .2 : 0) < Math.abs(a.m - m) + (a.m < m ? .2 : 0) ? b : a));
  const covers = (bank, m) => { const d = m - near(bank, m).m; return d >= -14 && d <= 7; };
  // הדגימה, ואחריה המשך של כל צליל עילי מאותה נקודה ובאותו מופע
  function extend(z) {
    if (z.x) return z.x; const y = z.y, n = Math.round(1.9 * SR), o = new Float32Array(n), X = Math.round(.035 * SR), c = y.length - 560, c0 = Math.max(600, c - Math.round(.16 * SR)); o.set(y);
    if (y.length > 1800) { for (let i = c; i < y.length; i++) o[i] *= Math.max(0, 1 - (i - c) / X); for (let h = 1; h <= H && z.f * h < SR * .45; h++) { const [A, p] = comp(y, c, z.f * h), [B] = comp(y, c0, z.f * h), sl = Math.min(-1.2, Math.max(-9, Math.log((A + 1e-6) / (B + 1e-6)) / ((c - c0) / SR || 1))) - .1 * h; if (A < 2e-4) continue; const w = 2 * Math.PI * z.f * h / SR; for (let i = c; i < n; i++) o[i] += A * Math.cos(w * (i - c) + p) * Math.exp(sl * (i - c) / SR) * Math.min(1, (i - c) / X); } }
    else for (let i = y.length - 300; i < y.length; i++) o[i] *= (y.length - i) / 300;
    for (let i = n - 1500; i < n; i++) o[i] *= (n - i) / 1500; return (z.x = o);
  }
  function render(bank, m, sr) {
    const z = near(bank, m), x = extend(z), r = 440 * 2 ** ((m - 69) / 12) / z.f * SR / sr, n = Math.min(Math.floor((x.length - 2) / r), sr * 2 | 0), o = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * r, j = p | 0, u = p - j, a = x[j - 1] || 0, b = x[j], c = x[j + 1] || 0, d = x[j + 2] || 0; o[i] = b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); }
    // עוצמה אחידה בין הדגימות
    let e = 0; const k = Math.min(n, sr * .2 | 0); for (let i = 0; i < k; i++) e += o[i] * o[i]; const g = Math.min(.95 / (o.reduce((a, v) => Math.max(a, Math.abs(v)), 0) || 1), .2 / Math.sqrt(e / k || 1)); for (let i = 0; i < n; i++) o[i] *= g; return o;
  }
  const pack = bank => bank.map(z => { const u = new Uint8Array(z.y.length * 2), d = new DataView(u.buffer); z.y.forEach((v, i) => d.setInt16(i * 2, Math.max(-32767, Math.min(32767, v * 32767)), true)); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return [z.m, Math.round(z.f * 100) / 100, btoa(s)]; });
  const unpack = L => L.map(([m, f, s]) => { const b = atob(s), n = b.length >> 1, y = new Float32Array(n); for (let i = 0; i < n; i++) { const v = b.charCodeAt(2 * i) | (b.charCodeAt(2 * i + 1) << 8); y[i] = (v > 32767 ? v - 65536 : v) / 32767; } return { m, f, y }; });
  const api = { analyze, render, covers, pack, unpack, near };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Tone = api;
})(typeof self !== 'undefined' ? self : this);
