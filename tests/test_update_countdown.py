import importlib.util
import json
import unittest
from datetime import datetime, timezone
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "update_countdown.py"
SPEC = importlib.util.spec_from_file_location("update_countdown", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class CountdownParserTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 19, 12, tzinfo=timezone.utc)

    def test_extracts_official_date_and_central_time(self):
        page = """
        <h1>Starship Flight 16</h1>
        Flight 16 is preparing to launch as soon as Sunday, December 20.
        The 75-minute launch window will open at 3:00 p.m. CT.
        """
        result = MODULE.parse_countdown_page(page, now=self.now)
        self.assertEqual(result["mission"], "Starship Flight 16")
        self.assertEqual(result["target_central"], "2026-12-20T15:00:00-06:00")
        self.assertEqual(result["target_utc"], "2026-12-20T21:00:00Z")
        self.assertEqual(result["status"], "target_published")

    def test_accepts_am_and_zero_minutes(self):
        page = "Starship Flight 17. as soon as Monday, January 4. Window will open at 9 a.m. CT."
        result = MODULE.parse_countdown_page(page, now=datetime(2027, 1, 1, tzinfo=timezone.utc))
        self.assertEqual(result["target_central"], "2027-01-04T09:00:00-06:00")

    def test_selects_next_official_retry_after_first_window_is_scrubbed(self):
        page = """
        Starship Flight 16 is preparing to launch as soon as Sunday, December 20.
        The 75-minute launch window will open at 3:00 p.m. CT.
        We are currently targeting launch attempts on December 20, 21, and 22,
        before we would stand down and resume launch attempts on January 4, if necessary.
        """
        now = datetime(2026, 12, 20, 22, tzinfo=timezone.utc)
        result = MODULE.parse_countdown_page(page, now=now)
        self.assertEqual(result["target_central"], "2026-12-21T15:00:00-06:00")
        self.assertEqual(result["target_utc"], "2026-12-21T21:00:00Z")

    def test_uses_january_stand_down_date_after_all_december_attempts(self):
        page = """
        Starship Flight 16 is preparing to launch as soon as Sunday, December 20.
        The 75-minute launch window will open at 3:00 p.m. CT.
        We are currently targeting launch attempts on December 20, 21, and 22,
        before we would stand down and resume launch attempts on January 4, if necessary.
        """
        now = datetime(2026, 12, 22, 22, tzinfo=timezone.utc)
        result = MODULE.parse_countdown_page(page, now=now)
        self.assertEqual(result["target_central"], "2027-01-04T15:00:00-06:00")
        self.assertEqual(result["target_utc"], "2027-01-04T21:00:00Z")

    def test_reads_official_spacex_cms_json(self):
        payload = {
            "title": "Starship Flight 16",
            "paragraphs": [
                {"content": "Flight 16 of Starship is preparing to launch as soon as Sunday, December 20."},
                {"content": "The 75-minute launch window will open at 3:00 p.m. CT."},
            ],
        }
        result = MODULE.parse_countdown_page(json.dumps(payload), now=self.now)
        self.assertEqual(result["mission"], "Starship Flight 16")
        self.assertEqual(result["target_utc"], "2026-12-20T21:00:00Z")

    def test_decodes_serialized_html_text(self):
        page = r'<script type="application/json">{"copy":"Flight 16 is preparing to launch as soon as Sunday, December 20. The launch window will open at 3:00 p.m. CT."}</script>'
        result = MODULE.parse_countdown_page(page, now=self.now)
        self.assertEqual(result["target_utc"], "2026-12-20T21:00:00Z")

    def test_fails_closed_when_date_or_time_is_missing(self):
        with self.assertRaises(ValueError):
            MODULE.parse_countdown_page("Starship Flight 16, launch window soon", now=self.now)


if __name__ == "__main__":
    unittest.main()
