"""Run from repository root with Python Playwright and Chromium. Mock feeds, with a separate imagery availability probe."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil,time,os,base64
from pathlib import Path
Path("preview").mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:%s/"%server.server_port
def respond(route):
 url=route.request.url
 if url.startswith(("blob:","data:")):return route.continue_()
 if url.startswith(base):return route.continue_()
 if "future_missions.json" in url and "mission.html" not in route.request.frame.url:return route.fulfill(json=[])
 if "future_missions.json" in url:return route.fulfill(json=[dict(Name="Starship Flight 17",Status="launched",WebcastUrl="https://youtube.com/watch?v=abcdefghijk",WebcastLive=True)])
 if 'starship_tracker_public' in url:
  return route.fulfill(json=dict(flight_number=17,ship=dict(lat=26,lon=-96,alt=12345,timestamp=time.time(),speed_m_s=100),booster=dict(lat=26,lon=-97,alt=12200,timestamp=time.time(),speed_m_s=101)))
 route.fulfill(status=503,headers={"Access-Control-Allow-Origin":"*"},body="Unavailable")
with sync_playwright() as pw:
 webkit=os.getenv("ENGINE")=="webkit"
 browser=pw.webkit.launch_persistent_context("",service_workers="block",is_mobile=True,has_touch=True,viewport={"width":390,"height":850}) if webkit else pw.chromium.launch(executable_path=shutil.which("google-chrome"))
 for width in ([390] if webkit else [390,1440]):
  p=browser.new_page() if webkit else browser.new_page(is_mobile=webkit,has_touch=webkit,viewport={"width":width,"height":850},service_workers="block")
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
   if selector:p.locator(selector).screenshot(path=dest,type="jpeg",quality=89,style=".tracker-header{visibility:hidden!important}")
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
  p.wait_for_selector("#base-brief .stages31",timeout=12000)
  assert p.locator("#base-brief .stages31>div").count()==6
  capture("starbase","#base-brief")
  visit("alertas.html")
  p.evaluate("""async()=>{const key=new URL("./.messages/m-qa",location.href).href;await trackerNotices.put(key,{title:"Prueba de aviso",body:"Nueva hora de despegue",destination:"mission.html?launch=1",at:Date.now(),read:false,path:"alertas.html?notice=qa#inbox"});await caches.delete("tracker-inbox")}""")
  visit("alertas.html?notice=qa#inbox")
  p.wait_for_function("document.querySelector('#inbox').textContent.length>0")
  print("INBOX",p.text_content("#inbox")[:300],p.evaluate("async()=> (await (await caches.open('tracker-inbox')).keys()).map(k=>k.url)"),flush=True)
  inbox_ok="Nueva hora de despegue" in p.text_content("#inbox")
  if inbox_ok:assert p.get_attribute("#inbox article a","href")=="mission.html?launch=1"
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
  p.evaluate("""()=>{const data=[0,5,50].map(n=>({flight:16,stage:'ship',utc:new Date(100000+n*1000).toISOString(),alt_m:n*1000,speed_m_s:n,source:'prueba'}));flightReview.archive(data);document.querySelector('#review-log').click();document.querySelector("#sync-video").open=true;}""")
  # Silent 54-second VP8 test clip, 64x64 at 1 fps.
  p.set_input_files("#local-film",{"name":"test.webm","mimeType":"video/webm","buffer":base64.b64decode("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")})
  print("FILM",p.evaluate("document.querySelector('#film').canPlayType('video/webm; codecs=vp8')"),flush=True)
  p.locator("#film").scroll_into_view_if_needed()
  p.evaluate("""()=>{const f=document.querySelector('#film');f.muted=true;f.play().catch(e=>window.playIssue=e.message)}""")
  p.wait_for_timeout(1200)
  print("MEDIA",p.evaluate("""()=>{const f=document.querySelector('#film');return [f.readyState,f.error?.message,window.playIssue,f.duration]}"""),flush=True)
  p.wait_for_function("document.querySelector('#film').readyState>=1",timeout=12000)
  p.evaluate("document.querySelector('#film').pause()")
  p.evaluate("document.querySelector('#film').currentTime=5")
  p.wait_for_function("document.querySelector('#seek').value==='105000'")
  assert "18" in p.inner_text("#plots") and p.input_value("#seek")=="105000"
  p.evaluate("""()=>{const f=document.querySelector('#film');f.currentTime=45}""")
  p.wait_for_function("document.querySelector('#plots').textContent.includes('Sin muestra cercana')")
  assert "Sin muestra cercana" in p.inner_text("#plots")
  assert inbox_ok,"Detalle del aviso ausente"
  assert not errors,errors
  p.close()
 if not webkit:
  p=browser.new_page(viewport={"width":1440,"height":920},service_workers="block")
  def imagery(route):
   if route.request.url.startswith(("https://cdn.jsdelivr.net/npm/cesium@","https://server.arcgisonline.com/ArcGIS/")):return route.continue_()
   respond(route)
  p.route("**/*",imagery)
  p.goto(base+"mission.html",wait_until="domcontentloaded")
  try:
   p.wait_for_selector("#focus-stage",timeout=18000)
   p.select_option("#focus-stage","ship")
   p.select_option("#focus-stage","booster")
   p.wait_for_timeout(2000)
   print("CHECK globe",p.inner_text("#globe-status"),p.evaluate("!!window.StarshipGlobe.viewer()"))
   p.locator(".orbital-map-wrap").screenshot(path="preview/1440-globo.jpg",type="jpeg",quality=89,style=".tracker-header{visibility:hidden!important}")
  except Exception as e:
   print("CHECK globe unavailable",p.inner_text("#globe-status"),str(e)[:110])
  p.close()
 browser.close()
server.shutdown()
