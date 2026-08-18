#!/usr/bin/env python3
"""Validate Story Launcher regression evidence without promoting any status.

This is deliberately separate from the completion gate.  It checks that an
evidence packet is auditable before it is consumed by the gate; it never
assumes that a declaration is proof and never changes the packet.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.5.10.12"
SHA256 = re.compile(r"^[0-9a-f]{64}$")
FIXTURE_CLASSES = {"new", "early", "mid", "late"}
CHECKS = {
    "story-start-renders",
    "failed-launch-compensates",
    "hooks-zero",
    "confirmations-enforced",
    "fingerprint-isolation",
}


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _is_hash(value: Any) -> bool:
    return isinstance(value, str) and bool(SHA256.fullmatch(value))


def validate_fixture_manifest(path: Path) -> list[str]:
    """Validate a fixture manifest and each listed file's digest.

    Synthetic manifests are accepted as planning inputs only.  Their
    provenance is checked by the fixture generator's validator when available.
    """
    errors: list[str] = []
    try:
        manifest = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"fixture manifest: {exc}"]
    if manifest.get("schemaVersion") != 1:
        errors.append("fixture manifest schemaVersion must be 1")
    entries = manifest.get("fixtures")
    if not isinstance(entries, list) or not entries:
        errors.append("fixture manifest must contain a non-empty fixtures array")
        return errors
    ids: set[str] = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("fixture manifest entry must be an object")
            continue
        fixture_id, filename, expected = entry.get("fixtureId"), entry.get("file"), entry.get("sha256")
        if not isinstance(fixture_id, str) or fixture_id in ids:
            errors.append(f"duplicate or invalid fixtureId: {fixture_id!r}")
        ids.add(fixture_id)
        if not isinstance(filename, str) or Path(filename).name != filename:
            errors.append(f"unsafe fixture filename: {filename!r}")
            continue
        fixture = path.parent / filename
        if not fixture.is_file():
            errors.append(f"fixture file is missing: {filename}")
        elif not _is_hash(expected) or _sha256(fixture) != expected:
            errors.append(f"fixture SHA-256 does not match manifest: {filename}")
    return errors


def validate_evidence(evidence: dict[str, Any], *, fixture_manifest: Path | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(evidence, dict):
        return ["evidence must be a JSON object"]
    for item in evidence.get("nodeE2E", []):
        if not isinstance(item, dict):
            errors.append("nodeE2E entries must be objects")
            continue
        event_id = item.get("eventId")
        if not isinstance(event_id, str) or not event_id.strip():
            errors.append("nodeE2E entry lacks eventId")
        fixtures = item.get("fixtures", [])
        if not isinstance(fixtures, list) or not set(fixtures) <= FIXTURE_CLASSES:
            errors.append(f"node {event_id!r} has invalid fixture classes")
        elif item.get("passed") is True and set(fixtures) != FIXTURE_CLASSES:
            errors.append(f"node {event_id!r} passed without new/early/mid/late fixtures")
        checks = {check.get("id") for check in item.get("checks", []) if isinstance(check, dict) and check.get("passed") is True}
        if item.get("passed") is True and checks != CHECKS:
            errors.append(f"node {event_id!r} passed without the complete regression check set")
        if item.get("passed") is True:
            if item.get("gameVersion") != VERSION:
                errors.append(f"node {event_id!r} has unsupported gameVersion")
            if not _is_hash(item.get("hostSha256")):
                errors.append(f"node {event_id!r} lacks a valid hostSha256")
            if not isinstance(item.get("approvedBy"), str) or not item["approvedBy"].strip():
                errors.append(f"node {event_id!r} lacks approvedBy")
    if fixture_manifest is not None:
        errors.extend(validate_fixture_manifest(fixture_manifest))
    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--fixture-manifest", type=Path)
    args = parser.parse_args(argv)
    try:
        evidence = json.loads(args.evidence.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"evidence input error: {exc}", file=sys.stderr)
        return 2
    errors = validate_evidence(evidence, fixture_manifest=args.fixture_manifest)
    if errors:
        print("invalid delivery evidence:", file=sys.stderr)
        print("\n".join(f"- {error}" for error in errors), file=sys.stderr)
        return 1
    print("valid delivery evidence")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
