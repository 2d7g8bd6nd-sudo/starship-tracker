"""Public FAA TFR list, independent from the authenticated NMS service."""
import json
import re
from datetime import datetime, timezone
if __package__:
    from . import starbase
    from .update_data import ROOT, fetch
else:
    import starbase
    from update_data import ROOT, fetch

URL = "https://tfr.faa.gov/tfrapi/exportTfrList"
OUT = ROOT / "data" / "airspace.json"


def select(rows):
    if not isinstance(rows, list) or not rows:
        raise ValueError("Empty FAA response")
    selected = {}
    for row in rows:
        if not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in ("description", "notam_id", "state", "type")):
            raise ValueError("Unrecognized FAA response")
        if row["state"] != "TX" or not re.search(r"\b(brownsville|boca chica|starbase)\b", row["description"], re.I):
            continue
        key = row["notam_id"]
        if not re.fullmatch(r"\d/\d{4}", key):
            raise ValueError("Unexpected NOTAM ID")
        selected[key] = {k: row[k] for k in ("notam_id", "type", "description")}
    return list(selected.values())


def refresh(interval=0):
    result = json.loads(OUT.read_text()) if OUT.exists() else {"source": URL, "restrictions": []}
    now = datetime.now(timezone.utc)

    def due(source):
        try:
            age = (now - datetime.fromisoformat(source["checked_at"])).total_seconds()
            return source.get("error") or not 0 <= age < interval
        except (KeyError, TypeError, ValueError):
            return True

    if due(result):
        try:
            rows = select(json.loads(fetch(URL, "application/json")))
            result.update(source=URL, restrictions=rows, checked_at=now.isoformat())
            result.pop("error", None)
        except Exception:
            result["error"] = True
    if due(result.get("access") or {}):
        result["access"] = starbase.update(fetch, result.get("access"))
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(result, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    tmp.replace(OUT)
    return not result.get("error") and not result["access"].get("error")


if __name__ == "__main__":
    if not refresh():
        raise SystemExit("Consulta parcial. Se mantienen los últimos registros válidos de cada fuente.")
