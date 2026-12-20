#!/usr/bin/env python3
"""Read the official SpaceX Starship mission page and publish its launch-window target."""
from __future__ import annotations

import html
import json
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "countdown.json"
MISSION_URL = "https://www.spacex.com/launches/starship-flight-16/"
TIMEOUT = 25
USER_AGENT = "STARSHIP-TRACKER/1.2 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)"
MONTHS = ("January February March April May June July August September October November December").split()


def fetch_official_page() -> str:
    request = urllib.request.Request(
        MISSION_URL,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html"},
    )
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"SpaceX devolvió HTTP {response.status}")
        return response.read().decode("utf-8", errors="replace")


def parse_countdown_page(page: str, now: datetime | None = None) -> dict:
    """Extract the explicitly published target date and CT window opening time."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", page))
    text = re.sub(r"\\s+", " ", text)

    date_match = re.search(
        r"as soon as\\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s+)?"
        r"(" + "|".join(MONTHS) + r")\\s+(\\d{1,2})(?:,\\s*(\\d{4}))?",
        text, re.IGNORECASE,
    )
    if not date_match:
        raise ValueError("No se pudo identificar la fecha objetivo en la página oficial de SpaceX")

    time_match = re.search(
        r"window\\s+will\\s+open\\s+at\\s+(\\d{1,2})(?::(\\d{2}))?\\s*"
        r"(a\\.?m\\.?|p\\.?m\\.?)\\s*(?:CT|Central Time)",
        text, re.IGNORECASE,
    )
    if not time_match:
        raise ValueError("No se pudo identificar la hora de apertura de ventana en la página oficial")

    current = now or datetime.now(timezone.utc)
    year = int(date_match.group(3) or current.astimezone(ZoneInfo("America/Chicago")).year)
    month = next(i for i, name in enumerate(MONTHS, 1) if name.lower() == date_match.group(1).lower())
    day = int(date_match.group(2))
    hour = int(time_match.group(1)) % 12
    if time_match.group(3).lower().startswith("p"):
        hour += 12
    minute = int(time_match.group(2) or 0)

    chicago = ZoneInfo("America/Chicago")
    target_local = datetime(year, month, day, hour, minute, tzinfo=chicago)
    # When SpaceX publishes a date without a year and it has clearly passed,
    # interpret it as the next calendar year rather than publishing a stale target.
    if not date_match.group(3) and target_local < current.astimezone(chicago).replace(hour=0, minute=0, second=0, microsecond=0):
        target_local = target_local.replace(year=year + 1)

    mission_match = re.search(r"Starship\\s+Flight\\s+(\\d+)", text, re.IGNORECASE)
    mission = f"Starship Flight {mission_match.group(1)}" if mission_match else "Starship"

    return {
        "mission": mission,
        "target_utc": target_local.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "target_central": target_local.isoformat(),
        "window_timezone": "America/Chicago",
        "source_url": MISSION_URL,
        "source": "SpaceX · página oficial de la misión",
        "checked_at": current.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "status": "target_published",
        "note": "Objetivo y apertura de ventana publicados por SpaceX; el calendario puede cambiar y no garantiza el despegue.",
    }


def main() -> int:
    try:
        snapshot = parse_countdown_page(fetch_official_page())
    except Exception as exc:
        # Keep the last known good target. A failed scrape must never replace it
        # with an invented date or an empty countdown.
        print(f"No se actualizó el contador; se conserva el último dato válido: {exc}", file=sys.stderr)
        return 0

    OUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
    temporary.replace(OUT)
    print(f"Contador actualizado desde SpaceX: {snapshot['mission']} · {snapshot['target_central']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
