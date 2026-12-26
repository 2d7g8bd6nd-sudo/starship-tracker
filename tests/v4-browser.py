"""Run from repository root with Python Playwright and Chromium. No live requests."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil,time,os
from pathlib import Path
Path("preview").mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:%s/"%server.server_port
def respond(route):
 url=route.request.url
 if url.startswith(base):return route.continue_()
 if "future_missions.json" in url and "mission.html" not in route.request.frame.url:return route.fulfill(json=[])
 if "future_missions.json" in url:return route.fulfill(json=[dict(Name="Starship Flight 17",Status="launched",WebcastUrl="https://youtube.com/watch?v=abcdefghijk",WebcastLive=True)])
 if 'starship_tracker_public' in url:
  return route.fulfill(json=dict(flight_number=17,ship=dict(lat=26,lon=-96,alt=12345,timestamp=time.time(),speed_m_s=100),booster=dict(lat=26,lon=-97,alt=12200,timestamp=time.time(),speed_m_s=101)))
 route.abort()
with sync_playwright() as pw:
 webkit=os.getenv("ENGINE")=="webkit"
 browser=pw.webkit.launch() if webkit else pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 for width in ([390] if webkit else [390,1440]):
  p=browser.new_page(is_mobile=webkit,has_touch=webkit,viewport={"width":width,"height":850},service_workers="block")
  p.route("**/*",respond)
  errors=[]
  p.on("pageerror",lambda e: (errors.append(str(e)),print('ERROR',e)))
  p.set_default_timeout(4000)
  def visit(path):
   p.goto(base+path,wait_until="domcontentloaded");p.wait_for_timeout(450)
   w=p.evaluate("document.documentElement.scrollWidth")
   print(width,path,w,flush=True)
   assert w<=width+1
  def capture(name,selector=None):
   if webkit:return
   dest=f"preview/{width}-{name}.jpg"
   if selector:p.locator(selector).screenshot(path=dest,type="jpeg",quality=89)
   else:p.screenshot(path=dest,type="jpeg",quality=89)
  visit("index.html")
  capture("inicio")
  for path in ["explorar.html#vehiculos","platforms.html","intelligence.html","raptor.html","vehiculo.html?id=Ship%2044"]:
   visit(path)
  visit("operaciones.html#prefs")
  p.select_option('#theme','amoled');p.select_option('#units','road')
  assert p.evaluate("document.documentElement.classList.contains('amoled')")
  capture("ajustes","#prefs")
  visit("historial.html#dual-replay")
  p.click('#dual-replay .transport button:last-of-type')
  assert "00:00:58" in p.inner_text("#dual-replay strong")
  p.select_option("#dual-replay .transport select","10")
  p.click('#dual-replay .transport button:nth-of-type(2)');p.wait_for_timeout(500)
  p.click('#dual-replay .transport button:nth-of-type(2)')
  assert int(p.input_value('#dual-replay input'))>58
  capture("repeticion","#dual-replay")
  visit("compare.html?a=16&b=15")
  assert p.input_value("#flight-a")=="16" and p.input_value("#flight-b")=="15"
  visit("starbase.html#base-brief")
  assert p.locator("#base-brief .stages31>div").count()==6
  capture("starbase","#base-brief")
  visit("alertas.html")
  p.evaluate("""localStorage.setItem('starship-tracker-favorites-v1',JSON.stringify([{id:'Ship 44'},{id:'Booster 25'},{id:'Flight 16'}]));document.querySelector('#use-stars').dispatchEvent(new Event('click'))""")
  assert p.input_value('#push-units')=='S44, B25'
  visit("mission.html?launch=1")
  print(p.inner_text("#stream-state"),p.inner_text('#telemetry-connection'),flush=True)
  assert len(p.evaluate('window.gpsStatus.stages'))==2
  assert 'km/h' in p.inner_text('#plots')
  capture("motores","#systems-view")
  p.click('#stream-open')
  assert p.get_attribute('#official-frame','src').endswith('/abcdefghijk')
  assert p.evaluate("document.documentElement.scrollWidth")<=width+1
  p.evaluate("""()=>{window.missionClock.webcast={url:'https://youtube.com.evil.example/watch?v=abcdefghijk',live:true};window.dispatchEvent(new Event('missionclock'))}""")
  assert not p.locator('#official-frame').count()
  p.click('#operations-tools summary');p.click('[data-panel="drill"]')
  p.evaluate("window.hits=[];window.addEventListener('drill-recovery',e=>hits.push(e.detail))")
  labels=p.evaluate("""()=>Array.from({length:16},(_,i)=>{if(i)document.querySelector('#step-drill').click();return document.querySelector('#drill-title').textContent}).join(' ')""")
  for label in ['Retraso','cancelado','Reanudación','Separación','Pérdida','recuperada','Captura de Starship']:assert label in labels
  capture("simulacro","#drill")
  assert p.evaluate("hits")==["booster","ship"]
  assert p.evaluate("missionClock.flight")==17
  p.evaluate("""()=>{const t=Date.now();Date.now=()=>t+130000;window.dispatchEvent(new Event('pageshow'))}""")
  assert p.evaluate("gpsStatus.lost && !gpsStatus.live")
  assert "interrumpida" in p.inner_text('.mission-alert')
  p.evaluate("""()=>{const data=[0,5,50].map(n=>({flight:16,stage:'ship',utc:new Date(100000+n*1000).toISOString(),alt_m:n*1000,speed_m_s:n,source:'prueba'}));flightReview.archive(data);document.querySelector('#review-log').click();const film=document.querySelector('#film');film.currentTime=5;film.dispatchEvent(new Event('timeupdate'));}""")
  assert "18" in p.inner_text("#plots") and p.input_value("#seek")=="105000"
  p.evaluate("""()=>{const f=document.querySelector('#film');f.currentTime=45;f.dispatchEvent(new Event('timeupdate'))}""")
  assert "Sin muestra cercana" in p.inner_text("#plots")
  assert not errors,errors
  p.close()
 browser.close()
server.shutdown()
