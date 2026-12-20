#!/usr/bin/env python3
"""Read the official SpaceX Starship mission page and publish its launch-window target."""
from __future__ import annotations
import html, json, re, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "countdown.json"
MISSION_URL = "https://www.spacex.com/launches/starship-flight-16/"
MISSION_API_URL = "https://content.spacex.com/api/spacex-website/missions/starship-flight-16"
TIMEOUT = 25
USER_AGENT = "STARSHIP-TRACKER/1.3 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)"
MONTHS = "January February March April May June July August September October November December".split()
MONTH_PATTERN = "|".join(MONTHS)

def fetch_official_page() -> str:
    request = urllib.request.Request(MISSION_API_URL, headers={
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/json",
        "Accept-Language": "en-US,en;q=0.9",
    })
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"SpaceX devolvió HTTP {response.status}")
        return response.read().decode("utf-8", errors="replace")

def normalise_page(page: str) -> str:
    # SpaceX may serialize page copy inside JSON/Next data rather than plain HTML text.
    text = html.unescape(page).replace("\\/", "/").replace("\\n", " ").replace("\\r", " ")
    text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), text)
    text = text.replace("\\\"", '"').replace("\\'", "'")
    text = re.sub(r"<[^>]+>", " ", text)
    text = text.replace("\\u00a0", " ").replace("\xa0", " ")
    return re.sub(r"\s+", " ", text)

def parse_countdown_page(page: str, now: datetime | None = None) -> dict:
    text = normalise_page(page)
    date_patterns = [
        r"as soon as\s+(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+)?"
        r"(" + MONTH_PATTERN + r")\s+(\d{1,2})(?:,\s*(\d{4}))?",
        r"(?:launch|target(?:ing)?|preparing)[^.!?]{0,180}?\b(" + MONTH_PATTERN +
        r")\s+(\d{1,2})(?:,\s*(\d{4}))?",
    ]
    date_match = next((m for pattern in date_patterns if (m := re.search(pattern, text, re.IGNORECASE))), None)
    if not date_match:
        raise ValueError("No se pudo identificar la fecha objetivo en la página oficial. Texto recibido (primeros 1200 caracteres): " + text[:1200])
    time_match = re.search(
        r"window\s+will\s+open\s+at\s+(\d{1,2})(?::(\d{2}))?\s*"
        r"(a\.?m\.?|p\.?m\.?)\s*(?:CT|Central Time)",
        text, re.IGNORECASE,
    )
    if not time_match:
        raise ValueError("No se pudo identificar la hora de apertura de ventana en la página oficial")
    current = now or datetime.now(timezone.utc)
    chicago = ZoneInfo("America/Chicago")
    current_local = current.astimezone(chicago)
    year = int(date_match.group(3) or current_local.year)
    month = next(i for i, name in enumerate(MONTHS, 1) if name.lower() == date_match.group(1).lower())
    day = int(date_match.group(2))
    hour = int(time_match.group(1)) % 12
    if time_match.group(3).lower().startswith("p"):
        hour += 12
    minute = int(time_match.group(2) or 0)

    # SpaceX can publish several retry dates on the mission page. Once an
    # attempt is scrubbed, choose the next future date instead of the expired
    # first date.
    candidates = [(year, month, day)]
    attempts = re.search(
        r"launch attempts on\\s+(" + MONTH_PATTERN + r")\\s+(\\d{1,2})"
        r"((?:,\\s*\\d{1,2})*(?:,?\\s*and\\s*\\d{1,2})?)",
        text, re.IGNORECASE,
    )
    if attempts:
        attempt_month = next(i for i, name in enumerate(MONTHS, 1)
                             if name.lower() == attempts.group(1).lower())
        attempt_days = [int(value) for value in re.findall(r"\\d{1,2}", attempts.group(2) + attempts.group(3))]
        candidates.extend((year, attempt_month, attempt_day) for attempt_day in attempt_days)
    resume = re.search(r"resume launch attempts on\\s+(" + MONTH_PATTERN + r")\\s+(\\d{1,2})", text, re.IGNORECASE)
    if resume:
        resume_month = next(i for i, name in enumerate(MONTHS, 1)
                            if name.lower() == resume.group(1).lower())
        resume_day = int(resume.group(2))
        resume_year = year + (1 if (resume_month, resume_day) <= (current_local.month, current_local.day) else 0)
        candidates.append((resume_year, resume_month, resume_day))

    future_targets = []
    for candidate_year, candidate_month, candidate_day in set(candidates):
        if not date_match.group(3) and (candidate_month, candidate_day) < (current_local.month, current_local.day):
            candidate_year += 1
        candidate = datetime(candidate_year, candidate_month, candidate_day, hour, minute, tzinfo=chicago)
        if candidate > current_local:
            future_targets.append(candidate)
    if future_targets:
        target_local = min(future_targets)
    else:
        target_local = datetime(year + 1, month, day, hour, minute, tzinfo=chicago)
    mission_match = re.search(r"Starship\s+Flight\s+(\d+)", text, re.IGNORECASE)
    mission = f"Starship Flight {mission_match.group(1)}" if mission_match else "Starship"
    return {
        "mission": mission,
        "target_utc": target_local.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "target_central": target_local.isoformat(),
        "window_timezone": "America/Chicago",
        "source_url": MISSION_URL,
        "source_data_url": MISSION_API_URL,
        "source": "SpaceX · página oficial de la misión",
        "checked_at": current.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "status": "target_published",
        "note": "Objetivo y apertura de ventana publicados por SpaceX; el calendario puede cambiar y no garantiza el despegue.",
    }

def main() -> int:
    try:
        snapshot = parse_countdown_page(fetch_official_page())
    except Exception as exc:
        print(f"ERROR: no se pudo verificar el contador con SpaceX; no se modifica el último dato válido. Motivo: {exc}", file=sys.stderr)
        return 1
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(OUT)
    print(f"Contador verificado en SpaceX: {snapshot['mission']} · {snapshot['target_central']} · comprobado {snapshot['checked_at']}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
