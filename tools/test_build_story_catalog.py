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




if __name__ == "__main__":
    unittest.main()
