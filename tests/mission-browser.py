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


def router(route):
    url = urlparse(route.request.url)
    if url.hostname == "localhost":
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
    check("#countdown-status-text","Sin próxima")
    check("#vuelos","24 Starlink V3")
    check("#vehiculos","Recuperación")
    load("historial")
    check("body","Flight 16")
    load("compare")
    check("body","24 Starlink V3")
    load("alertas")
    check("#feed-count","REGISTROS")
    load("intelligence")
    check("#stat-total",str(len(json.loads((root / "data/updates.json").read_text())["items"])))
    load("mission")
    check("#mission-state","COMPLETADA")
    check("#ship-telemetry-recovery","Captura")
    print("Archive, catalogues and documents OK")
    now=int(page.evaluate("Date.now()")/1000)
    backup={"flight":17,"id":"abc","phase":"scheduled","target":(now+300)*1000,
            "checked_at":page.evaluate("new Date().toISOString()")}
    load("mission")
    item={"Name":"Starship Flight 17","TZeroLaunchDate":{"Seconds":now+300}}
    mission={"abc":item}
    step()
    check(".mission-summary h2","17")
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
    signals={"content.spacex.com":{"samples":[sample("booster25"),sample("ship42",15),sample("ship50",17,600)]},
             "stardash.live":{"samples":[sample("ship46",17,-180)]}}
    step(10500)
    check("#telemetry-connection","PARCIAL")
    check("#booster-telemetry-state","BOOSTER 25")
    check("#ship-altitude","—")
    signals["stardash.live"]={"samples":[sample("ship46")]}
    step(10500)
    check("#telemetry-connection","AMBAS")
    check("#ship-telemetry-state","SHIP 46")
    signals.clear()
    mission={}
    step(125000)
    check("#mission-state","PERDIDA")
    check("#ship-altitude","—")
    check("#booster-telemetry-altitude","—")
    timestamp=page.evaluate("Date.now()")/1000
    signals["stardash.live"]={"samples":[sample("ship46")]}
    step(10500)
    check("#telemetry-connection","PARCIAL")
    check("#ship-telemetry-state","SHIP 46")
    mission={"abc":dict(item,Status="completed")}
    step()
    check("#mission-state","COMPLETADA")
    check("#ship-altitude","—")
    print("GPS isolation, merging, expiry, loss, return and completion OK")
    assert not errors,errors
    browser.close()
