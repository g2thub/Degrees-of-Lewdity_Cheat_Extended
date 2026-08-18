import copy
import json
import tempfile
import unittest
from pathlib import Path

from validate_story_delivery_evidence import (
    CHECKS,
    FIXTURE_CLASSES,
    validate_evidence,
    validate_fixture_manifest,
)


class StoryDeliveryEvidenceTest(unittest.TestCase):
    def test_true_platform_claim_requires_reproducible_proof(self):
        evidence = {
            "platform": {
                "singleCatalog": True,
                "proofs": {},
                "failurePaths": [{"id": "navigation-failure", "passed": True}],
            }
        }
        errors = validate_evidence(evidence)
        self.assertTrue(any("singleCatalog" in error for error in errors))
        self.assertTrue(any("navigation-failure" in error for error in errors))

    def test_passed_node_requires_all_fixture_classes_and_checks(self):
        evidence = {"nodeE2E": [{
            "eventId": "B1",
            "passed": True,
            "gameVersion": "0.5.10.12",
            "hostSha256": "a" * 64,
            "approvedBy": "Sol",
            "fixtures": sorted(FIXTURE_CLASSES - {"late"}),
            "checks": [{"id": name, "passed": True} for name in CHECKS - {"hooks-zero"}],
        }]}
        errors = validate_evidence(evidence)
        self.assertTrue(any("fixtures" in error for error in errors))
        self.assertTrue(any("complete regression" in error for error in errors))

    def test_failed_node_can_record_partial_evidence(self):
        self.assertEqual(validate_evidence({"nodeE2E": [{"eventId": "B1", "passed": False, "fixtures": ["new"]}]}), [])

    def test_manifest_hash_and_file_set_are_checked(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture = root / "fixture.json"
            fixture.write_text("{}\n", encoding="utf-8")
            manifest = root / "manifest.json"
            manifest.write_text(json.dumps({
                "schemaVersion": 1,
                "fixtures": [{"fixtureId": "fixture", "file": "fixture.json", "sha256": "0" * 64}],
            }), encoding="utf-8")
            errors = validate_fixture_manifest(manifest)
            self.assertTrue(any("SHA-256" in error for error in errors))

    def test_valid_manifest_round_trip(self):
        source = Path(__file__).parents[1] / "fixtures/story-launcher/0.5.10.12/manifest.json"
        self.assertEqual(validate_fixture_manifest(source), [])


if __name__ == "__main__":
    unittest.main()
