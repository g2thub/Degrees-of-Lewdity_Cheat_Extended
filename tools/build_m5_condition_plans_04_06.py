#!/usr/bin/env python3
"""Build non-promoting M5 condition inventories for G0-04 through G0-06.

The tool records source expressions exactly as written in the frozen host.  It
does not infer business semantics, adapter families, remedies, or risk levels
from variable names.  Only contracts already present in CEStoryCatalog are
carried forward as implemented evidence.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from extract_story_candidates import extract_catalog


HOST_VERSION = "0.5.10.12"
HOST_SHA256 = "d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a"
CONDITION_RE = re.compile(r"<<\s*(if|elseif|unless)\s+(.+?)>>", re.DOTALL | re.IGNORECASE)
STATE_TOKEN_RE = re.compile(
    r"(?<![\w$])(?:\$[A-Za-z_]\w*|_[A-Za-z]\w*|V\.[A-Za-z_]\w*|T\.[A-Za-z_]\w*|"
    r"C\.[A-Za-z_]\w*|NPCList\[[^\]\n]+\]|Time\.[A-Za-z_]\w*)"
)


KNOWN_CONTRACTS: dict[str, dict[str, Any]] = {
    "dol-0.5.10.12:dance-studio:dancing-lesson": {
        "risk": "R1",
        "triggerStrategy": "source-entry",
        "adapterFamilies": ["time", "clothing", "numeric-money"],
        "allowedPaths": ["V.arousal", "V.money", "V.stress"],
        "requirements": [
            {"id": "stress", "action": "set-below"},
            {"id": "arousal-guard", "action": "set-below"},
            {"id": "money", "action": "set-boundary"},
            {"id": "exposure", "action": "native-clothing-transaction"},
            {"id": "opening-hours", "action": "native-time-transaction"},
        ],
    },
    "dol-0.5.10.12:dance-studio:heel-lesson": {
        "risk": "R1",
        "triggerStrategy": "source-entry",
        "adapterFamilies": ["time", "clothing", "numeric-money"],
        "allowedPaths": ["V.money"],
        "requirements": [
            {"id": "weekday", "action": "native-weekday-transaction"},
            {"id": "footwear", "action": "native-clothing-transaction"},
            {"id": "money", "action": "set-boundary"},
            {"id": "exposure", "action": "native-clothing-transaction"},
        ],
    },
    "dol-0.5.10.12:dance-studio:yoga-class": {
        "risk": "R1",
        "triggerStrategy": "source-entry",
        "adapterFamilies": ["time", "numeric-money"],
        "allowedPaths": ["V.money"],
        "requirements": [
            {"id": "weekday", "action": "native-weekday-transaction"},
            {"id": "money", "action": "set-boundary"},
        ],
    },
    "dol-0.5.10.12:market:stall-rent": {
        "risk": "R1",
        "triggerStrategy": "source-entry",
        "adapterFamilies": ["time", "task-stage", "clothing", "restraint", "numeric-money", "inventory"],
        "allowedPaths": ["V.money"],
        "requirements": [
            {"id": "dawn", "action": "native-time-transaction"},
            {"id": "not-already-rented", "action": "preserve-task-stage"},
            {"id": "exposure", "action": "native-clothing-transaction"},
            {"id": "not-gagged", "action": "preserve-restraint-state"},
            {"id": "arms-not-both-bound", "action": "preserve-restraint-state"},
            {"id": "money", "action": "set-boundary"},
            {"id": "sale-sample", "action": "preserve-inventory"},
            {"id": "source-priority-clear", "action": "preserve-priority-branch"},
        ],
    },
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load(path: Path) -> dict[str, Any]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"{path}: expected JSON object")
    return value


def normalize_expression(expression: str) -> str:
    return " ".join(expression.split())


def observed_conditions(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str]] = set()
    for passage in passages:
        for match in CONDITION_RE.finditer(passage["content"]):
            kind = match.group(1).lower()
            expression = normalize_expression(match.group(2))
            key = (passage["title"], kind, expression)
            if key in seen:
                continue
            seen.add(key)
            result.append({
                "kind": kind,
                "expression": expression,
                "sourceRef": f"host:d6b1e6ac8ba2:passage:{passage['pid']}",
                "passageTitle": passage["title"],
                "stateTokens": sorted(set(STATE_TOKEN_RE.findall(expression))),
                "classification": "observed-unclassified",
            })
    return result


def direct_link(clues: list[dict[str, str]], source: str, target: str) -> bool:
    return any(
        clue.get("kind") == "internal-link"
        and clue.get("passage") == source
        and clue.get("target") == target
        for clue in clues
    )


def build_plan(review_path: Path, review: dict[str, Any], host: dict[str, Any]) -> dict[str, Any]:
    passages_by_title = {row["title"]: row for row in host["passages"]}
    clues = host["candidate_clues"]
    series_plans: list[dict[str, Any]] = []
    all_nodes: list[dict[str, Any]] = []
    for series in review.get("series", []):
        series_nodes: list[dict[str, Any]] = []
        for node in series.get("nodes", []):
            start = passages_by_title[node["storyStart"]]
            source = passages_by_title.get(node["naturalSource"])
            scanned = [start] if source is None or source["pid"] == start["pid"] else [source, start]
            expressions = observed_conditions(scanned)
            contract = KNOWN_CONTRACTS.get(node["eventId"])
            blockers = list(dict.fromkeys(node.get("blockers", [])))
            if contract is None:
                blockers.append("observed-conditions-require-semantic-classification" if expressions
                                else "no-boundary-condition-observed-review-enclosing-source")
                blockers.append("automatic-remedy-not-approved")
                blockers.append("adapter-family-classification-pending")
                blockers.append("risk-classification-pending")
                blockers.append("external-writes-not-inventoried")
                blockers.append("cleanup-and-reversibility-not-audited")
            if source is None:
                blockers.append("natural-source-passage-not-resolved-by-exact-title")
            elif not direct_link(clues, source["title"], start["title"]):
                blockers.append("natural-source-to-story-start-direct-link-not-observed")

            requirements = []
            remedies = []
            if contract:
                requirements = [
                    {**requirement, "status": "implemented-contract", "evidence": "scripts/CE_StoryCatalog.js"}
                    for requirement in contract["requirements"]
                ]
                remedies = [
                    {"requirementId": requirement["id"], "strategy": requirement["action"],
                     "status": "implemented-not-verified"}
                    for requirement in contract["requirements"]
                ]

            risk_signals = sorted({
                blocker for blocker in blockers
                if any(token in blocker for token in ("combat", "captivity", "high-risk", "external-write", "pregnancy", "body-state", "restraint", "overlay"))
            })
            if contract:
                trigger = contract["triggerStrategy"]
            elif source is not None and direct_link(clues, source["title"], start["title"]):
                trigger = "source-entry-planned"
            else:
                trigger = "undetermined"

            planned_node = {
                "eventId": node["eventId"],
                "storyStart": node["storyStart"],
                "naturalSource": node["naturalSource"],
                "adaptationStatus": node["adaptationStatus"] if contract else "candidate",
                "requirements": requirements,
                "remedies": remedies,
                "allowedPaths": contract["allowedPaths"] if contract else [],
                "temporaryState": [],
                "cleanup": {
                    "status": "implemented-not-verified" if contract else "unassessed",
                    "strategy": "transaction-compensation" if contract else None,
                },
                "validate": ["adapter-inspect", "story-start-watchdog"] if contract else [],
                "riskLevel": contract["risk"] if contract else "unassessed",
                "riskSignals": risk_signals,
                "reversible": True if contract else None,
                "externalWrites": [],
                "triggerStrategy": trigger,
                "adapterFamilies": contract["adapterFamilies"] if contract else [],
                "blockers": list(dict.fromkeys(blockers)),
                "sourceEvidence": {
                    "storyStart": {"pid": start["pid"], "sha256": start["content_sha256"]},
                    "naturalSourceResolved": source is not None,
                    "directStaticLinkObserved": bool(source and direct_link(clues, source["title"], start["title"])),
                    "scannedPassages": [
                        {"title": row["title"], "pid": row["pid"], "sha256": row["content_sha256"]}
                        for row in scanned
                    ],
                    "observedConditionExpressions": expressions,
                },
            }
            series_nodes.append(planned_node)
            all_nodes.append(planned_node)
        series_plans.append({
            "seriesKey": series["seriesKey"],
            "nodes": series_nodes,
        })

    unresolved = [row for row in all_nodes if row["riskLevel"] == "unassessed"]
    return {
        "schemaVersion": 1,
        "batchIds": review["batchIds"],
        "planStatus": "source-inventory-with-unresolved-semantics",
        "host": {"version": HOST_VERSION, "sha256": HOST_SHA256},
        "reviewInput": {"file": str(review_path), "sha256": sha256(review_path)},
        "method": {
            "conditionScope": "exact storyStart plus exact-title naturalSource when resolvable",
            "conditionExtraction": "literal SugarCube if/elseif/unless expressions",
            "nonInferenceRule": "tokens and expressions are evidence only; no condition, remedy, adapter family or risk is inferred from names",
        },
        "series": series_plans,
        "summary": {
            "series": len(series_plans),
            "nodes": len(all_nodes),
            "implementedContracts": len(all_nodes) - len(unresolved),
            "unresolvedSemanticPlans": len(unresolved),
            "observedConditionExpressions": sum(len(row["sourceEvidence"]["observedConditionExpressions"]) for row in all_nodes),
            "automaticRemediesApproved": sum(len(row["remedies"]) for row in all_nodes),
            "verifiedNodes": 0,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--review", type=Path, action="append", required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()

    if sha256(args.host) != HOST_SHA256:
        raise SystemExit("host SHA-256 does not match frozen DoL 0.5.10.12 build")
    host = extract_catalog(args.host, host_version=HOST_VERSION, include_content=True)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for review_path in args.review:
        review = load(review_path)
        plan = build_plan(review_path, review, host)
        batch = plan["batchIds"][0]
        output = args.output_dir / f"m5-condition-plan-{batch}.json"
        output.write_text(json.dumps(plan, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"wrote {output}: {plan['summary']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
