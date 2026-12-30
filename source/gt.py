import json,urllib.request as R,urllib.parse as Q,subprocess
from playwright.sync_api import sync_playwright
U='http://localhost:8141/';M='http://localhost:8140'
subprocess.run('ffmpeg -v error -y -ss 60 -t 30 -i ../t/v3.webm -vn -ac 2 /tmp/prev.m4a',shell=True)
row=lambda i,a,t:{'kind':'song','trackName':t,'trackId':1000+i,'trackTimeMillis':212800,'artistName':a,'artworkUrl100':'','previewUrl':f'https://audio-ssl.itunes.apple.com/{i}.m4a','trackViewUrl':'https://music.apple.com/il/album/x'}
RB=[6,0,131.8]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    def dev(w=390,cs='light'):
        c=b.new_context(viewport={'width':w,'height':844},color_scheme=cs,service_workers='block',device_scale_factor=2,permissions=['microphone']);g=c.new_page();g.set_default_timeout(8000)
        g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.on('console',lambda m:m.type=='error' and print('CON',m.text[:160]))
        def itunes(r):
            q=Q.unquote_plus(r.request.url);L=[] if 'xyzzy' in q else [row(1,'פאר טסי','מה יהיה מחר'),row(2,'<img src=x onerror=alert(1)>','Dynamic "x"')] ;r.fulfill(json={'results':L},headers={'access-control-allow-origin':'*'})
        c.route('https://itunes.apple.com/**',itunes);c.route('https://audio-ssl.itunes.apple.com/**',lambda r:r.fulfill(path='/tmp/prev.m4a',headers={'access-control-allow-origin':'*'}))
        c.route('https://www.youtube.com/**',lambda r:r.fulfill(json={'title':'פאר טסי - מה יהיה מחר (Prod. by X) | הקליפ הרשמי','author_name':'Peer Tasi'},headers={'access-control-allow-origin':'*'}))
        c.route('**/dz/**',lambda r:r.fulfill(json={'data':[{'isrc':'ZZ1','duration':250,'title':'מה יהיה מחר','artist':{'name':'פאר טסי'}},{'isrc':'IL1','duration':213,'title':'מה יהיה מחר','artist':{'name':'פאר טסי'}}]}))
        c.route('https://api.reccobeats.com/**',lambda r:(print('  rb',r.request.url[-9:]),r.fulfill(json={'content':[{'key':RB[0],'mode':RB[1],'tempo':RB[2]}]},headers={'access-control-allow-origin':'*'})))
        return c,g
    def login(g):g.click('#gt-go');g.wait_for_function("document.documentElement.dataset.in=='in'");g.wait_for_timeout(1200)
    c,g=dev();g.goto(U);g.wait_for_timeout(900);vis=lambda g:g.evaluate("[document.documentElement.dataset.in,getComputedStyle(document.querySelector('#hero')).visibility,document.querySelector('#top').inert]")
    print('guest',vis(g));g.screenshot(path='/tmp/g1.png');g.keyboard.press('Tab');print('focus',g.evaluate('document.activeElement.id'));g.goto(U+'#songs');g.wait_for_timeout(400);print('deep',vis(g))
    R.urlopen(M+'/_next?u=g1&deny=1');g.click('#gt-go');g.wait_for_timeout(1500);print('cancel',g.inner_text('#gt-msg'),vis(g));R.urlopen(M+'/_next?u=g1');login(g);print('in',vis(g),g.url,'sw',g.evaluate('document.documentElement.scrollWidth'),'sheet w',g.evaluate("document.querySelector('#n-sheet').clientWidth"))
    g.reload();print('reload first paint',vis(g));g.wait_for_timeout(900);print(vis(g))
    g.click('#s-aud');g.screenshot(path='/tmp/g2.png');g.fill('#fq','מה יהיה מחר');g.click('#fs-go');g.wait_for_timeout(700);print(g.inner_text('#fs-msg'),g.locator('#fs-list li').count());g.locator('#fs-list button').first.click();g.wait_for_selector('#fs-card:not([hidden])');print(g.inner_text('#fs-card')[:420]);g.wait_for_timeout(500);g.locator('#p-aud').screenshot(path='/tmp/g3.png')
    print('both:',g.inner_text('.fw').replace('\n',' | '))
    def again(x):
        RB[:]=x;g.locator('#fs-list button').first.click();g.wait_for_selector('#fs-card:not([hidden])');g.wait_for_timeout(300);return g.inner_text('.fk strong >> nth=0')+' || '+g.inner_text('.fw').replace('\n',' | ')
    print(again([1,0,99]));g.locator('#fs-card').screenshot(path='/tmp/g6.png');g.locator('[data-hear]').first.click();g.wait_for_timeout(300);g.locator('[data-set]').last.click();g.wait_for_timeout(600);print('set',g.inner_text('.fk strong >> nth=0'),g.inner_text('#fs-kept'),g.inner_text('.fw b'))
    g.evaluate("localStorage.removeItem('hz-keys')");print('shared',again([1,0,99]));print('sw',g.evaluate('document.documentElement.scrollWidth'))
    g.click('.fo summary');g.select_option('#fs-pc','4');g.select_option('#fs-mode','hijaz');g.click('[data-setsel]');g.wait_for_timeout(500);print('manual',g.inner_text('.fk strong >> nth=0'))
    g.fill('#fq','https://youtu.be/089v4ZIconM?si=x');g.press('#fq','Enter');g.wait_for_timeout(900);print('yt',g.inner_text('#fs-msg'),g.locator('#fs-list li').count())
    for q in('https://example.com/a','xyzzy','https://youtube.com/@x'):g.fill('#fq',q);g.press('#fq','Enter');g.wait_for_timeout(700);print(q,'->',g.inner_text('#fs-msg'))
    g.click('#fs-hear');g.wait_for_timeout(9500);print(g.inner_text('#fs-hear'));g.click('#fs-hear');g.wait_for_timeout(2500);print('mic',g.inner_text('#fs-msg') if g.locator('#fs-msg').is_visible() else g.inner_text('#fs-card')[:80].replace('\n','|'))
    g.fill('#fq','abc');g.press('#fq','Enter');g.wait_for_timeout(600);g.locator('#fs-list button').first.click();g.wait_for_selector('#fs-card:not([hidden])');g.click('[data-learn]');g.wait_for_timeout(5000);print('learn',g.url,g.inner_text('#l-name'))
    g.click('#top [data-page=write]');g.click('#s-num');g.click('[data-ex="1"]') if g.locator('[data-ex="1"]').is_visible() else 0;g.wait_for_timeout(400);g.click('#n-play');g.wait_for_timeout(500);g.click('#n-play');g.click('#n-open');g.wait_for_timeout(2500);print('kinds',[(x['kind'],x['what']) for x in json.load(R.urlopen(M+'/_ev'))])
    c2,h=dev(1280,'dark');R.urlopen(M+'/_next?u=g2');h.goto(U);h.wait_for_timeout(600);h.screenshot(path='/tmp/g5.png');login(h);h.wait_for_timeout(1000);h.click('#s-aud');h.fill('#fq','מה יהיה');h.click('#fs-go');h.wait_for_timeout(600);h.locator('#fs-list button').first.click();h.wait_for_selector('#fs-card:not([hidden])');print('g2 sees',h.inner_text('.fk strong >> nth=0'),h.inner_text('.fw b'));h.locator('[data-set]').first.click();h.wait_for_timeout(500);print('g2 set',h.inner_text('#fs-kept'));h.screenshot(path='/tmp/g7.png');h.click('#who');print('g2 admin link',h.locator('#ac-adm').is_visible());h.goto(U+'admin.html');h.wait_for_timeout(900);print('g2:',h.inner_text('#msg'))
    g.click('#who');g.wait_for_timeout(300);print('g1 admin link',g.locator('#ac-adm').is_visible());g.screenshot(path='/tmp/g4.png');g.click('#ac-adm');g.wait_for_timeout(1200);g.screenshot(path='/tmp/a1.png',full_page=True);print('sw',g.evaluate('document.documentElement.scrollWidth'));g.locator('#users button').first.click();g.wait_for_timeout(700);print(g.inner_text('#fh'),g.locator('#feed li').count())
    # בלי רשת: מי שכבר נכנס ממשיך
    g.goto(U);g.wait_for_timeout(700);g.click('#who');g.click('#ac-out');g.wait_for_timeout(2000);print('out',vis(g),g.evaluate('localStorage.getItem("hz-ev")'))
    b.close()
