"""Client regression. All API requests are intercepted, including the private panel."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlparse,parse_qs
import os,shutil

server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:%s/"%server.server_port
with sync_playwright() as pw:
 engine=os.getenv("ENGINE","chromium")
 b=pw.webkit.launch() if engine=="webkit" else pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 for width in [320,390,1440]:
  p=b.new_page(viewport={"width":width,"height":850},service_workers="block",has_touch=width<700)
  p.set_default_timeout(5000)
  sent=[];errors=[];states=["Pendiente"]
  p.on("pageerror",lambda e: errors.append(str(e)))
  def respond(route):
   r=route.request
   if r.url.startswith(base):return route.continue_()
   url=urlparse(r.url)
   if url.path!='/reviews':return route.abort()
   if r.method=="POST":
    sent.append(r.post_data_json)
    if len(sent)==1:return route.fulfill(status=503,json={})
    return route.fulfill(json={"saved":True})
   assert r.headers.get('authorization')=='Bearer test'
   if r.method=="PUT":
    assert r.post_data_json=={"seq":1,"state":"Resuelta"}
    states.append("Resuelta")
    return route.fulfill(json={"state":states[-1]})
   filtered=parse_qs(url.query).get("state",[states[-1]])[0]
   rows=[dict(sent[0],at=10000,seq=1,state=states[-1])] if filtered==states[-1] else []
   return route.fulfill(json={"configured":True,"items":rows,"distribution":[{"score":0,"total":1}],
     "counts":[{"label":states[-1],"total":1}],"stats":[{"version":"4.2","total":1,"mean":0}]})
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
  p.select_option('#topic','Telemetría')
  p.fill('#comment','<em>Prueba</em>')
  assert p.evaluate("document.documentElement.scrollWidth")<=width
  p.click('#review button')
  expect(p.locator('#status')).to_contain_text("reintentarlo")
  expect(p.locator('#comment')).to_have_value('<em>Prueba</em>')
  p.click('#review button')
  p.wait_for_selector('#review',state="hidden")
  expect(p.locator('#status')).to_contain_text("Gracias")
  assert len(sent)==2 and sent[0]==sent[1] and sent[0]["topic"]=="Telemetría"
  assert sent[0]["score"]==0 and "email" not in sent[0] and "name" not in sent[0]
  p.click("#switch");p.fill("#token","test");p.click("#login button")
  p.wait_for_selector('#result article')
  expect(p.locator('#stats .bar')).to_have_count(7)
  assert not p.locator('#result em').count()
  assert p.evaluate("document.documentElement.scrollWidth")<=width
  p.select_option('#result select','Resuelta')
  expect(p.locator('#status')).to_contain_text("actualizado")
  p.select_option('#filter','Pendiente')
  expect(p.locator('#result')).to_contain_text('No hay opiniones')
  p.select_option('#filter','Resuelta')
  expect(p.locator('#result select')).to_have_value('Resuelta')
  p.click("#exit");assert not p.inner_text("#result")
  p.click("#switch")
  expect(p.locator("#count")).to_have_text("0 / 1000")
  expect(p.locator("#rating")).to_have_text("Elige una puntuación")
  p.click('[value="contact"]');p.fill("#mail","person@example.org")
  p.click('[name=score][value="5"]');p.click('#review button')
  p.wait_for_selector('#review',state="hidden")
  assert sent[-1]["email"]=="person@example.org" and sent[-1]["score"]==5
  assert not errors,errors
  print("OK",engine,width)
  p.close()
 b.close()
server.shutdown()
