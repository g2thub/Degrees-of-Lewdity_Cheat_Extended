#!/usr/bin/env python3
"""Deterministically classify the unresolved Wave 3B candidate risk backlog."""

from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_WORKLIST = ROOT / "data/story-node-worklist-0.5.10.12.json"
HOST_REF_RE = re.compile(r"^host:d6b1e6ac(?:8)?ba2:passage:\d+$")
CLASSIFICATION_BLOCKER = "risk-classification-pending"

# Highest-risk source signal wins. The generic external-write inventory blocker is
# deliberately excluded from the corpus because it describes missing evidence,
# not a proven external write.
R3_RE = re.compile(
    r"(?:\bpregnan\w*\b|\bbirth\w*\b|\bending\w*\b|\bhopeless\b|"
    r"\bexternal[- ](?:write|reputation)\b|\blocalstorage\b|\bindexeddb\b|"
    r"\bsave\.|\binitialisation\b)",
    re.IGNORECASE,
)
R2_RE = re.compile(
    r"(?:\bcombat\b|\bfight\w*\b|\brape\b|\babduction\b|\bcaptur\w*\b|"
    r"\bcaptiv\w*\b|\brestraint\w*\b|\bbound\b|\barrest\w*\b|\bcrime\b|"
    r"\bprison\b|\bpunish\w*\b|\bpillory\b|\boverlay\b|\bcoerc\w*\b|"
    r"\bconsent\b|\bhigh-risk\b|\bhypnosis\b|\brescue\b|\binjury\b|"
    r"\bbody-modification\b|\bmedical-photo\b|\bnight-guard\b)",
    re.IGNORECASE,
)

ASSIGNMENTS = {
    "R1": (
        "Wave 3A bounded-state adapter team",
        "complete semantic condition, adapter-family, remedy, and rollback contracts before source adaptation",
    ),
    "R2": (
        "Wave 3C lifecycle adapter team",
        "complete lifecycle and cleanup contracts and obtain explicit high-risk approval before source adaptation",
    ),
    "R3": (
        "Wave 3D policy hold",
        "resolve external-write or terminal-state policy and obtain explicit R3 approval before source adaptation",
    ),
}


def is_wave3b_node(node: dict[str, Any]) -> bool:
    """Select the M5 G0-04..06 unresolved cohort from stable source evidence."""
    return (
        node.get("adaptationStatus") == "candidate"
        and node.get("m5PlanStatus") == "complete-with-explicit-blockers"
        and "adapter-family-classification-pending" in node.get("blockers", [])
        and any(HOST_REF_RE.match(str(ref)) for ref in node.get("sourceRefs", []))
    )


def classification_corpus(node: dict[str, Any]) -> str:
    blockers = [
        blocker for blocker in node.get("blockers", [])
        if blocker not in {"external-writes-not-inventoried", CLASSIFICATION_BLOCKER}
    ]
    conditions: list[str] = []
    for row in node.get("sourceEvidence", {}).get("observedConditionExpressions", []):
        conditions.append(str(row.get("expression", "")))
        conditions.extend(str(token) for token in row.get("stateTokens", []))
    return "\n".join(str(value) for value in [
        node.get("eventId", ""),
        node.get("title", ""),
        node.get("naturalSource", ""),
        node.get("storyStart", ""),
        *blockers,
        *conditions,
    ])


def classify(node: dict[str, Any]) -> str:
    corpus = classification_corpus(node)
    if R3_RE.search(corpus):
        return "R3"
    if R2_RE.search(corpus):
        return "R2"
    # Every Wave 3B node has observed mutable conditions and unresolved adapter,
    # remedy, external-write inventory, and cleanup contracts, so none is R0.
    return "R1"


def expected_fields(node: dict[str, Any]) -> tuple[str, str, str]:
    risk = classify(node)
    owner, next_action = ASSIGNMENTS[risk]
    return risk, owner, next_action


def update(data: dict[str, Any]) -> tuple[Counter[str], int]:
    distribution: Counter[str] = Counter()
    touched = 0
    for node in data.get("nodes", []):
        if not is_wave3b_node(node):
            continue
        risk, owner, next_action = expected_fields(node)
        distribution[risk] += 1
        node["riskLevel"] = risk
        node["owner"] = owner
        node["nextAction"] = next_action
        node["blockers"] = [
            blocker for blocker in node.get("blockers", [])
            if blocker != CLASSIFICATION_BLOCKER
        ]
        touched += 1
    return distribution, touched


def mismatches(data: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    for node in data.get("nodes", []):
        if not is_wave3b_node(node):
            continue
        risk, owner, next_action = expected_fields(node)
        event_id = node.get("eventId", "<missing-event-id>")
        for field, expected in (
            ("riskLevel", risk), ("owner", owner), ("nextAction", next_action)
        ):
            if node.get(field) != expected:
                errors.append(f"{event_id}: {field}={node.get(field)!r}, expected {expected!r}")
        if CLASSIFICATION_BLOCKER in node.get("blockers", []):
            errors.append(f"{event_id}: obsolete {CLASSIFICATION_BLOCKER} remains")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, default=DEFAULT_WORKLIST)
    parser.add_argument("--write", action="store_true", help="write classifications; default is check-only")
    args = parser.parse_args()
    data = json.loads(args.worklist.read_text(encoding="utf-8"))

    if args.write:
        distribution, touched = update(data)
        if touched != 76:
            raise SystemExit(f"expected exactly 76 Wave 3B nodes, found {touched}")
        args.worklist.write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print(f"classified {touched} Wave 3B nodes: {dict(sorted(distribution.items()))}")
        return 0

    targets = [node for node in data.get("nodes", []) if is_wave3b_node(node)]
    if len(targets) != 76:
        raise SystemExit(f"expected exactly 76 Wave 3B nodes, found {len(targets)}")
    errors = mismatches(data)
    if errors:
        print("\n".join(errors))
        return 1
    distribution = Counter(classify(node) for node in targets)
    print(f"verified 76 Wave 3B classifications: {dict(sorted(distribution.items()))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
