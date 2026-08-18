#!/usr/bin/env python3
"""Audit the cross-file story review pipeline without making review decisions.

This is deliberately a read-only consistency check.  It verifies that the
series catalog, G0 batches, source queue, review ledger, and an optional
completed review batch refer to the same frozen host and extractor input.
It never changes dispositions, assigns slots, or promotes a node.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

from build_story_series_batches import validate_batches
try:
    from validate_story_ledger import validate_semantics
except ModuleNotFoundError as exc:  # Keep the cross-file audit usable without optional jsonschema.
    if exc.name != "jsonschema":
        raise
    validate_semantics = None


EXPECTED_SERIES = 99
VALID_DISPOSITIONS = {"pending", "included", "excluded", "merged"}


def _load(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as handle:
        value = json.load(handle)
    if not isinstance(value, dict):
        raise ValueError(f"{path}: expected a JSON object")
    return value


def _same(errors: list[str], label: str, values: list[Any]) -> None:
    distinct = {json.dumps(value, ensure_ascii=False, sort_keys=True) for value in values}
    if len(distinct) > 1:
        errors.append(f"{label}: inconsistent values")


def _count_summary(errors: list[str], label: str, expected: dict[str, int], actual: Counter[str]) -> None:
    observed = dict(sorted(actual.items()))
    wanted = dict(sorted(expected.items()))
    if observed != wanted:
        errors.append(f"{label}: expected {wanted}, observed {observed}")


def _basic_ledger_semantics(ledger: dict[str, Any]) -> list[str]:
    """Dependency-free subset used when jsonschema is not installed."""
    errors: list[str] = []
    records = ledger.get("records", [])
    for field in ("candidateKey", "eventId", "slotId"):
        values = [row.get(field) for row in records if field == "candidateKey" or row.get(field) is not None]
        if len(values) != len(set(values)):
            errors.append(f"records: duplicate {field}")
    slots = ledger.get("reviewSlots", [])
    slot_ids = [slot.get("slotId") for slot in slots]
    if len(slot_ids) != len(set(slot_ids)):
        errors.append("reviewSlots: duplicate slotId")
    return errors


def audit_pipeline(
    catalog: dict[str, Any],
    batches: dict[str, Any],
    ledger: dict[str, Any],
    queue: dict[str, Any],
    queue_summary: dict[str, Any] | None = None,
    review_batch: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Return deterministic errors and progress metrics for pipeline inputs."""
    errors: list[str] = []
    series = catalog.get("series", [])
    keys = [item.get("seriesKey") for item in series if isinstance(item, dict)]
    if len(series) != EXPECTED_SERIES:
        errors.append(f"catalog: expected {EXPECTED_SERIES} series, observed {len(series)}")
    if len(keys) != len(set(keys)):
        errors.append("catalog: duplicate seriesKey values")
    errors.extend(f"batches: {error}" for error in validate_batches(catalog, batches))

    # A frozen review set must have exactly one host and extractor identity.
    host = queue.get("host", {})
    host_version = host.get("version")
    host_sha = host.get("sha256")
    extractor_sha = queue.get("extractorInput", {}).get("sha256")
    _same(errors, "host.version", [host_version, ledger.get("host", {}).get("version")])
    _same(errors, "host.sha256", [host_sha, ledger.get("host", {}).get("sha256")])
    _same(errors, "extractor.sha256", [extractor_sha, ledger.get("extractorInput", {}).get("sha256")])
    _same(errors, "host.version across review batch", [host_version, (review_batch or {}).get("host", {}).get("version")]) if review_batch else None
    if review_batch:
        _same(errors, "host.sha256 across review batch", [host_sha, review_batch.get("host", {}).get("sha256")])
        _same(errors, "extractor.sha256 across review batch", [extractor_sha, review_batch.get("source", {}).get("extractorSha256")])

    entities = queue.get("entities", [])
    entity_map = {row.get("key"): row for row in entities if isinstance(row, dict)}
    if len(entity_map) != len(entities):
        errors.append("queue: duplicate or missing entity keys")
    queue_summary_data = queue.get("summary", {})
    if queue_summary is not None:
        if queue_summary.get("queueDigest") != queue.get("queueDigest"):
            errors.append("queue summary: queueDigest does not match queue")
        if queue_summary.get("summary") != queue_summary_data:
            errors.append("queue summary: summary does not match queue")
        if queue_summary.get("host") != host:
            errors.append("queue summary: host does not match queue")

    records = ledger.get("records", [])
    record_dispositions = Counter(record.get("disposition") for record in records)
    for index, record in enumerate(records):
        for source in record.get("sourceEntities", []):
            key = source.get("entityKey")
            if key not in entity_map:
                errors.append(f"ledger.records.{index}: source entity {key!r} is absent from queue")
        for evidence in record.get("sourceEvidence", []):
            key = evidence.get("sourceEntityKey")
            if key not in {source.get("entityKey") for source in record.get("sourceEntities", [])}:
                errors.append(f"ledger.records.{index}: evidence references unlisted source entity {key!r}")
    semantic_errors = validate_semantics(ledger) if validate_semantics else _basic_ledger_semantics(ledger)
    errors.extend(f"ledger: {error}" for error in semantic_errors)

    batch_metrics: dict[str, Any] = {}
    if review_batch is not None:
        items = review_batch.get("items", [])
        item_keys = [item.get("candidateKey") for item in items]
        if len(item_keys) != len(set(item_keys)):
            errors.append("review batch: duplicate candidateKey values")
        for index, item in enumerate(items):
            if item.get("candidateKey") not in entity_map:
                errors.append(f"review batch.items.{index}: candidateKey is absent from queue")
            if item.get("disposition") not in VALID_DISPOSITIONS:
                errors.append(f"review batch.items.{index}: invalid disposition")
        actual = Counter(item.get("disposition") for item in items)
        declared = review_batch.get("summary", {})
        for disposition in VALID_DISPOSITIONS:
            if declared.get(disposition, 0) != actual.get(disposition, 0):
                errors.append(f"review batch summary: {disposition} does not match items")
        if declared.get("reviewed") != len(items):
            errors.append("review batch summary: reviewed does not match items")
        batch_metrics = {"reviewed": len(items), "dispositions": dict(sorted(actual.items()))}

    series_statuses = Counter(item.get("status") for item in series)
    metrics = {
        "series": {"total": len(series), "byStatus": dict(sorted(series_statuses.items()))},
        "batches": {"total": len(batches.get("batches", [])), "seriesCovered": len({item.get("seriesKey") for batch in batches.get("batches", []) for item in batch.get("series", [])})},
        "sourceEntities": {"total": len(entities), "byType": dict(sorted(Counter(row.get("type") for row in entities).items()))},
        "ledger": {"records": len(records), "byDisposition": dict(sorted(record_dispositions.items()))},
        "reviewBatch": batch_metrics,
    }
    return {"errors": sorted(set(errors)), "metrics": metrics, "frozenHost": {"version": host_version, "sha256": host_sha, "extractorSha256": extractor_sha}}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("batches", type=Path)
    parser.add_argument("ledger", type=Path)
    parser.add_argument("queue", type=Path)
    parser.add_argument("--queue-summary", type=Path)
    parser.add_argument("--review-batch", type=Path)
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args(argv)
    try:
        report = audit_pipeline(_load(args.catalog), _load(args.batches), _load(args.ledger), _load(args.queue), _load(args.queue_summary) if args.queue_summary else None, _load(args.review_batch) if args.review_batch else None)
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(f"audit failed: {exc}", file=sys.stderr)
        return 2
    if args.as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True))
    else:
        print(f"story review pipeline: {'valid' if not report['errors'] else 'invalid'}")
        for error in report["errors"]:
            print(f"error: {error}")
    return 1 if report["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
