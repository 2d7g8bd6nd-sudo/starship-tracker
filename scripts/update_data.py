#!/usr/bin/env python3
"""Official-source Starship feed builder. Missing credentials never imply coverage."""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "updates.json"
USER_AGENT = "STARSHIP-TRACKER/1.1 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)"
TIMEOUT = 25
MAX_ITEMS = 150
STARSHIP_RE = re.compile(r"\bstarship\b", re.I)
RELEVANCE_RE = re.compile(r"\bstarship\b|space\s*x|spacex|boca chica|starbase", re.I)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def fetch(url, accept="*/*", headers=None):
    request_headers = {"User-Agent": USER_AGENT, "Accept": accept}
    request_headers.update(headers or {})
    request = urllib.request.Request(url, headers=request_headers)
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"HTTP {response.status}")
        return response.read()


def clean_html(value, limit=900):
    value = re.sub(r"<[^>]+>", " ", value or "")
    value = (value.replace("&nbsp;", " ").replace("&#160;", " ")
                  .replace("&amp;", "&").replace("&#8217;", "’")
                  .replace("&rsquo;", "’").replace("&quot;", '"'))
    value = re.sub(r"\s+", " ", value).strip()
    return value[:limit]


def load_previous():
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
    return {
        "id": str(item_id or url),
        "title": title,
        "summary": summary,
        "url": str(url),
        "date": str(published or "").strip() or None,
        "source": source,
        "source_type": "official_primary",
        "level": "OFICIAL",
        "evidence_level": "official",
        "category": category,
        "retrieved_at": now_iso(),
    }


def is_starship_relevant(item):
    # Keep explicit Starship references, or SpaceX mentions tied to Starbase/Boca Chica.
    text = str(item.get("title", "")) + " " + str(item.get("summary", ""))
    return bool(STARSHIP_RE.search(text) or (
        re.search(r"\bspacex\b", text, re.I) and
        re.search(r"\bstarbase\b|boca chica", text, re.I)
    ))


def validate_item(item):
    required = ("id", "category", "title", "summary", "source", "source_type",
                "level", "evidence_level", "url", "date", "retrieved_at")
    missing = [field for field in required if field not in item]
    if missing:
        raise ValueError("Missing required fields: " + ", ".join(missing))
    if not str(item["url"]).startswith("https://"):
        raise ValueError("Source URL must use HTTPS")
    if item["source_type"] != "official_primary" or item["evidence_level"] != "official":
        raise ValueError("Official collector only accepts official primary-source records")
    if not is_starship_relevant(item):
        raise ValueError("Record is not demonstrably relevant to Starship")
    return item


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
        # NASA stories must explicitly mention Starship; generic SpaceX mentions are too broad.
        if not (STARSHIP_RE.search(title) or STARSHIP_RE.search(description)):
            continue
        link = entry.findtext("link", default="")
        guid = entry.findtext("guid", default=link)
        item = make_item(guid, title, description, link, entry.findtext("pubDate"),
                         "NASA", "launches")
        if item:
            items.append(item)
    return items


def collect_federal_register():
    params = {"conditions[term]": '"SpaceX Starship"', "per_page": "50", "order": "newest"}
    url = "https://www.federalregister.gov/api/v1/documents.json?" + urllib.parse.urlencode(params)
    payload = json.loads(fetch(url, "application/json"))
    items = []
    for doc in payload.get("results", []):
        title, abstract = doc.get("title", ""), doc.get("abstract") or ""
        if not STARSHIP_RE.search(title + " " + abstract):
            continue
        html_url = doc.get("html_url")
        item = make_item(doc.get("document_number") or html_url, title, abstract, html_url,
                         doc.get("publication_date"), "Federal Register", "documents")
        if item:
            items.append(item)
    return items


class JsonLdParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_jsonld = False
        self.parts = []
        self.documents = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script" and dict(attrs).get("type", "").lower() == "application/ld+json":
            self.in_jsonld, self.parts = True, []

    def handle_data(self, data):
        if self.in_jsonld:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self.in_jsonld:
            try:
                self.documents.append(json.loads("".join(self.parts).strip()))
            except json.JSONDecodeError:
                pass
            self.in_jsonld, self.parts = False, []


def walk_json(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from walk_json(child)
    elif isinstance(value, list):
        for child in value:
            yield from walk_json(child)


def collect_spacex():
    items = []
    for page_url in ("https://www.spacex.com/launches/", "https://www.spacex.com/updates/"):
        parser = JsonLdParser()
        parser.feed(fetch(page_url, "text/html").decode("utf-8", errors="replace"))
        for document in parser.documents:
            for obj in walk_json(document):
                title = obj.get("name") or obj.get("headline")
                description = obj.get("description") or ""
                if not title or not STARSHIP_RE.search(str(title) + " " + str(description)):
                    continue
                link = obj.get("url") or obj.get("@id") or page_url
                if isinstance(link, dict):
                    link = link.get("@id") or link.get("url") or page_url
                if str(link).startswith("/"):
                    link = "https://www.spacex.com" + str(link)
                item = make_item(obj.get("@id") or link, title, description, link,
                                 obj.get("startDate") or obj.get("datePublished"),
                                 "SpaceX", "launches")
                if item:
                    items.append(item)
    return items



def collect_fcc_edocs():
    """Read FCC's public EDOCS RSS feed; no API key is required."""
    feed_url = "https://api2.fcc.gov/api/exp/v1.0.0/edocspublic/rss"
    raw_feed = fetch(feed_url, "application/rss+xml, application/xml, text/xml")
    feed_text = raw_feed.decode("utf-8", errors="replace")
    # FCC EDOCS sometimes emits unescaped ampersands in summaries; normalize them before XML parsing.
    feed_text = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)", "&amp;", feed_text)
    feed_text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", feed_text)
    root = ET.fromstring(feed_text)
    entries = root.findall(".//item")
    if not entries:
        entries = [node for node in root.iter() if node.tag.rsplit("}", 1)[-1] == "entry"]
    items = []
    for entry in entries:
        fields = {}
        for child in list(entry):
            name = child.tag.rsplit("}", 1)[-1]
            fields[name] = child.text or child.attrib.get("href", "")
        title = fields.get("title", "")
        summary = fields.get("description") or fields.get("summary") or fields.get("content") or ""
        if not is_starship_relevant({"title": title, "summary": summary}):
            continue
        link = fields.get("link", "")
        if not link:
            for child in list(entry):
                if child.tag.rsplit("}", 1)[-1] == "link" and child.attrib.get("href"):
                    link = child.attrib["href"]
                    break
        if link.startswith("/"):
            link = "https://www.fcc.gov" + link
        if not link.startswith("https://"):
            continue
        published = fields.get("pubDate") or fields.get("published") or fields.get("updated")
        guid = fields.get("guid") or link
        item = make_item(guid, title, summary, link, published, "FCC — EDOCS", "documents")
        if item:
            items.append(item)
    return items


