#!/usr/bin/env python3
"""Build and validate the conservative Wave 3C/3D admission ledger."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import sys
from pathlib import Path
from typing import Any


SCHEMA_VERSION = 1
TARGET_RISKS = ("R2", "R3")

FAMILY_ALIASES = {
    "numeric-attributes-money": "numeric-money",
    "numeric-attributes": "numeric-money",
    "relationship-npc-state": "relationship-npc",
    "relationship": "relationship-npc",
    "task-stage-flags": "task-stage-bundle",
    "task": "task-stage-bundle",
    "inventory-items": "inventory-items",
    "temporary-widget-context": "temporary-context",
    "temporary-context": "temporary-context",
    "time-date-weekday-weather": "time",
    "time": "time",
    "clothing-outfit-exposure": "clothing",
    "clothing": "clothing",
    "combat-captivity-overlay": "combat-captivity",
    "combat-captivity": "combat-captivity",
    "random-selector": "random-selector",
    "random-pool": "random-selector",
    "pregnancy-ending-external-write": "pregnancy-endings",
    "pregnancy": "pregnancy-endings",
}

DEFERRED_FAMILIES = {"random-selector", "pregnancy-endings"}
SAFE_EXTERNAL_POLICIES = {None, "none", "not-applicable", "approved"}


def _digest(value: dict[str, Any]) -> str:
    encoded = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return "sha256:" + hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def _family_names(node: dict[str, Any]) -> list[str]:
    names = []
    for item in node.get("adapterFamilies", []):
        name = item if isinstance(item, str) else item.get("family")
        if isinstance(name, str) and name:
            names.append(name)
    return names


def _external_write_is_unapproved(value: Any) -> bool:
    if value in (None, [], {}):
        return False
    if isinstance(value, list):
        return bool(value)
    if isinstance(value, dict):
        policy = value.get("policy")
        paths = value.get("paths", [])
        return policy not in SAFE_EXTERNAL_POLICIES or bool(paths)
    return True


def _approved_family_ids(family_completion: dict[str, Any]) -> set[str]:
    approved = set()
    for family in family_completion.get("families", []):
        if family.get("status") != "approved":
            continue
        name = family.get("name", "").lower()
        if "numeric" in name:
            approved.add("numeric-money")
        elif "relationship" in name:
            approved.add("relationship-npc")
        elif "task" in name:
            approved.add("task-stage-bundle")
        elif "inventory" in name:
            approved.add("inventory-items")
        elif "temporary" in name:
            approved.add("temporary-context")
        elif name.startswith("time"):
            approved.add("time")
        elif "clothing" in name:
            approved.add("clothing")
        elif "combat" in name:
            approved.add("combat-captivity")
    return approved


def classify_node(node: dict[str, Any], approved: set[str]) -> dict[str, Any]:
    raw_families = sorted(set(_family_names(node)))
    normalized = sorted({FAMILY_ALIASES.get(name, f"unknown:{name}") for name in raw_families})
    blockers = sorted(set(node.get("blockers", [])))
    reasons = []

    if "random-selector" in normalized or any(
        blocker == "adapter-family-unapproved:random-selector"
        or "selector-context-lock" in blocker
        for blocker in blockers
    ):
        reasons.append("random-selector-policy-deferred")
    if "pregnancy-endings" in normalized or any(
        "pregnancy-ending-external-write" in blocker for blocker in blockers
    ):
        reasons.append("pregnancy-ending-policy-deferred")
    if _external_write_is_unapproved(node.get("externalWrites")) or any(
        "external-write" in blocker or "external-writes" in blocker
        for blocker in blockers
    ):
        reasons.append("external-write-policy-unapproved")
    if any(
        "adapter-family-classification" in blocker
        or "cleanup-and-reversibility-not-audited" in blocker
        for blocker in blockers
    ) or not raw_families:
        reasons.append("adapter-family-classification-incomplete")
    if any(
        "cleanup-pending" in blocker
        and any(domain in blocker for domain in ("combat", "captivity", "kidnapping", "overlay"))
        for blocker in blockers
    ):
        reasons.append("combat-captivity-cleanup-unresolved")

    unknown = sorted(family for family in normalized if family.startswith("unknown:"))
    unapproved = sorted(
        family for family in normalized
        if family not in approved and family not in DEFERRED_FAMILIES and not family.startswith("unknown:")
    )
    if unknown:
        reasons.append("unknown-adapter-family")
    if unapproved:
        reasons.append("adapter-family-not-approved")

    combat_contract = "combat-captivity" in normalized
    retained = list(blockers)
    if combat_contract:
        retained.append("per-node-combat-rollback-contract-required")
    retained = sorted(set(retained))
    disposition = "hard-hold" if reasons else "contract-work-admitted"
    return {
        "eventId": node["eventId"],
        "seriesKey": node.get("seriesKey"),
        "riskLevel": node["riskLevel"],
        "disposition": disposition,
        "approvedFamilies": sorted(family for family in normalized if family in approved),
        "deferredFamilies": sorted(family for family in normalized if family in DEFERRED_FAMILIES),
        "unknownFamilies": unknown,
        "hardHoldReasons": sorted(set(reasons)),
        "retainedBlockers": retained,
        "constructionContract": (
            "inventory conditions and typed remedies; implement atomic snapshot/rollback; "
            "prove combat, captivity, and overlay cleanup before source adaptation"
            if combat_contract else
            "inventory conditions and typed remedies; implement atomic snapshot/rollback before source adaptation"
        ),
        "promotionAllowed": False,
    }


def build_admission(worklist: dict[str, Any], family_completion: dict[str, Any]) -> dict[str, Any]:
    approved = _approved_family_ids(family_completion)
    expected = {
        "numeric-money", "relationship-npc", "task-stage-bundle", "inventory-items",
        "temporary-context", "time", "clothing", "combat-captivity",
    }
    if approved != expected:
        raise ValueError(f"approved family set drifted: expected {sorted(expected)}, got {sorted(approved)}")

    source_nodes = [
        node for node in worklist.get("nodes", [])
        if node.get("riskLevel") in TARGET_RISKS
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3CIntegration"))
    ]
    decisions = sorted(
        (classify_node(node, approved) for node in source_nodes),
        key=lambda row: (row["riskLevel"], row["eventId"]),
    )
    by_risk = {}
    by_disposition = {"contract-work-admitted": 0, "hard-hold": 0}
    hard_reasons: dict[str, int] = {}
    for risk in TARGET_RISKS:
        rows = [row for row in decisions if row["riskLevel"] == risk]
        by_risk[risk] = {
            "nodes": len(rows),
            "contractWorkAdmitted": sum(row["disposition"] == "contract-work-admitted" for row in rows),
            "hardHold": sum(row["disposition"] == "hard-hold" for row in rows),
        }
    for row in decisions:
        by_disposition[row["disposition"]] += 1
        for reason in row["hardHoldReasons"]:
            hard_reasons[reason] = hard_reasons.get(reason, 0) + 1

    return {
        "schemaVersion": SCHEMA_VERSION,
        "gameVersion": worklist.get("gameVersion", "0.5.10.12"),
        "wave": "G3-Wave3C-3D",
        "status": "policy-admission-complete",
        "scope": "candidate R2 and R3 nodes only",
        "sourceDigests": {
            "worklist": _digest(worklist),
            "adapterFamilyCompletion": _digest(family_completion),
        },
        "policy": {
            "e2eRequired": False,
            "admissionMeaning": "may begin per-node contract work; does not permit source adaptation or promotion",
            "hardHoldRule": "deferred selector/pregnancy family, unapproved external write, unresolved combat cleanup, unknown family, or unapproved family",
            "combatRule": "approved family permits contract work only; every combat node retains a per-node rollback and cleanup requirement",
            "externalWriteRule": "never infer paths, reversibility, terminal behavior, or remedies",
        },
        "approvedFamilies": sorted(approved),
        "deferredFamilies": sorted(DEFERRED_FAMILIES),
        "summary": {
            "nodes": len(decisions),
            "byRisk": by_risk,
            "byDisposition": by_disposition,
            "hardHoldReasonNodeCounts": dict(sorted(hard_reasons.items())),
        },
        "constructionBatches": [
            {
                "batchId": "Wave3C-R2-contract-work",
                "riskLevel": "R2",
                "disposition": "contract-work-admitted",
                "nodes": [row["eventId"] for row in decisions if row["riskLevel"] == "R2" and row["disposition"] == "contract-work-admitted"],
            },
            {
                "batchId": "Wave3C-R2-hard-hold",
                "riskLevel": "R2",
                "disposition": "hard-hold",
                "nodes": [row["eventId"] for row in decisions if row["riskLevel"] == "R2" and row["disposition"] == "hard-hold"],
            },
            {
                "batchId": "Wave3D-R3-hard-hold",
                "riskLevel": "R3",
                "disposition": "hard-hold",
                "nodes": [row["eventId"] for row in decisions if row["riskLevel"] == "R3"],
            },
        ],
        "decisions": decisions,
    }


def validate_admission(
    worklist: dict[str, Any], family_completion: dict[str, Any], admission: dict[str, Any]
) -> list[str]:
    errors = []
    try:
        expected = build_admission(worklist, family_completion)
    except (KeyError, TypeError, ValueError) as exc:
        return [str(exc)]
    if admission != expected:
        errors.append("admission artifact differs from deterministic policy output")
    decisions = admission.get("decisions", [])
    if any(row.get("promotionAllowed") is not False for row in decisions):
        errors.append("Wave 3C/3D admission must not promote nodes")
    for row in decisions:
        if row.get("disposition") == "contract-work-admitted" and row.get("deferredFamilies"):
            errors.append(f"{row.get('eventId')}: deferred family admitted")
        if "combat-captivity" in row.get("approvedFamilies", []) and \
                "per-node-combat-rollback-contract-required" not in row.get("retainedBlockers", []):
            errors.append(f"{row.get('eventId')}: combat contract blocker was not retained")
    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("worklist", type=Path)
    parser.add_argument("family_completion", type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--output", type=Path)
    group.add_argument("--check", type=Path)
    args = parser.parse_args(argv)
    try:
        worklist = json.loads(args.worklist.read_text(encoding="utf-8"))
        families = json.loads(args.family_completion.read_text(encoding="utf-8"))
        expected = build_admission(worklist, families)
        if args.check:
            actual = json.loads(args.check.read_text(encoding="utf-8"))
            errors = validate_admission(worklist, families, actual)
            if errors:
                for error in errors:
                    print(f"error: {error}", file=sys.stderr)
                return 1
            print(f"valid: {args.check}")
            return 0
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(expected, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote: {args.output}")
        return 0
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
