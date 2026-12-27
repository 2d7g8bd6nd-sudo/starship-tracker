"""Check the exact standalone preview at its Pages URL before publishing."""
import os,shutil
from playwright.sync_api import sync_playwright,expect
engine=os.environ.get('ENGINE','chromium')
url='https://2d7g8bd6nd-sudo.github.io/starship-tracker/pruebas/falcon-9/'
with sync_playwright() as pw:
    browser=getattr(pw,engine).launch(**({'executable_path':shutil.which("google-chrome")} if engine=='chromium' else {}))
    for js,expired in [(False,False),(True,True),(True,False)]:
        p=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,java_script_enabled=js)
        errors=[];network=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.route('**/*',lambda route:(network.append(route.request.url),route.abort()))
        p.route(url,lambda route:route.fulfill(path='/tmp/preview-falcon.html',content_type='text/html'))
        if js:
            date='2027-01-11' if expired else '2026-12-27'
            p.add_init_script("Date.now=()=>Date.parse('"+date+"T12:00:00Z'); const interval=window.setInterval;window.setInterval=(cb,ms)=>interval(cb,ms===450?65:ms)")
        p.goto(url)
        if not js or expired:
            expect(p.locator('#loading')).to_be_visible()
            expect(p.locator('#lab')).to_be_hidden()
            expect(p.locator('#loading')).to_contain_text('terminado' if expired else 'Safari')
            print('Lab fallback OK',js,expired)
        else:
            expect(p.locator('#dual')).to_be_in_viewport()
            for w in [320,375,390,430]:
                p.set_viewport_size(dict(width=w,height=810))
                assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
            for btn,result in [('dual','122 de 122'),('demo','62 de 62')]:
                p.tap('#'+btn)
                expect(p.locator('#v2')).not_to_have_text('—')
                expect(p.locator('#notice')).to_contain_text(result,timeout=10000)
                expect(p.locator('#v2')).not_to_have_text('—')
                print('Lab mobile OK',engine,btn,p.inner_text('#stats'))
                if btn=='dual':
                    expect(p.locator('#events')).to_contain_text('recuperada')
                    expect(p.locator('#v0')).to_have_text('5727')
                else:expect(p.locator('#v0')).to_have_text('—')
                assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
            p.tap('#more summary')
            expect(p.locator('#file')).to_be_visible()
        assert not errors and not network,(errors,network)
        p.close()
    browser.close()
