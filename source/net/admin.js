// דף הניהול. הנתונים מגיעים רק אם מסד הנתונים מאשר שזה המנהל
(function () {
  const $ = id => document.getElementById(id), H = window.HARMONIA, esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const K = { enter: ['כניסה לאתר', 'כניסות'], upload: ['העלאה או הקלטה', 'העלאות'], heard: ['פענוח לתווים', 'פענוחים'], write: ['ניגון מספרים', 'ניגוני מספרים'], save: ['שמירת שיר חדש', 'שירים חדשים'], find: ['חיפוש שיר', 'חיפושים'], learn: ['לימוד', 'לימוד'], export: ['הורדת תווים', 'הורדות'] };
  const db = window.supabase.createClient(H.url, H.key, { auth: { flowType: 'pkce', detectSessionInUrl: false, persistSession: true, autoRefreshToken: true, storageKey: 'hz-auth' } });
  let D = null, who = null, n = 40; const day = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(t)), hm = t => new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const when = t => { if (!t) return 'עוד לא'; const d = day(t); return `${d === day(Date.now()) ? 'היום' : d === day(Date.now() - 864e5) ? 'אתמול' : new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })} ${hm(t)}`; };
  const fail = t => { $('msg').innerHTML = t; $('msg').hidden = false; $('all').hidden = !D; };
  async function load() {
    const { data: { session } } = await db.auth.getSession(); if (!session) return fail('צריך להיכנס קודם. <a href="./">לכניסה עם Google</a>');
    const { data, error } = await db.rpc('harmonia_admin', { days: +$('range').value });
    if (error) return fail(error.code === '42501' ? `החשבון ${esc(session.user.email)} הוא לא המנהל של האתר.` : /PGRST202|42883/.test(error.code || '') ? 'צריך להריץ את קובץ ה-SQL המעודכן ב-Supabase.' : 'הנתונים לא נטענו. לבדוק את הרשת ולרענן.');
    D = data; $('msg').hidden = true; $('all').hidden = false; draw();
  }
  function draw() {
    const today = day(Date.now()), wk = Date.now() - 7 * 864e5, U = D.users;
    $('nums').innerHTML = [[U.length, 'משתמשים רשומים'], [U.filter(u => u.seen && day(u.seen) === today).length, 'פעילים היום'], [U.filter(u => u.seen && +new Date(u.seen) > wk).length, 'פעילים השבוע'], [U.reduce((a, u) => a + u.songs, 0), 'שירים שמורים']].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
    const N = Math.min(30, +$('range').value), M = new Map(D.days.map(x => [x.d, x])), L = Array.from({ length: N }, (_, i) => day(Date.now() - (N - 1 - i) * 864e5)), top = Math.max(1, ...L.map(d => M.get(d)?.n || 0)), he = d => d.slice(8) + '.' + d.slice(5, 7);
    $('days').innerHTML = L.map(d => { const x = M.get(d); return `<i style="height:${((x?.n || 0) / top) * 100}%" title="${he(d)}: ${x?.n || 0} פעולות, ${x?.u || 0} משתמשים"></i>`; }).join(''); $('days').setAttribute('aria-label', `${N} הימים האחרונים. ביום העמוס ביותר ${top} פעולות.`); $('axis').innerHTML = `<span>${he(L[0])}</span><span>השיא: ${top} ביום</span><span>היום</span>`;
    $('users').innerHTML = U.map(u => `<li><button data-u="${esc(u.id)}" aria-pressed="${who === u.id}"><b>${esc(u.name)}</b><small>${when(u.seen)}</small><small dir="ltr" style="text-align:right">${esc(u.email)}</small><small>${u.songs === 1 ? 'שיר אחד' : u.songs + ' שירים'}</small><small class="did">${Object.keys(K).filter(k => u.did[k]).map(k => `${K[k][1]}: ${u.did[k]}`).join(' · ') || 'אין פעולות בטווח הזה'}</small></button></li>`).join(''); feed();
  }
  function feed() {
    const N = new Map(D.users.map(u => [u.id, u.name])), k = $('kind').value, F = D.feed.filter(x => (!who || x.u === who) && (!k || x.k === k));
    $('fh').textContent = who ? `מה עשה ${N.get(who)}` : 'מה עשו'; if (who) $('fh').textContent = `הפעולות של ${N.get(who)}`; $('clear').hidden = !who;
    $('feed').innerHTML = F.slice(0, n).map(x => `<li><time datetime="${esc(x.t)}">${when(x.t)}</time><span>${K[x.k]?.[0] || esc(x.k)}${x.w ? `: <b>${esc(x.w)}</b>` : ''}${who ? '' : `<small>${esc(N.get(x.u) || '')}</small>`}</span></li>`).join('') || '<li style="display:block">אין פעולות בטווח הזה.</li>'; $('more').hidden = F.length <= n;
  }
  $('kind').innerHTML = '<option value="">כל הפעולות</option>' + Object.entries(K).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('');
  $('users').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; who = who === b.dataset.u ? null : b.dataset.u; n = 40; draw(); if (who) $('fh').scrollIntoView({ behavior: 'smooth' }); };
  $('clear').onclick = () => { who = null; draw(); }; $('kind').onchange = () => { n = 40; feed(); }; $('more').onclick = () => { n += 60; feed(); };
  const go = () => load().catch(e => { console.error(e); fail('הנתונים לא נטענו. לבדוק את הרשת ולרענן.'); }); $('range').onchange = go; setInterval(() => { if (!document.hidden) go(); }, 60000); go();
})();
