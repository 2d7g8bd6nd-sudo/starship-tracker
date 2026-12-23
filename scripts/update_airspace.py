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


def save(rows):
    result = {"source": URL, "checked_at": datetime.now(timezone.utc).isoformat(),
              "restrictions": select(rows)}
    previous = json.loads(OUT.read_text()).get("access") if OUT.exists() else None
    result["access"] = starbase.update(fetch, previous)
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(result, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    tmp.replace(OUT)


if __name__ == "__main__":
    save(json.loads(fetch(URL, "application/json")))
