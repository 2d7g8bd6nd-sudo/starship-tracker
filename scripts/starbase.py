"""Read the visible municipal CMS fields. Never infer a launch from a closure."""
from html.parser import HTMLParser
from datetime import datetime, timezone
import re

URL = "https://www.starbase.texas.gov/beach-road-access"


class Notice(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {"beach-closure": [], "road-closure": [], "orders": []}
        self.stack = [(None, False)]

    def handle_starttag(self, tag, attrs):
        if tag in "meta link br img input hr source area base col embed param track wbr".split():
            return
        attrs = dict(attrs)
        region, hidden = self.stack[-1]
        classes = set(attrs.get("class", "").split())
        hidden = hidden or tag in ("script", "style", "template") or "hidden" in attrs or bool(
            classes & {"w-condition-invisible", "w-dyn-bind-empty"}) or "display:none" in attrs.get("style", "").replace(" ", "")
        if attrs.get("id") in self.fields:
            region = attrs["id"]
        if "split-vertical-public-notice" in classes:
            region = "orders"
        self.stack.append((region, hidden))

    def handle_endtag(self, tag):
        if len(self.stack)>1 and tag not in "meta link br img input hr source area base col embed param track wbr".split():
            self.stack.pop()

    def handle_data(self, text):
        region, hidden = self.stack[-1]
        if region and not hidden and text.strip():
            self.fields[region].append(" ".join(text.split()))


def parse(raw):
    parser = Notice()
    parser.feed(raw.decode("utf-8") if isinstance(raw,bytes) else raw)
    fields = parser.fields
    beach, road = (" ".join(fields[k])[:650] for k in ("beach-closure","road-closure"))
    if not beach or not road or not re.search("beach",beach,re.I):
        raise ValueError("Unrecognised municipal notice")
    return {"source":URL, "checked_at":datetime.now(timezone.utc).isoformat(),
            "beach":beach, "road":road, "orders":[v for v in fields["orders"][:40] if len(v)<=300]}


def update(fetch, previous):
    try:
        return parse(fetch(URL,"text/html"))
    except Exception:
        return {**(previous or {}),"source":URL,"error":True}
