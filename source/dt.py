import json
from playwright.sync_api import sync_playwright
U='http://localhost:8141/'
PATCH='''(()=>{let ac,d;navigator.mediaDevices.getUserMedia=async()=>{ac=new AudioContext();d=ac.createMediaStreamDestination();window.__tone=(m,t,len)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.value=440*2**((m-69)/12);const z=ac.currentTime+t;g.gain.setValueAtTime(0,z);g.gain.linearRampToValueAtTime(.5,z+.004);g.gain.exponentialRampToValueAtTime(.02,z+Math.max(.1,len));g.gain.linearRampToValueAtTime(0,z+len+.03);o.connect(g).connect(d);o.start(z);o.stop(z+len+.05)};return d.stream};
window.__perform=bad=>{const c=document.getElementById('dr-count'),mo=new MutationObserver(()=>{if(c.textContent!=='לנגן')return;mo.disconnect();const {q,a}=__bz.drill.cur();a.forEach((x,i)=>__tone(x.p[0]+(i===bad?1:0),.05+(x.t-a[0].t)*q,x.d*q*.9))});mo.observe(c,{childList:true,characterData:true,subtree:true})}})()'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for w,cs in((390,'light'),(1280,'dark')):
        c=b.new_context(viewport={'width':w,'height':844},color_scheme=cs,service_workers='block',device_scale_factor=2);c.add_init_script(PATCH);g=c.new_page();g.set_default_timeout(9000);g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.on('console',lambda m:m.type=='error' and print('CON',m.text[:200]))
        g.goto(U);g.wait_for_timeout(500);g.click('#gt-go');g.wait_for_function("document.documentElement.dataset.in=='in'");g.wait_for_timeout(700)
        g.click('#top [data-page=songs]');g.set_input_files('#bk-file','harmonia-songs.json');g.wait_for_timeout(1500)
        n=g.locator('#songs>li').count()
        for i in range(n if w==390 else 2):
            g.click('#top [data-page=songs]');g.wait_for_timeout(250);g.locator('#songs>li').nth(i).locator('button').first.click();g.wait_for_timeout(700);g.click('#tb-drill');g.wait_for_timeout(200)
            print(g.input_value('#title')[:16],'|',g.inner_text('#dr-n') if g.locator('#dr-n').is_visible() else 'NONE',g.inner_text('#dr-real'),'lens',g.evaluate("[...document.querySelectorAll('#dr-list option')].length"),'cur',g.evaluate("__bz.drill.cur().a.length"),'sw',g.evaluate('document.documentElement.scrollWidth'))
            if i==1:g.screenshot(path=f'/tmp/d{w}.png',full_page=True)
        g.click('#top [data-page=songs]');g.fill('#find','אודה');g.wait_for_timeout(400);g.locator('#songs>li',has_text='אודה').locator('button').first.click();g.wait_for_timeout(700);g.click('#tb-drill');g.wait_for_timeout(300)
        g.click('#dr-hear');g.wait_for_timeout(1500);print('hear',g.inner_text('#dr-hear'),g.locator('.dn.on').count());g.click('#dr-hear')
        for bad in(2,-1,-1):
            g.evaluate(f'__perform({bad})');g.click('#dr-go');g.wait_for_function("document.querySelector('#dr-say').innerText.match(/תווים נכונים|נקי ב|מוכן|לא שמעתי/)",timeout=40000);g.wait_for_timeout(200);print(bad,g.inner_text('#dr-say').replace('\n',' | '),'->',g.inner_text('#dr-pct'),g.inner_text('#dr-best'))
            if bad==2:g.locator('#t-drill').screenshot(path=f'/tmp/dr{w}.png')
        g.evaluate("0");g.click('#dr-go');g.wait_for_timeout(500);g.click('#dr-go');print('cancel',g.inner_text('#dr-go'),g.locator('#dr-count').is_visible())
        g.click('#dr-step');g.wait_for_timeout(500)
        for i in range(g.evaluate("__bz.drill.cur().a.length")):
            g.evaluate(f"(()=>{{const x=__bz.drill.cur().a[{i}];__tone(x.p[0]+({i}==1?2:0),0,.4);if({i}==1)__tone(x.p[0],.6,.4)}})()");g.wait_for_timeout(1150 if i==1 else 560)
        print('step',g.inner_text('#dr-say').replace('\n',' | '))
        g.reload();g.wait_for_timeout(900);g.locator('#tb-drill').click();g.wait_for_timeout(200);print('kept',g.inner_text('#dr-best'),g.inner_text('#dr-sum'));g.click('#dr-next');print(g.inner_text('#dr-n'));c.close()
    b.close()
