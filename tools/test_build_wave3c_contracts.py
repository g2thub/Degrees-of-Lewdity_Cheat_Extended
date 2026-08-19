#!/usr/bin/env python3
"""Regression tests for generated Wave 3C R2 contracts."""

import json
import unittest
from pathlib import Path

from build_wave3c_contracts import build


ROOT = Path(__file__).resolve().parents[1]


class BuildWave3CContractsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.eligibility = json.loads((ROOT / "data/story/0.5.10.12/wave3-r2-native-link-eligibility.json").read_text())
        cls.artifact = build(cls.worklist, cls.eligibility)

    def test_covers_all_24_admitted_rows_without_verification(self):
        self.assertEqual(self.artifact["summary"]["admitted"], 24)
        self.assertEqual(self.artifact["summary"]["integrationReady"], 22)
        self.assertEqual(self.artifact["summary"]["held"], 2)
        self.assertEqual(self.artifact["summary"]["verified"], 0)
        self.assertTrue(all(row["promotion"]["verified"] is False for row in self.artifact["contracts"]))

    def test_ready_contracts_are_confirmation_gated_and_write_free(self):
        ready = [row for row in self.artifact["contracts"] if row["promotion"]["sourceAdaptedRecommended"]]
        self.assertEqual(len(ready), 22)
        for row in ready:
            self.assertEqual(row["nativeLink"]["count"], 1)
            self.assertTrue(row["confirmation"]["required"])
            self.assertEqual(row["remedyContract"]["writes"], [])
            self.assertEqual(len(row["sourceFingerprints"]), 2)

    def test_ambiguous_links_stay_held(self):
        held = {row["eventId"] for row in self.artifact["contracts"] if row["promotion"]["status"] == "held"}
        self.assertEqual(held, {
            "dol-0.5.10.12:asylum-and-asylum-cell-route:asylum-button-press",
            "dol-0.5.10.12:pirate-return-escape-and-ending-routes:pirate-smuggler-entrance",
        })


if __name__ == "__main__":
    unittest.main()
