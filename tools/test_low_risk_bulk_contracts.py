import json
import unittest
from pathlib import Path

from build_low_risk_bulk_contracts import build, candidates, hold_reason, validate


ROOT = Path(__file__).resolve().parents[1]


class LowRiskBulkContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.artifact = build(cls.worklist)

    def test_every_remaining_low_risk_candidate_is_accounted_for(self):
        validate(self.artifact)
        self.assertEqual(self.artifact["summary"]["candidates"], len(candidates(self.worklist)))
        self.assertEqual(self.artifact["summary"]["candidates"], len(self.artifact["contracts"]) + len(self.artifact["held"]))

    def test_only_observed_static_links_are_admitted(self):
        by_id = {node["eventId"]: node for node in self.worklist["nodes"]}
        for row in self.artifact["contracts"]:
            node = by_id[row["eventId"]]
            recovered = node.get("recoveredSourceLink")
            if recovered:
                self.assertEqual(recovered["count"], 1)
                self.assertEqual(recovered["target"], node["storyStart"])
            else:
                self.assertTrue(node["sourceEvidence"]["naturalSourceResolved"])
                self.assertTrue(node["sourceEvidence"]["directStaticLinkObserved"])
            self.assertEqual(row["promotion"]["targetStatus"], "source-adapted")
            self.assertFalse(row["promotion"]["verified"])
            self.assertEqual(row["remedyContract"]["writes"], [])
            self.assertEqual(set(row["fixtureEvidence"]), {"new", "early", "mid", "late", "coverage"})
        for row in self.artifact["held"]:
            self.assertEqual(hold_reason(by_id[row["eventId"]]), row["reason"])


if __name__ == "__main__":
    unittest.main()
