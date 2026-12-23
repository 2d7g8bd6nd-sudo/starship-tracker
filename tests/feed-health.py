"""One read per configured public feed. Never saves or publishes a sample."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
# Use the app's parser and timeouts with an empty document, without starting polling.
source = (root / "telemetry.js").read_text()
probe = source[:source.index("  function project(")] + """
  window.checkFeeds=async()=> (await readFeed(null)).diagnostics;
})();"""
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=shutil.which("google-chrome")) as browser:
        page=browser.new_page(service_workers="block")
        origin="https://2d7g8bd6nd-sudo.github.io/starship-tracker/"
        page.route(origin,lambda route:route.fulfill(content_type="text/html",body="<title>QA</title>"))
        page.goto(origin)
        page.add_script_tag(content=(root/"telemetry-config.js").read_text())
        page.add_script_tag(content=probe)
        diagnostics=page.evaluate("window.checkFeeds()")
        assert len(diagnostics)==5
        for line in diagnostics:
            print("Feed QA",line)
