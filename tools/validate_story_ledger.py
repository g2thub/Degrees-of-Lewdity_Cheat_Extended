#!/usr/bin/env python3
"""Validate the story review ledger schema and cross-record semantics."""

import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator


ACTIVE_SLOT_STATUSES = {"proposed", "assigned"}
EXPECTED_SLOT_IDS = {f"{group}{number}" for group in "ABCDEFGHIJ" for number in (1, 2)}
REVIEW_STAGE_ORDER = {
    "queued": 0,
    "triaged": 1,
    "boundary-reviewed": 2,
    "evidence-reviewed": 3,
    "ready-for-catalog": 4,
    "closed": 5,
}


def _duplicate_errors(items, field, prefix, *, ignore_none=False):
    indexes_by_value = {}
    for index, item in enumerate(items):
        value = item[field]
        if ignore_none and value is None:
            continue
        indexes_by_value.setdefault(value, []).append(index)

    errors = []
    for value, indexes in indexes_by_value.items():
        if len(indexes) > 1:
            locations = ", ".join(f"{prefix}.{index}.{field}" for index in indexes)
            errors.append(f"{locations}: duplicate {field} {value!r}")
    return errors


def validate_semantics(ledger):
    """Return deterministic errors for relationships JSON Schema cannot express."""
    slots = ledger["reviewSlots"]
    records = ledger["records"]
    errors = []

    errors.extend(_duplicate_errors(slots, "slotId", "reviewSlots"))
    errors.extend(_duplicate_errors(records, "candidateKey", "records"))
    errors.extend(_duplicate_errors(records, "eventId", "records", ignore_none=True))
    errors.extend(_duplicate_errors(records, "slotId", "records", ignore_none=True))
    actual_slot_ids = {slot["slotId"] for slot in slots}
    if actual_slot_ids != EXPECTED_SLOT_IDS:
        missing = sorted(EXPECTED_SLOT_IDS - actual_slot_ids)
        unexpected = sorted(actual_slot_ids - EXPECTED_SLOT_IDS)
        errors.append(
            "reviewSlots: must contain exactly A1 through J2; "
            f"missing={missing}, unexpected={unexpected}"
        )

    for index, record in enumerate(records):
        if record["reviewStage"] != "queued" and not record["owner"]:
            errors.append(f"records.{index}.owner: non-queued record must have an owner")

    records_by_candidate = {}
    for record in records:
        records_by_candidate.setdefault(record["candidateKey"], []).append(record)
    slots_by_id = {slot["slotId"]: slot for slot in slots}

    for index, slot in enumerate(slots):
        path = f"reviewSlots.{index}"
        status = slot["status"]
        if status == "unassigned":
            for field in ("candidateKey", "eventId", "owner"):
                if slot[field] is not None:
                    errors.append(f"{path}.{field}: unassigned slot reference must be null")
            continue
        if status == "unavailable":
            for field in ("candidateKey", "eventId"):
                if slot[field] is not None:
                    errors.append(f"{path}.{field}: unavailable slot reference must be null")
            if not slot["notes"].strip():
                errors.append(f"{path}.notes: unavailable slot must document the reviewed scope")
            continue
        if status not in ACTIVE_SLOT_STATUSES:
            continue
        if not slot["owner"]:
            errors.append(f"{path}.owner: {status} slot must have an owner")

        matches = records_by_candidate.get(slot["candidateKey"], [])
        if len(matches) != 1:
            errors.append(
                f"{path}.candidateKey: {status} slot must reference exactly one record; "
                f"found {len(matches)}"
            )
            continue

        record = matches[0]
        if record["eventId"] != slot["eventId"]:
            errors.append(f"{path}.eventId: does not match referenced record eventId")
        if record["slotId"] != slot["slotId"]:
            errors.append(f"{path}.slotId: referenced record does not point back to this slot")
        if record["disposition"] != "included":
            errors.append(f"{path}.candidateKey: {status} record must have disposition 'included'")
        if REVIEW_STAGE_ORDER[record["reviewStage"]] < REVIEW_STAGE_ORDER["evidence-reviewed"]:
            errors.append(f"{path}.candidateKey: {status} record must be at least evidence-reviewed")
        if not record["catalogHandoff"]:
            errors.append(f"{path}.candidateKey: {status} record must have a non-empty catalogHandoff")

    for index, record in enumerate(records):
        if record["slotId"] is None:
            continue
        path = f"records.{index}"
        slot = slots_by_id.get(record["slotId"])
        if slot is None:
            errors.append(f"{path}.slotId: does not reference a review slot")
            continue
        if slot["status"] not in ACTIVE_SLOT_STATUSES:
            errors.append(f"{path}.slotId: record must reference a proposed or assigned slot")
            continue
        if slot["candidateKey"] != record["candidateKey"]:
            errors.append(f"{path}.candidateKey: does not match referenced slot candidateKey")
        if slot["eventId"] != record["eventId"]:
            errors.append(f"{path}.eventId: does not match referenced slot eventId")

    return errors


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("ledger", type=Path)
    parser.add_argument("schema", type=Path)
    args = parser.parse_args(argv)
    with args.schema.open(encoding="utf-8") as handle:
        schema = json.load(handle)
    with args.ledger.open(encoding="utf-8") as handle:
        ledger = json.load(handle)
    Draft202012Validator.check_schema(schema)
    errors = sorted(Draft202012Validator(schema).iter_errors(ledger), key=lambda error: list(error.path))
    if errors:
        for error in errors:
            location = ".".join(str(part) for part in error.path) or "<root>"
            print(f"{location}: {error.message}")
        return 1
    semantic_errors = validate_semantics(ledger)
    if semantic_errors:
        for error in semantic_errors:
            print(error)
        return 1
    print(f"valid: {args.ledger} against {args.schema}, including semantic checks")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
