// מנוע המוזיקה: מיקום על הצוואר → צליל → תו מאוית, זיהוי סולם, טרנספוזיציה, טאב חדש, MusicXML
(function (root) {
  const MAX_FRET = 24;
  // גובה כל מיתר בפתוח (MIDI, גובה נשמע), מהגבוה לנמוך = מהקו העליון בטאב לתחתון
  // g: קבוצה, o: כתיבה באוקטבה מעל הצליל (כמקובל בגיטרה ובבס), dots: נקודות סימון (ten = סריג 10, nine = סריג 9)
  const T = (g, name, s, x) => ({ g, name, s, dots: 'nine', ...x });
  const TUNINGS = {
    cfad: T('בוזוקי', 'בוזוקי, 4 זוגות: דו פה לה רה', [62, 57, 53, 48], { dots: 'ten', pair: 1 }),
    dad: T('בוזוקי', 'בוזוקי, 3 זוגות: רה לה רה', [62, 57, 50], { dots: 'ten', pair: 1 }),
    dgbe: T('בוזוקי', 'בוזוקי, 4 זוגות: רה סול סי מי', [64, 59, 55, 50], { dots: 'ten', pair: 1 }),
    bagl: T('בוזוקי', 'בגלמה יוונית: רה לה רה', [74, 69, 62], { dots: 'ten', pair: 1 }),
    gdad: T('בוזוקי', 'בוזוקי אירי: סול רה לה רה', [62, 57, 50, 43], { dots: 'ten', pair: 1 }),
    gdae: T('בוזוקי', 'בוזוקי אירי: סול רה לה מי', [64, 57, 50, 43], { dots: 'ten', pair: 1 }),
    guitar: T('גיטרה', 'גיטרה, כיוונון רגיל', [64, 59, 55, 50, 45, 40], { o: 1 }),
    dropd: T('גיטרה', 'גיטרה, דרופ רה', [64, 59, 55, 50, 45, 38], { o: 1 }),
    gflat: T('גיטרה', 'גיטרה, חצי טון למטה', [63, 58, 54, 49, 44, 39], { o: 1 }),
    dadgad: T('גיטרה', 'גיטרה, רה לה רה סול לה רה', [62, 57, 55, 50, 45, 38], { o: 1 }),
    bass: T('גיטרה', 'בס, 4 מיתרים', [43, 38, 33, 28], { o: 1, clef: 'bass' }),
    bass5: T('גיטרה', 'בס, 5 מיתרים', [43, 38, 33, 28, 23], { o: 1, clef: 'bass' }),
    uke: T('עוד כלי מיתר', 'יוקללי', [69, 64, 60, 67], { dots: 'ten' }),
    mando: T('עוד כלי מיתר', 'מנדולינה', [76, 69, 62, 55], { dots: 'ten', pair: 1 }),
    banjo: T('עוד כלי מיתר', "בנג'ו, 5 מיתרים", [62, 59, 55, 50, 67], { dots: 'ten' }),
    oud: T('עוד כלי מיתר', 'עוד, דו פה לה רה סול דו', [60, 55, 50, 45, 41, 36], { pair: 1, bare: 1 }),
    violin: T('עוד כלי מיתר', 'כינור', [76, 69, 62, 55], { bare: 1 }),
    other: T('תווים בלבד', 'פסנתר, חליל, קול וכל כלי אחר', [96, 84, 72, 60, 48, 36], { notab: 1 }),
  };
  const LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];
  const SOL = ['דו', 'רה', 'מי', 'פה', 'סול', 'לה', 'סי'];
  const TONS = [
    ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
    ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
    ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
  ];
  // סולמות ודרומוסים: שם, דרגות בחצאי טונים, הפרש סימני המפתח ממז'ור, רשימת שמות, והטיה לזיהוי (נדיר = צריך ראיה חזקה)
  const DEF = {
    major: ["מז'ור", [0, 2, 4, 5, 7, 9, 11], 0, 0, 0],
    minor: ['מינור', [0, 2, 3, 5, 7, 8, 10], 3, 1, 0],
    hminor: ['מינור הרמוני', [0, 2, 3, 5, 7, 8, 11], 3, 1, .05],
    hijaz: ["חיג'אז", [0, 1, 4, 5, 7, 8, 10], 4, 2, .03],
    hijazkar: ["חיג'אזקאר", [0, 1, 4, 5, 7, 8, 11], 4, 2, .07],
    pireotiko: ['פיראוטיקו', [0, 1, 4, 6, 7, 8, 11], 4, 2, .1],
    ousak: ['אוסאק', [0, 1, 3, 5, 7, 8, 10], 4, 2, .08],
    houzam: ['הוזאם', [0, 3, 4, 5, 7, 9, 11], 0, 0, .1],
    niavent: ['ניאבנד', [0, 2, 3, 6, 7, 8, 11], 3, 1, .08],
    nikriz: ['ניקריז', [0, 2, 3, 6, 7, 9, 10], 3, 1, .09],
    sabah: ['סבאח', [0, 2, 3, 4, 7, 8, 10], 3, 1, .1],
    karsigar: ["קרציגר", [0, 2, 3, 5, 6, 9, 10], 3, 1, .1],
  };
  const MODES = {}, SCALE = {}, TON = {};
  for (const m in DEF) { MODES[m] = DEF[m][0]; SCALE[m] = DEF[m][1]; TON[m] = TONS[DEF[m][3]]; }
  const STEP = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
  const mod = (a, n) => ((a % n) + n) % n;
  const parseName = n => ({ l: LET.indexOf(n[0]), a: n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0 });
  const accHe = a => (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a));
  const nameHe = p => SOL[p.l] + accHe(p.a);
  const tonicHe = (pc, mode) => nameHe(parseName(TON[mode][pc]));

  function fifths(pc, mode) {
    const { l, a } = parseName(TON[mode][pc]);
    return [0, 2, 4, -1, 1, 3, 5][l] + 7 * a - DEF[mode][2];
  }
  // שינוי שהמפתח קובע לכל אות
  function sigAlter(l, f) {
    const i = [1, 3, 5, 0, 2, 4, 6][l]; // מקום בסדר הדיאזים: פה דו סול רה לה מי סי
    if (f > 0) return i < f ? 1 : 0;
    if (f < 0) return 6 - i < -f ? -1 : 0;
    return 0;
  }
  function withLetter(midi, l) {
    let a = mod(midi - NAT[l] + 6, 12) - 6;
    return { l, a, o: Math.round((midi - a - NAT[l]) / 12) - 1, midi };
  }
  // איות נכון לפי דרגה בסולם; תו כרומטי שעולה חצי טון נכתב כהגבהה
  function spell(midi, pc, mode, next) {
    const t = parseName(TON[mode][pc]), off = mod(midi - pc, 12), own = SCALE[mode].indexOf(off);
    let st = own >= 0 ? own : STEP[off];
    if (next === midi + 1 && own < 0 && STEP[off - 1] !== st) st = STEP[off - 1];
    let r = withLetter(midi, (t.l + st) % 7);
    if (Math.abs(r.a) > 1) {
      const c = [0, 1, 2, 3, 4, 5, 6].map(l => withLetter(midi, l)).filter(x => Math.abs(x.a) <= 1);
      r = c.sort((x, y) => Math.abs(x.a) - Math.abs(y.a))[0];
    }
    return r;
  }

  const TICK = { w: 192, h: 96, q: 48, 8: 24, 16: 12, 32: 6 };
  function dur(d) {
    if (!d) return null;
    const m = /^(w|h|q|8|16|32)(\.?)(t?)$/.exec(String(d));
    if (!m) return null;
    return { b: m[1], dot: !!m[2], tri: !!m[3], t: TICK[m[1]] * (m[2] ? 1.5 : 1) * (m[3] ? 2 / 3 : 1) };
  }

  const pitches = (ev, tun) => ev.n.map(([s, f]) => TUNINGS[tun].s[s] + f);

  // זיהוי סוג הסולם: אילו צלילים נשמעו וכמה זמן, מה הצליל המרכזי, על מה מסיימים ומה הבס
  const KW = { t: .9, f: 1.3, h: .9, la: .03 };
  function detectKey(bars, tun, au) {
    const evs = bars.flatMap(b => b.ev).filter(e => e.n.length), w = Array(12).fill(0);
    if (!evs.length) return [{ pc: 2, mode: 'major', score: 0 }];
    const L = e => dur(e.d)?.t || 36;
    for (const e of evs) { const ps = pitches(e, tun); for (const p of ps) w[p % 12] += Math.min(96, L(e)); if (ps.length > 2) w[Math.min(...ps) % 12] += Math.min(96, L(e)) * 1.5; } // באקורד, הבס מעיד על צליל הבית
    const nz = a => { const t = a.reduce((x, y) => x + y, 0); return a.map(x => (t ? x / t : 0)); };
    let h = nz(w); if (au?.ch) { const c = nz(au.ch); h = h.map((x, i) => .55 * x + .45 * c[i]); }
    const bs = au?.bs ? nz(au.bs) : null, bw = au?.bs ? Math.min(1, au.bs.reduce((a, b) => a + b, 0) / 4) : 0;
    // תו אחרון הוא ראיה רק כשהשיר באמת נגמר בו. בהקלטה שנקטעת הוא מקרי, ולכן שם נשענים על צליל הבית, הטרצה והקווינטה
    const tail = evs.slice(-3), fin = tail.reduceRight((a, e) => (L(e) > L(a) * 1.5 ? e : a)), P = KW;
    const root = e => { const ps = pitches(e, tun); return (ps.length > 2 ? [Math.min(...ps)] : ps).map(p => p % 12); }, last = root(fin), first = root(evs[0]);
    const md = evs.map(L).sort((a, b) => a - b)[evs.length >> 1], endW = !au && L(fin) >= md * 1.5 ? .2 : P.la;
    const chs = bars.flatMap(b => b.ev).filter(e => e.c).map(e => chordRoot(e.c)), pcC = chs.at(-1);
    const out = [];
    for (const mode in DEF) for (let pc = 0; pc < 12; pc++) {
      const deg = SCALE[mode], v = i => h[(pc + i) % 12], cover = deg.reduce((a, d) => a + v(d), 0), third = deg[2] === 4 ? 4 : 3;
      const have = deg.reduce((a, d) => a + Math.min(1, v(d) / .025), 0) / 7;
      let s = 1.7 * cover + .3 * have + P.t * v(0) + P.f * Math.min(.25, deg.includes(7) ? v(7) : .8 * v(5)) + P.h * v(third) - DEF[mode][4] * (1 + 14 * Math.max(0, 6 / 7 - have) + (DEF[mode][4] ? 2 * (1 - have) : 0));
      if (last.includes(pc)) s += (bw > .5 ? Math.min(.12, endW) : endW) / last.length ** .5; if (au?.pri?.[mode]) s += au.pri[mode]; if (first.includes(pc)) s += evs[0].n.length > 2 ? .14 : .03; if (pcC === pc) s += .12;
      if (bs) s += bw * (.6 * bs[pc] + .2 * bs[(pc + 7) % 12]);
      out.push({ pc, mode, score: s });
    }
    return out.sort((a, b) => b.score - a.score);
  }

  const CH = /^([A-G])([#b♯♭]?)(.*)$/;
  function chordRoot(c) {
    const m = CH.exec(c || '');
    return m ? mod(NAT[LET.indexOf(m[1])] + (/[#♯]/.test(m[2]) ? 1 : m[2] ? -1 : 0), 12) : null;
  }
  function moveChord(c, shift, pc, mode) {
    if (!c) return c;
    const one = x => {
      const m = CH.exec(x); if (!m) return x;
      if (!shift) return x;
      const s = spell(60 + mod(chordRoot(x) + shift, 12), pc, mode);
      return LET[s.l] + (s.a > 0 ? '#' : s.a < 0 ? 'b' : '') + m[3];
    };
    return c.split('/').map(one).join('/');
  }

  // הזזה הקצרה ביותר שכל התווים בה עדיין על הצוואר
  function pickShift(all, from, to, tun) {
    const S = TUNINGS[tun].s, lo = Math.min(...S), hi = Math.max(...S) + MAX_FRET, d = mod(to - from, 12);
    const c = [d, d - 12, d + 12, d - 24].map(s => ({ s, bad: all.filter(p => p + s < lo || p + s > hi).length }));
    // מעדיפים הזזה קצרה, אבל לא כזאת שמעלה את המנגינה לקצה הצוואר
    const far = x => Math.abs(x.s) + 9 * all.filter(p => p + x.s > hi - 6).length / (all.length || 1);
    c.sort((a, b) => a.bad - b.bad || far(a) - far(b) || b.s - a.s);
    return all.length ? c[0].s : (d > 6 ? d - 12 : d);
  }

  // איזו אצבע לוחצת על מיתר s סריג f. x: מקום האצבע בסריגים, v: מקומה לרוחב הצוואר (1 = שפת המיתר הגבוה, 1- = השפה השנייה)
  // אצבע מחוץ לצוואר לא יכולה ללחוץ, ולכן היא לא נחשבת גם אם היא מול הסריג הנכון
  function press(fs, s, f, nS) {
    const want = .95 - s * (nS > 1 ? 1.5 / (nS - 1) : 0); let b = { c: 7, g: 0, d: 9, y: 9 };
    fs.forEach(([x, v], i) => { if (x == null) return; const d = Math.abs(x - f), y = v == null ? 0 : Math.abs(v - want), off = v != null && (v > 1.55 || v < -1.35) ? 1.6 : 0, c = Math.min(7, Math.max(0, d - .25) * .9) + Math.min(1.2, Math.max(0, y - .2) * .7) + off; if (c < b.c) b = { c, g: i + 1, d, y, off }; });
    return b;
  }
  // ---------- אוזן ועין ביחד ----------
  // התמונות של תו אחד: רגע אחרי הפריטה, כשהאצבע כבר לחוצה, ולפני התו הבא
  function framesOf(t, x0, nx) { const z = Math.min(x0 + .24, (nx ?? 9e9) - .015), r = []; let near = null, nd = .15; for (const f of t) { if (f[0] >= x0 + .015 && f[0] <= z) r.push(f); const d = Math.abs(f[0] - x0 - .07); if (d < nd) { nd = d; near = f; } } return r.length ? r.slice(0, 4) : near ? [near] : []; }
  const tipsOf = (F, f, dx = 0, dy = 0) => [1, 3, 5, 7].map(i => [f[i] == null ? null : F - f[i] + .5 - dx, f[i + 1] == null ? null : f[i + 1] - dy]);
  // כמה סביר שהאצבעות שבתמונה לוחצות על הצליל m, בכל מיתר שאפשר
  function seen(fs, m, S) {
    let p = 0; const n = S.length; S.forEach((o, s) => { const f = m - o; if (f < 0 || f > 26) return; if (!f) { p += .02; return; } const w = .95 - s * (n > 1 ? 1.5 / (n - 1) : 0); for (const [x, v] of fs) if (x != null && v != null) p += Math.exp(-.5 * (((x - f) / .45) ** 2 + ((v - w) / .4) ** 2)); });
    return Math.log(.03 + p);
  }
  // cam: {F, t}, raw: התווים מהשמע. מיישר את המצלמה לפי השיר עצמו, בודק שהיא באמת מתאימה לנגינה, ומכריע בתווים שהשמע לא בטוח בהם
  function fuse(cam, raw, tun, heat) {
    const S = TUNINGS[tun].s, T = cam.t; if (!T?.length || T[0].length !== 9 || raw.length < 12) return null;
    const look = raw.map((x, i) => framesOf(T, x[0], raw[i + 1]?.[0])), val = (f, m, F, dx, dy) => { let a = 0; for (const q of f) a += Math.exp(seen(tipsOf(F, q, dx, dy), m, S)); return Math.log(a / f.length); };
    const mean = (L, F, dx, dy) => { let s = 0, n = 0; L.forEach((f, i) => { if (f.length) { s += val(f, raw[i][2], F, dx, dy); n++; } }); return n ? s / n : -9; };
    let b = { v: -9 }; const n = look.filter(f => f.length).length; if (n < 10) return null;
    for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { const dx = i * .15, dy = j * .15, v = mean(look, cam.F, dx, dy) - .02 * (Math.abs(i) + Math.abs(j)); if (v > b.v) b = { v, dx, dy }; }
    const far = [5.3, -7.1, 9.7, -11.9].map(d => mean(raw.map(x => framesOf(T, x[0] + d)), cam.F, b.dx, b.dy)).filter(v => v > -8), base = far.length ? far.reduce((x, y) => x + y) / far.length : -1.2;
    const V = mean(look, cam.F, b.dx, b.dy), R = { dx: Math.round(b.dx * 100) / 100, dy: Math.round(b.dy * 100) / 100, gain: Math.round((V - base) * 100) / 100, n, fix: [], ok: [] }; R.good = R.gain > .3; if (!R.good) return R;
    raw.forEach((x, i) => {
      const f = look[i], m = x[2]; if (!f.length) return; const L = q => val(f, q, cam.F, b.dx, b.dy), me = L(m), p = raw[i - 1]?.[2] ?? raw[i + 1]?.[2] ?? m, q = raw[i + 1]?.[2] ?? p, J = z => Math.abs(z - p) + Math.abs(z - q);
      // אוקטבה: העין רואה את ההבדל בבירור, כי היד נמצאת במקום אחר לגמרי. צריך גם אישור מהשמע או מהמשך המנגינה
      for (const d of [12, -12]) { const g = L(m + d) - me; if (g > 1.8 && (heat ? heat(x[0], x[1], m + d) > .35 * heat(x[0], x[1], m) && J(m + d) <= J(m) + 5 : J(m + d) <= J(m) - 7)) { R.fix.push([i, m + d]); return; } }
      const alt = x[7]; if (!alt || !(x[8] > 0) || Math.abs(alt - m) > 2) return; const g = me - L(alt); if (g > 1) R.ok.push(i); else if (g < -1.4) R.fix.push([i, alt]);
    });
    return R;
  }
  // דרגת הראיה לתו: 2 = האצבע נראית לוחצת שם, 1 = היד באזור, 0 = לפי השמע בלבד
  const proof = p => (!p.off && p.d <= .75 && p.y <= .55 ? 2 : p.d <= 1.6 ? 1 : 0);
  // טאב חדש: מסלול הזול ביותר על הצוואר (Viterbi)
  // הרגלי היד: מחיר להזזת יד, למעבר מיתר, לסריג גבוה ולמיתר פתוח. נלמדים מהקלטות שבהן האצבעות נראו
  const HABIT = { mv: .22, st: .7, fr: .05, op: 0 };
  function placeTab(evs, tun, hand, H = HABIT) {
    const S = TUNINGS[tun].s;
    const nS = S.length;
    const cands = e => {
      const out = [];
      (function rec(i, used, acc) {
        if (i === e.p.length) { out.push(acc); return; }
        for (let s = 0; s < S.length; s++) {
          const f = e.p[i] - S[s];
          if (!used.includes(s) && f >= 0 && f <= MAX_FRET) rec(i + 1, [...used, s], [...acc, [s, f]]);
        }
      })(0, [], []);
      return out.map(n => {
        const fr = n.map(x => x[1]).filter(Boolean), span = fr.length ? Math.max(...fr) - Math.min(...fr) : 0;
        const same = n.filter((x, i) => e.orig[i] && e.orig[i][0] === x[0]).length;
        return { n, pos: fr.length ? fr.reduce((a, b) => a + b) / fr.length : null, c: Math.max(0, span - 4) * 3 + (e.cam ? .05 : H.fr) * Math.max(0, ...fr) - 0.9 * same + (e.cam ? n.reduce((a, [s_, f]) => a + (f ? press(e.cam, s_, f, nS).c : 0.8), 0) / n.length : hand == null ? 0 : n.reduce((a, [, f]) => a + Math.max(0, Math.abs((f || 0) - hand) - 2.5) * 0.35, 0) / n.length) + (e.cam ? 0 : H.op * n.filter(x => !x[1]).length) };
      });
    };
    let prev = [{ cost: 0, pos: null, s: null, path: null }];
    for (const e of evs) {
      const c = e.p.length ? cands(e) : [];
      if (!c.length) { prev = prev.map(p => ({ ...p, path: { n: null, up: p.path } })); continue; }
      prev = c.map(x => {
        let best = null;
        for (const p of prev) {
          const s = x.n[0][0], k = p.cost + x.c + (p.pos != null && x.pos != null ? Math.abs(p.pos - x.pos) * (e.cam ? 0.08 : H.mv) * (e.mv ?? 1) : 0) + (p.s != null && p.s !== s ? (e.cam ? .7 : H.st) : 0);
          if (!best || k < best.cost) best = { cost: k, pos: x.pos ?? p.pos, s, path: { n: x.n, up: p.path } };
        }
        return best;
      });
    }
    const out = [];
    for (let q = prev.sort((a, b) => a.cost - b.cost)[0].path; q; q = q.up) out.push(q.n);
    return out.reverse();
  }

  // צלילים שזוהו משמע → מיקומים על הצוואר
  function placeNotes(bars, tun, hand, camAt) {
    const S = TUNINGS[tun].s, lo = Math.min(...S), hi = Math.max(...S) + MAX_FRET, xs = [];
    for (const b of bars) for (const e of b.ev) if (e.x && !xs.includes(e.x)) xs.push(e.x);
    xs.forEach(x => { x.p = x.ms.map(m => { while (m < lo) { m += 12; x.mv = 1; } while (m > hi) { m -= 12; x.mv = 1; } return m; }).filter((m, i, a) => a.indexOf(m) === i).sort((a, b) => b - a).slice(0, S.length); });
    const wrap = at => { const weak = xs.map(x => x.a).sort((a, b) => a - b)[Math.floor(xs.length / 12)] ?? 0; return finishBars(bars, at, weak); };
    if (TUNINGS[tun].notab) return wrap(new Map(xs.map(x => [x, x.p.map(m => flatPos(m, S))])));
    const fits = p => placeTab([{ p, orig: [] }], tun)[0];
    xs.forEach(x => { while (x.p.length > 1 && !fits(x.p)) { x.p.pop(); x.mv = 1; } });
    const cams = xs.map(x => (camAt ? camAt(x.t) : null));
    const tab = placeTab(xs.map((x, i) => ({ p: x.p, orig: [], mv: i && xs[i - 1].len >= 3 ? 0.35 : 1, cam: cams[i] })), tun, hand), at = new Map(xs.map((x, i) => [x, tab[i]]));
    if (camAt) xs.forEach((x, i) => { const n = tab[i]; if (!n) return; if (!cams[i]) { x.ev = { pf: 0 }; return; } const q = n.filter(y => y[1] > 0).map(y => press(cams[i], y[0], y[1], S.length)); x.ev = q.length ? { pf: Math.min(...q.map(proof)), g: q.length === 1 && proof(q[0]) === 2 ? q[0].g : 0 } : { pf: 1 }; });
    return wrap(at);
  }
  // כלי בלי טאב: "מיתר" הוא אוקטבה ו"סריג" הוא חצי טון בתוכה
  const flatPos = (m, S) => { let i = S.findIndex(o => o <= m); if (i < 0) i = S.length - 1; return [i, Math.max(0, m - S[i])]; };
  function finishBars(bars, at, weak) {
    return bars.map(b => ({ sys: b.sys, ev: b.ev.map(e => {
      if (e.rest) return { n: [], d: e.d };
      const o = { n: at.get(e.x).map(y => [...y]).sort((a, c) => a[0] - c[0]), d: e.d };
      if (e.t != null) { o.t = Math.round(e.t * 1000) / 1000; if (e.gr) o.gr = e.gr.map(g => [Math.round(g[0] * 1000) / 1000, g[2]]); if (e.x.mv || (e.x.a < .5 && e.x.a <= weak && !e.x.bn)) o.flag = { k: 'audio' }; if (e.x.bn) o.bn = e.x.bn; if (e.x.why && o.n.length === 1) { o.flag = { k: ['', 'mid', 'near', 'learn', 'glide'][e.x.why] || 'audio' }; if (e.x.alt) { const [s, f] = o.n[0], d = e.x.alt - e.x.ms[0]; if (f + d >= 0 && f + d <= MAX_FRET) o.flag.alt = { n: [[s, f + d]] }; } } }
      if (e.x.ev) { o.pf = e.x.ev.pf; if (e.x.ev.g) o.fg = e.x.ev.g; }
      if (e.tie) o.tie = 1; return o;
    }) }));
  }
  // מעבר בין כלי עם טאב לכלי בלי טאב: שומרים על הצלילים, לא על המספרים
  function remap(bars, from, to) {
    const S = TUNINGS[to].s, lo = Math.min(...S), hi = Math.max(...S) + MAX_FRET, fl = bars.flatMap(b => b.ev), ps = fl.map(e => pitches(e, from).map(m => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; }));
    const tab = TUNINGS[to].notab ? ps.map(p => p.map(m => flatPos(m, S))) : placeTab(ps.map(p => ({ p, orig: [] })), to);
    fl.forEach((e, i) => { if (e.n.length && tab[i]) { e.n = tab[i].map(x => [...x]).sort((a, b) => a[0] - b[0]); } if (e.flag?.alt) delete e.flag.alt; });
  }

  // כל מה שהתצוגה צריכה: to = 'orig' או מחלקת צליל (7 = סול, 5 = פה)
  function buildView(song, to) {
    const { tun, key } = song, flat = song.bars.flatMap(b => b.ev);
    const all = flat.flatMap(e => pitches(e, tun));
    const shift = to === 'orig' ? 0 : pickShift(all, key.pc, to, tun);
    const pc = to === 'orig' ? key.pc : to, mode = key.mode;
    const ev = flat.map(e => ({ p: pitches(e, tun).map(x => x + shift), orig: e.n }));
    const tab = TUNINGS[tun].notab ? ev.map(e => (e.p.length ? e.p.map(m => flatPos(m, TUNINGS[tun].s)) : null)) : shift ? placeTab(ev, tun, song.au?.hand == null ? null : Math.max(0, Math.min(19, song.au.hand + shift))) : flat.map(e => (e.n.length ? e.n : null));
    ev.forEach((e, i) => {
      const nx = ev[i + 1]?.p;
      e.tab = tab[i]; e.to = !!flat[i].tie && !!nx?.length && nx.join() === e.p.join(); if (e.to) { ev[i + 1].from = true; tab[i + 1] = tab[i]; } e.src = flat[i]; if (flat[i].gr && e.p.length) e.gr = flat[i].gr.map(([t, m]) => ({ t, m: m + shift, sp: spell(m + shift, pc, mode, e.p[0]) })); e.c = moveChord(flat[i].c, shift, pc, mode);
      e.sp = e.p.map(m => spell(m, pc, mode, nx?.length === 1 && e.p.length === 1 ? nx[0] : null)).sort((a, b) => a.midi - b.midi);
    });
    let i = 0;
    return { pc, mode, shift, f: fifths(pc, mode), bars: song.bars.map(b => ({ rs: b.rs, re: b.re, ev: b.ev.map(() => ev[i++]) })), missing: ev.filter(e => e.p.length && !e.tab).length };
  }

  // סימני היתק: מצב לכל תיבה. שורת מספרים בלי קווי תיבה ובלי קצב – מסמנים תמיד, כדי שלא יהיה ספק
  function accidentals(ev, f, always) {
    const st = {};
    return ev.map(e => e.sp.map(p => {
      const k = p.l + '/' + p.o, sig = sigAlter(p.l, f), cur = k in st ? st[k] : sig;
      const show = p.a !== cur || (always && p.a !== sig);
      st[k] = p.a;
      return show ? (p.a === 0 ? 'n' : p.a > 0 ? '#' : 'b') : null;
    }));
  }

  // ניקוי תשובת הקריאה
  function clean(sys, n) {
    return (Array.isArray(sys?.bars) ? sys.bars : []).map(b => {
      const evs = Array.isArray(b) ? b : Array.isArray(b?.ev) ? b.ev : [];
      return {
        rs: !!b?.rs, re: !!b?.re,
        ev: evs.map(e => {
          const seen = new Set(), notes = [];
          let bad = false;
          for (const x of Array.isArray(e?.n) ? e.n : []) {
            const s = Number(x?.[0]) - 1, f = Number(x?.[1]);
            if (!Number.isInteger(s) || !Number.isInteger(f) || s < 0 || s >= n || f < 0 || f > MAX_FRET || seen.has(s)) { bad = true; continue; }
            seen.add(s); notes.push([s, f]);
          }
          if (!notes.length && !e?.r && !bad) return null;
          const o = { n: notes.sort((a, b) => a[0] - b[0]), d: dur(e.d) ? String(e.d) : null };
          if (typeof e.c === 'string' && CH.test(e.c.trim()) && e.c.length < 12) o.c = e.c.trim();
          if (e.u || bad) o.flag = { k: 'unsure' };
          return o;
        }).filter(Boolean),
      };
    }).filter(b => b.ev.length);
  }
  const tok = e => e.n.map(x => x.join('.')).join('+') || 'r';
  // השוואת שתי קריאות בלתי תלויות. כל מקום שבו הן חלוקות מסומן לבדיקה
  function merge(A, B) {
    const a = A.flatMap((b, i) => b.ev.map(e => ({ e, i }))), b = B.flatMap(x => x.ev);
    const m = a.length, n = b.length, L = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
    for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
      L[i][j] = tok(a[i].e) === tok(b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = A.map(x => ({ ...x, ev: [] }));
    let i = 0, j = 0, last = 0;
    const put = (k, e) => { out[k].ev.push(e); last = k; };
    while (i < m || j < n) {
      if (i < m && j < n && tok(a[i].e) === tok(b[j])) {
        const e = a[i].e;
        if (e.d !== b[j].d && e.d && b[j].d) { e.flag = { k: 'rhythm', alt: { n: b[j].n, d: b[j].d } }; }
        else if (!e.d && b[j].d) e.d = b[j].d;
        if (!e.c && b[j].c) e.c = b[j].c;
        put(a[i].i, e); i++; j++; continue;
      }
      const ga = [], gb = [];
      while ((i < m || j < n) && !(i < m && j < n && tok(a[i].e) === tok(b[j]))) {
        if (j >= n || (i < m && L[i + 1][j] >= L[i][j + 1])) ga.push(a[i++]); else gb.push(b[j++]);
      }
      for (let k = 0; k < Math.max(ga.length, gb.length); k++) {
        if (ga[k] && gb[k]) put(ga[k].i, { ...ga[k].e, flag: { k: 'differ', alt: { n: gb[k].n, d: gb[k].d } } });
        else if (ga[k]) put(ga[k].i, { ...ga[k].e, flag: { k: 'once' } });
        else if (out.length) put(last, { ...gb[k], flag: { k: 'once' } });
      }
    }
    return out.filter(x => x.ev.length);
  }

  // טאב כטקסט (קווים ומספרים), או שורת מספרים פשוטה
  function parseText(txt) {
    const lines = txt.replace(/\t/g, '    ').split(/\r?\n/);
    const isTab = l => /[-–—_]{2,}/.test(l) && /^[\s\w#♯♭|:\-–—_()/\\~^=.*<>]*$/.test(l);
    const blocks = []; let cur = [];
    for (const l of [...lines, '']) { if (isTab(l)) cur.push(l); else if (cur.length) { blocks.push(cur); cur = []; } }
    const bars = [];
    let n = 0;
    if (blocks.length) {
      n = blocks[0].length;
      blocks.forEach((bl, sys) => {
        if (bl.length !== n) return;
        const cut = bl.map(l => /^\s*([A-Ga-g][#b]?\d?)?\s*[|:]?/.exec(l)[0].length), st = Math.max(...cut);
        const w = Math.max(...bl.map(l => l.length)), at = {}, barAt = new Set();
        bl.forEach((l, s) => {
          for (const m of l.slice(st).matchAll(/\d+/g)) {
            let v = m[0], c = m.index + st;
            const parts = +v <= MAX_FRET ? [v] : v.split('');
            parts.forEach((p, k) => (at[c + k] ??= []).push([s, +p]));
          }
        });
        for (let c = st; c < w; c++) if (bl.every(l => l[c] === '|' || l[c] === undefined)) barAt.add(c);
        let b = { sys, ev: [] }, lastC = -9;
        for (let c = st; c <= w; c++) {
          if (barAt.has(c) || c === w) { if (b.ev.length) bars.push(b); b = { sys, ev: [] }; }
          if (at[c]) {
            const p = b.ev.at(-1);
            // ספרה דו-ספרתית מול חד-ספרתית שהוזזה בתו אחד – אותו אקורד
            if (p && c - lastC === 1 && at[c].every(x => !p.n.some(y => y[0] === x[0]))) p.n.push(...at[c]);
            else { b.ev.push({ n: at[c], d: null }); lastC = c; }
          }
        }
      });
      return { bars, n };
    }
    lines.forEach(l => {
      if (!/\d/.test(l) || !/^[\d\s|,.:/\-–]+$/.test(l)) return;
      l.split('|').forEach(seg => {
        const ev = [...seg.matchAll(/(?:([1-6])\s*[:/]\s*)?(\d{1,2})/g)].filter(m => +m[2] <= MAX_FRET).map(m => ({ n: [[m[1] ? m[1] - 1 : 0, +m[2]]], d: null }));
        if (ev.length) bars.push({ sys: bars.length ? bars.at(-1).sys + 0 : 0, ev });
      });
    });
    return { bars, n: 0 };
  }

  const barTicks = b => (b.ev.length && b.ev.every(e => dur(e.d)) ? b.ev.reduce((a, e) => a + dur(e.d).t, 0) : null);

  const X = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function musicXML(song, v, opt) {
    const TY = { w: 'whole', h: 'half', q: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd' }, dn = (opt.low || 0) / 12, oct = dn ? 0 : opt.oct || 0;
    let x = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1"><work><work-title>${X(song.title)}</work-title></work><part-list><score-part id="P1"><part-name>${X(TUNINGS[song.tun].name)}</part-name></score-part></part-list><part id="P1">\n`;
    v.bars.forEach((b, i) => {
      x += `<measure number="${i + 1}">`;
      if (!i) {
        x += `<attributes><divisions>48</divisions><key><fifths>${v.f}</fifths></key>`;
        x += song.time ? `<time><beats>${song.time[0]}</beats><beat-type>${song.time[1]}</beat-type></time>` : '<time print-object="no"><senza-misura/></time>';
        x += `<clef>${opt.clef === 'bass' ? '<sign>F</sign><line>4</line>' : '<sign>G</sign><line>2</line>'}${oct ? `<clef-octave-change>${-oct}</clef-octave-change>` : ''}</clef></attributes>`;
      }
      if (b.rs) x += '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
      b.ev.forEach((e, ei) => {
        const d = dur(e.src.d) || { b: 'q', t: 48 };
        if (e.c) x += `<direction placement="above"><direction-type><words>${X(e.c)}</words></direction-type></direction>`;
        const tail = `<duration>${d.t}</duration>${e.from ? '<tie type="stop"/>' : ''}${e.to ? '<tie type="start"/>' : ''}<voice>1</voice><type>${TY[d.b]}</type>${d.dot ? '<dot/>' : ''}`;
        const tm = d.tri ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '';
        (e.gr || []).forEach(g => { x += `<note><grace slash="yes"/><pitch><step>${LET[g.sp.l]}</step>${g.sp.a ? `<alter>${g.sp.a}</alter>` : ''}<octave>${g.sp.o + dn}</octave></pitch><voice>1</voice><type>eighth</type></note>`; });
        if (!e.sp.length) x += `<note><rest/>${tail}${tm}</note>`;
        e.sp.forEach((p, k) => {
          x += `<note>${k ? '<chord/>' : ''}<pitch><step>${LET[p.l]}</step>${p.a ? `<alter>${p.a}</alter>` : ''}<octave>${p.o + dn}</octave></pitch>${tail}${tm}${e.src.d ? '' : '<stem>none</stem>'}${e.from || e.to ? `<notations>${e.from ? '<tied type="stop"/>' : ''}${e.to ? '<tied type="start"/>' : ''}</notations>` : ''}</note>`;
        });
      });
      if (b.re) x += '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
      x += '</measure>\n';
    });
    return x + '</part></score-partwise>';
  }

  const api = { HABIT, SCALE, DEF, MAX_FRET, TUNINGS, LET, SOL, MODES, TON, nameHe, tonicHe, fifths, sigAlter, spell, dur, pitches, detectKey, buildView, accidentals, clean, merge, parseText, barTicks, musicXML, moveChord, placeTab, placeNotes, flatPos, remap, press, proof, fuse, framesOf, tipsOf, seen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : this);
