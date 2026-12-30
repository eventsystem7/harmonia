// עיבוד התמונה בדפדפן: איתור שורות הטאב, חיתוך, חידוד; ואז קריאה כפולה על ידי Claude
(function () {
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

  async function load(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const k = Math.min(1, 3400 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = canvas(im.naturalWidth * k, im.naturalHeight * k), g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  // מפת פיקסלים כהים עם סף מקומי, כדי שצל בצילום לא יפריע
  function binarize(src) {
    const w = 1100, h = Math.max(1, Math.round(src.height * w / src.width)), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); let sum = 0;
    for (let i = 0; i < L.length; i++) sum += L[i] = d[4 * i] * .3 + d[4 * i + 1] * .59 + d[4 * i + 2] * .11;
    if (sum / L.length < 105) for (let i = 0; i < L.length; i++) L[i] = 255 - L[i];
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; } }
    const B = new Uint8Array(w * h), R = 14;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      const m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      B[y * w + x] = L[y * w + x] < m - 13 ? 1 : 0;
    }
    return { B, w, h };
  }

  // זווית ההטיה: הזווית שבה הקווים האופקיים הכי מרוכזים
  function skew({ B, w, h }) {
    const px = []; for (let y = 0; y < h; y++) for (let x = y % 3; x < w; x += 3) if (B[y * w + x]) px.push(x - w / 2, y);
    if (px.length < 200) return 0;
    const test = a => {
      const t = Math.tan(a * Math.PI / 180), H = new Float64Array(h + 400); let s = 0;
      for (let i = 0; i < px.length; i += 2) { const y = Math.round(px[i + 1] - px[i] * t) + 200; if (y >= 0 && y < H.length) H[y]++; }
      for (const v of H) s += v * v; return s;
    };
    let best = 0, bs = test(0) * 1.03;
    for (let a = -7; a <= 7; a += .25) { const s = test(a); if (s > bs) { bs = s; best = a; } }
    if (best) for (let a = best - .2; a <= best + .2; a += .05) { const s = test(a); if (s > bs) { bs = s; best = a; } }
    return best;
  }
  function rotate(src, a) {
    const c = canvas(src.width, src.height), g = c.getContext('2d');
    g.fillStyle = '#888'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    g.translate(c.width / 2, c.height / 2); g.rotate(-a * Math.PI / 180); g.drawImage(src, -c.width / 2, -c.height / 2); return c;
  }

  // שורות אופקיות ארוכות → קבוצות של קווים במרווח אחיד
  function findSystems({ B, w, h }) {
    const sc = new Float32Array(h);
    for (let y = 1; y < h - 1; y++) {
      let n = 0;
      for (let x = 0; x < w; x++) if (B[(y - 1) * w + x] || B[y * w + x] || B[(y + 1) * w + x]) n++;
      sc[y] = n / w;
    }
    const lines = [];
    for (let y = 1; y < h - 1; y++) if (sc[y] > .52) {
      let e = y; while (e < h - 1 && sc[e + 1] > .52) e++;
      if (e - y < 9) lines.push((y + e) / 2);
      y = e;
    }
    const groups = []; let cur = [];
    for (const y of lines) {
      if (cur.length) {
        const gap = y - cur.at(-1), ref = cur.length > 1 ? (cur.at(-1) - cur[0]) / (cur.length - 1) : null;
        if (gap > w * .045 || (ref && (gap > ref * 1.6 || gap < ref * .5))) { groups.push(cur); cur = []; }
      }
      cur.push(y);
    }
    if (cur.length) groups.push(cur);
    return groups.filter(g => g.length >= 3 && g.length <= 6);
  }

  function rowsByBlank({ B, w, h }) {
    const on = []; for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += B[y * w + x]; on.push(n > 2); }
    const bands = []; let s = -1, gap = 0;
    for (let y = 0; y <= h; y++) {
      if (y < h && on[y]) { if (s < 0) s = y; gap = 0; }
      else if (s >= 0 && (++gap > 9 || y === h)) { bands.push([s, y - gap + 1]); s = -1; gap = 0; }
    }
    // איחוד לגובה סביר, בלי לחתוך שורה
    const max = w * .42, out = [];
    for (const b of bands) { const p = out.at(-1); if (p && b[1] - p[0] < max) p[1] = b[1]; else out.push([...b]); }
    return out;
  }

  function crop(src, y0, y1) {
    const k = Math.max(.4, Math.min(2.5, 1700 / src.width)), h = Math.max(20, y1 - y0), c = canvas(src.width * k, h * k), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, y0, src.width, h, 0, 0, c.width, c.height);
    return c;
  }

  function slice(src) {
    let bin = binarize(src); const tilt = skew(bin);
    if (Math.abs(tilt) >= .1) { src = rotate(src, tilt); bin = binarize(src); }
    const k = src.height / bin.h;
    let gr = findSystems(bin);
    // חמשה של תווים שמודפסת מעל הטאב נשארת איתו באותה רצועה
    const kinds = new Set(gr.map(g => g.length));
    if (kinds.has(5) && [3, 4, 6].some(n => kinds.has(n))) {
      const m = [];
      for (let i = 0; i < gr.length; i++) {
        if (gr[i].length === 5 && gr[i + 1] && gr[i + 1].length !== 5) { m.push(Object.assign([...gr[i], ...gr[i + 1]], { n: gr[i + 1].length })); i++; }
        else m.push(gr[i]);
      }
      gr = m;
    }
    let cuts;
    if (gr.length) {
      cuts = gr.map((g, i) => {
        const sp = (g.at(-1) - g[0]) / (g.length - 1), pad = Math.max(sp * 4, 40);
        const up = i ? Math.max(g[0] - pad, (gr[i - 1].at(-1) + g[0]) / 2) : Math.max(0, g[0] - pad);
        const dn = gr[i + 1] ? Math.min(g.at(-1) + pad, (g.at(-1) + gr[i + 1][0]) / 2) : Math.min(bin.h, g.at(-1) + pad);
        return { y0: up * k, y1: dn * k, lines: g.n || g.length };
      });
    } else {
      cuts = rowsByBlank(bin).map(([a, b]) => ({ y0: Math.max(0, a - 6) * k, y1: Math.min(bin.h, b + 6) * k, lines: 0 }));
      if (!cuts.length) cuts = [{ y0: 0, y1: src.height, lines: 0 }];
    }
    return cuts.map(c => ({ c: crop(src, c.y0, c.y1), lines: c.lines }));
  }

  const blob = (c, q = .93) => new Promise(r => c.toBlob(r, 'image/jpeg', q));
  function shrink(c, max) { const k = Math.min(1, max / Math.max(c.width, c.height)), o = canvas(c.width * k, c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o; }

  const prompt = (n, lines, tuning, second) => `You are transcribing fretted-instrument tablature (bouzouki, guitar or similar) from images. Accuracy matters more than speed: every number must be exactly what is printed.

IMAGES: the first image is the whole page, for context only (title, tuning, time signature). The next ${n} image(s) are strips cut from that page, in reading order, enlarged. Transcribe ONLY the strips, each strip once, numbered 1 to ${n}.
${lines.some(Boolean) ? `A line detector counted these string lines per strip: ${lines.map((x, i) => `strip ${i + 1}: ${x || '?'}`).join(', ')}. Check it by eye.` : 'No string lines were detected automatically. The page may be plain rows of numbers.'}

HOW TO READ
- The numbers are FRET numbers (0 = open string, up to 24). The line a number sits on is the STRING. Line 1 is the TOP printed line, counting down.
- Music reads left to right, even if the page has Hebrew text.
- Two digits touching or very close on the same line are one number (10 to 24). Two separate numbers on one line are two notes.
- Numbers stacked in one vertical column are one event (a chord or double stop). Numbers at different horizontal positions are separate events, even on different lines.
- Judge the line by the vertical centre of the digit relative to the lines. Check each digit twice: 1/7, 3/8, 5/6, 0/6/9, 2/7.
- NOT notes: bar numbers, page numbers, finger numbers beside the notes or in circles, time signatures, tempo, tuplet "3" above a bracket, volta "1." "2.", chord diagrams. Ignore h, p, slides, bends, vibrato and tremolo marks but keep their numbers. Skip muted "x".
- If the page has no string lines, but writes the string another way (a letter, a circled or Roman numeral, a separate row per string), convert it to the line number, with 1 = highest pitched string. If nothing indicates the string, use line 1 and set "stringsKnown": false.
- If standard notation is printed above the tab, use it for the rhythm and to cross-check the frets. Transcribe the music once, not twice.
- Rhythm: give "d" only when the page prints it (stems, beams, flags, or standard notation). Otherwise null. Never guess it.
- Chord names printed above (Dm, A7, Gm) go in "c" of the event they stand over, in Latin letters.
- If any number is blurred, cut off or ambiguous, give your best reading and add "u": true to that event. Do not leave it out.
- If a strip has no tablature (a title, lyrics only), return it with "bars": [].

${second ? 'METHOD: go through each strip column by column from the left edge to the right edge. At each column ask which lines carry a number. Afterwards count the events per bar on the image and compare with your list.' : `METHOD: go through each strip one string line at a time, noting every number and its horizontal position. Then merge the lines by horizontal position into events. Afterwards re-check each bar against the image.`}

The player currently has this tuning selected, from the top line down: ${tuning}. Report the page's own tuning if printed.

Reply with ONLY this JSON:
{"tab": true, "title": string or null, "stringLines": number of string lines, "stringsKnown": true, "topLineIsHighest": true or false (false only if the printed string labels show the top line is the LOWEST string), "tuning": printed string names from the top line down, like ["D","A","F","C"], or null, "time": [4,4] or null, "systems": [{"strip": 1, "bars": [{"ev": [{"n": [[line, fret]], "d": "8"}]}]}]}
Event fields: "n" list of [line, fret]; "d" one of "w","h","q","8","16","32", plus "." if dotted, plus "t" if in a triplet, or null; optional "c" chord name, "u": true if unsure, "r": 1 with "n": [] for a printed rest. A bar may carry "rs": true (repeat starts) or "re": true (repeat ends). Split bars only at printed bar lines; if there are none, return one bar per strip.
If the page is not numbered tablature at all, reply {"tab": false}.`;

  // מחזיר {strips, parts:[{sys,bars}], meta}
  async function read(files, opt) {
    const { sample, tuning, double, signal, on } = opt;
    on('prep');
    const lim = await sample.limits().catch(() => null);
    if (!lim?.images) throw { code: 'images_unavailable' };
    const per = Math.max(1, Math.min(4, (lim.images.maxCount || 2) - 1));
    const jobs = [], strips = [];
    for (const f of files) {
      let src; try { src = await load(f); } catch { throw { code: 'image_rejected' }; }
      const parts = slice(src), page = await blob(shrink(src, 1500), .88);
      for (let i = 0; i < parts.length; i += per) {
        const g = parts.slice(i, i + per);
        jobs.push({ base: strips.length, lines: g.map(x => x.lines), imgs: [page, ...(await Promise.all(g.map(x => blob(x.c))))] });
        g.forEach(x => strips.push(shrink(x.c, 1400).toDataURL('image/jpeg', .82)));
      }
    }
    on('found', { n: strips.length });
    let done = 0; const total = jobs.length * (double ? 2 : 1);
    const ask = async (j, second) => {
      const r = await sample.json(prompt(j.lines.length, j.lines, tuning, second), { images: j.imgs, modelTier: 'complex', signal });
      on('read', { done: ++done, total }); return r;
    };
    on('read', { done, total });
    const res = [];
    for (const j of jobs) {
      const [a, b] = await Promise.all([ask(j, false), double ? ask(j, true).catch(e => { if (e?.code === 'cancelled') throw e; return null; }) : null]);
      res.push({ j, a, b });
    }
    return { strips, res };
  }
  window.Scan = { read, load, slice };
})();
