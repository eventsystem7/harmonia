// זיהוי סולם ומהירות ישר מהצליל. עובד על כל הקלטה, גם עם להקה ושירה
(function (root) {
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let L = 2; L <= n; L <<= 1) { const a = -2 * Math.PI / L, wr = Math.cos(a), wi = Math.sin(a), h = L >> 1; for (let i = 0; i < n; i += L) { let r = 1, q = 0; for (let k = 0; k < h; k++) { const x = i + k, y = x + h, tr = re[y] * r - im[y] * q, ti = re[y] * q + im[y] * r; re[y] = re[x] - tr; im[y] = im[x] - ti; re[x] += tr; im[x] += ti; const z = r * wr - q * wi; q = r * wi + q * wr; r = z; } } } }
  const mod = (a, n) => ((a % n) + n) % n, med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // כמה משקל יש לכל דרגה בכל סוג סולם
  const PRO = {
    major: [1, .0, .6, .05, .75, .5, .05, .85, .05, .6, .12, .4],
    minor: [1, .05, .55, .8, .05, .55, .05, .85, .35, .1, .6, .12],
    hijaz: [1, .42, .05, .08, .62, .46, .05, .8, .38, .05, .45, .05],
  };
  const norm = a => { const m = a.reduce((x, y) => x + y, 0) / a.length, z = a.map(v => v - m), s = Math.sqrt(z.reduce((x, y) => x + y * y, 0)) || 1; return z.map(v => v / s); };
  const P = Object.fromEntries(Object.entries(PRO).map(([k, v]) => [k, norm(v)]));
  // מינור הרמוני: אותו צליל בית, עם צליל שביעי מוגבה
  const PH = norm([1, .05, .55, .8, .05, .55, .05, .85, .4, .05, .2, .5]);
  async function analyze(x, sr, tick) {
    const N = sr > 30000 ? 16384 : 8192, hop = N >> 2, w = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), pk = [], F = Math.max(0, Math.floor((x.length - N) / hop)); if (F < 8) return null;
    const re = new Float64Array(N), im = new Float64Array(N), k0 = Math.floor(55 * N / sr), k1 = Math.min(N / 2 - 2, Math.ceil(2100 * N / sr));
    for (let f = 0; f < F; f++) {
      for (let i = 0; i < N; i++) { re[i] = x[f * hop + i] * w[i]; im[i] = 0; } fft(re, im); const M = new Float32Array(k1 + 2); let top = 0; for (let k = k0 - 1; k <= k1 + 1; k++) { M[k] = Math.hypot(re[k], im[k]); if (M[k] > top) top = M[k]; }
      const L = []; if (top > 1e-4) for (let k = k0; k <= k1; k++) if (M[k] > M[k - 1] && M[k] >= M[k + 1] && M[k] > top * .02) { const a = Math.log(M[k - 1] + 1e-9), b = Math.log(M[k] + 1e-9), c = Math.log(M[k + 1] + 1e-9), d = .5 * (a - c) / (a - 2 * b + c || 1); L.push([69 + 12 * Math.log2((k + d) * sr / N / 440), M[k] / top]); }
      pk.push(L); if (f % 24 === 0) { tick?.(f / F); await new Promise(r => setTimeout(r)); }
    }
    // כיוון ההקלטה: הרבה שירים מוקלטים קצת מעל או מתחת ל-440
    let sx = 0, sy = 0; for (const L of pk) for (const [m, a] of L) if (m > 50) { const t = 2 * Math.PI * m; sx += a * Math.cos(t); sy += a * Math.sin(t); } const off = Math.atan2(sy, sx) / (2 * Math.PI);
    const ch = Array(12).fill(0), bs = Array(12).fill(0);
    for (const L of pk) { const c = Array(12).fill(0), b = Array(12).fill(0); for (const [m, a] of L) { const q = m - off, r = Math.round(q), g = Math.exp(-.5 * ((q - r) / .2) ** 2), v = Math.sqrt(a) * g, p = mod(r, 12); if (r >= 45) c[p] += v * (r > 84 ? .6 : 1); if (r <= 52) b[p] += a * g; } const s = Math.hypot(...c) || 1, t = Math.max(...b) || 1; for (let i = 0; i < 12; i++) { ch[i] += c[i] / s; bs[i] += (b[i] / t) ** 2; } }
    const C = norm(ch), B = norm(bs), tot = ch.reduce((a, b) => a + b, 0), h = ch.map(v => v / tot), out = [];
    for (const mode in P) for (let pc = 0; pc < 12; pc++) { let s = 0; for (let i = 0; i < 12; i++) s += P[mode][i] * C[(pc + i) % 12];
      if (mode === 'minor') { let t = -.04; for (let i = 0; i < 12; i++) t += PH[i] * C[(pc + i) % 12]; s = Math.max(s, t); } s += .1 * B[pc] + .06 * B[(pc + 7) % 12] + (mode === 'minor' ? .02 : 0); if (mode === 'hijaz') s -= .1; out.push({ pc, mode, score: s }); }
    out.sort((a, b) => b.score - a.score);
    return { keys: out, h, cents: Math.round(off * 100), ...tempo(x, sr) };
  }
  function tempo(x, sr) {
    const H = Math.round(sr / 100), N = 1024, w = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), F = Math.floor((x.length - N) / H), re = new Float64Array(N), im = new Float64Array(N), fr = sr / H; let P0 = null; const E = new Float32Array(F), nb = 24, ed = Array.from({ length: nb + 1 }, (_, i) => Math.round(2 + (N / 2 * Math.min(1, 16000 / sr) - 2) * (i / nb) ** 2));
    for (let f = 0; f < F; f++) { for (let i = 0; i < N; i++) { re[i] = x[f * H + i] * w[i]; im[i] = 0; } fft(re, im); const b = []; for (let j = 0; j < nb; j++) { let s = 0; for (let k = ed[j]; k < Math.max(ed[j] + 1, ed[j + 1]); k++) s += Math.hypot(re[k], im[k]); b.push(Math.log(1 + 20 * s)); } if (P0) { let s = 0; for (let j = 0; j < nb; j++) s += Math.max(0, b[j] - P0[j]) * (j < 4 ? 1.6 : 1); E[f] = s; } P0 = b; }
    const S = new Float32Array(F), q = Math.round(fr * .4); let a = 0; for (let i = 0; i < Math.min(q, F); i++) a += E[i]; for (let i = 0; i < F; i++) { if (i + q < F) a += E[i + q]; if (i - q - 1 >= 0) a -= E[i - q - 1]; S[i] = Math.max(0, E[i] - a / (2 * q + 1)); }
    const mx = Math.min(F - 1, Math.round(fr * 6.5)), ac = new Float32Array(mx + 2); let z = 0; for (let i = 0; i < F; i++) z += S[i] * S[i]; for (let l = 1; l <= mx + 1; l++) { let s = 0; for (let i = 0; i + l < F; i++) s += S[i] * S[i + l]; ac[l] = s / (F - l) * F / (z || 1); }
    const at = l => { const i = Math.floor(l), d = l - i; return i + 1 > mx ? 0 : ac[i] * (1 - d) + ac[i + 1] * d; }, pkA = l => Math.max(at(l - .7), at(l), at(l + .7)); const c = [];
    for (let b = 55; b <= 200; b += .25) { const T = 60 / b * fr; let s = 0, g = 0; for (const [m, v] of [[1, 1], [2, .9], [3, .5], [4, .9], [6, .4], [8, .6]]) if (m * T < mx) { s += v * (m < 3 ? pkA(m * T) : at(m * T)); g += v; } s = s / g - .25 * Math.max(0, pkA(T * 1.5)) - .22 * Math.max(0, at(T * 4 / 3)) - .15 * Math.max(0, at(T * 2 / 3)); c.push([b, s * Math.exp(-.5 * (Math.log2(b / 112) / .75) ** 2)]); }
    c.sort((u, v) => v[1] - u[1]); const best = c[0], alt = c.find(v => Math.abs(Math.log2(v[0] / best[0])) > .12); return { bpm: Math.round(best[0]), beat: best[1], bpm2: alt ? Math.round(alt[0]) : 0 };
  }
  // שילוב עם מאגר הנתונים. המשקלים נמדדו על 47 שירים: "מז'ור" במאגר הוא לא פעם המינור המקביל, ו"מינור" אמין יותר
  function fuse(keys, d) {
    if (!d) return keys.map(k => ({ ...k }));
    const add = z => {
      if (d.mode === 'major') return z.pc === d.pc ? (z.mode === 'major' ? .1 : .05) : z.mode === 'minor' && z.pc === mod(d.pc + 9, 12) ? .15 : 0;
      return z.pc === d.pc ? ({ minor: .25, hijaz: .12 }[z.mode] || 0) : (z.mode === 'major' && z.pc === mod(d.pc + 3, 12)) || (z.mode === 'hijaz' && z.pc === mod(d.pc + 7, 12)) ? .2 : 0;
    };
    return keys.map(k => ({ ...k, score: k.score + add(k) })).sort((a, b) => b.score - a.score);
  }
  const api = { analyze, fuse }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Keyer = api;
})(typeof window !== 'undefined' ? window : globalThis);
