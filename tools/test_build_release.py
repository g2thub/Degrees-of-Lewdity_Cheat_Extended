import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

import build_release
import build_story_catalog


ROOT = Path(__file__).resolve().parents[1]
MVP_PROFILE_PATH = "data/story/0.5.10.12/mvp-release-profile.json"
EXPECTED_MVP_EVENT_IDS = [
    "dol-0.5.10.12:dance-studio:dancing-lesson",
    "dol-0.5.10.12:dance-studio:heel-lesson",
    "dol-0.5.10.12:dance-studio:yoga-class",
    "dol-0.5.10.12:soup-kitchen:maths-help",
    "dol-0.5.10.12:market:stall-rent",
]


class BuildReleaseTest(unittest.TestCase):
    def test_build_is_reproducible_and_checksum_matches(self) -> None:
        with tempfile.TemporaryDirectory() as first_dir, tempfile.TemporaryDirectory() as second_dir:
            first = build_release.build_release(ROOT, Path(first_dir))
            second = build_release.build_release(ROOT, Path(second_dir))
            first_zip = Path(first["archive"])
            second_zip = Path(second["archive"])
            first_bytes = first_zip.read_bytes()

            self.assertEqual(first_bytes, second_zip.read_bytes())
            self.assertEqual(first["sha256"], hashlib.sha256(first_bytes).hexdigest())
            self.assertEqual(first["sha256"], second["sha256"])
            self.assertEqual(
                Path(first["checksumFile"]).read_text(encoding="ascii"),
                f"{first['sha256']}  {build_release.DEFAULT_ARCHIVE_NAME}\n",
            )
            self.assertTrue(first["verified"])

            with zipfile.ZipFile(first_zip) as archive:
                self.assertEqual(len(archive.namelist()), first["resourceCount"])
                self.assertEqual(archive.namelist(), sorted(archive.namelist()))
                self.assertIn("boot.json", archive.namelist())
                self.assertIn("CHANGELOG.md", archive.namelist())
                self.assertIn(MVP_PROFILE_PATH, archive.namelist())
                self.assertNotIn("tools/build_release.py", archive.namelist())

    def test_archive_freezes_the_five_node_mvp_without_bulk_ui_promotion(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            with zipfile.ZipFile(report["archive"]) as archive:
                profile = json.loads(archive.read(MVP_PROFILE_PATH))
                catalog_payload = archive.read("story-events.json")
                catalog = json.loads(catalog_payload)
                events = catalog["events"]
                verified_ids = [
                    event["eventId"]
                    for event in events
                    if event["adaptationStatus"] == "verified"
                ]

                self.assertEqual(profile["enabledEventIds"], EXPECTED_MVP_EVENT_IDS)
                self.assertEqual(profile["enabledNodeCount"], len(EXPECTED_MVP_EVENT_IDS))
                self.assertEqual(set(verified_ids), set(EXPECTED_MVP_EVENT_IDS))
                self.assertEqual(len(events), 453)
                self.assertEqual(sum(event["directEntry"] is True for event in events), 448)
                self.assertFalse(profile["scope"]["bulkContractsEnabled"])
                self.assertEqual(
                    archive.read("scripts/CE_StoryCatalog.js"),
                    build_story_catalog.render(catalog, catalog_payload).encode("utf-8"),
                )

                formal_ids = {event["eventId"] for event in events}
                bulk_ids = set()
                story_data = ROOT / "data/story/0.5.10.12"
                contract_ledgers = [story_data / "wave3a-contracts.json"]
                contract_ledgers.extend(story_data.glob("*bulk-contracts.json"))
                for ledger_path in contract_ledgers:
                    ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
                    bulk_ids.update(contract["eventId"] for contract in ledger.get("contracts", []))
                self.assertTrue(bulk_ids, "expected at least one bulk contract fixture")
                self.assertTrue(bulk_ids <= formal_ids)

    def test_verifier_rejects_tampered_archive(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            payload = Path(report["archive"]).read_bytes()
            rebuilt, boot, resources = build_release.build_ce_zip(ROOT)
            self.assertEqual(payload, rebuilt)
            with self.assertRaisesRegex(ValueError, "cannot verify release archive"):
                build_release.verify_release_archive(payload[:-8], ROOT, resources, boot)


if __name__ == "__main__":
    unittest.main()
