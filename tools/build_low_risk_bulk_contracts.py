#!/usr/bin/env python3
"""Build auditable no-write contracts for every remaining low-risk candidate.

Only an observed direct native link is eligible.  All other candidate routes are
explicitly held: this artifact is an accounting of the entire R0/R1 remainder,
not an assertion that a dynamic route has been implemented.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any


LOW_RISK = {"R0", "R1"}


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def candidates(worklist: dict[str, Any]) -> list[dict[str, Any]]:
    return [node for node in worklist["nodes"]
            if node.get("riskLevel") in LOW_RISK
            and (node.get("adaptationStatus") == "candidate"
                 or node.get("wave3LowRiskBulkIntegration"))]


def fingerprints(node: dict[str, Any]) -> list[str]:
    recovered = node.get("recoveredSourceLink")
    if isinstance(recovered, dict):
        values = [recovered.get("sourceSha256"), recovered.get("targetSha256")]
        return list(dict.fromkeys(value for value in values if value))
    evidence = node.get("sourceEvidence")
    if not isinstance(evidence, dict):
        return []
    values = [row.get("sha256") for row in evidence.get("scannedPassages", []) if row.get("sha256")]
    start = evidence.get("storyStart", {}).get("sha256")
    if start:
        values.append(start)
    return list(dict.fromkeys(values))


def hold_reason(node: dict[str, Any]) -> str | None:
    recovered = node.get("recoveredSourceLink")
    if isinstance(recovered, dict):
        if recovered.get("count") == 1 and recovered.get("target") == node.get("storyStart") and fingerprints(node):
            return None
        return "recovered-static-link-evidence-incomplete"
    evidence = node.get("sourceEvidence")
    if not isinstance(evidence, dict):
        return "structured-source-link-evidence-incomplete"
    if not evidence.get("naturalSourceResolved"):
        return "natural-source-unresolved"
    if not evidence.get("directStaticLinkObserved"):
        if node.get("triggerStrategy") == "widget-selector-with-locked-context":
            return "dynamic-widget-selector-requires-dedicated-adapter"
        if node.get("triggerStrategy") == "widget":
            return "dynamic-widget-route-requires-dedicated-adapter"
        if "adapter-family-unapproved:random-selector" in node.get("blockers", []):
            return "random-selector-family-deferred"
        return "direct-native-source-link-not-observed"
    if not fingerprints(node):
        return "source-fingerprint-evidence-incomplete"
    return None


def contract(node: dict[str, Any]) -> dict[str, Any]:
    return {
        "eventId": node["eventId"],
        "riskLevel": node["riskLevel"],
        "entryPassage": node["naturalSource"],
        "storyStart": node["storyStart"],
        "sourceFingerprints": fingerprints(node),
        "sourceLinkEvidence": node.get("recoveredSourceLink"),
        "conditionContract": {
            "mode": "native-link-presence",
            "rule": "launch only when exactly one visible native link targets storyStart",
            "failure": "fail-closed-without-state-write",
        },
        "remedyContract": {"mode": "already-satisfied-only", "allowedPaths": [], "writes": [], "inventedState": False},
        "rollbackContract": {
            "adapterWrites": 0,
            "cleanup": ["remove-runtime-lifecycle-hooks", "clear-launch-watchdog"],
            "hostSourceEffects": "owned-by-native-source-link-and-not-pre-applied-by-adapter",
        },
        "promotion": {"status": "integration-ready", "targetStatus": "source-adapted", "verified": False},
        "fixtureEvidence": {
            "new": "not-verified; adapter only follows a visible native link",
            "early": "not-verified; adapter only follows a visible native link",
            "mid": "not-verified; adapter only follows a visible native link",
            "late": "not-verified; adapter only follows a visible native link",
            "coverage": "generic no-write adapter unit contract; no host E2E by product decision",
        },
        "originalBlockers": node.get("blockers", []),
    }


def build(worklist: dict[str, Any]) -> dict[str, Any]:
    ready, held = [], []
    for node in candidates(worklist):
        reason = hold_reason(node)
        if reason:
            held.append({"eventId": node["eventId"], "riskLevel": node["riskLevel"], "reason": reason,
                         "blockers": node.get("blockers", [])})
        else:
            ready.append(contract(node))
    ready_risk = Counter(row["riskLevel"] for row in ready)
    held_reasons = Counter(row["reason"] for row in held)
    all_nodes = candidates(worklist)
    return {
        "schemaVersion": 1, "gameVersion": worklist.get("gameVersion"), "wave": "3-low-risk-bulk",
        "status": "contracts-integrated-no-promotion",
        "policy": {"e2e": "cancelled-by-product-decision", "safety": "no guessed remedies, no random selection, no persistent writes"},
        "summary": {"candidates": len(all_nodes), "integrationReady": len(ready), "integrationReadyRisk": dict(sorted(ready_risk.items())),
                    "held": len(held), "heldReasons": dict(sorted(held_reasons.items())), "verified": 0},
        "contracts": ready, "held": held,
    }


def validate(artifact: dict[str, Any]) -> None:
    summary, contracts, held = artifact["summary"], artifact["contracts"], artifact["held"]
    if summary["candidates"] != len(contracts) + len(held):
        raise ValueError("summary does not cover every low-risk candidate")
    ids = [row["eventId"] for row in contracts + held]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate low-risk eventId")
    for row in contracts:
        if not row["sourceFingerprints"] or row["promotion"]["verified"]:
            raise ValueError(f"invalid low-risk contract: {row['eventId']}")
        if row["remedyContract"]["allowedPaths"] or row["remedyContract"]["writes"]:
            raise ValueError(f"unsafe low-risk contract: {row['eventId']}")
        if set(row["fixtureEvidence"]) != {"new", "early", "mid", "late", "coverage"}:
            raise ValueError(f"incomplete fixture scope: {row['eventId']}")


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
