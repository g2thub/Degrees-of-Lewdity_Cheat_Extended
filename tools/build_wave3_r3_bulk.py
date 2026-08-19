#!/usr/bin/env python3
"""Build a conservative, deterministic audit ledger for every candidate R3 node.

This ledger is intentionally an admission record, not a status upgrader.  An R3
node can only be emitted as a source-adapted contract when its source evidence,
condition semantics, write policy, and rollback proof are all complete.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any


SCHEMA_VERSION = 1
SAFE_EXTERNAL_POLICIES = {"none", "not-applicable", "approved"}
DEFERRED_FAMILIES = {"random-selector", "pregnancy-endings"}
FAMILY_ALIASES = {
    "random-selector": "random-selector",
    "random-pool": "random-selector",
    "pregnancy": "pregnancy-endings",
    "pregnancy-ending-external-write": "pregnancy-endings",
    "combat-captivity-overlay": "combat-captivity",
    "combat-captivity": "combat-captivity",
}


def digest(value: Any) -> str:
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return "sha256:" + hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def family_names(node: dict[str, Any]) -> set[str]:
    names = set()
    for item in node.get("adapterFamilies", []):
        name = item if isinstance(item, str) else item.get("family")
        if isinstance(name, str) and name:
            names.add(FAMILY_ALIASES.get(name, name))
    return names


def hold_reasons(node: dict[str, Any]) -> list[str]:
    reasons: list[str] = []
    families = family_names(node)
    blockers = node.get("blockers", [])
    external_writes = node.get("externalWrites", {})
    policy = external_writes.get("policy") if isinstance(external_writes, dict) else None

    if (isinstance(external_writes, list) and external_writes) or policy not in SAFE_EXTERNAL_POLICIES:
        reasons.append("external-write-policy-unapproved")
    if not node.get("reversible", False):
        reasons.append("rollback-proof-missing")
    if any(req.get("completeness") != "approved" for req in node.get("requirements", [])):
        reasons.append("condition-semantics-unapproved")
    if not node.get("sourceEvidence"):
        reasons.append("source-evidence-missing")
    if "random-selector" in families or any("selector" in blocker for blocker in blockers):
        reasons.append("random-selector-policy-deferred")
    if "pregnancy-endings" in families or any("pregnancy" in blocker for blocker in blockers):
        reasons.append("pregnancy-ending-policy-deferred")
    if "combat-captivity" in families or any(
        term in blocker for blocker in blockers for term in ("combat", "captivity", "overlay", "restraint")
    ):
        reasons.append("combat-captivity-cleanup-unresolved")
    if not node.get("adapterFamilies") or any("classification" in blocker for blocker in blockers):
        reasons.append("adapter-family-classification-incomplete")
    return sorted(set(reasons))


def fixture_evidence(node: dict[str, Any]) -> dict[str, Any]:
    # No fixture may be inferred from a static source fingerprint.
    return {
        "requiredClasses": ["new", "early", "mid", "late"],
        "availableClasses": [],
        "complete": False,
        "reason": "R3 fixtures have not been executed or recorded",
        "sourceFingerprintCount": len(node.get("sourceEvidence", [])),
    }


def contract(node: dict[str, Any]) -> dict[str, Any]:
    return {
        "eventId": node["eventId"],
        "riskLevel": "R3",
        "entryPassage": node.get("naturalSource"),
        "storyStart": node.get("storyStart"),
        "sourceFingerprints": list(node.get("sourceEvidence", [])),
        "conditionContract": {
            "requirements": list(node.get("requirements", [])),
            "failure": "fail-closed-without-state-write",
            "semanticsApproved": False,
        },
        "remedyContract": {"allowedPaths": [], "writes": [], "approved": False},
        "rollbackContract": {
            "required": True,
            "approved": False,
            "rule": "no source adaptation before an atomic snapshot and cleanup proof exists",
        },
        "promotion": {"targetStatus": "source-adapted", "verified": False, "allowed": False},
        "fixtureEvidence": fixture_evidence(node),
    }


def build(worklist: dict[str, Any]) -> dict[str, Any]:
    nodes = sorted(
        (node for node in worklist.get("nodes", [])
         if node.get("adaptationStatus") == "candidate" and node.get("riskLevel") == "R3"),
        key=lambda node: node["eventId"],
    )
    contracts = []
    held = []
    reason_counts: Counter[str] = Counter()
    for node in nodes:
        row = contract(node)
        reasons = hold_reasons(node)
        if reasons:
            held.append({
                "eventId": node["eventId"], "riskLevel": "R3", "reasons": reasons,
                "contract": row,
            })
            reason_counts.update(reasons)
        else:
            # The explicit four-fixture rule is part of eligibility, so this branch
            # remains unavailable until real fixture evidence is supplied.
            contracts.append(row)
    return {
        "schemaVersion": SCHEMA_VERSION,
        "gameVersion": worklist.get("gameVersion", "0.5.10.12"),
        "wave": "G3-Wave3D-R3-bulk-audit",
        "status": "complete-with-explicit-holds",
        "scope": "every candidate R3 node; no worklist mutation",
        "sourceDigests": {"worklist": digest(worklist)},
        "policy": {
            "e2eRequired": False,
            "promotionRule": "source-adapted requires complete semantics, approved no-write remedy, rollback proof, and four real fixtures",
            "deferredFamilies": sorted(DEFERRED_FAMILIES),
            "failClosed": True,
        },
        "contracts": contracts,
        "held": held,
        "summary": {
            "candidates": len(nodes),
            "eligible": len(contracts),
            "sourceAdapted": 0,
            "verified": 0,
            "held": len(held),
            "holdReasonNodeCounts": dict(sorted(reason_counts.items())),
        },
    }


def validate(worklist: dict[str, Any], artifact: dict[str, Any]) -> list[str]:
    expected = build(worklist)
    if artifact != expected:
        return ["artifact differs from deterministic R3 audit output"]
    ids = [row["eventId"] for row in artifact["contracts"]] + [row["eventId"] for row in artifact["held"]]
    if len(ids) != len(set(ids)):
        return ["event IDs are duplicated"]
    if artifact["summary"]["verified"] != 0:
        return ["R3 audit cannot assert verified without fixture evidence"]
    if any(row["contract"]["promotion"]["allowed"] for row in artifact["held"]):
        return ["held contracts must be fail-closed"]
    return []


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worklist", type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--output", type=Path)
    group.add_argument("--check", type=Path)
    args = parser.parse_args(argv)
    try:
        worklist = json.loads(args.worklist.read_text(encoding="utf-8"))
        artifact = build(worklist)
        if args.check:
            errors = validate(worklist, json.loads(args.check.read_text(encoding="utf-8")))
            if errors:
                print("\n".join("error: " + error for error in errors), file=sys.stderr)
                return 1
            print(f"valid: {args.check}")
            return 0
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote: {args.output}")
        return 0
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
