from playwright.sync_api import sync_playwright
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
        p.wait_for_function("document.querySelector('#stop').disabled")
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
        p.wait_for_function("document.querySelector('#view').width===1000")
        p.locator('#view').scroll_into_view_if_needed()
        b=p.locator('#view').bounding_box()
        def move(x,y):p.mouse.move(b['x']+b['width']*x/1000,b['y']+b['height']*y/500)
        move(106,314);p.mouse.down();move(219,361);p.mouse.up()
        p.wait_for_function("document.querySelector('#v0').textContent==='1271'")
        p.click('#zero');p.click('#split')
        p.click('#compare');p.fill('#samples input','1270');p.click('#check .primary')
        p.wait_for_function("document.querySelector('#events').innerText.includes('diferencia 1')")
        p.click('#stop')
        assert p.evaluate("teststream.getTracks()[0].readyState==='ended'")
        data=json.loads(save('json'))
        print('Lab stream',len(data['rows']),[e['message'] for e in data['events']])
        assert data['mode']=='live' and data['rows'][-1]['values']==[1271,None,None,None]
    print('Lab OK',engine,network,errors)
    assert not errors and not network
    browser.close()