def collect_fcc_ecfs(api_key, dockets):
    """Read-only ECFS filings for explicitly configured docket numbers."""
    items = []
    for docket in dockets:
        params = {
            "api_key": api_key,
            "proceedings.name": docket,
            "limit": "100",
            "offset": "0",
            "sort": "date_disseminated,DESC",
        }
        url = "https://publicapi.fcc.gov/ecfs/filings?" + urllib.parse.urlencode(params)
        try:
            payload = json.loads(fetch(url, "application/json"))
        except Exception as exc:
            # Never persist/log a URL containing the API key.
            raise RuntimeError("Consulta ECFS fallida para " + docket + " (" + type(exc).__name__ + ")") from None
        filings = payload.get("filing") or payload.get("filings") or payload.get("results") or []
        if not isinstance(filings, list):
            raise RuntimeError("Respuesta ECFS inesperada para el expediente " + docket)
        for filing in filings:
            if not isinstance(filing, dict):
                continue
            filers = filing.get("filers") or []
            filer_text = " ".join(
                str(filer.get("name", "")) for filer in filers if isinstance(filer, dict)
            )
            title = filing.get("description") or filing.get("title") or filing.get("subject") or ""
            summary = " ".join(str(filing.get(key, "") or "") for key in
                                ("description", "proceeding_name", "proceedings_name"))
            if not is_starship_relevant({"title": title, "summary": summary + " " + filer_text}):
                continue
            link = (filing.get("url") or filing.get("link") or
                    filing.get("document_url") or "https://www.fcc.gov/ecfs/")
            if link.startswith("/"):
                link = "https://www.fcc.gov" + link
            filing_id = filing.get("id") or filing.get("filing_id") or filing.get("file_number") or link
            published = (filing.get("date_disseminated") or filing.get("date_received") or
                         filing.get("date_filed") or filing.get("date"))
            item = make_item("ecfs-" + str(filing_id), "FCC ECFS — " + str(title),
                             summary or ("Presentación en el expediente FCC " + docket + "."),
                             link, published, "FCC — ECFS", "documents")
            if item:
                items.append(item)
    return items



def collect_fcc_icfs_reference():
    """Seed verified FCC Space Bureau/ICFS Starship licensing documents; not a live ICFS feed."""
    records = [
        (
            "fcc-icfs-starship-application-2025",
            "FCC SAT-01905 — SpaceX Starship application accepted for filing",
            "Public Notice del 28 de marzo de 2025. La FCC identifica la solicitud SAT-LOA-20241218-00288 de Space Exploration Holdings para operar sistemas espaciales a bordo de Starship y sus variantes. Aceptación para trámite no equivale a concesión de autorización.",
            "https://docs.fcc.gov/public/attachments/DOC-410451A1.pdf",
            "2025-03-28",
        ),
        (
            "fcc-icfs-starship-grant-2026",
            "FCC DA 26-511 — Grant of Authority for SpaceX Starship spacecraft",
            "Acción de la Space Bureau del 19 de mayo de 2026 sobre SAT-LOA-20241218-00288. La solicitud de autoridad para operar estaciones espaciales a bordo de Starship fue concedida con condiciones. Es una autorización de comunicaciones/estaciones espaciales, no una licencia de lanzamiento de la FAA.",
            "https://docs.fcc.gov/public/attachments/DA-26-511A1.pdf",
            "2026-05-19",
        ),
    ]
    items = []
    for item_id, title, summary, url, published in records:
        item = make_item(item_id, title, summary, url, published,
                         "FCC — Space Bureau / ICFS", "documents")
        if item:
            items.append(item)
    return items


class AnchorParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.href = None
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            self.href = dict(attrs).get("href")
            self.parts = []

    def handle_data(self, data):
        if self.href:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.href:
            self.links.append((self.href, clean_html(" ".join(self.parts), 250)))
            self.href, self.parts = None, []


