import json
import subprocess
import tempfile
import unittest
from pathlib import Path

import build_story_catalog


ROOT = Path(__file__).resolve().parents[1]


class StoryCatalogBuilderTests(unittest.TestCase):
    def test_checked_in_catalog_is_current_and_matches_registry(self):
        self.assertEqual(build_story_catalog.main(["--check"]), 0)
        expected = json.loads((ROOT / "story-events.json").read_text(encoding="utf-8"))["events"]
        script = "process.stdout.write(JSON.stringify(require('./scripts/CE_StoryCatalog.js').EVENTS))"
        actual = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT, text=True))
        self.assertEqual(actual, expected)

    def test_check_rejects_stale_output(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "catalog.js"
            output.write_text("stale\n", encoding="utf-8")
            self.assertEqual(build_story_catalog.main(["--output", str(output), "--check"]), 1)

    def test_generator_is_deterministic(self):
        registry, payload = build_story_catalog.load_registry(ROOT / "story-events.json")
        self.assertEqual(
            build_story_catalog.render(registry, payload),
            build_story_catalog.render(registry, payload),
        )

    def test_schema_v2_registry_renders_v2_catalog_and_helpers(self):
        v2_registry = {
            "schemaVersion": 2,
            "gameVersion": "0.5.13.8",
            "events": [
                {
                    "eventId": "dol-0.5.13.8:fishing:pier-whitney",
                    "title": "Fishing Pier Whitney",
                    "titleZhCN": "码头钓鱼 Whitney 互动",
                    "interactionForm": "named-npc",
                    "groupId": "npc:whitney",
                    "groupTitle": "Whitney",
                    "groupTitleZhCN": "Whitney",
                    "tags": ["chastity", "fishing"],
                    "playabilityTier": "L1",
                    "defaultMode": "sandbox",
                    "riskLevel": "R1",
                    "gameVersion": "0.5.13.8",
                    "trigger": {"kind": "passage", "passage": "Fishing Pier Whitney Arrive"},
                    "setup": {"location": "pier", "chastity": {"required": True}},
                    "allowCommit": True,
                },
                {
                    "eventId": "dol-0.5.10.12:dance-studio:dancing-lesson",
                    "title": "Dancing Lesson",
                    "titleZhCN": "舞蹈课",
                    "interactionForm": "occupation-activity",
                    "groupId": "occupation:dance-studio",
                    "groupTitle": "Dance Studio",
                    "groupTitleZhCN": "舞蹈工作室",
                    "tags": ["dance"],
                    "playabilityTier": "L2",
                    "defaultMode": "live",
                    "riskLevel": "R1",
                    "gameVersion": "0.5.10.12",
                    "adapterKey": "CEStoryB1DancingLesson",
                    "trigger": {
                        "kind": "chain",
                        "adapterKey": "CEStoryB1DancingLesson",
                        "entryPassage": "Dance Studio",
                        "storyStart": "Dancing Lesson",
                    },
                    "setup": {},
                    "allowCommit": True,
                },
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            tmp = Path(directory)
            reg_path = tmp / "recipes-v2.json"
            out_path = tmp / "CE_StoryCatalog_v2.js"
            reg_path.write_text(json.dumps(v2_registry, ensure_ascii=False, indent=2), encoding="utf-8")

            self.assertEqual(
                build_story_catalog.main(["--registry", str(reg_path), "--output", str(out_path)]),
                0,
            )
            self.assertEqual(
                build_story_catalog.main(["--registry", str(reg_path), "--output", str(out_path), "--check"]),
                0,
            )

            probe = f"""
const cat = require({json.dumps(str(out_path))});
const bad = [{{ eventId: 'broken', interactionForm: 'bad' }}];
process.stdout.write(JSON.stringify({{
  schemaVersion: cat.SCHEMA_VERSION,
  events: cat.EVENTS,
  counts: cat.counts(),
  hasSeriesProgress: typeof cat.seriesProgress !== 'undefined',
  enabledIds: cat.enabledEvents().map(e => e.eventId),
  formProgress: cat.interactionFormProgress(),
  groupProgress: cat.groupProgress(),
  chastityIds: cat.byTag('chastity').map(e => e.eventId),
  npcIds: cat.byInteractionForm('named-npc').map(e => e.eventId),
  valid: cat.validate(),
  invalid: cat.validate(bad)
}}));
"""
            result = json.loads(subprocess.check_output(["node", "-e", probe], text=True))
            self.assertEqual(result["schemaVersion"], 2)
            self.assertEqual(result["events"], v2_registry["events"])
            self.assertEqual(
                set(result["counts"].keys()),
                {"total", "L1", "L2", "sandbox", "live", "chastity"},
            )
            self.assertFalse(result["hasSeriesProgress"])
            self.assertEqual(result["counts"]["total"], 2)
            self.assertEqual(result["counts"]["L1"], 1)
            self.assertEqual(result["counts"]["L2"], 1)
            self.assertEqual(result["counts"]["sandbox"], 1)
            self.assertEqual(result["counts"]["live"], 1)
            self.assertEqual(result["counts"]["chastity"], 1)
            self.assertEqual(
                result["enabledIds"],
                [
                    "dol-0.5.13.8:fishing:pier-whitney",
                    "dol-0.5.10.12:dance-studio:dancing-lesson",
                ],
            )
            self.assertEqual(result["chastityIds"], ["dol-0.5.13.8:fishing:pier-whitney"])
            self.assertEqual(result["npcIds"], ["dol-0.5.13.8:fishing:pier-whitney"])
            self.assertEqual(len(result["formProgress"]), 2)
            self.assertEqual(len(result["groupProgress"]), 2)
            self.assertTrue(result["valid"]["valid"])
            self.assertFalse(result["invalid"]["valid"])
            self.assertGreater(len(result["invalid"]["errors"]), 0)

    def test_recipes_dir_composes_base_and_sorted_overlays_into_schema_v2(self):
        v1_base = {
            "schemaVersion": 1,
            "gameVersion": "0.5.10.12",
            "events": [
                {
                    "eventId": "dol-0.5.10.12:dance-studio:dancing-lesson",
                    "seriesId": "dol-0.5.10.12:dance-studio-courses",
                    "seriesTitle": "Dance Studio courses",
                    "seriesTitleZhCN": "Dance Studio courses",
                    "seriesCategory": "School, Work and Community Series",
                    "title": "Dancing Lesson",
                    "titleZhCN": "Dancing Lesson",
                    "gameVersion": "0.5.10.12",
                    "entryPassage": "Dance Studio",
                    "storyStart": "Dancing Lesson",
                    "riskLevel": "R1",
                    "importance": "minor",
                    "adaptationStatus": "verified",
                    "adapterKey": "CEStoryB1DancingLesson",
                    "requiresConfirmation": False,
                    "directEntry": False,
                    "requirements": [],
                },
                {
                    "eventId": "dol-0.5.10.12:adult-shop:clerk-job",
                    "seriesId": "dol-0.5.10.12:adult-shop-opening-work-and-backroom",
                    "seriesTitle": "Adult Shop opening, work and backroom",
                    "seriesTitleZhCN": "Adult Shop opening, work and backroom",
                    "seriesCategory": "Town, Shop and Public-Place Series",
                    "title": "Adult Shop clerk job",
                    "titleZhCN": "Adult Shop clerk job",
                    "gameVersion": "0.5.10.12",
                    "entryPassage": "Adult Shop",
                    "storyStart": "Adult Shop Clerk Job",
                    "riskLevel": "R1",
                    "importance": "minor",
                    "adaptationStatus": "source-adapted",
                    "adapterKey": "CEStoryDirectEntry",
                    "requiresConfirmation": False,
                    "directEntry": True,
                    "requirements": [],
                },
            ],
        }
        overlay_01 = [
            {
                "eventId": "dol-0.5.13.8:fishing:pier-whitney",
                "title": "Fishing Pier Whitney",
                "titleZhCN": "码头钓鱼 Whitney",
                "interactionForm": "named-npc",
                "groupId": "npc:whitney",
                "groupTitleZhCN": "Whitney",
                "tags": ["fishing"],
                "playabilityTier": "L1",
                "defaultMode": "sandbox",
                "riskLevel": "R1",
                "gameVersion": "0.5.13.8",
                "trigger": {"kind": "passage", "passage": "Fishing Pier Whitney Arrive"},
                "setup": {"location": "pier"},
                "allowCommit": True,
            }
        ]
        overlay_02 = {
            "events": [
                {
                    "eventId": "dol-0.5.13.8:fishing:pier-whitney",
                    "tags": ["fishing", "chastity"],
                    "playabilityTier": "L2",
                },
                {
                    "eventId": "dol-0.5.10.12:adult-shop:clerk-job",
                    "tags": ["chastity"],
                },
            ]
        }

        with tempfile.TemporaryDirectory() as directory:
            tmp = Path(directory)
            base_path = tmp / "base.json"
            recipes_dir = tmp / "recipes"
            recipes_dir.mkdir()
            out_path = tmp / "CE_StoryCatalog.js"

            base_path.write_text(json.dumps(v1_base, ensure_ascii=False, indent=2), encoding="utf-8")
            (recipes_dir / "01-l1.json").write_text(json.dumps(overlay_01, ensure_ascii=False), encoding="utf-8")
            (recipes_dir / "02-l2-override.json").write_text(json.dumps(overlay_02, ensure_ascii=False), encoding="utf-8")

            self.assertEqual(
                build_story_catalog.main([
                    "--registry", str(base_path),
                    "--recipes-dir", str(recipes_dir),
                    "--output", str(out_path),
                ]),
                0,
            )
            self.assertEqual(
                build_story_catalog.main([
                    "--registry", str(base_path),
                    "--recipes-dir", str(recipes_dir),
                    "--output", str(out_path),
                    "--check",
                ]),
                0,
            )

            probe = f"""
const cat = require({json.dumps(str(out_path))});
process.stdout.write(JSON.stringify({{
  schemaVersion: cat.SCHEMA_VERSION,
  counts: cat.counts(),
  byId: Object.fromEntries(cat.EVENTS.map(e => [e.eventId, e])),
  valid: cat.validate()
}}));
"""
            result = json.loads(subprocess.check_output(["node", "-e", probe], text=True))
            self.assertEqual(result["schemaVersion"], 2)
            self.assertTrue(result["valid"]["valid"])
            self.assertEqual(result["counts"]["total"], 3)
            self.assertEqual(result["counts"]["L2"], 2)
            self.assertEqual(result["counts"]["L1"], 1)
            self.assertEqual(result["counts"]["chastity"], 2)

            dancing = result["byId"]["dol-0.5.10.12:dance-studio:dancing-lesson"]
            self.assertEqual(dancing["playabilityTier"], "L2")
            self.assertEqual(dancing["trigger"]["kind"], "chain")
            self.assertEqual(dancing["trigger"]["adapterKey"], "CEStoryB1DancingLesson")

            whitney = result["byId"]["dol-0.5.13.8:fishing:pier-whitney"]
            self.assertEqual(whitney["playabilityTier"], "L2")
            self.assertEqual(whitney["tags"], ["fishing", "chastity"])

            clerk = result["byId"]["dol-0.5.10.12:adult-shop:clerk-job"]
            self.assertEqual(clerk["interactionForm"], "occupation-activity")
            self.assertEqual(clerk["tags"], ["chastity"])

            with self.assertRaises(ValueError):
                build_story_catalog.compose_catalog(v1_base, tmp / "does-not-exist")

    def test_l2_overrides_map_deep_merges_setup_rejects_ambient_fillers_and_exposes_tier_counts(self):
        base = {
            "schemaVersion": 2,
            "gameVersion": "0.5.13.8",
            "events": [
                {
                    "eventId": "dol-0.5.13.8:fishing:pier-wait",
                    "title": "Fishing Pier Wait",
                    "titleZhCN": "码头垂钓",
                    "interactionForm": "occupation-activity",
                    "groupId": "occupation:fishing",
                    "groupTitle": "Fishing",
                    "groupTitleZhCN": "钓鱼",
                    "tags": ["fishing", "贞操带"],
                    "playabilityTier": "L1",
                    "defaultMode": "live",
                    "riskLevel": "R0",
                    "gameVersion": "0.5.13.8",
                    "trigger": {"kind": "passage", "passage": "Fishing Pier Wait"},
                    "setup": {"location": "pier", "chastity": {"required": False}},
                    "allowCommit": True,
                }
            ],
        }
        l2_overlay = {
            "overrides": {
                "dol-0.5.13.8:fishing:pier-wait": {
                    "playabilityTier": "L2",
                    "setup": {"items": {"fishingRod": True}},
                }
            },
            "events": [
                {
                    "eventId": "dol-0.5.13.8:fishing:bait-shop",
                    "title": "Bait Shop",
                    "titleZhCN": "渔具店",
                    "interactionForm": "occupation-activity",
                    "groupId": "occupation:fishing",
                    "groupTitle": "Fishing",
                    "groupTitleZhCN": "钓鱼",
                    "tags": ["fishing"],
                    "playabilityTier": "L2",
                    "defaultMode": "live",
                    "riskLevel": "R0",
                    "gameVersion": "0.5.13.8",
                    "trigger": {"kind": "passage", "passage": "Bait Shop"},
                    "setup": {"location": "baitshop"},
                    "allowCommit": True,
                }
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            tmp = Path(directory)
            base_path = tmp / "base.json"
            recipes_dir = tmp / "recipes"
            recipes_dir.mkdir()
            reg_out = tmp / "story-events.json"
            js_out = tmp / "CE_StoryCatalog.js"
            base_path.write_text(json.dumps(base, ensure_ascii=False, indent=2), encoding="utf-8")
            (recipes_dir / "l2-fishing.json").write_text(json.dumps(l2_overlay, ensure_ascii=False, indent=2), encoding="utf-8")

            self.assertEqual(
                build_story_catalog.main([
                    "--registry", str(base_path),
                    "--recipes-dir", str(recipes_dir),
                    "--registry-out", str(reg_out),
                    "--output", str(js_out),
                ]),
                0,
            )
            self.assertEqual(
                build_story_catalog.main([
                    "--registry", str(base_path),
                    "--recipes-dir", str(recipes_dir),
                    "--registry-out", str(reg_out),
                    "--output", str(js_out),
                    "--check",
                ]),
                0,
            )

            composed = json.loads(reg_out.read_text(encoding="utf-8"))
            self.assertEqual(composed["schemaVersion"], 2)
            self.assertEqual(composed["gameVersion"], "0.5.13.8")
            pier = next(e for e in composed["events"] if e["eventId"] == "dol-0.5.13.8:fishing:pier-wait")
            self.assertEqual(pier["playabilityTier"], "L2")
            self.assertEqual(pier["setup"], {"location": "pier", "chastity": {"required": False}, "items": {"fishingRod": True}})

            probe = f"""
const cat = require({json.dumps(str(js_out))});
process.stdout.write(JSON.stringify({{
  tierCounts: cat.tierCounts(),
  counts: cat.counts(),
  valid: cat.validate()
}}));
"""
            node_res = json.loads(subprocess.check_output(["node", "-e", probe], text=True))
            self.assertEqual(node_res["tierCounts"], {"L1": 0, "L2": 2, "total": 2})
            self.assertEqual(node_res["counts"]["L2"], 2)
            self.assertTrue(node_res["valid"]["valid"])

            # Reject non-chastity eventAmbient fillers
            (recipes_dir / "bad-ambient.json").write_text(json.dumps([{
                "eventId": "dol-0.5.13.8:bad:ambient-filler",
                "title": "Rain Anywhere",
                "titleZhCN": "雨天闲逛",
                "interactionForm": "time-weather-festival",
                "groupId": "weather:ambient",
                "tags": ["ambient"],
                "playabilityTier": "L1",
                "defaultMode": "live",
                "riskLevel": "R0",
                "gameVersion": "0.5.13.8",
                "trigger": {"kind": "pool-pin", "pool": "eventAmbient", "poolEventId": "rain_anywhere_1"},
                "setup": {},
                "allowCommit": True,
            }], ensure_ascii=False), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "eventAmbient"):
                build_story_catalog.compose_catalog(base, recipes_dir)

    def test_legacy_l2_recipe_file_preserves_all_nine_mature_adapters(self):
        legacy_path = ROOT / "data/story/0.5.13.8/recipes/legacy-l2.json"
        self.assertTrue(legacy_path.is_file(), f"missing {legacy_path}")
        payload = json.loads(legacy_path.read_text(encoding="utf-8"))
        events = payload.get("events", [])
        self.assertEqual(len(events), 9)
        by_id = {event["eventId"]: event for event in events}
        self.assertEqual(set(by_id), set(build_story_catalog.LEGACY_L2_ADAPTERS))
        for event_id, expected in build_story_catalog.LEGACY_L2_ADAPTERS.items():
            row = by_id[event_id]
            self.assertEqual(row["playabilityTier"], "L2")
            self.assertEqual(row["adapterKey"], expected["adapterKey"])
            self.assertEqual(row["trigger"]["kind"], "chain")
            self.assertEqual(row["trigger"]["adapterKey"], expected["adapterKey"])

    def test_allow_commit_and_verification_mode_normalization_invariants(self):
        omitted = build_story_catalog.normalize_v2_recipe({
            "eventId": "dol-0.5.13.8:test:omitted",
            "title": "Omitted",
            "interactionForm": "storyline",
            "groupId": "story:test",
            "tags": [],
            "playabilityTier": "L1",
            "defaultMode": "live",
            "riskLevel": "R0",
            "trigger": {"kind": "passage", "passage": "School Courtyard"},
            "setup": {},
        })
        self.assertIs(omitted["allowCommit"], False)
        self.assertNotIn("verificationMode", omitted)

        captivity_forced = build_story_catalog.normalize_v2_recipe({
            "eventId": "dol-0.5.13.8:test:cap-l2",
            "title": "Captivity L2",
            "interactionForm": "captivity-ending",
            "groupId": "captivity:mines",
            "tags": ["mines"],
            "playabilityTier": "L2",
            "defaultMode": "sandbox",
            "riskLevel": "R0",
            "trigger": {"kind": "passage", "passage": "Mine Intro"},
            "setup": {},
            "allowCommit": True,
        })
        self.assertIs(captivity_forced["allowCommit"], False)
        self.assertEqual(captivity_forced["verificationMode"], "simulated-host")

        bad_errors = build_story_catalog.validate_v2_events([{**captivity_forced, "allowCommit": True, "verificationMode": "bad"}])
        self.assertTrue(any("allowCommit" in err for err in bad_errors))
        self.assertTrue(any("verificationMode" in err for err in bad_errors))

    def test_rendered_catalog_uses_compact_json_parse_without_deep_freeze(self):
        tricky_events = [
            {
                "eventId": "dol-0.5.13.8:test:tricky",
                "title": "O'Reilly \"Quote\" \\ <script> & \u2028\u2029",
                "titleZhCN": "特殊字符测试 ' \\ </script>",
                "interactionForm": "storyline",
                "groupId": "story:test",
                "tags": ["chastity"],
                "playabilityTier": "L1",
                "defaultMode": "live",
                "riskLevel": "R0",
                "trigger": {"kind": "passage", "passage": "Robin's Room"},
                "setup": {"variables": {"note": "line1\nline2\t'ok'"}},
                "allowCommit": False,
            }
        ]
        registry = {"schemaVersion": 2, "gameVersion": "0.5.13.8", "events": tricky_events}
        payload = build_story_catalog.serialize_registry(registry)
        rendered = build_story_catalog.render(registry, payload)

        self.assertNotIn("deepFreeze", rendered)
        self.assertIn("Object.freeze(JSON.parse(", rendered)
        meta = build_story_catalog.extract_runtime_catalog_metadata(rendered)
        self.assertEqual(meta["schemaVersion"], 2)
        self.assertEqual(meta["events"], tricky_events)

        with tempfile.TemporaryDirectory() as directory:
            out_path = Path(directory) / "CE_StoryCatalog.js"
            out_path.write_text(rendered, encoding="utf-8")
            probe = f"""
const cat = require({json.dumps(str(out_path))});
process.stdout.write(JSON.stringify({{
  events: cat.EVENTS,
  arrayFrozen: Object.isFrozen(cat.EVENTS),
  entryFrozen: Object.isFrozen(cat.EVENTS[0]),
}}));
"""
            res = json.loads(subprocess.check_output(["node", "-e", probe], text=True))
            self.assertEqual(res["events"], tricky_events)
            self.assertTrue(res["arrayFrozen"])
            self.assertFalse(res["entryFrozen"])

    def test_checked_in_catalog_is_compact_without_deep_freeze(self):
        catalog_path = ROOT / "scripts/CE_StoryCatalog.js"
        text = catalog_path.read_text(encoding="utf-8")
        self.assertLess(len(text.encode("utf-8")), 2_000_000)
        self.assertNotIn("deepFreeze", text)
        self.assertIn("Object.freeze(JSON.parse(", text)
        meta = build_story_catalog.extract_runtime_catalog_metadata(text)
        self.assertEqual(len(meta["events"]), 1979)


if __name__ == "__main__":
    unittest.main()
