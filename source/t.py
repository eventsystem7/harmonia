import json
from playwright.sync_api import sync_playwright
U='http://localhost:8141/'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);c=b.new_context(viewport={'width':390,'height':844},accept_downloads=True,color_scheme='light',service_workers='allow');g=c.new_page();g.set_default_timeout(9000)
    g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.on('console',lambda m:m.type=='error' and print('CON',m.text[:200], m.location.get('url','')[:80]));g.on('response',lambda r:r.status>=400 and print(r.status,r.url))
    g.goto(U);g.wait_for_timeout(700);g.click('#gt-go');g.wait_for_function("document.documentElement.dataset.in=='in'");g.wait_for_timeout(900);print('font',g.evaluate("document.fonts.ready.then(()=>[...document.fonts].filter(f=>f.status=='loaded').map(f=>f.family))"));print('src',[x.inner_text() for x in g.locator('#src button:visible').all()]);g.screenshot(path='h.png')
    g.click('[data-ex="1"]');g.wait_for_timeout(500);g.click('#top [data-page=songs]');g.wait_for_timeout(500)
    g.set_input_files('#bk-file','harmonia-songs.json');g.wait_for_timeout(1200);print(g.inner_text('#bk-msg'),'|',g.inner_text('#libmsg'),g.locator('#songs>li').count());g.screenshot(path='s.png',full_page=True)
    g.evaluate("document.getElementById('bk-file').value=''");g.set_input_files('#bk-file','harmonia-songs.json');g.wait_for_timeout(500);print(g.inner_text('#bk-msg'));g.set_input_files('#bk-file','/tmp/hz/manifest.webmanifest');g.wait_for_timeout(300);print(g.inner_text('#bk-msg'))
    with g.expect_download() as D:g.click('#bk-out')
    D.value.save_as('/tmp/bk.json');print(D.value.suggested_filename,len(json.load(open('/tmp/bk.json'))['songs']))
    g.locator('#songs>li button').first.click();g.wait_for_timeout(900);print('open',g.evaluate('document.querySelector("#title").value'),g.evaluate("document.getElementById('rbar').hidden"));g.click('#redo-go');g.wait_for_timeout(2500);print(g.inner_text('#c-bpm'),g.inner_text('#saved') if g.locator('#saved').is_visible() else '')
    g.reload();g.wait_for_timeout(1200);print('reload',g.inner_text('#c-bpm'),'sw',g.evaluate('document.documentElement.scrollWidth'))
    g.click('#play');g.wait_for_timeout(3000);print('playing',g.evaluate("document.querySelectorAll('.now').length"));g.click('#play')
    # עלייה של הקלטה
    g.click('#top [data-page=write]');g.click('#s-aud');g.set_input_files('#afile','/tmp/cut.wav');g.wait_for_timeout(1500);g.click('#ago');g.wait_for_function("document.getElementById('prog').hidden",timeout=95000);print('heard',g.inner_text('#note')[:90],'|',g.inner_text('#msg') if g.locator('#msg').is_visible() else '')
    # בלי רשת
    g.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)");g.wait_for_timeout(3000);g.reload();g.wait_for_timeout(1500);c.set_offline(True);g.reload();g.wait_for_timeout(1200);print('offline',g.title(),g.locator('#sheet svg, #n-sheet svg').count());b.close()
