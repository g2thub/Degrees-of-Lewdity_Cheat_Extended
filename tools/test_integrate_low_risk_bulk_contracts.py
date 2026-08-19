#!/usr/bin/env python3
"""Regression tests for low-risk bulk worklist integration."""

import copy
import json
import unittest
from pathlib import Path

from integrate_low_risk_bulk_contracts import integrate


ROOT = Path(__file__).resolve().parents[1]


class IntegrateLowRiskBulkContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.contracts = json.loads((ROOT / "data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json").read_text())

    def test_contracts_integrate_without_verification_or_writes(self):
        result = integrate(copy.deepcopy(self.worklist), self.contracts)
        by_id = {node["eventId"]: node for node in result["nodes"]}
        for contract in self.contracts["contracts"]:
            node = by_id[contract["eventId"]]
            self.assertEqual(node["adaptationStatus"], "source-adapted")
            self.assertFalse(node["verified"])
            self.assertEqual(node["wave3LowRiskBulkIntegration"]["writes"], 0)
            self.assertEqual(node["blockers"], contract["originalBlockers"])

    def test_rejects_contract_with_writes(self):
        contracts = copy.deepcopy(self.contracts)
        contracts["contracts"][0]["remedyContract"]["writes"].append({"path": "V.money"})
        with self.assertRaisesRegex(ValueError, "writes state"):
            integrate(copy.deepcopy(self.worklist), contracts)


if __name__ == "__main__":
    unittest.main()
