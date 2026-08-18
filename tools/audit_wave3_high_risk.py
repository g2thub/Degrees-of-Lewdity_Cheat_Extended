#!/usr/bin/env python3
"""Audit R2/R3 candidates against the complete promotion contract."""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any


REQUIRED_FIXTURES = {"new", "early", "mid", "late"}
DEFERRED_REASONS = {
    "random-selector-policy-deferred",
    "pregnancy-ending-policy-deferred",
    "external-write-policy-unapproved",
    "combat-captivity-cleanup-unresolved",
}


def promotion_gaps(node: dict[str, Any], decision: dict[str, Any]) -> list[str]:
    gaps = set(decision.get("hardHoldReasons", []))
    gaps.update(decision.get("retainedBlockers", []))
    cleanup = node.get("cleanup")
    if not isinstance(cleanup, dict) or cleanup.get("status") != "implemented":
        gaps.add("cleanup-not-implemented")
    validation = node.get("validate")
    if not isinstance(validation, dict) or validation.get("status") != "complete":
        gaps.add("contract-validation-incomplete")
    if node.get("reversible") is not True:
        gaps.add("reversibility-unproven")
    requirements = node.get("requirements", [])
    if not requirements or any(row.get("status") not in {"approved", "satisfied"} for row in requirements):
        gaps.add("condition-contract-incomplete")
    remedies = node.get("remedies", [])
    if any(row.get("status") not in {"approved", "not-required"} for row in remedies):
        gaps.add("typed-remedy-contract-incomplete")
    fixture_profiles = {
        row.get("profile") for row in node.get("contractFixtures", [])
        if row.get("status") == "pass"
    }
    if fixture_profiles != REQUIRED_FIXTURES:
        gaps.add("four-profile-fixtures-incomplete")
    return sorted(gaps)


def audit(worklist: dict[str, Any], admission: dict[str, Any]) -> dict[str, Any]:
    nodes = {node["eventId"]: node for node in worklist.get("nodes", [])}
    decisions = admission.get("decisions", [])
    eligible = []
    held = []
    reasons: Counter[str] = Counter()
    for decision in decisions:
        node = nodes.get(decision["eventId"])
        if node is None:
            raise ValueError(f"admission references missing node: {decision['eventId']}")
        if node.get("riskLevel") not in {"R2", "R3"}:
            raise ValueError(f"high-risk admission contains {node.get('riskLevel')}: {decision['eventId']}")
        gaps = promotion_gaps(node, decision)
        if gaps:
            held.append({"eventId": decision["eventId"], "riskLevel": node["riskLevel"], "gaps": gaps})
            reasons.update(gaps)
        else:
            eligible.append(decision["eventId"])
    return {
        "scope": len(decisions),
        "promotionEligible": len(eligible),
        "held": len(held),
        "eligibleEventIds": eligible,
        "heldByGap": dict(sorted(reasons.items())),
        "deferredPolicyNodes": sum(bool(set(row["gaps"]) & DEFERRED_REASONS) for row in held),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args()
    worklist = json.loads((args.root / "data/story-node-worklist-0.5.10.12.json").read_text(encoding="utf-8"))
    admission = json.loads((args.root / "data/story/0.5.10.12/wave3cd-admission.json").read_text(encoding="utf-8"))
    print(json.dumps(audit(worklist, admission), ensure_ascii=False, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
