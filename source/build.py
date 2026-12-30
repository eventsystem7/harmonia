import os,shutil,hashlib,json,zipfile,re
from PIL import Image,ImageDraw
S='/home/claude/site/';O=os.environ.get('HZ_OUT','/home/claude/net/harmonia/');R='/home/claude/net/src/'
shutil.rmtree(O,ignore_errors=True);os.makedirs(O)
for f in os.listdir(S):
    if f.endswith('.js'):shutil.copy(S+f,O+f)
shutil.copy(R+'store.js',O+'store.js')
for f in('cloud.js','keyer.js','find.js','admin.js'):shutil.copy(R+f,O+f)
shutil.copy('/home/claude/net/f/node_modules/@supabase/supabase-js/dist/umd/supabase.js',O+'supabase.js')
CF=json.load(open('/home/claude/net/cloud.json')) if os.path.exists('/home/claude/net/cloud.json') else {}
if os.environ.get('HZ_URL'):CF={'url':os.environ['HZ_URL'],'key':os.environ['HZ_KEY']}
assert 'secret' not in CF.get('key','')
open(O+'config.js','w').write(open(R+'config.js').read().replace('__URL__',CF.get('url','')).replace('__KEY__',CF.get('key','')))
def rep(s,a,b,n=1):
    assert s.count(a)>=1,a[:70];return s.replace(a,b)
a=open(S+'app.js').read()
a=rep(a,'המצלמה לא זמינה כאן. באפליקציה של Claude בטלפון אתר לא יכול לפתוח מצלמה, אז לצלם במצלמה הרגילה וללחוץ "העלאת סרטון מהמכשיר". הזיהוי זהה.','המצלמה חסומה. לאשר גישה למצלמה בהגדרות הדפדפן, או לצלם במצלמה הרגילה וללחוץ "העלאת סרטון מהמכשיר". הזיהוי זהה.')
a=rep(a,'המיקרופון לא זמין כאן. באפליקציה של Claude אי אפשר להקליט באתר, אז להקליט באפליקציית ההקלטות של הטלפון ולהעלות את הקובץ.','המיקרופון חסום. לאשר גישה למיקרופון בהגדרות הדפדפן, או להקליט באפליקציית ההקלטות של הטלפון ולהעלות את הקובץ.')
a=rep(a,'אי אפשר לקרוא תמונות בתצוגה הזאת. צריך לפתוח את האתר בתוך Claude, או להזין את הטאב כטקסט או בהקלדה.','האתר לא קורא תמונות. אפשר להקליד את המספרים מהתמונה, והמנגינה נבנית מהם.')
a=rep(a,'צריך להתחבר שוב ל-Claude.','לרענן ולנסות שוב.')
a=rep(a,"'השירים נשמרים רק בדפדפן הזה.'","(store.temp ? 'הדפדפן חוסם שמירה, ולכן השירים יימחקו כשהדף ייסגר. לשמור גיבוי לפני כן.' : 'השירים נשמרים במכשיר הזה בלבד. כדאי לשמור גיבוי מדי פעם.')")
a=rep(a,"  addEventListener('visibilitychange', () => { if (document.hidden) flush(); });","""  addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  // ---------- גיבוי ----------
  const bk = t => ($('bk-msg').textContent = t);
  $('bk-out').onclick = async () => { try { flush(); await new Promise(r => setTimeout(r, 150)); const d = new Date(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await store.dump()], { type: 'application/json' })); a.download = `harmonia-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}.json`; a.click(); bk('הגיבוי נשמר כקובץ.'); } catch (e) { console.error(e); bk('הגיבוי לא נשמר. לנסות שוב.'); } };
  $('bk-in').onclick = () => { $('bk-file').value = ''; $('bk-file').click(); };
  $('bk-file').onchange = async () => { const f = $('bk-file').files[0]; if (!f) return; try { const r = await store.load(await f.text()); bk(r.n ? `${r.n === 1 ? 'נוסף שיר אחד' : `נוספו ${r.n} שירים`}${r.same ? `, ו-${r.same} כבר היו כאן` : ''}.` : r.same ? 'כל השירים בקובץ כבר נמצאים כאן.' : 'לא נמצאו שירים בקובץ.'); } catch (e) { console.error(e); bk(e?.code === 'quota_exceeded' ? 'אין מספיק מקום במכשיר.' : 'זה לא קובץ גיבוי של הרמוניה.'); } };""")
