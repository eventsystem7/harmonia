// לימוד: קריאת תווים, גלגל האקורדים, מהלכים, הפיזיקה של הצלילים ומעבדת הסולמות
(function (root) {
  const L = root.Learn, LET = 'CDEFGAB', HE = ['דו', 'רה', 'מי', 'פה', 'סול', 'לה', 'סי'], NAT = [0, 2, 4, 5, 7, 9, 11], mod = (a, n) => ((a % n) + n) % n;
  const ACC = a => (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a)), lat = n => LET[n.l] + ACC(n.a);
  const midi = d => 12 * (Math.floor(d / 7) + 1) + NAT[mod(d, 7)], hz = m => 440 * 2 ** ((m - 69) / 12), cents = r => 1200 * Math.log2(r);
  const TYPE = { M: [0, 4, 7], m: [0, 3, 7], d: [0, 3, 6], 7: [0, 4, 7, 10], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10] }, SUF = { M: '', m: 'm', d: '°', 7: '7', M7: 'maj7', m7: 'm7' };
  const MAJ = L.parse('1 2 3 4 5 6 7'), MIN = L.parse('1 2 b3 4 5 b6 b7');
  // מהלך: [ספרה רומית, דרגה, סוג, פעמות]
  const PROG = [
    ['pop', 'ציר הפופ', 'I V vi IV', 'M', [['I', '1', 'M'], ['V', '5', 'M'], ['vi', '6', 'm'], ['IV', '4', 'M']], 'שלושת אקורדי היסוד ועוד המינור היחסי. V לא נפתר הביתה אלא ל-vi, ולכן המעגל נשמע כמו משהו שאפשר לחזור עליו בלי סוף.', ['Let It Be, הביטלס', 'No Woman, No Cry, בוב מארלי', 'With or Without You, U2']],
    ['pop', 'שנות ה-50', 'I vi IV V', 'M', [['I', '1', 'M'], ['vi', '6', 'm'], ['IV', '4', 'M'], ['V', '5', 'M']], 'הבס יורד בטרצות מהבית, ואז V מחזיר אותו. בין I ל-vi ובין vi ל-IV יש שני צלילים משותפים, ולכן המעבר חלק מאוד.', ['Stand by Me, בן אי קינג', 'Unchained Melody, האחים הצדיקים']],
    ['pop', 'מתחילים במינור', 'vi IV I V', 'M', [['vi', '6', 'm'], ['IV', '4', 'M'], ['I', '1', 'M'], ['V', '5', 'M']], 'אותם אקורדים של ציר הפופ, מנקודת התחלה אחרת. ההתחלה במינור צובעת את כל המהלך.', ['Zombie, הקרנבריז', 'הפזמון של Africa, טוטו']],
    ['pop', 'שלושת האקורדים', 'I IV V', 'M', [['I', '1', 'M'], ['IV', '4', 'M'], ['V', '5', 'M'], ['V', '5', 'M']], 'שלושתם יחד מכילים את כל שבעת צלילי הסולם. לכן אפשר ללוות איתם כמעט כל מנגינה פשוטה במז\'ור.', ['La Bamba', 'Twist and Shout']],
    ['jazz', 'המהלך של הג\'אז', 'ii V I', 'M', [['ii7', '2', 'm7'], ['V7', '5', '7'], ['Imaj7', '1', 'M7'], ['Imaj7', '1', 'M7']], 'השורשים יורדים בקווינטות. הטרצה והספטימה של כל אקורד זזות בצעד קטן או נשארות, ולכן ההובלה חלקה.', ['Autumn Leaves', 'Satin Doll, דיוק אלינגטון']],
    ['jazz', 'שרשרת קווינטות', 'iii vi ii V I', 'M', [['iii7', '3', 'm7'], ['vi7', '6', 'm7'], ['ii7', '2', 'm7'], ['V7', '5', '7'], ['Imaj7', '1', 'M7']], 'אותו רעיון של ii V I, שמתחיל שני צעדים מוקדם יותר. כל שורש יורד בקווינטה אל הבא, עד הבית.', ['All the Things You Are, שרשרת דומה בפתיחה']],
    ['cad', 'סיום מלא', 'V I', 'M', [['V7', '5', '7'], ['I', '1', 'M']], 'הצליל המוביל עולה חצי טון הביתה, והספטימה של V7 יורדת חצי טון לטרצה. שתי המשיכות יחד עושות את הסיום החזק ביותר.', ['סיומים של רוב היצירות מהתקופה הקלאסית']],
    ['cad', 'סיום מתעתע', 'V vi', 'M', [['V7', '5', '7'], ['vi', '6', 'm']], 'האוזן מחכה ל-I ומקבלת את המינור היחסי שלו. שני צלילים מהבית נמצאים שם, אבל הבס לא. כך מאריכים משפט רגע לפני הסוף.', ['מופיע הרבה ממש לפני הסיום האמיתי']],
    ['cad', 'סיום אמן', 'IV I', 'M', [['IV', '4', 'M'], ['I', '1', 'M']], 'אין כאן צליל מוביל, ולכן אין מתח חד. צליל הבית נמצא בשני האקורדים, והתחושה היא של מנוחה.', ['ה"אמן" בסוף מזמורי כנסייה']],
    ['blues', 'בלוז 12 תיבות', '12 תיבות', 'M', [['I7', '1', '7'], ['I7', '1', '7'], ['I7', '1', '7'], ['I7', '1', '7'], ['IV7', '4', '7'], ['IV7', '4', '7'], ['I7', '1', '7'], ['I7', '1', '7'], ['V7', '5', '7'], ['IV7', '4', '7'], ['I7', '1', '7'], ['V7', '5', '7']], 'שלוש שורות של ארבע תיבות: אמירה, חזרה ותשובה. כל האקורדים הם דומיננטיים, גם הבית, ולכן הבלוז אף פעם לא נרגע לגמרי.', ['Johnny B. Goode, צ\'אק ברי', 'Sweet Home Chicago']],
    ['blues', 'בלוז מינורי', '12 תיבות', 'm', [['i7', '1', 'm7'], ['i7', '1', 'm7'], ['i7', '1', 'm7'], ['i7', '1', 'm7'], ['iv7', '4', 'm7'], ['iv7', '4', 'm7'], ['i7', '1', 'm7'], ['i7', '1', 'm7'], ['♭VI', 'b6', 'M7'], ['V7', '5', '7'], ['i7', '1', 'm7'], ['i7', '1', 'm7']], 'השורה השלישית היא הלב: ♭VI יורד חצי טון ל-V7, ומשם הביתה.', ['The Thrill Is Gone, בי בי קינג', 'Equinox, ג\'ון קולטריין']],
    ['east', 'הקדנציה האנדלוסית', 'i ♭VII ♭VI V', 'm', [['i', '1', 'm'], ['♭VII', 'b7', 'M'], ['♭VI', 'b6', 'M'], ['V', '5', 'M']], 'הבס יורד צעד אחר צעד: בלה מינור לה, סול, פה, מי. האקורד האחרון הוא מז\'ור. אם שומעים אותו כבית, מקבלים בדיוק חיג\'אז, הוא פריגי דומיננטי והוא אהבה רבה.', ['Hit the Road Jack, ריי צ\'ארלס', 'Sultans of Swing, דייר סטרייטס']],
    ['east', 'חיג\'אז בשני אקורדים', 'I ♭II', 'M', [['I', '1', 'M'], ['♭II', 'b2', 'M'], ['I', '1', 'M'], ['I', '1', 'M']], 'שני אקורדי מז\'ור במרחק חצי טון. הדרגה השנייה הנמוכה והשלישית הגבוהה נשמעות יחד, וזה הצבע של חיג\'אז. בבוזוקי זו פשוט אותה אחיזה, סריג אחד למעלה.', ['מיסירלו']],
    ['east', 'מי שברך', 'i II', 'm', [['i', '1', 'm'], ['II', '2', 'M'], ['i', '1', 'm'], ['i', '1', 'm']], 'הדרגה הרביעית כאן מוגבהת, ולכן על הדרגה השנייה יושב אקורד מז\'ור. אותם אקורדים מתאימים גם לניקריז.', ['ניגונים במי שברך', 'קטעי כלי במצב ניקריז']],
    ['modal', 'מיקסולידי', 'I ♭VII', 'M', [['I', '1', 'M'], ['I', '1', 'M'], ['♭VII', 'b7', 'M'], ['♭VII', 'b7', 'M']], 'בלי צליל מוביל אין משיכה חזקה הביתה. שני האקורדים מתנדנדים, והבית נקבע לפי החזרה ולא לפי המתח.', ['Fire on the Mountain, גרייטפול דד']],
    ['modal', 'דורי', 'i IV', 'm', [['i7', '1', 'm7'], ['i7', '1', 'm7'], ['IV7', '4', '7'], ['IV7', '4', '7']], 'במינור טבעי האקורד הרביעי הוא מינורי. כאן הוא מז\'ורי בגלל הסקסטה הגדולה, וזה מה שמאיר את הדורי.', ['Oye Como Va, סנטנה', 'Breathe, פינק פלויד']],
  ].map(([cat, name, num, mode, ch, why, ex], id) => ({ id, cat, name, num, mode, ch, why, ex }));
  const PCAT = [['pop', 'פופ ורוק'], ['east', 'יהודי ומזרחי'], ['jazz', "ג'אז"], ['cad', 'סיומים'], ['blues', 'בלוז'], ['modal', 'מודאלי']];
  const PURE = [['חצי טון', 16, 15, 1], ['טון', 9, 8, 2], ['טרצה קטנה', 6, 5, 3], ['טרצה גדולה', 5, 4, 4], ['קוורטה', 4, 3, 5], ['טריטון', 7, 5, 6], ['קווינטה', 3, 2, 7], ['סקסטה קטנה', 8, 5, 8], ['סקסטה גדולה', 5, 3, 9], ['ספטימה הרמונית', 7, 4, 10], ['ספטימה קטנה', 9, 5, 10], ['ספטימה גדולה', 15, 8, 11], ['אוקטבה', 2, 1, 12]];
  const CARDS = [
    ['קוראים', [['read', 'קריאת תווים', 'מפתח סול ומפתח פה, קווים, רווחים וקווי עזר. אחר כך ארבעה תרגילים עם ניקוד.']]],
    ['שומעים ומנגנים', [['scales', 'אטלס הסולמות', 'מודוסים, מקאמים, דרכים יווניות, כליזמר וחזנות, פנטטוני ועוד. לכל סולם דף עם צלילים, צוואר ותרגול.'], ['quiz', 'מבחן שמיעה', 'סולם מתנגן, ובוחרים את שמו מתוך ארבעה.']]],
    ['מבינים', [['wheel', 'גלגל האקורדים', 'בוחרים סולם ורואים את שבעת האקורדים שלו, מי הבית ומי מושך אליו.'], ['prog', 'מהלכי אקורדים', '16 מהלכים להשמעה בכל סולם, עם הסבר ושירים מוכרים.'], ['why', 'למה אלה הצלילים', 'מאיפה באים 12 הצלילים, ולמה יש רבעי טונים. עם הדגמות שמע.'], ['lab', 'מעבדת הסולמות', 'בונים סולם לבד, מסובבים מודוסים ומודדים מרווחים בסנטים.']]],
  ];

  function init(app) {
    const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    let run = null, view = '';
    function halt() { if (!run) return; const r = run; run = null; clearInterval(r.i); r.n.forEach(s => { try { s.stop(); } catch {} }); if (r.b) r.b.textContent = r.t; r.off?.(); }
    // steps: [{t, d, ms:[גבהים] או hz:[תדרים], on:()=>סימון}]
    function playSeq(b, steps, o = {}) {
      const same = run && b && run.b === b; halt(); if (same) return; app.hush(); if (!app.audio()) return; if (steps.some(s => s.ms) && !app.ready(() => playSeq(b, steps, o))) return;
      const end = Math.max(...steps.map(s => s.t + s.d)); let t0 = app.now() + .08, k = 0, c = -1; const me = (run = { b, t: b?.textContent, n: [], i: 0, off: o.off }); if (b) b.textContent = 'עצירה';
      const put = s => { const at = Math.max(app.now(), t0 + s.t); s.ms?.forEach((m, i) => me.n.push(app.hit(m, at + i * (o.strum ?? .018), s.d * 1.05, s.ms.length > 1 ? .5 : .8))); s.hz?.forEach(f => me.n.push(osc(f, at, s.d, .22 / Math.sqrt(s.hz.length), s.w))); };
      me.i = setInterval(() => { const p = app.now() - t0; while (k < steps.length && steps[k].t < p + .3) put(steps[k++]); let j = c; while (j + 1 < steps.length && steps[j + 1].t <= p) j++; if (j !== c) { c = j; o.off?.(); steps[c].on?.(); } if (p > end + (o.loop ? 0 : .25)) { if (!o.loop) return halt(); t0 += end; k = 0; c = -1; me.n = me.n.slice(-24); } }, 30);
    }
    function osc(f, at, d, v, w) { const A = app.ctx(), g = A.createGain(), o = A.createOscillator(); if (w) o.setPeriodicWave(A.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, .5, .34, .22, .16, .1, .06, .04]))); o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .02); g.gain.setValueAtTime(v, Math.max(at + .03, at + d - .08)); g.gain.linearRampToValueAtTime(0, at + d); o.connect(g).connect(A.destination); o.start(at); o.stop(at + d + .02); return o; }
    const low = pc => { let m = 48 + pc; if (m > 55) m -= 12; const lo = Math.min(...app.tuning().s); while (m < lo - 5) m += 12; return m; };
    const voicing = (pc, ty) => { const r = low(pc); return TYPE[ty].map(i => r + i).concat(TYPE[ty].length === 3 ? [r + 12] : []); };

    // ---------- דף ראשי ----------
    $('sc-hub').innerHTML = '<h2>לימוד</h2>' + CARDS.map(([h, c]) => `<h3>${h}</h3><div class="sc-cards">${c.map(([k, t, d]) => `<button data-go="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`).join('');

    // ---------- קריאת תווים ----------
    const CL = { treble: { n: 'סול', b: 30, lo: 28, hi: 40, say: 'מפתח סול מתפתל סביב הקו השני מלמטה. על הקו הזה יושב הצליל סול, וממנו סופרים את כל השאר.', use: 'במפתח הזה כותבים לבוזוקי, גיטרה, כינור, חליל וליד ימין בפסנתר.' }, bass: { n: 'פה', b: 18, lo: 16, hi: 28, say: 'שתי הנקודות של מפתח פה מקיפות את הקו השני מלמעלה. על הקו הזה יושב הצליל פה, וממנו סופרים את כל השאר.', use: 'במפתח הזה כותבים לבס, צ\'לו וליד שמאל בפסנתר.' } };
    let rd = { clef: 'treble', part: 'all', sel: null, game: '', hard: false, best: 0 }, G = null; try { rd = { ...rd, ...JSON.parse(localStorage.getItem('bzread') || '{}'), sel: null, game: '' }; } catch {}
    const rKeep = () => { try { localStorage.setItem('bzread', JSON.stringify({ clef: rd.clef, hard: rd.hard, best: rd.best })); } catch {} };
    const isLine = (d, c) => mod(d - CL[c].b, 2) === 0, inStaff = (d, c) => d >= CL[c].b && d <= CL[c].b + 8;
    const range = part => { const c = CL[rd.clef], a = []; for (let d = c.lo; d <= c.hi; d++) if (part === 'all' || (part === 'line' ? inStaff(d, rd.clef) && isLine(d, rd.clef) : part === 'space' ? inStaff(d, rd.clef) && !isLine(d, rd.clef) : !inStaff(d, rd.clef))) a.push(d); return a; };
    // חמשה: notes = [{d, cls, name}], pick = אפשר ללחוץ בכל גובה
    function staff(box, notes, o = {}) {
      const VF = root.Vex.Flow, W = Math.max(280, box.clientWidth || 600), k = W < 480 && notes.length > 9 ? 1.12 : Math.min(2, Math.max(1.35, W / 420)), w = W / k, top = o.pick || notes.some(n => n.d > CL[rd.clef].b + 9) ? 34 : 22, H = top + 40 + 40; box.innerHTML = '';
      const R = new VF.Renderer(box, VF.Renderer.Backends.SVG); R.resize(W, H * k); const c = R.getContext(); c.scale(k, k); const st = new VF.Stave(2, 0, w - 4, { space_above_staff_ln: top / 10 }); st.addClef(rd.clef).setContext(c).draw();
      const svg = box.querySelector('svg'), y0 = st.getYForLine(4), y = d => y0 - (d - CL[rd.clef].b) * 5, x0 = 52, dx = (w - x0 - 14) / Math.max(1, notes.length), NS = 'http://www.w3.org/2000/svg', add = (n, a, t) => { const e = document.createElementNS(NS, n); for (const i in a) e.setAttribute(i, a[i]); if (t != null) e.textContent = t; svg.appendChild(e); return e; };
      svg.setAttribute('viewBox', `0 0 ${w} ${H}`); svg.removeAttribute('width'); svg.removeAttribute('height'); svg.style.cssText = 'direction:ltr;overflow:hidden'; notes.forEach((n, i) => {
        const x = x0 + dx * (i + .5), b = CL[rd.clef].b; for (let q = b - 2; q >= n.d; q -= 2) add('path', { d: `M${x - 10} ${y(q)}h20`, stroke: '#20150f', 'stroke-width': 1.1 }); for (let q = b + 10; q <= n.d; q += 2) add('path', { d: `M${x - 10} ${y(q)}h20`, stroke: '#20150f', 'stroke-width': 1.1 });
        add('ellipse', { cx: x, cy: y(n.d), rx: 6.2, ry: 4.6, transform: `rotate(-18 ${x} ${y(n.d)})`, class: 'nn ' + (n.cls || ''), 'data-d': n.d }); if (n.name) add('text', { x, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, 'font-family': 'Heebo,Arial', fill: '#7a2e17', 'font-weight': 600 }, n.name);
        if (o.tap) add('rect', { x: x - dx / 2, y: 0, width: dx, height: H, fill: 'transparent', 'data-d': n.d, class: 'tap', tabindex: 0, role: 'button', 'aria-label': HE[mod(n.d, 7)] });
      });
      if (o.pick) for (const d of o.pick) add('rect', { x: 46, y: y(d) - 2.5, width: w - 50, height: 5, 'data-d': d, class: 'pk' });
      return svg;
    }
    const where = d => { const T = app.tuning(); if (T.notab) return ''; const m = midi(d), c = T.s.map((o, s) => [s, m - o]).filter(q => q[1] >= 0 && q[1] <= 12).sort((a, b) => a[1] - b[1]); return c.length ? ` על ${T.short || 'הכלי שלך'}: ` + c.slice(0, 2).map(([s, f]) => `מיתר ${app.strN(T.s[s])} ${f ? 'סריג ' + f : 'פתוח'}`).join(', או ') + '.' : ''; };
    function readUI() {
      const c = CL[rd.clef]; for (const b of $('rd-clef').children) b.setAttribute('aria-pressed', b.dataset.c === rd.clef); for (const b of $('rd-part').children) b.setAttribute('aria-pressed', b.dataset.p === rd.part); $('rd-say').textContent = c.say + ' ' + c.use;
      const A = range(rd.part); staff($('rd-staff'), A.map(d => ({ d, name: HE[mod(d, 7)], cls: d === rd.sel ? 'on' : '' })), { tap: true });
      const names = p => range(p).filter(d => inStaff(d, rd.clef)).map(d => HE[mod(d, 7)]).join(', '), T = { all: 'קו ורווח מתחלפים: כל צעד למעלה הוא הצליל הבא. סופרים תמיד מלמטה למעלה.', line: `חמשת הקווים, מלמטה למעלה: ${names('line')}.`, space: `ארבעת הרווחים, מלמטה למעלה: ${names('space')}.`, ledger: `תווים מחוץ לחמשה נכתבים על קווי עזר קצרים. דו מרכזי יושב על קו העזר הראשון ${rd.clef === 'treble' ? 'מתחת' : 'מעל'} לחמשה, והוא אותו צליל בשני המפתחות.` };
      $('rd-tip').textContent = rd.sel != null ? `${HE[mod(rd.sel, 7)]} (${LET[mod(rd.sel, 7)]}${Math.floor(rd.sel / 7)}). ${inStaff(rd.sel, rd.clef) ? (isLine(rd.sel, rd.clef) ? `קו ${(rd.sel - c.b) / 2 + 1}` : `רווח ${(rd.sel - c.b + 1) / 2}`) + ' מלמטה.' : 'על קווי עזר או צמוד לחמשה.'}${where(rd.sel)}` : T[rd.part]; gameUI();
    }
    const litNote = d => { $('rd-staff').querySelectorAll('.nn').forEach(e => e.classList.toggle('on', +e.dataset.d === d)); };
    $('rd-clef').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); rd.clef = b.dataset.c; rd.sel = null; G = null; rKeep(); if (rd.game) newQ(); readUI(); };
    $('rd-part').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); rd.part = b.dataset.p; rd.sel = null; readUI(); };
    const tapNote = e => { const t = e.target.closest('.tap'); if (!t) return; halt(); rd.sel = +t.dataset.d; readUI(); playSeq(null, [{ t: 0, d: 1, ms: [midi(rd.sel)] }]); };
    $('rd-staff').onclick = tapNote; $('rd-staff').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapNote(e); } };
    $('rd-play').onclick = () => playSeq($('rd-play'), range(rd.part).map((d, i) => ({ t: i * .5, d: .55, ms: [midi(d)], on: () => litNote(d) })), { off: () => litNote(null) });
    const GAMES = { see: 'איזה תו כתוב כאן?', put: '', ear: 'קודם נשמע דו, ואחריו צליל. איזה צליל זה?', fast: 'כמה תווים מזהים בדקה?' };
    let sc = { ok: 0, n: 0, run: 0 }, tick = 0;
    const pool = () => { const c = CL[rd.clef]; return Array.from({ length: c.hi - c.lo + 1 }, (_, i) => c.lo + i).filter(d => rd.hard || inStaff(d, rd.clef)); };
    function newQ() { const P = pool().filter(d => d !== G?.d); G = { ...(G?.end ? { end: G.end } : {}), d: P[Math.random() * P.length | 0], ans: null }; if (rd.game === 'ear') hear(); }
    const hear = () => { const base = rd.clef === 'treble' ? 60 : 48; playSeq(null, [{ t: 0, d: .8, ms: [base] }, { t: .9, d: 1.2, ms: [midi(G.d)] }]); };
    function gameUI() {
      for (const b of $('rd-games').children) b.setAttribute('aria-pressed', b.dataset.g === rd.game); $('rd-game').hidden = !rd.game; if (!rd.game || !G) return; const g = rd.game, done = G.ans != null, nm = d => HE[mod(d, 7)];
      $('rd-hard').checked = rd.hard; $('rd-score').textContent = `${sc.ok} נכונות מתוך ${sc.n}. רצף ${sc.run}, שיא ${rd.best}.`; const left = G.end ? Math.max(0, Math.ceil((G.end - Date.now()) / 1000)) : null;
      if (g === 'fast' && left === 0) { $('rd-ask').textContent = `נגמר הזמן: ${sc.ok} תווים נכונים בדקה.`; $('rd-q').innerHTML = $('rd-ans').innerHTML = ''; $('rd-res').textContent = ''; $('rd-next').textContent = 'עוד סיבוב'; $('rd-next').hidden = false; return; }
      $('rd-ask').textContent = g === 'put' ? `איפה כותבים ${nm(G.d)}? לוחצים על החמשה.` : GAMES[g] + (left != null ? ` נשארו ${left} שניות.` : '');
      const key = [g, G.d, G.ans, rd.clef, $('rd-q').clientWidth].join(); if ($('rd-q').dataset.k !== key) { $('rd-q').dataset.k = key;
        if (g === 'ear') $('rd-q').innerHTML = '<button data-hear>להשמיע שוב</button>'; else if (g === 'put') staff($('rd-q'), done ? [{ d: G.ans, cls: right() ? 'ok' : 'no' }, ...(right() ? [] : [{ d: G.d, cls: 'ok' }])] : [], { pick: done ? null : pool() }); else staff($('rd-q'), [{ d: G.d, cls: done ? (right() ? 'ok' : 'no') : '' }]);
        $('rd-ans').innerHTML = g === 'put' ? '' : HE.map((h, i) => `<button data-a="${i}"${done ? ` class="${i === mod(G.d, 7) ? 'good' : i === mod(G.ans, 7) ? 'wrong' : ''}" disabled` : ''}>${h}</button>`).join(''); }
      $('rd-res').textContent = done ? (right() ? 'נכון.' : `לא מדויק. זה ${nm(G.d)}.`) : ''; $('rd-next').hidden = !done || g === 'fast'; $('rd-next').textContent = 'התו הבא';
    }
    const right = () => mod(G.ans, 7) === mod(G.d, 7);
    function answer(d) { if (!G || G.ans != null) return; G.ans = d; const ok = right(); sc.n++; if (ok) { sc.ok++; sc.run++; rd.best = Math.max(rd.best, sc.run); } else sc.run = 0; rKeep(); if (rd.game !== 'fast') playSeq(null, [{ t: 0, d: 1, ms: [midi(G.d)] }]); gameUI(); if (rd.game === 'fast') setTimeout(() => { if (rd.game === 'fast' && G?.end) { newQ(); gameUI(); } }, ok ? 160 : 900); }
    function startGame(g) { halt(); clearInterval(tick); rd.game = g; sc = { ok: 0, n: 0, run: 0 }; G = g === 'fast' ? { end: Date.now() + 60000 } : null; newQ(); gameUI(); if (g === 'fast') tick = setInterval(() => { gameUI(); if (!G?.end || Date.now() > G.end) clearInterval(tick); }, 250); }
    $('rd-games').onclick = e => { const b = e.target.closest('button'); if (b) { startGame(b.dataset.g); $('rd-game').scrollIntoView({ block: 'nearest' }); } };
    $('rd-ans').onclick = e => { const b = e.target.closest('button'); if (b) answer(+b.dataset.a); };
    $('rd-q').onclick = e => { if (e.target.closest('[data-hear]')) return hear(); if (rd.game === 'put') { const t = e.target.closest('.pk'); if (t) answer(+t.dataset.d); } };
    $('rd-next').onclick = () => { if (rd.game === 'fast') return startGame('fast'); newQ(); gameUI(); }; $('rd-hard').onchange = () => { rd.hard = $('rd-hard').checked; rKeep(); newQ(); gameUI(); };

    // ---------- גלגל האקורדים ----------
    let wh = { k: 0, min: false }; const FN = ['הבית', 'מכין את הדומיננטה', 'צובע', 'יוצא מהבית', 'מושך הביתה', 'המינור הקרוב', 'מתוח, רוצה הביתה'], FNm = ['הבית', 'מכין את הדומיננטה', "המז'ור הקרוב", 'יוצא מהבית', 'מושך הביתה, חזק יותר כמז\'ור', 'רך, יורד לדומיננטה', "מוביל למז'ור הקרוב"];
    const RM = [['I', 'M'], ['ii', 'm'], ['iii', 'm'], ['IV', 'M'], ['V', 'M'], ['vi', 'm'], ['vii°', 'd']], Rm = [['i', 'm'], ['ii°', 'd'], ['♭III', 'M'], ['iv', 'm'], ['v', 'm'], ['♭VI', 'M'], ['♭VII', 'M']];
    const majPc = k => mod(k * 7, 12), minPc = k => mod(k * 7 + 9, 12), keyOf = () => { const pc = wh.min ? minPc(wh.k) : majPc(wh.k), D = wh.min ? MIN : MAJ, r = L.spellRoot(pc, D); return { pc, D, r }; };
    const wChords = () => { const { pc, D, r } = keyOf(); return (wh.min ? Rm : RM).map(([n, t], i) => ({ n, t, pc: mod(pc + D[i].i, 12), name: lat(L.note(r, D[i])) + SUF[t], f: (wh.min ? FNm : FN)[i] })); };
    function wheelUI() {
      const P = (r, a) => [200 + r * Math.sin(a), 200 - r * Math.cos(a)].map(v => v.toFixed(1)).join(' '), seg = (r1, r2, i) => { const a = (i - .5) * Math.PI / 6, b = (i + .5) * Math.PI / 6; return `M${P(r2, a)}A${r2} ${r2} 0 0 1 ${P(r2, b)}L${P(r1, b)}A${r1} ${r1} 0 0 0 ${P(r1, a)}Z`; };
      const ch = wChords(), has = (pc, t) => ch.some(c => c.pc === pc && c.t === t), q = keyOf(), S = []; for (let i = 0; i < 12; i++) for (const m of [false, true]) { const pc = m ? minPc(i) : majPc(i), on = wh.k === i && wh.min === m, n = lat(L.spellRoot(pc, m ? MIN : MAJ)) + (m ? 'm' : ''), [x, y] = P(m ? 98 : 157, i * Math.PI / 6).split(' '); S.push(`<g data-k="${i}" data-m="${m ? 1 : ''}" role="button" tabindex="0" aria-label="${n}" class="${on ? 'on' : has(pc, m ? 'm' : 'M') ? 'in' : ''}"><path d="${seg(m ? 70 : 125, m ? 125 : 190, i)}"/><text x="${x}" y="${+y + (m ? 5 : 8)}" font-size="${m ? 16 : 23}">${n}</text></g>`); }
      $('wh-svg').innerHTML = `<svg viewBox="0 0 400 400" role="group" aria-label="גלגל האקורדים" text-anchor="middle" font-family="Heebo,Arial" font-weight="700">${S.join('')}<text x="200" y="196" font-size="30" class="c">${lat(q.r)}</text><text x="200" y="222" font-size="15" class="c2">${wh.min ? 'מינור' : "מז'ור"}</text></svg>`;
      $('wh-name').textContent = `${L.he(q.r)} ${wh.min ? 'מינור' : "מז'ור"}`; $('wh-ch').innerHTML = ch.map((c, i) => `<button data-i="${i}"><small dir="ltr">${c.n}</small><b dir="ltr">${c.name}</b><span>${c.f}</span></button>`).join('');
      $('wh-seq').innerHTML = (wh.min ? [[0, 3, 4], [0, 5, 2, 6], [0, 6, 5, 4]] : [[0, 4, 5, 3], [1, 4, 0], [0, 5, 3, 4], [0, 3, 4], [5, 3, 0, 4]]).map(a => `<button data-q="${a}" dir="ltr">${a.map(i => ch[i].name).join(' · ')}</button>`).join('');
    }
    const wPick = e => { const g = e.target.closest('[data-k]'); if (!g) return; halt(); wh = { k: +g.dataset.k, min: !!g.dataset.m }; wheelUI(); const c = wChords()[0]; playSeq(null, [{ t: 0, d: 1.4, ms: voicing(c.pc, c.t) }]); };
    $('wh-svg').onclick = wPick; $('wh-svg').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wPick(e); } };
    const lit = (box, i) => $(box).querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
    $('wh-ch').onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = wChords()[+b.dataset.i]; halt(); playSeq(null, [{ t: 0, d: 1.4, ms: voicing(c.pc, c.t), on: () => lit('wh-ch', +b.dataset.i) }], { off: () => lit('wh-ch', -1) }); };
    $('wh-seq').onclick = e => { const b = e.target.closest('button'); if (!b) return; const C = wChords(); playSeq(b, b.dataset.q.split(',').map((i, k) => ({ t: k * 1.1, d: 1.1, ms: voicing(C[i].pc, C[i].t), on: () => lit('wh-ch', +i) })), { off: () => lit('wh-ch', -1) }); };

    // ---------- מהלכים ----------
    let pg = { id: 0, pc: 2, bpm: 92, loop: true }; const pNow = () => { const p = PROG[pg.id], r = L.spellRoot(pg.pc, p.mode === 'm' ? MIN : MAJ); return p.ch.map(([n, d, t]) => { const q = L.parse(d)[0]; return { n, t, pc: mod(pg.pc + q.i, 12), name: lat(L.note(r, q)) + SUF[t] }; }); };
    function progUI() {
      $('pg-list').innerHTML = '<b class="om">כל המהלכים</b>' + PCAT.map(([k, h]) => `<h3>${h}</h3>` + PROG.filter(p => p.cat === k).map(p => `<button data-p="${p.id}" aria-pressed="${p.id === pg.id}"><b>${esc(p.name)}</b><small dir="ltr">${p.num}</small></button>`).join('')).join('');
      const p = PROG[pg.id], C = pNow(); $('pg-name').textContent = p.name; $('pg-ch').innerHTML = C.map((c, i) => `<button data-i="${i}"><small dir="ltr">${c.n}</small><b dir="ltr">${c.name}</b></button>`).join(''); $('pg-ch').style.setProperty('--n', C.length > 6 ? 4 : Math.max(3, C.length)); $('pg-ch').classList.toggle('many', C.length > 4); $('pg-why').textContent = p.why; $('pg-ex').innerHTML = p.ex.map(x => `<li>${esc(x)}</li>`).join('');
      $('pg-root').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i}"${i === pg.pc ? ' selected' : ''}>${L.he(L.spellRoot(i, p.mode === 'm' ? MIN : MAJ))} ${p.mode === 'm' ? 'מינור' : "מז'ור"}</option>`).join(''); $('pg-bpm').value = pg.bpm; $('pg-loop').checked = pg.loop;
    }
    $('pg-list').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); pg.id = +b.dataset.p; progUI(); if (innerWidth < 861) $('pg-card').scrollIntoView({ block: 'start', behavior: 'instant' }); };
    $('pg-ch').onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = pNow()[+b.dataset.i]; halt(); playSeq(null, [{ t: 0, d: 1.5, ms: voicing(c.pc, c.t), on: () => lit('pg-ch', +b.dataset.i) }], { off: () => lit('pg-ch', -1) }); };
    $('pg-play').onclick = () => { const q = 60 / pg.bpm, per = PROG[pg.id].cat === 'blues' ? 4 : 2, S = []; pNow().forEach((c, i) => { for (let k = 0; k < per; k++) S.push({ t: (i * per + k) * q, d: q * (k ? .9 : 1), ms: k % 2 ? voicing(c.pc, c.t).slice(1) : voicing(c.pc, c.t), on: () => lit('pg-ch', i) }); }); playSeq($('pg-play'), S, { loop: pg.loop, off: () => lit('pg-ch', -1) }); };
    $('pg-root').onchange = () => { halt(); pg.pc = +$('pg-root').value; progUI(); }; $('pg-bpm').onchange = () => { halt(); pg.bpm = Math.max(40, Math.min(220, +$('pg-bpm').value || 92)); progUI(); }; $('pg-loop').onchange = () => { halt(); pg.loop = $('pg-loop').checked; };

    // ---------- למה אלה הצלילים ----------
    const F0 = hz(48), H = Array(8).fill(false); H[0] = true; const HN = ['היסוד', 'אוקטבה', 'קווינטה', 'אוקטבה', 'טרצה גדולה', 'קווינטה', 'ספטימה נמוכה', 'אוקטבה'];
    function harmUI() { $('wy-h').innerHTML = H.map((on, i) => `<button data-h="${i}" aria-pressed="${on}"><b dir="ltr">×${i + 1}</b><span>${HN[i]}</span></button>`).join(''); }
    $('wy-h').onclick = e => { const b = e.target.closest('button'); if (!b) return; H[b.dataset.h] = !H[b.dataset.h]; harmUI(); halt(); if (H.some(Boolean)) harmPlay(null); };
    const harmPlay = b => playSeq(b, [{ t: 0, d: 2.2, hz: H.flatMap((on, i) => (on ? [F0 * (i + 1)] : [])) }]);
    const A = 220, C4 = hz(60), just = [1, 5 / 4, 3 / 2], temp = [1, 2 ** (4 / 12), 2 ** (7 / 12)], comma = 1.5 ** 12 / 128;
    const DEMO = {
      a: [[A], [A * 2], [A * 4]].map((h, i) => ({ t: i * .9, d: .85, hz: h, w: 1 })), harm: null, c0: [{ t: 0, d: 1.6, hz: [A], w: 1 }], c1: [{ t: 0, d: 1.6, hz: [A * comma], w: 1 }], c2: [{ t: 0, d: 3.5, hz: [A, A * comma], w: 1 }],
      trip: Array.from({ length: 13 }, (_, i) => { let f = 1.5 ** i; while (f >= 2) f /= 2; if (i === 12) f = comma; return { t: i * .55, d: .55, hz: [A * f], w: 1 }; }).concat([{ t: 7.3, d: 1.6, hz: [A], w: 1 }]),
      pure: [{ t: 0, d: 2.6, hz: just.map(r => C4 * r), w: 1 }], temp: [{ t: 0, d: 2.6, hz: temp.map(r => C4 * r), w: 1 }], maj: [{ t: 0, d: 2.2, hz: [4, 5, 6].map(r => C4 * r / 4), w: 1 }], min: [{ t: 0, d: 2.2, hz: [10, 12, 15].map(r => C4 * r / 10), w: 1 }],
      t3: [300, 350, 400].map((c, i) => ({ t: i * 1.7, d: 1.6, hz: [C4, C4 * 2 ** (c / 1200)], w: 1 })), t35: [{ t: 0, d: 2, hz: [C4, C4 * 2 ** (350 / 1200)], w: 1 }],
    };
    $('sc-why').addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (b) return b.dataset.demo === 'harm' ? harmPlay(b) : playSeq(b, DEMO[b.dataset.demo]); const r = e.target.closest('[data-r]'); if (r) { const [p, q] = r.dataset.r.split(':').map(Number); playSeq(null, [{ t: 0, d: 1.8, hz: [C4, C4 * p / q], w: 1 }]); } });
    $('wy-r').innerHTML = [['2:1', 'אוקטבה'], ['3:2', 'קווינטה'], ['4:3', 'קוורטה'], ['5:4', 'טרצה גדולה'], ['6:5', 'טרצה קטנה'], ['45:32', 'טריטון']].map(([r, n]) => `<button data-r="${r}"><b dir="ltr">${r}</b><span>${n}</span></button>`).join(''); harmUI();

    // ---------- מעבדה ----------
    let lb = { c: 700, st: [2, 2, 1, 2, 2, 2, 1], m: 0 };
    const PRE = [['אוקטבה', 1200], ['קווינטה טהורה', cents(1.5)], ['קווינטה בפסנתר', 700], ['טרצה גדולה טהורה', cents(1.25)], ['טרצה גדולה בפסנתר', 400], ['טרצה ניטרלית', 350], ['ספטימה הרמונית', cents(1.75)], ['רבע טון', 50]];
    function centUI() { const r = 2 ** (lb.c / 1200); $('lb-c').value = lb.c; $('lb-out').innerHTML = `<div><b dir="ltr">${lb.c.toFixed(lb.c % 1 ? 1 : 0)}</b><span>סנטים</span></div><div><b dir="ltr">${(lb.c / 100).toFixed(2)}</b><span>חצאי טונים</span></div><div><b dir="ltr">${r.toFixed(4)}</b><span>יחס תדרים</span></div>`; }
    $('lb-pre').innerHTML = PRE.map(([n], i) => `<button data-x="${i}">${n}</button>`).join('');
    $('lb-c').oninput = () => { lb.c = +$('lb-c').value; centUI(); }; $('lb-pre').onclick = e => { const b = e.target.closest('button'); if (b) { lb.c = PRE[+b.dataset.x][1]; centUI(); halt(); centPlay(null); } };
    const centPlay = b => { const f = C4 * 2 ** (lb.c / 1200); playSeq(b, [{ t: 0, d: .8, hz: [C4], w: 1 }, { t: .85, d: .8, hz: [f], w: 1 }, { t: 1.75, d: 1.8, hz: [C4, f], w: 1 }]); }; $('lb-cp').onclick = () => centPlay($('lb-cp'));
    const ivs = st => st.reduce((a, s) => [...a, a.at(-1) + s], [0]).slice(0, -1), same = st => { const k = ivs(st).join(); return L.S.filter(s => s.cat !== 'maqam' && L.iv(s).join() === k); };
    const letters = st => { const I = ivs(st); if (I.length === 7) { const D = I.map((i, l) => ({ l, i, a: i - NAT[l] })); if (D.every(d => Math.abs(d.a) <= 1)) return D.map(d => HE[d.l] + ACC(d.a)); } const N = ['דו', 'רה♭', 'רה', 'מי♭', 'מי', 'פה', 'פה♯', 'סול', 'לה♭', 'לה', 'סי♭', 'סי']; return I.map(i => N[mod(i, 12)]); };
    function buildUI() {
      const sum = lb.st.reduce((a, b) => a + b, 0), ok = sum === 12, M = ok ? same(lb.st) : []; $('lb-st').innerHTML = lb.st.map((s, i) => `<div data-i="${i}"><button data-d="1" aria-label="להגדיל את הצעד">+</button><b>${s}</b><button data-d="-1" aria-label="להקטין את הצעד"${s < 2 ? ' disabled' : ''}>−</button></div>`).join('');
      $('lb-sum').textContent = ok ? `12 מתוך 12. ${letters(lb.st).join(', ')}, דו.` : sum < 12 ? `חסרים ${12 - sum} כדי להגיע לאוקטבה.` : `יש ${sum - 12} יותר מאוקטבה.`; $('lb-sum').classList.toggle('bad', !ok);
      $('lb-who').innerHTML = !ok ? '' : M.length ? `<b>זה ${M.slice(0, 3).map(s => esc(s.name)).join(', או ')}.</b><button data-s="${M[0].id}">לפתוח באטלס</button>` : '<b>אין לו שם באטלס.</b>' + (lb.st.includes(3) ? '<span>יש בו צעד של טון וחצי, כמו בחיג\'אז.</span>' : ''); $('lb-play').disabled = !ok; $('lb-add').disabled = lb.st.length > 11; $('lb-rem').disabled = lb.st.length < 4;
    }
    $('lb-base').innerHTML = ['major', 'minor', 'hminor', 'hijaz', 'mishe', 'hunM', 'pmin', 'whole'].map(id => L.S.find(s => s.id === id)).filter(Boolean).map(s => `<button data-s="${s.id}">${esc(s.name)}</button>`).join('');
    $('lb-base').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); const I = [...L.iv(L.S.find(s => s.id === b.dataset.s)), 12]; lb.st = I.slice(1).map((v, i) => v - I[i]); buildUI(); };
    $('lb-st').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); const i = +b.parentNode.dataset.i; lb.st[i] = Math.max(1, lb.st[i] + +b.dataset.d); buildUI(); };
    $('lb-add').onclick = () => { halt(); lb.st.push(1); buildUI(); }; $('lb-rem').onclick = () => { halt(); lb.st.pop(); buildUI(); }; $('lb-who').onclick = e => { const b = e.target.closest('button'); if (b) app.scale(b.dataset.s, 0); };
    const run8 = (b, st, base, o) => { const I = [...ivs(st), 12]; playSeq(b, [...I, ...I.slice(0, -1).reverse()].map((v, i) => ({ t: i * .34, d: .38, ms: [base + v] })), o); }; $('lb-play').onclick = () => run8($('lb-play'), lb.st, 60);
    const MODE = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'], MS = [2, 2, 1, 2, 2, 2, 1], rot = m => MS.map((_, i) => MS[(i + m) % 7]);
    function modeUI() { const s = L.S.find(x => x.id === MODE[lb.m]); $('lb-ms').innerHTML = HE.map((h, i) => `<button data-m="${i}" aria-pressed="${i === lb.m}">מ${h}</button>`).join(''); $('lb-mr').innerHTML = rot(lb.m).map((v, i) => `<i style="flex:${v}" class="${v === 1 ? 'h' : ''}"><b>${HE[(lb.m + i) % 7]}</b><small>${v === 1 ? 'חצי' : 'טון'}</small></i>`).join(''); $('lb-mn').innerHTML = `<b>${esc(s.name)}</b><span>${esc(s.d)}</span>`; }
    $('lb-ms').onclick = e => { const b = e.target.closest('button'); if (!b) return; halt(); lb.m = +b.dataset.m; modeUI(); run8(null, rot(lb.m), 60 + NAT[lb.m] - (lb.m > 4 ? 12 : 0)); }; $('lb-mo').onclick = () => app.scale(MODE[lb.m], NAT[lb.m]);
    $('lb-t').innerHTML = PURE.map(([n, p, q, st]) => { const c = cents(p / q), d = st * 100 - c; return `<tr data-r="${p}:${q}"><th scope="row">${n}</th><td dir="ltr">${p}:${q}</td><td dir="ltr">${c.toFixed(1)}</td><td dir="ltr">${st * 100}</td><td dir="ltr">${d > .05 ? '+' : ''}${d.toFixed(1)}</td></tr>`; }).join('');

    // ---------- מעבר בין מסכים ----------
    const UI = { read: readUI, wheel: wheelUI, prog: progUI, lab: () => { centUI(); buildUI(); modeUI(); } };
    function quiet() { halt(); clearInterval(tick); if (rd.game === 'fast') { rd.game = ''; G = null; } }
    function show(v) { quiet(); view = v; for (const k of ['hub', 'read', 'wheel', 'prog', 'why', 'lab']) $('sc-' + k).hidden = k !== (v || 'hub'); UI[v]?.(); }
    $('school').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) app.go(b.dataset.go); });
    let lw = 0; new ResizeObserver(() => { const w = $('rd-staff').clientWidth; if (w && Math.abs(w - lw) > 2) { lw = w; if (view === 'read') readUI(); } }).observe($('rd-staff'));
    return { view: show, quiet, VIEWS: ['read', 'wheel', 'prog', 'why', 'lab'], state: () => ({ G, sc, rd }) };
  }
  root.School = { init, PROG, TYPE, midi };
})(window);
