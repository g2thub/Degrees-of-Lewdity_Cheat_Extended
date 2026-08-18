#!/usr/bin/env python3
"""Validate semantic M4 review artifacts before catalog integration."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


ALLOWED_STATUSES = {"candidate", "condition-planned", "source-adapted"}


def load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def _nonempty(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def validate(catalog: dict[str, Any], batches: dict[str, Any], reviews: list[dict[str, Any]]) -> tuple[list[str], dict[str, int]]:
    errors: list[str] = []
    catalog_keys = {item.get("seriesKey") for item in catalog.get("series", [])}
    expected_by_batch = {
        batch.get("batchId"): {item.get("seriesKey") for item in batch.get("series", [])}
        for batch in batches.get("batches", [])
    }
    expected_keys = set().union(*expected_by_batch.values()) if expected_by_batch else set()
    if catalog_keys != expected_keys:
        errors.append("series catalog and review batches do not contain the same series keys")

    reviewed: dict[str, dict[str, Any]] = {}
    event_ids: set[str] = set()
    partitioned = excluded = nodes = 0
    for review in reviews:
        batch_ids = review.get("batchIds")
        if not isinstance(batch_ids, list) or not batch_ids:
            errors.append("review artifact must declare a non-empty batchIds array")
            batch_ids = []
        allowed_keys = set()
        for batch_id in batch_ids:
            if batch_id not in expected_by_batch:
                errors.append(f"unknown review batch: {batch_id}")
            allowed_keys.update(expected_by_batch.get(batch_id, set()))
        for item in review.get("series", []):
            key = item.get("seriesKey")
            if key in reviewed:
                errors.append(f"series reviewed more than once: {key}")
                continue
            reviewed[key] = item
            if key not in allowed_keys:
                errors.append(f"series is not assigned to declared batches: {key}")
            disposition = item.get("disposition")
            evidence = item.get("sourceEvidence")
            if not isinstance(evidence, list) or not evidence:
                errors.append(f"series lacks sourceEvidence: {key}")
            if disposition == "excluded":
                excluded += 1
                exclusion = item.get("exclusionEvidence")
                if not (_nonempty(exclusion) or isinstance(exclusion, list) and exclusion):
                    errors.append(f"excluded series lacks exclusionEvidence: {key}")
                if item.get("nodes"):
                    errors.append(f"excluded series must not declare nodes: {key}")
                continue
            if disposition != "partitioned":
                errors.append(f"series disposition must be partitioned or excluded: {key}")
                continue
            partitioned += 1
            series_nodes = item.get("nodes")
            if not isinstance(series_nodes, list) or not series_nodes:
                errors.append(f"partitioned series has no nodes: {key}")
                continue
            for node in series_nodes:
                node_disposition = node.get("disposition", "included")
                if node_disposition == "excluded":
                    exclusion = node.get("exclusionEvidence")
                    if not (_nonempty(exclusion) or isinstance(exclusion, list) and exclusion):
                        errors.append(f"excluded node lacks exclusionEvidence: {node.get('title', '<unknown>')}")
                    continue
                if node_disposition != "included":
                    errors.append(f"node disposition must be included or excluded: {node.get('title', '<unknown>')}")
                nodes += 1
                event_id = node.get("eventId")
                if not _nonempty(event_id):
                    errors.append(f"node lacks eventId in series: {key}")
                elif event_id in event_ids:
                    errors.append(f"duplicate eventId: {event_id}")
                else:
                    event_ids.add(event_id)
                for field in ("title", "naturalSource", "storyStart"):
                    if not _nonempty(node.get(field)):
                        errors.append(f"node {event_id or '<unknown>'} lacks {field}")
                if not isinstance(node.get("sourceRefs"), list) or not node["sourceRefs"]:
                    errors.append(f"node {event_id or '<unknown>'} lacks sourceRefs")
                status = node.get("adaptationStatus")
                if status not in ALLOWED_STATUSES:
                    errors.append(f"node {event_id or '<unknown>'} has invalid M4 status: {status}")
                if node.get("verified") is True:
                    errors.append(f"M4 review cannot verify node: {event_id or '<unknown>'}")

    missing = expected_keys - set(reviewed)
    unknown = set(reviewed) - expected_keys
    if missing:
        errors.append(f"{len(missing)} catalog series lack M4 review")
    if unknown:
        errors.append(f"{len(unknown)} reviewed series are absent from catalog")
    metrics = {
        "catalogSeries": len(catalog_keys),
        "reviewedSeries": len(set(reviewed) & catalog_keys),
        "partitionedSeries": partitioned,
        "excludedSeries": excluded,
        "includedNodes": nodes,
    }
    return errors, metrics


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("batches", type=Path)
    parser.add_argument("reviews", type=Path, nargs="+")
    args = parser.parse_args()
    errors, metrics = validate(load(args.catalog), load(args.batches), [load(path) for path in args.reviews])
    print(json.dumps({"ok": not errors, "metrics": metrics, "errors": errors}, ensure_ascii=False, sort_keys=True))
    return 0 if not errors else 1


if __name__ == "__main__":
    raise SystemExit(main())
