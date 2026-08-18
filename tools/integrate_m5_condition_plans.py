#!/usr/bin/env python3
"""Integrate M5 condition/adaptation plans without promoting runtime status."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

PLAN_FIELDS = (
    "requirements", "remedies", "allowedPaths", "temporaryState", "cleanup",
    "validate", "riskLevel", "reversible", "externalWrites", "adapterFamilies",
    "triggerStrategy", "sourceEvidence",
)


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def flatten(paths):
    plans = {}
    summaries = []
    for path in paths:
        artifact = load(path)
        summaries.append({"path": str(path), "summary": artifact.get("summary", {})})
        for series in artifact.get("series", []):
            for node in series.get("nodes", []):
                event_id = node.get("eventId")
                if event_id in plans:
                    raise ValueError(f"duplicate M5 eventId: {event_id}")
                plans[event_id] = node
    return plans, summaries


def integrate(worklist, plans):
    nodes = []
    missing = []
    for old in worklist.get("nodes", []):
        event_id = old.get("eventId")
        plan = plans.get(event_id)
        if plan is None:
            missing.append(event_id)
            continue
        item = dict(old)
        for field in PLAN_FIELDS:
            if item.get("adaptationStatus") == "source-adapted" and field in {"triggerStrategy", "sourceEvidence"}:
                continue
            if field in plan:
                item[field] = plan[field]
        item["m5PlanStatus"] = "complete-with-explicit-blockers"
        if item.get("adaptationStatus") == "candidate":
            item["owner"] = "M5 condition planning"
            item["nextAction"] = "resolve typed condition, remedy, temporary-state, and rollback blockers before source adaptation"
            raw = plan.get("blockers", [])
            item["blockers"] = [b if isinstance(b, str) else b.get("code", "m5-blocker") for b in raw]
        nodes.append(item)
    if missing:
        raise ValueError(f"missing M5 plan for {len(missing)} worklist nodes")
    result = dict(worklist)
    result["nodes"] = nodes
    result["m5"] = {
        "status": "condition-plans-integrated",
        "plannedNodes": len(nodes),
        "verifiedNodes": sum(n.get("verified") is True for n in nodes),
        "e2e": "cancelled-by-product-policy",
        "verificationPolicy": "static-contract-only",
    }
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("worklist", type=Path)
    parser.add_argument("output_index", type=Path)
    parser.add_argument("plans", type=Path, nargs="+")
    args = parser.parse_args()
    worklist = load(args.worklist)
    plans, summaries = flatten(args.plans)
    result = integrate(worklist, plans)
    args.worklist.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    index = {
        "schemaVersion": 1,
        "gameVersion": result.get("gameVersion"),
        "status": "condition-plans-integrated-with-blockers",
        "nodes": len(result["nodes"]),
        "excludedPlanNodes": len(plans) - len(result["nodes"]),
        "verifiedNodes": 0,
        "e2e": "cancelled-by-product-policy",
        "verificationPolicy": "static-contract-only",
        "artifacts": summaries,
    }
    args.output_index.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"plannedNodes": len(result["nodes"]), "excludedPlanNodes": index["excludedPlanNodes"], "worklistNodes": len(result["nodes"]), "verifiedNodes": index["verifiedNodes"]}, sort_keys=True))


if __name__ == "__main__":
    main()