def collect_faa_documents():
    pages = [
        "https://www.faa.gov/space/stakeholder_engagement/spacex_starship",
        "https://www.faa.gov/space/stakeholder_engagement/spacex_starship/activity_archive",
        "https://www.faa.gov/space/stakeholder_engagement/spacex_starship_ccsfs",
    ]
    items, seen = [], set()
    for page_url in pages:
        parser = AnchorParser()
        parser.feed(fetch(page_url, "text/html").decode("utf-8", errors="replace"))
        for href, label in parser.links:
            if not href:
                continue
            full_url = urllib.parse.urljoin(page_url, href)
            path = urllib.parse.urlparse(full_url).path.lower()
            label_l = label.lower()
            if not full_url.startswith("https://www.faa.gov/"):
                continue
            if not (path.endswith(".pdf") or path.endswith(".doc") or path.endswith(".docx")):
                continue
            if not re.search(r"starship|tiered|environment|assessment|peis|seis|fonsi|license|licen[cs]", label_l + " " + path):
                continue
            # Public meeting scripts and slide decks are supporting material, not regulatory updates.
            if re.search(r"script|presentation|ppt|powerpoint", label_l + " " + path):
                continue
            # Keep one canonical language version; the English FAA document is the primary listing.
            if re.search(r"spanish|spanish", label_l + " " + path):
                continue
            if full_url in seen:
                continue
            seen.add(full_url)
            display = label or Path(path).name
            item = make_item(full_url, "FAA Starship — " + display,
                             "Documento enlazado desde la página oficial del proyecto Starship de la FAA. "
                             "El enlace acredita la publicación del documento, no por sí solo una licencia "
                             "operativa ni una autorización de lanzamiento.",
                             full_url, None, "FAA", "documents")
            if item:
                items.append(item)
    return items


class TableRowLinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_row = False
        self.in_anchor = False
        self.row_text = []
        self.anchor_text = []
        self.href = None
        self.rows = []
        self.row_links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag.lower() == "tr":
            self.in_row, self.row_text, self.row_links = True, [], []
        elif tag.lower() == "a" and self.in_row:
            self.in_anchor = True
            self.href = attrs.get("href")
            self.anchor_text = []
        elif self.in_row and tag.lower() == "img" and self.in_anchor:
            alt = attrs.get("alt", "")
            if alt:
                self.anchor_text.append(alt)

    def handle_data(self, data):
        if self.in_row:
            self.row_text.append(data)
        if self.in_anchor:
            self.anchor_text.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.in_anchor:
            self.row_links.append((self.href, clean_html(" ".join(self.anchor_text), 150)))
            self.in_anchor, self.href, self.anchor_text = False, None, []
        elif tag.lower() == "tr" and self.in_row:
            self.rows.append((clean_html(" ".join(self.row_text), 500), self.row_links))
            self.in_row = False


USCG_INDEX = "https://www.navcen.uscg.gov/subscribe-email-rss-feeds"
CORPUS_RSS = "https://public.govdelivery.com/topics/USDHSCG_421/feed.rss"


def maritime_feed(url):
    root = ET.fromstring(fetch(url, "application/rss+xml, application/xml, text/xml"))
    channel = root.find("channel")
    if channel is None:
        raise ValueError("Formato RSS marítimo desconocido")
    if url == CORPUS_RSS and not re.search(r"corpus christi", channel.findtext("title", ""), re.I):
        raise ValueError("El canal no identifica al sector Corpus Christi")
    items = []
    for entry in channel.findall("item"):
        title = entry.findtext("title", "")
        description = entry.findtext("description", "")
        if not is_starship_relevant({"title": title, "summary": description}):
            continue
        link = entry.findtext("link", "")
        item = make_item(entry.findtext("guid") or link, title, description, link,
                         entry.findtext("pubDate"), "U.S. Coast Guard / NAVCEN", "maritime_notices")
        if item:
            items.append(item)
    return items


def collect_uscg():
    parser = TableRowLinkParser()
    urls = {CORPUS_RSS}
    failures = []
    try:
        parser.feed(fetch(USCG_INDEX, "text/html").decode("utf-8", errors="replace"))
        for row_text, links in parser.rows:
            if not re.search(r"heartland district \(gulf coast\)|sector houston[/ -]galveston|sector corpus christi", row_text, re.I):
                continue
            for href, label in links:
                if not href:
                    continue
                url = urllib.parse.urljoin(USCG_INDEX, href)
                parts = urllib.parse.urlparse(url)
                if (parts.scheme == "https" and parts.hostname in {"www.navcen.uscg.gov", "navcen.uscg.gov", "public.govdelivery.com"}
                        and re.search("rss|feed", url+" "+label, re.I)):
                    urls.add(url)
    except Exception as exc:
        failures.append(exc)
    found, answered = {}, 0
    for url in sorted(urls):
        try:
            for item in maritime_feed(url):
                found[item["id"]] = item
            answered += 1
        except Exception as exc:
            failures.append(exc)
    if not answered:
        raise failures[0]
    limited = bool(failures) or answered < 2
    return list(found.values()), {
        "status": "partial" if limited else "ok",
        "note": f"{answered} canales RSS disponibles. Cobertura regional limitada a menciones explícitas del programa."
    }


