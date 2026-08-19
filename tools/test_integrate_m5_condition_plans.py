import json
import unittest
from collections import Counter
from pathlib import Path

from integrate_m5_condition_plans import PLAN_FIELDS, flatten, integrate


ROOT = Path(__file__).resolve().parents[1]


class IntegrateM5ConditionPlansTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = ROOT / "data/story/0.5.10.12"
        cls.paths = sorted(data.glob("m5-condition-plan*.json"))
        cls.paths = [p for p in cls.paths if p.name != "m5-condition-plan-index.json"]
        cls.paths += sorted((data / "m5-adaptation-plans").glob("*.json"))
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.profile = json.loads((data / "mvp-release-profile.json").read_text())
        cls.enabled_ids = set(cls.profile["enabledEventIds"])

    def test_plans_cover_the_frozen_worklist(self):
        plans, _ = flatten(self.paths)
        result = integrate(self.worklist, plans)
        self.assertEqual(len(plans), 454)
        self.assertEqual(len(result["nodes"]), 453)
        self.assertEqual(len({n["eventId"] for n in result["nodes"]}), 453)

    def test_every_node_has_the_m5_contract_with_only_mvp_verification(self):
        plans, _ = flatten(self.paths)
        result = integrate(self.worklist, plans)
        for node in result["nodes"]:
            self.assertTrue(all(field in node for field in PLAN_FIELDS), node["eventId"])
            self.assertEqual(node["m5PlanStatus"], "complete-with-explicit-blockers")
            self.assertIs(node.get("verified"), node["eventId"] in self.enabled_ids)

    def test_runtime_status_distribution_is_not_falsely_promoted(self):
        plans, _ = flatten(self.paths)
        result = integrate(self.worklist, plans)
        before = Counter(node["adaptationStatus"] for node in self.worklist["nodes"])
        after = Counter(node["adaptationStatus"] for node in result["nodes"])
        self.assertEqual(after, before)
        self.assertEqual(after["verified"], len(self.enabled_ids))
        self.assertEqual(
            {node["eventId"] for node in result["nodes"] if node["adaptationStatus"] == "verified"},
            self.enabled_ids,
        )


if __name__ == "__main__":
    unittest.main()
