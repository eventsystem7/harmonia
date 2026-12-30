// חיפוש שיר לפי שם או קישור, וזיהוי הסולם והמהירות מתוך קטע ההאזנה של Apple Music או מהמיקרופון
(function () {
  const $ = id => document.getElementById(id), C = window.Core, esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const say = (t, bad) => { $('fs-msg').textContent = t; $('fs-msg').hidden = !t; $('fs-msg').classList.toggle('bad', !!bad); };
  const API = 'https://itunes.apple.com/', wait = ms => new Promise(r => setTimeout(r, ms));
  let run = 0, L = [], pick = null, rec = null;
  async function json(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Object.assign(new Error('http ' + r.status), { status: r.status }); return await r.json(); } finally { clearTimeout(t); } }
  const okRow = x => x.kind === 'song' && /^https:\/\/[\w.-]+\.(apple|mzstatic)\.com\//.test(x.previewUrl || '');
  async function songs(q) {
    for (const c of ['il', 'us', 'gr']) { const r = (await json(`${API}search?media=music&entity=song&limit=12&country=${c}&term=${encodeURIComponent(q)}`)).results.filter(okRow); if (r.length) return r; }
    return [];
  }
  // שם של סרטון מכיל תוספות שמפריעות לחיפוש
  const clean = t => t.replace(/[([{|][^)\]}|]*(official|video|audio|lyric|clip|קליפ|רשמי|live|לייב|הופעה|hd|4k|karaoke|קריוקי|cover|קאבר|prod|remaster|επίσημο)[^)\]}|]*[)\]}]?/gi, ' ').replace(/\b(official|music video|lyrics?|video ?clip|audio|hd|4k)\b|הקליפ הרשמי|קליפ רשמי/gi, ' ').replace(/[|•"'“”]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tries = (t, who = '') => { const c = clean(t), p = c.split(/\s+[-–—]\s+|\s*\/\/\s*/).map(x => x.trim()).filter(Boolean), w = who.replace(/ - Topic$|VEVO$|official/gi, '').trim(); return [...new Set([c.replace(/\s[-–—]\s/g, ' '), p.length > 1 ? p.slice(0, 2).join(' ') : `${c} ${w}`, p[1] || '', p[0]].map(x => x.trim()).filter(x => x.length > 1))]; };

  async function fromLink(u) {
    const h = u.hostname.replace(/^(www|m|music|open)\./, '');
    if (/\.(mp3|m4a|wav|ogg|flac|aac|mp4|webm|mov)$/i.test(u.pathname)) {
      let b; try { const r = await fetch(u.href); if (!r.ok) throw 0; b = await r.blob(); } catch { throw { say: 'האתר ששומר את הקובץ לא מאפשר לפתוח אותו מכאן. להוריד את הקובץ למכשיר, ואז "העלאת שיר או סרטון".' }; }
      const nm = decodeURIComponent(u.pathname.split('/').pop()); window.__bz.takeAudio(new File([b], nm, { type: b.type })); return null;
    }
    if (/apple\.com$/.test(h)) { const id = u.searchParams.get('i') || (/\/song\/.*?(\d+)$/.exec(u.pathname) || [])[1]; if (!id) throw { say: 'זה קישור לאלבום או לאמן. צריך קישור לשיר עצמו.' }; const cc = (/^\/(\w\w)\//.exec(u.pathname) || [])[1] || 'il'; const r = (await json(`${API}lookup?id=${id}&country=${cc}`)).results.filter(okRow); if (!r.length) throw { say: 'השיר לא נמצא. לכתוב את השם שלו.' }; return { rows: r, name: r[0].trackName }; }
    let o; const yt = /(^|\.)youtube\.com$|^youtu\.be$/.test(h), sp = /spotify\.com$/.test(h);
    if (!yt && !sp) throw { say: 'אפשר להדביק קישור מ-YouTube, מ-Spotify, מ-Apple Music או קישור ישיר לקובץ שמע. אפשר גם פשוט לכתוב את שם השיר.' };
    try {
      const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop(), url = yt ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(id) : 'https://open.spotify.com' + u.pathname.replace(/^\/intl-\w+/, '');
      o = await json((yt ? 'https://www.youtube.com/oembed?format=json&url=' : 'https://open.spotify.com/oembed?url=') + encodeURIComponent(url)); if (!o.title) throw 0;
    } catch { throw { say: 'לא הצלחתי לקרוא את שם השיר מהקישור. ייתכן שהוא פרטי. לכתוב את שם השיר והזמר.' }; }
    for (const q of tries(o.title, o.author_name)) { const rows = await songs(q); if (rows.length) return { rows, name: o.title }; }
    throw { say: `הקישור הוא "${o.title}", אבל השיר לא נמצא בחיפוש. אפשר להשמיע אותו ליד המכשיר וללחוץ "האזנה לשיר".`, hear: 1 };
  }

  async function search(q) {
    q = q.trim(); if (q.length < 2) return $('fq').focus(); const me = ++run; stopAll(); pick = null; $('fs-card').hidden = true; L = []; list(); say('מחפש'); $('fs-go').disabled = true;
    try {
      let u = null; if (/^(https?:\/\/|www\.|youtu)/i.test(q)) try { u = new URL(/^http/i.test(q) ? q : 'https://' + q); } catch {}
      const r = u ? await fromLink(u) : { rows: await songs(q) }; if (me !== run) return; if (!r) return say('');
      window.Cloud?.log('find', u ? r.name : q);
      const seen = new Set(); L = r.rows.filter(x => { const k = (x.artistName + x.trackName).toLowerCase(); return seen.has(k) ? false : seen.add(k); }).slice(0, 6);
      if (!L.length) say('לא נמצא שיר כזה. לנסות עם שם הזמר, או להשמיע את השיר ליד המכשיר וללחוץ "האזנה לשיר".'); else say(L.length === 1 ? 'נמצא שיר אחד.' : 'בוחרים את השיר הנכון:'); list(); if (L.length === 1) open(0);
    } catch (e) { if (me !== run) return; console.warn(e?.message || e); say(e?.say || (navigator.onLine === false ? 'אין רשת. החיפוש צריך אינטרנט.' : e?.status === 403 || e?.status === 429 ? 'היו הרבה חיפושים ברצף. לנסות שוב בעוד דקה.' : 'החיפוש לא הצליח. לנסות שוב.'), true); }
    finally { if (me === run) $('fs-go').disabled = false; }
  }
  const list = () => { $('fs-list').innerHTML = L.map((x, i) => `<li><button data-i="${i}" aria-pressed="${pick === i}"><img src="${esc(x.artworkUrl100)}" alt="" width="52" height="52" loading="lazy"><span><b>${esc(x.trackName)}</b><small>${esc(x.artistName)}</small></span></button></li>`).join(''); };

  async function mono(buf) { // 22050, ערוץ אחד
    const b = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(buf), d = b.getChannelData(0); if (b.numberOfChannels < 2) return d; const e = b.getChannelData(1); return Float32Array.from(d, (v, i) => (v + e[i]) / 2);
  }
  // ---------- מאגר הנתונים: אותה הקלטה בדיוק, לפי אורך השיר, ואז הנתונים של Spotify דרך ReccoBeats ----------
  const words = t => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1)), share = (a, b) => { const A = words(a), B = words(b); return [...A].some(w => B.has(w)); };
  async function base(x) {
    const ids = x.trackId ? ['it:' + x.trackId] : []; let isrc = null, d = null;
    try {
      const sec = x.trackTimeMillis / 1000, r = await json(`/dz/search/track?limit=25&q=${encodeURIComponent(x.artistName + ' ' + x.trackName)}`);
      const m = (r.data || []).filter(z => z.isrc && Math.abs(z.duration - sec) <= 2.5 && (share(z.title, x.trackName) || share(z.artist?.name, x.artistName))).sort((a, b) => Math.abs(a.duration - sec) - Math.abs(b.duration - sec))[0]; if (m) isrc = m.isrc;
    } catch (e) { console.warn('dz', e?.message || e); }
    if (isrc) { ids.unshift('isrc:' + isrc); try { const f = (await json('https://api.reccobeats.com/v1/audio-features?ids=' + encodeURIComponent(isrc))).content?.[0]; if (f && f.key >= 0 && f.key < 12) d = { pc: f.key, mode: f.mode ? 'major' : 'minor', bpm: Math.round(f.tempo) }; } catch (e) { console.warn('rb', e?.message || e); } }
    return { ids, d };
  }
  const mine = { all: () => { try { return JSON.parse(localStorage.getItem('hz-keys') || '{}'); } catch { return {}; } }, get: ids => { const a = mine.all(); return ids.map(i => a[i]).find(k => k && C.MODES[k.mode]); }, set: (ids, k) => { try { const a = mine.all(); ids.forEach(i => (a[i] = k)); localStorage.setItem('hz-keys', JSON.stringify(a)); } catch {} } };
  async function open(i) {
    const x = L[i], me = ++run; stopAll(); pick = i; list(); $('fs-card').hidden = true; say('מקשיב לשיר ומשווה למאגר הנתונים');
    try {
      const [k, b] = await Promise.all([fetch(x.previewUrl).then(async r => { if (!r.ok) throw 0; return Keyer.analyze(await mono(await r.arrayBuffer()), 22050); }), base(x)]); if (me !== run) return; if (!k) throw 0;
      const all = await window.Cloud?.keyOf?.(b.ids); if (me !== run) return; card(judge(k, b.d, b.ids, all), x);
    } catch (e) { if (me === run) { console.warn(e); say('לא הצלחתי לפתוח את קטע השמע של השיר הזה. לבחור גרסה אחרת.', true); } }
  }
  const eq = (a, b) => !!a && !!b && a.pc === b.pc && a.mode === b.mode;
  // בטוח רק כששני המקורות מסכימים או כשנגן אישר. אחרת הנגן מכריע באוזן
  function judge(k, d, ids, saved) {
    const own = k.keys[0], F = Keyer.fuse(k.keys, d), gap = F[0].score - F[1].score, my = mine.get(ids); let how, top = F[0];
    if (saved && C.MODES[saved.mode] && (!my || eq(my, saved))) { how = 'player'; top = saved; } else if (my) { how = 'mine'; top = my; } else if (eq(own, d)) { how = 'both'; top = own; } else how = F[0].score > .8 && gap >= .12 && !(d?.mode === 'minor' && !eq(F[0], d)) ? (eq(F[0], own) ? 'clear' : 'mix') : 'ear';
    const opt = []; for (const z of [top, ...F.slice(0, 2), d, own]) if (z && !opt.some(o => eq(o, z))) opt.push({ pc: z.pc, mode: z.mode });
    const same = d && [1, 2, .5].some(m => Math.abs(k.bpm * m / d.bpm - 1) < .035); return { k, d, ids, own, how, top, opt: opt.slice(0, 4), bpm: same ? d.bpm : k.bpm, bsure: !!same };
  }
  const nameK = k => `${C.tonicHe(k.pc, k.mode)} ${C.MODES[k.mode]}`, lat = k => C.TON[k.mode][k.pc] + ({ major: '', minor: 'm' }[k.mode] ?? '');
  // אקורד הבית מעל השיר, כדי לשמוע אם הוא יושב
  let ac = null, ring = null;
  function chord(k) {
    ring?.stop(); ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const g = ac.createGain(), t = ac.currentTime, S = C.SCALE[k.mode], third = S.includes(4) ? 4 : 3, os = [];
    g.connect(ac.destination); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.16, t + .04); g.gain.setValueAtTime(.16, t + 4.5); g.gain.linearRampToValueAtTime(0, t + 5.5);
    for (const m of [36 + k.pc, 48 + k.pc, 48 + k.pc + third, 55 + k.pc]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.connect(g); o.start(t); o.stop(t + 5.6); os.push(o); }
    ring = { stop() { os.forEach(o => { try { o.stop(); } catch {} }); } }; const a = $('fs-card').querySelector('audio'); if (a) { a.volume = .75; a.play().catch(() => {}); }
  }
  const HOW = { player: ['ok', 'אושר באוזן על ידי מנהל האתר'], mine: ['ok', 'לפי הבחירה שלך'], both: ['ok', 'שני מקורות מסכימים'], clear: ['', 'לפי ניתוח השמע, בהפרש ברור'], mix: ['', 'המאגר הכריע, אבל השמע נשמע אחרת'], ear: ['ask', 'צריך להכריע באוזן'] };
  function card(J, x) {
    const { top, k, d, how } = J, ear = how === 'ear', half = J.bpm < 100 ? J.bpm * 2 : Math.round(J.bpm / 2);
    const ch = window.Theory.chords(top).filter(c => !c.borrowed), rel = window.Theory.related(top, Array(12).fill(1)).rel.slice(0, 5), others = J.opt.filter(o => ear || !eq(o, top));
    say(''); $('fs-card').hidden = false;
    $('fs-card').innerHTML = `<div class="fh">${x ? `<img src="${esc(x.artworkUrl100)}" alt="" width="64" height="64">` : ''}<span><b>${esc(x ? x.trackName : 'מה ששמעתי')}</b><small>${esc(x ? x.artistName : 'דרך המיקרופון')}</small></span></div>
      <div class="fk"><div><small>${ear ? 'הסולם הסביר ביותר' : 'הסולם'}</small><strong>${esc(nameK(top))}${ear ? '?' : ''}</strong><small dir="ltr">${esc(lat(top))}${['major', 'minor'].includes(top.mode) ? '' : ' ' + esc(top.mode)}</small></div><div><small>מהירות</small><strong dir="ltr">${J.bpm}</strong><small>BPM, או ${half} בספירה ${half < J.bpm ? 'איטית' : 'כפולה'}</small></div></div>
      <div class="fw ${HOW[how][0]}"><b>${HOW[how][1]}</b><span>ניתוח השמע: ${esc(nameK(J.own))}</span><span>${d ? `מאגר הנתונים: ${esc(nameK(d))}, ${d.bpm} BPM` : x ? 'מאגר הנתונים: ההקלטה הזאת לא נמצאה בו' : 'מאגר הנתונים: אין, כי השיר הגיע מהמיקרופון'}</span></div>
      <div class="fo"><b>${ear ? 'איזה מהם יושב על השיר?' : 'לבדוק באוזן'}</b><p>לוחצים "לשמוע", והאקורד של צליל הבית מתנגן יחד עם השיר. הנכון נשמע כמו מנוחה.</p>${(ear ? others : [top, ...others]).map(o => `<div><span>${esc(nameK(o))}</span><button data-hear="${o.pc}/${o.mode}">לשמוע</button>${!ear && eq(o, top) ? '<i>נבחר</i>' : `<button data-set="${o.pc}/${o.mode}">זה הסולם</button>`}</div>`).join('')}
      <details><summary>סולם אחר</summary><div class="row"><select id="fs-pc" aria-label="צליל הבית">${Array.from({ length: 12 }, (_, p) => `<option value="${p}"${p === top.pc ? ' selected' : ''}>${esc(C.tonicHe(p, 'major'))}</option>`).join('')}</select><select id="fs-mode" aria-label="סוג הסולם">${Object.entries(C.MODES).map(([m, n]) => `<option value="${m}"${m === top.mode ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><button data-hearsel>לשמוע</button><button data-setsel>זה הסולם</button></div></details><p id="fs-kept" role="status" hidden></p></div>
      <div><b>אקורדים בסולם</b><div class="fc">${ch.map(c => `<span dir="ltr">${esc(c.name)}</span>`).join('')}</div></div>
      ${rel.length ? `<div><b>סולמות עם אותם צלילים</b><p>${rel.map(r => esc(r.name)).join(' · ')}</p></div>` : ''}
      <div class="row"><button class="main" data-learn>לנגן ולתרגל את הסולם</button></div>
      ${x ? `<audio controls preload="none" src="${esc(x.previewUrl)}"></audio><p class="fl"><a href="${esc(/^https:\/\//.test(x.trackViewUrl) ? x.trackViewUrl : '#')}" target="_blank" rel="noopener">השיר המלא ב-Apple Music</a><a href="https://tunebat.com/Search?q=${encodeURIComponent(x.trackName + ' ' + x.artistName)}" target="_blank" rel="noopener">השוואה ב-Tunebat</a></p>` : ''}`;
    const parse = v => { const [p, m] = v.split('/'); return { pc: +p, mode: m }; }, sel = () => ({ pc: +$('fs-pc').value, mode: $('fs-mode').value });
    $('fs-card').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; if ('learn' in b.dataset) { stopAll(); return window.__bz.learn.open(top.mode, top.pc); }
      if (b.dataset.hear) return chord(parse(b.dataset.hear)); if ('hearsel' in b.dataset) return chord(sel());
      const z = b.dataset.set ? parse(b.dataset.set) : 'setsel' in b.dataset ? sel() : null; if (!z) return; const me = run; mine.set(J.ids, z); window.Cloud?.log('find', `${x ? x.trackName : 'מיקרופון'}: נקבע ${nameK(z)}`);
      const pub = J.ids.length && (await window.Cloud?.setKey?.(J.ids.map(t => ({ track: t, ...z, title: `${x.artistName} - ${x.trackName}`.slice(0, 200) })))); if (me !== run) return;
      card({ ...J, top: z, how: pub ? 'player' : 'mine' }, x); $('fs-kept').hidden = false; $('fs-kept').textContent = !J.ids.length ? 'הסולם עודכן.' : pub ? 'נשמר. מעכשיו כל מי שיחפש את השיר הזה יקבל את הסולם הזה.' : 'נשמר במכשיר הזה.';
    };
    $('fs-card').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function stopAll() { $('fs-card').querySelector('audio')?.pause(); ring?.stop(); rec?.stop(true); }

  // שיר שלא נמצא: משמיעים אותו ליד המכשיר
  async function hear() {
    if (rec) return rec.stop(); const me = ++run; stopAll(); say(''); $('fs-card').hidden = true; let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) { return say(e?.name === 'NotFoundError' ? 'לא נמצא מיקרופון.' : 'המיקרופון חסום. לאשר גישה למיקרופון בהגדרות הדפדפן ולנסות שוב.', true); }
    const r = new MediaRecorder(st), ch = [], t0 = Date.now(); let drop = false;
    const iv = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); $('fs-hear').textContent = `עצירה, ${Math.max(0, 30 - s)}`; if (s >= 30) rec?.stop(); }, 250);
    rec = { stop(x) { drop = !!x; if (r.state !== 'inactive') r.stop(); } }; r.ondataavailable = e => ch.push(e.data);
    r.onstop = async () => {
      clearInterval(iv); st.getTracks().forEach(t => t.stop()); rec = null; $('fs-hear').textContent = 'האזנה לשיר'; if (drop || me !== run) return; if (Date.now() - t0 < 8000) return say('צריך להאזין לפחות 8 שניות.', true); say('מזהה את הסולם');
      try { const x = await mono(await new Blob(ch, { type: r.mimeType }).arrayBuffer()); let p = 0; for (const v of x) p += v * v; if (Math.sqrt(p / x.length) < .0015) return say('כמעט לא נשמע צליל. להגביר את השיר ולקרב את המכשיר לרמקול.', true); const k = await Keyer.analyze(x, 22050); if (me !== run) return; if (!k) throw 0; window.Cloud?.log('find', 'האזנה במיקרופון: ' + nameK(k.keys[0])); card(judge(k, null, [], null), null); }
      catch (e) { console.warn(e); say('ההאזנה לא הצליחה. לנסות שוב.', true); }
    };
    r.start(500); $('fs-hear').textContent = 'עצירה, 30'; say('מקשיב. להשמיע את השיר חזק וקרוב.');
  }
  $('fs').onsubmit = e => { e.preventDefault(); $('fq').blur(); search($('fq').value); };
  $('fs-list').onclick = e => { const b = e.target.closest('[data-i]'); if (b) open(+b.dataset.i); };
  $('fs-hear').onclick = hear; addEventListener('hashchange', stopAll); document.addEventListener('click', e => { if (e.target.closest('#top [data-page],#src button')) stopAll(); });
})();
