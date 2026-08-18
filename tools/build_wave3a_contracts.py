#!/usr/bin/env python3
"""Build conservative, no-write Wave 3A source-entry contracts."""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any


DEFERRED_BLOCKERS = {
    "adapter-family-unapproved:random-selector",
    "selector-context-lock-and-seed-policy-pending",
    "source-condition-inventory-incomplete",
}


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def source_fingerprints(node: dict[str, Any]) -> list[str]:
    result: list[str] = []
    for evidence in node.get("sourceEvidence", []):
        if isinstance(evidence, dict) and evidence.get("contentSha256"):
            result.append(evidence["contentSha256"])
        elif isinstance(evidence, str) and "sha256=" in evidence:
            result.append(evidence.rsplit("sha256=", 1)[1])
        elif isinstance(evidence, str) and evidence.startswith("passage-sha256:"):
            result.append(evidence.split(":", 1)[1])
    return list(dict.fromkeys(result))


def hold_reason(node: dict[str, Any]) -> str | None:
    if node.get("triggerStrategy") != "source-entry":
        return "non-source-entry-trigger-requires-dedicated-adapter"
    blockers = set(node.get("blockers", []))
    if "adapter-family-unapproved:random-selector" in blockers:
        return "random-selector-family-deferred"
    if "selector-context-lock-and-seed-policy-pending" in blockers:
        return "selector-context-contract-pending"
    if "source-condition-inventory-incomplete" in blockers:
        return "source-condition-evidence-incomplete"
    return None


def contract(node: dict[str, Any]) -> dict[str, Any]:
    return {
        "eventId": node["eventId"],
        "riskLevel": node["riskLevel"],
        "entryPassage": node["naturalSource"],
        "storyStart": node["storyStart"],
        "triggerStrategy": "unique-native-source-link",
        "sourceFingerprints": source_fingerprints(node),
        "conditionContract": {
            "mode": "native-link-presence",
            "rule": "launch only when exactly one visible native link targets storyStart",
            "failure": "fail-closed-without-state-write",
        },
        "remedyContract": {
            "mode": "already-satisfied-only",
            "allowedPaths": [],
            "writes": [],
            "inventedState": False,
        },
        "rollbackContract": {
            "adapterWrites": 0,
            "cleanup": ["remove-runtime-lifecycle-hooks", "clear-launch-watchdog"],
            "hostSourceEffects": "owned-by-native-source-link-and-not-pre-applied-by-adapter",
        },
        "promotion": {
            "status": "integration-ready",
            "targetStatus": "source-adapted",
            "requires": [
                "generic-adapter-loaded-by-boot-manifest",
                "contract-registered-with-runtime-facade",
                "node-contract-tests-pass",
            ],
            "verified": False,
        },
        "originalBlockers": node.get("blockers", []),
    }


def build(worklist: dict[str, Any]) -> dict[str, Any]:
    # Keep already integrated Wave 3A nodes in the artifact so regeneration
    # remains a complete audit after their worklist status advances.
    candidates = [
        node for node in worklist.get("nodes", [])
        if node.get("riskLevel") in {"R0", "R1"}
        and (node.get("adaptationStatus") == "candidate" or node.get("wave3AIntegration"))
    ]
    ready: list[dict[str, Any]] = []
    held: list[dict[str, Any]] = []
    for node in candidates:
        reason = hold_reason(node)
        if reason:
            held.append({
                "eventId": node["eventId"],
                "riskLevel": node["riskLevel"],
                "reason": reason,
                "blockers": node.get("blockers", []),
            })
        else:
            ready.append(contract(node))

    risk = Counter(node["riskLevel"] for node in candidates)
    ready_risk = Counter(node["riskLevel"] for node in ready)
    held_reasons = Counter(node["reason"] for node in held)
    return {
        "schemaVersion": 1,
        "gameVersion": worklist.get("gameVersion"),
        "wave": "3A",
        "status": "contracts-integrated-no-promotion",
        "policy": {
            "e2e": "cancelled-by-product-decision",
            "promotionEvidence": "static-source-edge plus generic adapter contract tests",
            "safety": "no guessed remedies, no random selection, no persistent writes",
        },
        "summary": {
            "candidates": len(candidates),
            "risk": dict(sorted(risk.items())),
            "integrationReady": len(ready),
            "integrationReadyRisk": dict(sorted(ready_risk.items())),
            "held": len(held),
            "heldReasons": dict(sorted(held_reasons.items())),
            "verified": 0,
        },
        "contracts": ready,
        "held": held,
    }


def validate(artifact: dict[str, Any]) -> None:
    summary = artifact["summary"]
    contracts = artifact["contracts"]
    held = artifact["held"]
    if summary["candidates"] != len(contracts) + len(held):
        raise ValueError("Wave 3A summary does not cover every candidate")
    ids = [row["eventId"] for row in contracts + held]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate Wave 3A eventId")
    for row in contracts:
        remedy = row["remedyContract"]
        if remedy["allowedPaths"] or remedy["writes"] or remedy["inventedState"]:
            raise ValueError(f"unsafe Wave 3A remedy: {row['eventId']}")
        if row["promotion"]["verified"]:
            raise ValueError(f"Wave 3A contract falsely verifies node: {row['eventId']}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    artifact = build(load(args.worklist))
    validate(artifact)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(artifact["summary"], sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
