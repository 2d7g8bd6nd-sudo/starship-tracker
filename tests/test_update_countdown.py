import unittest
from scripts.update_countdown import resolve, identify


class CountdownTests(unittest.TestCase):
    def test_anonymous(self):
        data = {"abc": {"Name": "", "TZeroLaunchDate": {"Seconds": 1800000000}}}
        self.assertEqual(resolve(data, {})["phase"], "waiting")
        self.assertEqual(resolve(data, {"flight": 17, "id": "abc"})["target"], 1800000000000)

    def test_catalogue(self):
        rows = [{"Slug": "starship-flight-17", "CorrelationId": "ABC"},
                {"Name": "Starship Flight 16", "CorrelationId": "XYZ"},
                {"Name": "Starlink", "CorrelationId": "123"}]
        self.assertEqual(list(identify({"missions": rows}, {"ABC":"abc","XYZ":"xyz","123":"123"}, 16)), [(17, "abc")])

    def test_no_window_fallback(self):
        row = {"Name":"Starship Flight 17","PrimaryLaunchDate":1800000000}
        self.assertEqual(resolve([row], {})["phase"], "pending")
        row.update(TZeroLaunchDate=1800000000, TZeroStale=True)
        self.assertEqual(resolve([row], {})["phase"], "pending")

    def test_ignore_past_and_other_payloads(self):
        self.assertEqual(resolve([{"Name":"Starship Flight 16","Status":"completed"},{"Name":"Falcon 9"}], {})["phase"],"waiting")
        with self.assertRaises(ValueError):
            resolve("invalid", {})

    def test_pause_resume_and_cancel(self):
        record = {"Name":"Starship Flight 17","TZeroPaused":True,"TZeroValue":-55}
        self.assertEqual(resolve([record], {})["frozen"], 55)
        record.update(TZeroPaused=False, TZeroLaunchDate="1800000000")
        self.assertEqual(resolve([record], {})["phase"],"scheduled")
        record.update(Status="scrubbed")
        self.assertEqual(resolve([record], {})["phase"],"cancelled")
        self.assertIsNone(resolve([record], {})["target"])

    def test_replacement_after_scrub(self):
        old = {"Name":"Starship Flight 17","Status":"scrubbed"}
        new = {"Name":"Starship Flight 17","TZeroLaunchDate":1800000000}
        self.assertEqual(resolve({"old": old, "new": new}, {})["id"], "new")

    def test_no_anonymous_time_by_proximity(self):
        data = {"abc":{"TZeroLaunchDate":1800000000}}
        self.assertEqual(resolve(data, {"flight":17, "id":"different"})["phase"], "waiting")

    def test_conflicting_hint(self):
        data = {"abc":{"Name":"Falcon 9","TZeroLaunchDate":1800000000}}
        self.assertEqual(resolve(data, {"flight":17, "id":"abc"})["phase"], "waiting")

    def test_duplicate_active_attempts_are_ambiguous(self):
        record = {"Name":"Starship Flight 17","TZeroLaunchDate":4000000000}
        self.assertEqual(resolve([record, record], {})["phase"], "unverified")

    def test_detect_upstream_format_changes(self):
        for payload in [{"new_envelope":{"launches":[]}},
                        [{"Name":"Starship Flight 17","TZeroLaunchDate":{"new":123}}],
                        [{"Name":"Starship Flight 17","TZeroPaused":"false"}]]:
            with self.assertRaises(RuntimeError):
                resolve(payload, {})
