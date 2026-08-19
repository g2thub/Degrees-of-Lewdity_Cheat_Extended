#!/usr/bin/env python3
"""Regression coverage for the read-only R2 native-link eligibility audit."""

import copy
import unittest
from pathlib import Path

from audit_wave3_r2_native_link_eligibility import build, validate


class AuditWave3R2NativeLinkEligibilityTest(unittest.TestCase):
    def test_unique_link_is_only_dispatch_eligible_not_promoted(self):
        with self.subTest("unique"):
            root = Path(__file__).resolve().parents[1]
            host = root / ".r2-audit-host.html"
            host.write_text('<tw-passagedata pid="1" name="Entry">[[Go->Start]]</tw-passagedata><tw-passagedata pid="2" name="Start">body</tw-passagedata>', encoding="utf-8")
            try:
                worklist = {"gameVersion": "x", "nodes": [{"eventId": "r2", "riskLevel": "R2", "naturalSource": "Entry", "storyStart": "Start", "sourceEvidence": [{"contentSha256": "d8d5e82bf348a2f5b62314a2e02eab8a3e4d993e86c4f432bd9f1f92d1350fbc"}, {"contentSha256": "230d8358dc8e8890c4c3549e7eb1e190b0c0c853d1dd0b3820b236253f05a109"}]}]}
                admission = {"decisions": [{"eventId": "r2", "riskLevel": "R2", "disposition": "contract-work-admitted"}]}
                # Use the parser's observed hashes to avoid hard-coding host parser details.
                from recover_low_risk_unique_static_links import load_passages
                passages = load_passages(host)
                worklist["nodes"][0]["sourceEvidence"] = [{"contentSha256": passages["Entry"]["sha256"]}, {"contentSha256": passages["Start"]["sha256"]}]
                artifact = build(worklist, admission, host)
                validate(artifact)
                self.assertEqual(artifact["summary"]["uniqueNativeLinkObserved"], 1)
                self.assertEqual(artifact["summary"]["maximumSafeSourceAdaptedNow"], 0)
                self.assertFalse(artifact["rows"][0]["sourceAdapted"])
            finally:
                host.unlink(missing_ok=True)

    def test_validator_rejects_write_or_promotion(self):
        artifact = {"summary": {"admitted": 1, "maximumSafeSourceAdaptedNow": 0, "verified": 0}, "rows": [{"eventId": "r2", "adapterContract": {"adapterWrites": [], "allowedPaths": []}, "fixtureEvidence": {key: "not-run" for key in ("new", "early", "mid", "late")}, "retainedBlockers": ["r2-explicit-confirmation-required"], "sourceAdapted": False}]}
        validate(artifact)
        changed = copy.deepcopy(artifact)
        changed["rows"][0]["adapterContract"]["adapterWrites"] = ["V.money"]
        with self.assertRaises(ValueError):
            validate(changed)
        changed = copy.deepcopy(artifact)
        changed["rows"][0]["sourceAdapted"] = True
        with self.assertRaises(ValueError):
            validate(changed)


if __name__ == "__main__":
    unittest.main()
