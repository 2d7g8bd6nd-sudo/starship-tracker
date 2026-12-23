"""Non-publishing replay on desktop Chromium and mobile WebKit."""
import sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
screens = root / "screens"
screens.mkdir(exist_ok=True)
pages = ["index", "mission", "historial", "compare", "platforms", "intelligence", "alertas",
         "explorar#vehiculos", "explorar#pruebas", "vehiculo?id=Booster%2024"]

def route(request):
    url = urlparse(request.request.url)
    f = (root / url.path.lstrip("/")).resolve()
    if url.hostname == "localhost" and root in f.parents and f.is_file():
        return request.fulfill(path=f)
    if "future_missions" in url.path:
        return request.fulfill(json={})
    request.abort()

engine = sys.argv[1]
failures = []
with sync_playwright() as pw:
    with getattr(pw, engine).launch() as browser:
        for width in ([320, 390] if engine == "webkit" else [390, 1440]):
            page = browser.new_page(viewport={"width":width, "height":844}, is_mobile=width<600,
                                    has_touch=width<600, service_workers="block")
            page.set_default_timeout(5000)
            page.route("**/*",route)
            page.on("pageerror",lambda e: failures.append((width,page.url,str(e))))
            for idx, slug in enumerate(pages):
                path = slug.partition("#")[0].partition("?")[0]
                try:
                    page.goto("http://localhost/"+path+".html"+slug[len(path):])
                    page.wait_for_timeout(350)
                    if path != "index":
                        page.locator(".menu-toggle").click()
                        expect(page.locator("#site-menu")).to_be_visible()
                        page.locator("#site-menu button").click()
                        expect(page.locator("#site-menu")).to_be_hidden()
                    if slug.endswith("#pruebas"):
                        page.locator('button[data-kind=ship]').click()
                        expect(page.locator(".test-event[data-kind=booster]:visible")).to_have_count(0)
                        expect(page.locator(".test-event[data-kind=ship]:visible").first).to_be_visible()
                    if path=="compare":
                        expect(page.locator(".recovery-bars")).to_have_count(2)
                    if path=="mission":
                        expect(page.locator(".orbital-map")).to_be_visible()
                    if path=="alertas":
                        page.locator("#airspace summary").click()
                    if page.evaluate("document.documentElement.scrollWidth > innerWidth+1"):
                        failures.append((width,slug,"horizontal overflow"))
                except Exception as exc:
                    failures.append((width,slug,str(exc)))
                finally:
                    page.screenshot(path=screens/f"{engine}-{width}-{idx}-{path}.png")
            page.close()
assert not failures, failures