a=rep(a,"        status();\n      }\n      shelf();","        status();\n      } else if (m && m.d.ed > (S.ed || 0) && !dbT && !run[S.sid] && !pend[S.sid] && !playing) openDoc(m.id, m.d, true); // גרסה חדשה ממכשיר אחר\n      shelf();")
a=rep(a,"    $('aset').scrollIntoView({ block: 'nearest' });","    window.Cloud.log('upload', `${file.name || (pickd.video ? 'צילום במצלמה' : 'הקלטה במיקרופון')}, ${mmss(Math.round(buf.duration))}`); $('aset').scrollIntoView({ block: 'nearest' });")
a=rep(a,"      open_(song); if (tone)","      open_(song); window.Cloud.log('heard', `${song.title}, ${notes.length} צלילים`); if (tone)")
a=rep(a,"  $('n-play').onclick = () => numPlay($('n-play'), false);","  $('n-play').onclick = () => { if (loopR?.b !== $('n-play')) window.Cloud.log('write', N.title || 'בלי שם'); numPlay($('n-play'), false); };")
a=rep(a,"      else await dl.save({ filename: nm, data });","      else await dl.save({ filename: nm, data });\n      window.Cloud.log('export', nm);")
assert 'Claude' not in a;open(O+'app.js','w').write(a)
h=open(S+'index.html').read()
h=re.sub(r'<meta name="claude:search"[^>]*>\n','',h)
D='כותבים מספרים של בוזוקי או גיטרה ושומעים מנגינה, מעלים נגינה ומקבלים תווים, ולומדים סולמות, מודוסים ומקאמים.'
h=rep(h,'<title>הרמוניה</title>',f'<title>הרמוניה, מנגינה לתווים</title>\n<meta name="description" content="{D}"><meta property="og:title" content="הרמוניה"><meta property="og:description" content="{D}"><meta property="og:type" content="website"><meta property="og:locale" content="he_IL"><meta name="theme-color" content="#160c08" media="(prefers-color-scheme: dark)"><meta name="theme-color" content="#faf5ea" media="(prefers-color-scheme: light)">\n<link rel="icon" href="icon-192.png" type="image/png"><link rel="apple-touch-icon" href="icon-180.png"><link rel="manifest" href="manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="הרמוניה">\n<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')
h=rep(h,'<p>קריאת התמונה נעשית על ידי Claude. הצלילים והאצבעות מזוהים במכשיר שלך,','<p>ההקלטות והסרטונים לא עולים לשום שרת. הצלילים והאצבעות מזוהים במכשיר שלך,')
h=rep(h,'<li><b>בתמונה:</b> הקו אומר','<li><b>במספרים:</b> הקו אומר')
h=rep(h,'<button id="more" hidden></button></section>','<button id="more" hidden></button><div class="row" id="bk"><button id="bk-out">שמירת גיבוי</button><button id="bk-in">טעינה מגיבוי</button><span id="bk-msg" role="status" class="dim"></span><input type="file" id="bk-file" accept=".json,application/json" hidden></div></section>')
h=rep(h,'<button id="mood"','<button id="who" type="button" hidden aria-label="כניסה"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/></svg><i hidden></i></button><button id="mood"')
h=rep(h,'<ul id="songs">','<div id="sy" hidden><span id="sy-msg" role="status"></span><button id="sy-in">כניסה</button><button id="sy-move" hidden></button></div><ul id="songs">')
G='<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>'
h=rep(h,'<footer class="band">','<dialog id="acct" aria-labelledby="ac-h"><button id="ac-x" aria-label="סגירה">✕</button><h2 id="ac-h"></h2><p id="ac-why">השירים שלך יישמרו בחשבון ויחכו לך בכל טלפון ומחשב. </p><div id="ac-me" hidden><b id="ac-name"></b><span id="ac-mail" dir="ltr"></span><p id="ac-sync" role="status"></p></div><div id="ac-in"><button id="ac-go">'+G+'כניסה עם Google</button></div><p id="ac-msg" role="alert" hidden></p><div id="ac-end"><button id="ac-out">התנתקות</button><button id="ac-kill">מחיקת החשבון</button></div><a class="btn" id="ac-adm" href="admin.html" hidden>דף הניהול</a><a href="privacy.html">פרטיות</a></dialog>\n<footer class="band">')
ON=bool(CF.get('url'))
h=rep(h,'<html lang="he" dir="rtl">','<html lang="he" dir="rtl" data-in="'+('wait' if ON else 'in')+'">')
h=rep(h,'<header id="top">','<div id="gate"'+('' if ON else ' hidden')+'><main><h1>הרמוניה</h1><p>כותבים מספרים, והאתר מנגן. מעלים נגינה, ומקבלים תווים.</p><p id="gt-wait" role="status">בודק את הכניסה</p><button id="gt-go" hidden>'+G+'כניסה עם Google</button><p id="gt-msg" role="alert" hidden></p><small>מנהל האתר רואה מי נכנס ואילו פעולות נעשו. ההקלטות עצמן לא עולות לשרת. <a href="privacy.html">פרטיות</a></small></main></div>\n<header id="top">')
h=rep(h,'<div class="row" style="flex-wrap:nowrap"><button class="main" id="apick"','<form id="fs"><label for="fq">שם השיר או קישור</label><div class="fr"><input id="fq" type="text" autocomplete="off" enterkeyhint="search" placeholder="שם השיר והזמר, או קישור"><button class="main" id="fs-go">חיפוש</button></div></form><p id="fs-msg" role="status" hidden></p><ul id="fs-list"></ul><div id="fs-card" hidden></div><div class="fr2"><span>השיר לא נמצא? להשמיע אותו ליד המכשיר.</span><button id="fs-hear" type="button">האזנה לשיר</button></div><h3 class="fh3">תווים מהנגינה שלך</h3><div class="row" style="flex-wrap:nowrap"><button class="main" id="apick"')
h=rep(h,'<script src="app.js"></script>','<script src="app.js"></script><script src="keyer.js"></script><script src="find.js"></script>')
h=rep(h,'<script src="store.js">','<script src="cloud.js"></script><script src="store.js">')
h=rep(h,'<script src="vexflow.js">','<script src="config.js"></script><script src="vexflow.js">')
h=re.sub(r'(<footer class="band"><p>.*?)</p>',r'\1 <a href="privacy.html">פרטיות</a></p>',h,count=1)
i=h.rindex('</main>');h=h[:i]+'<style>'+open(R+'extra.css').read()+'#s-img{display:none!important}#src{grid-template-columns:repeat(3,minmax(0,1fr))}#who{flex:none;width:44px;height:44px;min-height:44px;padding:0;border:0;background:none;display:grid;place-items:center;color:var(--ink)}#who[hidden]{display:none}#who i{width:32px;height:32px;border-radius:50%;background:var(--gold);color:#22130c;font:700 17px/32px Heebo,Arial,sans-serif;text-align:center}#who i[hidden]{display:none}@media(max-width:760px){#who{width:36px}#mood{width:36px!important}#top{gap:2px}}#sy{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:14px;padding:12px 16px;border:1px solid var(--line);border-radius:12px;background:var(--wood)}#sy[hidden]{display:none}#sy span{flex:1 1 220px}#acct{width:min(420px,calc(100vw - 32px));box-sizing:border-box;padding:28px 24px;border:1px solid var(--line);border-top:3px solid var(--gold);border-radius:18px;background:var(--bg);color:var(--ink);box-shadow:0 30px 90px #000a}#acct::backdrop{background:#0009}#acct h2{margin:0 0 8px;padding-inline-end:40px}#acct p{margin:0 0 16px;color:var(--dim)}#ac-x{position:absolute;top:14px;inset-inline-end:14px;width:44px;height:44px;padding:0;border:0;background:none;font-size:18px}#ac-go{width:100%;min-height:54px;display:flex;gap:12px;align-items:center;justify-content:center;background:#fff;color:#1f1f1f;border:1px solid #747775;border-radius:12px;font:500 18px Heebo,Arial,sans-serif}#ac-go:hover{background:#f2f2f2}#ac-in{margin-bottom:16px}#ac-in[hidden],#ac-me[hidden],#ac-msg[hidden]{display:none}#ac-me{display:grid;gap:2px;margin-bottom:4px}#ac-name{font-size:20px}#ac-mail{color:var(--dim);text-align:right;overflow-wrap:anywhere}#ac-sync{margin-top:10px!important}#ac-msg{padding:10px 14px;border:1px solid var(--line);border-radius:10px;color:var(--ink)!important}#ac-msg.bad{border-color:var(--flag)}#ac-end{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}#ac-me[hidden]~#ac-end{display:none}#acct a{color:var(--dim);font-size:15px}#bk{margin-top:26px;padding-top:18px;border-top:1px solid var(--line);align-items:center}</style>\n'+h[i:]
h=rep(h,'<script src="app.js"></script>','<script src="app.js"></script>\n<script>if("serviceWorker"in navigator&&location.protocol==="https:")addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}))</script>')
F='/home/claude/net/f/node_modules/@fontsource-variable/';css=''
for k,n in(('heebo','Heebo'),('frank-ruhl-libre','Frank Ruhl Libre')):
    for m in re.finditer(r'@font-face \{[^}]*\}',open(F+k+'/index.css').read()):
        x=m[0];q=re.search(r'files/([\w-]+-(hebrew|latin)-wght-normal\.woff2)',x)
        if q:shutil.copy(F+k+'/files/'+q[1],O+q[1]);css+=re.sub(r'\s+',' ',x.replace('./files/','').replace(n+' Variable',n))
