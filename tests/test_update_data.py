import importlib.util
import unittest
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
            "summary": "The mission involves a SpaceX launch provider but does not mention Starship."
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


if __name__ == "__main__":
    unittest.main()
