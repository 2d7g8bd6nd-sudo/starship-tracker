"""Non-publishing replay on desktop Chromium and mobile WebKit."""
import sys, os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
screens = Path(os.environ.get("TRACKER_SCREENS",root / "screens"))
screens.mkdir(exist_ok=True)
pages = ["index", "mission", "historial", "compare", "platforms", "intelligence", "alertas",
         "raptor", "operaciones", "starbase", "explorar#vehiculos", "explorar#pruebas", "vehiculo?id=Booster%2024"]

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
    with getattr(pw, engine).launch(executable_path=os.environ.get("TRACKER_BROWSER")) as browser:
        for width in ([320, 390] if engine == "webkit" else [320, 390, 1440]):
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
                    if slug.endswith("#vehiculos"):
                        cards=page.locator("#fleet-list .fleet-card")
                        expect(cards).to_have_count(14)
                        star=cards.first.locator("[data-favorite]")
                        star.click()
                        expect(star).to_have_attribute("aria-pressed","true")
                        page.reload()
                        expect(star).to_have_attribute("aria-pressed","true")
                        star.click()
                        expect(star).to_have_attribute("aria-pressed","false")
                        page.locator("#global-search-input").fill("Booster 23")
                        expect(page.locator("#global-search-results .search-result").first).to_be_visible()
                    if path=="platforms":
                        expect(page.locator(".platform-card")).to_have_count(5)
                        expect(page.locator("#map-reset")).to_be_hidden()
                        expect(page.locator(".map-layer-switch")).to_be_hidden()
                    if slug.endswith("#pruebas"):
                        page.locator('button[data-kind=ship]').click()
                        expect(page.locator(".test-event[data-kind=booster]:visible")).to_have_count(0)
                        expect(page.locator(".test-event[data-kind=ship]:visible").first).to_be_visible()
                    if path=="compare":
                        expect(page.locator("#flight-a option")).to_have_count(16)
                        page.locator("#flight-a").select_option("1")
                        expect(page.locator("#flight-a")).to_have_value("1")
                        expect(page.locator(".mission-column")).to_have_count(2)
                        expect(page.locator(".recovery-bars")).to_have_count(2)
                    if path=="mission":
                        expect(page.locator(".orbital-map")).to_be_visible()
                        if width < 760:
                            expect(page.locator(".mobile-flight a:visible")).to_have_count(4)
                    if path=="starbase":
                        assert page.locator("#cameras").bounding_box()["y"] < 600
                    if path=="alertas":
                        page.locator("#airspace summary").click()
                        pref=page.locator('[data-alert-pref="launches"]')
                        page.locator('label:has([data-alert-pref="launches"]) b').click()
                        expect(page.locator("#alerts-selection-summary")).to_contain_text("4 de 5")
                        page.reload()
                        expect(pref).not_to_be_checked()
                        page.locator("#reset-alert-prefs").click()
                        expect(pref).to_be_checked()
                    if page.evaluate("document.documentElement.scrollWidth > innerWidth+1"):
                        offenders=page.evaluate("""[...document.body.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.className.toString(),e.getBoundingClientRect().right])""")
                        failures.append((width,slug,"horizontal overflow",offenders))
                except Exception as exc:
                    failures.append((width,slug,str(exc)))
                finally:
                    page.screenshot(path=screens/f"{engine}-{width}-{idx}-{path}.png")
            page.close()
assert not failures, failures
