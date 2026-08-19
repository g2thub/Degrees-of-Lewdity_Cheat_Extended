#!/usr/bin/env python3
"""Regression tests for Wave 3C worklist integration."""

import copy
import json
import unittest
from pathlib import Path

from integrate_wave3c_contracts import integrate


ROOT = Path(__file__).resolve().parents[1]


def sample_contract(event_id="dol-0.5.10.12:asylum-and-asylum-cell-route:asylum-intro", **overrides):
    contract = {
        "eventId": event_id,
        "riskLevel": "R2",
        "entryPassage": "Hospital Bed Examination",
        "storyStart": "Asylum Intro",
        "sourceFingerprints": ["a" * 64, "b" * 64],
        "nativeLink": {"observed": True, "count": 1},
        "confirmation": {"required": True, "failClosedWithoutAccept": True},
        "remedyContract": {"mode": "already-satisfied-or-native-link-only", "allowedPaths": [], "writes": [], "inventedState": False},
        "rollbackContract": {
            "adapterWrites": 0,
            "recoveryPolicy": "history-first",
            "cleanup": ["remove-runtime-lifecycle-hooks", "clear-launch-watchdog", "clear-pending-transaction"],
        },
        "promotion": {"status": "integration-ready", "verified": False, "sourceAdaptedRecommended": True},
        "retainedBlockers": ["r2-explicit-confirmation-required", "per-node-native-cleanup-proof-required"],
    }
    contract.update(overrides)
    return contract


class IntegrateWave3CContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())

    def test_ready_unique_link_integrates_without_verification(self):
        packet = {"contracts": [sample_contract()]}
        result = integrate(copy.deepcopy(self.worklist), packet)
        node = next(item for item in result["nodes"] if item["eventId"] == packet["contracts"][0]["eventId"])
        self.assertEqual(node["adaptationStatus"], "source-adapted")
        self.assertFalse(node["verified"])
        self.assertEqual(node["wave3CIntegration"]["writes"], 0)
        self.assertIn("r2-explicit-confirmation-required", node["blockers"])
        self.assertIn("per-node-native-cleanup-proof-required", node["blockers"])

    def test_held_or_ambiguous_contract_is_not_promoted(self):
        packet = {"contracts": [sample_contract(
            eventId="dol-0.5.10.12:asylum-and-asylum-cell-route:asylum-button-press",
            nativeLink={"observed": False, "count": 2},
            promotion={"status": "held", "verified": False, "sourceAdaptedRecommended": False},
            retainedBlockers=["native-link-ambiguous"],
        )]}
        result = integrate(copy.deepcopy(self.worklist), packet)
        node = next(item for item in result["nodes"] if item["eventId"] == packet["contracts"][0]["eventId"])
        self.assertEqual(node["adaptationStatus"], "candidate")
        self.assertNotIn("wave3CIntegration", node)

    def test_rejects_contract_with_writes(self):
        packet = {"contracts": [sample_contract()]}
        packet["contracts"][0]["remedyContract"]["writes"].append({"path": "V.money"})
        with self.assertRaisesRegex(ValueError, "writes state"):
            integrate(copy.deepcopy(self.worklist), packet)

    def test_rejects_verified_claim(self):
        packet = {"contracts": [sample_contract(promotion={"status": "integration-ready", "verified": True, "sourceAdaptedRecommended": True})]}
        with self.assertRaisesRegex(ValueError, "falsely verifies"):
            integrate(copy.deepcopy(self.worklist), packet)


if __name__ == "__main__":
    unittest.main()
