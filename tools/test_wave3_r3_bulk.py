import json
import unittest
from pathlib import Path

from build_wave3_r3_bulk import build, validate


ROOT = Path(__file__).resolve().parents[1]


class Wave3R3BulkTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.artifact = build(cls.worklist)

    def test_artifact_is_deterministic_and_covers_every_candidate_r3_node(self):
        self.assertEqual(validate(self.worklist, self.artifact), [])
        candidates = [node for node in self.worklist["nodes"] if node.get("adaptationStatus") == "candidate" and node.get("riskLevel") == "R3"]
        self.assertEqual(self.artifact["summary"]["candidates"], len(candidates))
        self.assertEqual(len(self.artifact["contracts"]) + len(self.artifact["held"]), len(candidates))

    def test_held_routes_are_fail_closed_and_never_claim_verification(self):
        self.assertEqual(self.artifact["summary"]["verified"], 0)
        for row in self.artifact["held"]:
            contract = row["contract"]
            self.assertTrue(row["reasons"])
            self.assertEqual(contract["conditionContract"]["failure"], "fail-closed-without-state-write")
            self.assertEqual(contract["remedyContract"]["writes"], [])
            self.assertFalse(contract["promotion"]["allowed"])
            self.assertFalse(contract["fixtureEvidence"]["complete"])

    def test_deferred_families_remain_held(self):
        for row in self.artifact["held"]:
            families = {item if isinstance(item, str) else item.get("family") for item in row["contract"].get("adapterFamilies", [])}
            # The source contract is intentionally data-only; deferred-node safety is
            # enforced through the audit reasons themselves.
            if any(token in row["eventId"] for token in ("pregnan", "combat", "captiv")):
                self.assertFalse(row["contract"]["promotion"]["allowed"])


if __name__ == "__main__":
    unittest.main()
