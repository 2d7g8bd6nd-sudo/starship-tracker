"""Integration with isolated municipal, vehicle, weather and private profile fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from datetime import datetime,timezone,timedelta
from urllib.parse import urlparse
import json,shutil,os

root=Path(__file__).resolve().parents[1]
now=datetime.now(timezone.utc)
stamp=now.isoformat()
mission={"id":{"Name":"Starship Flight 17","TZeroLaunchDate":{"Seconds":int(now.timestamp())+3600}}}
profile={"revision":0,"profile":None}
errors=[]
subscriptions=[]
def router(route):
    u=urlparse(route.request.url)
    if u.hostname=="localhost":
        p=(root/u.path.lstrip("/")).resolve()
        if u.path=="/data/airspace.json":
            return route.fulfill(json={"checked_at":stamp,"restrictions":[],"access":{"checked_at":stamp,"road":"No road delays.","beach":"Boca Chica Beach is open.","orders":["Revocation"]}})
        if root in p.parents and p.is_file():return route.fulfill(path=p)
    if "future_missions" in u.path:return route.fulfill(json=mission)
    if u.path=="/iframe_api":
        return route.fulfill(content_type="application/javascript",body="""window.YT={Player:class {
          constructor(f,o){window.events=o.events;o.events.onReady?.();}destroy(){}
        }};window.onYouTubeIframeAPIReady()""")
    if u.hostname=="starship-tracker-telemetry.2d7g8bd6nd.workers.dev":
        if u.path.startswith("/push"):
            method=route.request.method
            if u.path=="/push/check":
                assert "authorization" not in route.request.headers
                return route.fulfill(json={"active":True},headers={"access-control-allow-origin":"*"})
            if method=="PUT":
                subscriptions.append(route.request.post_data_json)
            return route.fulfill(json={"active":method=="PUT","applicationServerKey":"B"+"A"*86,"accepted":True},
                headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"GET,PUT,POST,DELETE"})
        if u.path=="/cameras":return route.fulfill(json={"cameras":{"lab":"lab12345678","rover":"invalid"}},headers={"access-control-allow-origin":"*"})
        if u.path=="/status":return route.fulfill(json={"profile":True,"recorder":{"state":"waiting","checked_at":stamp}},headers={"access-control-allow-origin":"*"})
        if u.path=="/archive":return route.fulfill(json={"rows":[{"flight":17}],"next":None},headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization"})
        if route.request.method=="PUT":
            profile.update(route.request.post_data_json)
            profile["revision"]+=1
        return route.fulfill(json=profile,headers={"access-control-allow-origin":"*","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"GET,PUT"})
    if u.hostname=="api.weather.gov":
        return route.fulfill(json={"properties":{"forecastHourly":"https://api.weather.gov/hourly","updateTime":stamp,
            "periods":[{"startTime":stamp,"endTime":(now+timedelta(hours=2)).isoformat(),"temperature":68,"temperatureUnit":"F","windSpeed":"6 mph","windDirection":"N"}]}})
    return route.abort()

with sync_playwright() as pw:
    browser=pw.webkit.launch() if os.environ.get("TRACKER_WEBKIT") else pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=browser.new_page(viewport={"width":390,"height":844},service_workers="block")
    p.set_default_timeout(6500)
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.route("**/*",router)
    p.goto("http://localhost/starbase.html")
    expect(p.locator("#time")).to_contain_text("T−")
    expect(p.locator("#municipal")).to_contain_text("Playa abierta")
    expect(p.locator("#weather")).to_contain_text("20 °C")
    expect(p.locator("#weather")).to_contain_text("T−0")
    p.select_option("#unit","Ship 43")
    expect(p.locator("#movement")).to_contain_text("Starbase")
    p.click("[data-cam]:first-of-type")
    expect(p.locator("#video iframe")).to_have_count(1)
    expect(p.locator("#video a")).to_have_attribute("href","https://www.youtube.com/watch?v=lab12345678")
    p.wait_for_function("!!window.events")
    p.evaluate("window.oldEvents=window.events")
    p.click("[data-cam=rover]")
    p.wait_for_function("window.events!==window.oldEvents")
    p.evaluate("window.oldEvents.onError()")
    expect(p.locator("#video iframe")).to_have_count(1)
    expect(p.locator("#video")).to_contain_text("último enlace")
    p.evaluate("window.events.onError()")
    expect(p.locator("#video iframe")).to_have_count(0)
    expect(p.locator("#video a")).to_be_visible()
    p.click("#video button")
    expect(p.locator("#video iframe")).to_have_count(1)
    p.evaluate("window.events.onStateChange({data:0})")
    expect(p.locator("#video")).to_contain_text("terminado")
    p.evaluate("""() => {
      document.querySelector('[data-cam=lab]').click();
      document.querySelector('#stop-cam').click();
    }""")
    p.wait_for_load_state("networkidle")
    expect(p.locator("#video iframe")).to_have_count(0)
    expect(p.locator("#readiness")).to_contain_text("Sin confirmación de SpaceX")
    expect(p.locator("#zones-list")).to_contain_text("USCG")
    p.click("#dual")
    expect(p.locator("#video iframe")).to_have_count(2)
    p.evaluate("window.events.onStateChange({data:3})")
    expect(p.locator("#video")).to_contain_text("Cargando vídeo")
    p.evaluate("window.events.onStateChange({data:1})")
    expect(p.locator("#video")).to_contain_text("Reproduciendo")
    p.click("#expand")
    expect(p.locator("#expand")).to_have_text("Reducir")
    p.keyboard.press("Escape")
    expect(p.locator("#expand")).to_have_text("Ampliar")
    p.evaluate("window.events.onStateChange({data:3})")
    expect(p.locator("#video")).to_contain_text("no avanza",timeout=17000)
    expect(p.locator("#video iframe")).to_have_count(1)
    p.click("#video>div:last-child button")
    expect(p.locator("#video iframe")).to_have_count(2)
    p.click("#stop-cam")
    expect(p.locator("#video iframe")).to_have_count(0)
    p.click("#places button:nth-child(3)")
    p.locator("#local-units button").first.click()
    expect(p.locator("#movement")).to_contain_text("Starbase")
    p.click("#places button:nth-child(2)")
    expect(p.locator("#sat iframe")).to_have_attribute("title","Pad 2")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    p.goto("http://localhost/operaciones.html")
    p.select_option("#generation","V3")
    p.select_option("#burn","Retorno")
    expect(p.locator("#ratio")).to_contain_text("63 de 66")
    p.select_option("#generation","V1")
    expect(p.locator("#ratio")).to_contain_text("Sin recuentos")
    expect(p.locator("#evolution article")).to_have_count(6)
    p.select_option("#home-action","starbase")
    p.uncheck("#facts")
    p.fill("#private-key","test-only")
    p.click("#connect button")
    expect(p.locator("#sync-info")).to_contain_text("sincronizado")
    expect(p.locator("#recorder-status")).to_contain_text("En espera")
    p.fill("#gps-flight","17")
    with p.expect_download() as save:p.click("#gps-save")
    assert save.value.suggested_filename=="flight-17.ndjson"
    p.click("#logout")
    expect(p.locator("#gps-export")).to_be_hidden()
    assert profile["profile"]["settings"]["action"]=="starbase"
    p.goto("http://localhost/index.html")
    expect(p.locator(".facts")).to_be_hidden()
    expect(p.locator(".cta")).to_have_attribute("href","./starbase.html")
    p.goto("http://localhost/raptor.html")
    p.locator("#lab-view").scroll_into_view_if_needed()
    for mode in ["engine","tanks","separate","catch"]:
        p.click('[data-mode="'+mode+'"]')
        if mode in ["separate","catch"]:
            p.locator("#phase").press("End")
            p.click("#run")
            p.wait_for_function('document.getElementById("phase").value>0 && document.getElementById("phase").value<1000')
            p.click("#run")
        p.wait_for_timeout(350)
        assert p.locator("#lab-view").evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x>100)")
        if os.environ.get("LAB_CAPTURE"):p.locator("#lab-view").screenshot(path="/tmp/"+mode+".png")
    p.add_init_script("""(()=>{
        const sub={endpoint:"https://web.push.apple.com/qa",toJSON:()=>({endpoint:"https://web.push.apple.com/qa",keys:{auth:"fake"}}),unsubscribe:async()=>true};
        const manager={getSubscription:async()=>sub,subscribe:async()=>sub};
        const service={getRegistration:async()=>({pushManager:manager}),ready:Promise.resolve({pushManager:manager}),register:async()=>{}};
        Object.defineProperty(navigator,"serviceWorker",{value:service});
        Object.defineProperty(window,"Notification",{value:{permission:"granted",requestPermission:async()=>"granted"}});
        Object.defineProperty(window,"PushManager",{value:manager});
    })()""")
    p.goto("http://localhost/alertas.html#push-panel")
    expect(p.locator("#enrolled")).to_contain_text("Avisos activos")
    expect(p.locator("#device-time")).to_contain_text("Última comprobación")
    p.fill("#push-key","test-only")
    p.click("#push-login button")
    expect(p.locator("#push-toggle")).to_be_visible()
    p.uncheck('#push-choices input[value="news"]')
    p.click("#push-toggle")
    expect(p.locator("#push-status")).to_contain_text("Dispositivo registrado")
    assert subscriptions[0]["categories"]==["launch","air","access"]
    p.click("#push-send")
    expect(p.locator("#push-status")).to_contain_text("aceptado")
    p.once("dialog",lambda dialog:dialog.accept())
    p.click("#push-remove")
    expect(p.locator("#push-status")).to_contain_text("desactivados")
    p.click("#push-close")
    expect(p.locator("#push-key")).to_have_value("")
    assert not p.evaluate('JSON.stringify(localStorage).includes("test-only")')
    assert not errors,errors
    browser.close()
    print("Starbase, weather, camera controls, stats, profile, home and 3D scenes OK")
