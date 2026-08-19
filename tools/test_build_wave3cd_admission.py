import copy
import json
import unittest
from pathlib import Path

from build_wave3cd_admission import build_admission, classify_node, validate_admission


ROOT = Path(__file__).resolve().parents[1]
WORKLIST = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text(encoding="utf-8"))
FAMILIES = json.loads((ROOT / "data/story/0.5.10.12/G2-adapter-families-completion.json").read_text(encoding="utf-8"))
ARTIFACT = json.loads((ROOT / "data/story/0.5.10.12/wave3cd-admission.json").read_text(encoding="utf-8"))


class Wave3CdAdmissionTest(unittest.TestCase):
    def test_artifact_is_reproducible_and_covers_exact_candidate_scope(self):
        self.assertEqual(validate_admission(WORKLIST, FAMILIES, ARTIFACT), [])
        summary = ARTIFACT["summary"]
        candidates = [
            node for node in WORKLIST["nodes"]
            if node.get("riskLevel") in {"R2", "R3"}
            and (node.get("adaptationStatus") == "candidate" or node.get("wave3CIntegration"))
        ]
        self.assertEqual(summary["nodes"], len(candidates))
        for risk in ("R2", "R3"):
            self.assertEqual(summary["byRisk"][risk]["nodes"], sum(node["riskLevel"] == risk for node in candidates))
            self.assertEqual(
                summary["byRisk"][risk]["nodes"],
                summary["byRisk"][risk]["contractWorkAdmitted"] + summary["byRisk"][risk]["hardHold"],
            )

    def test_admitted_nodes_keep_combat_contract_and_never_promote(self):
        admitted = [row for row in ARTIFACT["decisions"] if row["disposition"] == "contract-work-admitted"]
        self.assertGreater(len(admitted), 0)
        self.assertTrue(all(
            "combat-captivity" in row["approvedFamilies"]
            and "per-node-combat-rollback-contract-required" in row["retainedBlockers"]
            for row in admitted if "combat-captivity" in row["approvedFamilies"]
        ))
        self.assertTrue(all(row["promotionAllowed"] is False for row in admitted))

    def test_unapproved_external_write_and_deferred_families_are_hard_holds(self):
        approved = set(ARTIFACT["approvedFamilies"])
        base = {
            "eventId": "fixture", "seriesKey": "fixture-series", "riskLevel": "R3",
            "blockers": [], "adapterFamilies": [], "externalWrites": [],
        }
        external = copy.deepcopy(base)
        external["externalWrites"] = {"policy": "not-approved", "paths": []}
        self.assertIn("external-write-policy-unapproved", classify_node(external, approved)["hardHoldReasons"])
        random_node = copy.deepcopy(base)
        random_node["adapterFamilies"] = ["random-pool"]
        self.assertIn("random-selector-policy-deferred", classify_node(random_node, approved)["hardHoldReasons"])
        pregnancy = copy.deepcopy(base)
        pregnancy["adapterFamilies"] = ["pregnancy"]
        self.assertIn("pregnancy-ending-policy-deferred", classify_node(pregnancy, approved)["hardHoldReasons"])

    def test_validation_detects_artifact_drift(self):
        changed = copy.deepcopy(ARTIFACT)
        changed["decisions"][0]["promotionAllowed"] = True
        errors = validate_admission(WORKLIST, FAMILIES, changed)
        self.assertTrue(any("differs" in error for error in errors))
        self.assertTrue(any("must not promote" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
