#!/usr/bin/env python3
"""Regression tests for Wave 3A worklist integration."""

import copy
import json
import unittest
from pathlib import Path

from integrate_wave3a_contracts import integrate


ROOT = Path(__file__).resolve().parents[1]


class IntegrateWave3AContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.contracts = json.loads((ROOT / "data/story/0.5.10.12/wave3a-contracts.json").read_text())

    def test_contracts_integrate_without_verification_or_writes(self):
        result = integrate(copy.deepcopy(self.worklist), self.contracts)
        by_id = {node["eventId"]: node for node in result["nodes"]}
        for contract in self.contracts["contracts"]:
            node = by_id[contract["eventId"]]
            self.assertEqual(node["adaptationStatus"], "source-adapted")
            self.assertFalse(node["verified"])
            self.assertEqual(node["wave3AIntegration"]["writes"], 0)

    def test_rejects_contract_with_writes(self):
        contracts = copy.deepcopy(self.contracts)
        contracts["contracts"][0]["remedyContract"]["writes"].append({"path": "V.money"})
        with self.assertRaisesRegex(ValueError, "writes state"):
            integrate(copy.deepcopy(self.worklist), contracts)


if __name__ == "__main__":
    unittest.main()
