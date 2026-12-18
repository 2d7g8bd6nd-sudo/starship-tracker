import importlib.util
import unittest
from unittest.mock import patch
import json
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "update_data.py"
SPEC = importlib.util.spec_from_file_location("update_data", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class UpdateDataTests(unittest.TestCase):
    def test_clean_html_removes_markup_and_collapses_whitespace(self):
        self.assertEqual(MODULE.clean_html("<p>Starship&nbsp;  update</p>"), "Starship update")

    def test_make_item_keeps_primary_source_metadata(self):
        item = MODULE.make_item(
            "doc-1", "Starship update", "Official summary",
            "https://example.gov/document", "2026-12-16",
            "Federal Register", "documents"
        )
        self.assertEqual(item["source_type"], "official_primary")
        self.assertEqual(item["evidence_level"], "official")
        self.assertEqual(item["category"], "documents")
        MODULE.validate_item(item)

    def test_generic_spacex_mention_is_not_starship_relevant(self):
        item = {
            "title": "NASA announces a different spacecraft launch",
            "summary": "The mission involves a SpaceX launch provider only."
        }
        self.assertFalse(MODULE.is_starship_relevant(item))

    def test_old_legacy_items_without_evidence_metadata_are_removed(self):
        item = {
            "id": "legacy", "url": "https://example.gov/story",
            "title": "Starship update", "summary": "Old unverified item",
            "source": "Example"
        }
        self.assertFalse(MODULE.old_item_is_usable(item))

    def test_rejects_non_https_sources(self):
        item = MODULE.make_item(
            "doc-2", "Starship update", "Summary",
            "https://example.gov/document", "2026-12-16",
            "Federal Register", "documents"
        )
        item["url"] = "http://example.gov/document"
        with self.assertRaises(ValueError):
            MODULE.validate_item(item)

    def test_rejects_non_official_evidence_in_official_collector(self):
        item = MODULE.make_item(
            "doc-3", "Starship update", "Summary",
            "https://example.gov/document", "2026-12-16",
            "Federal Register", "documents"
        )
        item["evidence_level"] = "independent"
        with self.assertRaises(ValueError):
            MODULE.validate_item(item)

    def test_fcc_edocs_rss_keeps_only_starship_relevant_official_items(self):
        rss = b"""<?xml version="1.0"?><rss><channel>
        <item><title>SpaceX Starship license action</title><description>Official FCC notice about Starship & launch licensing.</description><link>https://docs.fcc.gov/public/attachments/DA-1A1.pdf</link><pubDate>Tue, 16 Dec 2026 10:00:00 GMT</pubDate><guid>DA-1</guid></item>
        <item><title>Unrelated FCC notice</title><description>Routine telecom filing.</description><link>https://docs.fcc.gov/public/attachments/DA-2A1.pdf</link></item>
        </channel></rss>"""
        with patch.object(MODULE, "fetch", return_value=rss):
            items = MODULE.collect_fcc_edocs()
        self.assertEqual(len(items), 1)
        self.assertIn("Starship", items[0]["title"])
        self.assertEqual(items[0]["source"], "FCC — EDOCS")
        MODULE.validate_item(items[0])

    def test_fcc_ecfs_docket_filter_uses_secret_without_exposing_it_in_records(self):
        payload = {"filing": [{
            "id": 123, "description": "SpaceX Starship spacecraft filing",
            "url": "https://www.fcc.gov/ecfs/document/123",
            "date_disseminated": "2026-12-16",
            "filers": [{"name": "Space Exploration Holdings, LLC"}]
        }]}
        with patch.object(MODULE, "fetch", return_value=json.dumps(payload).encode("utf-8")) as mocked:
            items = MODULE.collect_fcc_ecfs("secret-test-key", ["22-271"])
        self.assertEqual(len(items), 1)
        self.assertNotIn("secret-test-key", items[0]["url"])
        self.assertIn("api_key=secret-test-key", mocked.call_args.args[0])

    def test_space_x_reference_tied_to_starbase_is_relevant(self):
        item = {"title": "SpaceX operations", "summary": "Boca Chica and Starbase"}
        self.assertTrue(MODULE.is_starship_relevant(item))

    def test_fcc_icfs_seed_records_are_official_and_clearly_scoped(self):
        items = MODULE.collect_fcc_icfs_reference()
        self.assertEqual(len(items), 2)
        self.assertTrue(all(item["source"] == "FCC — Space Bureau / ICFS" for item in items))
        self.assertTrue(all("Starship" in item["summary"] for item in items))
        self.assertIn("licencia de lanzamiento", items[1]["summary"])
        for item in items:
            MODULE.validate_item(item)

    def test_ecfs_errors_do_not_leak_api_key(self):
        from urllib.error import HTTPError
        error = HTTPError(
            "https://publicapi.fcc.gov/ecfs/filings?api_key=secret-test-key",
            401, "Unauthorized", {}, None
        )
        with patch.object(MODULE, "fetch", side_effect=error):
            with self.assertRaises(RuntimeError) as raised:
                MODULE.collect_fcc_ecfs("secret-test-key", ["22-271"])
        self.assertNotIn("secret-test-key", str(raised.exception))


    def test_update_schema_matches_generated_feed_record(self):
        schema_path = Path(__file__).resolve().parents[1] / "schemas" / "update.schema.json"
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        item = MODULE.make_item(
            "schema-test", "Starship schema test", "Official summary",
            "https://example.gov/starship", "2026-12-18",
            "Test authority", "documents"
        )
        self.assertEqual(set(schema["required"]), set(item.keys()))
        self.assertEqual(set(schema["properties"]), set(item.keys()))
        for key, value in item.items():
            rule = schema["properties"][key]
            if "const" in rule:
                self.assertEqual(value, rule["const"])
            if "enum" in rule:
                self.assertIn(value, rule["enum"])


if __name__ == "__main__":
    unittest.main()
