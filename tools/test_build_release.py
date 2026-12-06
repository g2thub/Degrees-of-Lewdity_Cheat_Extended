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
                names = set(archive.namelist())
                self.assertEqual(len(archive.namelist()), first["resourceCount"])
                self.assertEqual(archive.namelist(), sorted(archive.namelist()))
                self.assertIn("boot.json", names)
                self.assertIn("CHANGELOG.md", names)
                self.assertIn("scripts/CE_StoryCatalog.js", names)
                self.assertNotIn("story-events.json", names)
                self.assertNotIn(RELEASE_PROFILE_PATH, names)
                self.assertNotIn(MVP_PROFILE_PATH, names)
                self.assertNotIn("tools/build_release.py", names)

    def test_archive_ships_slimmed_manifest_and_compact_runtime_catalog(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            profile = json.loads((ROOT / RELEASE_PROFILE_PATH).read_text(encoding="utf-8"))
            mvp_profile = json.loads((ROOT / MVP_PROFILE_PATH).read_text(encoding="utf-8"))
            catalog_payload = (ROOT / "story-events.json").read_bytes()
            catalog = json.loads(catalog_payload)

            with zipfile.ZipFile(report["archive"]) as archive:
                names = set(archive.namelist())
                for forbidden in (
                    "story-events.json",
                    RELEASE_PROFILE_PATH,
                    MVP_PROFILE_PATH,
                    "scripts/CE_getTargetWarmth2.js",
                    "game/CE_test_widget.twee",
                    "game/CE_featUnlocker.twee",
                    "scripts/CE_StoryDirectEntryAdapter.js",
                    "scripts/CE_StoryNativeLinkRegistry.js",
                    "scripts/CE_StoryCombatAdapter.js",
                ):
                    self.assertNotIn(forbidden, names)
                for kept_l2 in (
                    "scripts/CE_StoryAdapter_B1_DancingLesson.js",
                    "scripts/CE_StoryAdapter_D1_HeelLesson.js",
                    "scripts/CE_StoryAdapter_B2_YogaClass.js",
                    "scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js",
                    "scripts/CE_StoryAdapter_D2_StallRent.js",
                    "scripts/CE_StoryAdapter_W2MathsProject.js",
                    "scripts/CE_StoryMineAdapter.js",
                ):
                    self.assertIn(kept_l2, names)

                runtime_js_bytes = archive.read("scripts/CE_StoryCatalog.js")
                runtime_js = runtime_js_bytes.decode("utf-8")
                self.assertLess(len(runtime_js_bytes), 2_000_000)
                meta = build_story_catalog.extract_runtime_catalog_metadata(runtime_js)
                self.assertFalse(meta["hasDeepFreeze"])
                self.assertEqual(meta["schemaVersion"], 2)
                events = meta["events"]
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
                self.assertEqual(len(events), profile["scope"]["expectedCatalogEvents"])
                self.assertEqual(profile["e2ePolicy"], "enabled")
                self.assertEqual(build_story_catalog.validate_v2_events(events), [])
                self.assertEqual(
                    {event["interactionForm"] for event in events},
                    set(profile["requiredInteractionForms"]),
                )
                self.assertEqual(events, catalog["events"])
                self.assertEqual(
                    runtime_js_bytes,
                    build_story_catalog.render(catalog, catalog_payload).encode("utf-8"),
                )

    def test_verifier_rejects_tampered_or_unslimmed_archive(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            payload = Path(report["archive"]).read_bytes()
            rebuilt, boot, resources = build_release.build_ce_zip(ROOT)
            self.assertEqual(payload, rebuilt)
            with self.assertRaisesRegex(ValueError, "cannot verify release archive"):
                build_release.verify_release_archive(payload[:-8], ROOT, resources, boot)

            with tempfile.TemporaryDirectory() as bad_dir:
                bad_root = Path(bad_dir)
                (bad_root / "story-events.json").write_text("{}", encoding="utf-8")
                (bad_root / "boot.json").write_text(
                    json.dumps({"name": "CE", "version": "1", "additionFile": ["story-events.json"]}),
                    encoding="utf-8",
                )
                bad_payload, bad_boot, bad_resources = build_release.build_ce_zip(bad_root)
                with self.assertRaisesRegex(ValueError, "forbidden"):
                    build_release.verify_release_archive(bad_payload, bad_root, bad_resources, bad_boot)


if __name__ == "__main__":
    unittest.main()
