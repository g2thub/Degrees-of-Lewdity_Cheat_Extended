import json
import unittest
from pathlib import Path

from build_wave3a_contracts import build, hold_reason, validate


ROOT = Path(__file__).resolve().parents[1]


class BuildWave3AContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.artifact = build(cls.worklist)

    def test_every_wave3a_node_is_ready_or_held_after_integration(self):
        validate(self.artifact)
        candidates = [
            node for node in self.worklist["nodes"]
            if node.get("riskLevel") in {"R0", "R1"}
            and (node.get("adaptationStatus") == "candidate" or node.get("wave3AIntegration"))
        ]
        self.assertEqual(self.artifact["summary"]["candidates"], len(candidates))
        self.assertGreater(self.artifact["summary"]["integrationReady"], 0)
        self.assertEqual(self.artifact["summary"]["held"], len(candidates) - self.artifact["summary"]["integrationReady"])

    def test_ready_contracts_are_no_write_fail_closed_routes(self):
        for row in self.artifact["contracts"]:
            self.assertEqual(row["triggerStrategy"], "unique-native-source-link")
            self.assertEqual(row["conditionContract"]["failure"], "fail-closed-without-state-write")
            self.assertEqual(row["remedyContract"]["allowedPaths"], [])
            self.assertEqual(row["remedyContract"]["writes"], [])
            self.assertFalse(row["promotion"]["verified"])
            self.assertGreater(len(row["sourceFingerprints"]), 0, row["eventId"])

    def test_deferred_and_dynamic_routes_remain_held(self):
        nodes = {node["eventId"]: node for node in self.worklist["nodes"]}
        expected = {}
        for row in self.artifact["held"]:
            self.assertEqual(hold_reason(nodes[row["eventId"]]), row["reason"])
            expected[row["reason"]] = expected.get(row["reason"], 0) + 1
        self.assertEqual(self.artifact["summary"]["heldReasons"], expected)


if __name__ == "__main__":
    unittest.main()
