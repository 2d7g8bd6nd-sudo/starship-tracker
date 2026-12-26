"""Run from repository root with Python Playwright and Chromium. No live requests."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil,time
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:%s/"%server.server_port
def respond(route):
 url=route.request.url
 if url.startswith(base):return route.continue_()
 if 'future_missions.json' in url:return route.fulfill(json=[dict(Name="Starship Flight 17",Status="launched",WebcastUrl="https://youtube.com/watch?v=abcdefghijk",WebcastLive=True)])
 if 'starship_tracker_public' in url:
  return route.fulfill(json=dict(flight_number=17,ship=dict(lat=26,lon=-96,alt=12345,timestamp=time.time(),speed_m_s=100),booster=dict(lat=26,lon=-97,alt=12200,timestamp=time.time(),speed_m_s=101)))
 route.abort()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 for width in [390,1440]:
  p=browser.new_page(viewport={"width":width,"height":850},service_workers="block")
  p.route("**/*",respond)
  errors=[]
  p.on("pageerror",lambda e: (errors.append(str(e)),print('ERROR',e)))
  p.set_default_timeout(4000)
  def visit(path):
   p.goto(base+path,wait_until="domcontentloaded");p.wait_for_timeout(450)
   w=p.evaluate("document.documentElement.scrollWidth")
   print(width,path,w,flush=True)
   assert w<=width+1
  visit("index.html")
  visit("operaciones.html#prefs")
  p.select_option('#theme','amoled');p.select_option('#units','road')
  assert p.evaluate("document.documentElement.classList.contains('amoled')")
  visit("historial.html#dual-replay")
  p.click('#dual-replay .transport button:last-of-type')
  assert "00:00:58" in p.inner_text("#dual-replay strong")
  p.select_option("#dual-replay .transport select","10")
  p.click('#dual-replay .transport button:nth-of-type(2)');p.wait_for_timeout(500)
  p.click('#dual-replay .transport button:nth-of-type(2)')
  assert int(p.input_value('#dual-replay input'))>58
  visit("starbase.html#base-brief")
  assert p.locator("#base-brief .stages31>div").count()==6
  visit("alertas.html")
  p.evaluate("""localStorage.setItem('starship-tracker-favorites-v1',JSON.stringify([{id:'Ship 44'},{id:'Booster 25'},{id:'Flight 16'}]));document.querySelector('#use-stars').dispatchEvent(new Event('click'))""")
  assert p.input_value('#push-units')=='S44, B25'
  visit("mission.html?launch=1")
  print(p.inner_text("#stream-state"),p.inner_text('#telemetry-connection'),flush=True)
  assert len(p.evaluate('window.gpsStatus.stages'))==2
  assert 'km/h' in p.inner_text('#plots')
  p.click('#stream-open')
  assert p.get_attribute('#official-frame','src').endswith('/abcdefghijk')
  assert p.evaluate("document.documentElement.scrollWidth")<=width+1
  p.evaluate("""()=>{window.missionClock.webcast={url:'https://youtube.com.evil.example/watch?v=abcdefghijk',live:true};window.dispatchEvent(new Event('missionclock'))}""")
  assert not p.locator('#official-frame').count()
  p.click('#operations-tools summary');p.click('[data-panel="drill"]')
  p.evaluate("window.hits=[];window.addEventListener('drill-recovery',e=>hits.push(e.detail))")
  labels=p.evaluate("""()=>Array.from({length:16},(_,i)=>{if(i)document.querySelector('#step-drill').click();return document.querySelector('#drill-title').textContent}).join(' ')""")
  for label in ['Retraso','cancelado','Reanudación','Separación','Pérdida','recuperada','Captura de Starship']:assert label in labels
  assert p.evaluate("hits")==["booster","ship"]
  assert p.evaluate("missionClock.flight")==17
  assert not errors,errors
  p.close()
 browser.close()
server.shutdown()
