#!/usr/bin/env python3
"""Publish SpaceX's own T-0 timestamp for Starship Flight 16."""
from __future__ import annotations

import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "countdown.json"
FLIGHT_ID = "93654B454B7BC1EEA6739E8CA279D028A9F2650C4F3E8843ABC47FC5A8893300"
T0_URL = "https://content.spacex.com/cms-assets/future_missions.json"
MISSION_URL = "https://www.spacex.com/launches/starship-flight-16/"
TIMEOUT = 25
USER_AGENT = "STARSHIP-TRACKER/2.0 (+https://github.com/2d7g8bd6nd-sudo/starship-tracker)"


def unix_seconds(value):
    if isinstance(value, (int, float)):
        return int(value)
    if isinstance(value, str) and value.strip():
        try:
            return int(float(value))
        except ValueError:
            return None
    if isinstance(value, dict):
        seconds = value.get("Seconds")
        if isinstance(seconds, (int, float)):
            return int(seconds)
    return None


def fetch_snapshot():
    request = urllib.request.Request(
        T0_URL + "?_=" + str(int(datetime.now(timezone.utc).timestamp())),
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=TIMEOUT) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"SpaceX devolvió HTTP {response.status}")
        data = json.loads(response.read().decode("utf-8"))

    if isinstance(data, dict):
        mission = data.get(FLIGHT_ID)
    elif isinstance(data, list):
        mission = next(
            (item for item in data if item.get("correlationId") == FLIGHT_ID or item.get("correlationID") == FLIGHT_ID),
            None,
        )
    else:
        mission = None

    if not isinstance(mission, dict):
        raise ValueError("Flight 16 no aparece en el feed T-0 oficial de SpaceX.")

    timestamp = unix_seconds(mission.get("TZeroLaunchDate"))
    if timestamp is None:
        timestamp = unix_seconds(mission.get("PrimaryLaunchDate"))
    if timestamp is None or timestamp < 1_700_000_000:
        raise ValueError("SpaceX no ha publicado un timestamp T-0 válido para Flight 16.")

    target = datetime.fromtimestamp(timestamp, timezone.utc)
    checked = datetime.now(timezone.utc)
    return {
        "mission": "Starship Flight 16",
        "target_utc": target.isoformat().replace("+00:00", "Z"),
        "target_unix": timestamp,
        "source_url": MISSION_URL,
        "source_data_url": T0_URL,
        "source": "SpaceX · future_missions.json · TZeroLaunchDate",
        "checked_at": checked.isoformat().replace("+00:00", "Z"),
        "status": "official_t0",
        "tzero_paused": mission.get("TZeroPaused"),
        "note": "T-0 leído del feed de cuenta atrás de SpaceX; no se calcula a partir de la apertura de ventana.",
    }


def main() -> int:
    try:
        snapshot = fetch_snapshot()
    except Exception as exc:
        print(f"ERROR: no se pudo verificar el T-0 oficial de SpaceX; se conserva el último dato válido. Motivo: {exc}", file=sys.stderr)
        return 1

    OUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUT.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(OUT)
    print(
        f"T-0 oficial SpaceX: {snapshot['target_utc']} "
        f"(Unix {snapshot['target_unix']}) · comprobado {snapshot['checked_at']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
