import unittest
from scripts.starbase import parse, update

class Municipal(unittest.TestCase):
    def test_hidden_and_revoked(self):
        html = """<div id="beach-closure">Boca Chica Beach is open.</div>
            <div id="road-closure"><div class="w-condition-invisible">Road Delay</div>No road delays.</div>
            <div class="split-vertical-public-notice"><span>Revocation of Closure</span>Order 12</div>"""
        result=parse(html)
        self.assertEqual(result["road"],"No road delays.")
        self.assertEqual(result["orders"],["Revocation of Closure","Order 12"])
        self.assertEqual(result["beach"],"Boca Chica Beach is open.")
    def test_invalid_is_never_an_opening(self):
        old={"checked_at":"2026-10-10","road":"Road Delay"}
        result=update(lambda url,mime:b"<h1>Invalid</h1>",old)
        self.assertTrue(result["error"])
        self.assertEqual(result["checked_at"],old["checked_at"])
        self.assertNotIn("beach",result)

    def test_independent_refreshes(self):
        import json
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from unittest.mock import patch
        from scripts import update_airspace as air
        html='<div id="beach-closure">Beach closed</div><div id="road-closure">Road Delay</div>'
        faa=json.dumps([dict(notam_id="6/0101",description="Boca Chica",state="TX",type="HAZARDS")])
        with TemporaryDirectory() as d, patch.object(air,"OUT",Path(d)/"air.json"):
            with patch.object(air,"fetch",side_effect=[faa,html]):
                self.assertTrue(air.refresh())
            first=json.loads(air.OUT.read_text())
            with patch.object(air,"fetch",side_effect=[OSError(),html.replace("closed","open")]):
                self.assertFalse(air.refresh())
            second=json.loads(air.OUT.read_text())
            self.assertEqual(second["checked_at"],first["checked_at"])
            self.assertEqual(second["restrictions"],first["restrictions"])
            self.assertEqual(second["access"]["beach"],"Beach open")
            with patch.object(air,"fetch",return_value=faa) as retry:
                self.assertTrue(air.refresh(900))
                retry.assert_called_once_with(air.URL,"application/json")
            with patch.object(air,"fetch",side_effect=[faa,OSError()]):
                self.assertFalse(air.refresh())
            last=json.loads(air.OUT.read_text())
            self.assertTrue(last["access"]["error"])
            self.assertEqual(last["access"]["checked_at"],second["access"]["checked_at"])