assert css.count('@font-face')==4,css
h=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>','<style>'+css+'</style>',h);h=re.sub(r'<link rel="preconnect"[^>]*>','',h);assert 'googleapis' not in h
assert 'Claude' not in h and 'claude' not in h
open(O+'index.html','w').write(h)
for f in('admin.html',):open(O+f,'w').write(open(R+f).read().replace('__FONTS__',css))
open(O+'privacy.html','w').write(open(R+'privacy.html').read().replace('__FONTS__',css))
# אייקון: תו זהב על עץ כהה
def icon(n,pad=0):
    k=4;W=n*k;m=Image.new('RGB',(W,W),'#21130d');d=ImageDraw.Draw(m);u=W/100;c=.8 if pad else 1;X=lambda v:(50+(v-50)*c)*u
    for y in(30,42,54,66,78):d.rectangle([0,X(y)-.5*u,W,X(y)+.5*u],fill='#5b3a22')
    g='#e6c67f'
    for cx,cy in((33,72),(67,64)):
        t=Image.new('L',(W,W),0);ImageDraw.Draw(t).ellipse([X(cx-13),X(cy-9.5),X(cx+13),X(cy+9.5)],fill=255);t=t.rotate(20,center=(X(cx),X(cy)));m.paste(g,(0,0),t)
    d.rectangle([X(41),X(28),X(45.5),X(71)],fill=g);d.rectangle([X(75),X(23),X(79.5),X(63)],fill=g);d.polygon([(X(41),X(28)),(X(79.5),X(20)),(X(79.5),X(31)),(X(41),X(39))],fill=g)
    return m.resize((n,n),Image.LANCZOS)
