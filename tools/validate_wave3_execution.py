#!/usr/bin/env python3
"""Validate Wave 3 admission ledgers and their separately evidenced promotions.

Admission artifacts grant contract work only.  Verified nodes are counted from
the worklist, while promotion fields in admission artifacts remain prohibited.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def validate(worklist: dict[str, Any], readiness: dict[str, Any], wave3a: dict[str, Any], low_risk: dict[str, Any], wave3cd: dict[str, Any]) -> dict[str, Any]:
    nodes = worklist["nodes"]
    node_by_id = {node["eventId"]: node for node in nodes}
    if len(node_by_id) != len(nodes):
        raise ValueError("worklist contains duplicate eventId")

    contracts = wave3a["contracts"]
    low_risk_contracts = low_risk["contracts"]
    held_3a = wave3a["held"]
    decisions = wave3cd["decisions"]
    ids_3a = {row["eventId"] for row in contracts} | {row["eventId"] for row in held_3a} | {row["eventId"] for row in low_risk_contracts}
    ids_3cd = {row["eventId"] for row in decisions}
    expected_3a = {
        node["eventId"] for node in nodes
        if node.get("riskLevel") in {"R0", "R1"}
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3AIntegration") or node.get("wave3LowRiskBulkIntegration"))
    }
    expected_3cd = {
        node["eventId"] for node in nodes
        if node.get("riskLevel") in {"R2", "R3"}
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3CIntegration"))
    }
    if ids_3a != expected_3a:
        raise ValueError("Wave 3A ledger does not exactly cover candidate R0/R1 nodes")
    if ids_3cd != expected_3cd:
        raise ValueError("Wave 3C/3D ledger does not exactly cover candidate R2/R3 nodes")
    if ids_3a & ids_3cd:
        raise ValueError("Wave 3 ledgers overlap")

    # No admission artifact may silently promote or verify a node.
    if any(row.get("promotion", {}).get("verified") for row in contracts):
        raise ValueError("Wave 3A contract falsely verifies a node")
    if any(row.get("promotionAllowed") for row in decisions):
        raise ValueError("Wave 3C/3D admission permits promotion")

    integrated_3a = {
        node["eventId"] for node in nodes
        if node.get("wave3AIntegration") and node.get("adaptationStatus") in {"source-adapted", "verified"}
    }
    if integrated_3a != {row["eventId"] for row in contracts}:
        raise ValueError("Wave 3A worklist integration does not match contract artifact")
    integrated_low_risk = {
        node["eventId"] for node in nodes
        if node.get("wave3LowRiskBulkIntegration") and node.get("adaptationStatus") in {"source-adapted", "verified"}
    }
    if integrated_low_risk != {row["eventId"] for row in low_risk_contracts}:
        raise ValueError("low-risk bulk worklist integration does not match contract artifact")

    # A hard hold must retain at least one concrete blocker or policy reason.
    for row in wave3cd["decisions"]:
        if row["disposition"] == "hard-hold" and not (row.get("hardHoldReasons") or row.get("retainedBlockers")):
            raise ValueError(f"hard hold has no reason: {row['eventId']}")

    summary = readiness["wave3Execution"]
    actual = {
        "threeA": {"candidates": len(ids_3a), "integrationReady": len(contracts) + len(low_risk_contracts), "held": len(held_3a) - len(low_risk_contracts), "verified": sum(node.get("adaptationStatus") == "verified" for node in node_by_id.values())},
        "threeC": {
            "candidates": sum(row["riskLevel"] == "R2" for row in decisions),
            "contractWorkAdmitted": sum(row["riskLevel"] == "R2" and row["disposition"] == "contract-work-admitted" for row in decisions),
            "hardHold": sum(row["riskLevel"] == "R2" and row["disposition"] == "hard-hold" for row in decisions),
        },
        "threeD": {
            "candidates": sum(row["riskLevel"] == "R3" for row in decisions),
            "contractWorkAdmitted": sum(row["riskLevel"] == "R3" and row["disposition"] == "contract-work-admitted" for row in decisions),
            "hardHold": sum(row["riskLevel"] == "R3" and row["disposition"] == "hard-hold" for row in decisions),
        },
    }
    for phase in actual:
        if {key: summary[phase][key] for key in actual[phase]} != actual[phase]:
            raise ValueError(f"readiness summary drifted for {phase}")
    return {"status": "valid", "nodes": len(nodes), "wave3A": actual["threeA"], "wave3CD": {"candidates": len(ids_3cd)}}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args()
    base = args.root
    result = validate(
        load(base / "data/story-node-worklist-0.5.10.12.json"),
        load(base / "data/story/0.5.10.12/wave3-readiness-evidence.json"),
        load(base / "data/story/0.5.10.12/wave3a-contracts.json"),
        load(base / "data/story/0.5.10.12/wave3-low-risk-bulk-contracts.json"),
        load(base / "data/story/0.5.10.12/wave3cd-admission.json"),
    )
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