def old_item_is_usable(item):
    if not isinstance(item, dict) or not item.get("id") or not item.get("url"):
        return False
    if not str(item["url"]).startswith("https://") or not is_starship_relevant(item):
        return False
    # Retain only normalized official records and remove translated/supporting FAA duplicates.
    if item.get("source_type") != "official_primary" or item.get("evidence_level") != "official":
        return False
    if item.get("source") == "FAA" and re.search(r"spanish|script|presentation|ppt|powerpoint", str(item.get("url", "")) + " " + str(item.get("title", "")), re.I):
        return False
    return True


def main():
    previous = load_previous()
    by_id = {}
    for item in previous.get("items", []):
        if old_item_is_usable(item):
            by_id[str(item["id"])] = item

    source_results, errors = [], []
    collectors = [
        ("SpaceX", "https://www.spacex.com/launches/", collect_spacex),
        ("NASA", "https://www.nasa.gov/news-release/feed/", collect_nasa),
        ("Federal Register", "https://www.federalregister.gov/api/v1/documents.json", collect_federal_register),
        ("FAA", "https://www.faa.gov/space/stakeholder_engagement/spacex_starship", collect_faa_documents),
        ("FCC — EDOCS", "https://api2.fcc.gov/api/exp/v1.0.0/edocspublic/rss", collect_fcc_edocs),
        ("U.S. Coast Guard / NAVCEN", "https://www.navcen.uscg.gov/subscribe-email-rss-feeds", collect_uscg),
    ]
    for name, source_url, collector in collectors:
        try:
            found = collector()
            metadata = {}
            if isinstance(found, tuple):
                found, metadata = found
            accepted = 0
            for item in found:
                validate_item(item)
                by_id[item["id"]] = item
                accepted += 1
            source_results.append({"name": name, "url": source_url, "status": "ok",
                                   "items_found": accepted, **metadata})
            print(f"{name}: {accepted} Starship records")
        except urllib.error.HTTPError as exc:
            blocked = exc.code in (403, 429)
            status = "blocked" if blocked else "error"
            message = f"{name}: HTTP {exc.code}"
            if not blocked:
                errors.append(message)
                print(message, file=sys.stderr)
            source_results.append({"name": name, "url": source_url, "status": status,
                                   "note": "El servidor oficial bloqueó la consulta automatizada; se conserva el enlace oficial." if blocked else message})
        except Exception as exc:
            errors.append(f"{name}: {type(exc).__name__}: {exc}")
            source_results.append({"name": name, "url": source_url, "status": "error",
                                   "error": str(exc)[:300]})
            print(errors[-1], file=sys.stderr)

    # Seed verified FCC Starship licensing documents; this is a curated reference set, not a live ICFS feed.
    icfs_items = collect_fcc_icfs_reference()
    for item in icfs_items:
        validate_item(item)
        by_id[item["id"]] = item
    source_results.append({
        "name": "FCC — Space Bureau / ICFS (documentos base)",
        "url": "https://docs.fcc.gov/public/attachments/DA-26-511A1.pdf",
        "status": "reference",
        "items_found": len(icfs_items),
        "note": "Dos documentos oficiales de referencia sobre la solicitud y su concesión condicionada; ICFS es el expediente de licencias espaciales, no un feed automático."
    })

    # FAA's legacy NOTAM API is not treated as current: the FAA is transitioning to NMS.
    source_results.append({
        "name": "FAA NOTAM Management Service (NMS)",
        "url": "https://www.faa.gov/about/initiatives/notam",
        "status": "access_required",
        "note": "La FAA está sustituyendo USNS/FNS por NMS. El acceso a su API y documentación se solicita a 7-AWA-NAIMES@faa.gov; no se usa la API heredada como si fuera el servicio vigente."
    })

    # ECFS is optional until the owner adds a Data.gov key and explicit docket filters.
    fcc_key = os.getenv("FCC_ECFS_API_KEY", "").strip()
    fcc_dockets = [value.strip() for value in os.getenv("FCC_ECFS_DOCKETS", "").split(",") if value.strip()]
    if fcc_key and fcc_dockets:
        try:
            found = collect_fcc_ecfs(fcc_key, fcc_dockets)
            for item in found:
                validate_item(item)
                by_id[item["id"]] = item
            source_results.append({
                "name": "FCC — ECFS",
                "url": "https://www.fcc.gov/ecfs/help/public_api",
                "status": "ok",
                "items_found": len(found)
            })
        except Exception as exc:
            source_results.append({
                "name": "FCC — ECFS",
                "url": "https://www.fcc.gov/ecfs/help/public_api",
                "status": "error",
                "error": str(exc)[:300]
            })
            errors.append("FCC ECFS: " + str(exc))
    else:
        source_results.append({
            "name": "FCC — ECFS",
            "url": "https://www.fcc.gov/ecfs/help/public_api",
            "status": "not_configured",
            "note": "Requiere el secreto FCC_ECFS_API_KEY y la variable FCC_ECFS_DOCKETS con números de expediente confirmados. La búsqueda de publicaciones FCC (EDOCS) funciona por RSS sin clave."
        })

    # Avoid showing parallel language copies as separate alerts (especially FAA PDFs).
    deduped = {}
    for item in sorted(by_id.values(), key=lambda value: bool(re.search(r"spanish", str(value.get("url", "")), re.I))):
        title_key = re.sub(r"\\s+", " ", str(item.get("title", "")).lower()).strip()
        key = (item.get("source"), title_key) if item.get("source") == "FAA" else (item.get("source"), item.get("id"))
        deduped.setdefault(key, item)

    # Real publication dates always outrank undated source-page links.
    dated = sorted((item for item in deduped.values() if item.get("date")),
                   key=lambda item: str(item.get("date")), reverse=True)
    undated = sorted((item for item in deduped.values() if not item.get("date")),
                     key=lambda item: str(item.get("title", "")))
    items = (dated + undated)[:MAX_ITEMS]
    successful = sum(source.get("status") == "ok" for source in source_results)
    output = {
        "generated_at": now_iso(),
        "interval_hours": 3,
        "status": "error" if errors and not successful else "partial" if errors or any(
            s.get("status") in ("not_configured", "blocked", "partial", "access_required") for s in source_results) else "ok",
        "sources": source_results,
        "limitations": (
            "FAA NMS requiere solicitar acceso técnico a la FAA; no se usa la API NOTAM heredada tras la modernización. "
            "FCC EDOCS se consulta por RSS público; ECFS requiere una clave Data.gov y números de expediente confirmados. "
            "NAVCEN puede bloquear consultas automatizadas (HTTP 403); si el RSS es accesible, se limita al área Heartland/Gulf Coast y solo detecta "
            "avisos cuyo texto menciona Starship, SpaceX, Starbase o Boca Chica. "
            "Los avisos genéricos de zona marítima pueden no mencionar el programa. "
            "No hay telemetría de vuelo ni seguimiento físico automático de vehículos."
        ),
        "warnings": errors,
        "items": items,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix(".json.tmp")
    temp.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(OUT)
    print(f"Published {len(items)} relevant official records; status={output['status']}")


if __name__ == "__main__":
    main()
