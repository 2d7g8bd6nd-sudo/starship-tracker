"""Opt-in Chromium integration test with real Cesium and WebGL."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import shutil
from threading import Thread
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=shutil.which("google-chrome"),args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844},service_workers="block")
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("console",lambda msg: print(msg.text[:240]) if "Starship Globe" in msg.text else None)
    page.route("**/future_missions.json*",lambda route:route.fulfill(json={}))
    page.goto(f"http://127.0.0.1:{server.server_port}/mission.html",wait_until="domcontentloaded")
    page.locator("#orbital-title").scroll_into_view_if_needed()
    page.wait_for_function("!!window.StarshipGlobe?.viewer()",timeout=45000)
    def markers():
        return page.evaluate("StarshipGlobe.viewer().entities.values.filter(e=>e.show && e.point).map(e=>e.name)")
    assert len(markers())==1,markers()
    for i in [1,2,3,4,5,0]:
        page.locator(f'[data-orbital-stage="{i}"]').click()
        assert len(markers())==(2 if i else 1),markers()
    page.locator("#recenter").click()
    page.locator("#orbital-play").click()
    page.wait_for_function("Number(document.querySelector('#orbit-seek').value)>0.05")
    page.locator("#orbital-play").click()
    assert not errors,errors
    print("WebGL Cesium, single stack, separate vehicles, recenter and motion OK")
    browser.close()
    server.shutdown()
