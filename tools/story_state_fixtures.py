#!/usr/bin/env python3
"""Generate and validate deterministic synthetic state fixtures for Story Launcher.

These JSON files are planner inputs, not SugarCube save exports. They must never
be passed to Save.deserialize() or presented to users as importable saves.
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
DEFAULT_OUTPUT = ROOT / "fixtures" / "story-launcher" / "0.5.10.12"
HOST_VERSION = "0.5.10.12"
HOST_SHA256 = "d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a"
GENERATOR = "tools/story_state_fixtures.py"
FIXTURE_ID_RE = re.compile(r"^synthetic-[a-z0-9-]+$")
SHA256_RE = re.compile(r"^[0-9a-f]{64}$")
PRIVATE_KEYS = {"email", "realname", "username", "playername", "savename"}
VARIABLE_KEYS = {"passage", "combat", "event", "days", "hour", "minute"}


def _condition(condition_id: str, kind: str, current: Any, required: Any) -> dict[str, Any]:
    condition = {"id": condition_id, "kind": kind, "current": current, "required": required}
    condition["satisfied"] = evaluate_condition(condition)
    return condition


def evaluate_condition(condition: dict[str, Any]) -> bool:
    kind = condition["kind"]
    current = condition["current"]
    required = condition["required"]
    if kind == "equals":
        return current == required
    if kind == "number-min":
        return isinstance(current, (int, float)) and current >= required
    if kind == "time-window":
        return required["minInclusive"] <= current < required["maxExclusive"]
    if kind == "contains":
        return isinstance(current, list) and required in current
    raise ValueError(f"unsupported condition kind: {kind}")


def _fixture(fixture_id: str, progression: str, purpose: str, variables: dict[str, Any],
             conditions: list[dict[str, Any]]) -> dict[str, Any]:
    missing = [condition["id"] for condition in conditions if not condition["satisfied"]]
    return {
        "schemaVersion": 1,
        "fixtureId": fixture_id,
        "fixtureKind": "synthetic-planner-state",
        "host": {"gameVersion": HOST_VERSION, "sha256": HOST_SHA256},
        "provenance": {
            "generator": GENERATOR,
            "browserGenerated": False,
            "browserVerified": False,
            "importableSave": False,
            "containsPrivateData": False,
        },
        "scenario": {"progression": progression, "purpose": purpose},
        "snapshot": {"variables": variables, "conditions": conditions},
        "expected": {"missingConditionIds": missing},
    }


def build_fixtures() -> list[dict[str, Any]]:
    return [
        _fixture(
            "synthetic-new-game-minimal",
            "new-game",
            "Smallest deterministic state for planner defaults and empty collections.",
            {"passage": "Start", "combat": 0, "event": "", "days": 0, "hour": 7, "minute": 0},
            [],
        ),
        _fixture(
            "synthetic-early-game-hub",
            "early-game",
            "Stable hub-like state with ordinary navigation and daytime conditions.",
            {"passage": "Bedroom", "combat": 0, "event": "", "days": 3, "hour": 8, "minute": 0},
            [
                _condition("not-in-combat", "equals", 0, 0),
                _condition("daytime", "time-window", 8, {"minInclusive": 6, "maxExclusive": 18}),
            ],
        ),
        _fixture(
            "synthetic-mid-game-neutral",
            "mid-game",
            "Populated planner inputs without asserting a real DoL quest or NPC state.",
            {"passage": "High Street", "combat": 0, "event": "", "days": 45, "hour": 14, "minute": 30},
            [
                _condition("attribute-threshold", "number-min", 500, 400),
                _condition("relationship-threshold", "number-min", 30, 20),
                _condition("required-item", "contains", ["fixture-id-card"], "fixture-id-card"),
            ],
        ),
        _fixture(
            "synthetic-missing-conditions",
            "condition-deficit",
            "Forces each reusable planner condition family to report a deficit.",
            {"passage": "Bedroom", "combat": 0, "event": "", "days": 5, "hour": 9, "minute": 0},
            [
                _condition("evening-time", "time-window", 9, {"minInclusive": 18, "maxExclusive": 23}),
                _condition("attribute-threshold", "number-min", 100, 500),
                _condition("relationship-threshold", "number-min", 5, 30),
                _condition("required-item", "contains", [], "fixture-event-item"),
                _condition("formal-outfit", "contains", ["casual"], "formal"),
            ],
        ),
    ]


def render_json(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode("utf-8")


def _find_private_keys(value: Any, location: str = "$") -> list[str]:
    found: list[str] = []
    if isinstance(value, dict):
        for key, child in value.items():
            normalized = re.sub(r"[^a-z0-9]", "", str(key).lower())
            if normalized in PRIVATE_KEYS:
                found.append(f"{location}.{key}")
            found.extend(_find_private_keys(child, f"{location}.{key}"))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            found.extend(_find_private_keys(child, f"{location}[{index}]"))
    return found


def validate_fixture(value: dict[str, Any], expected_filename: str | None = None) -> list[str]:
    errors: list[str] = []
    required = {"schemaVersion", "fixtureId", "fixtureKind", "host", "provenance", "scenario",
                "snapshot", "expected"}
    if set(value) != required:
        errors.append(f"top-level fields must be exactly {sorted(required)}")
    fixture_id = value.get("fixtureId", "")
    if not isinstance(fixture_id, str) or not FIXTURE_ID_RE.fullmatch(fixture_id):
        errors.append("fixtureId must match synthetic-[a-z0-9-]+")
    if expected_filename and expected_filename != f"{fixture_id}.json":
        errors.append(f"filename does not match fixtureId: {expected_filename}")
    if value.get("schemaVersion") != 1 or value.get("fixtureKind") != "synthetic-planner-state":
        errors.append("unsupported fixture schema or kind")
    if value.get("host") != {"gameVersion": HOST_VERSION, "sha256": HOST_SHA256}:
        errors.append("fixture host fingerprint does not match the locked baseline")
    provenance = value.get("provenance", {})
    expected_provenance = {
        "generator": GENERATOR,
        "browserGenerated": False,
        "browserVerified": False,
        "importableSave": False,
        "containsPrivateData": False,
    }
    if provenance != expected_provenance:
        errors.append("synthetic provenance flags must remain explicit and false")
    private_keys = _find_private_keys(value)
    if private_keys:
        errors.append(f"private-data-shaped keys are forbidden: {', '.join(private_keys)}")
    snapshot = value.get("snapshot", {})
    variables = snapshot.get("variables", {})
    if set(variables) != VARIABLE_KEYS:
        errors.append(f"snapshot.variables must contain exactly {sorted(VARIABLE_KEYS)}")
    elif not isinstance(variables.get("passage"), str) or not variables["passage"]:
        errors.append("snapshot.variables.passage must be a non-empty string")
    else:
        if not isinstance(variables["combat"], (bool, int)) or variables["combat"] not in (0, 1):
            errors.append("snapshot.variables.combat must be 0, 1, false, or true")
        if not isinstance(variables["event"], str):
            errors.append("snapshot.variables.event must be a string")
        if not isinstance(variables["days"], int) or isinstance(variables["days"], bool) or variables["days"] < 0:
            errors.append("snapshot.variables.days must be a non-negative integer")
        if not isinstance(variables["hour"], int) or isinstance(variables["hour"], bool) or not 0 <= variables["hour"] <= 23:
            errors.append("snapshot.variables.hour must be an integer from 0 through 23")
        if not isinstance(variables["minute"], int) or isinstance(variables["minute"], bool) or not 0 <= variables["minute"] <= 59:
            errors.append("snapshot.variables.minute must be an integer from 0 through 59")
    scenario = value.get("scenario", {})
    if scenario.get("progression") not in {"new-game", "early-game", "mid-game", "condition-deficit"}:
        errors.append("scenario.progression is not a supported synthetic baseline")
    if not isinstance(scenario.get("purpose"), str) or not scenario["purpose"]:
        errors.append("scenario.purpose must be a non-empty string")
    conditions = snapshot.get("conditions", [])
    if not isinstance(conditions, list):
        errors.append("snapshot.conditions must be an array")
        conditions = []
    condition_ids: list[str] = []
    for condition in conditions:
        try:
            condition_ids.append(condition["id"])
            if set(condition) != {"id", "kind", "current", "required", "satisfied"}:
                errors.append(f"condition {condition.get('id')} has unexpected fields")
            elif condition["satisfied"] is not evaluate_condition(condition):
                errors.append(f"condition {condition['id']} has an incorrect satisfied result")
        except (KeyError, TypeError, ValueError) as exc:
            errors.append(f"invalid condition: {exc}")
    if len(condition_ids) != len(set(condition_ids)):
        errors.append("condition IDs must be unique within a fixture")
    expected_missing = [condition["id"] for condition in conditions if not condition.get("satisfied")]
    if value.get("expected", {}).get("missingConditionIds") != expected_missing:
        errors.append("expected.missingConditionIds does not match evaluated conditions")
    # A real SugarCube export has an id/state/version envelope. Its presence here
    # would make the synthetic fixture dangerously easy to mistake for a save.
    if {"id", "state", "version"}.issubset(value):
        errors.append("synthetic fixture must not contain a SugarCube save envelope")
    return errors


def build_manifest(fixtures: list[dict[str, Any]]) -> dict[str, Any]:
    entries = []
    for fixture in fixtures:
        data = render_json(fixture)
        entries.append({
            "fixtureId": fixture["fixtureId"],
            "file": f"{fixture['fixtureId']}.json",
            "sha256": hashlib.sha256(data).hexdigest(),
        })
    return {
        "schemaVersion": 1,
        "fixtureKind": "synthetic-planner-state-collection",
        "host": {"gameVersion": HOST_VERSION, "sha256": HOST_SHA256},
        "fixtures": entries,
    }


def write_fixtures(output: Path) -> None:
    output.mkdir(parents=True, exist_ok=True)
    fixtures = build_fixtures()
    for fixture in fixtures:
        (output / f"{fixture['fixtureId']}.json").write_bytes(render_json(fixture))
    (output / "manifest.json").write_bytes(render_json(build_manifest(fixtures)))


def validate_directory(output: Path, check_generated: bool = False) -> list[str]:
    errors: list[str] = []
    try:
        manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"manifest.json: {exc}"]
    if manifest.get("host") != {"gameVersion": HOST_VERSION, "sha256": HOST_SHA256}:
        errors.append("manifest host fingerprint does not match the locked baseline")
    entries = manifest.get("fixtures", [])
    if len(entries) != len({entry.get("fixtureId") for entry in entries}):
        errors.append("manifest fixture IDs must be unique")
    for entry in entries:
        filename = entry.get("file", "")
        if not isinstance(filename, str) or Path(filename).name != filename:
            errors.append(f"unsafe manifest fixture filename: {filename}")
            continue
        file = output / filename
        try:
            raw = file.read_bytes()
            value = json.loads(raw)
        except (OSError, json.JSONDecodeError) as exc:
            errors.append(f"{file.name}: {exc}")
            continue
        errors.extend(f"{file.name}: {error}" for error in validate_fixture(value, file.name))
        digest = hashlib.sha256(raw).hexdigest()
        if not SHA256_RE.fullmatch(entry.get("sha256", "")) or digest != entry.get("sha256"):
            errors.append(f"{file.name}: SHA-256 does not match manifest")
    listed = {entry.get("file") for entry in entries} | {"manifest.json"}
    actual = {file.name for file in output.glob("*.json")}
    if listed != actual:
        errors.append(f"fixture file set differs: listed={sorted(listed)} actual={sorted(actual)}")
    if check_generated:
        expected = {f"{fixture['fixtureId']}.json": render_json(fixture) for fixture in build_fixtures()}
        expected["manifest.json"] = render_json(build_manifest(build_fixtures()))
        for filename, raw in expected.items():
            if not (output / filename).is_file() or (output / filename).read_bytes() != raw:
                errors.append(f"{filename}: checked-in content is not generator output")
    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["generate", "validate", "check"])
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args(argv)
    if args.command == "generate":
        write_fixtures(args.output)
        print(f"generated synthetic fixtures in {args.output}")
        return 0
    errors = validate_directory(args.output, check_generated=args.command == "check")
    if errors:
        for error in errors:
            print(error, file=sys.stderr)
        return 1
    print(f"valid synthetic fixtures: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
