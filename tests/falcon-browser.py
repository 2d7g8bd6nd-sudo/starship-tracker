from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os,json,shutil
engine=os.environ.get('ENGINE','chromium')
with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(**({'executable_path':shutil.which("google-chrome")} if engine=='chromium' else {}))
    p=browser.new_page()
    p.set_default_timeout(10000)
    p.on('dialog',lambda dialog:dialog.accept())
    errors=[];network=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda msg:print('Console',msg.text[:250]) if msg.type=='error' else None)
    p.route('https://**/*',lambda route:(network.append(route.request.url),route.abort()))
    p.goto('file:///tmp/Falcon9-Laboratorio.html')
    p.evaluate("""()=>{const interval=window.setInterval;window.setInterval=(cb,ms)=>interval(cb,ms===450?30:ms)}""")
    for w in [360,390,1280]:
        p.set_viewport_size(dict(width=w,height=810))
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
    def save(kind):
        with p.expect_download() as dl:p.click('#'+kind)
        return Path(dl.value.path()).read_text()
    for name in ['demo','dual']:
        p.click('#'+name)
        expect(p.locator("#stop")).to_be_disabled(timeout=25000)
        print('Lab',name,p.inner_text('#stats'),errors)
        obj=json.loads(save('json'))
        bad=[r for r in obj['rows'] if r['values']!=r['expected']]
        print('Lab mismatches',len(bad),str(bad)[:600])
        assert len(obj['rows'])==(31 if name=='demo' else 32)
        assert not bad
        if name=='dual':
            assert any('recuperada' in e['message'] for e in obj['events'])
            assert len(save('csv').splitlines())==33
    if engine=='chromium':
        p.evaluate("""()=>{
          const c=document.createElement('canvas');c.width=1000;c.height=500;
          const g=c.getContext('2d');window.teststream=c.captureStream(12);
          window.setInterval(()=>{g.fillStyle='black';g.fillRect(0,0,1000,500);g.fillStyle='white';g.font='34px Arial';g.fillText('1271',120,350);},60);
          navigator.mediaDevices.getDisplayMedia=async opts=>{if(opts.audio!==false)throw Error();return teststream};
        }""")
        p.click('#live')
        expect(p.locator("#view")).to_have_attribute("width","1000")
        p.locator('#view').scroll_into_view_if_needed()
        b=p.locator('#view').bounding_box()
        def move(x,y):p.mouse.move(b['x']+b['width']*x/1000,b['y']+b['height']*y/500)
        move(106,314);p.mouse.down();move(219,361);p.mouse.up()
        expect(p.locator("#v0")).to_have_text("1271")
        expect(p.locator('#csv')).to_be_enabled()
        p.locator('#actions summary').click();p.fill('#offset','-60');p.click('#sync')
        expect(p.locator('#clock')).to_contain_text('T−')
        p.click('#zero');p.click('#split')
        p.click('#compare');p.fill('#samples input','1270');p.click('#check .primary')
        expect(p.locator("#events")).to_contain_text("diferencia 1")
        p.click('#stop')
        assert p.evaluate("teststream.getTracks()[0].readyState==='ended'")
        data=json.loads(save('json'))
        print('Lab stream',len(data['rows']),[e['message'] for e in data['events']])
        assert data['mode']=='live' and data['rows'][-1]['values']==[1271,None,None,None]
        # Rehearse a recorded clip end-to-end. Use a generated, silent WebM.
        p.evaluate("""async ()=>{
          const c=document.createElement('canvas');c.width=1000;c.height=500;
          const g=c.getContext('2d'),src=c.captureStream(12),rec=new MediaRecorder(src,{mimeType:'video/webm'});
          const blob=new Promise(resolve=>rec.ondataavailable=e=>resolve(e.data));
          rec.start();
          for(let i=0;i<32;i++){
            g.fillStyle='black';g.fillRect(0,0,1000,500);g.fillStyle='white';g.font='34px Arial';g.fillText('1271',120,350);
            await new Promise(resolve=>setTimeout(resolve,90));
          }
          rec.stop();const file=new File([await blob],'test.webm',{type:'video/webm'});
          src.getTracks().forEach(t=>t.stop());
          const dt=new DataTransfer();dt.items.add(file);const u=document.querySelector('#upload');
          u.files=dt.files;u.dispatchEvent(new Event('change'));
        }""")
        expect(p.locator('#pause')).to_have_text('Reanudar')
        p.locator('#view').scroll_into_view_if_needed()
        b=p.locator('#view').bounding_box()
        move(106,314);p.mouse.down();move(219,361);p.mouse.up()
        p.click('#pause')
        expect(p.locator('#csv')).to_be_enabled()
        expect(p.locator('#v0')).to_have_text('1271')
        expect(p.locator('#stop')).to_be_disabled(timeout=8000)
        data=json.loads(save('json'))
        assert data['mode']=='file' and any(r['values'][0]==1271 for r in data['rows'])
        print('Lab video OK',len(data['rows']))
        # Exercise only a mocked private gate on the exact website origin.
        site="https://2d7g8bd6nd-sudo.github.io/starship-tracker/"
        def local(route):
            path=Path(route.request.url.split('/')[-1])
            assert path.name in ['falcon.html','falcon.css','falcon.js','falcon-ocr.js']
            route.fulfill(path=path)
        p.route(site+"*",local)
        endpoint="https://starship-tracker-telemetry.2d7g8bd6nd.workers.dev/profile"
        def gate(route):
            assert route.request.method=="GET"
            ok=route.request.headers.get("authorization")=="Bearer fixture"
            route.fulfill(status=200 if ok else 401,json={"revision":0} if ok else {},headers={'access-control-allow-origin':'*'})
        p.route(endpoint,gate)
        p.goto(site+"falcon.html")
        expect(p.locator('#lab')).to_be_hidden()
        p.fill('#key','bad');p.click('#gate button')
        expect(p.locator('#auth')).to_contain_text('No se pudo')
        expect(p.locator('#lab')).to_be_hidden()
        p.fill('#key','fixture');p.click('#gate button')
        expect(p.locator('#lab')).to_be_visible()
        p.click('#lock')
        expect(p.locator('#lab')).to_be_hidden()
        print('Lab gate OK')
    print('Lab OK' ,engine,network,errors)
    assert not errors and not network
    browser.close()
