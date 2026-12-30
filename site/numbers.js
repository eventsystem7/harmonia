// מספרי סריגים ← מנגינה. מקבל טקסט חופשי ומחזיר תיבות עם קצב, בלי לנגן ובלי לצייר
(function (root) {
  const C = root.Core, STEP = [192, 144, 96, 72, 48, 36, 24, 18, 12, 6], NAME = { 192: 'w', 144: 'h.', 96: 'h', 72: 'q.', 48: 'q', 36: '8.', 24: '8', 18: '16.', 12: '16', 6: '32' };
  const PAT = { q: [48], e: [24], s: [12], dot: [36, 12], gal: [24, 12, 12], lng: [48, 24, 24], kal: [72, 48, 48] };
  const HEB = { דו: 0, רה: 2, מי: 4, פה: 5, סול: 7, לה: 9, סי: 11 }, LAT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const STR = "(?:@[1-6]|[1-6]:|(?:מיתר|מ)\\s*[1-6]\\s*:?|(?:סול|דו|רה|מי|פה|לה|סי)\\s*:?|[A-Ga-g]\\s*:?)";
  // שם קצר וחד־משמעי לכל מיתר: אות, ואם היא חוזרת אז קטנה לגבוה וגדולה לנמוך, כמו בטאב של גיטרה
  function names(tun) {
    const T = C.TUNINGS[tun].s, L = T.map(p => Object.keys(LAT).find(k => LAT[k] === p % 12) || null);
    return L.map((l, i) => { if (!l) return '@' + (i + 1); const same = L.map((x, k) => (x === l ? k : -1)).filter(k => k >= 0); return same.length === 1 || i === same.at(-1) ? l : i === same[0] ? l.toLowerCase() : '@' + (i + 1); });
  }
  function stringOf(tok, tun) {
    const T = C.TUNINGS[tun].s, t = tok.replace(/[\s:]/g, ''), d = /\d/.exec(t); if (d) return +d[0] <= T.length ? +d[0] - 1 : -1;
    const N = names(tun), x = N.indexOf(t); if (x >= 0) return x; const pc = HEB[t] ?? LAT[t.toUpperCase()]; return T.findIndex(p => p % 12 === pc);
  }
  // קריאת הטקסט לסימנים, עם המקום של כל אחד בטקסט
  function read(txt, tun, s0 = 0) {
    const nS = C.TUNINGS[tun].s.length, out = [], bad = []; let i = 0, cur = s0;
    const R = { nl: /\s*(?:\n|;)\s*/y, bar: /\|+/y, rep: /[x×]\s*([2-8])(?!\d)/yi, note: new RegExp(`(${STR})?(\\d+)((?:\\+(?:${STR})?\\d+)*)(?:/(16|32|1|2|4|8)(?!\\d)(\\.?)(t?))?`, 'y'), str: new RegExp(STR + '(?![א-תA-Za-z])', 'y'), ext: /_/y, rest: /\*(?:\/(16|32|1|2|4|8)(?!\d)(\.?)(t?))?/y, sep: /[\s,.\-–—־]+/y };
    const tick = (n, dot, tri) => (n ? 192 / +n * (dot ? 1.5 : 1) * (tri ? 2 / 3 : 1) : null);
    while (i < txt.length) {
      let hit = null; for (const k of ['nl', 'bar', 'rep', 'note', 'str', 'ext', 'rest', 'sep']) { R[k].lastIndex = i; const m = R[k].exec(txt); if (m && m[0]) { hit = [k, m]; break; } }
      if (!hit) { bad.push([i, txt[i]]); i++; continue; } const [k, m] = hit, at = [i, i + m[0].length]; i = at[1];
      if (k === 'nl') out.push({ k: 'phrase', at }); else if (k === 'bar') out.push({ k: 'bar', at }); else if (k === 'rep') out.push({ k: 'rep', n: +m[1], at });
      else if (k === 'ext') out.push({ k: 'ext', at }); else if (k === 'rest') out.push({ k: 'note', n: [], t: tick(m[1], m[2], m[3]), at });
      else if (k === 'str') { const s = stringOf(m[0], tun); if (s < 0) bad.push([at[0], m[0].trim()]); else { cur = s; out.push({ k: 'str', s, at }); } }
      else if (k === 'note') {
        if (m[1]) { const s = stringOf(m[1], tun); if (s < 0) { bad.push([at[0], m[1].trim()]); continue; } cur = s; }
        const t = tick(m[4], m[5], m[6]), v = m[2].length > 1 && m[2][0] === '0' ? NaN : +m[2];
        if (!m[3] && !(v <= C.MAX_FRET)) { m[2].split('').forEach(d => out.push({ k: 'note', n: [[cur, +d]], t, at, split: true })); continue; }
        if (!(v <= C.MAX_FRET)) { bad.push([at[0], m[0]]); continue; }
        const n = [[cur, v]]; let s = cur, ok = true;
        for (const c of m[3].matchAll(new RegExp(`\\+(${STR})?(\\d+)`, 'g'))) { s = c[1] ? stringOf(c[1], tun) : s + 1; if (s < 0 || s >= nS || +c[2] > C.MAX_FRET || n.some(z => z[0] === s)) { ok = false; break; } n.push([s, +c[2]]); }
        if (ok) out.push({ k: 'note', n: n.sort((a, b) => a[0] - b[0]), t, at }); else bad.push([at[0], m[0]]);
      }
    }
    return { toks: out, bad, cur };
  }
  // טאב מודבק עם שורת מקפים לכל מיתר
  function tabToks(txt, tun) {
    if (!/[-–—_]{2,}/.test(txt)) return null; const r = C.parseText(txt); if (!r.n || r.n < 3 || !r.bars.length) return null;
    const toks = []; r.bars.forEach((b, i) => { if (i) toks.push({ k: 'bar', at: [0, 0] }); b.ev.forEach(e => toks.push({ k: 'note', n: e.n, t: null, at: [0, 0] })); }); return { toks, bad: [], cur: 0, lines: r.n };
  }
  function parts(t) { const o = []; for (const s of STEP) while (t >= s - .01) { o.push(NAME[s]); t -= s; } return o; }
  function build(txt, tun, { pat = 'e', time = [4, 4] } = {}) {
    const R = tabToks(txt, tun) || read(txt, tun), P = PAT[pat] || PAT.e, full = time[0] * 192 / time[1], L = []; let i = 0, from = 0;
    const end = k => { if (L.length > from) L.at(-1).end = k; i = 0; };
    R.toks.forEach((x, k) => {
      if (L.length > 1200) return;
      if (x.k === 'note') { L.push({ n: x.n, t: x.t ?? P[i % P.length], fix: x.t != null, k }); i++; }
      else if (x.k === 'ext') { const p = L.at(-1); if (p) p.x = (p.x || 1) + 1; }
      else if (x.k === 'phrase' || x.k === 'bar') { end(x.k); if (x.k === 'phrase') from = L.length; }
      else if (x.k === 'rep') { end('phrase'); const seg = L.slice(from); for (let r = 1; r < x.n && L.length < 1200; r++) L.push(...seg.map(z => ({ ...z }))); i = 0; }
    });
    if (L.length) L.at(-1).end = 'phrase';
    // בסוף משפט הצליל האחרון מחזיק עד סוף התיבה. כך משפט נשמע גמור ולא קטוע
    const S = []; let pos = 0; for (const x of L) { const e = { n: x.n, k: x.k, t: x.t * (x.x || 1) }; S.push(e); pos += e.t; if (x.end) { const left = (full - (pos % full)) % full; if (left > .01) { if (x.fix || x.x) S.push({ n: [], k: x.k, t: left }); else e.t += left; pos += left; } } }
    const bars = [{ sys: 0, ev: [] }]; let room = full;
    const push = (e, d, tie) => bars.at(-1).ev.push({ n: e.n.map(z => [...z]), d, ...(tie ? { tie: 1 } : {}), k: e.k });
    for (const e of S) { let t = e.t; while (t > .01) { if (room < .01) { bars.push({ sys: bars.length >> 2, ev: [] }); room = full; }
      const u = Math.min(t, room), tri = [128, 64, 32, 16, 8].find(z => Math.abs(z - u) < .01), D = tri ? [{ 128: 'wt', 64: 'ht', 32: 'qt', 16: '8t', 8: '16t' }[tri]] : parts(Math.round(u / 6) * 6 || 6);
      t -= u; room -= u; D.forEach((d, j) => push(e, d, e.n.length && (j < D.length - 1 || t > .01))); } }
    return { bars: bars.filter(b => b.ev.length), toks: R.toks, bad: R.bad, cur: R.cur, lines: R.lines, count: L.filter(x => x.n.length).length, split: R.toks.some(x => x.split) };
  }
  const bare = bars => bars.map(b => ({ sys: b.sys, ev: b.ev.map(({ k, ...e }) => e) }));
  // שיר קיים חזרה למספרים, עם משך מפורש לכל תו
  function write(song) {
    const N = names(song.tun), U = { w: 1, h: 2, q: 4 }; let cur = -1, out = '', hold = null;
    song.bars.forEach((b, i) => { b.ev.forEach(e => {
      const d = C.dur(e.d), du = d ? '/' + (U[d.b] || d.b) + (d.dot ? '.' : '') + (d.tri ? 't' : '') : '';
      let s = ''; if (e.n.length) { const n = [...e.n].sort((a, z) => a[0] - z[0]); if (n[0][0] !== cur) { cur = n[0][0]; s += N[cur] + ' '; } s += n.map(([q, f], j) => (j ? '+' + (N[q][0] === '@' ? N[q] + ':' : N[q]) : '') + f).join(''); if (n.length > 1) cur = n[0][0]; } else s = '*';
      out += s + du + ' '; }); out += (i + 1) % 4 ? '| ' : '\n'; });
    return out.trim().replace(/\|$/, '').trim();
  }
  root.Numbers = { read, build, bare, write, names, PAT };
})(window);
