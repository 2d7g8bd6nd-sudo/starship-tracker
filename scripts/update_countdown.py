"""Resolve anonymous SpaceX countdown IDs only from matching public mission records."""
import json
import re
import subprocess
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data/countdown.json"
T0_URL = "https://content.spacex.com/cms-assets/future_missions.json"


def identify(record, ids, completed):
    if isinstance(record, list):
        for item in record:
            yield from identify(item, ids, completed)
    elif isinstance(record, dict):
        fields = {k.lower(): v for k, v in record.items()}
        label = " ".join(str(fields.get(k, "")) for k in
                         ("name", "title", "slug", "url", "missionname", "path"))
        match = re.search(r"starship[\s_-]+(?:flight|ift)[\s_-]*(\d+)\b", label, re.I)
        if match and int(match[1]) > completed:
            key = str(fields.get("correlationid", "")).upper()
            if key in ids:
                yield int(match[1]), ids[key]
        for item in record.values():
            yield from identify(item, ids, completed)


def discover(data, completed):
    """Use public SpaceX launch listings. Never match by launch time or list order."""
    from playwright.sync_api import sync_playwright
    keys = list(data) if isinstance(data, dict) else [
        x.get("CorrelationId") or x.get("correlationId") for x in data if isinstance(x, dict)]
    ids = {k.upper(): k for k in keys if k}
    found = set()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page()

        def collect(response):
            host = urlparse(response.url).hostname or ""
            if not (host == "spacex.com" or host.endswith(".spacex.com")):
                return
            if "json" in response.headers.get("content-type", "") and response.ok:
                try:
                    found.update(identify(response.json(), ids, completed))
                except (ValueError, RuntimeError):
                    pass

        page.on("response", collect)
        page.goto("https://www.spacex.com/launches/", wait_until="domcontentloaded")
        page.wait_for_timeout(4500)
        links = page.locator("a[href]").evaluate_all("els=>els.map(e=>e.href)")
        candidates = sorted({int(m[1]) for url in links if
                             (m := re.fullmatch(r"https://www\.spacex\.com/launches/starship-flight-(\d+)/?", url))
                             and int(m[1]) > completed})
        if candidates and not found:
            page.goto(f"https://www.spacex.com/launches/starship-flight-{candidates[0]}/",
                      wait_until="domcontentloaded")
            page.wait_for_timeout(4000)
        browser.close()
    if found:
        flight, key = min(found)
        if len([k for n, k in found if n == flight]) == 1:
            return {"flight": flight, "id": key}
    return {"flight": candidates[0], "id": None} if candidates else {}


def resolve(data, hint):
    if not isinstance(data, (dict, list)):
        raise ValueError("Invalid SpaceX response")
    process = subprocess.run(["node", str(ROOT / "scripts" / "clock.cjs")], check=False,
                             input=json.dumps({"data": data, "hint": hint}),
                             text=True, capture_output=True)
    if process.returncode:
        raise RuntimeError("Respuesta de SpaceX incompatible. Se conserva el último registro válido.")
    return json.loads(process.stdout)


def fetch_snapshot():
    checked = datetime.now(timezone.utc)
    req = urllib.request.Request(
        f"{T0_URL}?_={int(checked.timestamp())}",
        headers={"User-Agent": "STARSHIP-TRACKER/2.0 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)",
                 "Accept": "application/json", "Cache-Control": "no-cache"})

    with urllib.request.urlopen(req, timeout=20) as response:
        data = json.load(response)
    previous = json.loads(OUT.read_text()) if OUT.exists() else {}
    result = resolve(data, previous)
    print(f"SpaceX HTTP 200 · {len(data)} registros leídos")
    if result["phase"] == "waiting":
        catalogue = json.loads((ROOT / "data/flights.json").read_text())
        latest = max(f["id"] for f in catalogue["flights"] if f["stages"])
        hint = discover(data, latest)
        if hint.get("id"):
            result = resolve(data, hint)
        elif hint.get("flight"):
            result = {**hint, "phase": "pending"}
        elif previous.get("flight"):
            phase = previous["phase"] if previous["phase"] in ("completed", "cancelled", "launched") else "unverified"
            result = {"flight": previous["flight"], "id": previous.get("id"), "phase": phase}
    return {**result, "source": T0_URL, "checked_at": checked.isoformat()}


if __name__ == "__main__":
    snapshot = fetch_snapshot()
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n")
    temp.replace(OUT)
    print(snapshot["phase"], snapshot.get("flight"))
