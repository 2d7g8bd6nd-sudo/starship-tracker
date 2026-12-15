#!/usr/bin/env python3
"""Genera un feed público de novedades desde fuentes primarias accesibles."""
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "updates.json"
HEADERS = {"User-Agent": "StarshipTracker/1.0 (+https://2d7g8bd6nd-sudo.github.io/starship-tracker/)"}
KEYWORDS = ("starship", "spacex", "super heavy", "launch", "orbital", "mechazilla")

def get(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as response:
        return response.read()

def clean(value):
    return re.sub(r"\\s+", " ", re.sub(r"<[^>]+>", " ", value or "")).strip()

def category(text):
    t = text.lower()
    if any(x in t for x in ("faa", "fcc", "license", "licence", "environmental", "notice", "federal register")):
        return "documents"
    if any(x in t for x in ("launch", "flight", "mission", "starship")):
        return "launches"
    if any(x in t for x in ("test", "static fire", "cryogenic", "engine")):
        return "tests"
    if any(x in t for x in ("booster", "ship", "vehicle")):
        return "vehicles"
    return "sites"

def event(title, summary, url, date, source, level="OFICIAL"):
    title = clean(title)
    summary = clean(summary)
    return {
        "id": url or (source + ":" + title),
        "title": title[:240],
        "summary": summary[:700],
        "url": url,
        "date": date,
        "source": source,
        "level": level,
        "category": category(title + " " + summary),
    }

def nasa_events():
    items = []
    try:
        root = ET.fromstring(get("https://www.nasa.gov/news-release/feed/"))
        for item in root.findall(".//item"):
            title = item.findtext("title", "")
            desc = item.findtext("description", "")
            blob = (title + " " + desc).lower()
            if any(k in blob for k in KEYWORDS):
                items.append(event(title, desc, item.findtext("link", ""), item.findtext("pubDate", ""), "NASA"))
    except Exception as exc:
        print("NASA feed:", exc)
    return items

def federal_register_events():
    items = []
    query = urllib.parse.urlencode({
        "conditions[term]": "SpaceX Starship",
        "per_page": "30",
        "order": "newest",
        "fields[]": ["title", "abstract", "publication_date", "html_url", "document_number"]
    }, doseq=True)
    try:
        data = json.loads(get("https://www.federalregister.gov/api/v1/documents.json?" + query))
        for doc in data.get("results", []):
            items.append(event(doc.get("title", ""), doc.get("abstract", ""), doc.get("html_url", ""),
                               doc.get("publication_date", ""), "Federal Register"))
    except Exception as exc:
        print("Federal Register API:", exc)
    return items

class SpaceXLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href", "")
            if "/launches/" in href and "starship" in href.lower():
                self.current = [href, ""]
    def handle_data(self, data):
        if self.current is not None:
            self.current[1] += data
    def handle_endtag(self, tag):
        if tag == "a" and self.current is not None:
            href, title = self.current
            if href.startswith("/"):
                href = "https://www.spacex.com" + href
            if title.strip():
                self.links.append((href, title.strip()))
            self.current = None

def spacex_events():
    items = []
    try:
        parser = SpaceXLinks()
        parser.feed(get("https://www.spacex.com/launches/").decode("utf-8", "ignore"))
        seen = set()
        for url, title in parser.links:
            if url not in seen:
                seen.add(url)
                items.append(event(title, "Página de misión localizada en el listado oficial de lanzamientos de SpaceX. Consulta la página original para confirmar los detalles.", url, "", "SpaceX"))
    except Exception as exc:
        print("SpaceX launches:", exc)
    return items[:25]

def main():
    all_items = nasa_events() + federal_register_events() + spacex_events()
    unique = {}
    for item in all_items:
        unique[item["id"]] = item
    items = sorted(unique.values(), key=lambda x: x.get("date", ""), reverse=True)[:60]
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "interval_hours": 3,
        "status": "ok",
        "sources": [
            {"name": "SpaceX", "url": "https://www.spacex.com/launches/", "method": "Listado oficial de misiones"},
            {"name": "NASA", "url": "https://www.nasa.gov/news-release/feed/", "method": "RSS oficial filtrado por términos Starship/SpaceX"},
            {"name": "Federal Register", "url": "https://www.federalregister.gov/", "method": "API pública de documentos oficiales"}
        ],
        "limitations": "Solo aparecen entradas que las fuentes públicas exponen en estos formatos. No es un monitor exhaustivo de NOTAM, FCC ECFS, cierres marítimos, telemetría ni estado físico de cada vehículo.",
        "items": items
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
    print(f"Feed generado: {len(items)} entradas")

if __name__ == "__main__":
    main()
