#!/usr/bin/env python3
"""Build a fail-closed contract audit for every candidate R2 story node.

This artifact is deliberately advisory: it identifies the small subset that may
start per-node contract work, but it never changes a worklist status or treats
planned fixtures as execution evidence.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any


FIXTURE_PROFILES = ("new", "early", "mid", "late")


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def fingerprints(node: dict[str, Any]) -> list[str]:
    evidence = node.get("sourceEvidence", [])
    if not isinstance(evidence, list):
        return []
    return [row["contentSha256"] for row in evidence if row.get("contentSha256")]


def adapter_families(node: dict[str, Any]) -> list[str]:
    families = node.get("adapterFamilies", [])
    result = []
    for family in families:
        if isinstance(family, dict):
            result.append(family.get("family", "unclassified"))
        else:
            result.append(str(family))
    return result


def contract(node: dict[str, Any], decision: dict[str, Any]) -> dict[str, Any]:
    """Record the observed contract without inventing a write or rollback."""
    return {
        "eventId": node["eventId"],
        "riskLevel": "R2",
        "entryPassage": node["naturalSource"],
        "storyStart": node["storyStart"],
        "sourceFingerprints": fingerprints(node),
        "adapterFamilies": adapter_families(node),
        "conditionContract": {
            "mode": "source-predicate-diagnostic-only",
            "requirements": node.get("requirements", []),
            "status": "evidenced-not-approved",
            "failure": "fail-closed-without-state-write",
        },
        "remedyContract": {
            "mode": "no-remedy-authorized",
            "requirements": node.get("remedies", []),
            "allowedPaths": [],
            "writes": [],
            "inventedState": False,
        },
        "rollbackContract": {
            "status": "not-implemented",
            "required": [
                "snapshot every approved adapter-owned write before launch",
                "restore snapshots on failure and cancel",
                "remove lifecycle hooks and temporary widget context",
                "prove no host-owned source side effect is replayed",
            ],
            "existingSourcePlan": node.get("cleanup", {}),
        },
        "fixtureEvidence": [
            {
                "profile": profile,
                "status": "not-run",
                "requiredChecks": ["entry", "cancel", "failure", "cleanup"],
            }
            for profile in FIXTURE_PROFILES
        ],
        "promotion": {
            "targetStatus": "source-adapted",
            "promotionAllowed": False,
            "verified": False,
            "requires": [
                "approved typed condition adapters",
                "implemented reversible rollback contract",
                "four fixture profiles passing",
                "runtime integration and contract tests",
            ],
        },
        "retainedBlockers": decision.get("retainedBlockers", []),
    }


def build(worklist: dict[str, Any], admission: dict[str, Any]) -> dict[str, Any]:
    candidates = [
        node for node in worklist.get("nodes", [])
        if node.get("riskLevel") == "R2"
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3CIntegration"))
    ]
    nodes = {node["eventId"]: node for node in candidates}
    decisions = {
        decision["eventId"]: decision for decision in admission.get("decisions", [])
        if decision.get("riskLevel") == "R2"
    }
    if set(nodes) != set(decisions):
        raise ValueError("R2 candidate scope differs from Wave 3C/3D admission")

    contracts = []
    held = []
    reasons: Counter[str] = Counter()
    for event_id in sorted(nodes):
        node, decision = nodes[event_id], decisions[event_id]
        if decision.get("disposition") == "contract-work-admitted":
            contracts.append(contract(node, decision))
            continue
        gaps = sorted(set(decision.get("hardHoldReasons", [])) | set(decision.get("retainedBlockers", [])))
        held.append({"eventId": event_id, "riskLevel": "R2", "reasons": gaps})
        reasons.update(gaps)

    return {
        "schemaVersion": 1,
        "gameVersion": worklist.get("gameVersion"),
        "wave": "3-R2-bulk-contract-audit",
        "status": "fail-closed-contract-work-only",
        "policy": {
            "e2e": "cancelled-by-product-decision",
            "promotion": "No source-adapted or verified promotion is made by this artifact.",
            "safety": "Random, external-write, pregnancy-ending, and combat/captivity nodes remain fail-closed until their per-node contracts are implemented and proven.",
        },
        "summary": {
            "candidates": len(candidates),
            "contractWorkAdmitted": len(contracts),
            "held": len(held),
            "promotedSourceAdapted": 0,
            "verified": 0,
            "heldReasons": dict(sorted(reasons.items())),
        },
        "contracts": contracts,
        "held": held,
    }


def validate(artifact: dict[str, Any], worklist: dict[str, Any]) -> None:
    candidates = {
        node["eventId"] for node in worklist.get("nodes", [])
        if node.get("riskLevel") == "R2"
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3CIntegration"))
    }
    contracts = artifact["contracts"]
    held = artifact["held"]
    ids = [row["eventId"] for row in contracts + held]
    if set(ids) != candidates or len(ids) != len(set(ids)):
        raise ValueError("artifact must cover every candidate R2 node exactly once")
    if artifact["summary"]["promotedSourceAdapted"] != 0 or artifact["summary"]["verified"] != 0:
        raise ValueError("R2 audit cannot claim a promotion")
    for row in contracts:
        if row["promotion"]["promotionAllowed"] or row["promotion"]["verified"]:
            raise ValueError(f"unsafe promotion: {row['eventId']}")
        if row["remedyContract"]["writes"] or row["remedyContract"]["allowedPaths"]:
            raise ValueError(f"invented write: {row['eventId']}")
        profiles = {fixture["profile"] for fixture in row["fixtureEvidence"]}
        if profiles != set(FIXTURE_PROFILES):
            raise ValueError(f"missing fixture profile: {row['eventId']}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--admission", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    worklist = load(args.worklist)
    artifact = build(worklist, load(args.admission))
    validate(artifact, worklist)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(artifact["summary"], sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
