// לימוד סולמות: קטלוג, השמעה, תרגול מול המיקרופון ומבחן שמיעה.
// כל סולם נכתב בדרגות מול מז'ור. b חצי טון למטה, # למעלה, d רבע טון למטה, t רבע טון למעלה
(function (root) {
  const CATS = [
    ['song', 'מתאימים לשיר'], ['basic', 'בסיס'], ['modes', 'מודוסים'], ['adv', 'מודוסים מתקדמים'], ['dromoi', 'דרכים יווניות'], ['maqam', 'מקאמים'], ['pent', 'פנטטוני ובלוז'], ['jew', 'כליזמר וחזנות'], ['sym', 'סימטריים'],
  ];
  const ABOUT = {
    song: 'כל הסולמות באתר מצליל הבית של השיר הפתוח, מהמתאים ביותר למה שניגנת.',
    basic: 'מכאן מתחילים. כל שאר הסולמות מוסברים בהשוואה אליהם.',
    modes: 'שבעת המודוסים של המז\'ור: אותם צלילים, ובכל פעם צליל בית אחר.',
    adv: 'מודוסים של המינור ההרמוני והמלודי, וסולמות נוספים מהעולם.',
    dromoi: 'הדרכים של הבוזוקי, מהרבטיקו ומהלאיקו. השמות באו מהמקאמים, והצלילים הותאמו לסריגים.',
    maqam: 'המקאמים הערביים, עם רבעי טונים. מקאם הוא יותר מסולם: יש בו גם דרך להתקדם ולעבור בין הג\'ינסים שמרכיבים אותו.',
    pent: 'מעט צלילים, קל לאלתר איתם.',
    jew: 'השטייגרים של החזנות והכליזמר.',
    sym: 'סולמות שחוזרים על אותו מרווח, ולכן אין בהם צליל בית ברור.',
  };
  // [מזהה, קטגוריה, שם, דרגות, הסבר, עוד]
  const S = [
    ['major', 'basic', "מז'ור", '1 2 3 4 5 6 7', 'נקודת ההשוואה של כל הסולמות.'],
    ['minor', 'basic', 'מינור טבעי', '1 2 b3 4 5 b6 b7', "שלישית, שישית ושביעית נמוכות מהמז'ור."],
    ['hminor', 'basic', 'מינור הרמוני', '1 2 b3 4 5 b6 7', 'מינור עם שביעית גבוהה, שמושכת חזק לצליל הבית.'],
    ['mminor', 'basic', 'מינור מלודי', '1 2 b3 4 5 6 7', 'עולים עם שישית ושביעית גבוהות, ויורדים כמו במינור טבעי.', { dn: '1 2 b3 4 5 b6 b7' }],
    ['hmajor', 'basic', "מז'ור הרמוני", '1 2 3 4 5 b6 7', "מז'ור עם שישית נמוכה."],

    ['ionian', 'modes', 'יוני', '1 2 3 4 5 6 7', "המודוס הראשון, והוא המז'ור עצמו."],
    ['dorian', 'modes', 'דורי', '1 2 b3 4 5 6 b7', 'מינור עם שישית גבוהה. השישית היא הצליל שמזהה אותו.'],
    ['phrygian', 'modes', 'פריגי', '1 b2 b3 4 5 b6 b7', 'מינור עם שנייה נמוכה, חצי טון מעל הבית.'],
    ['lydian', 'modes', 'לידי', '1 2 3 #4 5 6 7', "מז'ור עם רביעית גבוהה."],
    ['mixolydian', 'modes', 'מיקסולידי', '1 2 3 4 5 6 b7', "מז'ור עם שביעית נמוכה."],
    ['aeolian', 'modes', 'איאולי', '1 2 b3 4 5 b6 b7', 'המודוס השישי, והוא המינור הטבעי.'],
    ['locrian', 'modes', 'לוקרי', '1 b2 b3 4 b5 b6 b7', 'מינור עם שנייה וחמישית נמוכות. בלי חמישית זכה קשה לנוח בו.'],

    ['phrdom', 'adv', 'פריגי דומיננטי', '1 b2 3 4 5 b6 b7', 'המודוס החמישי של המינור ההרמוני.'],
    ['ukr', 'adv', 'דורי אוקראיני', '1 2 b3 #4 5 6 b7', 'דורי עם רביעית גבוהה. המודוס הרביעי של המינור ההרמוני.'],
    ['lydaug', 'adv', 'לידי מוגדל', '1 2 3 #4 #5 6 7', 'לידי עם חמישית גבוהה. המודוס השלישי של המינור המלודי.'],
    ['lyddom', 'adv', 'לידי דומיננטי', '1 2 3 #4 5 6 b7', "מז'ור עם רביעית גבוהה ושביעית נמוכה."],
    ['mixb6', 'adv', 'מיקסולידי ♭6', '1 2 3 4 5 b6 b7', "חצי ראשון של מז'ור וחצי שני של מינור."],
    ['locn2', 'adv', 'לוקרי ♮2', '1 2 b3 4 b5 b6 b7', 'לוקרי עם שנייה רגילה, מוכר באלתור על אקורד חצי מוקטן.'],
    ['altered', 'adv', 'אלטרד', '1 b2 b3 b4 b5 b6 b7', 'כל הדרגות נמוכות. מוכר בג\'אז על אקורד דומיננטה.'],
    ['dorb2', 'adv', 'דורי ♭2', '1 b2 b3 4 5 6 b7', 'דורי עם שנייה נמוכה. המודוס השני של המינור המלודי.'],
    ['neam', 'adv', 'נפוליטני מינורי', '1 b2 b3 4 5 b6 7', 'מינור הרמוני עם שנייה נמוכה.'],
    ['neaM', 'adv', "נפוליטני מז'ורי", '1 b2 b3 4 5 6 7', 'מינור מלודי עם שנייה נמוכה.'],
    ['hunM', 'adv', "הונגרי מז'ורי", '1 #2 3 #4 5 6 b7', 'שנייה ורביעית גבוהות, ושביעית נמוכה.'],

    ['drast', 'dromoi', 'ראסט', '1 2 3 4 5 6 7', "על סריגים זה מז'ור. בירידה השביעית יורדת לעתים קרובות.", { dn: '1 2 3 4 5 6 b7' }],
    ['hijaz', 'dromoi', "חיג'אז", '1 b2 3 4 5 b6 b7', 'הקפיצה בין השנייה הנמוכה לשלישית היא הצבע שלו.'],
    ['hijazkar', 'dromoi', "חיג'אזקאר", '1 b2 3 4 5 b6 7', "שתי קפיצות של טון וחצי, אחת בכל חצי של הסולם."],
    ['pireotiko', 'dromoi', 'פיראוטיקו', '1 b2 3 #4 5 b6 7', "חיג'אזקאר עם רביעית גבוהה. נקרא על שם פיראוס."],
    ['ousak', 'dromoi', 'אוסאק', '1 b2 b3 4 5 b6 b7', 'על סריגים אלה צלילי הפריגי. השנייה עולה לפעמים בחצי טון.'],
    ['houzam', 'dromoi', 'הוזאם', '1 #2 3 4 5 6 7', "מז'ור עם שנייה גבוהה, חצי טון מתחת לשלישית."],
    ['niavent', 'dromoi', 'ניאבנד', '1 2 b3 #4 5 b6 7', 'מינור הרמוני עם רביעית גבוהה.'],
    ['nikriz', 'dromoi', 'ניקריז', '1 2 b3 #4 5 6 b7', 'דורי עם רביעית גבוהה.'],
    ['sabah', 'dromoi', 'סבאח', '1 2 b3 b4 5 b6 b7', 'מינור עם רביעית נמוכה, חצי טון מעל השלישית.'],
    ['karsigar', 'dromoi', 'קרציגר', '1 2 b3 4 b5 6 b7', "חצי ראשון של מינור, ומעליו חיג'אז מהדרגה הרביעית."],
    ['kiourdi', 'dromoi', 'קיורדי', '1 2 b3 4 5 6 b7', 'צלילי הדורי. השישית יורדת לפעמים בחצי טון.'],

    ['mrast', 'maqam', 'ראסט', '1 2 d3 4 5 6 d7', 'השלישית והשביעית באמצע, בין מז\'ור למינור.', { r: 0, fam: 'ראסט', j: ['ראסט', 1, 'ראסט עליון', 5], ap: '1 2 3 4 5 6 7', dn: '1 2 d3 4 5 6 b7' }],
    ['suznak', 'maqam', 'סוזנאק', '1 2 d3 4 5 b6 7', "ראסט למטה וחיג'אז למעלה.", { r: 0, fam: 'ראסט', j: ['ראסט', 1, "חיג'אז", 5], ap: '1 2 3 4 5 b6 7' }],
    ['bayati', 'maqam', 'ביאת', '1 d2 b3 4 5 b6 b7', 'כמו מינור, עם שנייה נמוכה ברבע טון. מהנפוצים במקאמים.', { r: 2, fam: 'ביאת', j: ['ביאת', 1, 'נהוונד', 4], ap: '1 b2 b3 4 5 b6 b7' }],
    ['husayni', 'maqam', 'חוסייני', '1 d2 b3 4 5 d6 b7', 'ביאת שגם השישית שלו גבוהה ברבע טון, עם דגש על הדרגה החמישית.', { r: 2, fam: 'ביאת', j: ['ביאת', 1, 'ביאת', 5], ap: '1 b2 b3 4 5 6 b7' }],
    ['shuri', 'maqam', 'ביאת שורי', '1 d2 b3 4 b5 6 b7', "ביאת למטה וחיג'אז מהדרגה הרביעית.", { r: 2, fam: 'ביאת', j: ['ביאת', 1, "חיג'אז", 4], ap: '1 2 b3 4 b5 6 b7' }],
    ['saba', 'maqam', 'סבא', '1 d2 b3 b4 5 b6 b7', "הרביעית נמוכה, ומהדרגה השלישית מתחיל חיג'אז. הרבה פעמים גם צליל הבית שלמעלה יורד בחצי טון.", { r: 2, fam: 'סבא', j: ['סבא', 1, "חיג'אז", 3, "עג'ם", 6], ap: '1 2 b3 b4 5 b6 b7' }],
    ['sikah', 'maqam', 'סיכה', '1 d2 d3 t4 5 d6 d7', 'צליל הבית עצמו נמוך ברבע טון.', { r: 3.5, fam: 'סיכה', j: ['סיכה', 1, 'ראסט עליון', 3, 'ראסט', 6], ap: '1 b2 b3 4 5 b6 b7' }],
    ['huzam', 'maqam', 'הוזאם', '1 d2 d3 d4 t5 d6 d7', "הנפוץ במשפחת סיכה. מהדרגה השלישית מתחיל חיג'אז. הוא שונה מהוזאם היווני.", { r: 3.5, fam: 'סיכה', j: ['סיכה', 1, "חיג'אז", 3, 'ראסט', 6], ap: '1 b2 b3 b4 5 b6 b7' }],
    ['iraq', 'maqam', 'עיראק', '1 d2 d3 4 d5 d6 d7', 'סיכה שמהדרגה השלישית שלו מתחיל ביאת.', { r: 10.5, fam: 'סיכה', j: ['סיכה', 1, 'ביאת', 3, 'ראסט', 6], ap: '1 b2 b3 4 b5 b6 b7' }],
    ['mhijaz', 'maqam', "חיג'אז", '1 b2 3 4 5 b6 b7', 'אפשר לנגן גם עם שישית גבוהה ברבע טון, כשעולים בראסט מהדרגה הרביעית.', { r: 2, fam: "חיג'אז", j: ["חיג'אז", 1, 'נהוונד', 4] }],
    ['mhijazkar', 'maqam', "חיג'אז כאר", '1 b2 3 4 5 b6 7', "חיג'אז בשני חלקי הסולם.", { r: 0, fam: "חיג'אז", j: ["חיג'אז", 1, "חיג'אז", 5] }],
    ['zanjaran', 'maqam', "זנג'ראן", '1 b2 3 4 5 6 b7', "חיג'אז למטה ועג'ם מהדרגה הרביעית.", { r: 0, fam: "חיג'אז", j: ["חיג'אז", 1, "עג'ם", 4] }],
    ['nahawand', 'maqam', 'נהוונד', '1 2 b3 4 5 b6 b7', "צלילי המינור הטבעי. בעלייה השביעית עולה הרבה פעמים, ואז החלק העליון הוא חיג'אז.", { r: 0, fam: 'נהוונד', j: ['נהוונד', 1, 'כורד', 5] }],
    ['mnikriz', 'maqam', 'נכריז', '1 2 b3 #4 5 6 b7', 'טון, ואז חיג\'אז מהדרגה השנייה.', { r: 0, fam: 'נכריז', j: ['נכריז', 1, 'נהוונד', 5] }],
    ['nawa', 'maqam', "נוא את'ר", '1 2 b3 #4 5 b6 7', "נכריז למטה וחיג'אז מהדרגה החמישית.", { r: 0, fam: 'נכריז', j: ['נכריז', 1, "חיג'אז", 5] }],
    ['athar', 'maqam', "את'ר כורד", '1 b2 b3 #4 5 b6 7', "נדיר. בין נוא את'ר לכורד.", { r: 0, fam: 'נכריז', j: ["את'ר כורד", 1, "חיג'אז כאר", 5] }],
    ['kurd', 'maqam', 'כורד', '1 b2 b3 4 5 b6 b7', 'צלילי הפריגי, בלי רבעי טונים. נוח לבוזוקי ולגיטרה.', { r: 2, fam: 'כורד', j: ['כורד', 1, 'נהוונד', 4] }],
    ['lami', 'maqam', 'לאמי', '1 b2 b3 4 b5 b6 b7', 'כורד על הבית וכורד מהדרגה הרביעית.', { r: 2, fam: 'כורד', j: ['כורד', 1, 'כורד', 4] }],
    ['ajam', 'maqam', "עג'ם", '1 2 3 4 5 6 7', "צלילי המז'ור.", { r: 10, fam: "עג'ם", j: ["עג'ם", 1, "עג'ם", 5] }],

    ['pmaj', 'pent', "פנטטוני מז'ורי", '1 2 3 5 6', "מז'ור בלי הרביעית והשביעית."],
    ['pmin', 'pent', 'פנטטוני מינורי', '1 b3 4 5 b7', 'מינור בלי השנייה והשישית.'],
    ['blues', 'pent', 'בלוז מינורי', '1 b3 4 b5 5 b7', 'פנטטוני מינורי עם צליל מעבר, חמישית נמוכה.'],
    ['bluesM', 'pent', "בלוז מז'ורי", '1 2 b3 3 5 6', "פנטטוני מז'ורי עם צליל מעבר, שלישית נמוכה."],
    ['susp', 'pent', 'פנטטוני מצרי', '1 2 4 5 b7', "בלי שלישית, ולכן לא מז'ור ולא מינור."],
    ['hira', 'pent', "הירג'ושי", '1 2 b3 5 b6', 'סולם יפני עם שני חצאי טון.'],
    ['insen', 'pent', 'אין-סן', '1 b2 4 5 b7', 'סולם יפני שנפתח בחצי טון ואחריו קפיצה גדולה.'],

    ['ahava', 'jew', 'אהבה רבה', '1 b2 3 4 5 b6 b7', "נקרא גם פרייגיש. אותם צלילים כמו חיג'אז."],
    ['mishe', 'jew', 'מי שברך', '1 2 b3 #4 5 6 b7', 'מינור עם רביעית גבוהה, אותם צלילים כמו ניקריז.'],
    ['magen', 'jew', 'מגן אבות', '1 2 b3 4 5 b6 b7', 'צלילי המינור הטבעי.'],
    ['adonai', 'jew', "ה' מלך", '1 2 3 4 5 6 b7', "מז'ור עם שביעית נמוכה. באוקטבה שלמעלה השלישית יורדת לפעמים."],

    ['whole', 'sym', 'טונים שלמים', '1 2 3 #4 #5 b7', 'שישה צלילים, כולם במרחק טון.'],
    ['dimwh', 'sym', 'מוקטן, טון-חצי', '1 2 b3 4 b5 b6 6 7', 'טון וחצי טון לסירוגין. מתאים לאקורד מוקטן.'],
    ['dimhw', 'sym', 'מוקטן, חצי-טון', '1 b2 b3 3 #4 5 6 b7', 'חצי טון וטון לסירוגין. מתאים לאקורד דומיננטה.'],
    ['aug', 'sym', 'מוגדל', '1 b3 3 5 b6 7', 'טון וחצי וחצי טון לסירוגין.'],
    ['chrom', 'sym', 'כרומטי', '1 b2 2 b3 3 4 b5 5 b6 6 b7 7', 'כל 12 הצלילים. תרגיל אצבעות מצוין.'],
  ].map(([id, cat, name, deg, d, x = {}]) => ({ id, cat, name, d, ...x, deg: parse(deg), dn: x.dn && parse(x.dn), ap: x.ap && parse(x.ap) }));
  const BASE = [0, 2, 4, 5, 7, 9, 11], ACC = { b: -1, '#': 1, d: -.5, t: .5 };
  function parse(s) { const B = [0, 2, 4, 5, 7, 9, 11], A = { b: -1, '#': 1, d: -.5, t: .5 }; return s.split(' ').map(t => { const m = /^([b#dt]*)(\d)$/.exec(t), l = m[2] - 1; return { l, a: [...m[1]].reduce((x, c) => x + A[c], 0), i: B[l] + [...m[1]].reduce((x, c) => x + A[c], 0) }; }); }
  const SG = a => (a === -1 ? '♭' : a === 1 ? '♯' : a === -.5 ? '½♭' : a === .5 ? '½♯' : a === -2 ? '♭♭' : a === 2 ? '♯♯' : a === -1.5 ? '1½♭' : a === 1.5 ? '1½♯' : '');
  const HE = ['דו', 'רה', 'מי', 'פה', 'סול', 'לה', 'סי'], mod = (a, n) => ((a % n) + n) % n;
  const iv = sc => sc.deg.map(d => d.i), quarter = sc => sc.deg.some(d => d.i % 1);
  // איות: בוחרים לצליל הבית את השם שנותן הכי מעט סימנים
  function spellRoot(pc, deg) {
    let best = null;
    for (let l = 0; l < 7; l++) for (const a of [0, -.5, .5, -1, 1]) { if (mod(BASE[l] + a - pc, 12)) continue; const r = { l, a }, c = deg.reduce((s, d) => { const q = Math.abs(note(r, d).a); return s + q + (q > 1 ? 2 : 0); }, 0) + Math.abs(a) * .1; if (!best || c < best.c) best = { ...r, c }; }
    return best;
  }
  function note(r, d) { const k = r.l + d.l, l = k % 7, want = BASE[r.l] + r.a + d.i, nat = BASE[l] + 12 * Math.floor(k / 7); return { l, a: Math.round((want - nat) * 2) / 2, o: Math.floor(k / 7) }; }
  const he = n => HE[n.l] + SG(n.a);
  const step = x => ({ .5: '¼', 1: '½', 1.5: '¾', 2: '1', 2.5: '1¼', 3: '1½', 4: '2', 5: '2½' }[x] || String(x / 2));
  // מסלול על הצוואר: יד אחת בחלון של ארבעה סריגים, עם כמה שפחות מעברים
  function path(ms, open, max = 17) {
    const n = open.length; let D = [[]], cur = new Map();
    const cand = m => { const c = []; for (let s = 0; s < n; s++) { const f = m - open[s]; if (f < 0 || f > max) continue; if (f === 0) for (let h = 1; h <= max - 3; h++) c.push([s, f, h]); else for (let h = Math.max(1, Math.ceil(f) - 4); h <= Math.max(1, Math.floor(f)) && h <= max; h++) c.push([s, f, h]); } return c; };
    let prev = cand(ms[0]).map(c => ({ c, v: c[2] * .06 + (c[1] === 0 ? .1 : 0), p: null })); if (!prev.length) return null;
    for (let i = 1; i < ms.length; i++) {
      const nx = cand(ms[i]).map(c => { let b = null; for (const q of prev) { const v = q.v + Math.abs(c[2] - q.c[2]) * 1.1 + (c[2] !== q.c[2] ? .7 : 0) + Math.max(0, Math.abs(c[0] - q.c[0]) - 1) * .6 + (c[1] - c[2] > 3 ? .25 : 0); if (!b || v < b.v) b = { v, p: q }; } return { c, ...b }; });
      if (!nx.length) return null; prev = nx;
    }
    let e = prev.reduce((a, b) => (b.v < a.v ? b : a)); const out = []; while (e) { out.push([e.c[0], e.c[1]]); e = e.p; } return out.reverse();
  }
  const EX = { up: 'עולה ויורד', t3: 'שלשות', t4: 'רביעיות', th: 'טרצות' };
  // רצף התרגיל: אינדקסים בסולם. down=true כשהתו שייך לירידה
  function order(kind, N) {
    const up = [], dn = [], g = kind === 't3' ? [0, 1, 2] : kind === 't4' ? [0, 1, 2, 3] : kind === 'th' ? [0, 2] : [0], w = Math.max(...g);
    for (let i = 0; i + w <= N; i++) g.forEach(k => up.push([i + k, false])); for (let i = N - (kind === 'up' ? 1 : 0); i - w >= 0; i--) g.forEach(k => dn.push([i - k, true]));
    if (kind !== 'up') { const e = up.at(-1); if (e[0] !== N) up.push([N, false]); if (dn[0][0] === N) dn.shift(); if (dn.at(-1)[0] !== 0) dn.push([0, true]); }
    return [...up, ...dn];
  }

  function init(app) {
    const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    let st = { cat: 'dromoi', id: 'hijaz', pc: 2, ex: 'up', oct: 1, bpm: 160, near: false, drone: true }, log = { done: {}, ok: 0, n: 0 };
    try { const q = JSON.parse(localStorage.getItem('bzlearn') || 'null'); if (q) { st = { ...st, ...q.st }; log = { ...log, ...q.log }; } } catch {}
    const keep = () => { try { localStorage.setItem('bzlearn', JSON.stringify({ st, log })); } catch {} };
    const by = id => S.find(s => s.id === id) || S[0], fretted = () => { const T = app.tuning(); return !T.bare && !T.notab; };
    let run = null, mic = null, quiz = null, V = null;

    // הדרגות שבשימוש עכשיו: המדויקות, או הקירוב לסריגים
    const use = sc => (st.near && sc.ap ? { ...sc, deg: sc.ap, dn: null } : sc);
    const rootOf = sc => { let p = st.pc; if (sc.r != null && sc.r % 1 && !(st.near && sc.ap)) { if (p % 1 === 0) p = mod(p - .5, 12); } else if (p % 1) p = mod(p + .5, 12); return p; };
    function plan(sc, ex = st.ex) {
      const u = use(sc), pc = rootOf(sc), T = app.tuning(), O = T.s, lo = T.notab ? 60 : Math.min(...O); let base = pc; while (base < lo) base += 12; while (base - 12 >= lo) base -= 12;
      const top = T.notab ? 200 : Math.max(...O) + 17; let oct = st.oct; if (base + 12 * oct > top) oct = 1;
      const k = u.deg.length, N = k * oct, at = (D, i) => base + D[i % k].i + 12 * Math.floor(i / k), ord = order(ex, N).map(([i, d]) => ({ i, m: at(d && u.dn && u.dn.length === k ? u.dn : u.deg, i), D: d && u.dn && u.dn.length === k ? u.dn : u.deg }));
      const r = spellRoot(pc, u.deg); ord.forEach(q => { q.n = note(r, q.D[q.i % k]); q.he = he(q.n); });
      const P = T.notab ? null : path(ord.map(q => q.m), O); return { u, pc, r, base, oct, k, N, ord, P };
    }
    const nameOf = (sc, pc = rootOf(sc)) => he(spellRoot(pc, use(sc).deg)) + ' ' + sc.name;

    function halt() { if (run) { clearInterval(run.i); run.n.forEach(s => { try { s.stop(); } catch {} }); run = null; } $('l-play').textContent = 'השמעה'; mark(-1); }
    function mark(k) { document.querySelectorAll('#l-neck .now2').forEach(x => x.classList.remove('now2')); document.querySelectorAll('#l-deg .on').forEach(x => x.classList.remove('on')); if (k < 0 || !V) return; const q = V.ord[k], p = V.P?.[k]; if (p) document.querySelector(`#l-neck [data-p="${p[0]}_${p[1]}"]`)?.classList.add('now2'); document.querySelector(`#l-deg [data-i="${q.i % V.k}"]`)?.classList.add('on'); }
    function sound(list, gap, o = {}) { // list: [גובה, אינדקס לסימון]
      app.hush(); halt(); if (!app.audio() || !app.ready(() => sound(list, gap, o))) return; const t0 = app.now() + .08, n = [];
      list.forEach(([m, k], i) => n.push(app.hit(m, t0 + i * gap, gap * (i === list.length - 1 ? 3 : 1.05), .8)));
      if (o.drone != null) for (let i = 0; i < list.length; i += 4) n.push(app.hit(o.drone, t0 + i * gap, gap * 4, .3));
      let c = -1; run = { n, i: setInterval(() => { const j = Math.floor((app.now() - t0) / gap); if (j !== c && j >= 0 && j < list.length) { c = j; if (list[j][1] != null) mark(list[j][1]); } if (j > list.length + 1) { halt(); o.end?.(); } }, 30) };
    }
    const low = b => { let m = b - 12; while (m < 38) m += 12; return m; };
    function listen() { if (run) return halt(); micOff(); sound(V.ord.map((q, k) => [q.m, k]), 60 / st.bpm, { drone: st.drone ? low(V.base) : null }); if (run) $('l-play').textContent = 'עצירה'; }

    // ---------- תצוגה ----------
    function songList() { const w = app.heard(), pc = app.key().pc; if (!w) return []; const tot = w.reduce((a, b) => a + b, 0) || 1, seen = new Map(), out = [];
      for (const sc of S) { if (sc.id === 'chrom') continue; const D = (sc.ap || sc.deg).map(d => mod(pc + d.i, 12)), cov = D.reduce((a, p) => a + w[p], 0) / tot, idle = D.filter(p => w[p] / tot < .01).length, v = cov - idle * .012, key = [...D].sort((a, b) => a - b).join(); if (seen.has(key)) { seen.get(key).also.push(sc); continue; } const o = { sc, cov, v, also: [] }; seen.set(key, o); out.push(o); }
      return out.sort((a, b) => b.v - a.v).slice(0, 10); }
    function draw() {
      const sc = by(st.id); V = plan(sc); const u = V.u, T = app.tuning();
      $('l-cats').innerHTML = CATS.map(([k, n]) => `<button data-k="${k}" aria-pressed="${st.cat === k}">${n}</button>`).join(''); $('l-about').textContent = ABOUT[st.cat];
      const Q = $('l-find').value.trim().replace(/['׳’"]/g, ''), fit = x => x.replace(/['׳’"]/g, '').includes(Q); const L = V.L = Q ? S.filter(s => fit(s.name) || fit(s.fam || '')).map(sc => ({ sc })) : st.cat === 'song' ? songList() : S.filter(s => s.cat === st.cat).map(sc => ({ sc })); let fam = null;
      $('l-list').innerHTML = L.map(({ sc: s, cov, also }) => { const head = Q ? '' : s.fam && st.cat === 'maqam' && s.fam !== fam ? `<h3>משפחת ${esc(fam = s.fam)}</h3>` : ''; return head + `<button data-s="${s.id}"><b>${esc(s.name)}</b><span>${cov != null ? `${Math.round(cov * 100)}% ממה שניגנת${also.length ? `. גם: ${also.slice(0, 3).map(a => esc(a.name)).join(', ')}` : ''}` : (Q ? CATS.find(c => c[0] === s.cat)[1] + '. ' : '') + esc(s.d.split(/(?<=\.) /)[0])}</span><bdi dir="ltr">${s.deg.map(d => SG(d.a) + (d.l + 1)).join(' ')}</bdi>${log.done[s.id] ? '<i title="תרגלת עד הסוף">✓</i>' : ''}</button>`; }).join('') || (Q ? '<p class="dim">אין סולם בשם הזה.</p>' : '<p class="dim">פותחים שיר, ואז רואים כאן מה מתאים לו.</p>');
      $('l-name').textContent = nameOf(sc); $('l-desc').textContent = sc.d;
      { const i = L.findIndex(x => x.sc.id === st.id), P = i > 0 && L[i - 1].sc, N = i >= 0 && L[i + 1]?.sc; $('l-prev').textContent = P ? 'הקודם: ' + P.name : ''; $('l-prev').dataset.s = P?.id || ''; $('l-next').textContent = N ? 'הבא: ' + N.name : ''; $('l-next').dataset.s = N?.id || ''; }
      const half = sc.r != null && sc.r % 1 && !(st.near && sc.ap), roots = Array.from({ length: 12 }, (_, i) => (half ? mod(i - .5, 12) : i)); $('l-root').innerHTML = roots.map(p => `<option value="${p}"${p === V.pc ? ' selected' : ''}>${he(spellRoot(p, u.deg))}</option>`).join('');
      $('l-ex').value = st.ex; $('l-oct').value = st.oct; $('l-bpm').value = st.bpm; $('l-drone').checked = st.drone;
      const k = V.k; $('l-deg').innerHTML = u.deg.map((d, i) => `<span data-i="${i}" class="${i ? '' : 'home'}"><b>${he(note(V.r, d))}</b><small dir="ltr">${SG(d.a)}${d.l + 1}</small></span><em>${step((u.deg[i + 1]?.i ?? 12) - d.i)}</em>`).join('') + `<span class="home"><b>${he(note(V.r, u.deg[0]))}</b><small>8</small></span>`;
      const dn = u.dn ? `בירידה: ${[...u.dn].reverse().map(d => he(note(V.r, d))).join(', ')}.` : ''; const j = sc.j && !(st.near && sc.ap) ? 'מבנה: ' + sc.j.reduce((a, x, i) => (i % 2 ? a : [...a, `${x} מ${he(note(V.r, sc.deg[sc.j[i + 1] - 1]))}`]), []).join(', ') + '.' : '';
      const key = u.deg.map(d => d.i).join(), same = S.filter(s => s.id !== sc.id && iv(s).join() === key && s.name !== sc.name).map(s => `${s.name} (${CATS.find(c => c[0] === s.cat)[1]})`); $('l-more').innerHTML = [dn, j, same.length ? `אותם צלילים: ${same.join(', ')}.` : ''].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('');
      $('l-q').hidden = !quarter(sc); if (quarter(sc)) { $('l-qt').textContent = st.near && sc.ap ? 'עכשיו זה הקירוב לסריגים, בלי רבעי טונים. זה לא הצליל המדויק של המקאם.' : fretted() ? 'יש כאן רבעי טונים. העיגולים המקווקווים נמצאים בין שני סריגים, ובכלי עם סריגים אי אפשר ללחוץ אותם.' : 'יש כאן רבעי טונים. העיגולים המקווקווים הם המקום המדויק לאצבע.'; $('l-near').textContent = st.near && sc.ap ? 'לצלילים המדויקים' : 'קירוב לסריגים'; }
      const on = new Map(); V.P?.forEach((p, i) => on.set(p.join('_'), V.ord[i])); const it = [], set = new Map(u.deg.map(d => [mod(V.pc + d.i, 12), d]));
      if (T.notab) $('l-neck').innerHTML = ''; else { T.s.forEach((o, s) => { for (let f = 0; f <= 17; f += .5) { const d = set.get(mod(o + f, 12)); if (!d) continue; const act = on.has(s + '_' + f), home = d === u.deg[0]; it.push({ s, f, t: he(note(V.r, d)).replace(/½[♭♯]/, '½'), fill: act ? (home ? '#d3ad62' : '#a6ddd0') : '#3a2a20', ink: act ? '#1b100a' : '#b9a386', dash: f % 1 > 0, p: s + '_' + f }); } }); $('l-neck').innerHTML = app.board(Math.max($('l-neck').clientWidth, 760), 17, it, 'ln'); }
      $('l-ns').hidden = !!T.notab; staff(); quizUI(); micUI(); keep();
    }
    function staff() {
      const VF = window.Vex?.Flow, box = $('l-staff'); box.innerHTML = ''; if (!VF) return; const W = Math.max(280, box.clientWidth), ns = [...V.u.deg.map(d => note(V.r, d)), { ...note(V.r, V.u.deg[0]), o: 1 }], wide = W - 6;
      try {
        const R = new VF.Renderer(box, VF.Renderer.Backends.SVG); R.resize(W, 132); const c = R.getContext(), s = new VF.Stave(3, 12, wide); s.addClef('treble').setContext(c).draw();
        const A = { '-1': 'b', 1: '#', '-0.5': 'd', .5: '+', '-2': 'bb', 2: '##', '-1.5': 'db', 1.5: '++' }, t = ns.map(n => { const x = new VF.StaveNote({ keys: [`${'cdefgab'[n.l]}/${4 + n.o}`], duration: 'q', auto_stem: true }); if (A[n.a]) x.addModifier(new VF.Accidental(A[n.a]), 0); return x; });
        const v = new VF.Voice({ num_beats: t.length, beat_value: 4 }).setStrict(false).addTickables(t); new VF.Formatter().joinVoices([v]).format([v], wide - 70); v.draw(c, s);
      } catch (e) { console.warn('staff', e); box.innerHTML = ''; }
    }

    // ---------- תרגול מול המיקרופון ----------
    function micOff(msg) { if (mic) { clearInterval(mic.i); mic.st.getTracks().forEach(t => t.stop()); try { mic.src.disconnect(); } catch {} mic = null; mark(-1); } micUI(msg); }
    function micUI(msg) { $('l-mic').textContent = mic ? 'הפסקת התרגול' : 'תרגול עם המיקרופון'; $('l-coach').hidden = !mic && !msg; if (msg) $('l-coach').innerHTML = `<p>${msg}</p>`; }
    async function practice() {
      if (mic) return micOff(); halt(); app.hush(); quiz = null; if (!app.audio()) return; const sc = by(st.id); if (quarter(sc) && fretted() && sc.ap && !st.near) st.near = true; draw();
      let ms; try { ms = await app.mic(); } catch { return micUI('אין גישה למיקרופון. לאשר אותו בדפדפן ולנסות שוב.'); }
      const ac = app.ctx(), src = ac.createMediaStreamSource(ms), an = ac.createAnalyser(); an.fftSize = 4096; src.connect(an); const buf = new Float32Array(an.fftSize);
      mic = { st: ms, src, k: 0, ok: 0, bad: 0, miss: false, t0: Date.now(), wrong: 0, last: null }; const near = (a, b) => Math.abs(mod(a - b + 6, 12) - 6);
      const show = heard => { const q = V.ord[mic.k], p = V.P?.[mic.k], T = app.tuning(); mark(mic.k); $('l-coach').hidden = false; $('l-coach').innerHTML = `<div class="big">${q.he}</div><div><b>${p ? `מיתר ${app.strN(T.s[p[0]])}, ${p[1] ? 'סריג ' + p[1] : 'פתוח'}` : 'לנגן את התו הזה'}</b><span>${heard || 'מקשיב'}</span><progress max="${V.ord.length}" value="${mic.k}"></progress><small>${mic.k} מתוך ${V.ord.length}</small></div>`; };
      show(); mic.i = setInterval(() => {
        an.getFloatTimeDomainData(buf); const m = app.pitch(buf, ac.sampleRate); if (m == null) { mic.ok = mic.wrong = 0; return; } const q = V.ord[mic.k], prev = V.ord[mic.k - 1], tol = quarter(V.u) ? .24 : .4;
        if (near(m, q.m) < tol) { mic.wrong = 0; if (++mic.ok < 2) return; mic.ok = 0; if (mic.miss) mic.bad++; mic.miss = false; mic.k++; if (mic.k >= V.ord.length) { const s = Math.round((Date.now() - mic.t0) / 1000), clean = V.ord.length - mic.bad; log.done[st.id] = Math.max(log.done[st.id] || 0, Math.round(clean / V.ord.length * 100)); micOff(); draw(); micUI(`<b>סיימת את ${esc(nameOf(sc))}.</b> ${clean} מתוך ${V.ord.length} תווים נקיים, ב-${s} שניות.${clean === V.ord.length && st.ex === 'up' ? ' אפשר לעבור לשלשות.' : ''}`); return; } show('נכון'); return; }
        mic.ok = 0; if (prev && near(m, prev.m) < .5) { mic.wrong = 0; return; }
        if (++mic.wrong === 5) { mic.miss = true; const d = mod(m - q.m + 6, 12) - 6; show(Math.abs(d) < .75 ? `קרוב, ${d > 0 ? 'גבוה' : 'נמוך'} מדי ב-${Math.round(Math.abs(d) * 100)} סנט` : `נשמע ${he(spellRoot(mod(Math.round(m), 12), [{ l: 0, a: 0, i: 0 }]))}, צריך ${q.he}`); }
      }, 45);
    }

    // ---------- מבחן שמיעה ----------
    function newQuiz() {
      micOff(); halt(); const cat = st.cat === 'song' ? 'basic' : st.cat, all = [], seen = new Set(); for (const s of S.filter(s => s.cat === cat)) { const k = iv(s).join(); if (!seen.has(k)) { seen.add(k); all.push(s); } }
      const mix = a => a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), four = mix(all).slice(0, 4); quiz = { a: four[Math.random() * four.length | 0], four: mix(four), pick: null, pc: [0, 2, 4, 5, 7, 9][Math.random() * 6 | 0] }; quizUI(); playQuiz(quiz.a);
    }
    const playQuiz = s => { const T = app.tuning(); let b = quiz.pc + 48; while (b < Math.min(...T.s) || b < 50) b += 12; const D = [...iv(s), 12]; sound([...D, ...D.slice(0, -1).reverse()].map(i => [b + i, null]), .3, { drone: low(b) }); };
    function quizUI() {
      $('l-tcat').textContent = `הסולם מתנגן, ובוחרים את שמו מתוך ארבעה. עכשיו מתוך: ${CATS.find(c => c[0] === (st.cat === 'song' ? 'basic' : st.cat))[1]}. כדי לשנות, בוחרים סוג אחר בדף הסולמות.`; $('l-ask').hidden = !!quiz; $('l-quiz').hidden = !quiz; $('l-score').textContent = log.n ? `${log.ok} נכונות מתוך ${log.n}` : ''; if (!quiz) return; const done = quiz.pick;
      $('l-quiz').innerHTML = `<b>איזה סולם שמעת?</b><div class="row">${quiz.four.map(s => `<button data-a="${s.id}"${done ? ` class="${s === quiz.a ? 'good' : s.id === done ? 'wrong' : ''}"` : ''}>${esc(s.name)}</button>`).join('')}</div><p role="status">${done ? (done === quiz.a.id ? 'נכון. ' : `זה היה ${esc(quiz.a.name)}. `) + esc(quiz.a.d) + ' לחיצה על שם משמיעה אותו, להשוואה.' : ''}</p><div class="row"><button data-again>השמעה חוזרת</button>${done ? `<button class="main" data-next>השאלה הבאה</button><button data-open="${quiz.a.id}">ללמוד את ${esc(quiz.a.name)}</button>` : ''}</div>`;
    }

    // ---------- חיבורים ----------
    const go = (id, cat, pc) => { micOff(); halt(); const s = by(id); st.id = s.id; if (cat) st.cat = cat; if (pc != null) st.pc = pc; else if (s.r != null) st.pc = s.r; st.near = false; draw(); };
    $('l-cats').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; quiz = null; $('l-find').value = ''; st.cat = b.dataset.k; draw(); };
    $('l-find').oninput = () => draw();
    const pick = id => go(id, $('l-find').value.trim() ? null : st.cat, st.cat === 'song' ? app.key().pc : by(id).r == null ? Math.floor(st.pc) : null);
    $('l-list').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { pick(b.dataset.s); app.nav('scale'); } };
    $('l-pn').onclick = e => { const b = e.target.closest('[data-s]'); if (b?.dataset.s) { pick(b.dataset.s); scrollTo({ top: 0, behavior: 'instant' }); } };
    document.querySelectorAll('[data-lback]').forEach(b => (b.onclick = () => app.nav('')));
    $('l-toq').onclick = () => { quiz = null; app.nav('quiz'); newQuiz(); };
    const set = (id, f) => ($(id).onchange = () => { micOff(); halt(); f($(id)); draw(); });
    set('l-root', x => (st.pc = +x.value)); set('l-ex', x => (st.ex = x.value)); set('l-oct', x => (st.oct = +x.value)); set('l-drone', x => (st.drone = x.checked)); set('l-bpm', x => (st.bpm = Math.max(40, Math.min(400, +x.value || 160))));
    $('l-near').onclick = () => { micOff(); halt(); st.near = !st.near; draw(); }; $('l-play').onclick = listen; $('l-mic').onclick = practice; $('l-ask').onclick = newQuiz;
    $('l-neck').onclick = e => { const g = e.target.closest('[data-p]'); if (g && app.audio() && !mic) { const [s, f] = g.dataset.p.split('_').map(Number); app.hit(app.tuning().s[s] + f, app.now() + .01, .8, .8); } };
    $('l-quiz').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('again' in b.dataset) return playQuiz(quiz.a); if ('next' in b.dataset) return newQuiz(); if (b.dataset.open) { const id = b.dataset.open; quiz = null; go(id); return app.nav('scale'); } const s = by(b.dataset.a); if (quiz.pick) return playQuiz(s); quiz.pick = s.id; log.n++; if (s === quiz.a) log.ok++; keep(); quizUI(); };
    let lw = 0; new ResizeObserver(() => { const w = $('l-card').clientWidth; if (Math.abs(w - lw) > 2) { lw = w; draw(); } }).observe($('l-card'));
    draw();
    return { draw, open: (id, pc) => { go(id, by(id).cat, pc); app.nav('scale'); }, view: v => { if (v !== $('learn').dataset.view) { halt(); micOff(); if (v !== 'quiz') quiz = null; } $('learn').dataset.view = v || 'list'; quizUI(); }, quiet: () => { halt(); micOff(); }, refresh: () => { if (!run && !mic) draw(); } };
  }
  const api = { S, CATS, init, path, order, note, spellRoot, he, parse, quarter, iv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Learn = api;
})(typeof self !== 'undefined' ? self : this);
