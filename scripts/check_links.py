"""Check static destinations locally and public HTTPS references on demand."""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit, urldefrag
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.targets = set()
        self.references = set()
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        if info.get("id"):
            self.targets.add(info["id"])
        for attr in ("src", "href", "poster"):
            if info.get(attr):
                self.references.add(info[attr])


def inspect(url):
    # Only public, literal HTTPS destinations in checked-in pages. No credentials.
    for attempt in range(2):
        try:
            request = Request(url, headers={"User-Agent": "StarshipTracker-LinkCheck/2.2"})
            with urlopen(request, timeout=12) as res:
                return res.status
        except HTTPError as error:
            if error.code not in (404, 410) or attempt:
                return error.code
        except (OSError, ValueError):
            return 0


def check(remote):
    pages = {path: Page(path) for path in ROOT.glob("*.html")}
    failures, external = set(), set()
    for path, page in pages.items():
        for ref in page.references:
            dest = urlsplit(ref)
            if dest.scheme == "https":
                external.add(urldefrag(ref)[0])
            elif not dest.scheme and not dest.netloc:
                target = (path.parent / unquote(dest.path)).resolve() if dest.path else path
                if target.is_dir():
                    target /= "index.html"
                if not target.is_file() or (target in pages and dest.fragment and
                                            unquote(dest.fragment) not in pages[target].targets):
                    failures.add(f"{path.name} → {ref}")
    worker = (ROOT / "service-worker.js").read_text()
    for asset in re.findall(r'"(\./[^"]*)"', worker.split("];", 1)[0]):
        if not (ROOT / asset).exists():
            failures.add("Caché → " + asset)
    print(f"{len(pages)} páginas · {len(external)} destinos HTTPS")
    if remote:
        with ThreadPoolExecutor(max_workers=5) as pool:
            for url, status in zip(sorted(external), pool.map(inspect, sorted(external))):
                if status in (404, 410):
                    failures.add(f"HTTP {status} → {url}")
                elif not 200 <= status < 400:
                    print(f"Sin verificar ({status or 'red'}) → {url}")
    for error in sorted(failures):
        print(error)
    return bool(failures)


if __name__ == "__main__":
    sys.exit(check("--remote" in sys.argv))
