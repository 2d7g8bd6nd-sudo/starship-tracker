#!/usr/bin/env python3
"""Build the public STARSHIP TRACKER feed from official public sources.

Only official primary sources are ingested here. A failed source is recorded as
a warning; previously collected items are retained to avoid deleting history.
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "updates.json"
USER_AGENT = "STARSHIP-TRACKER/1.0 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)"
TIMEOUT = 25
MAX_ITEMS = 100
STARSHIP_RE = re.compile(r"\bstarship\b", re.I)
SPACEX_RE = re.compile(r"space\s*x|spacex", re.I)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def fetch(url: str, accept: str = "*/*") -> bytes:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": accept},
    )
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"HTTP {response.status}")
        return response.read()


def clean_html(value: str, limit: int = 900) -> str:
    value = re.sub(r"<[^>]+>", " ", value or "")
    value = re.sub(r"&(?:nbsp|#160);", " ", value, flags=re.I)
    value = re.sub(r"&amp;", "&", value, flags=re.I)
    value = re.sub(r"&#8217;|&rsquo;", "’", value, flags=re.I)
    value = re.sub(r"\s+", " ", value).strip()
    return value[:limit]


def load_previous() -> dict:
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        if isinstance(data, dict) and isinstance(data.get("items"), list):
            return data
    except (OSError, json.JSONDecodeError):
        pass
    return {"items": []}


def make_item(item_id, title, summary, url, published, source, category):
    if not url or not str(url).startswith("https://"):
        return None
    title = clean_html(str(title), 300)
    summary = clean_html(str(summary), 900)
    if not title:
        return None
    published = str(published or "").strip() or None
    return {
        "id": str(item_id or url),
        "title": title,
        "summary": summary,
        "url": str(url),
        "date": published,
        "source": source,
        "source_type": "official_primary",
        "level": "OFICIAL",
        "evidence_level": "official",
        "category": category,
        "retrieved_at": now_iso(),
    }


def collect_nasa():
    url = "https://www.nasa.gov/news-release/feed/"
    root = ET.fromstring(fetch(url, "application/rss+xml, application/xml, text/xml"))
    channel = root.find("channel")
    if channel is None:
        raise RuntimeError("RSS sin canal")
    items = []
    for entry in channel.findall("item"):
        title = entry.findtext("title", default="")
        description = entry.findtext("description", default="")
        link = entry.findtext("link", default="")
        guid = entry.findtext("guid", default=link)
        if not (STARSHIP_RE.search(title) or STARSHIP_RE.search(description)
                or SPACEX_RE.search(title) or SPACEX_RE.search(description)):
            continue
        items.append(make_item(
            guid, title, description, link,
            entry.findtext("pubDate"), "NASA", "launches"
        ))
    return [item for item in items if item]


def collect_federal_register():
    params = {
        "conditions[term]": '"SpaceX Starship"',
        "per_page": "50",
        "order": "newest",
    }
    url = "https://www.federalregister.gov/api/v1/documents.json?" + urllib.parse.urlencode(params)
    payload = json.loads(fetch(url, "application/json"))
    items = []
    for doc in payload.get("results", []):
        title = doc.get("title", "")
        abstract = doc.get("abstract") or ""
        combined = title + " " + abstract
        if not STARSHIP_RE.search(combined) or not SPACEX_RE.search(combined):
            continue
        html_url = doc.get("html_url")
        if not html_url:
            continue
        items.append(make_item(
            doc.get("document_number") or html_url,
            title,
            abstract,
            html_url,
            doc.get("publication_date"),
            "Federal Register / FAA",
            "documents",
        ))
    return [item for item in items if item]


class JsonLdParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_jsonld = False
        self.parts = []
        self.documents = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script" and dict(attrs).get("type", "").lower() == "application/ld+json":
            self.in_jsonld = True
            self.parts = []

    def handle_data(self, data):
        if self.in_jsonld:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.in_jsonld:
            raw = "".join(self.parts).strip()
            if raw:
                try:
                    self.documents.append(json.loads(raw))
                except json.JSONDecodeError:
                    pass
            self.in_jsonld = False
            self.parts = []


def walk_json(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk_json(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk_json(child)


def collect_spacex():
    url = "https://www.spacex.com/launches/"
    parser = JsonLdParser()
    parser.feed(fetch(url, "text/html").decode("utf-8", errors="replace"))
    items = []
    for document in parser.documents:
        for obj in walk_json(document):
            title = obj.get("name") or obj.get("headline")
            description = obj.get("description") or ""
            if not title or not (STARSHIP_RE.search(str(title) + " " + str(description))):
                continue
            link = obj.get("url") or obj.get("@id") or url
            if isinstance(link, dict):
                link = link.get("@id") or link.get("url") or url
            if str(link).startswith("/"):
                link = "https://www.spacex.com" + str(link)
            date = obj.get("startDate") or obj.get("datePublished")
            items.append(make_item(
                obj.get("@id") or link, title, description, link, date,
                "SpaceX", "launches"
            ))
    # A dynamic page without usable structured mission data is not treated as an empty official update.
    return [item for item in items if item]


def validate_item(item):
    required = ("id", "category", "title", "summary", "source", "source_type",
                "level", "evidence_level", "url", "date", "retrieved_at")
    missing = [field for field in required if field not in item]
    if missing:
        raise ValueError("Missing required fields: " + ", ".join(missing))
    if not str(item["url"]).startswith("https://"):
        raise ValueError("Source URL must use HTTPS")
    if item["source_type"] != "official_primary" or item["evidence_level"] != "official":
        raise ValueError("This collector accepts official primary-source records only")
    return item


def main():
    previous = load_previous()
    previous_items = previous.get("items", [])
    by_id = {}
    for item in previous_items:
        if isinstance(item, dict) and item.get("id"):
            by_id[str(item["id"])] = item

    source_results = []
    errors = []
    collectors = [
        ("SpaceX", "https://www.spacex.com/launches/", collect_spacex),
        ("NASA", "https://www.nasa.gov/news-release/feed/", collect_nasa),
        ("Federal Register", "https://www.federalregister.gov/", collect_federal_register),
    ]

    for name, source_url, collector in collectors:
        try:
            found = collector()
            for item in found:
                validate_item(item)
                by_id[item["id"]] = item
            source_results.append({
                "name": name, "url": source_url,
                "status": "ok", "items_found": len(found),
            })
            print(f"{name}: {len(found)} Starship records")
        except Exception as exc:
            message = f"{name}: {type(exc).__name__}: {exc}"
            errors.append(message)
            source_results.append({
                "name": name, "url": source_url,
                "status": "error", "error": str(exc)[:300],
            })
            print(message, file=sys.stderr)

    items = sorted(
        by_id.values(),
        key=lambda item: str(item.get("date") or item.get("retrieved_at") or ""),
        reverse=True,
    )[:MAX_ITEMS]

    # Keep the existing UI contract while exposing explicit source/evidence metadata.
    output = {
        "generated_at": now_iso(),
        "interval_hours": 3,
        "status": ("ok" if not errors else
                   "partial" if any(source.get("status") == "ok" for source in source_results)
                   else "error"),
        "sources": source_results,
        "limitations": (
            "Cobertura inicial: publicaciones estructuradas de SpaceX, RSS de NASA "
            "y documentos del Federal Register. No monitoriza todavía en directo "
            "FCC ECFS, NOTAM, cierres marítimos, telemetría ni el estado físico "
            "individual de cada vehículo. La ausencia de resultados no demuestra "
            "que no haya novedades."
        ),
        "warnings": errors,
        "items": items,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix(".json.tmp")
    temp.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(OUT)
    print(f"Published {len(items)} total records; status={output['status']}")


if __name__ == "__main__":
    main()
