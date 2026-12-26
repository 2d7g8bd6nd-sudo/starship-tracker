from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil
server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:%s/"%server.server_port
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 for width in [390,1440]:
  p=b.new_page(viewport={"width":width,"height":850},service_workers="block")
  p.set_default_timeout(4000)
  sent=[]
  def respond(route):
   r=route.request
   if r.url.startswith(base):return route.continue_()
   if not r.url.endswith('/reviews'):return route.abort()
   if r.method=="POST":
    sent.append(r.post_data_json)
    return route.fulfill(json={"saved":True})
   assert r.headers.get('authorization')=='Bearer test'
   return route.fulfill(json={"configured":False,"items":[dict(sent[0],at=10000,seq=1)],"stats":[{"version":"4.1","total":1,"mean":0}]})
  p.route("**/*",respond)
  p.goto(base+'index.html')
  p.click('footer a[href="./valorar.html"]')
  p.click('#review button')
  assert not sent
  p.click('[value="contact"]')
  p.fill("#alias","Privado")
  p.fill("#mail","private@example.org")
  p.click('[value="anon"]')
  p.click('[name=score][value="0"]')
  p.fill('#comment','<em>Prueba</em>')
  assert p.evaluate("document.documentElement.scrollWidth")<=width
  p.click('#review button')
  p.wait_for_selector('#review',state="hidden")
  assert len(sent)==1 and sent[0]["score"]==0 and "email" not in sent[0] and "name" not in sent[0]
  p.click("#switch");p.fill("#token","test");p.click("#login button")
  p.wait_for_selector('#result article')
  assert not p.locator('#result em').count()
  p.click("#exit");assert not p.inner_text("#result")
  p.goto(base+'valorar.html')
  p.click('[value="contact"]');p.fill("#mail","person@example.org")
  p.click('[name=score][value="5"]');p.click('#review button')
  p.wait_for_selector('#review',state="hidden")
  assert sent[-1]["email"]=="person@example.org" and sent[-1]["score"]==5
  print("OK",width)
  p.close()
 b.close()
server.shutdown()