for n in(180,192,512):icon(n).save(f'{O}icon-{n}.png')
icon(512,1).save(O+'icon-mask.png')
json.dump({'name':'הרמוניה','short_name':'הרמוניה','description':D,'lang':'he','dir':'rtl','start_url':'./','scope':'./','display':'standalone','background_color':'#160c08','theme_color':'#160c08','icons':[{'src':'icon-192.png','sizes':'192x192','type':'image/png'},{'src':'icon-512.png','sizes':'512x512','type':'image/png'},{'src':'icon-mask.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]},open(O+'manifest.webmanifest','w'),ensure_ascii=False)
core=['./']+[f for f in sorted(os.listdir(O)) if f.endswith('.woff2')]+re.findall(r'<script src="([^"]+)"',h)+['privacy.html','manifest.webmanifest','icon-192.png']
v=hashlib.sha1(b''.join(open(O+f,'rb').read() for f in sorted(os.listdir(O)))).hexdigest()[:10]
open(O+'sw.js','w').write(open(R+'sw.js').read().replace('__V__',v).replace('__CORE__',json.dumps(core)))
open(O+'_redirects','w').write('/dz/*  https://api.deezer.com/:splat  200\n')
open(O+'_headers','w').write('/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n  Permissions-Policy: camera=(self), microphone=(self), geolocation=()\n  Cache-Control: public, max-age=0, must-revalidate\n')
Z=os.environ.get('HZ_ZIP','/home/claude/net/harmonia-netlify.zip')
if os.path.exists(Z):os.remove(Z)
with zipfile.ZipFile(Z,'w',zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(O)):z.write(O+f,f)
print(v,len(os.listdir(O)),os.path.getsize(Z)/1e6)
