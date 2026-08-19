import copy
import json
import unittest
from pathlib import Path

from integrate_story_m4_worklist import integrate, update_catalog


ROOT = Path(__file__).resolve().parents[1]


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


class IntegrateStoryM4WorklistTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load("data/story-series-catalog-0.5.10.12.json")
        cls.worklist = load("data/story-node-worklist-0.5.10.12.json")
        cls.profile = load("data/story/0.5.10.12/mvp-release-profile.json")
        cls.enabled_ids = set(cls.profile["enabledEventIds"])
        paths = sorted((ROOT / "data/story/0.5.10.12").glob("*semantic-review*.json"))
        paths += sorted((ROOT / "data/story/0.5.10.12/m4-semantic-reviews").glob("*.json"))
        cls.reviews = [json.loads(path.read_text(encoding="utf-8")) for path in paths]

    def test_integrates_all_nodes_and_preserves_existing_definitions(self):
        result = integrate(self.catalog, self.worklist, self.reviews)
        self.assertEqual(len(result["nodes"]), 453)
        old = {node["eventId"]: node for node in self.worklist["nodes"]}
        new = {node["eventId"]: node for node in result["nodes"]}
        for event_id, node in old.items():
            if node["adaptationStatus"] in {"source-adapted", "verified"}:
                self.assertEqual(new[event_id], node)
        self.assertEqual(len(set(new)), 453)
        self.assertEqual(
            {node["eventId"] for node in result["nodes"] if node["verified"] is True},
            self.enabled_ids,
        )

    def test_candidate_contract_is_uniform(self):
        result = integrate(self.catalog, self.worklist, self.reviews)
        candidates = [node for node in result["nodes"] if node["adaptationStatus"] == "candidate"]
        self.assertTrue(candidates)
        self.assertEqual({node["owner"] for node in candidates}, {"M4 semantic review"})
        self.assertEqual({node["nextAction"] for node in candidates}, {"inventory enclosing conditions and immediate bootstrap state before condition planning"})
        self.assertEqual({tuple(node["blockers"]) for node in candidates}, {("condition-inventory-pending",)})

    def test_catalog_partition_status_is_all_series(self):
        result = update_catalog(copy.deepcopy(self.catalog))
        self.assertEqual(len(result["series"]), 99)
        self.assertEqual({row["status"] for row in result["series"]}, {"partitioned"})

    def test_every_node_has_dispatch_fields(self):
        result = integrate(self.catalog, self.worklist, self.reviews)
        self.assertTrue(all(node.get("owner") and node.get("nextAction") for node in result["nodes"]))
        self.assertTrue(all(
            node.get("blockers") or node.get("adaptationStatus") in {"source-adapted", "verified"}
            for node in result["nodes"]
        ))


if __name__ == "__main__":
    unittest.main()
