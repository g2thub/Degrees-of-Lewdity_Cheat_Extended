#!/usr/bin/env python3
"""Audit admitted R2 nodes for a zero-write, confirmed native-link adapter.

This is intentionally not an integration tool.  It does not alter the worklist
or declare a node adapted.  The only eligible launch operation is clicking one
observed native SugarCube link already visible in the natural source passage.
Consequently source-owned effects are neither guessed nor pre-applied.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from recover_low_risk_unique_static_links import LINK_RE, link_target, load_passages


FIXTURES = ("new", "early", "mid", "late")


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def hashes(node: dict[str, Any]) -> set[str]:
    return {row["contentSha256"] for row in node.get("sourceEvidence", []) if row.get("contentSha256")}


def examine(node: dict[str, Any], passages: dict[str, dict[str, str]]) -> dict[str, Any]:
    source = passages.get(node["naturalSource"])
    target = passages.get(node["storyStart"])
    links: list[str] = []
    if source:
        links = [match.group(1) for match in LINK_RE.finditer(source["content"])
                 if link_target(match.group(1)) == node["storyStart"]]
    observed_hashes = {row["sha256"] for row in (source, target) if row}
    fingerprint_match = bool(source and target and observed_hashes <= hashes(node))
    unique = bool(source and target and len(links) == 1 and fingerprint_match)
    blockers = []
    if not source or not target:
        blockers.append("source-or-target-passage-missing")
    elif len(links) != 1:
        blockers.append("unique-native-link-not-observed" if not links else "native-link-ambiguous")
    if source and target and not fingerprint_match:
        blockers.append("host-fingerprint-mismatch")
    # Admission intentionally retains these requirements.  A static link proves
    # only safe dispatch; it does not prove conditions or native cleanup.
    blockers.extend(["r2-explicit-confirmation-required", "per-node-native-cleanup-proof-required"])
    return {
        "eventId": node["eventId"],
        "riskLevel": "R2",
        "entryPassage": node["naturalSource"],
        "storyStart": node["storyStart"],
        "nativeLink": {
            "observed": unique,
            "count": len(links),
            "label": links[0] if len(links) == 1 else None,
            "sourcePid": source["pid"] if source else None,
            "targetPid": target["pid"] if target else None,
            "sourceSha256": source["sha256"] if source else None,
            "targetSha256": target["sha256"] if target else None,
            "fingerprintsMatchWorklist": fingerprint_match,
        },
        "adapterContract": {
            "strategy": "unique-native-source-link",
            "adapterWrites": [],
            "allowedPaths": [],
            "confirmation": "must be requested and accepted before link activation",
            "nativeEffects": "owned by the clicked source link; adapter must not pre-apply or replay them",
            "rollback": "no adapter-owned state exists to restore; native cleanup remains a per-node proof obligation",
        },
        "fixtureEvidence": {profile: "not-run" for profile in FIXTURES},
        "sourceAdapted": False,
        "eligibility": "dispatch-eligible-pending-r2-confirmation-and-native-cleanup"
            if unique else "held",
        "retainedBlockers": blockers,
    }


def build(worklist: dict[str, Any], admission: dict[str, Any], host: Path) -> dict[str, Any]:
    passages = load_passages(host)
    admitted = {row["eventId"] for row in admission.get("decisions", [])
                if row.get("riskLevel") == "R2" and row.get("disposition") == "contract-work-admitted"}
    nodes = {node["eventId"]: node for node in worklist.get("nodes", [])}
    if not admitted <= nodes.keys():
        raise ValueError("admitted R2 node missing from worklist")
    rows = [examine(nodes[event_id], passages) for event_id in sorted(admitted)]
    dispatch = [row for row in rows if row["nativeLink"]["observed"]]
    return {
        "schemaVersion": 1,
        "gameVersion": worklist.get("gameVersion"),
        "wave": "3-R2-native-link-eligibility",
        "status": "audit-only-fail-closed",
        "policy": {
            "e2e": "cancelled-by-product-decision",
            "promotion": "This artifact never changes adaptationStatus or verified.",
            "r2": "A caller must enforce explicit confirmation before launch.",
        },
        "summary": {
            "admitted": len(rows),
            "uniqueNativeLinkObserved": len(dispatch),
            "maximumSafeSourceAdaptedNow": 0,
            "dispatchEligibleAfterConfirmedAdapterAndPerNodeCleanupProof": len(dispatch),
            "heldForNoUniqueLink": len(rows) - len(dispatch),
            "verified": 0,
        },
        "rows": rows,
    }


def validate(artifact: dict[str, Any]) -> None:
    rows = artifact["rows"]
    summary = artifact["summary"]
    if summary["admitted"] != len(rows) or summary["maximumSafeSourceAdaptedNow"] != 0 or summary["verified"] != 0:
        raise ValueError("invalid R2 audit summary")
    for row in rows:
        contract = row["adapterContract"]
        if contract["adapterWrites"] or contract["allowedPaths"]:
            raise ValueError(f"non-zero-write R2 contract: {row['eventId']}")
        if (set(row["fixtureEvidence"]) != set(FIXTURES)
                or set(row["fixtureEvidence"].values()) != {"not-run"}):
            raise ValueError(f"R2 fixture evidence is incomplete or overstated: {row['eventId']}")
        if "r2-explicit-confirmation-required" not in row["retainedBlockers"]:
            raise ValueError(f"missing R2 confirmation: {row['eventId']}")
        if row["sourceAdapted"]:
            raise ValueError(f"audit may not promote: {row['eventId']}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--admission", type=Path, required=True)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    artifact = build(load(args.worklist), load(args.admission), args.host)
    validate(artifact)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(artifact["summary"], sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
