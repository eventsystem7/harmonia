# פענוח מלא דרך המסך, בכל מנוע: רגיל, דיוק של אייפון, וגיבוי
import sys
from playwright.sync_api import sync_playwright
U='http://localhost:8141/'
CFG={'normal':'','iphone':"let z;Object.defineProperty(window,'tf',{configurable:true,get(){return z},set(v){z=v}});setInterval(()=>{if(z?.env&&!z.__h){try{z.env().set('WEBGL_RENDER_FLOAT32_ENABLED',false);z.env().set('WEBGL_FORCE_F16_TEXTURES',true);z.__h=1}catch{}}},5);",'nosimd':"const v=WebAssembly.validate;WebAssembly.validate=()=>false;",'nowasm':"WebAssembly.instantiate=()=>Promise.reject(Error('no'));WebAssembly.compile=()=>Promise.reject(Error('no'));"}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for k in sys.argv[2].split(','):
      for f in sys.argv[3:]:
        c=b.new_context(viewport={'width':390,'height':844},service_workers='block');c.add_init_script(CFG[k]);g=c.new_page();g.set_default_timeout(9000);g.on('pageerror',lambda e:print('ERR',str(e)[:200]));g.on('console',lambda m:m.type in('error','warning') and 'GL' not in m.text and print('  con',m.text[:120]))
        g.goto(U);g.wait_for_timeout(500);g.click('#gt-go');g.wait_for_function("document.documentElement.dataset.in=='in'");g.wait_for_timeout(600)
        g.click('#s-aud');g.set_input_files('#afile',f);g.wait_for_function("!document.getElementById('aset').hidden",timeout=60000);g.wait_for_timeout(500)
        g.select_option('#akind',sys.argv[1]);g.evaluate("window.__t=performance.now()");
        if g.locator('#vis').is_visible():g.uncheck('#vis')
        g.click('#ago');g.wait_for_timeout(800);g.wait_for_function("document.getElementById('prog').hidden",timeout=400000)
        print(k,f.split('/')[-1],g.evaluate("[Hear.engine(),Math.round((performance.now()-__t)/1000)+'s',__bz.state?.().S?.au?.raw.length,document.getElementById('msg').hidden?'':document.getElementById('msg').innerText,document.getElementById('note').innerText.slice(0,60),location.hash]"));c.close()
    b.close()
