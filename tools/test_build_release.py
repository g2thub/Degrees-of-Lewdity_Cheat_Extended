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
RELEASE_PROFILE_PATH = "data/story/0.5.13.8/release-profile.json"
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
                self.assertIn(RELEASE_PROFILE_PATH, archive.namelist())
                self.assertIn(MVP_PROFILE_PATH, archive.namelist())
                self.assertNotIn("tools/build_release.py", archive.namelist())

    def test_archive_ships_schema_v2_catalog_and_release_profiles(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            with zipfile.ZipFile(report["archive"]) as archive:
                profile = json.loads(archive.read(RELEASE_PROFILE_PATH))
                mvp_profile = json.loads(archive.read(MVP_PROFILE_PATH))
                catalog_payload = archive.read("story-events.json")
                catalog = json.loads(catalog_payload)
                events = catalog["events"]
                l2_ids = {
                    event["eventId"]
                    for event in events
                    if event.get("playabilityTier") == "L2"
                }

                self.assertEqual(catalog["schemaVersion"], 2)
                self.assertEqual(catalog["gameVersion"], "0.5.13.8")
                self.assertEqual(profile["schemaVersion"], 2)
                self.assertEqual(profile["gameVersion"], "0.5.13.8")
                self.assertEqual(mvp_profile["enabledEventIds"], EXPECTED_MVP_EVENT_IDS)
                self.assertTrue(set(profile["legacyL2EventIds"]) <= l2_ids)
                self.assertTrue(set(EXPECTED_MVP_EVENT_IDS) <= l2_ids)
                self.assertGreaterEqual(len(events), profile["scope"]["minCuratedEvents"])
                self.assertLessEqual(len(events), profile["scope"]["maxCuratedEvents"])
                self.assertEqual(build_story_catalog.validate_v2_events(events), [])
                self.assertEqual(
                    {event["interactionForm"] for event in events},
                    set(profile["requiredInteractionForms"]),
                )
                self.assertEqual(
                    archive.read("scripts/CE_StoryCatalog.js"),
                    build_story_catalog.render(catalog, catalog_payload).encode("utf-8"),
                )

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
