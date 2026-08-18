import json
import unittest
from pathlib import Path

from audit_wave3_high_risk import REQUIRED_FIXTURES, audit, promotion_gaps


ROOT = Path(__file__).resolve().parents[1]


class Wave3HighRiskAuditTest(unittest.TestCase):
    def test_repository_candidates_remain_held_without_complete_evidence(self):
        worklist = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text(encoding="utf-8"))
        admission = json.loads((ROOT / "data/story/0.5.10.12/wave3cd-admission.json").read_text(encoding="utf-8"))
        report = audit(worklist, admission)
        self.assertEqual(report["scope"], report["promotionEligible"] + report["held"])
        self.assertEqual(report["promotionEligible"], 0)
        self.assertEqual(report["held"], 329)

    def test_complete_contract_is_eligible(self):
        node = {
            "eventId": "fixture", "riskLevel": "R2", "reversible": True,
            "blockers": [], "cleanup": {"status": "implemented"},
            "validate": {"status": "complete"},
            "requirements": [{"status": "approved"}],
            "remedies": [{"status": "approved"}],
            "contractFixtures": [{"profile": profile, "status": "pass"} for profile in REQUIRED_FIXTURES],
        }
        decision = {"retainedBlockers": [], "hardHoldReasons": []}
        self.assertEqual(promotion_gaps(node, decision), [])

    def test_missing_one_fixture_blocks_promotion(self):
        node = {
            "reversible": True, "cleanup": {"status": "implemented"},
            "validate": {"status": "complete"}, "requirements": [{"status": "approved"}],
            "remedies": [], "contractFixtures": [
                {"profile": profile, "status": "pass"} for profile in {"new", "early", "mid"}
            ],
        }
        self.assertIn("four-profile-fixtures-incomplete", promotion_gaps(node, {}))


if __name__ == "__main__":
    unittest.main()
