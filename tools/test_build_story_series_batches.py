import copy
import json
import unittest
from pathlib import Path

from build_story_series_batches import build_batches, validate_batches


ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "data/story-series-catalog-0.5.10.12.json").read_text(encoding="utf-8"))


class StorySeriesBatchTest(unittest.TestCase):
    def test_build_covers_all_series_without_promoting_them(self):
        batches = build_batches(CATALOG)
        self.assertEqual(batches["denominator"], {"expected": 99, "covered": 99, "frozen": False})
        self.assertEqual(validate_batches(CATALOG, batches), [])
        members = [item for batch in batches["batches"] for item in batch["series"]]
        self.assertEqual(len(members), 99)
        self.assertTrue(all(item["partitionStatus"] == "unresolved" for item in members))
        self.assertTrue(all(batch["packetOwner"] == "Luna" and batch["boundaryReviewer"] == "Sol" for batch in batches["batches"]))

    def test_rejects_duplicate_assignment(self):
        batches = build_batches(CATALOG)
        batches["batches"][1]["series"].append(copy.deepcopy(batches["batches"][0]["series"][0]))
        self.assertTrue(any("more than one batch" in error for error in validate_batches(CATALOG, batches)))

    def test_partitioned_requires_evidence(self):
        batches = build_batches(CATALOG)
        batches["batches"][0]["series"][0]["partitionStatus"] = "partitioned"
        self.assertTrue(any("lacks boundaryEvidence" in error for error in validate_batches(CATALOG, batches)))

    def test_cataloged_series_cannot_be_claimed_partitioned(self):
        catalog = copy.deepcopy(CATALOG)
        catalog["series"][0]["status"] = "cataloged"
        batches = build_batches(catalog)
        item = batches["batches"][0]["series"][0]
        item["partitionStatus"] = "partitioned"
        item["boundaryEvidence"] = "reviewer evidence placeholder"
        self.assertTrue(any("catalogStatus must be partitioned" in error for error in validate_batches(catalog, batches)))


if __name__ == "__main__":
    unittest.main()
