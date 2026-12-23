import unittest
from unittest.mock import patch
from scripts import update_airspace as air, update_data as feed

class Operations(unittest.TestCase):
    def test_select_regional_tfr(self):
        row = dict(notam_id="6/0001", state="TX", type="HAZARDS", description="Brownsville, TX")
        self.assertEqual(len(air.select([row, row, dict(row, state="OR", notam_id="6/0002"),
                                         dict(row, description="Houston", notam_id="6/0003")])), 1)

    def test_malformed_faa_cannot_replace_backup(self):
        for value in [None, [], [{}], {"error": 1}]:
            with self.assertRaises(ValueError):
                air.select(value)

    def test_independent_sector_rss(self):
        rss = b"""<rss><channel><title>CG D08 Sector Corpus Christi</title>
        <item><title>SpaceX Boca Chica</title><link>https://content.govdelivery.com/a</link></item>
        <item><title>Port Houston</title><link>https://content.govdelivery.com/b</link></item></channel></rss>"""
        with patch.object(feed, "fetch", side_effect=[OSError("index unavailable"), rss]):
            items, meta = feed.collect_uscg()
            self.assertEqual(meta["status"], "partial")
            self.assertEqual(len(items), 1)
            feed.validate_item(items[0])

    def test_unrelated_rss_is_not_coverage(self):
        with patch.object(feed, "fetch", return_value=b"<rss><channel><title>Other</title></channel></rss>"):
            with self.assertRaises(ValueError):
                feed.collect_uscg()

    def test_gateway_error_is_not_empty_success(self):
        with patch.object(feed, "fetch", side_effect=OSError("offline")):
            with self.assertRaises(OSError):
                feed.collect_uscg()
