// מה האתר לומד מההקלטות והתיקונים. הפרופיל מחושב מחדש מהספרייה בכל פעם: מחיקת שיר מוחקת גם את מה שנלמד ממנו
(function (root) {
  const rawOf = S => S?.au?.raw || [];
  // אותה הקלטה שהועלתה פעמיים נספרת פעם אחת. עדיפה הגרסה שתוקנה, ואחריה החדשה
  function unique(songs) {
    const out = [];
    for (const s of songs) { const r = rawOf(s.song); if (r.length < 8) continue; const k = out.find(o => o.title === s.title && Math.abs(o.song.au.bpm - s.song.au.bpm) < 1.5 && Math.abs(rawOf(o.song).length - r.length) <= Math.max(4, r.length * .05)); if (!k) out.push(s); }
    return out;
  }
  // תיקונים: ההבדל בין מה שהאתר שמע למה שכתוב היום בשיר
  function edits(S, pitches) {
    const at = new Map(), out = []; for (const b of S.bars) for (const e of b.ev) if (e.t != null) at.set(e.t, e);
    for (const [t, e, m, a] of rawOf(S)) { const q = at.get(t), len = e - t; if (!q) { out.push({ k: 'del', len, a, m, t }); continue; } const p = pitches(q, S.tun); if (!p.length) out.push({ k: 'del', len, a, m, t }); else if (!p.includes(m) && !p.some(z => (z - m) % 12 === 0 && q.flag?.k === 'audio')) out.push({ k: 'pitch', len, a, m, to: p[0], t }); else out.push({ k: q.pf === 3 ? 'ok' : 'same', len, a, m, t }); }
    return out;
  }
  // משפטים שחוזרים: רצפי צלילים זהים, בלי חזרות על אותו צליל
  function phrases(list) {
    const seqs = list.map(s => { const q = []; for (const [t, e, m] of rawOf(s.song)) { const p = q.at(-1); if (!p || p.m !== m) q.push({ m, t, e }); else p.e = e; } return { s, q }; }), found = [];
    const taken = seqs.map(x => new Uint8Array(x.q.length));
    for (let L = 12; L >= 5; L--) {
      const map = new Map(); seqs.forEach(({ q }, si) => { for (let i = 0; i + L <= q.length; i++) { if (taken[si].subarray(i, i + L).some(Boolean)) continue; const w = q.slice(i, i + L); if (w.some((x, k) => k && x.t - w[k - 1].e > 1) || new Set(w.map(x => x.m)).size < 3) continue; const key = w.map(x => x.m).join(); if (!map.has(key)) map.set(key, []); map.get(key).push([si, i]); } });
      const hits = [...map].map(([key, at]) => { const free = []; for (const [si, i] of at) { const p = free.at(-1); if (!p || p[0] !== si || i - p[1] >= L) free.push([si, i]); } return { key, at: free }; }).filter(h => h.at.length >= 3).sort((a, b) => b.at.length - a.at.length);
      for (const h of hits) { const live = h.at.filter(([si, i]) => !taken[si].subarray(i, i + L).some(Boolean)); if (live.length < 3) continue; live.forEach(([si, i]) => taken[si].fill(1, i, i + L)); found.push({ ms: h.key.split(',').map(Number), n: live.length, songs: [...new Set(live.map(x => seqs[x[0]].s.title))], ex: seqs[live[0][0]].q.slice(live[0][1], live[0][1] + L).map(x => [x.t, x.e]) }); }
    }
    return found.sort((a, b) => b.n * b.ms.length - a.n * a.ms.length);
  }
  function learn(songs, pitches) {
    const L = unique(songs), P = { songs: L.length, notes: 0, sec: 0, seen: 0, cam: 0, bent: 0, fixes: 0, modes: {}, keys: {}, gate: null, bends: {}, bpm: [] }, rev = [];
    for (const s of L) {
      const S = s.song, r = rawOf(S); P.notes += r.length; P.sec += r.at(-1)[1] - r[0][0]; P.bpm.push(S.au.bpm); for (const n of r) if (n[6]) { P.bent++; P.bends[n[2]] = (P.bends[n[2]] || 0) + 1; }
      for (const b of S.bars) for (const e of b.ev) if (e.t != null && e.pf != null && e.n.length) { P.cam++; if (e.pf >= 2) P.seen++; }
      if (S.key) { const k = S.key.pc + '_' + S.key.mode; P.keys[k] = (P.keys[k] || 0) + 1; if (S.auto === false) P.modes[S.key.mode] = (P.modes[S.key.mode] || 0) + 1; }
      const poly = r.some((x, i) => i && x[0] - r[i - 1][0] < .05), ed = poly ? [] : edits(S, pitches), n = ed.filter(x => x.k !== 'same').length; if (n) rev.push(...ed); P.fixes += n;
    }
    // כלל סינון נלמד רק כשיש לפחות ארבע מחיקות דומות, וכמעט שום תו שהשארת לא היה נפגע ממנו
    const del = rev.filter(x => x.k === 'del'), kept = rev.filter(x => x.k !== 'del'); let best = 0;
    if (del.length >= 4) for (const len of [.06, .08, .1, .13, .17]) for (const a of [.35, .4, .45, .5, .6]) { const f = x => x.len < len && x.a <= a, d = del.filter(f).length, k = kept.filter(f).length; if (d >= 4 && k <= d * .1 && d - 3 * k > best) { best = d - 3 * k; P.gate = { len, a, from: d }; } }
    P.phrases = phrases(L); return P;
  }
  // סולם שבחרת ידנית מקבל יתרון קטן, שמכריע רק כשהזיהוי ממילא גבולי
  const bias = P => { const b = {}; for (const m in P?.modes || {}) b[m] = Math.min(.06, .02 * P.modes[m]); return b; };
  const api = { learn, unique, edits, phrases, bias };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Study = api;
})(typeof self !== 'undefined' ? self : this);
