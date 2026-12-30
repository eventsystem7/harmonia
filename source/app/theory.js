// סולמות, אקורדים שיושבים בסולם, סולמות קרובים, אחיזות על הכלי והרמוניה מוצעת
(function (root) {
  const C = root.Core || require('./core.js'), mod = (a, n) => ((a % n) + n) % n;
  const Q = [ // סיומת, שם, מרווחים
    ['', "מז'ור", [0, 4, 7]], ['m', 'מינור', [0, 3, 7]], ['dim', 'מוקטן', [0, 3, 6]], ['aug', 'מוגדל', [0, 4, 8]], ['sus4', 'סוס 4', [0, 5, 7]], ['sus2', 'סוס 2', [0, 2, 7]], ['(b5)', 'חמישית מוקטנת', [0, 4, 6]],
  ];
  const Q7 = [['7', [0, 4, 7, 10]], ['maj7', [0, 4, 7, 11]], ['m7', [0, 3, 7, 10]], ['m(maj7)', [0, 3, 7, 11]], ['m7b5', [0, 3, 6, 10]], ['dim7', [0, 3, 6, 9]], ['6', [0, 4, 7, 9]], ['m6', [0, 3, 7, 9]], ['aug(maj7)', [0, 4, 8, 11]]];
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const set = (pc, iv) => new Set(iv.map(i => mod(pc + i, 12)));
  const nm = (pc, key) => { const s = C.spell(60 + mod(pc, 12), key.pc, key.mode); return { lat: C.LET[s.l] + (s.a > 0 ? '#' : s.a < 0 ? 'b' : ''), he: C.nameHe(s) }; };
  const FN = { major: ['טוניקה', '', '', 'סאבדומיננטה', 'דומיננטה', '', ''], minor: ['טוניקה', '', '', 'סאבדומיננטה', 'דומיננטה', '', ''] };

  // לכל דרגה: האקורד הבסיסי שכל צליליו בסולם, ואחריו אקורדי ארבעה צלילים שגם הם בסולם
  function chords(key) {
    const sc = C.SCALE[key.mode], S = set(key.pc, sc), fits = (r, iv) => iv.every(i => S.has(mod(r + i, 12))), fam = ['minor', 'hminor'].includes(key.mode) ? 'minor' : key.mode === 'major' ? 'major' : null;
    const out = sc.map((d, i) => {
      const r = mod(key.pc + d, 12), st = [0, 2, 4].map(z => mod(sc[(i + z) % sc.length] - d, 12)).join(), q = Q.find(x => x[2].join() === st) || Q.find(x => fits(r, x[2])); if (!q) return null; const n = nm(r, key), low = ['m', 'dim'].includes(q[0]);
      return { deg: i, root: r, q: q[0], iv: q[2], name: n.lat + q[0], he: n.he + ' ' + q[1], rom: (low ? ROM[i].toLowerCase() : ROM[i]) + (q[0] === 'dim' ? '°' : q[0] === 'aug' ? '+' : ''), fn: fam ? FN[fam][i] : i ? '' : 'צליל הבית', more: Q7.filter(x => fits(r, x[1])).map(x => ({ root: r, q: x[0], iv: x[1], name: n.lat + x[0] })) };
    }).filter(Boolean);
    // במינור טבעי הדומיננטה המז'ורית מושאלת מהמינור ההרמוני
    if (key.mode === 'minor') { const r = mod(key.pc + 7, 12), n = nm(r, key); out.push({ deg: 4, root: r, q: '', iv: [0, 4, 7], name: n.lat, he: n.he + " מז'ור", rom: 'V', fn: 'דומיננטה מושאלת', borrowed: 1, more: [{ root: r, q: '7', iv: [0, 4, 7, 10], name: n.lat + '7' }] }); }
    return out;
  }

  // כמה מזמן הנגינה יושב בתוך קבוצת הצלילים
  const cover = (S, w) => { const t = w.reduce((a, b) => a + b, 0); return t ? w.reduce((a, v, i) => a + (S.has(i) ? v : 0), 0) / t : null; };
  const EXTRA = [['pmin', 'פנטטוני מינורי', [0, 3, 5, 7, 10]], ['pmaj', "פנטטוני מז'ורי", [0, 2, 4, 7, 9]], ['blues', 'בלוז', [0, 3, 5, 6, 7, 10]]];
  function related(key, w) {
    const S = set(key.pc, C.SCALE[key.mode]), same = (a, b) => a.size === b.size && [...a].every(x => b.has(x)), rel = [], home = [], near = [];
    for (const mode in C.SCALE) for (let pc = 0; pc < 12; pc++) {
      if (pc === key.pc && mode === key.mode) continue; const T = set(pc, C.SCALE[mode]), r = { pc, mode, iv: C.SCALE[mode], name: C.tonicHe(pc, mode) + ' ' + C.MODES[mode], cov: cover(T, w), diff: [...T].filter(x => !S.has(x)).length };
      if (same(S, T)) rel.push(r); else if (pc === key.pc) home.push(r); else if (r.diff === 1 && ['major', 'minor'].includes(mode) && ['major', 'minor'].includes(key.mode) && (mode === key.mode)) near.push(r);
    }
    const imp = EXTRA.flatMap(([id, he, iv]) => { const pc = key.pc, third = C.SCALE[key.mode].includes(4), use = id === 'pmaj' ? third : !third || id === 'blues'; const p = id === 'blues' && third ? mod(pc + 9, 12) : pc; return use ? [{ pc: p, extra: id, iv, name: nm(p, key).he + ' ' + he, cov: cover(set(p, iv), w), diff: [...set(p, iv)].filter(x => !S.has(x)).length }] : []; });
    if (key.mode === 'major') imp.push({ pc: mod(key.pc + 9, 12), extra: 'pmin', iv: EXTRA[0][2], name: nm(key.pc + 9, key).he + ' פנטטוני מינורי', cov: cover(set(key.pc + 9, EXTRA[0][2]), w), diff: 0 });
    home.sort((a, b) => a.diff - b.diff || (b.cov ?? 0) - (a.cov ?? 0)); const order = { major: 0, minor: 1, hminor: 2, hijaz: 3, ousak: 4 }; rel.sort((a, b) => (order[a.mode] ?? 9) - (order[b.mode] ?? 9));
    return { rel, home: home.slice(0, 5), near, imp };
  }

  // אחיזות: כל הצירופים בחלון של ארבעה סריגים, מדורגים לפי נוחות
  function shapes(ch, tun, max = 3) {
    const T = C.TUNINGS[tun]; if (T.notab) return []; const O = T.s, n = O.length, want = ch.iv.map(i => mod(ch.root + i, 12)), res = [], seen = new Set();
    for (let base = 0; base <= 12; base++) {
      const opt = O.map(o => { const a = [null]; for (let f = 0; f <= base + 3; f++) if ((f === 0 || f >= Math.max(1, base)) && want.includes(mod(o + f, 12))) a.push(f); return a; });
      (function rec(i, cur) {
        if (i === n) { check(cur); return; } for (const f of opt[i]) rec(i + 1, [...cur, f]);
      })(0, []);
    }
    function check(f) {
      const k = f.join(); if (seen.has(k)) return; seen.add(k); const on = f.map((x, i) => (x == null ? -1 : i)).filter(i => i >= 0); if (on.length < Math.min(3, n)) return;
      if (on.at(-1) - on[0] + 1 !== on.length) return; if (on[0] !== 0) return; // בלי מיתר מושתק באמצע או למעלה
      const pcs = new Set(on.map(i => mod(O[i] + f[i], 12))), miss = want.filter(p => !pcs.has(p)); if (miss.some(p => p !== mod(ch.root + 7, 12)) || (miss.length && on.length >= want.length + 1)) return;
      const fr = on.map(i => f[i]).filter(x => x > 0), lo = fr.length ? Math.min(...fr) : 0, hi = fr.length ? Math.max(...fr) : 0; if (hi - lo > 3) return;
      const opens = on.some(i => f[i] === 0), bar = !opens && fr.filter(x => x === lo).length > 1, fing = bar ? 1 + fr.filter(x => x > lo).length : fr.length; if (fing > 4) return;
      const bass = on.reduce((a, i) => (O[i] + f[i] < O[a] + f[a] ? i : a), on[0]), root = mod(O[bass] + f[bass], 12) === ch.root;
      res.push({ f, bar: bar ? lo : 0, lo, hi, s: (root ? 0 : 2.2) + (n - on.length) * 1.1 + lo * .32 + (hi - lo) * .5 + fing * .35 + (bar ? .5 : 0) + miss.length * 1.5 + (opens && lo > 4 ? 2 : 0) });
    }
    res.sort((a, b) => a.s - b.s); const out = []; for (const r of res) { if (out.length >= max) break; if (out.every(o => Math.abs(o.lo - r.lo) >= 2)) out.push(r); } return out;
  }

  // אקורד לכל תיבה, לפי הצלילים שבה, עם העדפה למעברים טבעיים
  function harmonize(bars, key) {
    const L = chords(key), W = bars.map(b => { const w = Array(12).fill(0); let first = true; b.ev.forEach(e => { const t = (C.dur(e.src.d)?.t || 36) / 48; e.p.forEach(m => (w[m % 12] += t * (first ? 1.4 : 1))); if (e.p.length) first = false; }); return w; });
    if (!L.length || !W.length) return []; const tot = W.map(w => w.reduce((a, b) => a + b, 0));
    const fit = (w, t, c, i) => { if (!t) return -.2; const S = set(c.root, c.iv); let v = 0; for (let p = 0; p < 12; p++) v += w[p] / t * (S.has(p) ? (p === c.root ? 1.25 : 1) : -.35); return v * 2 + (c.deg === 0 ? .25 : c.deg === 3 || c.deg === 4 ? .15 : 0) - (['dim', 'aug', '(b5)', 'sus2', 'sus4'].includes(c.q) ? .5 : 0) - (c.borrowed ? .05 : 0) + (i === W.length - 1 && c.deg === 0 ? .8 : 0) + (i === 0 && c.deg === 0 ? .4 : 0); };
    let prev = L.map(c => ({ v: fit(W[0], tot[0], c, 0), p: [c] }));
    for (let i = 1; i < W.length; i++) prev = L.map((c, j) => { let b = null; prev.forEach((q, k) => { const v = q.v + (k === j ? .12 : L[k].deg === 4 && c.deg === 0 ? .2 : 0); if (!b || v > b.v) b = { v, p: q.p }; }); return { v: b.v + fit(W[i], tot[i], c, i), p: [...b.p, c] }; });
    return prev.sort((a, b) => b.v - a.v)[0].p.map((c, i) => (tot[i] ? c : null));
  }

  // מהלכים מקובלים, לפי דרגות (0 = צליל הבית, 'V' = דומיננטה מז'ורית)
  const PROG = { major: [[0, 3, 4, 0], [0, 5, 1, 4], [0, 4, 5, 3]], minor: [[0, 3, 'V', 0], [0, 6, 5, 'V'], [0, 5, 2, 6]], hminor: [[0, 3, 4, 0], [0, 5, 3, 4]], hijaz: [[0, 1, 0], [0, 3, 6, 0], [0, 1, 6, 0]], hijazkar: [[0, 1, 0], [0, 3, 1, 0]], pireotiko: [[0, 1, 0]], ousak: [[0, 1, 0], [0, 6, 0], [0, 3, 6, 0]], houzam: [[0, 3, 0], [0, 4, 0]], niavent: [[0, 4, 0], [0, 5, 4, 0]], nikriz: [[0, 1, 0], [0, 4, 0]], sabah: [[0, 2, 6, 0], [0, 3, 0]], karsigar: [[0, 3, 0], [0, 6, 0]] };
  function progressions(key) { const L = chords(key); return (PROG[key.mode] || []).map(p => p.map(d => (d === 'V' ? L.find(c => c.borrowed) : L.find(c => c.deg === d && !c.borrowed)))).filter(p => p.every(Boolean)); }

  const api = { chords, related, shapes, harmonize, progressions, cover, set, nm, EXTRA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Theory = api;
})(typeof self !== 'undefined' ? self : this);
