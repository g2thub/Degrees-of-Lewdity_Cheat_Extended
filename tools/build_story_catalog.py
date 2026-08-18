#!/usr/bin/env python3
"""Generate the browser Story Catalog from the canonical JSON registry."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_REGISTRY = ROOT / "story-events.json"
DEFAULT_OUTPUT = ROOT / "scripts/CE_StoryCatalog.js"


PREFIX = '''/**
 * Generated from story-events.json by tools/build_story_catalog.py.
 * Source SHA-256: {digest}
 * Do not edit event definitions in this file.
 */
(function (root, factory) {{
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, catalogApi) {{
        if (!target.setup || !Object.isExtensible(target.setup)) return false;
        target.setup.CEStoryCatalog = catalogApi;
        return true;
    }}
}})(typeof window !== "undefined" ? window : globalThis, function () {{
    "use strict";

    const SCHEMA_VERSION = 1;

    function deepFreeze(value) {{
        if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
        for (const child of Object.values(value)) deepFreeze(child);
        return Object.freeze(value);
    }}

    const EVENTS = deepFreeze(
'''

SUFFIX = '''
    );

    function counts(events = EVENTS) {
        const result = { total: events.length, candidate: 0, cataloged: 0, "condition-planned": 0,
            "direct-safe": 0, "source-adapted": 0, verified: 0 };
        for (const event of events) {
            if (Object.prototype.hasOwnProperty.call(result, event.adaptationStatus)) result[event.adaptationStatus] += 1;
        }
        return Object.freeze(result);
    }

    function enabledEvents(events = EVENTS) {
        return events.filter(event => event.adaptationStatus === "verified");
    }

    function seriesProgress(events = EVENTS) {
        const groups = new Map();
        for (const event of events) {
            const current = groups.get(event.seriesId) || {
                seriesId: event.seriesId, title: event.seriesTitle, titleZhCN: event.seriesTitleZhCN,
                total: 0, verified: 0, adapted: 0,
            };
            current.total += 1;
            if (event.adaptationStatus === "verified") current.verified += 1;
            if (["source-adapted", "verified"].includes(event.adaptationStatus)) current.adapted += 1;
            groups.set(event.seriesId, current);
        }
        return [...groups.values()].map(Object.freeze);
    }

    function validate(events = EVENTS) {
        const errors = [];
        const ids = new Set();
        const statuses = new Set(["candidate", "cataloged", "condition-planned", "direct-safe", "source-adapted", "verified"]);
        for (const event of events) {
            if (!event || typeof event !== "object") { errors.push("event must be an object"); continue; }
            if (!event.eventId || ids.has(event.eventId)) errors.push(`duplicate or missing eventId: ${event.eventId || "<unknown>"}`);
            ids.add(event.eventId);
            for (const field of ["seriesId", "seriesTitle", "title", "gameVersion", "entryPassage", "storyStart", "riskLevel", "adaptationStatus", "adapterKey"]) {
                if (typeof event[field] !== "string" || !event[field].trim()) errors.push(`${event.eventId || "<unknown>"} requires ${field}`);
            }
            if (!["R0", "R1", "R2", "R3"].includes(event.riskLevel)) errors.push(`${event.eventId} has invalid riskLevel`);
            if (!statuses.has(event.adaptationStatus)) errors.push(`${event.eventId} has invalid adaptationStatus`);
            if (!Array.isArray(event.requirements)) errors.push(`${event.eventId} requires requirements[]`);
        }
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    return { SCHEMA_VERSION, EVENTS, counts, enabledEvents, seriesProgress, validate };
});
'''


def load_registry(path: Path) -> tuple[dict, bytes]:
    payload = path.read_bytes()
    registry = json.loads(payload)
    if registry.get("schemaVersion") != 1 or not isinstance(registry.get("events"), list):
        raise ValueError("registry must have schemaVersion=1 and an events array")
    return registry, payload


def render(registry: dict, source_payload: bytes) -> str:
    digest = hashlib.sha256(source_payload).hexdigest()
    events = json.dumps(registry["events"], ensure_ascii=False, indent=4)
    indented = "\n".join("        " + line for line in events.splitlines())
    return PREFIX.format(digest=digest) + indented + SUFFIX


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", type=Path, default=DEFAULT_REGISTRY)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args(argv)

    registry, payload = load_registry(args.registry)
    expected = render(registry, payload)
    if args.check:
        if not args.output.is_file() or args.output.read_text(encoding="utf-8") != expected:
            print(f"generated catalog is stale: {args.output}")
            return 1
        print(f"generated catalog is current: {len(registry['events'])} events")
        return 0
    args.output.write_text(expected, encoding="utf-8")
    print(f"generated {args.output}: {len(registry['events'])} events")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
