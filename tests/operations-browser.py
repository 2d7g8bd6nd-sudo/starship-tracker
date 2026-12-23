"""Controlled network checks for the preparation branch."""
from pathlib import Path
import json
import shutil
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
errors = []


def router(route):
    url = urlparse(route.request.url)
    if url.hostname == "localhost":
        path = (root / url.path.lstrip("/")).resolve()
        if path.is_file() and root in path.parents:
            return route.fulfill(path=path)
    if url.hostname == "api.weather.gov":
        return route.fulfill(json={"properties": {"forecastHourly": "https://api.weather.gov/hourly",
            "periods": [{"temperature": 68, "temperatureUnit": "F", "startTime": "2099-01-01",
                         "endTime": "2099-01-02", "windSpeed": "5 mph", "windDirection": "E"}]}})
    route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    page = browser.new_page(service_workers="block")
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", router)
    page.set_default_timeout(3500)
    for width in [320, 390, 1440]:
        page.set_viewport_size({"width": width, "height": 850})
        page.goto("http://localhost/operaciones.html")
        expect(page.locator("#totals")).to_contain_text("16")
        page.select_option("#category", label="Pruebas")
        expect(page.locator("#events")).to_contain_text("Booster")
        expect(page.locator("#events")).to_contain_text("seis motores")
        expect(page.locator("#events")).to_contain_text("un motor")
        page.click("#forecast")
        expect(page.locator("#weather")).to_contain_text("20 °C")
        page.select_option("#theme", "light")
        page.check("#favorites")
        page.uncheck("#news")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.goto("http://localhost/index.html")
        expect(page.locator("#starred-home")).to_be_visible()
        expect(page.locator(".news")).to_be_hidden()
        page.goto("http://localhost/mission.html")
        samples = [dict(utc=f"2026-12-23T12:00:0{i}Z", alt_m=i*500, speed_m_s=i*40,
                        flight=17, stage=kind, source="Fixture") for i in range(3) for kind in ("ship","booster")]
        page.set_input_files("#recording", dict(name="test.ndjson", mimeType="text/plain",
                            buffer="\n".join(map(json.dumps, samples)).encode()))
        expect(page.locator("#plots canvas")).to_have_count(6)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        page.select_option("#rate","60")
        expect(page.locator("#playback")).to_contain_text("×60")
        page.click("#playback")
        expect(page.locator("#playback")).to_contain_text("Reproducir")
        page.set_input_files("#recording", dict(name="bad.ndjson", mimeType="text/plain", buffer=b"{}"))
        expect(page.locator("#review-state")).to_contain_text("no válida")
        assert not errors, errors
    browser.close()
    print("Operations and replay OK at 320, 390 and 1440 px")
