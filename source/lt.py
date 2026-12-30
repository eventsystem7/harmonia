import json,urllib.request as R
from playwright.sync_api import sync_playwright
U='http://localhost:8141/';M='http://localhost:8140';rows=lambda:len([x for x in json.load(R.urlopen(M+'/_rows')) if not x[2]])
with sync_playwright() as p:
    b=p.chromium.launch()
    def dev(w=390,cs='light'):
        c=b.new_context(viewport={'width':w,'height':844},color_scheme=cs,service_workers='block',device_scale_factor=2);g=c.new_page();g.set_default_timeout(8000)
        g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.on('console',lambda m:m.type=='error' and print('CON',m.text[:160]));g.goto(U);g.wait_for_timeout(500);return c,g
    def songs(g):g.click('#top [data-page=songs]');g.wait_for_timeout(900);return g.locator('#songs>li').count(),g.inner_text('#sy-msg')
    def login(g):g.click('#gt-go');g.wait_for_function("document.documentElement.dataset.in=='in'");g.wait_for_timeout(1500)
    c1,g=dev();login(g);g.click('#top [data-page=songs]');g.set_input_files('#bk-file','harmonia-songs.json');g.wait_for_timeout(2500);print('in',songs(g),'rows',rows())
    c2,h=dev(1280,'dark');login(h);print('device2',songs(h))
    # עריכה במכשיר 2, ואז מכשיר 1
    h.locator('#songs .so').first.click();h.wait_for_timeout(500);h.fill('#title','שם חדש');h.locator('#title').blur();h.wait_for_timeout(2500);g.reload();g.wait_for_timeout(2000);songs(g);print('edit synced',g.locator('#songs b',has_text='שם חדש').count())
    # מחיקה בלי רשת, ואז רשת
    c1.set_offline(True);g.locator('.sd').last.click();g.locator('[data-yes]').click();g.wait_for_timeout(1200);print('offline del',songs(g));c1.set_offline(False);g.wait_for_timeout(2500);print('online',g.inner_text('#sy-msg'),'rows',rows());h.reload();h.wait_for_timeout(2000);songs(h);h.click('#more') if h.locator('#more').is_visible() else 0;g.click('#more') if g.locator('#more').is_visible() else 0;print('counts',h.locator('#songs>li').count(),g.locator('#songs>li').count())
    h.click('#who');h.wait_for_timeout(300);h.screenshot(path='/tmp/l3.png');print('sw',h.evaluate('document.documentElement.scrollWidth'))
    # התנתקות: דבר לא נשאר
    g.click('#who');g.click('#ac-out');g.wait_for_timeout(2500);print('out',g.url,'bz1',g.evaluate("(localStorage.bz1||'').includes('שם חדש')"),'keys',g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('hz')).join()"),g.evaluate("indexedDB.databases().then(x=>x.map(y=>y.name).join())"),'rows',rows())
    # משתמש אחר באותו מכשיר
    R.urlopen(M+'/_next?u=g2');login(g);print('user2',songs(g));R.urlopen(M+'/_next?u=g1')
    h.click('#ac-kill');h.wait_for_timeout(200);print(h.inner_text('#ac-msg'));h.click('#ac-kill');h.wait_for_timeout(2500);print('killed rows',rows(),h.evaluate('document.documentElement.dataset.in'));b.close()
