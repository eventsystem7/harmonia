// תרגול שיר: מחלקים למשפטים, מקשיבים לנגינה במיקרופון ואומרים מה יצא נכון, מה לא, ומתי להעלות מהירות
(function (root) {
  const mod = (a, n) => ((a % n) + n) % n, med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  // ---------- חלוקה למשפטים: חותכים אחרי תו ארוך, אחרי הפסקה או בקו תיבה, ושומרים על אורך שאפשר לזכור ----------
  function split(N) {
    if (N.length < 3) return N.length ? [[0, N.length - 1]] : []; const md = med(N.map(x => x.d)) || 1, n = N.length;
    const cut = i => { if (i === n - 1) return 0; const a = N[i], b = N[i + 1], gap = b.t - (a.t + a.d); return Math.min(1.6, Math.max(0, (b.t - a.t) / md - 1) * .7) + (gap > .2 ? .7 : 0) + (b.b !== a.b ? .35 : 0) - 1; };
    const B = [0], from = []; for (let j = 1; j <= n; j++) { B[j] = -1e9; for (let i = Math.max(0, j - 14); i < j; i++) { const L = j - i, s = B[i] + cut(j - 1) - ((L - 9) / 5) ** 2 * (L < 4 ? 2 : 1); if (s > B[j]) { B[j] = s; from[j] = i; } } }
    const out = []; for (let j = n; j > 0; j = from[j]) out.unshift([from[j], j - 1]); return out;
  }
  // ---------- שמיעה: גובה צליל כל 12 אלפיות, ומהם תווים ----------
  function shrink(x, sr) { const k = sr / 22050; if (k < 1.01) return x; const n = Math.floor(x.length / k), y = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / (b - a); } return y; }
  function pitchAt(x, a, W, lo, hi) {
    let e = 0; for (let i = 0; i < W; i++) e += x[a + i] * x[a + i]; const rms = Math.sqrt(e / W); if (rms < .0025) return [null, rms];
    const D = new Float32Array(hi + 2); let mx = 0, zero = false; for (let l = lo; l <= hi + 1; l++) { let c = 0, m = 0; for (let i = 0; i < W; i += 2) { const p = x[a + i], q = x[a + i + l]; c += p * q; m += p * p + q * q; } D[l] = m ? 2 * c / m : 0; if (D[l] < .3) zero = true; if (zero && D[l] > mx) mx = D[l]; }
    if (mx < .72) return [null, rms]; zero = false;
    for (let l = lo + 1; l <= hi; l++) { if (D[l] < .3) zero = true; if (zero && D[l] > mx * .92 && D[l] >= D[l - 1] && D[l] >= D[l + 1]) { const p = l + .5 * (D[l - 1] - D[l + 1]) / (D[l - 1] - 2 * D[l] + D[l + 1] || 1); return [69 + 12 * Math.log2(22050 / p / 440), rms]; } }
    return [null, rms];
  }
  function hear(raw, sr, min = 48, max = 84) {
    const x = shrink(raw, sr), H = 256, W = 900, f = m => 440 * 2 ** ((m - 69) / 12), lo = Math.max(12, Math.floor(22050 / f(max + 13))), hi = Math.min(520, Math.ceil(22050 / f(Math.max(33, min - 6)))), F = Math.floor((x.length - W - hi - 2) / H), M = [], E = [];
    for (let i = 0; i < F; i++) { const [m, r] = pitchAt(x, i * H, W, lo, hi); M.push(m); E.push(r); }
    // פריטה: קפיצה בעוצמה בחלון קצר
    const S = []; for (let i = 0; i < F; i++) { let e = 0; for (let k = 0; k < H; k++) e += x[i * H + k] ** 2; S.push(Math.sqrt(e / H)); } const pk = Math.max(...S, 1e-6), at = [];
    for (let i = 2; i < F - 1; i++) { const p = Math.min(S[i - 1], S[i - 2]) + pk * .012, r = Math.max(S[i], S[i + 1]) / p; if (r > 1.55 && S[i] > pk * .06 && (!at.length || i - at.at(-1) > 5)) at.push(i); }
    const Q = M.map((_, i) => { const w = M.slice(Math.max(0, i - 2), i + 3).filter(v => v != null); return w.length >= 3 ? med(w) : null; }), out = []; let c = null, off = 0; const hit = new Set(at);
    const end = i => { if (c) { c.e = i * H / 22050; const v = c.v.slice(Math.min(2, c.v.length - 1)); c.m = med(v); if (c.e - c.t >= .045) out.push(c); } c = null; };
    for (let i = 0; i < F; i++) {
      const q = Q[i]; if (q == null) { if (c && ++off > 5) end(i - 5); continue; } off = 0;
      const jump = c && Math.abs(q - med(c.v.slice(-6))) > .6 && [1, 2, 3].every(k => Q[i + k] == null || Math.abs(Q[i + k] - q) < .5), re = c && [...Array(3)].some((_, k) => hit.has(i - k)) && i - c.i > 7 && !c.used?.has(i);
      if (!c || jump || re) { const o = at.filter(z => z <= i + 1 && z >= i - 9).at(-1) ?? i; end(i); c = { t: o * H / 22050, i, v: [], a: S[i] }; } c.v.push(q); c.a = Math.max(c.a, S[i]);
    }
    end(F); return out.filter(n => n.a > pk * .05).map(({ t, e, m, a }) => ({ t, e, m, a: a / pk }));
  }
  // ---------- השוואה: מה היה צריך להישמע מול מה שנשמע. איחור קבוע (רמקול, מיקרופון) מתקזז ----------
  const same = (p, m) => p.some(q => Math.abs(mod(q - m + 6, 12) - 6) < .55);
  function align(W, G, off, beat) {
    const n = W.length, m = G.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), T = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
    for (let i = 1; i <= n; i++) { D[i][0] = i * 1.1; T[i][0] = 1; } for (let j = 1; j <= m; j++) { D[0][j] = D[0][j - 1] + .35 + .35 * G[j - 1].a; T[0][j] = 2; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const dt = Math.abs(G[j - 1].t - off - W[i - 1].t) / beat, c = D[i - 1][j - 1] + (same(W[i - 1].p, G[j - 1].m) ? 0 : 1.05) + Math.min(2, dt * .9), u = D[i - 1][j] + 1.1, l = D[i][j - 1] + .35 + .35 * G[j - 1].a, v = Math.min(c, u, l); D[i][j] = v; T[i][j] = v === c ? 0 : v === u ? 1 : 2; }
    const P = Array(n).fill(-1), X = []; let i = n, j = m; while (i || j) { const k = i && j ? T[i][j] : i ? 1 : 2; if (k === 0) P[--i] = --j; else if (k === 1) i--; else X.push(--j); } return { c: D[n][m], P, X };
  }
  function grade(W, G, beat) {
    let best = null; for (let o = -.15; o <= .55; o += .025) { const r = align(W, G, o, beat); r.c += Math.abs(o - .1) * .15; if (!best || r.c < best.c) best = { ...r, o }; }
    const good = W.map((w, i) => best.P[i] >= 0 && same(w.p, G[best.P[i]].m)), dts = W.map((w, i) => (good[i] ? G[best.P[i]].t - w.t : null)), off = med(dts.filter(v => v != null)), tol = Math.max(.07, Math.min(.16, beat * .17));
    const notes = W.map((w, i) => {
      const j = best.P[i]; if (j < 0) { const pj = i ? best.P[i - 1] : -1, g = G[pj]; if (g && w.p.join() === W[i - 1].p.join() && good[i - 1] && g.e - off > w.t + .05) return { k: 'held' }; return { k: 'miss' }; }
      if (!good[i]) return { k: 'wrong', m: Math.round(G[j].m) }; const d = dts[i] - off; return Math.abs(d) > tol ? { k: d > 0 ? 'late' : 'early', d } : { k: 'ok', d };
    });
    const pitch = notes.filter(x => !['miss', 'wrong'].includes(x.k)).length, time = notes.filter(x => x.k === 'ok' || x.k === 'held').length, extra = best.X.filter(j => G[j].a > .3 && G[j].e - G[j].t > .09).length;
    return { notes, pitch, time, extra, n: W.length, off, pass: pitch >= Math.ceil(W.length * .9) && time >= Math.ceil(W.length * .75) && extra <= Math.max(1, W.length * .2), silent: !G.length };
  }
  // המהירות הבאה: עולים רק אחרי משפט נקי, ויורדים כשרוב התווים לא יצאו
  const nextPct = (pct, r) => (r.pass ? Math.min(100, pct + (r.time === r.n && pct < 80 ? 15 : 10)) : r.pitch < r.n * .7 ? Math.max(30, pct - 10) : pct);

  // ---------- המסך ----------
  function init(app) {
    const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); let N = [], P = [], k = 0, pct = 50, run = null, res = null, key = '', done = {};
    const store = { get: () => { try { return JSON.parse(localStorage.getItem('bzdrill') || '{}'); } catch { return {}; } }, set: () => { try { const a = store.get(); a[key] = { at: Date.now(), d: done, k }; const L = Object.entries(a).sort((x, y) => y[1].at - x[1].at).slice(0, 60); localStorage.setItem('bzdrill', JSON.stringify(Object.fromEntries(L))); } catch {} } };
    const ph = () => N.slice(P[k][0], P[k][1] + 1), beat = () => 60 / (app.bpm() * pct / 100);
    function load() {
      N = app.notes(); P = split(N); const h = N.reduce((a, x) => (a * 31 + x.p[0] * 7 + Math.round(x.d * 12)) >>> 0, 7).toString(36), nk = app.sid() + ':' + h; if (nk !== key) { off(); key = nk; const s = store.get()[key]; done = s?.d || {}; k = Math.min(s?.k || 0, Math.max(0, P.length - 1)); res = null; pct = start(); }
      $('dr-none').hidden = P.length > 0; $('dr-body').hidden = !P.length; if (P.length) draw();
    }
    const start = () => { const d = done[k] || 0; return d >= 100 ? 100 : d ? Math.min(100, d + 10) : app.bpm() > 150 ? 40 : 50; };
    function go(i) { off(); k = Math.max(0, Math.min(P.length - 1, i)); res = null; pct = start(); store.set(); draw(); }
    // טאב של המשפט: מיתרים, מספרים ושמות התווים, משמאל לימין כמו בתווים
    function strip() {
      const A = ph(), T = app.tuning(), nt = T.notab, S = T.s.length, W = Math.max(300, $('dr-strip').clientWidth || 340), t0 = A[0].t, sp = A.at(-1).t + A.at(-1).d - t0 || 1, L = 30, R = 16, gap = 30, H = nt ? 74 : S * gap + 48;
      // רווח מינימלי בין תווים, כדי שגם שש־עשריות ייקראו
      const w = A.map((x, i) => Math.max(.55, Math.sqrt(((A[i + 1]?.t ?? x.t + x.d) - x.t) / (sp / A.length)))), sum = w.reduce((a, b) => a + b), X = []; w.reduce((a, b) => (X.push(L + 12 + (W - L - R - 12) * a / sum), a + b), 0); strip.X = X;
      const y = s => 22 + s * gap; let o = ''; if (!nt) for (let s = 0; s < S; s++) o += `<line x1="${L}" x2="${W}" y1="${y(s)}" y2="${y(s)}" stroke="var(--line)"/><text x="4" y="${y(s) + 5}" class="st">${esc(app.strLat(T.s[s]))}</text>`;
      const small = (W - 40) / A.length < 30;
      A.forEach((x, i) => { const r = res?.notes[i], c = r ? (r.k === 'ok' || r.k === 'held' ? 'g' : r.k === 'late' || r.k === 'early' ? 'y' : 'r') : ''; o += `<g class="dn ${c}" data-i="${i}">` + (nt ? `<circle cx="${X[i]}" cy="26" r="13"/><text x="${X[i]}" y="31">${i + 1}</text>` : (x.tab.length ? x.tab : [[0, '']]).map(([s, f]) => `<circle cx="${X[i]}" cy="${y(s)}" r="${small ? 11 : 13}"/><text x="${X[i]}" y="${y(s) + 5}">${f}</text>`).join('')) + `<text class="nm" x="${X[i]}" y="${H - (small && i % 2 ? 2 : 15)}">${esc(x.he)}</text>` + (r ? `<text class="mk" x="${X[i]}" y="${nt ? 9 : 7}">${{ ok: '✓', held: '✓', late: '→', early: '←', wrong: '✗', miss: '○' }[r.k]}</text>` : '') + '</g>'; });
      $('dr-strip').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" direction="ltr" role="img" aria-label="${esc(A.map(x => x.he).join(', '))}">${o}</svg>`; $('dr-strip').querySelector('svg').style.direction = 'ltr';
    }
    const light = i => { $('dr-strip').querySelectorAll('.dn').forEach(g => g.classList.toggle('on', +g.dataset.i === i)); };
    function draw() {
      const full = P.filter((_, i) => done[i] >= 100).length; $('dr-n').textContent = `משפט ${k + 1} מתוך ${P.length}`; $('dr-bar').max = P.length * 100; $('dr-bar').value = P.reduce((a, _, i) => a + (done[i] || 0), 0); $('dr-sum').textContent = full === P.length ? 'כל המשפטים נקיים במהירות מלאה. עכשיו אפשר לנגן את השיר ברצף.' : full ? `${full === 1 ? 'משפט אחד מוכן' : full + ' משפטים מוכנים'} במהירות מלאה` : 'עוד אין משפט מוכן במהירות מלאה';
      $('dr-prev').disabled = !k; $('dr-next').disabled = k === P.length - 1; $('dr-pct').textContent = `${pct}%`; $('dr-real').textContent = `${Math.round(app.bpm() * pct / 100)} BPM מתוך ${Math.round(app.bpm())}`; $('dr-best').textContent = done[k] ? `יצא נקי ב־${done[k]}%` : 'עוד לא יצא נקי'; $('dr-list').innerHTML = P.map((_, i) => `<option value="${i}"${i === k ? ' selected' : ''}>משפט ${i + 1}, תיבה ${N[P[i][0]].b + 1}${done[i] >= 100 ? ', מוכן' : done[i] ? `, ${done[i]}%` : ''}</option>`).join('');
      strip(); say();
    }
    function say(h, cls) { const e = $('dr-say'); if (h != null) { e.innerHTML = h; e.className = cls || ''; e.hidden = !h; return; } if (!res) { e.hidden = true; return; } e.hidden = false; e.className = res.pass ? 'ok' : 'no'; e.innerHTML = verdict(); }
    const ms = d => Math.round(Math.abs(d) * 100) / 100;
    function verdict() {
      const A = ph(), r = res; if (r.silent) return '<b>לא שמעתי נגינה.</b><p>לקרב את המכשיר לכלי, ולנגן מיד אחרי הספירה.</p>'; const L = [], bad = r.notes.map((x, i) => [x, i]);
      const nm = i => `התו ה־${i + 1} (${esc(A[i].he)})`; for (const [x, i] of bad.filter(([x]) => x.k === 'wrong').slice(0, 3)) L.push(`${nm(i)}: נשמע ${esc(app.name(x.m))}.`); const miss = bad.filter(([x]) => x.k === 'miss'); if (miss.length) L.push(miss.length > 3 ? `${miss.length} תווים לא נשמעו.` : miss.map(([, i]) => nm(i)).join(', ') + (miss.length > 1 ? ' לא נשמעו.' : ' לא נשמע.'));
      const late = bad.filter(([x]) => x.k === 'late'), early = bad.filter(([x]) => x.k === 'early'), T = (a, w) => a.length && L.push(a.length > 2 ? `${a.length} תווים ${w === 'late' ? 'מאחרים' : 'מקדימים'}.` : a.map(([x, i]) => `${nm(i)} ${w === 'late' ? 'מאחר' : 'מקדים'} ב־${ms(x.d)} שניות`).join(', ') + '.'); T(late, 'late'); T(early, 'early'); if (r.extra) L.push(r.extra === 1 ? 'נשמע תו אחד מיותר.' : `נשמעו ${r.extra} תווים מיותרים.`);
      const nx = nextPct(r.pct, r), head = r.pass ? (r.pct >= 100 ? 'המשפט מוכן, במהירות מלאה.' : `יצא נקי ב־${r.pct}%.`) : `${r.pitch} מתוך ${r.n} תווים נכונים.`;
      return `<b>${head}</b>${L.length ? `<ul>${L.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<p>${r.pass ? (r.pct >= 100 ? (k < P.length - 1 ? 'אפשר לעבור למשפט הבא.' : 'זה היה המשפט האחרון.') : `העליתי ל־${nx}%.`) : nx < r.pct ? `הורדתי ל־${nx}%. לנגן לאט ונקי.` : 'נשארים באותה מהירות עד שיוצא נקי.'}</p>${r.pass && r.pct >= 100 && k < P.length - 1 ? '<button class="main" id="dr-on">למשפט הבא</button>' : ''}`;
    }
    const busy = (id, t) => { for (const b of ['dr-hear', 'dr-step', 'dr-go']) { const e = $(b); e.dataset.t ??= e.textContent; e.disabled = !!id && b !== id; e.textContent = b === id ? t : e.dataset.t; } };
    function off() { if (!run) return; const r = run; run = null; clearInterval(r.i); clearTimeout(r.to); r.src?.forEach(s => { try { s.stop(); } catch {} }); try { r.mic?.disconnect(); r.sp?.disconnect(); r.z?.disconnect(); } catch {} r.st?.getTracks().forEach(t => t.stop()); busy(); light(-1); $('dr-count').hidden = true; }
    function hearIt() {
      if (run) return off(); app.hush(); if (!app.audio() || !app.ready(hearIt)) return; res = null; draw(); const A = ph(), q = beat(), z = app.now() + .15, t0 = A[0].t, me = (run = { src: [] }); busy('dr-hear', 'עצירה');
      A.forEach(x => x.p.forEach(p => { const s = app.hit(p, z + (x.t - t0) * q, x.d * q, .8); if (s) me.src.push(s); })); const tot = (A.at(-1).t + A.at(-1).d - t0) * q;
      me.i = setInterval(() => { const t = app.now() - z; let j = -1; A.forEach((x, i) => { if ((x.t - t0) * q <= t) j = i; }); light(j); if (t > tot + .25) off(); }, 40);
    }
    async function open(me) { try { const st = await app.mic(); if (run !== me) { st.getTracks().forEach(t => t.stop()); return false; } me.st = st; me.mic = app.ctx().createMediaStreamSource(st); return true; } catch (e) { console.warn(e?.name || e); if (run === me) { off(); say('<b>המיקרופון חסום.</b><p>לאשר גישה למיקרופון בהגדרות הדפדפן ולנסות שוב. אפשר בינתיים ללחוץ "לשמוע" ולנגן יחד.</p>', 'no'); } return false; } }
    // צליל אחרי צליל: מחכים לכל תו, בלי קצב
    async function step() {
      if (run) return off(); app.hush(); if (!app.audio()) return; res = null; draw(); const me = (run = { src: [] }); busy('dr-step', 'עצירה'); say('פותח את המיקרופון'); if (!(await open(me))) return;
      const an = app.ctx().createAnalyser(), buf = new Float32Array(4096), A = ph(); an.fftSize = 4096; me.mic.connect(an); let i = 0, ok = 0, bad = 0, lastA = 0, need = false, slips = new Set();
      const tell = t => { light(i); const x = A[i], T = app.tuning(), p = x.tab?.[0]; say(`<b class="big">${esc(x.he)}</b><p>${p && !T.notab ? `מיתר ${esc(app.strN(T.s[p[0]]))}, ${p[1] ? 'סריג ' + p[1] : 'פתוח'}. ` : ''}${t || 'מקשיב'}</p>`); }; tell();
      me.i = setInterval(() => {
        an.getFloatTimeDomainData(buf); let e = 0; for (let z = 3072; z < 4096; z++) e += buf[z] ** 2; e = Math.sqrt(e / 1024); const attack = e > lastA * 1.5 && e > .004; lastA = Math.max(e, lastA * .8); if (attack) need = false; const m = app.pitch(buf, app.ctx().sampleRate); if (m == null) { ok = bad = 0; if (e < .003) need = false; return; }
        if (need) return; if (same(A[i].p, m)) { bad = 0; if (++ok < 2) return; ok = 0; const pr = A[i]; i++; if (i >= A.length) { off(); say(`<b>עברת על כל המשפט.</b><p>${slips.size ? `${slips.size === 1 ? 'בתו אחד' : `ב־${slips.size} תווים`} נשמע קודם צליל אחר.` : 'כל התווים יצאו בפעם הראשונה.'} עכשיו לנסות "לנגן בקצב".</p>`, 'ok'); return; } need = pr.p.some(q => same(A[i].p, q)); tell('נכון'); return; }
        ok = 0; if (i && same(A[i - 1].p, m)) return; if (++bad === 5) { slips.add(i); tell(`נשמע ${esc(app.name(Math.round(m)))}`); }
      }, 55);
    }
    // בקצב: ספירה לאחור, מקליטים את המשפט ובודקים אחרי שנגמר
    async function perform() {
      if (run) return off(); app.hush(); if (!app.audio()) return; res = null; draw(); const me = (run = { src: [], buf: [] }); busy('dr-go', 'עצירה'); say('פותח את המיקרופון'); if (!(await open(me))) return; say('');
      const ac = app.ctx(), q = beat(), A = ph(), t0 = A[0].t, cnt = app.meter(), z = ac.currentTime + .35, go = z + cnt * q, tot = (A.at(-1).t + A.at(-1).d - t0) * q, cl = $('dr-met').checked, spK = 2048;
      const tick = (t, a) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = a ? 2600 : 2000; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + .045); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .06); me.src.push(o); };
      for (let i = 0; i < cnt; i++) tick(z + i * q, !i); if (cl) for (let i = 0; i * q < tot; i++) tick(go + i * q, !(i % cnt));
      me.sp = ac.createScriptProcessor(spK, 1, 1); me.z = ac.createGain(); me.z.gain.value = 0; me.sp.onaudioprocess = e => { if (run === me) me.buf.push([e.playbackTime || ac.currentTime, new Float32Array(e.inputBuffer.getChannelData(0))]); }; me.mic.connect(me.sp); me.sp.connect(me.z); me.z.connect(ac.destination);
      $('dr-count').hidden = false; me.i = setInterval(() => {
        const t = ac.currentTime; if (t < go) { $('dr-count').textContent = Math.max(1, cnt - Math.max(0, Math.floor((t - z) / q))); return; } $('dr-count').textContent = 'לנגן'; let j = 0; A.forEach((x, i) => { if ((x.t - t0) * q <= t - go) j = i; }); light(j); if (t < go + tot + .65) return;
        clearInterval(me.i); const sr = ac.sampleRate, from = go - .3, L = me.buf.filter(b => b[0] > from - .1), y = new Float32Array(L.length * spK); L.forEach((b, i) => y.set(b[1], i * spK)); const lead = L.length ? L[0][0] - spK / sr - go : 0, at = pct; off(); say('בודק');
        setTimeout(() => { const lo = Math.min(...A.flatMap(x => x.p)), hi = Math.max(...A.flatMap(x => x.p)), G = hear(y, sr, lo, hi).map(n => ({ ...n, t: n.t + lead, e: n.e + lead })).filter(n => n.e > -.1), W = A.map(x => ({ t: (x.t - t0) * q, d: x.d * q, p: x.p })); res = { ...grade(W, G, q), pct: at }; if (res.pass) done[k] = Math.max(done[k] || 0, at); if (!res.silent) { pct = nextPct(at, res); window.Cloud?.log?.('learn', `תרגול שיר: ${app.title()}, משפט ${k + 1}, ${res.pitch}/${res.n} ב-${at}%`); } store.set(); draw(); }, 30);
      }, 40);
    }
    $('dr-hear').onclick = hearIt; $('dr-step').onclick = step; $('dr-go').onclick = perform; $('dr-prev').onclick = () => go(k - 1); $('dr-next').onclick = () => go(k + 1); $('dr-list').onchange = () => go(+$('dr-list').value);
    const sp = d => { off(); res = null; pct = Math.max(30, Math.min(100, pct + d)); draw(); }; $('dr-dn').onclick = () => sp(-5); $('dr-up').onclick = () => sp(5); $('dr-say').onclick = e => { if (e.target.id === 'dr-on') { go(k + 1); $('t-drill').scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
    $('dr-strip').onclick = e => { const g = e.target.closest('.dn'); if (g && !run && app.audio() && app.ready(() => {})) ph()[+g.dataset.i].p.forEach(p => app.hit(p, app.now() + .01, .9, .8)); };
    return { load, off, cur: () => ({ q: beat(), a: ph() }), size: () => { if (P.length && !run) strip(); } };
  }
  const api = { split, hear, grade, nextPct, init };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Drill = api;
})(typeof self !== 'undefined' ? self : this);
