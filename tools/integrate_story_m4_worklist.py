#!/usr/bin/env python3
"""Integrate M4 semantic review nodes into the partition worklist.

The review artifacts are evidence, not runtime verification.  This command
updates the series-level partition status and rebuilds the worklist while
preserving existing runtime node definitions verbatim (source-adapted and
verified definitions).  Candidate review nodes receive one accountable owner, next
action, and blocker contract so they can be dispatched consistently.
"""

from __future__ import annotations

import argparse
import glob
import json
import sys
from pathlib import Path
from typing import Any


EXPECTED_SERIES = 99
EXPECTED_INCLUDED_NODES = 453
CANONICAL_OWNER = "M4 semantic review"
CANONICAL_NEXT_ACTION = "inventory enclosing conditions and immediate bootstrap state before condition planning"
CANONICAL_BLOCKERS = ["condition-inventory-pending"]
PLANNED_OWNER = "M5 condition planning"
PLANNED_NEXT_ACTION = "complete typed requirements, remedies, and allowed paths before source adaptation"
PLANNED_BLOCKERS = ["typed-condition-contract-pending"]
PRESERVED_RUNTIME_STATUSES = {"source-adapted", "verified"}


def load(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as handle:
        value = json.load(handle)
    if not isinstance(value, dict):
        raise ValueError(f"{path}: expected JSON object")
    return value


def review_paths(root: Path) -> list[Path]:
    paths = sorted(root.glob("*semantic-review*.json"))
    paths.extend(sorted((root / "m4-semantic-reviews").glob("*.json")))
    return sorted(set(paths))


def integrate(catalog: dict[str, Any], worklist: dict[str, Any], reviews: list[dict[str, Any]]) -> dict[str, Any]:
    catalog_series = catalog.get("series", [])
    if len(catalog_series) != EXPECTED_SERIES:
        raise ValueError(f"catalog must contain {EXPECTED_SERIES} series")
    reviewed: dict[str, dict[str, Any]] = {}
    nodes: dict[str, dict[str, Any]] = {}
    for artifact in reviews:
        for row in artifact.get("series", []):
            key = row.get("seriesKey")
            if key in reviewed:
                raise ValueError(f"series reviewed more than once: {key}")
            reviewed[key] = row
            for node in row.get("nodes", []):
                if node.get("disposition", "included") == "excluded":
                    continue
                event_id = node.get("eventId")
                if not event_id or event_id in nodes:
                    raise ValueError(f"duplicate or missing eventId: {event_id}")
                nodes[event_id] = node | {"seriesKey": key}
    catalog_keys = {row.get("seriesKey") for row in catalog_series}
    if set(reviewed) != catalog_keys:
        raise ValueError("M4 reviews do not cover exactly the catalog series")
    if len(nodes) != EXPECTED_INCLUDED_NODES:
        raise ValueError(f"expected {EXPECTED_INCLUDED_NODES} included nodes, observed {len(nodes)}")

    existing = {row.get("eventId"): row for row in worklist.get("nodes", [])}
    merged: list[dict[str, Any]] = []
    for event_id in sorted(nodes):
        reviewed_node = nodes[event_id]
        existing_status = existing.get(event_id, {}).get("adaptationStatus")
        if existing_status in PRESERVED_RUNTIME_STATUSES:
            # Existing runtime definitions are authoritative and are copied
            # without normalization or field loss.
            item = existing[event_id].copy()
            expected_verified = existing_status == "verified"
            if item.get("verified") is not expected_verified:
                raise ValueError(
                    f"existing node verification disagrees with adaptationStatus: {event_id}"
                )
        else:
            item = reviewed_node.copy()
            item["partitionStatus"] = "partitioned"
            item["verified"] = False
            if item.get("adaptationStatus") == "verified":
                raise ValueError(f"M4 review cannot add verified node: {event_id}")
            if item.get("adaptationStatus") == "candidate":
                item["owner"] = CANONICAL_OWNER
                item["nextAction"] = CANONICAL_NEXT_ACTION
                item["blockers"] = list(CANONICAL_BLOCKERS)
            elif item.get("adaptationStatus") == "condition-planned":
                item["owner"] = PLANNED_OWNER
                item["nextAction"] = PLANNED_NEXT_ACTION
                item["blockers"] = list(PLANNED_BLOCKERS)
        merged.append(item)

    result = {
        "schemaVersion": worklist.get("schemaVersion", 1),
        "gameVersion": catalog.get("gameVersion"),
        "seriesCatalog": worklist.get("seriesCatalog", "data/story-series-catalog-0.5.10.12.json"),
        "sourceType": "partition-review-worklist",
        "nodes": merged,
    }
    return result


def update_catalog(catalog: dict[str, Any]) -> dict[str, Any]:
    result = json.loads(json.dumps(catalog, ensure_ascii=False))
    for row in result["series"]:
        row["status"] = "partitioned"
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("worklist", type=Path)
    parser.add_argument("review_dir", type=Path, help="directory containing M4 review artifacts")
    parser.add_argument("--write-catalog", action="store_true")
    parser.add_argument("--write-worklist", action="store_true")
    args = parser.parse_args(argv)
    try:
        catalog = load(args.catalog)
        worklist = load(args.worklist)
        paths = review_paths(args.review_dir)
        if not paths:
            raise ValueError(f"no M4 review artifacts found in {args.review_dir}")
        reviews = [load(path) for path in paths]
        result = integrate(catalog, worklist, reviews)
        updated_catalog = update_catalog(catalog)
        if args.write_worklist:
            args.worklist.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        if args.write_catalog:
            args.catalog.write_text(json.dumps(updated_catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps({"reviewArtifacts": len(paths), "series": len(updated_catalog["series"]), "includedNodes": len(result["nodes"]), "wroteCatalog": args.write_catalog, "wroteWorklist": args.write_worklist}, ensure_ascii=False, sort_keys=True))
        return 0
    except (OSError, ValueError, TypeError, json.JSONDecodeError) as exc:
        print(f"integration failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
