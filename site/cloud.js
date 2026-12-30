// כניסה עם Google, דרך Supabase. כשיש חיבור, האתר נפתח רק אחרי כניסה. בלי חיבור מוגדר הוא עובד בלי חשבונות
(function () {
  const $ = id => document.getElementById(id), H = window.HARMONIA || {}, on = /^https?:\/\/\S+$/.test(H.url || '') && (H.key || '').length > 10;
  const mem = { get: () => { try { return JSON.parse(localStorage.getItem('hz-user') || 'null'); } catch { return null; } }, set: u => { try { u ? localStorage.setItem('hz-user', JSON.stringify(u)) : localStorage.removeItem('hz-user'); } catch {} } };
  const script = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => no(new Error('load')); document.head.append(e); });
  let me = null, client = null, store = null, st = { state: 'work', left: 0 }, sdk = null;
  const kit = () => (sdk ??= script('supabase.js').then(() => (client = window.supabase.createClient(H.url, H.key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: 'hz-auth' } }))).catch(e => { sdk = null; throw e; }));
  const card = u => ({ id: u.id, email: u.email || '', name: String(u.user_metadata?.full_name || u.user_metadata?.name || u.email || '').slice(0, 60) });
  // הדפדפנים שבתוך אפליקציות חסומים לכניסה עם Google
  const inApp = /FBAN|FBAV|Instagram|Line\/|TikTok|; wv\)/i.test(navigator.userAgent);
  const say = (t, bad) => { for (const i of ['ac-msg', 'gt-msg']) { $(i).textContent = t; $(i).hidden = !t; $(i).className = bad ? 'bad' : ''; } };
  // ---------- שער: עד הכניסה האתר מוסתר ואי אפשר להגיע אליו גם במקלדת ----------
  const root = document.documentElement;
  function gate(k) { // in: פתוח, wait: בודקים, out: צריך להיכנס
    root.dataset.in = k; for (const e of document.body.children) if (e.id !== 'gate' && !/^(SCRIPT|STYLE)$/.test(e.tagName)) e.inert = k !== 'in';
    $('gate').hidden = k === 'in'; $('gt-go').hidden = k === 'wait'; $('gt-wait').hidden = k !== 'wait'; if (k === 'out') $('gt-go').disabled = false;
  }
  // ---------- יומן פעולות לדף הניהול ----------
  const Q = { get: () => { try { return JSON.parse(localStorage.getItem('hz-ev') || '[]'); } catch { return []; } }, set: a => { try { localStorage.setItem('hz-ev', JSON.stringify(a.slice(-200))); } catch {} } }; let last = '', sending = false;
  function log(kind, what = '') {
    if (!me) return; what = String(what).replace(/\s+/g, ' ').trim().slice(0, 160); const k = kind + what; if (k === last && kind !== 'enter') return; last = k;
    Q.set([...Q.get(), { id: crypto.randomUUID(), user_id: me.id, kind, what, at: new Date().toISOString() }]); clearTimeout(log.t); log.t = setTimeout(send, 1500);
  }
  async function send() {
    if (sending || !client || !me || me.stale) return; const a = Q.get(), mine = a.filter(x => x.user_id === me.id); if (!mine.length) return; sending = true;
    try { const { error } = await client.from('harmonia_events').insert(mine); if (error && !/^(23|22|42)/.test(error.code || '')) throw error; const s = new Set(mine.map(x => x.id)); Q.set(Q.get().filter(x => !s.has(x.id))); } catch (e) { console.warn('log', e?.message || e); }
    sending = false;
  }

  const ready = (async () => {
    if (!on) return null;
    const q = new URLSearchParams(location.search), back = q.has('code'), no = q.get('error') || q.get('error_code'), was = mem.get(), had = (() => { try { return !!localStorage.getItem('hz-auth'); } catch { return false; } })();
    if (no) { history.replaceState(null, '', location.pathname + '#write'); setTimeout(() => { gate('out'); say(no === 'access_denied' ? 'הכניסה בוטלה.' : 'הכניסה לא הצליחה. לנסות שוב.', no !== 'access_denied'); }); }
    if (!back && !had && !was) return null; // אורח: לא טוענים כלום
    let s = null, err = null;
    try { await kit(); const r = await Promise.race([client.auth.getSession(), new Promise((_, n) => setTimeout(() => n(new Error('timeout')), 12000))]); s = r.data?.session; err = r.error; } catch (e) { err = e; console.error(e); }
    if (back) { const u = new URL(location.href); if (u.searchParams.has('code')) u.searchParams.delete('code'); history.replaceState(null, '', u.pathname + '#write'); if (!s) setTimeout(() => say('הכניסה לא הושלמה. לנסות שוב.', true)); }
    if (s) { me = card(s.user); mem.set(me); return { uid: me.id, client, stale: false }; }
    // בלי רשת, או שהכניסה פגה: ממשיכים עם השירים שבמכשיר, ולא מראים ספרייה ריקה
    if (was) { me = { ...was, stale: true }; const c = { uid: was.id, client, stale: true }; if (client) client.auth.onAuthStateChange((e, x) => { if (x?.user?.id === was.id && c.stale) { c.client = client; c.stale = false; me = card(x.user); paint(); store?.sync(true); } }); if (err && !client) addEventListener('online', () => location.reload(), { once: true }); return c; }
    return null;
  })();

  async function login() {
    if (inApp) return say('Google לא מאפשר כניסה מתוך הדפדפן של אפליקציה אחרת. לפתוח את האתר ב-Safari או ב-Chrome ולנסות שוב.', true);
    say(''); $('ac-go').disabled = $('gt-go').disabled = true;
    try { await kit(); const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } }); if (error) throw error; }
    catch (e) { console.error(e); say('אי אפשר להתחבר כרגע. לבדוק את החיבור לרשת ולנסות שוב.', true); $('ac-go').disabled = $('gt-go').disabled = false; }
  }
  let sure = '';
  async function leave(kill) {
    say('');
    if (kill && sure !== 'kill') { sure = 'kill'; $('ac-kill').textContent = 'כן, למחוק את החשבון ואת כל השירים'; return say('המחיקה סופית, בכל המכשירים. כדאי לשמור גיבוי לפני כן.', true); }
    if (!kill && sure !== 'out') { await store?.sync(); const n = await store?.left(); if (n) { sure = 'out'; $('ac-out').textContent = 'להתנתק בכל זאת'; return say(n === 1 ? 'שיר אחד עוד לא עלה לחשבון, ויימחק מהמכשיר אם תתנתקו עכשיו.' : `${n} שירים עוד לא עלו לחשבון, ויימחקו מהמכשיר אם תתנתקו עכשיו.`, true); } }
    try {
      if (kill) { await kit(); const { error } = await client.rpc('harmonia_delete_me'); if (error) throw error; }
      if (client) await client.auth.signOut({ scope: 'local' }).catch(() => {});
    } catch (e) { console.error(e); return say('המחיקה לא הצליחה. לבדוק את החיבור לרשת ולנסות שוב.', true); }
    await store?.wipe(); mem.set(null); Q.set([]); try { localStorage.removeItem('hz-auth'); sessionStorage.setItem('hz-out', '1'); sessionStorage.removeItem('hz-in'); } catch {} location.replace(location.pathname);
  }
  function show() { paint(); say(''); if (!$('acct').open) $('acct').showModal(); }
  async function paint() {
    if (!on) return; $('who').hidden = false; const i = $('who').querySelector('i'); i.hidden = !me; i.textContent = (me?.name || '?').trim()[0]?.toUpperCase() || '?'; $('who').querySelector('svg').style.display = me ? 'none' : ''; $('who').setAttribute('aria-label', me ? `החשבון של ${me.name}` : 'כניסה');
    $('ac-in').hidden = !!me && !me.stale; $('ac-me').hidden = !me; $('ac-h').textContent = me ? 'החשבון שלך' : 'כניסה להרמוניה'; $('ac-why').hidden = !!me;
    if (me) { $('ac-name').textContent = me.name; $('ac-mail').textContent = me.email === me.name ? '' : me.email; }
    const L = st.left, wait = L === 1 ? 'שיר אחד מחכה' : `${L} שירים מחכים`;
    const t = !me ? '' : me.stale ? (navigator.onLine === false ? 'אין רשת. השירים שבמכשיר זמינים, והשינויים יעלו כשהרשת תחזור.' : 'צריך להיכנס שוב כדי לסנכרן. השירים שבמכשיר זמינים.') : st.state === 'work' ? 'מסנכרן את השירים' : st.state === 'ok' ? 'כל השירים שמורים בחשבון.' : st.state === 'off' ? `אין רשת.${L ? ` ${wait} להעלאה.` : ''}` : st.err === 'full' ? 'החשבון מלא. למחוק שירים ישנים כדי לשמור חדשים.' : `הסנכרון לא הצליח.${L ? ` ${wait} להעלאה.` : ''} ננסה שוב.`;
    $('ac-sync').textContent = t; $('sy-msg').textContent = me ? t : 'השירים נשמרים במכשיר הזה. עם כניסה הם יופיעו בכל מכשיר שלך.'; $('sy-in').hidden = !!me && !(me.stale && navigator.onLine !== false); $('sy').hidden = false;
    const n = me && store ? await store.guests().catch(() => 0) : 0; $('sy-move').hidden = !n; $('sy-move').textContent = n === 1 ? 'להעביר לחשבון שיר אחד מהמכשיר' : `להעביר לחשבון ${n} שירים מהמכשיר`;
  }
  // סולם שאושר על ידי המנהל נשמר לכולם
  let boss = false; const soon = p => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error('timeout')), 5000))]);
  const keyOf = async ids => { if (!client || !ids.length) return null; try { const r = await soon(client.from('harmonia_keys').select('track,pc,mode').in('track', ids).limit(1)); if (r.error) throw r.error; return r.data[0] || null; } catch (e) { console.warn('key', e?.message || e); return null; } };
  const setKey = async rows => { if (!boss || !client) return false; try { const { error } = await soon(client.from('harmonia_keys').upsert(rows, { onConflict: 'track' })); if (error) throw error; return true; } catch (e) { console.warn('key', e?.message || e); return false; } };
  window.Cloud = { ready, log, keyOf, setKey, boss: () => boss, sync(x) { st = x; paint(); }, store(s) { store = s; paint(); } };
  if (!on) { gate('in'); return; }
  gate(mem.get() && !/[?&](code|error)=/.test(location.search) ? 'in' : 'wait');
  ready.then(async c => {
    // בלי רשת ממשיכים עם מה שבמכשיר. ברשת, כניסה שפגה חוזרת לשער
    const ok = !!c && (!me.stale || !client || navigator.onLine === false); gate(ok ? 'in' : 'out'); if (!ok) { if (me) say('צריך להיכנס שוב.'); return; }
    let once = false; try { once = !!sessionStorage.getItem('hz-in'); sessionStorage.setItem('hz-in', '1'); } catch {} if (!once) log('enter', /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'טלפון' : 'מחשב'); setInterval(send, 60000);
    if (client && !me.stale) { const r = await client.rpc('harmonia_is_admin'); boss = r.data === true; $('ac-adm').hidden = !boss; }
  }).catch(e => { console.error(e); gate('out'); });
  addEventListener('online', send); addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  $('gt-go').onclick = login;
  // סולם נרשם רק אם נשארו בו כמה שניות
  new MutationObserver(() => { clearTimeout(log.s); log.s = setTimeout(() => { if (location.hash.startsWith('#learn/scale')) log('learn', 'סולם ' + $('l-name').textContent); }, 4000); }).observe($('l-name'), { childList: true, characterData: true, subtree: true });
  const LESSON = { read: 'קריאת תווים', wheel: 'גלגל האקורדים', prog: 'מהלכי אקורדים', why: 'למה אלה הצלילים', lab: 'מעבדת הסולמות', quiz: 'חידון סולמות' }; let was_ = '';
  setInterval(() => { const h = location.hash, m = /^#(school|learn)\/(\w+)/.exec(h); if (h === was_) return; was_ = h; if (m && LESSON[m[2]]) log('learn', LESSON[m[2]]); }, 2000);
  $('who').onclick = show; $('ac-x').onclick = () => $('acct').close(); $('acct').onclick = e => { if (e.target === $('acct')) $('acct').close(); };
  $('acct').addEventListener('close', () => { sure = ''; $('ac-out').textContent = 'התנתקות'; $('ac-kill').textContent = 'מחיקת החשבון'; });
  $('ac-go').onclick = login; $('sy-in').onclick = () => { show(); }; $('ac-out').onclick = () => leave(false); $('ac-kill').onclick = () => leave(true);
  $('sy-move').onclick = async () => { $('sy-move').disabled = true; try { await store.adopt(); } catch (e) { console.error(e); } $('sy-move').disabled = false; paint(); };
  addEventListener('online', paint); addEventListener('offline', paint); ready.then(paint); paint();
})();
