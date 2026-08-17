#!/usr/bin/env python3
"""Build a compact, deterministic source-entity review queue.

The extractor output remains a temporary evidence source. This tool collapses
raw clues into passage, widget-definition, and unresolved-target entities so
the review queue can be committed without copying the full clue payload.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable


QUEUE_SCHEMA_VERSION = 1
AGGREGATION_KEY_VERSION = "host-entity-v1"

BLOCKER_DEFINITIONS = {
    "event-boundary-unknown": "The source entity has not been classified as an event, branch, fragment, or tool.",
    "natural-source-unknown": "The normal player-facing source has not been traced.",
    "dynamic-target-unresolved": "A link target is dynamic or does not resolve to an extracted passage title.",
}


def _canonical_digest(value: Any) -> str:
    payload = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _render_queue(queue: dict[str, Any]) -> bytes:
    return (json.dumps(queue, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def _symbol_key(symbol: str) -> str:
    return hashlib.sha256(symbol.encode("utf-8")).hexdigest()[:16]


def _host_prefix(catalog: dict[str, Any]) -> str:
    digest = catalog["host"]["sha256"]
    if not isinstance(digest, str) or len(digest) != 64:
        raise ValueError("host.sha256 must be a 64-character digest")
    return digest[:12]


def _validate_catalog(catalog: dict[str, Any]) -> None:
    if catalog.get("schema_version") != 1:
        raise ValueError("unsupported extractor schema_version")
    if not isinstance(catalog.get("host"), dict):
        raise ValueError("missing host metadata")
    if not isinstance(catalog.get("passages"), list):
        raise ValueError("missing passages list")
    if not isinstance(catalog.get("candidate_clues"), list):
        raise ValueError("missing candidate_clues list")


def _priority(
    passage: dict[str, Any],
    clues: list[dict[str, str]],
    incoming_sources: set[str],
    non_widget_incoming: int,
) -> tuple[int, list[str]]:
    score = 0
    signals: list[str] = []
    tags = set(passage.get("tags", []))
    kinds = Counter(row["kind"] for row in clues)
    title = passage["title"]

    if "ending" in tags:
        score += 8
        signals.append("ending-tag:+8")
    if incoming_sources:
        score += 4
        signals.append("static-incoming:+4")
    if non_widget_incoming:
        score += 3
        signals.append("non-widget-incoming:+3")
    if kinds.get("passage-include"):
        score += 1
        signals.append("include:+1")
    if "widget" in tags:
        score -= 3
        signals.append("widget-container:-3")

    link_targets = [row["target"] for row in clues if row["kind"] == "internal-link"]
    if link_targets and all(target == title for target in link_targets):
        score -= 3
        signals.append("self-links-only:-3")
    if clues and set(kinds) == {"widget-call"}:
        score -= 5
        signals.append("widget-calls-only:-5")
    return score, signals


def build_queue(catalog: dict[str, Any], extractor_sha256: str) -> dict[str, Any]:
    """Return a compact source-entity queue from extractor *catalog*."""
    _validate_catalog(catalog)
    prefix = _host_prefix(catalog)
    passages = catalog["passages"]
    clues = catalog["candidate_clues"]

    passage_by_title: dict[str, dict[str, Any]] = {}
    duplicate_titles: set[str] = set()
    for passage in passages:
        title = passage["title"]
        if title in passage_by_title:
            duplicate_titles.add(title)
        else:
            passage_by_title[title] = passage
    for title in duplicate_titles:
        passage_by_title.pop(title, None)

    clues_by_passage: dict[str, list[dict[str, str]]] = defaultdict(list)
    incoming_sources: dict[str, set[str]] = defaultdict(set)
    widget_calls: dict[str, set[str]] = defaultdict(set)
    unresolved_links: list[tuple[str, str]] = []
    source_tags = {row["title"]: set(row.get("tags", [])) for row in passages}

    for clue in clues:
        source = clue["passage"]
        clues_by_passage[source].append(clue)
        if clue["kind"] == "internal-link":
            target = clue["target"]
            if target in passage_by_title:
                incoming_sources[target].add(source)
            else:
                unresolved_links.append((source, target))
        elif clue["kind"] == "widget-call":
            widget_calls[clue["target"]].add(source)

    entities: list[dict[str, Any]] = []
    for passage in passages:
        title = passage["title"]
        pid = str(passage["pid"])
        rows = sorted(
            clues_by_passage.get(title, []),
            key=lambda row: (row["kind"], row["target"]),
        )
        by_kind = dict(sorted(Counter(row["kind"] for row in rows).items()))
        resolved_targets = sorted({
            row["target"] for row in rows
            if row["kind"] == "internal-link" and row["target"] in passage_by_title
        })
        unresolved_targets = sorted({
            row["target"] for row in rows
            if row["kind"] == "internal-link" and row["target"] not in passage_by_title
        })
        include_targets = sorted({
            row["target"] for row in rows if row["kind"] == "passage-include"
        })
        defined_widgets = sorted({
            row["target"] for row in rows if row["kind"] == "widget-definition"
        })
        incoming = incoming_sources.get(title, set())
        non_widget_incoming = sum(
            1 for source in incoming if "widget" not in source_tags.get(source, set())
        )
        score, signals = _priority(passage, rows, incoming, non_widget_incoming)
        blockers = ["event-boundary-unknown", "natural-source-unknown"]
        if unresolved_targets:
            blockers.append("dynamic-target-unresolved")
        entities.append({
            "key": f"{prefix}:passage:{pid}",
            "type": "passage",
            "disposition": "pending",
            "blockers": blockers,
            "priority": score,
            "prioritySignals": signals,
            "source": {
                "pid": pid,
                "title": title,
                "sha256": passage["content_sha256"],
                "tags": passage.get("tags", []),
            },
            "evidence": {
                "clueCount": len(rows),
                "clueDigest": _canonical_digest(rows),
                "byKind": by_kind,
                "incomingLinkCount": len(incoming),
                "nonWidgetIncomingLinkCount": non_widget_incoming,
                "resolvedLinkTargets": resolved_targets,
                "unresolvedLinkTargets": unresolved_targets,
                "includeTargets": include_targets,
                "definedWidgets": defined_widgets,
            },
        })

    for clue in clues:
        if clue["kind"] != "widget-definition":
            continue
        source = passage_by_title.get(clue["passage"])
        if source is None:
            continue
        symbol = clue["target"]
        callers = sorted(widget_calls.get(symbol, set()))
        non_widget_callers = [
            caller for caller in callers if "widget" not in source_tags.get(caller, set())
        ]
        score = 3 if non_widget_callers else -3
        signals = ["non-widget-caller:+3"] if non_widget_callers else ["widget-definition-only:-3"]
        entities.append({
            "key": f"{prefix}:widget:{source['pid']}:{_symbol_key(symbol)}",
            "type": "widget",
            "disposition": "pending",
            "blockers": ["event-boundary-unknown", "natural-source-unknown"],
            "priority": score,
            "prioritySignals": signals,
            "source": {
                "pid": str(source["pid"]),
                "title": source["title"],
                "sha256": source["content_sha256"],
                "tags": source.get("tags", []),
                "symbol": symbol,
            },
            "evidence": {
                "definitionDigest": _canonical_digest(clue),
                "exactCallerCount": len(callers),
                "nonWidgetCallerCount": len(non_widget_callers),
                "callerDigest": _canonical_digest(callers),
            },
        })

    for source_title, target in sorted(set(unresolved_links)):
        source = passage_by_title.get(source_title)
        if source is None:
            continue
        entities.append({
            "key": f"{prefix}:dynamic:{source['pid']}:{_symbol_key(target)}",
            "type": "dynamic-target",
            "disposition": "pending",
            "blockers": ["dynamic-target-unresolved", "event-boundary-unknown"],
            "priority": 1,
            "prioritySignals": ["unresolved-link:+1"],
            "source": {
                "pid": str(source["pid"]),
                "title": source["title"],
                "sha256": source["content_sha256"],
                "tags": source.get("tags", []),
                "symbol": target,
            },
            "evidence": {
                "clueDigest": _canonical_digest({
                    "kind": "internal-link",
                    "passage": source_title,
                    "target": target,
                }),
            },
        })

    entities.sort(key=lambda row: (-row["priority"], row["type"], row["key"]))
    entity_keys = [row["key"] for row in entities]
    if len(entity_keys) != len(set(entity_keys)):
        raise ValueError("source-entity aggregation produced duplicate keys")
    type_counts = dict(sorted(Counter(row["type"] for row in entities).items()))
    blocker_counts = dict(sorted(Counter(
        blocker for row in entities for blocker in row["blockers"]
    ).items()))
    return {
        "schemaVersion": QUEUE_SCHEMA_VERSION,
        "aggregationKeyVersion": AGGREGATION_KEY_VERSION,
        "host": catalog["host"],
        "extractorInput": {
            "schemaVersion": catalog["schema_version"],
            "sha256": extractor_sha256,
        },
        "blockerDefinitions": BLOCKER_DEFINITIONS,
        "summary": {
            "entityCount": len(entities),
            "byType": type_counts,
            "pendingCount": len(entities),
            "blockerAssignments": blocker_counts,
            "duplicatePassageTitles": len(duplicate_titles),
        },
        "queueDigest": _canonical_digest(entities),
        "entities": entities,
    }


def build_summary(queue: dict[str, Any]) -> dict[str, Any]:
    """Return the small committed summary for *queue*."""
    priorities = Counter(str(row["priority"]) for row in queue["entities"])
    return {
        "schemaVersion": 1,
        "aggregationKeyVersion": queue["aggregationKeyVersion"],
        "host": queue["host"],
        "extractorInput": queue["extractorInput"],
        "queueDigest": queue["queueDigest"],
        "queueFileSha256": hashlib.sha256(_render_queue(queue)).hexdigest(),
        "summary": queue["summary"],
        "priorityHistogram": dict(sorted(priorities.items(), key=lambda row: int(row[0]), reverse=True)),
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Aggregate CE story extractor clues into a compact review queue.")
    parser.add_argument("input", type=Path, help="extract_story_candidates.py JSON output")
    parser.add_argument("-o", "--output", required=True, type=Path, help="compact queue JSON output")
    parser.add_argument("--summary", type=Path, help="optional pretty summary JSON output")
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        raw = args.input.read_bytes()
        catalog = json.loads(raw)
        queue = build_queue(catalog, hashlib.sha256(raw).hexdigest())
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(_render_queue(queue))
        if args.summary:
            args.summary.parent.mkdir(parents=True, exist_ok=True)
            args.summary.write_text(
                json.dumps(build_summary(queue), ensure_ascii=False, indent=2, sort_keys=True) + "\n",
                encoding="utf-8",
            )
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
