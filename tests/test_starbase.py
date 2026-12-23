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
