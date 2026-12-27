"""Offline regression run. Requires Playwright and Chromium."""
from pathlib import Path
import shutil
import json
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
base = "http://localhost/"
mission = {}
backup = {}
signals = {}
errors = []
version = None


def router(route):
    url = urlparse(route.request.url)
    if url.hostname == "localhost":
        if url.path=="/version.json" and version:
            return route.fulfill(json=version)
        if url.path=="/data/countdown.json" and backup:
            return route.fulfill(json=backup)
        path = (root / url.path.lstrip("/")).resolve()
        if path.is_file() and root in path.parents:
            return route.fulfill(path=path)
    elif "future_missions" in url.path:
        if mission is not None:
            return route.fulfill(json=mission)
    elif url.hostname in signals:
        return route.fulfill(json=signals[url.hostname])
    route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    page = browser.new_page(service_workers="block", viewport={"width":390,"height":844})
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", router)
    page.set_default_timeout(3200)
    page.clock.install()
    def load(name):
        page.goto(base+name+".html")
        page.wait_for_timeout(220)
        assert not errors, errors
    def check(selector, value):
        expect(page.locator(selector)).to_contain_text(value)
    def step(ms=5100):
        page.clock.fast_forward(ms)
        page.wait_for_timeout(240)
        assert not errors, errors
    load("index")
    check("#status","Próxima misión")
    check("#app-version","App al día")
    version={"version":"4.2.1","build":421}
    page.get_by_role("button",name="Comprobar versión").click()
    check("#app-version","Disponible 4.2.1")
    version=None
    for width in [390,1440,320]:
        page.set_viewport_size({"width":width,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('img').length===4 && [...document.images].every(i=>i.naturalWidth>0)")
        page.locator("#menu").click()
        expect(page.locator("dialog")).to_be_visible()
        expect(page.locator("dialog .nav-group")).to_have_count(5)
        page.locator("dialog .nav-group summary").first.click()
        expect(page.locator('dialog a[href="./mission.html#telemetry-panel"]')).to_be_visible()
        page.keyboard.press("Escape")
        page.locator(".card").first.click()
        check("dialog","SpaceX")
        page.locator("#close").click()
    page.set_viewport_size({"width":390,"height":844})
    # A new official entry displaces an archived card, with its own link. Reject future dates, duplicates and unrelated websites.
    official={"title":"Prueba de actualización oficial","url":"https://www.nasa.gov/test/","date":"2026-12-24","source":"NASA","evidence_level":"official"}
    pfeed={"generated_at":page.evaluate("new Date().toISOString()"),"items":[dict(official,url="https://invalid.example",title="Sin verificar"),dict(official,date="2099-01-01",title="Futuro"),official,official],"sources":[]}
    page.route("**/data/updates.json",lambda route:route.fulfill(json=pfeed))
    load("index")
    check(".card:first-child","Prueba de actualización oficial")
    expect(page.locator(".card").filter(has_text="Prueba de actualización oficial")).to_have_count(1)
    page.locator(".card").first.click()
    expect(page.locator("#content a")).to_have_attribute("href",official["url"])
    page.locator("#close").click()
    page.unroute("**/data/updates.json")
    mission={"abc":{"Name":"Starship Flight 17","TZeroLaunchDate":{"Seconds":int(page.evaluate("Date.now()")/1000)+300}}}
    load("index")
    check("#title","Flight 17")
    check("#meta","Madrid")
    check("#summary","T−")
    load("operaciones")
    check("#next","Flight 17")
    check("#next","T−")
    mission["abc"]["TZeroPaused"]=True
    step()
    check("#next","en pausa")
    load("index")
    mission={}
    page.evaluate("sessionStorage.clear()")
    page.locator("#search").click()
    expect(page.locator("#global-search-input")).to_be_focused()
    page.evaluate("sessionStorage.clear()")
    load("explorar")
    check("#vuelos","24 Starlink V3")
    check("#vehiculos","Recuperación")
    load("historial")
    expect(page.locator("#archive-flight option")).to_have_count(16)
    page.locator("#archive-flight").select_option("1")
    page.locator("#archive-play").click()
    step(3200)
    check("#archive-event","sin separación")
    page.locator("#archive-flight").select_option("16")
    check("#archive-event","Despegue")
    check("body","Flight 16")
    load("compare")
    check("body","24 Starlink V3")
    check(".insight-card","Primera recuperación")
    assert "undefined" not in page.locator("body").inner_text()
    events=page.locator(".timeline-pair article").last.locator(".mini-event")
    expect(events).to_have_count(26)
    expect(events.last).to_contain_text("22:32:09")
    load("alertas")
    check("#coverage","FAA")
    check("#feed-count","REGISTROS")
    load("intelligence")
    check("#stat-total",str(len(json.loads((root / "data/updates.json").read_text())["items"])))
    load("mission")
    expect(page.locator("#combined")).to_be_visible()
    expect(page.locator("#booster-marker")).to_be_hidden()
    for width in [320,390,1440,390]:
        page.set_viewport_size({"width":width,"height":844})
        assert page.locator(".orbital-console").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    for i in [1,2,3,4,5,0]:
        page.locator(f'[data-orbital-stage="{i}"]').click()
        check("#orbital-play-status",f"Fase {i+1}")
        if i:
            expect(page.locator("#combined")).to_be_hidden()
            assert page.locator("#ship-marker").get_attribute("transform")!=page.locator("#booster-marker").get_attribute("transform")
    page.locator("#orbital-play").click()
    step(500)
    page.locator("#orbital-play").click()
    stopped=float(page.locator("#orbit-seek").input_value())
    step(300)
    assert stopped>0 and stopped==float(page.locator("#orbit-seek").input_value())
    page.locator("#orbit-seek").fill("3.5")
    check("#orbital-phase-title","Vuelo espacial")
    print("Orbital controls, mobile layouts, fallback, separation and pause OK")
    check("#mission-state","Flight 17")
    check("#ship-telemetry-recovery","Sin confirmar")
    print("Archive, catalogues and documents OK")
    def panel(key):
        if not page.locator("#operations-tools").evaluate("el=>el.open"):
            page.locator("#operations-tools > summary").click()
        page.locator(f'button[data-panel="{key}"]').click()
        expect(page.locator("#"+key)).to_be_visible()
        assert page.locator("#operations-tools").evaluate("e=> e.scrollWidth<=e.clientWidth+1")
    panel("drill")
    page.select_option("#history-flight","4")
    check("#history-note","amerizaje")
    page.click("#history-play")
    step(1000)
    page.click("#history-play")
    assert 0<float(page.locator("#history-time").input_value())<1000
    page.select_option("#history-flight","1")
    expect(page.locator("#recovery")).to_be_hidden()
    page.select_option("#history-flight","16")
    page.select_option("#history-stage","ship")
    check("#history-note","captura")
    expect(page.locator("#recovery")).to_be_visible()
    page.locator("#drill-jump").fill("9")
    check("#drill-link","interrumpido")
    page.click("#reset-drill")
    page.locator("#play-drill").click()
    for _ in range(3):step(2300)
    page.locator("#play-drill").click()
    check("#drill-title","Carga")
    page.locator("#reset-drill").click()
    for i in range(1,16):
        page.locator("#step-drill").click()
        if i==9:check("#drill-link","interrumpido")
    check("#drill-link","ambas etapas recuperadas")
    check("#mission-state","Flight 17")
    panel("archive")
    check("#log-count","Sin muestras")
    panel("health")
    check("#source-list","Starbase · carretera y playa")
    check("#gps-check","canales")
    mission={"unexpected":{"new_format":[]}}
    step()
    check("#source-list","Formato no reconocido")
    signals={"stardash.live":{"unknown_rows":[123]}}
    page.locator("#probe").click()
    expect(page.locator("#probe")).to_be_enabled()
    check("#source-list","StarDash")
    mission={}
    signals={"stardash.live":{"samples":[]}}
    page.locator("#probe").click()
    step()
    check("#incident-list","Respuesta recuperada")
    check("#source-list","Sin muestras")
    signals.clear()
    print("Version detection, isolated rehearsal, diagnostics and schema recovery OK")
    now=int(page.evaluate("Date.now()")/1000)
    backup={"flight":17,"id":"abc","phase":"scheduled","target":(now+300)*1000,
            "checked_at":page.evaluate("new Date().toISOString()")}
    load("mission")
    item={"Name":"Starship Flight 17","TZeroLaunchDate":{"Seconds":now+300}}
    mission={"abc":item}
    step()
    check(".mission-summary h2","17")
    expect(page.locator("#streams")).to_be_visible()
    check("#mission-target-window","Madrid")
    old=page.locator("#mission-target-window").inner_text()
    item["TZeroLaunchDate"]=now+900
    step()
    assert old!=page.locator("#mission-target-window").inner_text()
    delayed=page.locator("#mission-target-window").inner_text()
    mission=None
    step()
    assert page.locator("#mission-target-window").inner_text()==delayed
    mission={"abc":item}
    item.update(TZeroPaused=True,TZeroValue=-64)
    step()
    check("#mission-target-date","00:00:01:04")
    mission=None
    step()
    check("#mission-target-date","00:00:01:04")
    check("#propellant-sequence","pausa")
    mission={"abc":item}
    item.update(TZeroPaused=False,Status="scrubbed")
    step()
    check("#mission-state","cancelado")
    mission=None
    step()
    check("#mission-state","cancelado")
    mission={"abc":item}
    print("Disconnected hold, scrub and delayed T-0 OK")
    item.update(Status="scheduled",TZeroLaunchDate=now+3)
    step()
    check("#mission-state","sin confirmar")
    print("Reschedule, pause, cancellation and T-0 OK")
    timestamp=page.evaluate("Date.now()")/1000
    def sample(veh,flight=17,dt=0):
        return dict(veh=veh,name=f"Starship Flight {flight}",timestamp=timestamp+dt,lat=26,lon=-97,alt=50000,spd=1500)
    old_ship=sample("ship42")
    del old_ship["name"]
    signals={"content.spacex.com":{"data":{"name":"Starship Flight 15","data":{"samples":[old_ship]}}}}
    step(10500)
    check("#ship-altitude","—")
    check("#telemetry-connection","SIN GPS")
    signals={"content.spacex.com":{"flight_number":15,"payload":{"samples":[sample("ship46")]}}}
    step(10500)
    check("#ship-altitude","—")
    print("Nested and conflicting mission IDs rejected OK")
    signals={"content.spacex.com":{"samples":[dict(sample("booster25"),lox_pct=52,ch4_pct=115,engine_states=[True,False]),sample("ship42",15),sample("ship50",17,600)]},
             "stardash.live":{"samples":[sample("ship46",17,-180)]}}
    step(10500)
    check("#telemetry-connection","PARCIAL")
    check("#booster-telemetry-state","BOOSTER 25")
    check("#systems-booster","1/2 activos")
    check("#systems-booster","LOX 52,0 %")
    check("#systems-booster","CH₄ —")
    check("#plots","Oxígeno 52 %")
    check("#signal-booster","UTC")
    check("#signal-ship","Sin señal")
    expect(page.locator("#orbit-seek")).to_be_hidden()
    check("#ship-altitude","—")
    signals["stardash.live"]={"samples":[sample("ship46")]}
    step(10500)
    check("#telemetry-connection","AMBAS")
    check("#signal-ship","UTC")
    check("#review-state","Flight 17")
    check("#signal-booster","UTC")
    check("#ship-telemetry-state","SHIP 46")
    signals.clear()
    mission={}
    step(125000)
    check("#mission-state","PERDIDA")
    check("#signal-booster","Sin señal")
    check("#signal-ship","Sin señal")
    expect(page.locator("#combined")).to_be_visible()
    expect(page.locator("#orbit-seek")).to_have_value("0")
    check("#gps-freshness","última muestra")
    check("#ship-altitude","—")
    check("#booster-telemetry-altitude","—")
    timestamp=page.evaluate("Date.now()")/1000
    signals["stardash.live"]={"samples":[sample("ship46")]}
    step(10500)
    check("#telemetry-connection","PARCIAL")
    check("#ship-telemetry-state","SHIP 46")
    mission={"abc":dict(item,Status="completed")}
    step()
    check("#mission-state","Flight 18")
    assert not page.locator("#streams").is_visible()
    assert page.locator("#systems-view i").count()==39
    assert page.evaluate('JSON.parse(localStorage.getItem("flight-log-17")).at(-1).phase')=="completed"
    check("#ship-altitude","—")
    check("#review-state","Sin muestras")
    expect(page.locator("#plots canvas")).to_have_count(0)
    print("GPS isolation, merging, expiry, loss, return and completion OK")
    signals.clear()
    mission={"abc":item} # Older T-0 must not reopen an archived mission.
    load("index")
    check("#title","Flight 18")
    check("#latest-report","Flight 17")
    page.click("#latest-report")
    check("#flight-info","Final oficial")
    assert page.locator("#flight-picker").input_value()=="17"
    load("mission")
    panel("archive")
    check("#log-count","3 de 3 muestras")
    check("#log-table","Ship 46")
    check("#log-table","Booster 25")
    page.locator("#log-stage").select_option("booster")
    check("#log-count","1 de 1 muestras")
    with page.expect_download() as downloaded:
        page.locator("#export-gps").click()
    csv=Path(downloaded.value.path()).read_text()
    assert "Booster 25" in csv and "Ship 46" not in csv and "Ship 42" not in csv
    assert "Ship 42" not in page.locator("#log-table").inner_text()
    print("Persistent GPS, per-stage filter and CSV verified OK")
    assert not errors,errors
    browser.close()

# Use a real local origin for service-worker installation and offline navigation.
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
            context = browser.new_context(viewport={"width":390,"height":844})
            origin = f"http://127.0.0.1:{server.server_port}/"
            page = context.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin) else route.abort())
            page.goto(origin+"index.html")
            page.wait_for_function("!!navigator.serviceWorker.controller",timeout=18000)
            context.set_offline(True)
            page.goto(origin+"mission.html",wait_until="domcontentloaded")
            check("#app-version","Sin verificar")
            panel("archive")
            check("#log-count","Sin muestras")
            panel("drill")
            for _ in range(3):page.locator("#step-drill").click()
            check("#drill-title","Carga")
            check("#mission-state","Flight 17")
            assert not errors,errors
            page.goto(origin+"raptor.html")
            expect(page.locator("#specs article")).to_have_count(3)
            page.click('[data-view="base"]')
            check("#guide","toberas")
            page.goto(origin+"operaciones.html")
            check("#totals","16")
            assert not errors,errors
            print("Offline Chrome service worker, version state, history and rehearsal OK")
            browser.close()
    finally:
        server.shutdown()
