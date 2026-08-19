import unittest
from pathlib import Path

from validate_wave3_execution import load, validate


ROOT = Path(__file__).resolve().parents[1]


class Wave3ExecutionTests(unittest.TestCase):
    def test_ledgers_cover_risk_buckets_without_promotion(self):
        result = validate(
            load(ROOT / "data/story-node-worklist-0.5.10.12.json"),
            load(ROOT / "data/story/0.5.10.12/wave3-readiness-evidence.json"),
            load(ROOT / "data/story/0.5.10.12/wave3a-contracts.json"),
            load(ROOT / "data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json"),
            load(ROOT / "data/story/0.5.10.12/wave3cd-admission.json"),
        )
        self.assertEqual(result["status"], "valid")
        self.assertEqual(result["wave3A"], {"candidates": 114, "integrationReady": 105, "held": 9, "verified": 5})
        self.assertEqual(result["wave3CD"]["candidates"], 329)


if __name__ == "__main__":
    unittest.main()
