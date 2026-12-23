"""Render three generations with no third-party connections."""
from pathlib import Path
import os
import shutil
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
errors = []
with sync_playwright() as pw:
    browser = pw.webkit.launch() if os.environ.get("TRACKER_WEBKIT") else pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    page = browser.new_page()
    page.set_default_timeout(4500)
    page.on("pageerror", lambda e: errors.append(str(e)))
    def local(route):
        from urllib.parse import urlparse
        url=urlparse(route.request.url)
        path=(root/url.path.lstrip("/")).resolve()
        if url.hostname=="localhost" and root in path.parents and path.is_file():
            return route.fulfill(path=path)
        route.abort()
    page.route("**/*",local)
    page.goto("http://localhost/raptor.html")
    canvas = page.locator("#ships")
    def sample():
        page.wait_for_timeout(140)
        return canvas.evaluate("""c=>{
          const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const n=[0,0,0];
          for(let i=3;i<p.length;i+=4) if(p[i])n[Math.floor(((i-3)/4%c.width)*3/c.width)]++;
          return n;
        }""")
    for width in [1200, 390, 320]:
        page.set_viewport_size({"width":width,"height":850})
        page.click('[data-v="0"]')
        page.click('[data-view="ship"]')
        initial = sample()
        assert min(initial)>1500, initial
        if os.getenv("CAPTURE"):
            canvas.screenshot(path=f"/tmp/ship{width}.png")
        canvas.press("ArrowRight")
        assert sample() != initial
        page.click("#plus")
        page.click("#plus")
        expect(page.locator("#framing")).to_be_visible()
        before=sample()
        page.locator("#framing").press("End")
        assert sample()!=before
        page.click("#reset")
        expect(page.locator("#framing")).to_be_hidden()
        for view in ["shield","stack","base"]:
            page.click(f'[data-view="{view}"]')
            assert min(sample())>750
            if os.getenv("CAPTURE") and width==1200:
                canvas.screenshot(path=f"/tmp/{view}.png")
        for v in [1,2,3]:
            page.click(f'[data-v="{v}"]')
            expect(page.locator("#specs article")).to_have_count(1)
            assert sample()[1]>1000
        page.click("#spin")
        expect(page.locator("#spin")).to_have_attribute("aria-pressed","true")
        page.click("#reset")
        page.click('[data-type="sl"]')
        page.select_option("#units","tf")
        expect(page.locator("#bars")).to_contain_text("280 tf")
        page.select_option("#measure","2")
        expect(page.locator("#result")).to_contain_text("-52,6")
        page.click('[data-type="vac"]')
        expect(page.locator("#bars")).to_contain_text("Meta 275 tf")
        page.select_option("#units","kN")
        expect(page.locator("#bars")).to_contain_text("kN")
        page.click('[data-type="layout"]')
        expect(page.locator("#cards article")).to_have_count(4)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        assert not errors,errors
    browser.close()
    print("Raptor data, rotation, stack, underside and mobile layout OK")
