import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "update_countdown.py"
SPEC = importlib.util.spec_from_file_location("update_countdown", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class CountdownFeedTests(unittest.TestCase):
    def response(self, payload, status=200):
        class FakeResponse:
            def __init__(self, data, code):
                self.data = json.dumps(data).encode("utf-8")
                self.status = code
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self):
                return self.data
        return FakeResponse(payload, status)

    def test_unix_seconds_accepts_supported_spacex_timestamp_shapes(self):
        self.assertEqual(MODULE.unix_seconds(1800000000), 1800000000)
        self.assertEqual(MODULE.unix_seconds(1800000000.9), 1800000000)
        self.assertEqual(MODULE.unix_seconds("1800000000"), 1800000000)
        self.assertEqual(MODULE.unix_seconds({"Seconds": 1800000000}), 1800000000)

    def test_unix_seconds_rejects_missing_or_invalid_values(self):
        self.assertIsNone(MODULE.unix_seconds(None))
        self.assertIsNone(MODULE.unix_seconds(""))
        self.assertIsNone(MODULE.unix_seconds("not-a-timestamp"))
        self.assertIsNone(MODULE.unix_seconds({"Seconds": "not-a-number"}))

    def test_reads_official_spacex_tzero_feed_by_correlation_id(self):
        payload = {
            MODULE.FLIGHT_ID: {
                "TZeroLaunchDate": {"Seconds": 1800000000},
                "TZeroPaused": False
            }
        }
        with patch.object(MODULE.urllib.request, "urlopen", return_value=self.response(payload)):
            result = MODULE.fetch_snapshot()
        self.assertEqual(result["mission"], "Starship Flight 16")
        self.assertEqual(result["target_unix"], 1800000000)
        self.assertEqual(result["target_utc"], "2027-01-15T08:00:00Z")
        self.assertEqual(result["status"], "official_t0")
        self.assertEqual(result["source_data_url"], MODULE.T0_URL)
        self.assertFalse(result["tzero_paused"])

    def test_reads_list_response_and_uses_primary_launch_date_fallback(self):
        payload = [{
            "correlationId": MODULE.FLIGHT_ID,
            "PrimaryLaunchDate": 1800000000
        }]
        with patch.object(MODULE.urllib.request, "urlopen", return_value=self.response(payload)):
            result = MODULE.fetch_snapshot()
        self.assertEqual(result["target_unix"], 1800000000)

    def test_fails_closed_when_flight_is_absent(self):
        with patch.object(MODULE.urllib.request, "urlopen", return_value=self.response({})):
            with self.assertRaisesRegex(ValueError, "no aparece"):
                MODULE.fetch_snapshot()

    def test_fails_closed_when_spacex_has_no_valid_tzero(self):
        payload = {MODULE.FLIGHT_ID: {"TZeroLaunchDate": None, "PrimaryLaunchDate": "unknown"}}
        with patch.object(MODULE.urllib.request, "urlopen", return_value=self.response(payload)):
            with self.assertRaisesRegex(ValueError, "timestamp T-0 válido"):
                MODULE.fetch_snapshot()

    def test_fails_closed_on_http_error(self):
        with patch.object(MODULE.urllib.request, "urlopen", side_effect=RuntimeError("HTTP failure")):
            with self.assertRaises(RuntimeError):
                MODULE.fetch_snapshot()


if __name__ == "__main__":
    unittest.main()
