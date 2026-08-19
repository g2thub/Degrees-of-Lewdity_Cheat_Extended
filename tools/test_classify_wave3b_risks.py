import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from classify_wave3b_risks import (
    CLASSIFICATION_BLOCKER,
    DEFAULT_WORKLIST,
    classify,
    is_wave3b_node,
    mismatches,
    update,
)


class Wave3BRiskClassifierTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads(DEFAULT_WORKLIST.read_text(encoding="utf-8"))
        cls.targets = [node for node in cls.data["nodes"] if is_wave3b_node(node)]

    def test_target_cohort_and_distribution_are_stable(self):
        distribution = {risk: sum(classify(node) == risk for node in self.targets)
                        for risk in ("R0", "R1", "R2", "R3")}
        self.assertEqual(len(self.targets), sum(distribution.values()))
        self.assertEqual(distribution, {"R0": 0, "R1": 4, "R2": 46, "R3": 9})

    def test_committed_worklist_matches_classifier(self):
        self.assertEqual(mismatches(self.data), [])
        self.assertTrue(all(CLASSIFICATION_BLOCKER not in node["blockers"]
                            for node in self.targets))

    def test_update_does_not_promote_or_verify_nodes(self):
        data = copy.deepcopy(self.data)
        before = {node["eventId"]: (node["adaptationStatus"], node["verified"])
                  for node in data["nodes"]}
        distribution, touched = update(data)
        self.assertEqual(touched, len(self.targets))
        self.assertEqual(dict(distribution), {"R1": 4, "R2": 46, "R3": 9})
        after = {node["eventId"]: (node["adaptationStatus"], node["verified"])
                 for node in data["nodes"]}
        self.assertEqual(after, before)


if __name__ == "__main__":
    unittest.main()
