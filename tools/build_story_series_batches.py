#!/usr/bin/env python3
"""Create and validate deterministic G0 series-review batches.

The batches are project-management evidence only.  They do not decide story
boundaries and never promote a series or node to a completed state.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


EXPECTED_SERIES = 99
SCHEMA_VERSION = 1


def build_batches(catalog: dict[str, Any], *, batch_size: int = 10) -> dict[str, Any]:
    series = catalog.get("series")
    if not isinstance(series, list) or len(series) != EXPECTED_SERIES:
        raise ValueError(f"catalog must contain exactly {EXPECTED_SERIES} series")
    if batch_size < 1:
        raise ValueError("batch size must be positive")
    keys = [item.get("seriesKey") for item in series]
    if any(not isinstance(key, str) or not key.strip() for key in keys):
        raise ValueError("every series must have a non-empty seriesKey")
    if len(set(keys)) != len(keys):
        raise ValueError("catalog contains duplicate seriesKey values")

    batches = []
    for offset in range(0, len(series), batch_size):
        members = series[offset : offset + batch_size]
        ordinal = offset // batch_size + 1
        batches.append({
            "batchId": f"G0-{ordinal:02d}",
            "packetId": f"story-source-packet-0.5.10.12-G0-{ordinal:02d}",
            "status": "queued",
            "packetOwner": "Luna",
            "boundaryReviewer": "Sol",
            "nextAction": "build source packet, trace natural source, and review series boundary",
            "sourceEntityScope": "pending queue; entity-to-series linkage is unresolved until semantic review",
            "series": [
                {
                    "seriesKey": item["seriesKey"],
                    "title": item.get("title", ""),
                    "catalogStatus": item.get("status", "cataloged"),
                    "partitionStatus": "unresolved",
                    "owner": "Sol",
                    "nextAction": "confirm player-visible boundary from source evidence",
                }
                for item in members
            ],
        })
    return {
        "schemaVersion": SCHEMA_VERSION,
        "gameVersion": catalog.get("gameVersion"),
        "sourceCatalog": "data/story-series-catalog-0.5.10.12.json",
        "denominator": {"expected": EXPECTED_SERIES, "covered": len(series), "frozen": False},
        "workflow": "G0",
        "batches": batches,
    }


def validate_batches(catalog: dict[str, Any], batches: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    series = catalog.get("series", [])
    expected = {item.get("seriesKey") for item in series}
    seen: list[str] = []
    rows = batches.get("batches")
    if batches.get("schemaVersion") != SCHEMA_VERSION:
        errors.append("unsupported batch schemaVersion")
    if batches.get("workflow") != "G0":
        errors.append("workflow must be G0")
    if not isinstance(rows, list) or not rows:
        return errors + ["batches must be a non-empty list"]
    for batch in rows:
        if batch.get("status") not in {"queued", "in-review", "complete"}:
            errors.append(f"{batch.get('batchId')}: invalid status")
        if batch.get("packetOwner") != "Luna" or batch.get("boundaryReviewer") != "Sol":
            errors.append(f"{batch.get('batchId')}: missing role assignment")
        for item in batch.get("series", []):
            key = item.get("seriesKey")
            seen.append(key)
            if key not in expected:
                errors.append(f"unknown series {key}")
            if item.get("partitionStatus") not in {"unresolved", "partitioned", "excluded"}:
                errors.append(f"{key}: invalid partitionStatus")
            if item.get("partitionStatus") == "partitioned" and not item.get("boundaryEvidence"):
                errors.append(f"{key}: partitioned item lacks boundaryEvidence")
            if item.get("partitionStatus") == "partitioned" and item.get("catalogStatus") != "partitioned":
                errors.append(f"{key}: catalogStatus must be partitioned before partitionStatus can be partitioned")
    if len(seen) != len(set(seen)):
        errors.append("series appears in more than one batch")
    if set(seen) != expected:
        errors.append(f"batch coverage is {len(set(seen))}/{len(expected)}")
    denominator = batches.get("denominator", {})
    if denominator.get("covered") != len(seen) or denominator.get("expected") != EXPECTED_SERIES:
        errors.append("denominator does not match batch coverage")
    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check", type=Path, help="validate an existing batch file")
    parser.add_argument("--batch-size", type=int, default=10)
    args = parser.parse_args(argv)
    try:
        catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
        if args.check:
            batches = json.loads(args.check.read_text(encoding="utf-8"))
            errors = validate_batches(catalog, batches)
            if errors:
                for error in errors:
                    print(f"error: {error}", file=sys.stderr)
                return 1
            print(f"valid: {args.check}")
            return 0
        if not args.output:
            parser.error("--output is required when generating batches")
        batches = build_batches(catalog, batch_size=args.batch_size)
        errors = validate_batches(catalog, batches)
        if errors:
            raise ValueError("; ".join(errors))
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(batches, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"wrote: {args.output}")
        return 0
    except (OSError, ValueError, TypeError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
