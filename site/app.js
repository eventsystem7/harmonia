{
  const C = window.Core, VF = window.Vex.Flow, $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const use = n => (window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
  const caps = {}; const cap = n => (caps[n] ??= use(n));

  // ---------- מצב ----------
  const Q = (f, d = 'q') => ({ n: [[0, f]], d });
  const L1 = [[Q(4), Q(4), Q(5), Q(7)], [Q(7), Q(5), Q(4), Q(2)], [Q(0), Q(0), Q(2), Q(4)]];
  const demo = () => ({ title: 'אודה לשמחה (דוגמה)', tun: 'cfad', time: [4, 4], auto: true, key: { pc: 2, mode: 'major' },
    bars: JSON.parse(JSON.stringify([...L1, [Q(4, 'q.'), Q(2, '8'), Q(2, 'h')], ...L1, [Q(2, 'q.'), Q(0, '8'), Q(0, 'h')]])).map((ev, i) => ({ sys: i >> 2, ev })) });
  let S = demo(), strips = [], sel = null, view = null, undo = [], redo = [], busy = null, playing = null, learnUp = null, learnOff = null;
  let V = { v2: 1, live: true, to: 7, clef: 'treble', oct: { treble: 0, bass: -1 }, names: true, tab: true, bpm: 90 };
  const state = () => ({ S, V, strips });
  const okImg = u => typeof u === 'string' && (u.startsWith('data:image/jpeg;base64,') || /^\/_blob\/[\w-]+$/.test(u));
  function restore(d) {
    if (!d?.S?.bars?.length || !C.TUNINGS[d.S.tun]) return;
    S = d.S; V = { ...V, ...d.V }; if (S.au && !d.V?.v2) V.to = 'orig'; V.v2 = 1; strips = d.strips || [];
  }
  let saveT, lastSig = null;
  const pure = () => { const { sid, ed, db, ...x } = S; return x; };
  function save() {
    const sg = JSON.stringify([pure(), V]);
    if (lastSig === null) lastSig = sg; else if (sg !== lastSig) { lastSig = sg; S.ed = Date.now(); if (S.sid) later(); }
    status();
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      try { localStorage.setItem('bz1', JSON.stringify(state())); } catch { try { localStorage.setItem('bz1', JSON.stringify({ S, V })); } catch {} }
      try { window.claude?.hot?.snapshot?.(state); } catch {}
    }, 300);
  }
  const ev = p => p && S.bars[p.b]?.ev[p.e];
  const list = () => S.bars.flatMap((b, bi) => b.ev.map((_, e) => ({ b: bi, e })));
  function change(fn) {
    undo.push(JSON.stringify(S)); if (undo.length > 200) undo.shift(); redo = [];
    fn(); S.bars = S.bars.filter(b => b.ev.length);
    if (!S.bars.length) S.bars = [{ sys: 0, ev: [{ n: [[0, 0]], d: null }] }];
    if (sel && !ev(sel)) sel = null;
    update();
  }
  function hop(a, b) { if (!a.length) return; b.push(JSON.stringify(S)); const { sid, ed, db } = S; S = { ...JSON.parse(a.pop()), sid, ed, db }; if (sel && !ev(sel)) sel = null; update(); }

  // ---------- ציור התווים ----------
  const NS = 'http://www.w3.org/2000/svg';
  function put(svg, x, y, t, o = {}) {
    const e = document.createElementNS(NS, 'text');
    const at = { x, y, 'text-anchor': 'middle', 'font-family': 'Heebo, Arial, sans-serif', 'font-size': o.s || 12, 'font-weight': o.w || 400, fill: o.c || '#20150f', stroke: 'none', direction: o.dir || 'ltr' };
    for (const k in at) e.setAttribute(k, at[k]);
    e.textContent = t; svg.append(e); return e;
  }
  function rect(svg, x, y, w, h, fill) { const e = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x, y, width: w, height: h, fill, stroke: 'none' })) e.setAttribute(k, v); svg.append(e); return e; }
  const base = l => (l === 'bass' ? 2 * 7 + 4 : 4 * 7 + 2);
  const KEYS = { 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#', 7: 'C#', '-1': 'F', '-2': 'Bb', '-3': 'Eb', '-4': 'Ab', '-5': 'Db', '-6': 'Gb', '-7': 'Cb' };

  // מצייר את כל הדף ומחזיר את גבולות השורות (לחלוקת עמודים)
  function engrave(host, v, W, o) {
    host.textContent = '';
    const clef = V.clef, oct = V.oct[clef], free = !S.time && v.bars.length === 1;
    const evW = (e, a) => {
      const d = C.dur(e.src.d);
      let w = d ? { w: 58, h: 46, q: 38, 8: 31, 16: 27, 32: 25 }[d.b] + (d.dot ? 6 : 0) : 32;
      if (a.some(Boolean)) w += 9; if (e.gr) w += 15 * e.gr.length + 3;
      if (V.names && e.sp.length) w = Math.max(w, Math.max(...e.sp.map(p => C.nameHe(p).length)) * 7.5 + 7);
      if (e.c) w = Math.max(w, e.c.length * 8 + 6);
      return w;
    };
    const pre = i => 50 + Math.abs(v.f) * 11 + (oct ? 6 : 0) + (i ? 0 : S.time ? 26 : 0);
    const lines = [{ p: [], w: 0 }], FM = formMarks();
    v.bars.forEach((b, bi) => {
      const acc = C.accidentals(b.ev, v.f, free || (b.ev.length > 14 && !b.ev.some(e => e.src.d)));
      const ws = b.ev.map((e, i) => evW(e, acc[i])), tot = ws.reduce((a, x) => a + x, 0) + 18 + (b.rs ? 14 : 0) + (b.re ? 14 : 0);
      const room = () => W - pre(lines.length - 1) - lines.at(-1).w;
      if (tot > room() && lines.at(-1).p.length) lines.push({ p: [], w: 0 });
      let i = 0;
      while (i < ws.length) {
        let w = 18 + (b.rs ? 14 : 0) + (b.re ? 14 : 0), k = i;
        while (k < ws.length && (k === i || w + ws[k] <= room() * (lines.at(-1).p.length ? 1 : 1.28))) w += ws[k++];
        lines.at(-1).p.push({ b, bi, i, k, w, acc, end: k === ws.length, cont: i > 0 }); lines.at(-1).w += w;
        i = k; if (i < ws.length) lines.push({ p: [], w: 0 });
      }
    });
    const TU = C.TUNINGS[S.tun], tabOn = V.tab && !TU.notab, nS = TU.s.length, fgOn = tabOn && V.fing !== false && v.shift === 0 && v.bars.some(b => b.ev.some(e => e.src.fg)), tabH = tabOn ? (nS - 1) * 12 + 34 + (fgOn ? 14 : 0) : 0;
    const LN = p => ((p.o + oct) * 7 + p.l - base(clef)) / 2 + 1;
    let y = o.head || 4; const cuts = [];
    for (const l of lines) {
      const sp = l.p.flatMap(c => c.b.ev.slice(c.i, c.k)), ln = sp.flatMap(e => e.sp.map(LN)), mx = Math.max(5, ...ln), mn = Math.min(1, ...ln);
      const ch = sp.some(e => e.c) || l.p.some(c => !c.cont && FM.has(c.bi)) ? 18 : 0, many = Math.max(1, ...sp.map(e => e.sp.length));
      l.top = y; l.ch = ch; l.y = y - 10 + ch + Math.max(0, mx - 5.5) * 10; // תיבת VexFlow: קו עליון ב-y+40
      l.bot = l.y + 80 + Math.max(24, (1 - mn) * 10 + 12);
      l.ny = l.bot + 12; l.ty = l.bot + (V.names ? many * 14 + 10 : 4) + 8;
      y = l.ty + tabH + (tabOn ? 0 : 6); l.end = y; cuts.push([l.top, l.end]);
    }
    const R = new VF.Renderer(host, VF.Renderer.Backends.SVG); R.resize(W, y + 6);
    const ctx = R.getContext(), svg = host.querySelector('svg');
    ctx.setFillStyle('#20150f'); ctx.setStrokeStyle('#20150f');
    if (o.title) { put(svg, W / 2, 40, S.title, { s: 28, w: 700, dir: 'rtl' }); put(svg, W / 2, 66, o.title, { s: 15, dir: 'rtl' }); }
    let open = null; // קשת שממתינה לתו הבא
    lines.forEach((l, li) => {
      const P = pre(li), k0 = (W - 2 - P) / l.w, k = li === lines.length - 1 && k0 > 1.5 ? 1.35 : k0;
      let x = 0;
      l.p.forEach((c, ci) => {
        const w = c.w * k + (ci ? 0 : P), st = new VF.Stave(x, l.y, w), B = VF.Barline.type;
        st.setBegBarType(c.b.rs && !c.cont ? B.REPEAT_BEGIN : B.NONE);
        st.setEndBarType(!c.end ? B.NONE : c.b.re ? B.REPEAT_END : c.bi === v.bars.length - 1 ? B.END : B.SINGLE);
        if (!ci) {
          st.addClef(clef).addKeySignature(KEYS[v.f]);
          if (!li && S.time) st.addTimeSignature(S.time.join('/'));
        }
        st.setContext(ctx).draw();
        if (!ci && oct && !low()) put(svg, 19, oct > 0 ? l.y + (clef === 'bass' ? 92 : 107) : l.y + (clef === 'bass' ? 37 : 25), '8', { s: 13, w: 700 });
        const es = c.b.ev.slice(c.i, c.k), notes = es.map((e, i) => {
          const d = C.dur(e.src.d);
          if (!e.sp.length) { const n = new VF.StaveNote({ keys: [clef === 'bass' ? 'd/3' : 'b/4'], duration: (d?.b || 'q') + 'r', clef, dots: d?.dot ? 1 : 0 }); if (d?.dot) VF.Dot.buildAndAttach([n], { all: true }); return n; }
          const n = new VF.StaveNote({ keys: e.sp.map(p => `${C.LET[p.l].toLowerCase()}${p.a > 0 ? '#' : p.a < 0 ? 'b' : ''}/${p.o + oct}`), duration: d?.b || 'q', clef, auto_stem: true, dots: d?.dot ? 1 : 0 });
          // סדר ההיתקים לפי סדר הצלילים מהנמוך לגבוה
          c.acc[c.i + i].forEach((a, j) => a && n.addModifier(new VF.Accidental(a), j));
          if (d?.dot) VF.Dot.buildAndAttach([n], { all: true });
          if (e.gr) { // קישוט: תווים קטנים לפני התו
            const gs = e.gr.map(({ sp: p }) => { const z = new VF.GraceNote({ keys: [`${C.LET[p.l].toLowerCase()}${p.a > 0 ? '#' : p.a < 0 ? 'b' : ''}/${p.o + oct}`], duration: '8', clef, slash: e.gr.length === 1 }), k = `${p.l}`, sig = C.sigAlter(p.l, v.f); if (p.a !== sig) z.addModifier(new VF.Accidental(p.a > 0 ? '#' : p.a < 0 ? 'b' : 'n'), 0); return z; });
            const G = new VF.GraceNoteGroup(gs, false); if (gs.length > 1) G.beamNotes(); n.addModifier(G, 0);
          }
          if (!d) n.getStem()?.setVisibility(false);
          return n;
        });
        const tup = [];
        for (let i = 0; i < es.length;) {
          if (C.dur(es[i].src.d)?.tri) { let j = i, t = 0, u = C.dur(es[i].src.d).t; while (j < es.length && C.dur(es[j].src.d)?.tri && t < u * 3 - .01) t += C.dur(es[j++].src.d).t; if (j - i > 1) tup.push(new VF.Tuplet(notes.slice(i, j), { num_notes: 3, notes_occupied: 2 })); i = j; } else i++;
        }
        const vo = new VF.Voice({ num_beats: 4, beat_value: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(notes);
        const F = VF.Fraction, tk = S.time?.join('/');
        const groups = tk === '9/8' ? [2, 2, 2, 3].map(z => new F(z, 8)) : tk === '7/8' ? [3, 2, 2].map(z => new F(z, 8)) : tk === '5/8' ? [3, 2].map(z => new F(z, 8)) : /^(6|12)\/8$/.test(tk) ? [new F(3, 8)] : [new F(1, 4)];
        const beams = VF.Beam.generateBeams(notes, { groups });
        new VF.Formatter().joinVoices([vo]).format([vo], Math.max(10, st.getNoteEndX() - st.getNoteStartX() - 14));
        vo.draw(ctx, st); beams.forEach(b => b.setContext(ctx).draw()); tup.forEach(t => t.setContext(ctx).draw());
        const tie = (a, b, n) => new VF.StaveTie({ first_note: a || undefined, last_note: b || undefined, first_indices: [...Array(n).keys()], last_indices: [...Array(n).keys()] }).setContext(ctx).draw();
        es.forEach((e, i) => {
          if (e.from && open) { if (open.li === li) tie(open.n, notes[i], e.sp.length); else tie(null, notes[i], e.sp.length); }
          open = e.to ? { n: notes[i], li } : null;
          if (open && i === es.length - 1 && ci === l.p.length - 1) tie(notes[i], null, e.sp.length);
        });
        const xs = notes.map((n, i) => (es[i].sp.length ? (n.getNoteHeadBeginX() + n.getNoteHeadEndX()) / 2 : n.getAbsoluteX() + 6));
        if (!c.cont) put(svg, x + (ci ? 7 : 5), l.y + 32, c.bi + 1, { s: 10, c: '#8a6d52' });
        if (!c.cont && FM.has(c.bi)) { const t = FM.get(c.bi), w = t.length * 7 + 14, bx = Math.min(W - w - 4, x + 14); rect(svg, bx, l.top + 1, w, 17, '#7a2e17'); put(svg, bx + w / 2, l.top + 14, t, { s: 12, w: 700, c: '#fbf5e6', dir: 'rtl' }); }
        if (tabOn) {
          for (let s = 0; s < nS; s++) rect(svg, x, l.ty + s * 12, w, .8, '#9c8468');
          if (c.end) rect(svg, x + w - 1.2, l.ty, 1.2, (nS - 1) * 12 + .8, '#20150f');
        }
        es.forEach((e, i) => {
          if (e.c) put(svg, xs[i], l.y + 40 - Math.max(0, Math.max(5, ...e.sp.map(LN)) - 5) * 10 - 18, e.c, { s: 14, w: 700 });
          if (V.names && !e.from) [...e.sp].reverse().forEach((p, j) => put(svg, xs[i], l.ny + j * 14, C.nameHe(p), { s: 13, w: 500, c: '#7a2e17', dir: 'rtl' }));
          if (tabOn && e.sp.length && !e.from) {
            if (!e.tab) put(svg, xs[i], l.ty + 16, '?', { s: 13, w: 700 });
            else e.tab.forEach(([s, f]) => { const bw = f > 9 ? 16 : 10; rect(svg, xs[i] - bw / 2, l.ty + s * 12 - 6, bw, 12, '#fbf5e6'); put(svg, xs[i], l.ty + s * 12 + 4.6, f, { s: 13, w: 700 }); if (e.src.bn && !e.from) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), bx = xs[i] + bw / 2 + 1, by = l.ty + s * 12; p.setAttribute('d', `M${bx} ${by + 3}q5 0 6-9m-2.6 2.6l2.6-3.4 2.4 3.6`); p.setAttribute('fill', 'none'); p.setAttribute('stroke', '#a3401c'); p.setAttribute('stroke-width', '1.4'); svg.append(p); } });
          }
          if (fgOn && e.src.fg && !e.from) put(svg, xs[i], l.ty + (nS - 1) * 12 + 18, e.src.fg, { s: 11, w: 500, c: '#17705f' });
          if (o.live) {
            const a = i ? (xs[i - 1] + xs[i]) / 2 : xs[i] - 16, z = i < es.length - 1 ? (xs[i] + xs[i + 1]) / 2 : xs[i] + 16;
            const h = rect(svg, a, l.top, z - a, l.end - l.top - 4, ''); h.removeAttribute('fill');
            h.setAttribute('class', (o.cls || 'hit') + (e.src.flag ? ' fl' : '')); h.dataset.b = c.bi; h.dataset.e = c.i + i; svg.prepend(h);
          }
        });
        x += w;
      });
    });
    return { cuts, h: y + 6, svg };
  }

  // ---------- צוואר ----------
  const strN = p => C.tonicHe(p % 12, 'major');
  // צוואר הכלי: items = [{s, f, t, fill, ink}]
  function boardSVG(W, max, items, id) {
    const TU = C.TUNINGS[S.tun], T = TU.s, n = T.length, H = 38 + n * 27, x0 = 66, LW = W - x0 - 14, tot = 1 - 2 ** (-max / 12);
    const X = f => x0 + LW * (.5 * f / max + .5 * (1 - 2 ** (-f / 12)) / tot), Y = s => 30 + s * 27;
    let h = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Heebo,Arial" text-anchor="middle"><defs><linearGradient id="${id}w" x2="0" y2="1"><stop stop-color="#4b281a"/><stop offset=".5" stop-color="#351a10"/><stop offset="1" stop-color="#26110a"/></linearGradient><linearGradient id="${id}p" x2="1" y2="1"><stop stop-color="#fdf6ea"/><stop offset=".5" stop-color="#a6ddd0"/><stop offset="1" stop-color="#f3d9e4"/></linearGradient></defs><rect x="${x0}" y="16" width="${LW + 14}" height="${H - 24}" fill="url(#${id}w)"/><rect x="${x0 - 6}" y="16" width="7" height="${H - 24}" fill="#f3e6cb"/>`;
    for (let f = 1; f <= max; f++) h += `<rect x="${X(f) - 1.2}" y="16" width="2.4" height="${H - 24}" fill="#cdb684"/>`;
    for (const f of Neck.DOTS[TU.dots]) { if (f > max) continue; const c = (X(f - 1) + X(f)) / 2, m = 16 + (H - 24) / 2, ys = f % 12 ? [m] : [m - 27 * Math.min(1.5, n / 3), m + 27 * Math.min(1.5, n / 3)]; h += ys.map(y => `<circle cx="${c}" cy="${y}" r="6.5" fill="url(#${id}p)" opacity=".85"/>`).join('') + `<text x="${c}" y="11" font-size="11" fill="#c9b498">${f}</text>`; }
    T.forEach((p, s) => { const o = 1 + s * .28, d = TU.pair ? [-2.2, 2.2] : [0]; h += d.map(q => `<path d="M${x0 - 6} ${Y(s) + q}H${W}" stroke="#eadcc0" stroke-width="${o}"/>`).join('') + `<text x="17" y="${Y(s) + 5}" font-size="14" font-weight="700" fill="#d3ad62">${strN(p)}</text>`; });
    for (const q of items) { const c = q.f ? (X(q.f - 1) + X(q.f)) / 2 : x0 - 19, r = Math.min(12.5, q.f ? (X(q.f) - X(q.f - 1)) / 2 : 12); h += `<g${id === 'nk' ? ` id="d${q.s}_${q.f}" class="dot"` : ''}${q.p ? ` data-p="${q.p}"` : ''}><circle cx="${c}" cy="${Y(q.s)}" r="${r}" fill="${q.dash && q.fill === '#3a2a20' ? 'none' : q.fill}" stroke="${q.dash ? '#ff9d5c' : '#160c08'}" stroke-width="${q.dash ? 2 : 1.5}"${q.dash ? ' stroke-dasharray="4 3"' : ''}/><text x="${c}" y="${Y(q.s) + 4}" font-size="${r < 11 ? 9 : 10.5}" font-weight="700" fill="${q.ink}" direction="rtl">${q.t}</text></g>`; }
    return h + '</svg>';
  }
  function neck() {
    $('neck').hidden = !!C.TUNINGS[S.tun].notab; if ($('neck').hidden) return; const T = C.TUNINGS[S.tun].s, seen = {};
    for (const b of view.bars) for (const e of b.ev) e.tab?.forEach(([s, f]) => { seen[s + '_' + f] = e.sp.find(p => p.midi === T[s] + f); });
    $('neck').innerHTML = boardSVG(Math.max($('neck').clientWidth, 860), 24, Object.keys(seen).filter(k => seen[k]).map(k => { const [s, f] = k.split('_').map(Number); return { s, f, t: C.nameHe(seen[k]), fill: '#d3ad62', ink: '#22130c' }; }), 'nk');
  }
  function glow(p) {
    document.querySelectorAll('.dot circle').forEach(c => c.setAttribute('fill', '#d3ad62'));
    const e = p && view.bars[p.b]?.ev[p.e];
    e?.tab?.forEach(([s, f]) => document.querySelector(`#d${s}_${f} circle`)?.setAttribute('fill', '#a6ddd0'));
  }

  // ---------- רשת הבדיקה ----------
  let sysSig = '';
  const DN = { w: 'שלם', h: '½', q: '¼', 8: '⅛', 16: '1/16', 32: '1/32' };
  function grid() {
    const ids = [...new Set(S.bars.map(b => b.sys))], sig = ids.join() + '|' + strips.length + '|' + (strips[0]?.length || 0), n = C.TUNINGS[S.tun].s.length;
    if (sig !== sysSig) {
      $('grid').innerHTML = ids.map(i => `<div class="sys">${okImg(strips[i]) ? `<img alt="שורה ${+i + 1} בתמונה" src="${strips[i]}">` : ''}<div class="bars" id="g${+i}"></div></div>`).join(''); sysSig = sig;
    }
    const want = S.time && S.time[0] * 192 / S.time[1];
    for (const id of ids) $('g' + id).innerHTML = S.bars.map((b, bi) => {
      if (b.sys !== id) return '';
      const t = C.barTicks(b), off = want && t != null && Math.abs(t - want) > .5 && !(bi === 0 && t < want) && !(bi === S.bars.length - 1 && t < want);
      return `<div class="b${off ? ' off' : ''}"><small>${bi + 1}${off ? ' הקצב לא מסתכם' : ''}</small>` + b.ev.map((e, ei) => `<button class="e${e.flag ? ' fl' : ''}${view.bars[bi]?.ev[ei]?.from ? ' ti' : ''}${sel && sel.b === bi && sel.e === ei ? ' sel' : ''}" data-b="${bi}" data-e="${ei}" aria-label="תיבה ${bi + 1} תו ${ei + 1}">${C.TUNINGS[S.tun].notab ? `<span class="nt"><i>${e.n.length ? C.pitches(e, S.tun).map(m => C.nameHe(C.spell(m, S.key.pc, S.key.mode))).join(' ') : '𝄽'}</i></span>` : Array.from({ length: n }, (_, s) => { const x = e.n.find(y => y[0] === s); return `<span>${x ? `<i>${+x[1]}</i>` : !e.n.length && s === 1 ? '<i>𝄽</i>' : ''}</span>`; }).join('')}<em>${e.d ? DN[C.dur(e.d).b] + (C.dur(e.d).dot ? '.' : '') + (C.dur(e.d).tri ? '³' : '') : ''}</em>${e.pf != null && e.n.length ? `<u class="p${+e.pf}">${e.fg ? +e.fg : ''}</u>` : ''}</button>`).join('') + '</div>';
    }).join('');
  }

  // ---------- עדכון ----------
  let keys = null;
  const orgSp = p => { const m = C.pitches(ev(p), S.tun)[0], a = m == null ? null : C.spell(m, S.key.pc, S.key.mode); return a ? C.nameHe(a) : ''; };
  const flags = () => list().filter(p => ev(p).flag);
  function update() {
    if (S.auto) { const k = (keys = C.detectKey(S.bars, S.tun, S.au))[0]; S.key = { pc: k.pc, mode: k.mode }; }
    view = C.buildView(S, V.to === 'orig' ? 'orig' : +V.to);
    for (const b of document.querySelectorAll('#scale button')) b.setAttribute('aria-pressed', b.dataset.to === String(V.to));
    if (document.activeElement !== $('title')) $('title').value = S.title; numName();
    $('tun').value = numOn() && N.tun ? N.tun : S.tun; $('tun2').value = S.tun; $('key').value = S.auto ? 'auto' : S.key.pc + '_' + S.key.mode;
    $('key').options[0].textContent = 'אוטומטי: ' + (S.auto ? C.tonicHe(S.key.pc, S.key.mode) + ' ' + C.MODES[S.key.mode] : '');
    const tv = S.time ? S.time.join('/') : ''; if (![...$('time').options].some(o => o.value === tv)) $('time').add(new Option(tv, tv)); $('time').value = tv;
    $('play').classList.toggle('main', V.clef === 'treble'); $('play-f').classList.toggle('main', V.clef === 'bass'); $('clef').value = V.clef; $('oct').value = V.oct[V.clef]; $('names').checked = V.names; $('tab').checked = V.tab; $('fing').checked = V.fing !== false;
    if (document.activeElement !== $('bpm')) $('bpm').value = V.bpm;
    const sh = view.shift, from = C.tonicHe(S.key.pc, S.key.mode) + ' ' + C.MODES[S.key.mode], to = C.tonicHe(view.pc, view.mode) + ' ' + C.MODES[view.mode];
    const sg = view.f ? `${Math.abs(view.f)} ${view.f > 0 ? 'דיאזים' : 'במולים'}`.replace(/^1 .*/, view.f > 0 ? 'דיאז אחד' : 'במול אחד') : 'בלי סימנים';
    $('info').innerHTML = `<b>${esc(to)}</b>, ${sg} במפתח. ` + (V.to === 'orig' ? 'הגובה כמו במקור.' : sh ? `הועבר מ${esc(from)}, ${Math.abs(sh) === 1 ? 'חצי טון' : Math.abs(sh) + ' חצאי טון'} ${sh > 0 ? 'למעלה' : 'למטה'}.` : 'זה הסולם המקורי, בלי הזזה.') + (view.missing ? ` ${view.missing} תווים מחוץ לטווח הצוואר ומסומנים בסימן שאלה בטאב.` : '') + (low() ? ' במפתח פה המנגינה כתובה ונשמעת אוקטבה נמוך יותר, והטאב נשאר לכלי שלך.' : '');
    // שיר שנוגן: אומרים בפירוש שהצלילים הוזזו, עם דוגמאות מהשיר עצמו
    const mv = S.au && V.to !== 'orig' && sh; $('moved').hidden = !mv;
    if (mv) { const cnt = {}; list().forEach(p => { const a = ev(p), b = view.bars[p.b].ev[p.e]; if (a.n.length && b.sp.length && orgSp(p)) { const k = orgSp(p) + ' נכתב ' + C.nameHe(b.sp[0]); cnt[k] = (cnt[k] || 0) + 1; } }); $('moved').firstElementChild.textContent = `אלה לא הצלילים שניגנת. הכול הוזז ${sh > 0 ? 'למעלה' : 'למטה'}: ${(k => [...k.slice(0, 3), ...k.slice(3).filter(x => /[♯♭] נ/.test(x)).slice(0, 1)])(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])).join(', ')}.`; }
    { const N = S.au && !(S.au.v >= 3) ? better(S) : null; $('rbar').hidden = !N; if (N) $('rbar').firstElementChild.textContent = Math.abs(N.bpm / S.au.bpm - 1) > .03 ? `הפענוח השתפר. השיר נכתב ב-${Math.round(S.au.bpm)} BPM, ולפי המדידה החדשה הוא ${Math.round(N.bpm)}. בגלל זה חלק מהמשכים נכתבו לא נכון.` : S.au.v === 2 ? 'זיהוי האצבעות השתפר. כתיבה מחדש תדייק את המיקומים לפי הסרטון.' : 'הפענוח השתפר: מיקומי האצבעות והמשכים מדויקים יותר, וקישוטים נכתבים כתווים קטנים.'; }
    const gl = S.au ? cleaned(S.au.raw) : null; $('gld').hidden = !gl?.cut || !$('rbar').hidden; if (gl?.cut) $('gld').firstElementChild.textContent = gl.cut === 1 ? 'צליל מעבר אחד בין תווים נכתב כתו, והוא נשמע כמו זיוף.' : `${gl.cut} צלילי מעבר בין תווים נכתבו כתווים, והם נשמעים כמו זיופים.`;
    $('c-pbox').hidden = !S.au && !strips.length; $('e-num').hidden = !!S.au || !!C.TUNINGS[S.tun].notab; numTun(); $('hlt').checked = V.halt !== false; $('hlt-l').hidden = !list().some(p => ev(p).flag); voice(); $('asp-l').hidden = !S.au; $('asp').checked = V.live !== false;
    const fl = flags(); $('warn').hidden = !fl.length;
    $('warn').firstElementChild.textContent = fl.length === 1 ? 'תו אחד צריך בדיקה מול המקור.' : `${fl.length} תווים צריכים בדיקה מול המקור.`;
    draw(); neck(); grid(); editor(); marks(); audPanel(); card(); studio();
    learnUp?.(); $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; save();
  }
  // בטלפון התווים מעט קטנים יותר, כדי שתיבות שלמות ייכנסו לשורה כמו בדף מודפס
  function draw() {
    const w = Math.max(260, $('sheet').clientWidth - 28); if (!$('sheet').clientWidth) return; const k = w < 520 ? .8 : 1, { svg, h } = engrave($('sheet'), view, Math.round(w / k), { live: true });
    if (k !== 1) { svg.setAttribute('viewBox', `0 0 ${Math.round(w / k)} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h * k); svg.style.width = w + 'px'; svg.style.height = h * k + 'px'; }
  }
  function marks() {
    document.querySelectorAll('.hit').forEach(h => h.classList.toggle('sel', !!sel && +h.dataset.b === sel.b && +h.dataset.e === sel.e));
    document.querySelectorAll('.e').forEach(h => h.classList.toggle('sel', !!sel && +h.dataset.b === sel.b && +h.dataset.e === sel.e));
    if (!playing) glow(sel); if (!orig && sel && S.au && ev(sel)?.t != null) still_(ev(sel).t + S.au.at + .06);
  }

  // ---------- עורך ----------
  function pick(p, show) {
    sel = p && { b: p.b, e: p.e, s: ev(p).n[0]?.[0] ?? 0 }; typed = '';
    if (p && show && tabNow !== 'check') showTab('check');
    editor(); marks();
    if (p && show) document.querySelector(`.e[data-b="${p.b}"][data-e="${p.e}"]`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    if (p) sound(C.pitches(ev(p), S.tun).map(m => m + view.shift));
  }
  const place = n => n.map(([s, f]) => `מיתר ${s + 1} סריג ${f}`).join(' ועוד ') || 'הפסקה';
  function editor() {
    if (held && !(sel && sel.b === held.b && sel.e === held.e)) held = held.keep ? held : null; $('halt').hidden = !held; $('edit').hidden = !sel; document.body.style.paddingBottom = sel ? '260px' : '';
    if (!sel) return;
    const e = ev(sel), T = C.TUNINGS[S.tun].s, d = C.dur(e.d), sp = view.bars[sel.b]?.ev[sel.e]?.sp || [];
    $('ewhat').textContent = `תיבה ${sel.b + 1}, תו ${sel.e + 1}: ${sp.map(C.nameHe).join(' ') || 'הפסקה'}`;
    $('ebend').textContent = e.bn ? `המיתר נמתח כאן, ${e.bn} סנט מעל הסריג${e.bn >= 40 && e.bn <= 62 ? ', בערך רבע טון' : ''}.` : ''; $('eflagrow').hidden = !e.flag; $('eproof').textContent = e.pf == null ? '' : e.pf === 3 ? 'אישרת או תיקנת את התו הזה ידנית.' : e.pf === 2 ? `נראה במצלמה${e.fg ? ': אצבע ' + ['', 'מורה', 'אמה', 'קמיצה', 'זרת'][e.fg] + ' לוחצת כאן' : ''}.` : e.pf === 1 ? (e.n.every(x => !x[1]) ? 'מיתר פתוח, המצלמה לא יכולה לאשר.' : 'היד באזור הזה, אבל האצבע לא נראית בבירור.') : 'המצלמה לא מאשרת את המיקום. הוא נקבע לפי השמע.';
    if (e.flag) {
      $('eflag').textContent = { unsure: 'המספר לא ברור בתמונה.', differ: 'שתי הקריאות לא הסכימו.', once: 'תו שהופיע רק באחת משתי הקריאות. אם הוא לא בתמונה, למחוק.', audio: 'הצליל נשמע חלש או לא ברור בהקלטה.', mid: 'הצליל יושב בין שני תווים, ואי אפשר לקבוע לבד.', near: 'שני צלילים נשמעים כאן כמעט באותה עוצמה.', learn: 'תו קצר וחלש. תווים כאלה מחקת בעבר.', glide: 'נשמע לרגע בדרך בין שני תווים. אולי האצבע רק החליקה.', rhythm: 'שתי הקריאות לא הסכימו על הקצב.' }[e.flag.k] || '';
      $('ealt').hidden = !e.flag.alt;
      if (e.flag.alt) $('ealt').textContent = 'החלפה ל' + (e.flag.k === 'rhythm' ? 'קצב ' + DN[C.dur(e.flag.alt.d)?.b] + (C.dur(e.flag.alt.d)?.dot ? ' מנוקד' : '') : C.pitches({ n: e.flag.alt.n }, S.tun).map(m => C.nameHe(C.spell(m + view.shift, view.pc ?? S.key.pc, S.key.mode))).join(' ') + ', ' + place(e.flag.alt.n));
    }
    heldUI();
    $('est').innerHTML = T.map((p, s) => { const x = e.n.find(y => y[0] === s); return `<button id="st${s}" data-s="${s}" aria-pressed="${s === sel.s}">${strN(p)}${x ? ' ' + +x[1] : ''}</button>`; }).join('');
    const nt = !!C.TUNINGS[S.tun].notab; $('est').hidden = $('fret').hidden = $('eoff').hidden = nt;
    const cur = e.n.find(y => y[0] === sel.s); if (document.activeElement !== $('fret')) $('fret').value = cur ? cur[1] : '';
    $('eoff').disabled = !cur;
    $('edur').value = d ? d.b : ''; $('edot').checked = !!d?.dot; $('etri').checked = !!d?.tri; $('edot').disabled = $('etri').disabled = !d;
    if (document.activeElement !== $('ech')) $('ech').value = e.c || '';
    $('ebar').textContent = sel.e === S.bars[sel.b].ev.length - 1 ? 'חיבור לתיבה הבאה' : 'קו תיבה אחרי';
    $('ebar').disabled = sel.e === S.bars[sel.b].ev.length - 1 && sel.b === S.bars.length - 1;
  }
  // תו שנמשך בקשת הוא תו אחד: תיקון חל על כל החלקים
  function chain(p) {
    const l = list(), at = i => view.bars[l[i].b].ev[l[i].e]; let i = l.findIndex(q => q.b === p.b && q.e === p.e), j = i;
    while (i > 0 && at(i).from) i--; while (j + 1 < l.length && at(j + 1).from) j++;
    return l.slice(i, j + 1).map(ev);
  }
  function setFret(f, s = sel.s) {
    if (f == null || Number.isNaN(f)) return; f = Math.max(0, Math.min(C.MAX_FRET, f));
    change(() => { for (const e of chain(sel)) { e.n = [...e.n.filter(x => x[0] !== s), [s, f]].sort((a, b) => a[0] - b[0]); delete e.flag; delete e.fg; if (e.pf != null) e.pf = 3; } });
    sound(C.pitches(ev(sel), S.tun).map(m => m + view.shift));
  }
  function move(k) { const l = list(), i = l.findIndex(p => p.b === sel?.b && p.e === sel?.e), p = l[i + k]; if (p) pick(p, true); }
  function moveString(k) {
    const e = ev(sel), x = e.n.find(y => y[0] === sel.s), t = sel.s + k, n = C.TUNINGS[S.tun].s.length;
    if (t < 0 || t >= n || (x && e.n.some(y => y[0] === t))) return;
    if (x) change(() => { for (const c of chain(sel)) { c.n.find(y => y[0] === sel.s)[0] = t; c.n.sort((a, b) => a[0] - b[0]); delete c.flag; delete c.fg; if (c.pf != null) c.pf = 3; } });
    sel.s = t; editor(); marks();
  }
  function add() { const e = ev(sel), f = e.n.find(x => x[0] === sel.s)?.[1] ?? 0; change(() => { S.bars[sel.b].ev.splice(sel.e + 1, 0, { n: [[sel.s, f]], d: e.d }); }); const s = sel.s; pick({ b: sel.b, e: sel.e + 1 }); sel.s = s; editor(); }
  function del() {
    const i = list().findIndex(p => p.b === sel.b && p.e === sel.e);
    change(() => S.bars[sel.b].ev.splice(sel.e, 1));
    const l = list(); pick(l[Math.min(i, l.length - 1)]);
  }
  let typed = '', typedT;
  $('est').onclick = e => { const b = e.target.closest('button'); if (b) { sel.s = +b.dataset.s; editor(); } };
  const semi = k => { const m = Math.max(24, Math.min(108, (C.pitches(ev(sel), S.tun)[0] ?? 60) + k)); change(() => { for (const e of chain(sel)) { e.n = [C.flatPos(m, C.TUNINGS[S.tun].s)]; delete e.flag; } }); sel.s = ev(sel).n[0][0]; sound([m + view.shift]); };
  const notab = () => C.TUNINGS[S.tun].notab;
  $('fup').onclick = () => notab() ? semi(1) : setFret((ev(sel).n.find(x => x[0] === sel.s)?.[1] ?? -1) + 1);
  $('fdn').onclick = () => notab() ? semi(-1) : setFret((ev(sel).n.find(x => x[0] === sel.s)?.[1] ?? 1) - 1);
  $('fret').onchange = () => { const v = $('fret').value.trim(); if (/^\d{1,2}$/.test(v)) setFret(+v); $('fret').blur(); editor(); };
  $('eoff').onclick = () => change(() => { const e = ev(sel); e.n = e.n.filter(x => x[0] !== sel.s); delete e.flag; });
  $('erest').onclick = () => change(() => { ev(sel).n = []; delete ev(sel).flag; });
  const setDur = () => { const b = $('edur').value, v = b ? b + ($('edot').checked ? '.' : '') + ($('etri').checked ? 't' : '') : null; change(() => { ev(sel).d = v; }); };
  $('edur').onchange = $('edot').onchange = $('etri').onchange = setDur;
  $('ech').onchange = () => { const v = $('ech').value.trim().slice(0, 11); change(() => { if (v) ev(sel).c = v[0].toUpperCase() + v.slice(1); else delete ev(sel).c; }); };
  $('eadd').onclick = add; $('edel').onclick = () => { const h = held; del(); if (h) resume(); }; $('eclose').onclick = () => { held = null; pick(null); }; $('eprev').onclick = () => move(-1); $('enext').onclick = () => move(1);
  $('ebar').onclick = () => change(() => {
    const b = S.bars[sel.b];
    if (sel.e === b.ev.length - 1) { const n = S.bars[sel.b + 1]; b.ev.push(...n.ev); b.re = n.re; S.bars.splice(sel.b + 1, 1); }
    else S.bars.splice(sel.b, 1, { ...b, re: false, ev: b.ev.slice(0, sel.e + 1) }, { sys: b.sys, re: b.re, ev: b.ev.slice(sel.e + 1) });
  });
  const nextFlag = () => { const f = flags(); if (!f.length) return pick(null); const i = f.findIndex(p => sel && (p.b > sel.b || (p.b === sel.b && p.e > sel.e))); pick(f[Math.max(0, i)], true); };
  $('nextflag').onclick = nextFlag;
  $('eok').onclick = () => { change(() => { delete ev(sel).flag; if (ev(sel).pf != null) ev(sel).pf = 3; }); held ? resume() : nextFlag(); };
  $('ealt').onclick = () => { change(() => { const e = ev(sel), a = e.flag.alt, r = e.flag.k === 'rhythm'; for (const c of r ? [e] : chain(sel)) { if (!r) c.n = JSON.parse(JSON.stringify(a.n)); delete c.fg; if (c.pf != null) c.pf = 3; } if (a.d) e.d = a.d; delete e.flag; }); held ? resume() : nextFlag(); };
  $('undo').onclick = () => hop(undo, redo); $('redo').onclick = () => hop(redo, undo);
  const flip = () => { const n = C.TUNINGS[S.tun].s.length; for (const b of S.bars) for (const e of b.ev) for (const l of [e.n, e.flag?.alt?.n || []]) { l.forEach(x => (x[0] = n - 1 - x[0])); l.sort((a, b) => a[0] - b[0]); } };
  $('flip').onclick = () => change(flip);
  $('sheet').onclick = e => { const h = e.target.closest('.hit'); if (h) pick({ b: +h.dataset.b, e: +h.dataset.e }); };
  $('grid').onclick = e => { const h = e.target.closest('.e'); if (h) pick({ b: +h.dataset.b, e: +h.dataset.e }); };
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); return e.shiftKey ? hop(redo, undo) : hop(undo, redo); }
    if (e.ctrlKey || e.metaKey || e.altKey || !sel) return;
    const k = e.key;
    if (notab() && /^(\d|ArrowUp|ArrowDown)$/.test(k)) { if (k === 'ArrowUp') semi(1); else if (k === 'ArrowDown') semi(-1); else return; }
    else if (/^\d$/.test(k)) { clearTimeout(typedT); const t = typed + k; typed = +t <= C.MAX_FRET ? t : k; const keep = typed; setFret(+typed); typed = keep; typedT = setTimeout(() => (typed = ''), 900); }
    else if (k === 'ArrowLeft') move(-1); else if (k === 'ArrowRight') move(1); else if (k === 'ArrowUp') moveString(-1); else if (k === 'ArrowDown') moveString(1);
    else if (k === 'Delete' || k === 'Backspace') del(); else if (k === 'Enter' && e.target.tagName !== 'BUTTON') add(); else if (k === 'Escape') pick(null); else return;
    e.preventDefault();
  });

  // ---------- צליל: מיתר פרוט, זוג מיתרים בכל קורס ----------
  let AC; const bufs = {};
  // מקור הצליל: קודם ההקלטה של השיר, אחריה הקלטה אחרת של אותו כלי, ואחריה הבוזוקי שנדגם מהסרטונים. בלי אלה, מיתר מחושב
  const tones = new Map(); let toneOf = '', bank = null, bankName = '';
  const tdb = (mode, f) => new Promise(ok => { try { const q = indexedDB.open('bztones', 1); q.onupgradeneeded = () => q.result.createObjectStore('t', { keyPath: 'id' }); q.onerror = q.onblocked = () => ok(null); q.onsuccess = () => { try { const t = q.result.transaction('t', mode), z = f(t.objectStore('t')); t.oncomplete = () => { q.result.close(); ok(z?.result ?? null); }; t.onerror = t.onabort = () => ok(null); } catch { ok(null); } }; } catch { ok(null); } });
  tdb('readonly', o => o.getAll()).then(L => { (L || []).forEach(x => tones.has(x.id) || tones.set(x.id, x)); toneOf = ''; if (view) voice(); });
  function keepTone(id, b) { const x = { id, tun: S.tun, title: S.title, at: Date.now(), b: b.map(z => ({ m: z.m, f: z.f, y: z.y })) }; tones.set(id, x); toneOf = ''; const old = [...tones.values()].sort((p, q) => q.at - p.at).slice(12); tdb('readwrite', o => { o.put(x); old.forEach(z => { tones.delete(z.id); o.delete(z.id); }); }); }
  // V.snd: ריק = הצליל שמתאים לכלי של השיר, 'mine' = דגימות מההקלטה, או מזהה של כלי אולפן
  const mineBank = () => { const own = tones.get(S.sid), same = [...tones.values()].filter(x => x.tun === S.tun).sort((p, q) => q.at - p.at)[0], x = own && own.tun === S.tun ? own : same; return x ? { b: x.b, n: x === own ? 'מההקלטה הזאת' : `מההקלטה "${x.title}"` } : C.TUNINGS[S.tun].g === 'בוזוקי' && window.BOUZOUKI ? { b: (window.BOUZOUKI.b ??= Tone.unpack(window.BOUZOUKI.p)), n: `מההקלטה "${window.BOUZOUKI.title}"` } : null; };
  let stud = null, sndWait = null, sndId = '';
  function voice() {
    const mine = mineBank(), auto = Studio.of(S.tun), want = V.snd === 'mine' ? (mine ? 'mine' : auto) : Studio.info(V.snd) ? V.snd : auto, key = want + '|' + S.tun + '|' + (want === 'mine' ? S.sid + mine.n : ''); if (toneOf === key) return;
    toneOf = key; for (const k in bufs) delete bufs[k]; stud = null; sndId = want; bank = want === 'mine' ? mine.b : null;
    $('snd').innerHTML = `<option value="">${esc(Studio.info(auto).name)}, לפי הכלי</option>` + Studio.LIST.filter(x => x.id !== auto).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('') + (mine ? `<option value="mine">הכלי שלי, ${esc(mine.n)}</option>` : ''); $('snd').value = want === auto ? '' : want;
    const say = t => ($('tone').textContent = t); if (want === 'mine') { sndWait = null; return say(`הצליל בהשמעה: הכלי שלך, ${mine.n}. איכות הצליל היא כמו בסרטון.`); }
    const x = Studio.info(want), done = () => say(`הצליל בהשמעה: ${x.d}.`); if (Studio.get(want)) { stud = Studio.get(want); sndWait = null; return done(); }
    say('טוען את הצליל.'); const w = (sndWait = Studio.load(want).then(L => { if (sndWait === w) { stud = L; sndWait = null; done(); } }, e => { console.error(e); if (sndWait === w) { sndWait = null; toneOf = ''; say('הצליל לא נטען, ובינתיים נשמע מיתר מחושב. לבדוק את החיבור ולנסות שוב.'); } }));
  }
  // הפעלה ראשונה מחכה לצליל, כדי שלא יישמע צליל אחר באמצע
  const sndOk = f => { voice(); if (!sndWait) return true; sndWait.then(f); return false; };
  function pluck(m) {
    const dbl = !!C.TUNINGS[S.tun].pair, key = m + (dbl ? 'd' : ''); if (bufs[key]) return bufs[key];
    if (bank && Tone.covers(bank, m)) { const y = Tone.render(bank, m, AC.sampleRate), b = AC.createBuffer(1, y.length, AC.sampleRate); b.getChannelData(0).set(y); return (bufs[key] = b); }
    const r = AC.sampleRate, n = r * 1.8 | 0, b = AC.createBuffer(1, n, r), o = b.getChannelData(0);
    for (const [f, g] of [[440 * 2 ** ((m - 69) / 12), 1], [440 * 2 ** ((m - 69 + (dbl ? (m < 57 ? 12 : .06) : .02)) / 12), dbl ? .7 : .25]]) {
      const P = r / f - .5, N = Math.floor(P), fr = P - N, d = new Float32Array(N + 2); let lp = 0;
      for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * .62; d[i] = lp; }
      const len = d.length - 1; let i = 0, prev = 0;
      const line = new Float32Array(n);
      for (let t = 0; t < n; t++) { let y; if (t < len) y = d[t]; else { const a = line[t - N], c = line[t - N - 1] || 0, z = a * (1 - fr) + c * fr; y = .996 * (.5 * z + .5 * prev); prev = z; } line[t] = y; o[t] += y * g * .32; i++; }
    }
    for (let t = 0; t < 2000; t++) o[n - 1 - t] *= t / 2000;
    return (bufs[key] = b);
  }
  function hit(m, at, len, out, vol = .8, curve) { voice(); const s = AC.createBufferSource(), g = AC.createGain(); let base = 1, off = 0; if (stud) { const z = Studio.near(stud, m); s.buffer = z.buf; base = 2 ** ((m - z.m) / 12); off = z.off; s.playbackRate.value = base; } else s.buffer = pluck(m); if (curve) { const r = c => base * 2 ** (c / 1200), K = curve.length; s.playbackRate.setValueAtTime(r(curve[0]), at); for (let k = 1; k < K; k++) s.playbackRate.linearRampToValueAtTime(r(curve[k]), at + len * k / (K - 1)); } g.gain.setValueAtTime(vol, at); g.gain.setTargetAtTime(0, at + Math.max(.12, len), .08); s.connect(g).connect(out || bus); s.start(at, off); return s; }
  function audio() { try { AC ??= new (window.AudioContext || window.webkitAudioContext)(); AC.resume?.(); bus ??= room(); return true; } catch { return false; } }
  // יציאה משותפת: מגביל עדין נגד צרימה, ומעט חדר כדי שהכלי לא יישמע יבש
  let bus = null;
  function room() {
    const b = AC.createGain(), lim = AC.createDynamicsCompressor(), wet = AC.createGain(), cv = AC.createConvolver(), r = AC.sampleRate, n = r * .9 | 0, ir = AC.createBuffer(2, n, r);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = r * .011 | 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (.5 - .35 * i / n); d[i] = lp * Math.exp(-i / r * 7.5); } }
    lim.threshold.value = -7; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .002; lim.release.value = .12; wet.gain.value = .16; cv.buffer = ir; b.connect(lim); b.connect(cv).connect(wet).connect(lim); lim.connect(AC.destination); return b;
  }
  function sound(ps) { if (!playing && ps.length && audio() && sndOk(() => sound(ps))) ps.forEach(p => hit(p, AC.currentTime + .01, .7)); }
  function stop() { if (!playing) return; clearInterval(playing.i); playing.n.forEach(s => { try { s.stop(); } catch {} }); playing = null; $('play').textContent = 'נגינה במפתח סול'; $('play-f').textContent = 'נגינה במפתח פה'; $('h-play').textContent = 'נגינה עם הליווי'; document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); glow(sel); }
  // במפתח פה המנגינה באמת יורדת אוקטבה: מה שכתוב הוא מה שנשמע. כלי בס כבר נמוך, ולכן לא זז
  function low() { return V.clef === 'bass' && !C.TUNINGS[S.tun].clef ? 12 * Math.min(0, V.oct.bass) : 0; }
  function listenIn(clef) {
    const same = playing && playing.clef === clef; stop(); if (same) return;
    if (V.clef !== clef) { V.clef = clef; update(); }
    play(null, clef);
  }
  // התזמון שניגנת: ממפים את זמני הרשת לזמני ההקלטה. תו שנוסף ידנית נופל באמצע בין שכניו
  function asPlayed(tl) {
    const end = new Map(S.au.raw.map(x => [x[0], x[1]])), k = Math.round(S.au.bpm) / V.bpm, A = []; let last = -1;
    for (const x of tl) if (!x.soft && x.st != null && x.st > last) { A.push([x.t, x.st * k]); last = x.st; }
    if (A.length < 2) return; const q = (A.at(-1)[1] - A[0][1]) / (A.at(-1)[0] - A[0][0] || 1), z = A[0][1]; let i = 0;
    const map = t => { while (i + 2 < A.length && A[i + 1][0] <= t) i++; while (i && A[i][0] > t) i--; const a = A[i], b = A[i + 1]; return (t < a[0] ? a[1] - (a[0] - t) * q : t > b[0] ? b[1] + (t - b[0]) * q : a[1] + (t - a[0]) * (b[1] - a[1]) / (b[0] - a[0])) - z; };
    for (const x of tl) { const a = map(x.t), e = map(x.t + (x.len || x.d)); if (!x.soft && x.len) { const w = end.get(x.st); x.len = w ? Math.max(.09, (w - x.st) * k) : e - a; } x.t = Math.max(0, a); }
  }
  // ---------- עצירה בתו לא ודאי ----------
  let held = null; const passed = new Set();
  const stopAt = e => V.halt !== false && e?.src?.flag && !e.from;
  function halt(b, e, how) {
    stop(); quiet(); held = { b, e, n: S.bars[b].ev.length, ...how, keep: true }; navigator.vibrate?.(140);
    pick({ b, e }); held.keep = false; heldUI(); $('edit').scrollTop = 0;
    const el = document.querySelector(tabNow === 'check' ? `.e[data-b="${b}"][data-e="${e}"]` : `.hit[data-b="${b}"][data-e="${e}"]`); if (el) scrollTo({ top: scrollY + el.getBoundingClientRect().top - 96, behavior: 'smooth' });
  }
  function heldUI() {
    $('halt').hidden = !held; if (!held || !sel) return; const f = flags(), i = f.findIndex(p => p.b === held.b && p.e === held.e), t = ev(held).t, has = aud && aud.sid === S.sid && t != null;
    $('halt-t').textContent = i < 0 ? 'התו תוקן.' : `עצרתי כאן: ${view.bars[held.b].ev[held.e].sp.map(C.nameHe).join(' ')}. תו לא ודאי, ${i + 1} מתוך ${f.length}.`; $('h-go').textContent = i < 0 ? 'להמשיך לנגן' : 'להמשיך בלי להחליט'; $('h-orig').hidden = !has; $('h-alt').hidden = !ev(held).flag?.alt || ev(held).flag.k === 'rhythm'; $('h-eye').hidden = !(has && S.au?.cam) || tabNow === 'check';
  }
  function resume(skip) {
    const h = held; if (!h) return; held = null; if (skip) passed.add(h.b + '_' + h.e); const e = Math.max(0, h.e + 1 + (S.bars[h.b]?.ev.length ?? h.n) - h.n); pick(null);
    if (h.orig) return playOrig(h.both, list().find(p => (p.b > h.b || (p.b === h.b && p.e >= e)) && ev(p).t != null)); play(h.acc, h.clef, { o: h.o, e });
  }
  $('h-go').onclick = () => resume(true); $('h-now').onclick = () => sound(view.bars[sel.b].ev[sel.e].p); $('h-alt').onclick = () => sound(C.pitches({ n: ev(sel).flag.alt.n }, S.tun).map(m => m + view.shift));
  $('h-eye').onclick = () => { const h = held; held.keep = true; showTab('check'); held = h; held.keep = false; marks(); heldUI(); };
  let snipT; $('h-orig').onclick = async () => { if (!aud || !audio()) return; const a = aud.video ? $('vsrc') : (aud.snip ??= new Audio(aud.url)), t = S.au.at + ev(sel).t; clearTimeout(snipT); if (aud.video && a.src !== aud.url) a.src = aud.url; a.muted = false; a.playbackRate = 1; if (a.__n) { a.__n.disconnect(); a.__n.connect(AC.destination); } a.currentTime = Math.max(0, t - .5); try { await a.play(); snipT = setTimeout(() => { if (!orig) a.pause(); }, 1300); } catch (e) { console.error(e); } };
  $('snd').onchange = () => { stop(); hush(); V.snd = $('snd').value; toneOf = ''; voice(); save(); if (audio()) sound(view.bars.flatMap(b => b.ev).filter(e => e.p.length).slice(0, 1).flatMap(e => e.p)); };
  $('hlt').onchange = () => { V.halt = $('hlt').checked; save(); };
  function play(acc, clef, from) {
    if (!from) passed.clear(); held = null; acc = typeof acc === 'function' ? acc : null; if (playing) return stop(); quiet(); hush(); if (!audio() || !sndOk(() => play(acc, clef, from))) return;
    const order = []; let st = 0;
    view.bars.forEach((b, i) => { if (b.rs) st = i; order.push(i); if (b.re) { for (let k = st; k <= i; k++) order.push(k); st = i + 1; } });
    // כמה חזק נוגן כל תו, יחסית לשאר
    const ma = S.au ? S.au.raw.map(x => x[3]).sort((a, b) => a - b)[S.au.raw.length >> 1] || 1 : 1, loud = new Map(S.au ? S.au.raw.map(x => [x[0], Math.max(.55, Math.min(1.2, .4 + .6 * x[3] / ma))]) : []);
    const curves = new Map(S.au ? S.au.raw.filter(x => x[5]).map(x => [x[0], [x[2], x[5]]]) : []);
    const tl = []; let t = 0; const q = 60 / V.bpm;
    const o0 = from ? from.o : sel ? Math.max(0, order.indexOf(sel.b)) : 0; for (let oi = o0; oi < order.length; oi++) { const bi = order[oi]; view.bars[bi].ev.forEach((e, ei) => { if (from && oi === o0 && ei < from.e) return; if (!ei && acc) { const c = acc(bi); if (c) tl.push({ t, d: 0, b: bi, e: 0, p: c, len: 1.8, soft: 1 }); } const d = (C.dur(e.src.d)?.t ?? 48) / 48 * q; const q0 = tl.findLast(z => !z.soft); if (e.from && q0?.h) { q0.h.len += d; tl.push({ t, d, b: bi, e: ei, p: [], h: q0.h }); } else { (e.gr || []).forEach((g, z, a) => { const q = { t: t - .075 * (a.length - z), d: .07, b: bi, e: ei, p: [g.m], len: .09, st: g.t, vol: .55 }; q.h = q; q.o = oi; tl.push(q); }); const x = { t, d, b: bi, e: ei, p: e.p, len: d, st: e.src.t }; x.h = x; x.o = oi; x.stop = stopAt(e) && !passed.has(bi + '_' + ei); if (S.au && V.live !== false && x.st != null) { const w = loud.get(x.st); if (w) x.vol = .8 * w; const c = curves.get(x.st); if (c && e.p.length === 1 && e.p[0] - view.shift === c[0]) x.cu = c[1]; } tl.push(x); } t += d; }); }
    if (!tl.length) return; const hx = tl.findIndex(x => x.stop); if (hx >= 0) tl.length = hx + 1;
    if (S.au && V.live !== false) { asPlayed(tl); t = Math.max(...tl.map(x => x.t + (x.len || 0))); }
    const t0 = AC.currentTime + .12, dn = low(); let k = 0, c = -1;
    playing = { clef, n: [], i: setInterval(() => {
      const now = AC.currentTime - t0;
      while (k < tl.length && tl[k].t < now + .35) { const x = tl[k++]; x.p.forEach((p, z) => playing.n.push(hit(p + (x.soft ? 0 : dn), t0 + x.t + (x.soft ? z * .03 : 0), x.len, null, x.soft ? .3 : x.vol || .8, x.cu))); }
      let j = c; while (j + 1 < tl.length && tl[j + 1].t <= now) j++;
      if (j !== c) { c = j; document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); document.querySelector(`.hit[data-b="${tl[c].b}"][data-e="${tl[c].e}"]`)?.classList.add('now'); glow(tl[c]); }
      if (hx >= 0) { const x = tl[hx]; if (now >= x.t + Math.min(.45, Math.max(.2, x.len))) halt(x.b, x.e, { acc, clef, o: x.o }); } else if (now > t + .3) stop();
    }, 40) };
    $(acc ? 'h-play' : clef === 'bass' ? 'play-f' : 'play').textContent = 'עצירה';
  }
  $('asp').onchange = () => { stop(); V.live = $('asp').checked; save(); }; $('m-back').onclick = () => { stop(); V.to = 'orig'; update(); };
  $('play').onclick = () => listenIn('treble'); $('play-f').onclick = () => listenIn('bass');

  // ---------- שיר מתנגן ----------
  let aud = null, pickd = null, orig = null, recd = null; // aud: הקובץ של השיר הפתוח; pickd: קובץ שנבחר ועוד לא פוענח
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const secs = v => { const m = /^\s*(?:(\d+):)?(\d+(?:\.\d+)?)\s*$/.exec(v); return m ? (+m[1] || 0) * 60 + +m[2] : null; };
  const script = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => { e.remove(); no({ code: 'engine' }); }; document.head.append(e); });
  const isVid = f => /^video\//.test(f.type) || /\.(mov|mp4|webm|m4v|3gp|mkv|avi)$/i.test(f.name || '');
  async function toBuf(b) {
    try { return await new OfflineAudioContext(1, 1, Hear.SR).decodeAudioData(b.slice(0)); }
    catch { return resample(await new OfflineAudioContext(1, 1, 44100).decodeAudioData(b)); }
  }
  async function resample(u, skip = 0) { const o = new OfflineAudioContext(Math.min(2, u.numberOfChannels), Math.max(1, Math.ceil((u.duration - skip) * Hear.SR)), Hear.SR), n = o.createBufferSource(); n.buffer = u; n.connect(o.destination); n.start(0, skip); return o.startRendering(); }
  // סרטון: קודם שולפים לבד את פס הקול (עובד גם באייפון וגם בקובץ גדול), ואם אין AAC נותנים לדפדפן לנסות
  async function decode(file) {
    if (!file.size) throw { code: 'empty' };
    if (isVid(file) || /mp4|m4a|quicktime/.test(file.type)) { try { const a = await Demux.aac(file); if (a) { const u = await toBuf(a.data); return a.lead > .01 ? await resample(u, a.lead) : u; } } catch (e) { console.warn('demux', e); } }
    if (file.size > 3e8) throw { code: 'big' };
    let b; try { b = await file.arrayBuffer(); } catch { throw { code: 'unread' }; }
    try { return await toBuf(b); } catch { throw { code: isVid(file) ? 'vaudio' : 'audio' }; }
  }
  // גיבוי אחרון: מנגנים את הקובץ ומקליטים את הצליל שלו מתוך הדף
  function listen(url, onT) {
    return new Promise((ok, no) => {
      if (!audio()) return no({ code: 'audio' }); const v = document.createElement('video'); v.playsInline = true; v.src = url; const src = AC.createMediaElementSource(v), sp = AC.createScriptProcessor(4096, 2, 2), L = [], R = [];
      sp.onaudioprocess = e => { if (v.paused) return; L.push(e.inputBuffer.getChannelData(0).slice()); R.push(e.inputBuffer.getChannelData(1).slice()); onT(v.currentTime, v.duration); if (v.currentTime > 300) end(); };
      src.connect(sp); sp.connect(AC.destination); let done = false; const fail = () => { if (!done) { done = true; sp.disconnect(); no({ code: 'vplay' }); } };
      const end = () => { if (done) return; done = true; v.pause(); sp.disconnect(); src.disconnect(); if (!L.length) return no({ code: 'audio' }); const u = AC.createBuffer(2, L.length * 4096, AC.sampleRate); [L, R].forEach((x, c) => x.forEach((b, i) => u.copyToChannel(b, c, i * 4096))); resample(u).then(ok, no); };
      v.onended = end; v.onerror = fail; listen.stop = end; v.play().catch(fail); setTimeout(() => { if (!L.length) fail(); }, 12000);
    });
  }
  async function takeAudio(file, again) {
    if (!file || busy) return; say(''); stop(); quiet();
    if (again) { drop(aud); aud = { file, url: URL.createObjectURL(file), sid: S.sid, video: isVid(file) }; return audPanel(); }
    tabTo('aud'); $('aslow').hidden = true; $('aset').hidden = true; $('aopen').hidden = false; $('aopen').textContent = `פותח את ${isVid(file) ? 'הסרטון' : 'השיר'}, ${file.size > 1e6 ? Math.round(file.size / 1e6) + ' מגה' : 'רגע'}`; $('apick').disabled = true;
    try { ready(file, await decode(file)); }
    catch (e) { say(ERR[e?.code] || ERR.audio); console.error(e); if (['audio', 'vaudio', 'big', 'unread'].includes(e?.code)) { $('aslow').hidden = false; $('aslow').onclick = () => slow(file); } }
    finally { $('aopen').hidden = true; $('apick').disabled = false; $('apick').textContent = pickd ? 'בחירת קובץ אחר' : 'העלאת שיר או סרטון'; }
  }
  function ready(file, buf) {
    if (pickd?.url !== aud?.url) drop(pickd); say(''); $('aslow').hidden = true;
    pickd = { file, buf, url: URL.createObjectURL(file), video: isVid(file) }; const p = $('apre'); p.classList.toggle('snd', !pickd.video); p.src = pickd.url;
    $('visl').hidden = !pickd.video; $('aset').hidden = false; $('aname').textContent = file.name || (pickd.video ? 'סרטון' : 'הקלטה');
    $('afrom').value = '0:00'; $('ato').value = mmss(Math.ceil(Math.min(buf.duration, 300))); $('achl').hidden = buf.numberOfChannels < 2; $('ach').value = 'mix';
    window.Cloud.log('upload', `${file.name || (pickd.video ? 'צילום במצלמה' : 'הקלטה במיקרופון')}, ${mmss(Math.round(buf.duration))}`); $('aset').scrollIntoView({ block: 'nearest' });
  }
  async function slow(file) {
    const url = URL.createObjectURL(file); say(''); $('aslow').textContent = 'סיום'; $('aslow').onclick = () => listen.stop?.(); $('aopen').hidden = false;
    try { ready(file, await listen(url, (t, d) => ($('aopen').textContent = `מקשיב ${mmss(t)}${d < 1e5 ? ' מתוך ' + mmss(d) : ''}`))); } catch (e) { say(ERR[e?.code] || ERR.vplay); console.error(e); }
    finally { URL.revokeObjectURL(url); $('aopen').hidden = true; $('aslow').hidden = true; $('aslow').textContent = 'קריאה תוך כדי נגינה'; }
  }
  const drop = a => { if (a?.url) URL.revokeObjectURL(a.url); };
  const ask = (id, k) => { again = k; $(id).value = ''; $(id).click(); };
  $('apick').onclick = () => ask('afile', false); let again = false;
  // ---------- מצלמה ----------
  // ציור הצוואר ישר ומוגדל. g: גאומטריה, F: מספר הסריג של קו 0, mark: [[מיתר, סריג]]
  function drawNeck(cv, src, sw, s, F, mark, right, tips) {
    const W = Math.max(280, cv.clientWidth), D = Math.min(2, devicePixelRatio || 1), H = Math.round(W * .36); if (cv.width !== Math.round(W * D)) { cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
    const g = cv.getContext('2d'), b = s.b, k1 = sw / s.w, ks = s.k.filter(Number.isFinite).sort((x, y) => x - y), mid = ks[ks.length >> 1] ?? b.from + 6;
    const U = k => { const d = b.d0 / Neck.R12 ** k; return b.xb + d / (1 + (b.p || 0) * d); };
    // החלון: כשבעה סריגים לכל צד של היד
    const f0 = Math.max(b.from - 1, mid - 7), u0 = U(f0), u1 = U(mid + 6), z = W / (u1 - u0), cy = s.W[0], flip = right ? 1 : -1, wid = Math.max(18, 2 * s.W[1]);
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#120805'; g.fillRect(0, 0, W, H); g.save();
    // הצוואר אופקי, הגוף משמאל והראש מימין כשהצוואר פונה ימינה בתמונה; אחרת מסובבים ב-180
    if (flip < 0) { g.translate(W, H); g.rotate(Math.PI); }
    g.translate(0, H / 2); g.scale(z, z); g.translate(-u0, -cy); g.rotate(-b.th); g.translate(-b.ax, -b.ay); g.scale(1 / k1, 1 / k1); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0); g.restore();
    const X = k => { const x = (U(k) - u0) * z; return flip < 0 ? W - x : x; }, half = Math.min(H * .42, wid * z / 2);
    g.font = '700 14px Heebo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    for (let k = Math.ceil(f0); k <= mid + 6; k++) {
      const x = X(k); g.fillStyle = 'rgba(166,221,208,.85)'; g.fillRect(x - .75, H / 2 - half, 1.5, half * 2);
      const f = F == null ? null : F - k; if (f == null || f < 1 || f > 30) continue; const c = (x + X(k + 1)) / 2, dot = Neck.DOTS[C.TUNINGS[S.tun].dots].includes(f);
      g.fillStyle = '#120805cc'; g.fillRect(c - 12, H - 22, 24, 20); g.fillStyle = dot ? '#c9a961' : '#f6ead6'; g.fillText(f, c, H - 11);
    }
    (tips || []).forEach(([k, v], i) => { if (!Number.isFinite(k) || Math.abs(v) > 1.7) return; const x = X(k), y = H / 2 + v * half; if (x < 0 || x > W) return; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = 'rgba(166,221,208,.92)'; g.fill(); g.fillStyle = '#0e2a24'; g.font = '700 12px Heebo, Arial, sans-serif'; g.fillText(i + 1, x, y + 1); }); g.font = '700 14px Heebo, Arial, sans-serif';
    const n = C.TUNINGS[S.tun].s.length;
    for (const [st, f] of mark || []) {
      if (F == null || f < 1) continue; const x = (X(F - f) * .35 + X(F - f + 1) * .65), y = H / 2 + half * .8 * (n > 1 ? 1 - 2 * st / (n - 1) : 0); if (x < -10 || x > W + 10) continue;
      g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = '#c9a961'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#22130c'; g.stroke(); g.fillStyle = '#22130c'; g.fillText(f, x, y + 1);
    }
  }
  // תצוגת הצוואר מתוך הסרטון, ברגע t של הקובץ
  let fcost = 0;
  function focus(t) {
    const c = aud?.sid === S.sid && aud.cam, A = S.au; if (!c || !A?.cam || $('cam').hidden) return; const v = $('vsrc'); if (v.readyState < 2) return;
    let s = null, i = 0; for (let j = 0; j < c.S.length; j++) if (!s || Math.abs(c.S[j].t - t) < Math.abs(s.t - t)) { s = c.S[j]; i = j; }
    if (!s) return; const q = c.S[t > s.t ? i + 1 : i - 1]; let u = s; // מיצוע בין שתי דגימות, כדי שהתמונה לא תקפוץ
    if (q && Math.abs(q.t - s.t) < .8 && q.t !== s.t) { const m = Math.max(0, Math.min(.5, (t - s.t) / (q.t - s.t))), L = (x, y) => x + (y - x) * m; u = { ...s, b: { ...s.b }, k: s.k.map((x, j) => L(x, q.k[j])), W: s.W }; if (Math.abs(q.b.d0 / s.b.d0 - 1) < .1) for (const z of ['ax', 'ay', 'th', 'xb', 'd0', 'p']) u.b[z] = L(s.b[z], q.b[z]); }
    const L = spans(), n = L.filter(p => p.t + A.at <= t + .02 && p.z + A.at > t - .02).at(-1);
    // הסרטון יכול להיות פריים או שניים מהדגימה, אז ננעלים שוב על התמונה שמוצגת
    if (!orig || fcost < 45) { const t0 = performance.now(), f = Eyes.gray(v, v.videoWidth, v.videoHeight, s.w), z = Neck.refine(f.g, f.w, f.h, { ...s.b, half: s.half, len: s.len, pol: s.pol, at: [] }, orig ? [2, .7] : [2.6, 1.2, .5], true, s.f); if (z.s > s.top * .4) { if (A.cam.sure) { const m = Neck.slip(Neck.dots(f.g, f.w, f.h, z, C.TUNINGS[S.tun].dots), A.cam.F); if (m) Neck.shift(z, m); } u = { ...u, b: { ax: z.ax, ay: z.ay, th: z.th, xb: z.xb, d0: z.d0, p: z.p || 0, from: z.from, n: z.n } }; } fcost = fcost * .8 + (performance.now() - t0) * .2; }
    drawNeck($('focus'), v, v.videoWidth, u, A.cam.F, n ? ev(n)?.n : null, c.right, orig && Math.abs(s.t - t) > .12 ? null : Eyes.fingers(s, c.right));
  }
  let sk = 0; function still_(t) { if (!(aud && aud.sid === S.sid && aud.cam)) return; const v = $('vsrc'), my = ++sk; if (v.src !== aud.url) v.src = aud.url; v.onseeked = () => { if (my === sk && !orig) focus(t); }; v.currentTime = t; }
  function camPanel() {
    const A = S.au, on = !!(A?.cam && aud && aud.sid === S.sid && aud.cam); const was = $('cam').hidden; $('cam').hidden = !on; if (!on) return;
    $('camsay').textContent = A.cam.sure ? 'הסריגים זוהו לפי נקודות הסימון על הצוואר.' : 'לא בטוח במספרי הסריגים. להשוות לנקודות על הצוואר ולהזיז אם צריך.';
    if (was && tabNow === 'check') setTimeout(() => still_(A.at + (A.raw[0]?.[0] || 0) + .1));
  }
  const shiftF = d => { re(A => { A.cam = { ...A.cam, F: A.cam.F + d, sure: 1 }; }); focus($('vsrc').currentTime); };
  $('cfd').onclick = () => shiftF(-1); $('cfu').onclick = () => shiftF(1);

  // צילום חי: מתמקד בצוואר, מראה את אזור היד ואת התו שנשמע
  let cam_ = null, facing = 'user';
  // גובה הצליל ברגע זה (NSDF), לתצוגה החיה בלבד
  function pitchNow(x, sr, raw) {
    let e = 0; for (const v of x) e += v * v; if (e / x.length < 2e-5) return null; const n = x.length >> 1, lo = Math.floor(sr / 1500), hi = Math.min(n - 1, Math.floor(sr / 38)), D = new Float32Array(hi + 2);
    for (let l = lo; l <= hi + 1; l++) { let a = 0, m = 0; for (let i = 0; i < n; i += 2) { a += x[i] * x[i + l]; m += x[i] ** 2 + x[i + l] ** 2; } D[l] = m ? 2 * a / m : 0; }
    let mx = 0, l = lo; while (l < hi && D[l] > 0) l++; for (let i = l; i <= hi; i++) if (D[i] > mx) mx = D[i]; if (mx < .82) return null;
    for (let i = l + 1; i < hi; i++) if (D[i] > mx * .9 && D[i] >= D[i - 1] && D[i] >= D[i + 1]) { const p = i + .5 * (D[i - 1] - D[i + 1]) / (D[i - 1] - 2 * D[i] + D[i + 1] || 1); const m = 69 + 12 * Math.log2(sr / p / 440); return raw ? m : Math.round(m); }
    return null;
  }
  function shut() { const c = cam_; cam_ = null; if (!c) return; c.st.getTracks().forEach(t => t.stop()); c.v.srcObject = null; $('live').hidden = $('lbtn').hidden = true; $('copen').hidden = false; }
  async function openCam() {
    if (busy) return; say(''); stop(); quiet(); shut(); $('copen').disabled = true; $('copen').textContent = 'פותח'; let st;
    try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { console.error(e); say(e?.name === 'NotFoundError' ? 'לא נמצאה מצלמה.' : 'המצלמה חסומה. לאשר גישה למצלמה בהגדרות הדפדפן, או לצלם במצלמה הרגילה וללחוץ "העלאת סרטון מהמכשיר". הזיהוי זהה.'); }
    $('copen').disabled = false; $('copen').textContent = 'פתיחת המצלמה'; if (!st) return;
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = st; await v.play().catch(() => {});
    const me = cam_ = { st, v, F: null, rows: [], b: null, hist: [], pv: null, miss: 0 }; $('live').hidden = $('lbtn').hidden = false; $('copen').hidden = true; $('lsay').textContent = 'טוען את זיהוי הידיים';
    if (audio()) { me.an = AC.createAnalyser(); me.an.fftSize = 4096; AC.createMediaStreamSource(st).connect(me.an); me.buf = new Float32Array(4096); }
    try { await Eyes.load(script); } catch { me.blind = true; }
    const full = $('lfull'), fx = full.getContext('2d'); let n = 0;
    while (cam_ === me) {
      await new Promise(r => requestAnimationFrame(r)); if (cam_ !== me) break; const vw = v.videoWidth, vh = v.videoHeight; if (!vw) continue;
      if (full.width !== 320) full.width = 320; const fh = Math.round(320 * vh / vw); if (full.height !== fh) full.height = fh; fx.drawImage(v, 0, 0, 320, fh);
      let m = null; if (me.an) { me.an.getFloatTimeDomainData(me.buf); m = pitchNow(me.buf, AC.sampleRate); if (m != null && (m < Math.min(...C.TUNINGS[S.tun].s) || m > Math.max(...C.TUNINGS[S.tun].s) + 24)) m = null; }
      const nm = m == null ? '' : ' נשמע: ' + C.nameHe(C.spell(m, S.key.pc, S.key.mode)) + '.';
      if (me.blind || notab()) { $('lview').hidden = true; full.style.width = '100%'; $('lsay').textContent = (me.blind ? 'זיהוי הידיים לא נטען, אפשר לצלם ולפענח לפי השמע.' : 'מוכן לצילום.') + nm; continue; }
      // מנתחים ומציירים את אותה תמונה בדיוק
      const sn = me.sn ??= document.createElement('canvas'); if (sn.width !== vw || sn.height !== vh) { sn.width = vw; sn.height = vh; } sn.getContext('2d').drawImage(v, 0, 0);
      let f; try { f = await Eyes.look(sn, vw, vh, me.to); } catch (e) { console.error(e); me.blind = true; continue; } if (cam_ !== me) break; n++;
      if (f.hands.length === 2) { me.hist.push({ hands: f.hands, w: f.w, h: f.h }); if (me.hist.length === 4) { const z = Eyes.fit(me.hist, vw); if (z && Math.abs(z / f.w - 1) > .15) { me.to = z; me.b = null; continue; } } if (me.hist.length > 60) me.hist.shift(); }
      for (const h of f.hands) { fx.fillStyle = '#a6ddd0'; for (const p of h) fx.fillRect(p[0] * 320 - 1.5, p[1] * fh - 1.5, 3, 3); }
      if (!f.hands.length) { $('lsay').textContent = 'לא רואה ידיים. להתרחק מעט או להוסיף אור.' + nm; continue; }
      const ro = Neck.roles(me.hist) || { pickLeft: true }, s = Neck.split(f.hands, ro.pickLeft, me.pv); me.pv = { pick: s.pick || me.pv?.pick, fret: s.fret || me.pv?.fret };
      if (me.b && !(me.b.w === f.w)) me.b = null;
      if (me.b) { const z = Neck.refine(f.g, f.w, f.h, me.b, [1.4, .5], true, s.fret); if (z.s > me.top * .4) { me.b = z; z.w = f.w; me.miss = 0; me.top = Math.max(me.top * .995, z.s); } else if (++me.miss > 12) { me.b = null; me.F = null; me.rows = []; } }
      else if (s.pick && s.fret && me.hist.length > 3 && n % 4 === 0) { const q = Neck.find(f.g, f.w, f.h, s); if (q) { const z = Neck.refine(f.g, f.w, f.h, q); if (z.s > 140 && z.hit >= 9) { me.b = z; z.w = f.w; me.top = z.s; me.miss = 0; } } }
      if (!me.b || !s.fret || me.miss) { if (!me.b) $('lsay').textContent = (f.hands.length < 2 ? 'צריך לראות את שתי הידיים.' : 'מחפש את קווי הסריגים. להחזיק רגע בלי תזוזה.') + nm; continue; }
      const p = Eyes.pack(0, me.b, me.W || [0, me.b.half * 1.6], s.fret, f.w, f.h); if (n % 2 === 0) { const T = Neck.dots(f.g, f.w, f.h, me.b, C.TUNINGS[S.tun].dots); if (me.F != null) {
        const o = Object.keys(T).map(Number).sort((x, y) => T[y] - T[x]), far = o.find(x => x !== o[0]); let q = Neck.slip(T, me.F);
        // הכלי זז מהר והמספור קפץ: שתי תמונות ברורות ברצף מתקנות
        if (!q && o.length && o[0] !== me.F && T[o[0]] > 14 && T[o[0]] - T[far] > 7 && T[o[0]] - (T[me.F] ?? -9) > 9) { if (me.alt === o[0]) { q = me.F - o[0]; me.alt = null; } else me.alt = o[0]; } else me.alt = null;
        if (q) { Neck.shift(me.b, q); continue; } } { const w = Neck.band(f.g, f.w, f.h, me.b, T, me.F ?? Object.keys(T).sort((x, y) => T[y] - T[x])[0], [...p.k].sort((x, y) => x - y)[1]); me.W = me.W ? [w[0], me.W[1] * .85 + w[1] * .15] : w; p.W = me.W; } me.rows.push(T); if (me.rows.length > 4) { const z = Neck.number(me.rows); if (z[0].dot > 9 && z[0].s - z[1].s > (me.F == null ? 4 : 5)) me.F = z[0].F; if (me.rows.length > 40) me.rows.splice(0, 8); } }
      const lo = me.F == null ? null : Math.max(1, Math.round(me.F - Math.max(...p.k) + .3)), hi = me.F == null ? null : Math.round(me.F - Math.min(...p.k) + 1); let mark = null;
      if (m != null && me.F != null) mark = C.TUNINGS[S.tun].s.map((o, i) => [i, m - o]).filter(x => x[1] >= 1 && x[1] <= 24).sort((x, y) => Math.max(0, lo - x[1], x[1] - hi) - Math.max(0, lo - y[1], y[1] - hi)).slice(0, 1);
      if (mark?.[0] && (mark[0][1] < lo - 2 || mark[0][1] > hi + 2)) mark = null;
      const off = hi != null && (hi < 1 || lo > 27); if (off) mark = null;
      if (off) { if (++me.odd > 2) { me.F = null; me.rows = []; me.odd = 0; } } else me.odd = 0;
      drawNeck($('lview'), sn, vw, p, off ? null : me.F, mark, Math.cos(me.b.th) > 0, Eyes.fingers(p, Math.cos(me.b.th) > 0));
      $('lsay').textContent = (me.F == null || off ? 'ננעל על הצוואר, קורא את נקודות הסימון.' : `ננעל על הצוואר. היד בסריגים ${lo} עד ${hi}.`) + nm + (mark?.[0] ? ` מיתר ${strN(C.TUNINGS[S.tun].s[mark[0][0]])}, סריג ${mark[0][1]}.` : '');
    }
  }
  $('copen').onclick = openCam; $('cshut').onclick = () => { if (cam_?.rec) cam_.rec.stop(); else shut(); }; $('cfile').onclick = () => { shut(); ask('vfile', false); };
  $('cflip').onclick = () => { if (cam_?.rec) return; facing = facing === 'user' ? 'environment' : 'user'; openCam(); };
  $('crec').onclick = () => {
    const c = cam_; if (!c) return; if (c.rec) return c.rec.stop();
    const type = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported?.(t)), r = c.rec = new MediaRecorder(c.st, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 6e6 }), ch = [], t0 = Date.now(), iv = setInterval(() => { const s = (Date.now() - t0) / 1000; $('crec').textContent = `סיום צילום ${mmss(s)}`; if (s > 179) r.stop(); }, 250);
    r.ondataavailable = e => ch.push(e.data); r.onstop = () => { clearInterval(iv); $('crec').textContent = 'התחלת צילום'; shut(); takeAudio(new File(ch, '', { type: (r.mimeType || 'video/webm').split(';')[0] })); }; r.start(500);
  };

  // ---------- לשוניות ----------
  let tabNow = 'notes';
  function showTab(k) {
    tabNow = k; for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === k); for (const t of ['notes', 'drill', 'theory', 'form', 'way', 'check']) $('t-' + t).hidden = t !== k; loopOff(); drill.off(); if (k === 'drill') { stop(); hush(); quiet(); drill.load(); $('tabs').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    if (k === 'notes') { draw(); marks(); } if (k === 'theory') studio(); if (k === 'form') formUI(); if (k === 'way') wayUI(); if (k === 'check') { roll(); camPanel(); if (sel) marks(); else if (S.au?.cam) still_(S.au.at + (S.au.raw[0]?.[0] || 0) + .1); }
  }
  // ---------- מבנה וטיפים ----------
  let formK = null, formA = null, loopR = null; const AB = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'], ROLE = ['בית', 'פזמון', 'פתיחה', 'מעבר', 'סולו', 'סיום'], clock = t => { const s = Math.max(0, Math.round((S.au?.at || 0) + t)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function form() {
    if (!S.au) return null; const key = S.sid + '|' + S.au.raw.length + '|' + S.au.bpm + '|' + JSON.stringify(S.form || 0) + '|' + S.bars.length; if (formK === key) return formA; formK = key;
    try { formA = Form.analyse(S); } catch (e) { console.error(e); formA = null; } if (!formA) return null;
    // מה שסומן "לא חזרה" יורד, ומה שאושר נחשב ודאי
    const no = new Set(S.form?.no), ok = new Set(S.form?.ok), at = z => Math.round(formA.q[z.r[0]].t);
    formA.groups.forEach(g => { g.at = g.at.filter(z => z.sure || !no.has(at(z))); g.at.forEach(z => { if (ok.has(at(z))) z.sure = true; }); g.pairs = g.pairs.filter(x => [x.a, x.b].every(r => g.at.some(z => z.r[0] === r[0]))); });
    formA.groups = formA.groups.filter(g => g.at.length > 1 && g.pairs.length); formA.groups.forEach((g, i) => { g.id = at(g.at[0]); g.name = S.form?.n?.[g.id] || 'חלק ' + (AB[i] || i + 1); });
    return formA;
  }
  const barAt = t => { let b = 0; for (let i = 0; i < S.bars.length; i++) for (const e of S.bars[i].ev) if (e.t != null && e.t <= t + .02) b = i; return b; };
  function formMarks() { const m = new Map(), F = form(); F?.groups.forEach(g => g.at.forEach((z, i) => { if (z.sure) m.set(barAt(F.q[z.r[0]].t), g.name + (i ? `, פעם ${i + 1}` : '')); })); return m; }
  const he_ = m => C.nameHe(C.spell(m + view.shift, view.pc ?? S.key.pc, S.key.mode)), names_ = (q, L) => L.slice(0, 7).map(i => he_(q[i].m)).join(' ') + (L.length > 7 ? ' ועוד' : '');
  const ORD = ['הראשונה', 'השנייה', 'השלישית', 'הרביעית', 'החמישית', 'השישית'];
  function endText(F, g, x) {
    const E = x.end; if (!E) return x.b[1] >= F.q.length - 3 ? 'ההקלטה נגמרת כאן, ולכן אי אפשר להשוות את הסיום.' : ''; const w = s => (s.dir > 0 ? 'עולה' : s.dir < 0 ? 'יורדת' : 'נשארת באותו אזור'), ia = ORD[g.at.findIndex(z => z.r[0] === x.a[0])], ib = ORD[g.at.findIndex(z => z.r[0] === x.b[0])];
    return `אחרי הקטע הזה, בפעם ${ia} המנגינה ${w(E.A)} ונגמרת ב${he_(E.A.end)}. בפעם ${ib} היא ${w(E.B)} ונגמרת ב${he_(E.B.end)}.` + (E.cut ? ' ההקלטה נגמרת שם, אז ייתכן שזה לא הסוף.' : '');
  }
  const TIP = {
    tempo: t => [`הפעם השנייה ${t.fast ? 'מהירה' : 'איטית'} יותר`, `אותו קטע נוגן ${t.v}% ${t.fast ? 'מהר' : 'לאט'} יותר כשהוא חזר.`, 'לנגן את שתי הפעמים מול מטרונום באותה מהירות. אם השינוי מכוון, אפשר להתעלם.'],
    even: t => ['רצף מהיר לא אחיד', `ברצף של ${t.n} תווים המרווחים משתנים ב-${t.v}%. ברוב הרצפים שלך השינוי הוא ${t.base}%.`, 'לנגן לאט עם מטרונום, תו לכל פעימה, ולהעלות 5 פעימות בדקה רק אחרי שלוש פעמים נקיות.'],
    trem: t => ['טרמולו לא אחיד', `ב-${t.n} פריטות על ${he_(t.m)} המרווחים משתנים ב-${t.v}%.`, 'להרפות את שורש היד, לפרוט למעלה ולמטה באותו עומק, ולהתחיל מארבע פריטות לפעימה.'],
    finger: t => [`ה${['', 'אצבע המורה', 'אמה', 'קמיצה', 'זרת'][t.f]} נשמעת חלשה יותר`, `${t.n} תווים איתה חלשים ב-${t.v}% משאר האצבעות.`, 'ללחוץ קרוב יותר לפס הסריג, ולתרגל עולה ויורד עם דגש על האצבע הזאת.'],
    jump: t => ['קפיצות יד שמעכבות', `לפני ${t.n} קפיצות יש הפסקה קצרה. הארוכה שבהן: ${t.v} אלפיות השנייה, מסריג ${t.f} לסריג ${t.to}.`, 'להסתכל על סריג היעד לפני שעוזבים את התו, או לחפש את אותו צליל במיתר סמוך.'],
    short: t => ['תווים שנחתכים מוקדם', `${t.n} תווים (${t.v}%) נגמרים הרבה לפני התו הבא.`, 'להשאיר את האצבע לחוצה עד שהתו הבא נשמע. אם הניתוק מכוון, אפשר להתעלם.'],
    tune: t => ['כיוון הכלי', `הכלי מכוון ${t.v} סנט ${t.up ? 'גבוה' : 'נמוך'} מ-440.`, 'לכוון לפני ההקלטה, במיוחד אם מנגנים עם עוד כלים.'],
  };
  function formUI() {
    const F = form(); $('f-none').hidden = !!F; $('f-body').hidden = !F; if (!F) { $('f-none').textContent = S.au ? 'אין כאן מספיק תווים בודדים כדי לזהות מבנה. צריך הקלטה של מנגינה, בלי אקורדים.' : 'המבנה והטיפים נבנים מהקלטה או מסרטון. בשיר שהוקלד או צולם אין נגינה למדוד.'; return; }
    const q = F.q, T0 = q[0].t, T1 = q.at(-1).e, X = t => (t - T0) / (T1 - T0) * 100, col = ['#d3ad62', '#a6ddd0', '#ff9d5c', '#c9a0dc', '#8fb8ff', '#e6e08a'];
    $('f-map').innerHTML = F.groups.flatMap((g, i) => g.at.map((z, k) => `<button data-seg="${q[z.r[0]].a}_${q[z.r[1]].z}" style="left:${X(q[z.r[0]].t)}%;width:${X(q[z.r[1]].e) - X(q[z.r[0]].t)}%;background:${z.sure ? col[i % 6] : 'none'};border-color:${col[i % 6]};color:${z.sure ? '#22130c' : col[i % 6]}">${esc(g.name.replace(/^חלק /, ''))}${z.sure ? '' : '?'}</button>`)).join('') + '<i id="f-now" hidden></i>';
    $('f-sum').textContent = F.groups.length ? `${F.groups.length === 1 ? 'קטע אחד חוזר' : F.groups.length + ' קטעים חוזרים'} בשיר. לחיצה על קטע משמיעה אותו.` : 'לא נמצא קטע ארוך שחוזר בהקלטה הזאת.'; $('f-map').hidden = !F.groups.length;
    $('f-parts').innerHTML = F.groups.map(g => `<article><div class="row" style="align-items:center"><label>שם הקטע<select data-name="${g.id}"><option value="">${/^חלק/.test(g.name) ? esc(g.name) : 'חלק'}</option>${ROLE.map(n => `<option${g.name === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>` +
      g.at.map((z, i) => `<div class="row occ"><b>הפעם ${ORD[i] || i + 1}</b><span class="dim">${clock(q[z.r[0]].t)} עד ${clock(q[z.r[1]].e)}, מתיבה ${barAt(q[z.r[0]].t) + 1}</span><button data-seg="${q[z.r[0]].a}_${q[z.r[1]].z}">השמעה</button>${z.sure ? '' : `<span>אולי חזרה. נכון?</span><button data-ok="${Math.round(q[z.r[0]].t)}">כן</button><button data-no="${Math.round(q[z.r[0]].t)}">לא</button>`}</div>`).join('') +
      g.pairs.map(x => { const E = endText(F, g, x), ch = x.ch.filter(c => c.a.length + c.b.length > 1 || (c.a.length ? q[c.a[0]].d : q[c.b[0]].d) > .2).slice(0, 4); return `<p><b>${Math.round(x.same * 100)}% מהתווים זהים.</b> ${esc(E)}</p>` + (ch.length ? `<p class="dim">מה השתנה, מהפעם הקודמת לחוזרת:</p><ul>${ch.map(c => `<li>תיבה ${barAt(q[(c.b[0] ?? x.b[0])].t) + 1}: ${c.a.length ? esc(names_(q, c.a)) : 'בלי תוספת'} ← ${c.b.length ? esc(names_(q, c.b)) : 'הושמט'}</li>`).join('')}</ul>` : '') + (x.end ? `<div class="row"><button data-seg="${q[x.end.a[0]].a}_${q[x.end.a[1]].z}">הסיום הראשון</button><button data-seg="${q[x.end.b[0]].a}_${q[x.end.b[1]].z}">הסיום השני</button></div>` : ''); }).join('') + '</article>').join('');
    const has = aud && aud.sid === S.sid;
    $('f-tips').innerHTML = F.tips.map((t, i) => { const [h, m, d] = TIP[t.k](t); return `<article><h4>${esc(h)}</h4><p>${esc(m)}</p><p><b>מה לעשות:</b> ${esc(d)}</p>${t.at ? `<div class="row"><span class="dim">תיבה ${barAt(S.au.raw[t.at[0]][0]) + 1}, ${clock(S.au.raw[t.at[0]][0])}</span>${has ? `<button data-rec="${t.at.join('_')}">בהקלטה</button>` : ''}<button data-seg="${t.at.join('_')}">כמו שניגנת</button><button data-loop="${t.at.join('_')}">תרגול איטי בלופ</button></div>` : ''}</article>`; }).join('') || '<p>לא נמצאה בעיה שעוברת את רעש המדידה.</p>';
    $('f-good').textContent = F.good.sort((a, b) => b.v - a.v).filter((g, i, a) => a.findIndex(x => x.k === g.k) === i).map(g => (g.k === 'same' ? `חזרת על קטע ארוך עם ${g.v}% תווים זהים. זו שליטה טובה במנגינה.` : `${g.n} רצפים מהירים אחידים, עם שינוי של ${g.v}% בלבד.`)).filter((x, i, a) => a.indexOf(x) === i).join(' ');
  }
  function loopOff() { if (!loopR) return; clearInterval(loopR.i); loopR.off?.(); loopR.n.forEach(s => { try { s.stop(); } catch {} }); loopR.b.textContent = loopR.t; loopR = null; const w = $('f-now'); if (w) w.hidden = true; }
  // מנגן קטע לפי זמני ההקלטה. slow: לאט, עם חזרה עד שעוצרים
  // שיר שנכתב ולא נוגן: הזמנים מחושבים מהתווים ומהמהירות
  let typK = '', typA = null;
  function wroteRaw(song) {
    const k = JSON.stringify([song.bars, song.tun, V.bpm]); if (k === typK) return typA; typK = k; const R = []; let t = 0, open = null;
    for (const e of song.bars.flatMap(b => b.ev)) { const d = (C.dur(e.d)?.t ?? 48) / 48 * 60 / V.bpm, p = C.pitches(e, song.tun); if (p.length) { const m = Math.max(...p); if (open && open[2] === m) open[1] = t + d; else R.push(open = [t, t + d, m, .6]); if (!e.tie) open = null; } else open = null; t += d; }
    return (typA = R);
  }
  const rawOf = song => (song.au ? song.au.raw : wroteRaw(song));
  const segment = (b, i, j, slow) => playList(b, rawOf(S).slice(i, j + 1), slow);
  function playList(b, R, slow) {
    const same = loopR?.b === b; loopOff(); if (same) return; stop(); quiet(); hush(); if (!audio() || !sndOk(() => playList(b, R, slow))) return;
    const k = slow ? 1 / .6 : 1, z = R[0][0], len = (R.at(-1)[1] - z) * k + (slow ? .9 : .3), F = form(); let t0 = AC.currentTime + .1; const me = (loopR = { b, t: b.textContent, n: [], i: 0 });
    const lay = at => R.forEach(x => me.n.push(hit(x[2] + view.shift, at + (x[0] - z) * k, Math.max(.09, (x[1] - x[0]) * k), null, .8, x[5] || undefined))); lay(t0); b.textContent = 'עצירה';
    me.i = setInterval(() => { const p = AC.currentTime - t0, w = $('f-now'); if (w && F) { const q = F.q; w.hidden = p < 0; w.style.left = Math.max(0, Math.min(100, (z + p / k - q[0].t) / (q.at(-1).e - q[0].t) * 100)) + '%'; } if (p > len) { if (!slow) return loopOff(); me.n = []; t0 = AC.currentTime + .05; lay(t0); } }, 40);
  }
  async function clip(t, dur) { if (!aud || !audio()) return; const a = aud.video ? $('vsrc') : (aud.snip ??= new Audio(aud.url)); clearTimeout(snipT); if (aud.video && a.src !== aud.url) a.src = aud.url; a.muted = false; a.playbackRate = 1; if (a.__n) { a.__n.disconnect(); a.__n.connect(AC.destination); } a.currentTime = Math.max(0, S.au.at + t); try { await a.play(); snipT = setTimeout(() => { if (!orig) a.pause(); }, dur * 1000); } catch (e) { console.error(e); } }
  $('t-form').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset, two = s => s.split('_').map(Number); if (D.seg) return segment(b, ...two(D.seg)); if (D.loop) return segment(b, ...two(D.loop), true); if (D.rec) { loopOff(); stop(); quiet(); const [i, j] = two(D.rec); return clip(S.au.raw[i][0] - .15, S.au.raw[j][1] - S.au.raw[i][0] + .5); }
    for (const k of ['ok', 'no']) if (D[k]) { loopOff(); change(() => { const f = (S.form = { ...S.form }); f[k] = [...(f[k] || []), +D[k]]; }); return formUI(); }
  };
  $('t-form').onchange = e => { const k = e.target.dataset.name; if (k == null) return; loopOff(); change(() => { S.form = { ...S.form, n: { ...S.form?.n, [k]: e.target.value } }; }); formUI(); };
  // ---------- מסע השיר ----------
  let wayNow = null; const times = (n, f) => (n === 1 ? 'פעם אחת ' + f[0] : `${n} פעמים ${f[1]}`);
  const wayOf = song => { const q = Form.melody(rawOf(song)), J = q.length < 12 ? null : Journey.analyse(q, song.key, C.SCALE[song.key.mode]); return J && { q, J }; };
  const cutRec = song => !!song.au && [90, 300].some(z => Math.abs(song.au.raw.at(-1)[1] - z) < .4);
  function wayUI() {
    const F = form() || { groups: [], q: [] }, w = !S.au || F.q.length ? wayOf(S) : null; wayNow = w; $('w-none').hidden = !!w; $('w-body').hidden = !w; if (!w) { $('w-none').textContent = S.au ? 'כדי לראות את מסע השיר צריך הקלטה של מנגינה, בלי אקורדים.' : 'המנגינה קצרה מדי. צריך לפחות 12 תווים שונים ברצף.'; return; }
    const { q, J } = w, nm = L => L.map(x => he_(x.m ?? x)).join(' '), K = S.key, home = he_(K.pc + 60), raw = (a, b) => `${q[a].a}_${q[b].z}`, T0 = q[0].t, T1 = q.at(-1).e, W = 1000, H = 190, X = t => (t - T0) / (T1 - T0) * W, vs = J.curve.map(c => c.v), v0 = Math.min(...vs), v1 = Math.max(...vs), Y = v => 160 - (v - v0) / (v1 - v0 || 1) * 125, pk = q[J.peak.i], cut = cutRec(S);
    const d = Journey.doubt(J, K, C.detectKey(S.bars, S.tun, S.au).slice(0, 6)); $('w-doubt').hidden = !d; if (d) { $('w-doubt').firstElementChild.textContent = `צליל הבית לא ודאי. הסולם הוא ${C.tonicHe(K.pc, K.mode)} ${C.MODES[K.mode]}, אבל רק ${d.mine} מתוך ${d.total} משפטים נחים על ${C.tonicHe(K.pc, K.mode)}. על ${C.tonicHe(d.pc, d.mode)} נחים ${d.n}, ועל הקווינטה שלו ${d.fifth}. לשמוע את השיר ולהחליט איפה הוא מרגיש גמור.`; const b = $('w-key'); b.dataset.pc = d.pc; b.dataset.mode = d.mode; b.textContent = `לעבור ל${C.tonicHe(d.pc, d.mode)} ${C.MODES[d.mode]}`; }
    const segs = F.groups.flatMap((g, i) => g.at.filter(z => z.sure).map(z => `<rect x="${X(q[z.r[0]].t)}" y="0" width="${X(q[z.r[1]].e) - X(q[z.r[0]].t)}" height="${H}" fill="${['#d3ad62', '#a6ddd0', '#ff9d5c', '#c9a0dc'][i % 4]}" opacity=".13"/>`)).join('');
    $('w-curve').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="קו המתח לאורך השיר">${segs}<path d="M${J.curve.map(c => X(c.t).toFixed(1) + ' ' + Y(c.v).toFixed(1)).join('L')}" fill="none" stroke="#ffe2a0" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><i style="left:${X(pk.t) / 10}%">שיא</i>`;
    const M = J.motif, card = (n, h, body) => `<article><h4><span>${n}</span>${h}</h4>${body}</article>`, play = (a, b, t) => `<button data-seg="${raw(a, b)}">${t}</button>`, out = [];
    out.push(card(1, 'הגרעין', M ? `<p>רעיון קטן אחד, <b>${esc(nm(q.slice(M.at[0], M.at[0] + M.n)))}</b>, מופיע ${M.at.length} פעמים. ממנו השיר נבנה.</p><div class="row">${play(M.at[0], M.at[0] + M.n - 1, 'השמעת הגרעין')}</div>` : '<p>לא נמצא רעיון קצר שחוזר מספיק פעמים.</p>'));
    if (M) out.push(card(2, 'ההתפתחות', (M.moved.length ? `<p>${times(M.same, ['הוא מופיע', 'הוא מופיע'])} באותו מקום, כדי שהאוזן תזכור אותו. ${times(M.moved.length, ['אותה', 'אותה'])} צורה מתחילה מצליל אחר, למשל <b>${esc(nm(q.slice(M.moved[0], M.moved[0] + M.n)))}</b>. כך רעיון אחד הופך למנגינה.</p><div class="row">${play(M.moved[0], M.moved[0] + M.n - 1, 'הגרעין במקום אחר')}</div>` : '<p>הוא חוזר תמיד באותו מקום. אפשר לפתח את השיר אם מתחילים את אותה צורה מצליל אחר.</p>') + (F.groups.length ? '<p class="dim">גם קטעים שלמים חוזרים כאן. הם בלשונית "מבנה וטיפים".</p>' : '')));
    const pr = J.pairs[0]; out.push(card(3, 'שאלה ותשובה', `<p>יש כאן ${J.P.length} משפטים. נשארים פתוחים: ${J.ends[0]}. נחים באמצע הדרך: ${J.ends[1]}. מגיעים הביתה, ל${home}: ${J.ends[2]}. משפט פתוח הוא שאלה, ומשפט שמגיע הביתה הוא תשובה.</p><div class="w-ph">${J.P.map((p, i) => `<button data-seg="${raw(p.r[0], p.r[1])}" class="e${p.rest}" title="${['פתוח', 'נח באמצע', 'בבית'][p.rest]}">${esc(he_(p.end))}</button>`).join('')}</div>${pr ? `<div class="row">${play(J.P[pr[0]].r[0], J.P[pr[1]].r[1], 'שאלה ותשובה מהשיר')}</div>` : ''}`));
    const pa = Math.max(0, J.peak.i - 6), pz = Math.min(q.length - 1, J.peak.i + 4); out.push(card(4, 'השיא', `<p>הצליל הגבוה ביותר שהמנגינה נשארת עליו הוא <b>${esc(he_(J.peak.m))}</b>, ב-${clock(pk.t)}, אחרי ${Math.round(J.peak.at * 100)}% ${S.au ? 'מההקלטה' : 'מהשיר'}. ${J.peak.at > .55 ? 'השיר שומר אותו לחלק המאוחר, והדרך אליו היא הטיפוס.' : 'הוא מגיע מוקדם, ואחריו השיר נרגע או בונה מחדש.'}</p><div class="row">${play(pa, pz, 'הדרך לשיא')}</div>`));
    const fl = [...J.flow].filter(f => f.a !== 0).sort((a, b) => b.p - a.p)[0], lp = J.P.at(-1), at = he_(lp.end); out.push(card(5, 'לאן הוא שואף', `<p>הבית של השיר הוא <b>${home}</b>. ${fl && fl.p >= .45 ? `אחרי ${he_(fl.a + K.pc + 60)} המנגינה הולכת ל${he_(fl.b + K.pc + 60)} ב-${Math.round(fl.p * 100)}% מהפעמים. זו המשיכה החזקה ביותר כאן.` : ''}</p><p>המשפט האחרון נגמר ב${at}. ${lp.rest === 2 ? 'זה הבית, ולכן הוא נשמע גמור.' : 'זה לא הבית, ולכן האוזן מחכה להמשך.'}${cut ? ' ההקלטה נחתכה באמצע, אז זה לא בהכרח הסוף של השיר.' : ''}</p>`));
    $('w-steps').innerHTML = out.join(''); const G = { home: ['חוזר הביתה', 'סוגר את השיר.'], open: ['נשאר פתוח', 'מזמין עוד משפט.'], rise: ['מטפס למעלה', 'מכין פזמון או שיא.'] };
    $('w-next').innerHTML = Object.entries(J.cont.m).map(([g, L]) => `<article><h4>${G[g][0]}</h4><p>${G[g][1]}</p><p><b>${esc(nm(L))}</b></p><div class="row"><button data-next="${g}">השמעה, עם סוף המשפט</button></div></article>`).join('');
  }
  $('t-way').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.seg) return segment(b, ...b.dataset.seg.split('_').map(Number));
    if (b.id === 'w-key') { loopOff(); change(() => { S.key = { pc: +b.dataset.pc, mode: b.dataset.mode }; S.auto = false; }); return wayUI(); }
    if (b.dataset.next && wayNow) { const { q, J } = wayNow, R = q.slice(-6).map(x => [x.t, Math.min(x.e, x.t + x.d), x.m]); let t = q.at(-1).t + Math.min(.6, q.at(-1).d + .05); J.cont.m[b.dataset.next].forEach((m, i) => { const d = J.cont.d[i]; R.push([t, t + d * .96, m]); t += d; }); playList(b, R); }
  };
  $('tabs').onclick = e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };
  $('tabs').onkeydown = e => { const o = ['notes', 'drill', 'theory', 'form', 'way', 'check'], i = o.indexOf(tabNow), d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (d) { e.stopPropagation(); const k = o[(i + d + 6) % 6]; showTab(k); $('tb-' + k).focus(); } };

  // ---------- סולם ואקורדים ----------
  // look: הסולם שמוצג (null = סולם השיר בתצוגה הנוכחית). הכול בגובה של התצוגה: סול, פה או מקורי
  let look = null, chSel = null, seqT = [];
  const keyNow = () => ({ pc: view.pc, mode: view.mode });
  const heard = () => { const w = Array(12).fill(0); view.bars.forEach(b => b.ev.forEach(e => e.p.forEach(m => (w[m % 12] += Math.min(96, C.dur(e.src.d)?.t || 36))))); return w; };
  // מנגן רצף: כל איבר הוא רשימת צלילים, פרוטה או כאקורד
  function seq(list, gap, strum) { hush(); stop(); quiet(); if (!audio()) return; const t0 = AC.currentTime + .05; list.forEach((ps, i) => ps.forEach((p, j) => seqT.push(hit(p, t0 + i * gap + j * (strum || 0), gap * 1.3)))); }
  function hush() { seqT.forEach(s => { try { s.stop(); } catch {} }); seqT = []; }
  const lowRoot = pc => { const O = C.TUNINGS[S.tun].s, lo = Math.min(...O); let m = 48 + pc; while (m - 12 >= Math.max(lo, 40)) m -= 12; while (m < lo) m += 12; return m; };
  const chordPs = c => { const sh = Theory.shapes(c, S.tun, 1)[0], O = C.TUNINGS[S.tun].s; return sh ? sh.f.map((f, i) => (f == null ? null : O[i] + f)).filter(x => x != null).reverse() : [0, ...c.iv.slice(1)].map(i => lowRoot(c.root) + i); };
  function diagram(f, o = {}) {
    const n = f.length, fr = f.filter(x => x > 0), lo = fr.length ? Math.min(...fr) : 1, hi = fr.length ? Math.max(...fr) : 1, st = hi <= 4 ? 1 : lo, rows = 4, g = 15, W = (n - 1) * g + 40, X = i => 24 + (n - 1 - i) * g, Y = r => 20 + r * 17;
    let h = `<svg viewBox="0 0 ${W} ${Y(rows) + 8}" width="${W * (o.k || 1)}" height="${(Y(rows) + 8) * (o.k || 1)}" role="img" aria-label="אחיזה: ${[...f].reverse().map(x => x ?? 'לא לנגן').join(', ')}" font-family="Heebo,Arial" font-size="11" text-anchor="middle" fill="currentColor">`;
    for (let r = 0; r <= rows; r++) h += `<path d="M24 ${Y(r)}H${24 + (n - 1) * g}" stroke="#a88c62" stroke-width="${!r && st === 1 ? 4 : 1}"/>`; for (let i = 0; i < n; i++) h += `<path d="M${X(i)} ${Y(0)}V${Y(rows)}" stroke="#a88c62"/>`;
    if (st > 1) h += `<text x="10" y="${Y(0) + 13}">${st}</text>`; if (o.bar) h += `<rect x="${24 - 5}" y="${Y(o.bar - st) + 3.5}" width="${(n - 1) * g + 10}" height="10" rx="5" fill="#d3ad62"/>`;
    f.forEach((x, i) => { if (x == null) h += `<text x="${X(i)}" y="14">×</text>`; else if (!x) h += `<circle cx="${X(i)}" cy="10" r="3.6" fill="none" stroke="currentColor" stroke-width="1.4"/>`; else h += `<circle cx="${X(i)}" cy="${Y(x - st) + 8.5}" r="5.6" fill="#d3ad62"/>`; }); return h + '</svg>';
  }
  function keyboard(on, home) {
    const white = [0, 2, 4, 5, 7, 9, 11], w = 34; let a = '', b = '';
    for (let o = 0; o < 2; o++) { white.forEach((p, i) => { const x = (o * 7 + i) * w; a += `<rect x="${x + 1}" y="1" width="${w - 2}" height="118" rx="3" fill="${p === home ? '#d3ad62' : on.has(p) ? '#a6ddd0' : '#f7ecd9'}"/>`; }); [1, 3, 6, 8, 10].forEach((p, i) => { const x = (o * 7 + [1, 2, 4, 5, 6][i]) * w - 10; b += `<rect x="${x}" y="1" width="20" height="74" rx="3" fill="${p === home ? '#d3ad62' : on.has(p) ? '#5fae9d' : '#160c08'}" stroke="#160c08"/>`; }); }
    return `<svg viewBox="0 0 ${14 * w} 120" width="${14 * w}" height="120" role="img" aria-label="הצלילים על המקלדת">${a}${b}</svg>`;
  }
  function studio() {
    if ($('t-theory').hidden) return; const song = keyNow(), L = look || { pc: song.pc, iv: C.SCALE[song.mode], mode: song.mode, name: C.tonicHe(song.pc, song.mode) + ' ' + C.MODES[song.mode] }, key = { pc: L.pc, mode: L.mode || (L.iv.includes(4) ? 'major' : 'minor') };
    const on = Theory.set(L.pc, L.iv), w = heard(), cov = Theory.cover(on, w), T = C.TUNINGS[S.tun], nmOf = pc => Theory.nm(pc, key).he;
    $('th-name').textContent = L.name; $('th-back').hidden = !look;
    $('th-sub').textContent = (look ? `זה לא סולם השיר, רק תצוגה. ` : V.to === 'orig' ? 'הסולם של השיר, בגובה המקורי. ' : 'הסולם של השיר, בתצוגה שבחרת למעלה. ') + (cov == null ? '' : `${Math.round(cov * 100)}% מזמן הנגינה יושב על הצלילים האלה.`);
    $('tones').innerHTML = L.iv.map((i, k) => `<span class="${k ? '' : 'home'}">${nmOf(L.pc + i)}<small>${k ? ['', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'][i] : 'בית'}</small></span>`).join('');
    const cs = chSel && Theory.set(chSel.root, chSel.iv);
    if (T.notab) $('sboard').innerHTML = `<div style="padding:16px">${keyboard(cs || on, cs ? chSel.root : L.pc)}</div>`;
    else { const it = []; T.s.forEach((o, s) => { for (let f = 0; f <= 17; f++) { const p = (o + f) % 12; if (!on.has(p) && !cs?.has(p)) continue; const inC = !cs || cs.has(p), home = p === (cs ? chSel.root : L.pc); it.push({ s, f, t: nmOf(p), fill: home ? '#d3ad62' : inC ? '#a6ddd0' : '#3a2a20', ink: home || inC ? '#1b100a' : '#b9a386' }); } }); $('sboard').innerHTML = boardSVG(Math.max($('sboard').clientWidth, 820), 17, it, 'sb'); }
    const ch = Theory.chords(key); studio.ch = ch; const full = !!L.mode; $('chords').innerHTML = (full ? ch : ch.filter(c => c.iv.every(i => on.has((c.root + i) % 12)))).map(c => { const sh = Theory.shapes(c, S.tun, 1)[0]; return `<button class="ch" data-c="${ch.indexOf(c)}" aria-pressed="${chSel?.name === c.name}"><span class="r">${c.rom}</span><b>${esc(c.name)}</b><small>${esc(c.he)}</small>${c.fn ? `<small>${c.fn}</small>` : ''}${sh ? diagram(sh.f, { bar: sh.bar }) : ''}</button>`; }).join('');
    $('cdet').hidden = !chSel; if (chSel) { const b = ch.find(c => c.root === chSel.root && c.name === chSel.base) || ch.find(c => c.root === chSel.root); $('cdet').innerHTML = `<h3><span dir="ltr">${esc(chSel.name)}</span></h3><p class="dim">הצלילים: ${chSel.iv.map(i => nmOf(chSel.root + i)).join(', ')}</p>${b?.more.length ? `<div class="chips"><span class="dim" style="align-self:center">גם אלה בסולם:</span>${[b, ...b.more].map(m => `<button dir="ltr" data-m="${esc(m.name)}">${esc(m.name)}</button>`).join('')}</div>` : ''}<div class="shapes">${Theory.shapes(chSel, S.tun, 4).map(x => diagram(x.f, { bar: x.bar, k: 1.35 })).join('') || ''}</div>`; studio.more = b ? [b, ...b.more] : []; }
    const pg = Theory.progressions(key); studio.pg = pg; $('progs').innerHTML = pg.map((p, i) => `<div class="pg"><b>${p.map(c => esc(c.name)).join('  –  ')}</b><span class="dim" dir="ltr">${p.map(c => c.rom).join(' ')}</span><button data-p="${i}" style="margin-inline-start:auto">השמעה</button></div>`).join('') || '<p class="dim">אין מהלכים שמורים לסולם הזה.</p>';
    // סולמות נוספים
    const R = Theory.related(song, w), rows = []; const grp = (t, d, a) => (a.length ? `<div class="card rl"><h3>${t}</h3><p>${d}</p>${a.map(x => { rows.push(x); return `<div class="rr${look && look.name === x.name ? ' on' : ''}"><span><b>${esc(x.name)}</b><small>${x.cov == null ? '' : `${Math.round(x.cov * 100)}% ממה שניגנת מתאים`}${x.diff ? `, ${x.diff === 1 ? 'צליל אחד שונה' : x.diff + ' צלילים שונים'}` : ''}</small></span><button data-l="${rows.length - 1}">הצגה</button><button data-s="${rows.length - 1}" aria-label="השמעת ${esc(x.name)}">השמעה</button></div>`; }).join('')}</div>` : '');
    $('rels').innerHTML = grp('סולמות מקבילים', 'אותם צלילים בדיוק, עם צליל בית אחר. אפשר לעבור ביניהם בלי להחליף אף צליל.', R.rel) + grp('אותו צליל בית, צבע אחר', 'אותה נקודת מוצא, עם צלילים אחרים. מסודר מהקרוב לרחוק.', R.home) + grp('לאלתור', 'פחות צלילים, קל לאלתר איתם מעל האקורדים של הסולם.', R.imp) + grp('סולמות שכנים', 'שונים בצליל אחד בלבד, נוחים למעבר באמצע שיר.', R.near); studio.rows = rows;
    // ליווי
    const H = studio.h = Theory.harmonize(view.bars, song), has = S.bars.some(b => b.ev.some(e => e.cs)); $('hbox').hidden = !H.some(Boolean); $('harm').innerHTML = H.map((c, i) => `<span><small>${i + 1}</small>${c ? esc(c.name) : '·'}</span>`).join(''); $('h-add').textContent = has ? 'הסרה מהתווים' : 'הוספה לתווים';
  }
  $('th-play').onclick = () => { const L = look || { pc: view.pc, iv: C.SCALE[view.mode] }, r = lowRoot(L.pc) + (C.TUNINGS[S.tun].s[0] > 60 ? 12 : 0), up = [...L.iv, 12].map(i => [r + i]); seq([...up, ...up.slice(0, -1).reverse()], .27); };
  $('th-back').onclick = () => { look = chSel = null; studio(); };
  $('chords').onclick = e => { const b = e.target.closest('.ch'); if (!b) return; const c = studio.ch[b.dataset.c]; chSel = { ...c, base: c.name }; seq([chordPs(c)], 1.4, .035); studio(); };
  $('cdet').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; const c = studio.more.find(m => m.name === b.dataset.m); chSel = { ...c, base: chSel.base }; seq([chordPs(c)], 1.4, .035); studio(); };
  $('progs').onclick = e => { const b = e.target.closest('[data-p]'); if (b) seq(studio.pg[b.dataset.p].map(chordPs), 1.1, .035); };
  $('rels').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = studio.rows[b.dataset.l ?? b.dataset.s]; if (b.dataset.s != null) { const r = lowRoot(x.pc) + (C.TUNINGS[S.tun].s[0] > 60 ? 12 : 0); return seq([...x.iv, 12].map(i => [r + i]), .27); } look = x; chSel = null; studio(); $('t-theory').scrollIntoView({ block: 'start' }); };
  const clearC = () => S.bars.forEach(b => b.ev.forEach(e => { if (e.cs) { delete e.c; delete e.cs; } }));
  $('h-add').onclick = () => { const has = S.bars.some(b => b.ev.some(e => e.cs)), H = studio.h, sh = view.shift; change(() => { clearC(); if (has) return; let last = ''; H.forEach((c, i) => { const e = S.bars[i]?.ev[0]; if (!c || !e || e.c || c.name === last) return; last = c.name; e.c = C.moveChord(c.name, -sh, S.key.pc, S.key.mode); e.cs = 1; }); }); };
  $('h-play').onclick = () => { if (playing) return stop(); const H = studio.h; play(i => (H[i] ? chordPs(H[i]) : null)); };

  // ---------- כרטיס הזיהוי ----------
  const ICO = b => { const o = b === 'w' || b === 'h', st = b !== 'w', f = { 8: 1, 16: 2, 32: 3 }[b] || 0; return `<svg viewBox="0 0 22 34" width="22" height="34" aria-hidden="true"><ellipse cx="8" cy="27" rx="6" ry="4.4" transform="rotate(-20 8 27)" fill="${o ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="2"/>${st ? '<path d="M13.4 25V4" stroke="currentColor" stroke-width="2"/>' : ''}${Array.from({ length: f }, (_, i) => `<path d="M13.4 ${4 + i * 6}c1 5 6 5 5.6 11" fill="none" stroke="currentColor" stroke-width="2"/>`).join('')}</svg>`; };
  const DW = { w: ['תו שלם', 'תווים שלמים'], h: ['חצי', 'חצאים'], q: ['רבע', 'רבעים'], 8: ['שמינית', 'שמיניות'], 16: ['שש-עשרית', 'שש-עשריות'], 32: ['חלק 32', 'חלקי 32'] };
  function proofs() {
    const E = S.bars.flatMap(b => b.ev).filter(e => e.n.length && e.t != null), n = E.length, c = [0, 0, 0, 0]; E.forEach(e => e.pf != null && c[e.pf]++); const cam = c[0] + c[1] + c[2] + c[3] > 0 && !!S.au?.cam;
    $('pkey').hidden = !cam; if (cam) { $('pk2').textContent = c[2] + c[3]; $('pk1').textContent = c[1]; $('pk0').textContent = c[0]; }
    $('c-pbar').hidden = !cam; if (cam) { $('c-proof').textContent = `${c[2] + c[3]} מתוך ${n}`; $('c-pbar').innerHTML = [[c[2] + c[3], '#a6ddd0'], [c[1], '#d3ad62'], [c[0], '#6b5443']].map(([v, f]) => `<i style="width:${v / n * 100}%;background:${f}"></i>`).join(''); $('c-psub').textContent = `האצבע נראתה לוחצת במקום. ב-${c[1]} היד באזור, ו-${c[0]} לפי השמע בלבד.`; }
    else { $('c-proof').textContent = C.TUNINGS[S.tun].notab ? 'בלי מיקומים' : S.au ? 'לפי השמע' : strips.length ? 'מהתמונה' : 'כפי שנכתב'; $('c-psub').textContent = C.TUNINGS[S.tun].notab ? 'לכלי הזה נכתבים תווים בלבד.' : S.au ? 'המיתר והסריג הם הצעה. עם סרטון האתר בודק אותם מול האצבעות.' : strips.length ? 'המספרים נקראו מהטאב עצמו.' : 'המיקומים הוזנו ישירות.'; }
  }
  function card() {
    proofs();
    const K = S.key, nm = k => C.tonicHe(k.pc, k.mode) + ' ' + C.MODES[k.mode], cnt = {}; keys = C.detectKey(S.bars, S.tun, S.au);
    S.bars.forEach(b => b.ev.forEach(e => { const d = C.dur(e.d); if (d && e.n.length) cnt[d.b] = (cnt[d.b] || 0) + 1; }));
    $('c-key').textContent = nm(K);
    const top = keys[0], tie = S.auto && keys.find(k => k !== top && top.score - k.score < .12 && Theory.related(K, Array(12).fill(1)).rel.some(x => x.pc === k.pc && x.mode === k.mode && ['major', 'minor'].includes(k.mode)));
    const alt = keys.filter(k => (k.pc !== K.pc || k.mode !== K.mode) && (C.DEF[k.mode][4] < .09 || keys.indexOf(k) < 2)).slice(0, 3);
    $('c-alt').innerHTML = `<span>${tie ? `קרוב מאוד ל${esc(nm(tie))}, אותם צלילים.` : 'אפשר גם:'}</span>` + alt.map(k => `<button data-k="${k.pc}_${k.mode}">${esc(nm(k))}</button>`).join('');
    const t = S.time ? S.time.join('/') : ''; $('c-bpm').textContent = S.au ? '\u2066' + Math.round(S.au.bpm) + ' BPM\u2069' : t ? 'משקל ' + t : 'לא מסומן';
    $('c-sub').textContent = S.au ? `משקל ${t || 'חופשי'}. ` + (S.au.sure == null ? '' : S.au.sure > (S.au.v >= 2 ? .25 : .42) ? 'הפעמה יציבה.' : 'הפעמה גמישה, כדאי לבדוק מול השיר.') : t ? 'המהירות לא מופיעה במקור.' : 'במקור אין משקל או מהירות.';
    const ks = ['w', 'h', 'q', '8', '16', '32'].filter(b => cnt[b]);
    $('c-val').innerHTML = ks.length ? ks.map(b => `<li>${ICO(b)}<b>${cnt[b]}</b><span>${DW[b][cnt[b] === 1 ? 0 : 1]}</span></li>`).join('') : '<li><span>במקור אין סימון קצב. אפשר לקבוע משך לכל תו בתיקון.</span></li>';
  }
  $('c-alt').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [p, m] = b.dataset.k.split('_'); stop(); change(() => { S.auto = false; S.key = { pc: +p, mode: m }; }); };
  $('oadd').onclick = () => ask('afile', true);
  for (const id of ['afile', 'vfile']) $(id).onchange = () => { const k = again; again = false; takeAudio($(id).files[0], k); };
  $('afromnow').onclick = () => ($('afrom').value = mmss($('apre').currentTime)); $('atonow').onclick = () => ($('ato').value = mmss(Math.ceil($('apre').currentTime)));

  function samples(buf, a, z, ch) {
    const i = Math.floor(a * buf.sampleRate), n = Math.floor((z - a) * buf.sampleRate), L = buf.getChannelData(0).subarray(i, i + n), R = buf.numberOfChannels > 1 ? buf.getChannelData(1).subarray(i, i + n) : L;
    return Float32Array.from(L, (v, k) => (ch === 'l' ? v : ch === 'r' ? R[k] : ch === 's' ? v - R[k] : (v + R[k]) / 2));
  }
  // מהצלילים שנשמרו לתיבות ומיקומים; נקרא שוב בכל שינוי של קצב, משקל, כיוונון או מקום היד
  function cleaned(raw) { if (raw.length < 12 || raw.some((x, i) => i && x[0] - raw[i - 1][0] < .02)) return null; const g = Hear.glides(raw.map(x => ({ t: x[0], e: x[1], m: x[2], x }))); return { cut: g.cut, raw: g.map(n => [n.t, n.e, n.m, ...n.x.slice(3)]) }; }
  $('g-fix').onclick = () => { stop(); change(() => { const g = cleaned(S.au.raw), gone = new Set(S.au.raw.map(x => x[0])); g.raw.forEach(x => gone.delete(x[0])); S.au = { ...S.au, raw: g.raw };
    // מוחקים רק את צלילי המעבר, כדי שתיקונים ידניים יישארו
    const all = S.bars.flatMap(b => b.ev); let last = null; all.forEach(e => { if (e.t != null && gone.has(e.t)) e.kill = 1; else if (e.t == null && e.n.length && last?.kill) e.kill = 1; last = e; });
    let p = null; all.forEach(e => { if (!e.kill) { p = e; return; } if (p?.n.length) { e.n = JSON.parse(JSON.stringify(p.n)); p.tie = true; } else e.n = []; delete e.t; delete e.flag; delete e.pf; delete e.fg; delete e.tie; delete e.kill; p = e; }); }); };
  function rebuild() {
    const A = S.au, t = Hear.toBars({ raw: A.raw, bpm: A.bpm, grid: A.grid, off: A.off, bass: A.bass }, S.time);
    A.off = t.off; S.bars = C.placeNotes(t.bars, S.tun, A.hand, A.cam && !C.TUNINGS[S.tun].notab ? camAt(A.cam) : null).map((b, i) => ({ ...b, sys: i >> 2 })); sel = null;
  }
  // שיר שנכתב לפני שיפור הקצב: מודדים את המהירות מחדש וכותבים שוב, ושומרים צלילים שתוקנו ביד
  let betK, betV; const better = song => { const A = song?.au, k = song?.sid + '|' + A?.bpm + '|' + A?.v + '|' + A?.raw?.length; if (k !== betK) { betK = k; betV = better0(A); } return betV; }, better0 = A => { if (!A || A.v >= 3 || (A.v === 2 && A.cam?.t?.[0]?.length !== 9) || !A.raw || A.raw.length < 24) return null; const raw = Hear.head(A.raw.map(x => ({ t: x[0], e: x[1], m: x[2], a: x[3], x }))), low = (A.bass || []).map(([t, w]) => ({ t, w })); const q = Hear.tempo(raw, low); return { raw: raw.map(n => n.x), bpm: q.bpm, sure: Math.round(q.sure * 100) / 100 }; };
  $('redo-go').onclick = () => { const N = better(S); if (!N) return; stop(); quiet(); change(() => {
    const was = new Map(S.bars.flatMap(b => b.ev).filter(e => e.t != null).map(e => [e.t, e])), r3 = t => Math.round(t * 1000) / 1000, orig0 = C.placeNotes(Hear.toBars({ ...S.au }, S.time).bars, S.tun, S.au.hand, null).flatMap(b => b.ev), there = new Set(orig0.flatMap(e => (e.t == null ? [] : [e.t, ...(e.gr || []).map(g => g[0])])));
    const kept = N.raw.filter(x => was.has(r3(x[0])) || !there.has(r3(x[0])) || N.raw.some(y => y !== x && Math.abs(y[0] - x[0]) < .05)); // תו שנמחק ביד לא חוזר
    S.au = { ...S.au, raw: kept.length > N.raw.length * .5 ? kept : N.raw, bpm: N.bpm, sure: N.sure, off: null, grid: 4, v: 3 }; if (S.au.cam?.t?.[0]?.length === 9) { const f = C.fuse(S.au.cam, S.au.raw, S.tun); if (f?.good) { S.au.cam = { ...S.au.cam, dx: f.dx, dy: f.dy, gain: f.gain }; S.au.raw = S.au.raw.map(x => [...x]); f.fix.forEach(([i, m]) => { S.au.raw[i][2] = m; }); [...f.fix.map(x => x[0]), ...f.ok].forEach(i => { if (S.au.raw[i].length > 8) S.au.raw[i][7] = S.au.raw[i][8] = 0; }); } } rebuild(); V.bpm = Math.min(260, Math.round(N.bpm));
    const raw = new Map(S.au.raw.map(x => [r3(x[0]), x[2]])); for (const b of S.bars) for (const e of b.ev) { const o = e.t != null && was.get(e.t); if (!o) continue; if (o.c) e.c = o.c; const m = C.pitches(o, S.tun); if (o.pf === 3 && o.n.length) { e.n = JSON.parse(JSON.stringify(o.n)); e.pf = 3; delete e.fg; delete e.flag; } else if (o.n.length === 1 && e.n.length === 1 && m[0] % 12 !== raw.get(e.t) % 12) { e.n = JSON.parse(JSON.stringify(o.n)); delete e.flag; } else if (!o.flag && e.flag) delete e.flag; }
  }); tell('השיר נכתב מחדש. אם הכתיבה הקודמת הייתה טובה יותר, לוחצים "ביטול" בלשונית "הוכחה ותיקון".'); };
  $('redo-no').onclick = () => change(() => (S.au.v = 3));
  // איפה היד ברגע t, בסריגים
  // לכל אצבע: מקום בסריגים ומקום לרוחב הצוואר. בשירים ישנים נשמרו רק קצות היד
  const camAt = c => t => {
    if (c.t[0]?.length !== 9) { let b = null; for (const x of c.t) if (!b || Math.abs(x[0] - t) < Math.abs(b[0] - t)) b = x; if (!b || Math.abs(b[0] - t) >= .3) return null; const a = k => (k == null ? null : c.F - k + .5); return [0, 1, 2, 3].map(i => [a(b[1] + (b[2] - b[1]) * i / 3), null]); }
    // הרגע שאחרי הפריטה, לא התמונה הקרובה: לפני הפריטה האצבע עוד בתו הקודם
    let b = null, d = .3; for (const x of c.t) { const z = Math.abs(x[0] - t - .07) + (x[0] < t ? .06 : 0); if (z < d) { d = z; b = x; } } return b && C.tipsOf(c.F, b, c.dx || 0, c.dy || 0);
  };
  async function hearSong() {
    if (busy || !pickd) return;
    const D = pickd.buf.duration, a = secs($('afrom').value), z0 = secs($('ato').value);
    if (a == null || z0 == null) return say('הזמנים צריכים להיות בצורה 1:25.');
    const z = Math.min(D, z0); if (z - a < 1) return say('הקטע קצר מדי. הסוף צריך להיות אחרי ההתחלה.');
    if (z - a > 300) return say('אפשר לפענח עד 5 דקות בכל פעם.');
    say(''); $('apre').pause();
    if (pickd.video) { const v = $('vsrc'); v.muted = true; if (v.src !== pickd.url) v.src = pickd.url; v.play().then(() => v.pause(), () => {}); }
    const ctl = busy = new AbortController(), t0 = Date.now(), kind = $('akind').value, src = pickd; let text = 'טוען את מנוע הזיהוי';
    $('prog').hidden = false; $('ago').disabled = $('apick').disabled = true; $('stop').disabled = false;
    const tick = () => ($('ptxt').textContent = `${text} · ${Math.round((Date.now() - t0) / 1000)} שניות`), iv = setInterval(tick, 500), bar = p => ($('bar').firstElementChild.style.width = p + '%'); bar(4); tick();
    try {
      await Hear.setup(script); if (ctl.signal.aborted) throw { code: 'cancelled' };
      const vid = pickd.video && $('vis').checked && !C.TUNINGS[S.tun].notab; Hear.range(C.TUNINGS[S.tun].s);
      const { notes, cents, tone } = await Hear.run(samples(src.buf, a, z, $('ach').value), { band: kind === 'band', poly: kind === 'poly', signal: ctl.signal, on: p => { text = `מקשיב לצלילים, ${Math.round(p * 100)}%`; bar(6 + (vid ? 44 : 92) * p); } });
      let cutN = 0; const know = useK() ? brain : null; if (know?.gate && kind !== 'poly') for (const n of notes) if (n.e - n.t < know.gate.len && n.a <= know.gate.a && !n.b && !n.why) { n.why = 3; cutN++; }
      if (notes.length < 3) throw { code: 'nonotes' };
      Hear.head(notes); const tp = Hear.tempo(notes, notes.bass);
      const nm = (src.file.name || '').replace(/\.\w{2,4}$/, '').trim().slice(0, 80), R = x => Math.round(x * 1000) / 1000;
      const song = { title: nm || freshName(), tun: S.tun, time: [4, 4], auto: true, key: S.key, bars: [], au: { raw: notes.map(n => [R(n.t), R(n.e), n.m, Math.round(n.a * 100) / 100, n.tr || 0, ...(n.b || n.why ? [n.b || 0, n.bn || 0, n.alt || 0, n.why || 0] : [])]), bpm: Math.round(tp.bpm * 10) / 10, sure: Math.round(tp.sure * 100) / 100, bass: notes.bass.map(b => [R(b.t), R(b.w)]), ch: notes.ch.map(R), bs: notes.bs.map(R), grid: 4, off: null, hand: null, v: 3, ...(cents ? { cents: Math.round(cents) } : {}), ...(know && Object.keys(know.modes).length ? { pri: Study.bias(know) } : {}), at: a, name: src.file.name || '' } };
      let camMsg = '', cam = null;
      if (vid) {
        try {
          text = 'טוען את זיהוי הידיים'; await Eyes.load(script);
          // דוגמים את הסרטון ברגעי התווים, ומשלימים בתווים ארוכים
          let ts = []; notes.forEach((n, i) => { const z = notes[i + 1]?.t ?? n.e; ts.push(n.t + Math.min(.08, (z - n.t) * .6)); for (let q = n.t + .5; q < z - .1; q += .4) ts.push(q); });
          // כל תו מקבל תמונה משלו. רק התמונות הנוספות בתווים ארוכים מדוללות בשיר ארוך
          { const own = new Set(notes.map((n, i) => ts.find(t => t >= n.t))), room = Math.max(60, 700 - own.size), ex = ts.filter(t => !own.has(t)), st = Math.ceil(ex.length / room); ts = [...own, ...ex.filter((_, i) => i % st === 0)].sort((x, y) => x - y); }
          const v = $('vsrc'); if (v.src !== src.url) v.src = src.url; v.pause(); if (v.readyState < 2) { await new Promise((ok, no) => { v.onloadeddata = v.oncanplay = ok; v.onerror = () => no({ code: 'video' }); setTimeout(() => no({ code: 'video' }), 15000); }); }
          cam = await Eyes.watch(v, ts.map(t => t + a), { pat: C.TUNINGS[S.tun].dots, signal: ctl.signal, on: (k, p) => { text = k === 'scan' ? 'מחפש את הצוואר בסרטון' : k === 'again' ? `בודק שוב תווים מסופקים, ${Math.round(p * 100)}%` : `עוקב אחרי האצבעות על הצוואר, ${Math.round(p * 100)}%`; bar(k === 'scan' ? 52 + 8 * p : k === 'again' ? 88 + 10 * p : 60 + 28 * p); } });
          const tun = C.TUNINGS[S.tun], c = Eyes.calibrate(cam, notes.map(n => ({ t: n.t + a, m: n.m })), tun.s), r2 = z => (Number.isFinite(z) ? Math.round(z * 100) / 100 : null);
          const row = s => [R(s.t - a), ...Eyes.fingers(s, cam.right).flatMap(([k, v]) => [r2(k), r2(v) ?? 0])], make = () => ({ F: c.F, t: cam.S.map(row).sort((x, y) => x[0] - y[0]) });
          const P = notes.post, kk = 2 ** (-cents / 1200), heat = (t, e, m) => { const p = m - 21, x0 = Math.floor(t / kk * 22050 / 256), x1 = Math.min(P.N, Math.max(x0 + 4, Math.floor(Math.min(e, t + .35) / kk * 22050 / 256))); let b = 0; if (p < 0 || p > 87) return 0; for (let x = Math.max(0, x0); x < x1; x++) b = Math.max(b, P.F[x * 88 + p]); return b; };
          const rw = () => song.au.raw; let cm = make(), fu = C.fuse(cm, rw(), S.tun, heat);
          if (fu?.good) { // מבט שני על תווים שהאצבע בהם לא נראתה ברור
            const weak = []; notes.forEach((n, i) => { const f = C.framesOf(cm.t, n.t, notes[i + 1]?.t), z = notes[i + 1]?.t ?? n.e, v = f.length ? Math.max(...f.map(q => C.seen(C.tipsOf(c.F, q, fu.dx, fu.dy), n.m, tun.s))) : -9; if (v < -1.1 || (n.why && n.alt)) { weak.push(n.t + .035); if (Math.min(z, n.e + .1) - n.t > .17) weak.push(n.t + .15); } });
            const go = weak.filter((_, i) => i % Math.ceil(weak.length / 220) === 0).sort((x, y) => x - y); if (go.length) { await cam.more(go.map(t => t + a), c.F); cm = make(); fu = C.fuse(cm, rw(), S.tun, heat) || fu; }
          }
          window.__cal = c; window.__cam = cam; window.__fuse = fu;
          if (!fu?.good) throw { code: 'mismatch', gain: fu?.gain };
          for (const i of fu.ok) { notes[i].why = notes[i].alt = 0; } for (const [i, m] of fu.fix) { notes[i].m = m; notes[i].why = notes[i].alt = 0; }
          fu.ok.forEach(i => { rw()[i][7] = rw()[i][8] = 0; }); fu.fix.forEach(([i, m]) => { rw()[i][2] = m; if (rw()[i].length > 8) rw()[i][7] = rw()[i][8] = 0; });
          song.au.cam = { ...cm, sure: c.sure ? 1 : 0, dx: fu.dx, dy: fu.dy, gain: fu.gain };
          const did = fu.fix.length, okd = fu.ok.length;
          camMsg = `המצלמה ננעלה על הצוואר ב-${Math.round(cam.seen * 100)}% מהתווים.` + (did ? ` ב${did === 1 ? 'תו אחד' : `-${did} תווים`} האצבעות הראו שהשמע טעה, והתו תוקן.` : '') + (okd ? ` ${okd === 1 ? 'תו מסופק אחד אושר' : `${okd} תווים מסופקים אושרו`} לפי האצבעות.` : '') + (c.sure ? '' : ' מספרי הסריגים לא ודאיים, אז לבדוק אותם בלשונית "הוכחה ותיקון".');
        } catch (e) { if (e?.code === 'cancelled') throw e; console.error(e); camMsg = ERR[e?.code] || ERR.eyes; cam = null; song.au.camErr = e?.code || String(e?.message || e).slice(0, 60); }
      }
      const old = S; S = song; rebuild(); S = old; V.bpm = Math.round(song.au.bpm); V.to = 'orig'; V.snd = '';
      open_(song); window.Cloud.log('heard', `${song.title}, ${notes.length} צלילים`); if (tone) { keepTone(S.sid, tone); voice(); } if (aud && aud.url !== src.url) drop(aud); aud = { file: src.file, url: src.url, sid: S.sid, heat: notes.post, k: 2 ** (-cents / 1200), video: pickd.video, cam }; audPanel();
      tell(['נשמעו ' + notes.length + ' צלילים.', camMsg, notes.some(n => n.bn) ? `מתיחות מיתר שזוהו: ${notes.filter(n => n.bn).length}. הן מסומנות בחץ ליד הסריג, ונשמעות בהשמעה בגובה שניגנת.` : '', cutN ? `תווים שסומנו כי מחקת תווים דומים בעבר: ${cutN}.` : '', cents ? `ההקלטה מכוונת ${Math.abs(cents)} סנט ${cents > 0 ? 'מעל' : 'מתחת'} לכיוון הרגיל, ותיקנתי את זה בזיהוי.` : '', 'המשקל נקבע ל-4/4. אם הוא אחר, לבחור אותו למעלה והתיבות יחושבו מחדש.', 'כדי לשמוע ולראות אם הזיהוי נכון, לעבור ללשונית "הוכחה ותיקון".'].filter(Boolean).join(' '));
    } catch (e) {
      if (e?.code !== 'cancelled') window.Cloud?.log?.('heard', `נכשל (${e?.code || 'תקלה'}, ${Hear.engine()}): ${src.file.name || 'הקלטה'}`); if (e?.code !== 'cancelled') { say(ERR[e?.code] || 'הפענוח נכשל. לנסות קטע קצר יותר.'); console.error(e); } }
    finally { clearInterval(iv); busy = null; $('prog').hidden = true; $('ago').disabled = $('apick').disabled = false; }
  }
  $('ago').onclick = hearSong;

  // הקלטה מהמיקרופון, בלי סינונים שהורסים מוזיקה
  $('rec').onclick = async () => {
    if (recd) return recd.stop(); say(''); let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { return say(e?.name === 'NotFoundError' ? 'לא נמצא מיקרופון.' : 'המיקרופון חסום. לאשר גישה למיקרופון בהגדרות הדפדפן, או להקליט באפליקציית ההקלטות של הטלפון ולהעלות את הקובץ.'); }
    stop(); quiet(); const r = recd = new MediaRecorder(st), ch = [], t0 = Date.now(), iv = setInterval(() => { const s = (Date.now() - t0) / 1000; $('rec').textContent = `עצירה ${mmss(s)}`; if (s > 299) r.stop(); }, 250);
    r.ondataavailable = e => ch.push(e.data);
    r.onstop = () => { clearInterval(iv); st.getTracks().forEach(t => t.stop()); recd = null; $('rec').textContent = 'הקלטה'; takeAudio(new File(ch, '', { type: r.mimeType })); };
    r.start(500); $('rec').textContent = 'עצירה 0:00';
  };

  // נגינת המקור עם סימון התו, כדי להשוות באוזן
  function quiet() { learnOff?.(); if (loopR && !loopR.hold) loopOff(); if (!orig) return; orig.a.pause(); cancelAnimationFrame(orig.f); orig = null; $('oplay').textContent = 'נגינת המקור'; $('oboth').textContent = 'נגינה יחד'; roll(); document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); glow(sel); }
  // both: המקור באוזן שמאל והתווים שזוהו באוזן ימין, באותו זמן
  function playOrig(both, start) {
    if (orig) return quiet(); if (!start) passed.clear(); held = null; if (!aud || aud.sid !== S.sid) return; stop(); if (both && (!audio() || !sndOk(() => playOrig(both, start)))) return;
    const L = spans(), el = aud.video ? $('vsrc') : new Audio(aud.url), from = start ? L.find(p => p.b > start.b || (p.b === start.b && p.e >= start.e)) : sel && L.find(p => p.b > sel.b || (p.b === sel.b && p.e >= sel.e)), at = S.au.at;
    const end = at + (S.au.raw.at(-1)?.[1] || 0) + .6; let c = -1; const me = orig = { a: el, f: 0 }, t0 = Math.max(0, (from ? from.t + at : at) - .05); let k = Math.max(0, L.findIndex(p => p.t + at >= t0)), right;
    if (aud.video && el.src !== aud.url) el.src = aud.url; el.muted = false; el.preservesPitch = true; el.currentTime = t0; el.playbackRate = +$('ospd').value;
    if (both) { try { const P = v => { const p = AC.createStereoPanner(); p.pan.value = v; p.connect(v > 0 ? bus : AC.destination); return p; }; const n = el.__n ??= AC.createMediaElementSource(el); n.disconnect(); n.connect(P(-.85)); right = P(.85); } catch (e) { console.error(e); right = AC.destination; } }
    if (!both && el.__n) { el.__n.disconnect(); el.__n.connect(AC.destination); AC.resume?.(); }
    const loop = () => {
      if (orig !== me) return; const now = el.currentTime - at; let j = -1; while (j + 1 < L.length && L[j + 1].t <= now + .03) j++;
      while (both && k < L.length && L[k].t < now + .1 * el.playbackRate) { const x = L[k++], w = Math.max(0, (x.t - now) / el.playbackRate); C.pitches(ev(x) || { n: [] }, S.tun).forEach(p => hit(p, AC.currentTime + w, (x.z - x.t) / el.playbackRate, right)); }
      if (j !== c) { c = j; document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); if (L[c]) { document.querySelectorAll(`[data-b="${L[c].b}"][data-e="${L[c].e}"]`).forEach(x => x.classList.add('now')); glow(L[c]); if (ev(L[c])?.flag && V.halt !== false && !passed.has(L[c].b + '_' + L[c].e)) me.h = L[c]; } }
      if (me.h && now > me.h.t + .22) return halt(me.h.b, me.h.e, { orig: true, both });
      roll(now, true); focus(el.currentTime); if (el.ended || el.currentTime > end) return quiet(); me.f = requestAnimationFrame(loop);
    };
    el.play().then(loop, e => { quiet(); tell('הדפדפן לא הצליח לנגן את הקובץ.'); console.error(e); }); $(both ? 'oboth' : 'oplay').textContent = 'עצירה';
  }
  $('oplay').onclick = () => playOrig(false); $('oboth').onclick = () => playOrig(true);

  // תווים עם זמן התחלה וסוף בהקלטה
  function spans() {
    const E = new Map(S.au.raw.map(x => [x[0], x[1]])), L = list().filter(p => ev(p).t != null).map(p => ({ ...p, t: ev(p).t }));
    return L.map((p, i) => ({ ...p, z: Math.max(p.t + .06, Math.min(E.get(p.t) ?? p.t + .3, L[i + 1]?.t ?? 1e9)) }));
  }
  // מפת הצלילים: הצבע הוא מה שנשמע, המסגרות הן מה שנכתב
  const PX = 96, RH = 7; let RLO = 47, RHI = 87;
  function roll(now, follow) {
    const A = S.au; if (!A) return; const box = $('roll'), cv = $('rollc'), w = box.clientWidth, h = Math.max(40, RHI - RLO) * RH, d = Math.min(2, devicePixelRatio || 1); if (!w) return;
    { const ms = A.raw.map(x => x[2]), lo = Math.min(...ms), hi = Math.max(...ms); RLO = Math.max(21, Math.min(47, lo - 4)); if (hi > RLO + 37) RLO = Math.min(lo - 4, hi - 36); RHI = Math.min(108, Math.max(RLO + 40, hi + 4)); }
    const len = (A.raw.at(-1)?.[1] || 1) + .6; $('rollw').style.width = Math.max(w, len * PX) + 'px';
    if (follow && now != null) { const x = now * PX; if (x < box.scrollLeft + 20 || x > box.scrollLeft + w * .7) box.scrollLeft = x - w * .25; }
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const g = cv.getContext('2d'), sx = box.scrollLeft, Y = m => (RHI - m - 1) * RH; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#120805'; g.fillRect(0, 0, w, h);
    for (let m = RLO; m < RHI; m++) if (m % 12 === 2) { g.fillStyle = '#3d2117'; g.fillRect(0, Y(m) + RH - 1, w, 1); }
    const H = aud && aud.sid === S.sid && aud.heat;
    if (H) { const fps = 22050 / 256, st = 2; for (let x = 0; x < w; x += st) { const t = Math.floor((x + sx) / PX / (aud.k || 1) * fps); if (t >= H.N) break; for (let m = RLO + 1; m < RHI; m++) { const v = Math.max(H.F[t * 88 + m - 21], H.F[Math.min(H.N - 1, t + 1) * 88 + m - 21]); if (v > .14) { g.fillStyle = `rgba(222,150,70,${Math.min(1, v * 1.1)})`; g.fillRect(x, Y(m), st, RH - 1); } } } }
    g.font = '700 12px Heebo, Arial, sans-serif'; g.textBaseline = 'bottom'; g.direction = 'rtl'; g.textAlign = 'center';
    for (const p of spans()) {
      const x = p.t * PX - sx, z = (p.z - p.t) * PX; if (x > w || x + z < 0) continue;
      const on = (sel && sel.b === p.b && sel.e === p.e) || (now != null && now >= p.t && now < p.z), sp = view.bars[p.b]?.ev[p.e]; if (!sp) continue;
      C.pitches(ev(p), S.tun).forEach(m => { g.lineWidth = on ? 3 : 2; g.strokeStyle = ev(p).flag ? '#ff9d5c' : '#a6ddd0'; g.strokeRect(x + 1, Y(m) - 1, Math.max(4, z - 2), RH + 1); if (z > 20 || on) { g.fillStyle = '#f6ead6'; g.fillText(C.nameHe(C.spell(m, S.key.pc, S.key.mode)), x + z / 2, Y(m) - 2); } });
    }
    if (now != null) { g.fillStyle = '#fff'; g.fillRect(now * PX - sx, 0, 2, h); }
  }
  let still = null; $('roll').onscroll = () => { if (!orig) { cancelAnimationFrame(still); still = requestAnimationFrame(() => roll()); } };
  $('roll').onclick = e => {
    const b = $('roll').getBoundingClientRect(), t = (e.clientX - b.left + $('roll').scrollLeft) / PX, p = spans().filter(q => t >= q.t - .05 && t <= q.z + .05).sort((a, c) => Math.abs(a.t - t) - Math.abs(c.t - t))[0];
    if (p) { pick(p); roll(); }
  };
  $('ospd').onchange = () => { if (orig) orig.a.playbackRate = +$('ospd').value; };
  function audPanel() {
    const A = S.au, has = !!(A && aud && aud.sid === S.sid); $('aud').hidden = !A; $('ctitle').textContent = A ? 'בדיקה מול השיר' : 'בדיקה מול התמונה'; if (!A) return;
    $('oplay').hidden = $('oboth').hidden = !has; roll(); $('oadd').hidden = has; camPanel();
    if (document.activeElement !== $('abpm')) $('abpm').value = A.bpm; $('agrid').value = A.grid; $('ahand').value = A.hand ?? '';
  }
  const re = fn => { stop(); quiet(); change(() => { fn(S.au); rebuild(); }); };
  const setBpm = v => re(A => { A.bpm = Math.max(30, Math.min(300, Math.round(v))); A.off = null; V.bpm = Math.min(260, A.bpm); });
  $('abpm').onchange = () => { const v = +$('abpm').value; if (v >= 30 && v <= 300) setBpm(v); else audPanel(); };
  $('ahalf').onclick = () => setBpm(S.au.bpm / 2); $('adbl').onclick = () => setBpm(S.au.bpm * 2);
  $('aoffd').onclick = () => re(A => (A.off = (A.off || 0) - 2)); $('aoffu').onclick = () => re(A => (A.off = (A.off || 0) + 2));
  $('agrid').onchange = () => re(A => (A.grid = +$('agrid').value)); $('ahand').onchange = () => re(A => (A.hand = $('ahand').value === '' ? null : +$('ahand').value));

  // ---------- פקדים ----------
  $('scale').onclick = e => { const b = e.target.closest('button'); if (b) { look = chSel = null; stop(); V.to = b.dataset.to === 'orig' ? 'orig' : +b.dataset.to; update(); } };
  $('title').oninput = () => { S.title = $('title').value; numName(); save(); };
  $('bpm').onchange = () => { stop(); V.bpm = Math.max(30, Math.min(260, +$('bpm').value || 90)); $('bpm').value = V.bpm; save(); };
  $('clef').onchange = () => { stop(); V.clef = $('clef').value; update(); };
  $('oct').onchange = () => { stop(); V.oct[V.clef] = +$('oct').value; update(); };
  $('names').onchange = () => { V.names = $('names').checked; update(); }; $('tab').onchange = () => { V.tab = $('tab').checked; update(); }; $('fing').onchange = () => { V.fing = $('fing').checked; update(); };
  $('key').onchange = () => { const v = $('key').value; stop(); change(() => { S.auto = v === 'auto'; if (!S.auto) { const [p, m] = v.split('_'); S.key = { pc: +p, mode: m }; } }); };
  $('time').onchange = () => { stop(); change(() => { const v = $('time').value; S.time = v ? v.split('/').map(Number) : null; if (S.au) { S.au.off = null; rebuild(); } }); };
  $('tun').onchange = () => { const v = $('tun').value; if (numOn()) { loopOff(); N.tun = v; numKeep(); numTun(); if (!N.sid || N.sid !== S.sid) return; } setTun(v); };
  $('tun2').onchange = () => setTun($('tun2').value);
  function setTun(now) { stop(); const was = S.tun; V.snd = ''; clefFor(now); change(() => { S.tun = now; if (S.au) return rebuild(); if (C.TUNINGS[was].notab || C.TUNINGS[now].notab) return C.remap(S.bars, was, now); const n = C.TUNINGS[S.tun].s.length; for (const b of S.bars) for (const e of b.ev) if (e.n.some(x => x[0] >= n)) { e.n = e.n.filter(x => x[0] < n); e.flag = { k: 'unsure' }; } }); }
  // כתיבה מקובלת לכל כלי: גיטרה ובס נכתבים אוקטבה מעל הצליל
  function clefFor(t) { const u = C.TUNINGS[t], p = C.TUNINGS[S.tun]; if (u.g === p.g && !!u.clef === !!p.clef) return; V.clef = u.clef || 'treble'; V.oct = { treble: u.o || 0, bass: u.clef ? 1 : u.o ? 0 : u.notab ? 0 : -1 }; }
  $('tun').innerHTML = [...new Set(Object.values(C.TUNINGS).map(t => t.g))].map(g => `<optgroup label="${g}">${Object.entries(C.TUNINGS).filter(([, t]) => t.g === g).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}</optgroup>`).join('');
  $('tun2').innerHTML = $('tun').innerHTML;
  const byLines = (n, now) => (C.TUNINGS[now].s.length === n && !C.TUNINGS[now].notab ? now : { 3: 'dad', 4: 'cfad', 5: 'bass5', 6: 'guitar' }[n] || now);
  $('key').innerHTML = '<option value="auto">אוטומטי</option>' + Object.entries(C.MODES).map(([m, n]) => `<optgroup label="${n}">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(p => `<option value="${p}_${m}">${C.tonicHe(p, m)} ${n}</option>`).join('')}</optgroup>`).join('');
  $('time').innerHTML = '<option value="">בלי משקל</option>' + ['2/4', '3/4', '4/4', '5/4', '9/4', '5/8', '6/8', '7/8', '9/8', '12/8'].map(t => `<option>${t}</option>`).join('');
  $('src').onclick = e => { const b = e.target.closest('button'); if (!b) return; tabTo(b.dataset.src); };
  // ---------- דפים: בכל רגע רואים רק דף אחד ----------
  // ---------- בהיר או כהה: לפי המכשיר, עד שבוחרים ----------
  const sysLight = matchMedia('(prefers-color-scheme: light)'); let mood = ''; try { mood = localStorage.getItem('bzmood') || ''; } catch {}
  function paint() { const m = mood || (sysLight.matches ? 'light' : 'dark'); document.documentElement.dataset.mood = m; $('mood').setAttribute('aria-label', m === 'light' ? 'מעבר לרקע כהה' : 'מעבר לרקע בהיר'); $('mood').title = m === 'light' ? 'רקע כהה' : 'רקע בהיר'; }
  $('mood').onclick = () => { mood = document.documentElement.dataset.mood === 'light' ? 'dark' : 'light'; try { localStorage.setItem('bzmood', mood); } catch {} paint(); };
  sysLight.addEventListener?.('change', paint); paint();
  const PAGES = { write: 'hero', score: 'score', songs: 'pg-songs', school: 'school', learn: 'learn', about: 'way' }, seenY = {}; let pageNow = '', pageSub = '';
  function page(k, sub = '', o = {}) {
    if (!PAGES[k]) k = 'write'; const same = k === pageNow, key = k + '/' + sub;
    if (pageNow) seenY[pageNow + '/' + pageSub] = scrollY;
    if (!same && pageNow) { stop(); quiet(); hush(); learn.quiet(); school.quiet(); drill.off(); if (pageNow === 'write' && !$('lbtn').hidden) $('cshut').click(); if (pageNow === 'score' && !$('edit').hidden) $('eclose').click(); }
    const back = (same && !sub && (k === 'learn' || k === 'school')) || o.pop; pageNow = k; pageSub = sub;
    for (const [n, id] of Object.entries(PAGES)) $(id).hidden = n !== k;
    document.querySelectorAll('#top [data-page]').forEach(a => (a.dataset.page === (k === 'learn' ? 'school' : k) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (k === 'learn') learn.view(sub); if (k === 'school') school.view(sub);
    if (!o.pop) try { history[o.first ? 'replaceState' : 'pushState'](null, '', '#' + k + (sub ? '/' + sub : '')); } catch {}
    scrollTo({ top: back ? seenY[key] || 0 : 0, behavior: 'instant' });
  }
  try { history.scrollRestoration = 'manual'; } catch {}
  const pageOf = () => { const [k, sub] = location.hash.slice(1).split('/'); return [PAGES[k] ? k : 'write', (k === 'learn' ? ['scale', 'quiz'] : k === 'school' ? school.VIEWS : []).includes(sub) ? sub : '']; };
  document.addEventListener('click', e => { const a = e.target.closest('a[data-page]'); if (a) { e.preventDefault(); page(a.dataset.page); } });
  addEventListener('popstate', () => page(...pageOf(), { pop: true }));
  function tabTo(k) { $('drop').classList.toggle('num', k === 'num'); $('tun').value = k === 'num' && N.tun ? N.tun : S.tun; for (const x of $('src').children) { x.setAttribute('aria-pressed', x.dataset.src === k); $('p-' + x.dataset.src).hidden = x.dataset.src !== k; } }

  // ---------- קליטה ----------
  const say = t => { $('msg').hidden = !t; $('msg').textContent = t || ''; if (!t) tell(''); };
  const tell = t => { $('note').hidden = !t; $('note').textContent = t; };
  // o.quiet: פתיחה בלי לשמור עד שמשנים משהו
  function open_(song, st, o = {}) {
    stop(); quiet(); flush(); undo = []; redo = []; look = chSel = null; S = song; strips = st || []; sel = null; sysSig = ''; failed = false;
    if (!S.sid) { S.sid = newId(); S.made = Date.now(); }
    lastSig = o.quiet ? null : ''; update(); shelf(); if (!o.still) page('score');
    if (strips.some(x => x?.startsWith('data:'))) keepImages(S.sid, strips);
  }

  // ---------- ספריית השירים ----------
  let store = null, lib = null, libErr = '', all_ = false, asking = null, dbT = null, first = true, failed = false;
  const imgs = {}, last = {}, pend = {}, run = {}, dead = new Set();
  const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const freshName = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `שיר מ-${d.getDate()}.${d.getMonth() + 1}, ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const body = () => ({ title: S.title.trim() || 'שיר בלי שם', song: JSON.parse(JSON.stringify(pure())), view: JSON.parse(JSON.stringify(V)), imgs: imgs[S.sid] || [], ed: S.ed || Date.now(), made: S.made || Date.now() });
  function later() { clearTimeout(dbT); dbT = setTimeout(flush, 1000); }
  // שומר את השיר הפתוח עכשיו (גם לפני מעבר לשיר אחר)
  function flush() { if (!dbT) return; clearTimeout(dbT); dbT = null; if (S.sid && !dead.has(S.sid)) queue(S.sid, body()); }
  // כתיבה אחת בכל רגע לכל שיר; אם הצטבר שינוי חדש, הוא נכתב אחריה
  async function queue(id, d) {
    last[id] = d; pend[id] = d; if (run[id] || !store) return status(); run[id] = true; status();
    try {
      while (pend[id] && !dead.has(id)) { const x = pend[id]; delete pend[id]; try { await store.set(id, x); if (S.sid === id) { S.db = true; failed = false; } } catch (e) { pend[id] ??= x; throw e; } }
    } catch (e) { if (S.sid === id) failed = true; else libErr = `השינוי האחרון בשיר "${d.title}" לא נשמר.`; if (e?.code === 'quota_exceeded') libErr = 'הספרייה מלאה. צריך למחוק שירים ישנים כדי לשמור חדשים.'; console.error(e); }
    run[id] = false; status(); shelf(); save();
  }
  async function keepImages(id, arr) {
    if (!store?.upload || imgs[id]?.length || run['i' + id]) return;
    run['i' + id] = true; const out = [];
    for (const u of arr) { if (dead.has(id)) break; try { out.push(u?.startsWith('data:') ? await store.upload(u) : ''); } catch (e) { console.error(e); out.push(''); } }
    run['i' + id] = false;
    if (dead.has(id)) return out.forEach(x => x && store.drop(x));
    if (!out.some(Boolean)) return;
    imgs[id] = out;
    if (S.sid === id) { clearTimeout(dbT); dbT = null; queue(id, body()); } else if (last[id]) queue(id, { ...last[id], imgs: out });
  }
  function status() {
    const busyNow = S.sid && (dbT || run[S.sid] || pend[S.sid]);
    $('keep').hidden = !!S.sid && !failed; $('keep').textContent = failed && S.sid ? 'ניסיון שמירה נוסף' : 'שמירה לשירים שלי';
    $('saved').textContent = !S.sid ? '' : failed ? 'השינוי האחרון לא נשמר.' : busyNow ? 'שומר' : S.db ? (store?.kind === 'local' ? 'נשמר בדפדפן הזה' : 'נשמר בשירים שלי') : '';
  }
  $('keep').onclick = () => { failed = false; if (!S.sid) { S.sid = newId(); S.made = Date.now(); S.title = S.title.replace(' (דוגמה)', ''); $('title').value = S.title; } lastSig = ''; save(); flush(); if (strips.some(x => x?.startsWith('data:'))) keepImages(S.sid, strips); };
  function openDoc(id, d, still) {
    const g = JSON.parse(JSON.stringify(d.song || {}));
    if (!g.bars?.length || !C.TUNINGS[g.tun]) return tell('השיר הזה נשמר לא שלם, ואי אפשר לפתוח אותו.');
    say(''); V = { ...V, ...JSON.parse(JSON.stringify(d.view || {})) }; if (g.au && !d.view?.v2) V.to = 'orig'; V.v2 = 1; imgs[id] = [...(d.imgs || [])]; last[id] = d;
    open_({ ...g, sid: id, ed: d.ed, db: true }, imgs[id].map(x => (x ? '/_blob/' + x : '')), { quiet: true, still });
  }
  async function remove(id) {
    const x = lib.find(q => q.id === id), im = imgs[id] || x?.d.imgs || []; asking = null; dead.add(id); delete pend[id];
    if (S.sid === id) { clearTimeout(dbT); dbT = null; }
    try {
      while (run[id]) await new Promise(r => setTimeout(r, 100));
      await store.del(id); im.forEach(q => q && store.drop(q)); lib = lib.filter(q => q.id !== id);
      if (S.sid === id) { S.sid = S.db = null; strips = strips.filter(z => z?.startsWith('data:')); failed = false; status(); save(); grid(); marks(); }
    } catch (e) { dead.delete(id); libErr = 'המחיקה לא הצליחה. לנסות שוב.'; console.error(e); }
    shelf();
  }
  // ---------- מה האתר למד ----------
  let brain = null, sigK = '';
  const useK = () => { try { return localStorage.getItem('bzuse') !== '0'; } catch { return true; } };
  function brainUI() {
    const L = (lib || []).filter(x => !dead.has(x.id) && x.d.song?.au).map(x => ({ title: x.d.title, song: x.d.song })), sig = (lib || []).map(x => x.id + x.d.ed).join(); if (sig === sigK && brain) return; sigK = sig;
    try { brain = Study.learn(L, C.pitches); } catch (e) { console.error(e); brain = null; }
    const P = brain; $('brain').hidden = !P?.songs; if (!P?.songs) return; const one = (n, a, b) => (n === 1 ? a : n + ' ' + b), cell = (a, b) => `<div><b>${a}</b><span>${b}</span></div>`;
    const top = Object.entries(P.keys).sort((a, b) => b[1] - a[1])[0][0].split('_');
    $('b-cells').innerHTML = cell(P.songs, P.songs === 1 ? 'הקלטה שנלמדה' : 'הקלטות שונות') + cell(P.notes.toLocaleString('en'), 'תווים שניגנת') + (P.cam ? cell(Math.round(P.seen / P.cam * 100) + '%', 'מהם אושרו במצלמה') : '') + cell(C.tonicHe(+top[0], top[1]) + ' ' + C.MODES[top[1]], 'הסולם הנפוץ אצלך') + (P.bent ? cell(P.bent, 'מתיחות מיתר') : '');
    const R = [], tipsAll = []; if (P.gate) R.push(`מחקת ${P.gate.from} תווים קצרים וחלשים. בהקלטות הבאות תווים כאלה, קצרים מ-${Math.round(P.gate.len * 1000)} אלפיות השנייה, יסומנו כספק, ואתה תחליט.`);
    for (const m in P.modes) R.push(`בחרת ידנית ב${C.MODES[m]} ב${one(P.modes[m], 'שיר אחד', 'שירים')}. כשהזיהוי גבולי, הסולם הזה יקבל עדיפות.`);
    if (P.fixes && !P.gate) R.push(`${one(P.fixes, 'תיקון אחד נרשם', 'תיקונים נרשמו')}. כלל חדש נוצר אחרי ארבע מחיקות מאותו סוג.`);
    const cnt = {}; for (const s of Study.unique(L)) try { for (const t of Form.analyse(s.song)?.tips || []) (cnt[t.k] ??= new Set()).add(s.title); } catch {} for (const k in cnt) if (cnt[k].size > 1 && k !== 'tune') tipsAll.push(`${{ tempo: 'שינוי מהירות כשקטע חוזר', even: 'רצפים מהירים לא אחידים', trem: 'טרמולו לא אחיד', finger: 'אצבע שנשמעת חלשה', jump: 'קפיצות יד שמעכבות', short: 'תווים שנחתכים מוקדם' }[k]}: ב-${cnt[k].size} הקלטות.${tipsAll.length ? '' : ' זה הדבר הראשון לעבוד עליו.'}`);
    try { const Z = Study.unique(L).filter(s => s.song.key && !s.song.au.raw.some((x, i, a) => i && x[0] - a[i - 1][0] < .03)).map(s => ({ title: s.title, song: s.song, ...wayOf(s.song) })).filter(x => x.J), c = Journey.common(Z), pc = v => Math.round(v * 100);
      $('b-way').innerHTML = !c ? '' : [`משפט אצלך נמשך בערך ${c.len.toFixed(1)} שניות.`, `${pc(c.home)}% מהמשפטים מגיעים לצליל הבית, ו-${pc(c.open)}% נשארים פתוחים.`, `השיא מגיע בממוצע אחרי ${pc(c.peak.reduce((a, b) => a + b, 0) / c.n)}% מההקלטה.`, c.seeds ? `אותה צורה של גרעין, ${c.seeds[0].q.slice(c.seeds[0].J.motif.at[0], c.seeds[0].J.motif.at[0] + c.seeds[0].J.motif.n).map(x => C.nameHe(C.spell(x.m, c.seeds[0].song.key.pc, c.seeds[0].song.key.mode))).join(' ')}, בונה את ${c.seeds.map(x => x.title).join(' ואת ')}.` : ''].filter(Boolean).map(t => `<li>${esc(t)}</li>`).join(''); $('b-wt').hidden = $('b-way').hidden = !c; } catch (e) { console.error(e); $('b-wt').hidden = $('b-way').hidden = true; }
    if (!R.length) R.push('עוד לא תיקנת תווים. מוחקים או מתקנים תו בלשונית "הוכחה ותיקון", והאתר לומד מזה להקלטה הבאה.');
    $('b-rules').innerHTML = [...tipsAll.slice(0, 2), ...R].map(t => `<li>${esc(t)}</li>`).join(''); $('b-use').checked = useK();
    $('b-ph').innerHTML = P.phrases.slice(0, 5).map((p, i) => `<button data-i="${i}"><b>${p.ms.map(m => C.nameHe(C.spell(m, ...(k => [k.pc, k.mode])(L.find(x => x.title === p.songs[0])?.song.key || { pc: 0, mode: 'minor' })))).join(' ')}</b><small>${p.n} פעמים, ${p.songs.map(esc).join(' וגם ')}</small></button>`).join(''); $('b-pt').hidden = !P.phrases.length;
  }
  $('b-use').onchange = () => { try { localStorage.setItem('bzuse', $('b-use').checked ? '1' : '0'); } catch {} };
  $('b-ph').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; stop(); hush(); quiet(); if (!audio()) return; const p = brain.phrases[+b.dataset.i], t0 = AC.currentTime + .08; if (!sndOk(() => b.click())) return; p.ms.forEach((m, i) => hit(m, t0 + p.ex[i][0] - p.ex[0][0], p.ex[i][1] - p.ex[i][0])); };
  function shelf() {
    brainUI();
    const q = $('find').value.trim(), L = (lib || []).filter(x => !dead.has(x.id) && (!q || String(x.d.title).includes(q)));
    $('find').hidden = !lib || lib.length < 7; $('more').hidden = L.length <= 6 || !!q; $('more').textContent = all_ ? 'הצגת האחרונים בלבד' : `הצגת כל ${L.length} השירים`;
    $('to-write').hidden = !lib || !!lib.length; $('libmsg').textContent = libErr || (!lib ? 'טוען את השירים השמורים' : L.length ? (store.kind === 'local' ? (store.temp ? 'הדפדפן חוסם שמירה, ולכן השירים יימחקו כשהדף ייסגר. לשמור גיבוי לפני כן.' : 'השירים נשמרים במכשיר הזה בלבד. כדאי לשמור גיבוי מדי פעם.') : '') : q ? 'אין שיר בשם הזה.' : 'כאן יופיע כל שיר שתעלה. השמירה אוטומטית.');
    $('songs').innerHTML = (all_ || q ? L : L.slice(0, 6)).map(({ id, d }) => {
      const k = d.song?.key, im = (d.imgs || []).find(Boolean), dt = new Date(+d.made || +d.ed), n = d.song?.bars?.length || 0;
      return `<li class="${id === S.sid ? 'on' : ''}"><button class="so" data-id="${esc(id)}"${id === S.sid ? ' aria-current="true"' : ''}>${im && okImg('/_blob/' + im) ? `<img alt="" loading="lazy" src="/_blob/${im}">` : '<span class="no">♫</span>'}<b>${esc(d.title)}</b><span>${k && C.MODES[k.mode] ? esc(C.tonicHe(+k.pc, k.mode) + ' ' + C.MODES[k.mode]) + ', ' : ''}${n === 1 ? 'תיבה אחת' : n + ' תיבות'}, ${dt.toLocaleDateString('he-IL')}</span></button>` +
        (asking === id ? `<div class="ask">למחוק לתמיד?<button data-yes="${esc(id)}">מחיקה</button><button data-no="1">ביטול</button></div>` : `<button class="sd" data-del="${esc(id)}" aria-label="מחיקת ${esc(d.title)}">מחיקה</button>`) + '</li>';
    }).join('');
  }
  $('songs').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) { asking = b.dataset.del; shelf(); } else if (b.dataset.no) { asking = null; shelf(); } else if (b.dataset.yes) remove(b.dataset.yes);
    else { const x = lib.find(q => q.id === b.dataset.id); if (x) { if (x.id === S.sid) page('score'); else openDoc(x.id, last[x.id] && last[x.id].ed > x.d.ed ? last[x.id] : x.d); } }
  };
  $('find').oninput = shelf; $('more').onclick = () => { all_ = !all_; shelf(); };
  async function library() {
    shelf(); store = await Store.open(cap);
    const T = setTimeout(() => { if (!lib) { libErr = 'השירים השמורים לא נטענים כרגע. ממשיך לנסות.'; shelf(); } }, 10000);
    for (const id in pend) queue(id, pend[id]);
    store.watch((L, sure) => {
      if (!sure && !L.length) return;
      clearTimeout(T); if (!lib) libErr = ''; lib = L; const m = L.find(x => x.id === S.sid);
      if (sure && first) {
        first = false;
        // השיר שהיה פתוח: הגרסה החדשה מבין המכשיר הזה והספרייה קובעת
        if (S.sid && !dbT && !run[S.sid]) {
          if (m) { imgs[S.sid] = [...(m.d.imgs || [])]; S.db = true; if (m.d.ed > (S.ed || 0)) openDoc(m.id, m.d, true); else if (m.d.ed < S.ed) queue(S.sid, body()); }
          else if (S.db) S.sid = S.db = null;
          else if (S.ed) queue(S.sid, body());
        }
        if (S.sid && strips.some(x => x?.startsWith('data:'))) keepImages(S.sid, strips);
        status();
      } else if (m && m.d.ed > (S.ed || 0) && !dbT && !run[S.sid] && !pend[S.sid] && !playing) openDoc(m.id, m.d, true); // גרסה חדשה ממכשיר אחר
      shelf();
    }, e => { clearTimeout(T); console.error(e); libErr = 'החיבור לשירים השמורים נותק. לרענן את הדף.'; lib ??= []; shelf(); });
  }
  addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  // ---------- גיבוי ----------
  const bk = t => ($('bk-msg').textContent = t);
  $('bk-out').onclick = async () => { try { flush(); await new Promise(r => setTimeout(r, 150)); const d = new Date(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await store.dump()], { type: 'application/json' })); a.download = `harmonia-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.json`; a.click(); bk('הגיבוי נשמר כקובץ.'); } catch (e) { console.error(e); bk('הגיבוי לא נשמר. לנסות שוב.'); } };
  $('bk-in').onclick = () => { $('bk-file').value = ''; $('bk-file').click(); };
  $('bk-file').onchange = async () => { const f = $('bk-file').files[0]; if (!f) return; try { const r = await store.load(await f.text()); bk(r.n ? `${r.n === 1 ? 'נוסף שיר אחד' : `נוספו ${r.n} שירים`}${r.same ? `, ו-${r.same} כבר היו כאן` : ''}.` : r.same ? 'כל השירים בקובץ כבר נמצאים כאן.' : 'לא נמצאו שירים בקובץ.'); } catch (e) { console.error(e); bk(e?.code === 'quota_exceeded' ? 'אין מספיק מקום במכשיר.' : 'זה לא קובץ גיבוי של הרמוניה.'); } };
  // ---------- כתיבה במספרים ----------
  let N = { txt: '', pat: 'e', time: '4/4', bpm: 100, sid: null, tun: '', title: '' }, nR = null, nView = null, nAt = null, nT = 0, nTun = '', nFar = false;
  try { N = { ...N, ...JSON.parse(localStorage.getItem('bznum') || '{}') }; } catch {}
  if (!C.TUNINGS[N.tun]) N.tun = '';
  const numOn = () => $('drop').classList.contains('num');
  // שם השיר: כשהשיר כבר פתוח, השם בכתיבה והשם בדף התווים הם אותו שם
  const nLinked = () => !!N.sid && N.sid === S.sid;
  function numName() { if (nLinked() && N.title !== S.title) { N.title = S.title; numKeep(); } if (document.activeElement !== $('n-title')) $('n-title').value = N.title; }
  $('n-title').oninput = () => { N.title = $('n-title').value; numKeep(); if (nLinked()) { S.title = N.title; $('title').value = S.title; save(); } };
  $('n-title').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  const nSong = () => ({ title: '', tun: N.tun, time: N.time.split('/').map(Number), auto: true, key: { pc: 2, mode: 'major' }, bars: nR?.bars || [], sid: N.sid });
  // מציירים ומחשבים על שיר זמני, בלי לגעת בשיר הפתוח
  const withS = (song, f) => { const k = S, a = formK, z = formA; S = song; try { return f(); } finally { S = k; formK = a; formA = z; } };
  const NEX = [['אודה לשמחה', 'q', '4/4', 'D 4 4 5 7 7 5 4 2 0 0 2 4 4/4. 2/8 2/2\nD 4 4 5 7 7 5 4 2 0 0 2 4 2/4. 0/8 0/2'], ["משפט בחיג'אז", 'e', '4/4', 'D 0 1 4 5 7 5 4 1\nD 4 5 4 1 0 _ _ _\nD 7 8 7 5 4 5 4 1\nD 4 1 0 1 0'], ['ריקוד ב-7/8', 'kal', '7/8', 'D 0 3 5 7 5 3\nD 5 3 2 0\nD 0 3 5 7 8 7\nD 5 3 0 2 0']];
  $('n-ex').innerHTML = '<span class="dim">לנסות דוגמה:</span>' + NEX.map((x, i) => `<button data-ex="${i}">${esc(x[0])}</button>`).join('');
  function numTun() { if (!N.tun) N.tun = S.tun; if (nTun === N.tun) return; nTun = N.tun; numGrid(); numGo(); }
  function numGrid() {
    const TU = C.TUNINGS[N.tun], no = !!TU.notab; $('n-no').hidden = !no; $('n-all').hidden = no; if (no) return; const nm = Numbers.names(N.tun), max = nFar ? 24 : 12, lo = nFar ? 12 : 0, dots = Neck.DOTS[TU.dots];
    $('n-grid').style.setProperty('--c', max - lo + 1);
    $('n-grid').innerHTML = TU.s.map((p, s) => `<b class="ns">${strN(p)}<small>${nm[s][0] === '@' ? 'מיתר ' + (s + 1) : nm[s]}</small></b>` + Array.from({ length: max - lo + 1 }, (_, i) => { const f = lo + i; return `<button data-s="${s}" data-f="${f}" class="${f === 0 ? 'open' : ''}${dots.includes(f) ? ' dot' : ''}" aria-label="מיתר ${strN(p)} סריג ${f}, ${C.tonicHe((p + f) % 12, 'major')}"><span>${f}</span><small dir="rtl"></small></button>`; }).join('')).join('');
    $('n-far').textContent = nFar ? 'לסריגים 0–12' : 'לסריגים 12–24'; numNames();
  }
  function numNames() {
    const k = nView && nR.count >= 5 ? { pc: nView.pc, mode: nView.mode } : null, on = k && new Set(C.SCALE[k.mode].map(x => (x + k.pc) % 12)), T = C.TUNINGS[N.tun].s;
    for (const b of $('n-grid').querySelectorAll('button')) { const m = T[+b.dataset.s] + +b.dataset.f; b.lastElementChild.textContent = C.nameHe(C.spell(m, k?.pc ?? 0, k?.mode ?? 'major')); b.classList.toggle('in', !!on?.has(m % 12)); b.classList.toggle('home', !!k && m % 12 === k.pc); }
  }
  function numDraw() { const h = $('n-sheet'); if (!nView || !h.clientWidth) return; withS(nSong(), () => engrave(h, nView, Math.max(260, h.clientWidth - 20), { live: true, cls: 'nh' })); }
  function numGo() {
    clearTimeout(nT); nT = 0; if (C.TUNINGS[N.tun].notab) return; const L = N.txt.trim() ? Numbers.build(N.txt, N.tun, { pat: N.pat, time: N.time.split('/').map(Number) }) : null; nR = L; if (L?.lines && L.lines !== C.TUNINGS[N.tun].s.length) { const t = byLines(L.lines, N.tun); if (C.TUNINGS[t].s.length === L.lines) { N.tun = t; if (numOn()) $('tun').value = t; return numTun(); } } const ok = !!L?.count, say = $('n-say'), W = $('n-bad');
    if (loopR?.b === $('n-play')) loopOff();
    $('n-out').hidden = $('n-act').hidden = !ok; $('n-sum').textContent = `קצב: ${$('n-pat').querySelector(`[data-pat="${N.pat}"]`).textContent}, ${N.time}, מהירות ${N.bpm}`; $('n-ex').hidden = ok; for (const i of ['n-play', 'n-loop', 'n-open']) $(i).disabled = !ok;
    for (const b of $('n-pat').children) b.setAttribute('aria-pressed', b.dataset.pat === N.pat); $('n-time').value = N.time; if (document.activeElement !== $('n-bpm')) $('n-bpm').value = N.bpm;
    $('n-open').textContent = N.sid && N.sid === S.sid ? 'עדכון השיר הפתוח' : 'פתיחה כשיר מלא';
    const B = []; for (const [i, t] of L?.bad || []) { const p = B.at(-1); if (p && p[0] + p[1].length === i) p[1] += t; else B.push([i, t]); }
    const notes = []; if (B.length) notes.push(`לא הבנתי: ${B.slice(0, 4).map(b => `"${b[1]}"`).join(', ')}. דילגתי על זה.`); if (L?.split) notes.push('מספר גדול מ-24 נקרא כספרות נפרדות. עדיף רווח בין סריג לסריג.'); if (L?.lines && L.lines !== C.TUNINGS[N.tun].s.length) notes.push(`בטאב יש ${L.lines} מיתרים, ובכלי שנבחר ${C.TUNINGS[N.tun].s.length}. לבחור כיוונון מתאים.`);
    W.hidden = !notes.length; W.textContent = notes.join(' ');
    if (!ok) { nView = null; numNames(); return; }
    const song = nSong(), keys = C.detectKey(song.bars, N.tun, null), k = keys[0], pcs = new Set(song.bars.flatMap(b => b.ev.flatMap(e => C.pitches(e, N.tun))).map(m => m % 12)), en = L.count >= 5 && pcs.size >= 3; song.key = { pc: k.pc, mode: k.mode };
    nView = withS(song, () => C.buildView(song, 'orig')); const P = song.bars.flatMap(b => b.ev.flatMap(e => C.pitches(e, N.tun))), he = m => C.nameHe(C.spell(m, k.pc, k.mode)), sec = Math.round(song.bars.reduce((a, b) => a + C.barTicks(b), 0) / 48 * 60 / N.bpm);
    say.innerHTML = (en ? `<b>${esc(C.tonicHe(k.pc, k.mode))} ${esc(C.MODES[k.mode])}</b>` : '<b>עוד כמה תווים ואזהה את הסולם</b>') + `<span>${L.count === 1 ? 'תו אחד' : L.count + ' תווים'}, ${song.bars.length === 1 ? 'תיבה אחת' : song.bars.length + ' תיבות'}, ${sec === 1 ? 'שנייה אחת' : sec + ' שניות'}. מ${esc(he(Math.min(...P)))} עד ${esc(he(Math.max(...P)))}.${en && keys[1] ? ` אפשר גם ${esc(C.tonicHe(keys[1].pc, keys[1].mode))} ${esc(C.MODES[keys[1].mode])}.` : ''}</span>`;
    numNames(); numDraw();
  }
  function numSet(txt, at) { N.txt = txt; nAt = at ?? null; $('n-txt').value = txt; numKeep(); numGo(); }
  function numKeep() { try { localStorage.setItem('bznum', JSON.stringify(N)); } catch {} }
  const nHere = () => (nAt == null ? N.txt.length : Math.min(nAt, N.txt.length));
  function numPut(t) { const i = nHere(), a = N.txt.slice(0, i), z = N.txt.slice(i), g = a && !/\s$/.test(a) && !/^\n/.test(t) ? ' ' : '', x = a + g + t; numSet(x + (z && !/^\s/.test(z) ? ' ' : '') + z, z ? x.length : null); const T = $('n-txt'); T.scrollTop = T.scrollHeight; }
  $('n-grid').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const s = +b.dataset.s, f = +b.dataset.f, i = nHere(), cur = i ? Numbers.read(N.txt.slice(0, i), N.tun).cur : -1, nm = Numbers.names(N.tun)[s];
    if (loopR) loopOff(); numPut((cur === s ? '' : nm + ' ') + f); numHear([C.TUNINGS[N.tun].s[s] + f]); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 180);
  };
  $('n-far').onclick = () => { nFar = !nFar; numGrid(); };
  $('n-keys').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; if (k === 'del') { const i = nHere(), a = N.txt.slice(0, i).replace(/(?:\s*(?:@\d|[A-Ga-g])\s+)?\S+\s*$/, ''), z = N.txt.slice(i); return numSet(a + z, z ? a.length : null); } if (k === 'clear') { const was = N.txt, ti = N.title, id = N.sid; N.sid = null; N.title = ''; $('n-title').value = ''; numSet(''); $('n-undo').hidden = !was; $('n-undo').onclick = () => { $('n-undo').hidden = true; N.sid = id; N.title = $('n-title').value = ti; numSet(was); }; return; } if (k === 'nl') return N.txt.trim() && numPut('\n'); numPut(k === 'rest' ? '*' : '_'); };
  $('n-txt').oninput = () => {
    const T = $('n-txt'); let v = T.value, at = T.selectionStart; const nm = Numbers.names(N.tun); $('n-undo').hidden = true;
    // שם מיתר בעברית הופך לאות, אחרת הדפדפן הופך את סדר המספרים שאחריו
    v = v.replace(/(סול|דו|רה|מי|פה|לה|סי)\s*:?(?=\s|\d)/g, (m, h, o) => { const pc = { דו: 0, רה: 2, מי: 4, פה: 5, סול: 7, לה: 9, סי: 11 }[h], s = C.TUNINGS[N.tun].s.findIndex(p => p % 12 === pc); if (s < 0) return m; if (o < at) at += nm[s].length - m.length; return nm[s]; });
    if (v !== T.value) { T.value = v; T.setSelectionRange(at, at); } N.txt = v; nAt = at === v.length ? null : at; numKeep(); clearTimeout(nT); nT = setTimeout(numGo, 160);
  };
  for (const k of ['click', 'keyup', 'blur']) $('n-txt').addEventListener(k, () => { const T = $('n-txt'); nAt = T.selectionStart === T.value.length ? null : T.selectionStart; });
  $('n-ex').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = NEX[+b.dataset.ex]; N.pat = x[1]; N.time = x[2]; N.sid = null; $('n-undo').hidden = true; if (!N.title.trim()) N.title = $('n-title').value = x[0]; numSet(x[3]); };
  $('n-pat').onclick = e => { const b = e.target.closest('button'); if (!b) return; N.pat = b.dataset.pat; numKeep(); numGo(); };
  $('n-time').onchange = () => { N.time = $('n-time').value; numKeep(); numGo(); };
  $('n-bpm').onchange = () => { N.bpm = Math.max(30, Math.min(260, Math.round(+$('n-bpm').value) || 100)); $('n-bpm').value = N.bpm; numKeep(); numGo(); };
  // הצליל לפי הכלי שנבחר בכתיבה, גם כשפתוח שיר של כלי אחר
  const numHear = ps => withS(nSong(), () => sound(ps));
  function numPlay(b, loop, e0) {
    const same = loopR?.b === b; loopOff(); if (same) return; if (nT) numGo(); if (!nView) return; stop(); quiet(); hush(); if (!audio() || !withS(nSong(), () => sndOk(() => numPlay(b, loop, e0)))) return;
    const T = [], q = 60 / N.bpm; let t = 0, last = null, on = !e0; nView.bars.forEach((x, bi) => x.ev.forEach((e, ei) => { if (e0 && e0[0] === bi && e0[1] === ei) on = true; if (!on) return; const d = C.dur(e.src.d).t / 48 * q; if (e.from && last) last.len += d; else T.push((last = { t, len: d, p: e.p, n: e.src.n, b: bi, e: ei })); t += d; }));
    let t0 = AC.currentTime + .1, c = -1, k = 0; const clear = () => { $('n-grid').querySelectorAll('.on').forEach(x => x.classList.remove('on')); $('n-sheet').querySelectorAll('.now').forEach(x => x.classList.remove('now')); };
    const me = (loopR = { b, t: b.textContent, n: [], i: 0, off: clear }); b.textContent = 'עצירה';
    me.i = setInterval(() => {
      const p = AC.currentTime - t0; while (k < T.length && T[k].t < p + .35) { const x = T[k++]; withS(nSong(), () => x.p.forEach(m => me.n.push(hit(m, t0 + x.t, x.len)))); }
      let j = c; while (j + 1 < T.length && T[j + 1].t <= p) j++; if (j !== c) { c = j; clear(); const x = T[c]; x.n.forEach(([s, f], i) => { const g = $('n-grid').querySelector(`[data-s="${s}"][data-f="${f}"]`), W = $('n-wrap'); if (!g) return; g.classList.add('on'); if (i) return; const a = g.getBoundingClientRect(), z = W.getBoundingClientRect(); if (a.left < z.left + 58 || a.right > z.right) W.scrollBy({ left: a.left - z.left - z.width / 2, behavior: 'smooth' }); }); const h = $('n-sheet').querySelector(`.nh[data-b="${x.b}"][data-e="${x.e}"]`), H = $('n-sheet'); if (h) { h.classList.add('now'); const a = h.getBoundingClientRect(), z = H.getBoundingClientRect(); if (a.bottom > z.bottom || a.top < z.top) H.scrollTop += a.top - z.top - 6; } }
      if (p >= t) { if (!loop) { if (p > t + .3) loopOff(); return; } me.n = me.n.slice(-8); t0 += t; k = 0; c = -1; }
    }, 40);
  }
  $('n-play').onclick = () => { if (loopR?.b !== $('n-play')) window.Cloud.log('write', N.title || 'בלי שם'); numPlay($('n-play'), false); }; $('n-loop').onclick = () => numPlay($('n-loop'), true);
  // לחיצה על תו בתצוגה: משמיעה אותו ומעבירה לשם את מקום הכתיבה
  $('n-sheet').onclick = e => { const h = e.target.closest('.nh'); if (!h || !nView) return; const x = nView.bars[+h.dataset.b].ev[+h.dataset.e], at = nR.toks[x.src.k]?.at; if (loopR) loopOff(); numHear(x.p); if (!at?.[1]) return; nAt = at[1] === N.txt.length ? null : at[1]; $('n-sheet').querySelectorAll('.sel').forEach(y => y.classList.remove('sel')); h.classList.add('sel'); if (matchMedia('(hover:hover)').matches) { $('n-txt').focus({ preventScroll: true }); $('n-txt').setSelectionRange(...at); } };
  $('n-open').onclick = () => {
    if (nT) numGo(); if (!nR?.count) return; loopOff(); say(''); const bars = Numbers.bare(nR.bars), time = N.time.split('/').map(Number), nums = { txt: N.txt, pat: N.pat, time: N.time }; clefFor(N.tun); V.to = 'orig'; V.bpm = N.bpm;
    if (N.sid && N.sid === S.sid) { sel = null; change(() => { S.tun = N.tun; S.bars = bars; S.time = time; S.nums = nums; }); page('score'); }
    else { open_({ title: N.title.trim().slice(0, 80) || freshName(), tun: N.tun, time, auto: true, key: S.key, bars, nums }); N.sid = S.sid; numName(); }
    numKeep(); showTab('notes'); numGo();
  };
  $('e-num').onclick = () => {
    const z = S.nums, b = z && Numbers.build(z.txt, S.tun, { pat: z.pat, time: z.time.split('/').map(Number) }), eq = b && JSON.stringify(Numbers.bare(b.bars).map(x => x.ev)) === JSON.stringify(S.bars.map(x => x.ev)), tm = S.time ? S.time.join('/') : '4/4';
    if (![...$('n-time').options].some(o => o.value === tm)) $('n-time').add(new Option(tm, tm));
    N = { ...N, ...(eq ? z : { txt: Numbers.write(S), pat: 'q', time: tm }), bpm: V.bpm, sid: S.sid, tun: S.tun, title: S.title }; numName(); numTun(); numSet(N.txt); tabTo('num'); page('write');
  };
  $('n-txt').value = N.txt; $('n-title').value = N.title;

  const ERR = { images_unavailable: 'האתר לא קורא תמונות. אפשר להקליד את המספרים מהתמונה, והמנגינה נבנית מהם.', not_granted: 'לא ניתן אישור לקריאת התמונה. אפשר לרענן ולאשר, או להזין את הטאב כטקסט.', rate_limited: 'הגעת למגבלת השימוש כרגע. לנסות שוב מאוחר יותר.', session_expired: 'לרענן ולנסות שוב.', image_rejected: 'לא הצלחתי לפתוח את התמונה. לנסות קובץ JPG או PNG.', refused: 'הקריאה של התמונה הזאת נדחתה. לנסות תמונה אחרת.', invalid_json: 'הקריאה יצאה לא שלמה. לנסות שוב, או לחתוך את התמונה לחלקים.', audio: 'לא הצלחתי לפתוח את הקובץ. לנסות MP3, M4A או WAV.', silent: 'הקטע שנבחר שקט.', empty: 'הקובץ הגיע ריק. אם הוא שמור ב-iCloud, לפתוח אותו פעם אחת בגלריה ולנסות שוב.', big: 'הסרטון גדול מאוד. לקצר אותו בגלריה, או ללחוץ על הקריאה תוך כדי נגינה.', unread: 'הדפדפן לא הצליח לקרוא את הקובץ. לנסות שוב, או ללחוץ על הקריאה תוך כדי נגינה.', vaudio: 'הדפדפן לא הצליח להוציא את השמע מהסרטון. ללחוץ על הקריאה תוך כדי נגינה.', vplay: 'הדפדפן הזה לא מצליח לנגן את הסרטון. לנסות דפדפן אחר, או לשמור אותו כ-MP4.', nonotes: 'לא נמצאה כאן מנגינה ברורה. לבחור קטע שבו הכלי מוביל, או לשנות את "מה מתנגן" ולנסות שוב.', engine: 'מנוע הזיהוי לא נטען. לרענן ולנסות שוב.', notab: 'לא מצאתי בתמונה מספרי מיקומים. צריך תמונה של טאב עם מספרי סריגים.', guitar: 'בתמונה יש יותר משישה מיתרים, והאתר קורא עד שישה.', eyes: 'זיהוי הידיים לא נטען בדפדפן הזה. התווים מוכנים, והמיקומים נקבעו לפי השמע בלבד.', video: 'הדפדפן לא מצליח להציג את הסרטון. התווים מוכנים, והמיקומים נקבעו לפי השמע בלבד.', nohands: 'לא רואים את שתי הידיים בסרטון. התווים מוכנים, והמיקומים נקבעו לפי השמע בלבד.', mismatch: 'האצבעות בסרטון לא התאימו לצלילים, ולכן לא השתמשתי בהן. התווים מוכנים, והמיקומים נקבעו לפי השמע בלבד. עוזר לצלם מקרוב, כשרואים את כל הצוואר.', noneck: 'לא הצלחתי לנעול על הסריגים בסרטון. התווים מוכנים, והמיקומים נקבעו לפי השמע בלבד. עוזר לצלם מקרוב, עם אור על הצוואר ובלי תזוזה.' };
  function applyRead({ strips: st, res }, dbl) {
    const ok = res.filter(r => r.a?.tab !== false && Array.isArray(r.a?.systems)), m = ok[0]?.a;
    if (!m) throw { code: 'notab' };
    const nl = ok.map(r => +r.a.stringLines).filter(x => x > 0), lines = nl.length ? Math.max(...nl) : 0;
    if (lines > 6) throw { code: 'guitar' };
    let tun = S.tun; const notes = [], down = m.topLineIsHighest === false;
    const pcs = Array.isArray(m.tuning) ? m.tuning.map(x => { const z = /^([A-G])([#b]?)/i.exec(String(x)); return z ? ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[z[1].toUpperCase()] + (z[2] === '#' ? 1 : z[2] ? -1 : 0) + 12) % 12 : -1; }) : null;
    if (pcs && down) pcs.reverse();
    const found = pcs && Object.keys(C.TUNINGS).find(k => C.TUNINGS[k].s.length === pcs.length && C.TUNINGS[k].s.every((p, i) => p % 12 === pcs[i]));
    if (found) tun = found;
    else {
      if (pcs?.length >= 3) notes.push(`בתמונה מודפס כיוונון שלא מוכר לי (${m.tuning.join(' ')}). השתמשתי בכיוונון שנבחר, כדאי לבדוק.`);
      if (lines >= 3) tun = byLines(lines, tun);
    }
    if (tun !== S.tun) notes.push(`הכיוונון שונה לפי התמונה: ${C.TUNINGS[tun].name}.`);
    clefFor(tun); const n = C.TUNINGS[tun].s.length, bars = [];
    for (const { j, a, b } of res) for (let i = 0; i < j.lines.length; i++) {
      const g = r => C.clean({ bars: (Array.isArray(r?.systems) ? r.systems : []).filter(s => +s?.strip === i + 1).flatMap(s => (Array.isArray(s.bars) ? s.bars : [])) }, n);
      let A = g(a); const B = g(b);
      if (b && !A.length && B.length) { A = B; A.forEach(x => x.ev.forEach(e => (e.flag = { k: 'once' }))); }
      else if (b && A.length) A = C.merge(A, B);
      A.forEach(x => bars.push({ ...x, sys: j.base + i }));
    }
    if (!bars.length) throw { code: 'notab' };
    const T = m.time, time = Array.isArray(T) && T[0] > 0 && T[0] < 33 && [1, 2, 4, 8, 16].includes(+T[1]) ? [+T[0] | 0, +T[1]] : null;
    const song = { title: typeof m.title === 'string' && m.title.trim() ? m.title.trim().slice(0, 80) : freshName(), tun, time, auto: true, key: S.key, bars };
    open_(song, st);
    if (down) { flip(); update(); notes.push('בתמונה המיתר הגבוה למטה, אז הפכתי את הסדר.'); }
    if (m.stringsKnown === false) notes.push('בתמונה לא מסומן על איזה מיתר כל מספר, אז שמתי הכול על המיתר הגבוה. כדאי לבדוק.');
    if (dbl && res.some(r => !r.b)) notes.push('הקריאה השנייה לא הושלמה, אז חלק מהתווים נקראו פעם אחת בלבד.');
    if (!bars.some(b => b.ev.some(e => e.d))) notes.push('בתמונה אין סימון קצב, אז התווים מוצגים בלי משכים. אפשר להוסיף משך לכל תו בתיקון.');
    tell(notes.join(' '));
  }
  async function readImages(files) {
    files = [...files].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic)$/i.test(f.name)); if (!files.length || busy) return;
    say(''); const ctl = busy = new AbortController(), t0 = Date.now(), dbl = $('dbl').checked; let text = 'מכין את התמונה';
    $('prog').hidden = false; $('pick').disabled = true; $('stop').disabled = false;
    const tick = () => { $('ptxt').textContent = `${text} · ${Math.round((Date.now() - t0) / 1000)} שניות`; }, iv = setInterval(tick, 500), bar = p => ($('bar').firstElementChild.style.width = p + '%');
    bar(4); tick();
    try {
      const sample = await cap('sample'); if (!sample) throw { code: 'images_unavailable' };
      const T = C.TUNINGS[S.tun].s.map(p => 'C C# D Eb E F F# G Ab A Bb B'.split(' ')[p % 12]).join(', ');
      const r = await Scan.read(files, { sample, tuning: T, double: dbl, signal: ctl.signal, on: (k, d) => {
        if (k === 'found') { text = d.n === 1 ? 'נמצאה שורה אחת' : `נמצאו ${d.n} שורות`; bar(12); }
        if (k === 'read') { text = d.done ? `הושלמו ${d.done} מתוך ${d.total} קריאות` : 'קורא את המספרים, זה יכול לקחת דקה או שתיים'; bar(15 + 82 * d.done / d.total); }
        tick();
      } });
      applyRead(r, dbl);
    } catch (e) { if (e?.code !== 'cancelled') { say(ERR[e?.code] || 'הקריאה נכשלה. לנסות שוב.'); console.error(e); } }
    finally { clearInterval(iv); busy = null; $('prog').hidden = true; $('pick').disabled = false; $('file').value = ''; }
  }
  $('pick').onclick = () => { $('file').value = ''; $('file').click(); }; $('file').onchange = () => readImages($('file').files); $('stop').onclick = () => { $('stop').disabled = true; busy?.abort(); };
  for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('over', t === 'dragover'); if (t === 'drop') { const f = [...(e.dataTransfer?.files || [])]; if (f[0] && !f[0].type.startsWith('image/')) takeAudio(f[0]); else readImages(f); } });
  addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f[0] && !f[0].type.startsWith('image/')) takeAudio(f[0]); else if (f.length) readImages(f); });

  // ---------- ייצוא ----------
  const PW = 1000, PH = 1414, SC = 2.2;
  async function pages(split) {
    const host = document.createElement('div'); host.style.cssText = `position:absolute;left:-9999px;top:0;width:${PW}px`; host.dir = 'ltr'; document.body.append(host);
    try {
      const { cuts, h, svg } = engrave(host, view, PW - 100, { head: 92, title: 'סולם ' + C.tonicHe(view.pc, view.mode) + ' ' + C.MODES[view.mode] });
      svg.setAttribute('xmlns', NS); svg.setAttribute('width', (PW - 100) * SC); svg.setAttribute('height', h * SC); svg.setAttribute('viewBox', `0 0 ${PW - 100} ${h}`); svg.removeAttribute('style');
      const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)); await im.decode();
      const cutsP = []; let a = 0;
      if (split) { cuts.forEach(([, z], i) => { if (z - a > PH - 110) { cutsP.push([a, cuts[i][0]]); a = cuts[i][0]; } }); }
      cutsP.push([a, h]);
      return cutsP.map(([y0, y1]) => {
        const c = document.createElement('canvas'), H = split ? PH : y1 - y0 + 100; c.width = PW * SC; c.height = Math.round(H * SC);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, y0 * SC, (PW - 100) * SC, (y1 - y0) * SC, 50 * SC, 50 * SC, (PW - 100) * SC, (y1 - y0) * SC); return c;
      });
    } finally { host.remove(); }
  }
  const toBlob = (c, t, q) => new Promise(r => c.toBlob(r, t, q));
  async function pdf() {
    const pg = await pages(true), out = [], off = []; let len = 0; const enc = new TextEncoder(), w = x => { const u = typeof x === 'string' ? enc.encode(x) : x; out.push(u); len += u.length; }, obj = (n, b) => { off[n] = len; w(`${n} 0 obj\n`); b(); w('\nendobj\n'); };
    w('%PDF-1.4\n'); obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => w(`<</Type/Pages/Count ${pg.length}/Kids[${pg.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
    for (let i = 0; i < pg.length; i++) {
      const n = 3 + i * 3, d = new Uint8Array(await (await toBlob(pg[i], 'image/jpeg', .92)).arrayBuffer()), s = 'q 595 0 0 842 0 0 cm /I Do Q';
      obj(n, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`));
      obj(n + 1, () => { w(`<</Type/XObject/Subtype/Image/Width ${pg[i].width}/Height ${pg[i].height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>\nstream\n`); w(d); w('\nendstream'); });
      obj(n + 2, () => w(`<</Length ${s.length}>>\nstream\n${s}\nendstream`));
    }
    const x = len; w(`xref\n0 ${off.length}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${off.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(out, { type: 'application/pdf' });
  }
  function zip(name, text) {
    const e = new TextEncoder(), n = e.encode(name), d = e.encode(text); let c = -1;
    for (const b of d) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } c = ~c >>> 0;
    const rec = (sig, len, f) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true); f(v); return new Uint8Array(v.buffer); };
    const com = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5c21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); };
    const a = rec(0x04034b50, 30, v => com(v, 4)), b = rec(0x02014b50, 46, v => { v.setUint16(4, 20, true); com(v, 6); }), o = a.length + n.length + d.length;
    return new Blob([a, n, d, b, n, rec(0x06054b50, 22, v => { v.setUint16(8, 1, true); v.setUint16(10, 1, true); v.setUint32(12, b.length + n.length, true); v.setUint32(16, o, true); })]);
  }
  async function out(ext, make) {
    $('xmsg').textContent = 'מכין קובץ';
    try {
      const data = await make(), dl = await cap('downloads'), nm = `${(S.title || 'שיר').replace(/[\\/:*?"<>|]/g, ' ').trim()} ${V.to === 'orig' ? 'מקורי' : V.to === 7 ? 'סול' : 'פה'}.${ext}`;
      if (!dl) { if (window.claude?.use) throw 0; const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = nm; a.click(); }
      else await dl.save({ filename: nm, data });
      window.Cloud.log('export', nm);
      $('xmsg').textContent = '';
    } catch (e) { $('xmsg').textContent = e?.code === 'declined' ? '' : 'אי אפשר לשמור קובץ בתצוגה הזאת. לנסות לפתוח את האתר בדפדפן.'; if (e) console.error(e); }
  }
  $('x-pdf').onclick = () => out('pdf', pdf); $('x-png').onclick = () => out('png', async () => toBlob((await pages(false))[0], 'image/png'));
  $('x-xml').onclick = () => out('zip', async () => zip('song.musicxml', C.musicXML(S, view, { clef: V.clef, oct: V.oct[V.clef], low: low() })));

  // ---------- התחלה ----------
  function start(d) {
    try { const l = d?.S ? d : JSON.parse(localStorage.getItem('bz1') || 'null'); restore(l); } catch {}
    try { update(); } catch (e) { console.error(e); S = demo(); strips = []; update(); }
    let lw = $('sheet').clientWidth; const ro = new ResizeObserver(() => { if (Math.abs($('sheet').clientWidth - lw) > 2) { lw = $('sheet').clientWidth; draw(); neck(); marks(); roll(); } }); addEventListener('resize', () => { if (tabNow === 'drill') drill.size(); }); ro.observe($('sheet')); let nw = 0; new ResizeObserver(() => { const w = $('n-sheet').clientWidth; if (w && Math.abs(w - nw) > 2) { nw = w; numDraw(); } }).observe($('n-sheet')); let sw = innerWidth; addEventListener('resize', () => { if (innerWidth !== sw) { sw = innerWidth; neck(); studio(); roll(); } });
    cap('sample'); cap('downloads'); library();
  }
  const learn = Learn.init({ nav: v => page('learn', v),  tuning: () => C.TUNINGS[S.tun], audio, ready: sndOk, hit: (m, at, len, vol) => hit(m, at, len, null, vol), now: () => AC.currentTime, ctx: () => AC, hush: () => { stop(); hush(); quiet(); }, board: boardSVG, strN, heard, key: keyNow, pitch: (b, sr) => pitchNow(b, sr, true), mic: () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) });
  // התווים לתרגול: קשתות מאוחדות לתו אחד, והחזרות לא מוכפלות
  const drillNotes = () => { const o = []; let t = 0; view.bars.forEach((b, bi) => b.ev.forEach((e, ei) => { const d = (C.dur(e.src.d)?.t ?? 48) / 48; if (e.from && o.length) o.at(-1).d += d; else if (e.p.length) o.push({ t, d, p: e.p, b: bi, e: ei, tab: e.tab || [], he: e.sp.map(C.nameHe).join(' ') }); t += d; })); return o; };
  const drill = Drill.init({ notes: drillNotes, sid: () => S.sid || S.title || '', title: () => S.title || 'בלי שם', bpm: () => V.bpm || 90, meter: () => { const m = S.time ? S.time[0] * 4 / S.time[1] : 4; return Math.max(2, Math.min(6, Math.round(m))); }, tuning: () => C.TUNINGS[S.tun], strN, strLat: p => C.TON.major[p % 12], name: m => C.nameHe(C.spell(m, view.pc ?? S.key.pc, S.key.mode)), audio, ready: sndOk, hit: (m, at, len, vol) => hit(m, at, len, null, vol), now: () => AC.currentTime, ctx: () => AC, hush: () => { stop(); hush(); quiet(); }, pitch: (b, sr) => pitchNow(b, sr, true), mic: () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) });
  const school = School.init({ tuning: () => ({ ...C.TUNINGS[N.tun || S.tun], short: 'ה' + C.TUNINGS[N.tun || S.tun].name.split(',')[0] }), strN, audio, ctx: () => AC, now: () => AC.currentTime, hush: () => { stop(); hush(); quiet(); }, ready: f => sndOk(f), hit: (m, at, len, vol) => hit(m, at, len, null, vol),
    go: v => (v === 'scales' ? page('learn') : v === 'quiz' ? (page('learn', 'quiz'), $('l-ask').click()) : page('school', v)), scale: (id, pc) => learn.open(id, pc) });
  document.querySelector('[data-lhub]').onclick = () => page('school');
  page(...pageOf(), { first: true });
  learnUp = learn.refresh; learnOff = learn.quiet; $('th-learn').onclick = () => { const k = look?.mode ? { pc: look.pc, mode: look.mode } : keyNow(); learn.open(k.mode, k.pc); };
  window.__bz = { page, drill, school, learn, showTab, takeAudio, focus, live: () => cam_, applyRead, pdf, pages, state, zip };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
