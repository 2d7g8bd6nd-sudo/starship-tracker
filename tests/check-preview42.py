import os, shutil, tempfile, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
 path=Path(tmp)/"demo.html"
 subprocess.run([sys.executable,"tests/preview42.py",str(path)],check=True)
 engine=os.environ.get("ENGINE","chromium")
 browser=pw.webkit.launch() if engine=="webkit" else pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,offline=engine=="chromium")
 errors=[];external=[]
 page.on("pageerror",lambda e: errors.append(str(e)))
 page.on("request",lambda r:external.append(r.url[:100]) if r.url.startswith("http") else None)
 page.set_default_timeout(5000)
 # WebKit also blocks file: navigations in network-offline mode. Block
 # HTTP(S) from the outset and take the context offline for all interactions.
 page.route("http://**/*",lambda route:route.abort())
 page.route("https://**/*",lambda route:route.abort())
 page.goto(path.as_uri(),timeout=20000)
 page.context.set_offline(True)
 def check():
  assert not errors,errors
  assert not external,external
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
 check()
 expect(page.locator("#home #title")).to_have_text("Flight 17")
 assert page.evaluate("[...document.getElementById('home').shadowRoot.querySelectorAll('img')].every(x=>x.naturalWidth>0)")
 page.click('[data-view="form"]')
 page.click('[name=score][value="3"]')
 page.fill('#comment','Opinión de ejemplo')
 page.click('#review button')
 expect(page.locator('#ratings #status')).to_contain_text('Gracias')
 check()
 page.click('[data-view="panel"]')
 expect(page.locator('#result article')).to_have_count(9)
 page.locator('#result select').first.select_option('Resuelta')
 page.select_option('#filter','Resuelta')
 expect(page.locator('#result')).to_contain_text('Opinión de ejemplo')
 check()
 page.click('[data-view="flight"]')
 for i in range(15):page.click('#step-drill')
 expect(page.locator('#drill-link')).to_contain_text('ambas etapas recuperadas')
 check()
 print(engine,'Offline review copy verified OK')
 browser.close()
