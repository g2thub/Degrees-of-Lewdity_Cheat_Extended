#!/usr/bin/env python3
"""Regression checks for the isolated R2 bulk-contract audit."""

import copy
import json
import unittest
from pathlib import Path

from build_wave3_r2_bulk import build, validate


ROOT = Path(__file__).resolve().parents[1]
WORKLIST = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text(encoding="utf-8"))
ADMISSION = json.loads((ROOT / "data/story/0.5.10.12/wave3cd-admission.json").read_text(encoding="utf-8"))
ARTIFACT = json.loads((ROOT / "data/story/0.5.10.12/wave3-r2-bulk-contracts.json").read_text(encoding="utf-8"))


class Wave3R2BulkTest(unittest.TestCase):
    def test_covers_every_r2_candidate_without_promoting(self):
        artifact = build(WORKLIST, ADMISSION)
        self.assertEqual(artifact, ARTIFACT)
        validate(artifact, WORKLIST)
        self.assertEqual(artifact["summary"]["candidates"], 198)
        self.assertEqual(artifact["summary"]["contractWorkAdmitted"], 24)
        self.assertEqual(artifact["summary"]["held"], 174)
        self.assertEqual(artifact["summary"]["promotedSourceAdapted"], 0)
        self.assertEqual(artifact["summary"]["verified"], 0)

    def test_contracts_are_no_write_and_have_all_fixture_profiles(self):
        artifact = build(WORKLIST, ADMISSION)
        for row in artifact["contracts"]:
            self.assertFalse(row["promotion"]["promotionAllowed"])
            self.assertFalse(row["promotion"]["verified"])
            self.assertEqual(row["remedyContract"]["writes"], [])
            self.assertEqual(row["remedyContract"]["allowedPaths"], [])
            self.assertEqual(
                {fixture["profile"] for fixture in row["fixtureEvidence"]},
                {"new", "early", "mid", "late"},
            )

    def test_validator_rejects_promotion_or_scope_drift(self):
        artifact = build(WORKLIST, ADMISSION)
        changed = copy.deepcopy(artifact)
        changed["summary"]["verified"] = 1
        with self.assertRaises(ValueError):
            validate(changed, WORKLIST)
        changed = copy.deepcopy(artifact)
        changed["held"].pop()
        with self.assertRaises(ValueError):
            validate(changed, WORKLIST)


if __name__ == "__main__":
    unittest.main()
