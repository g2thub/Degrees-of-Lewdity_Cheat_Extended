#!/usr/bin/env python3
"""Build a deterministic, non-promoting source packet for a G0 series batch.

The packet is an evidence index only.  Source-area labels are used as search
selectors, never as proof of story boundaries or natural entry points.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def selectors(source_area: str) -> list[str]:
    """Convert catalog source-area labels into conservative title selectors."""
    values: list[str] = []
    for raw in re.findall(r"`([^`]+)`", source_area):
        token = raw.removeprefix("special-")
        token = token.rsplit("/", 1)[-1].replace("-", " ")
        if token and token.lower() not in {"loc", "special"}:
            values.append(token)
    return list(dict.fromkeys(values))


def build(catalog: dict[str, Any], batches: dict[str, Any], candidates: dict[str, Any], queue: dict[str, Any], *, batch_id: str, host_file: Path, candidate_file: Path, queue_file: Path) -> dict[str, Any]:
    batch = next((item for item in batches.get("batches", []) if item.get("batchId") == batch_id), None)
    if batch is None:
        raise ValueError(f"unknown batch: {batch_id}")
    catalog_by_key = {row["seriesKey"]: row for row in catalog.get("series", [])}
    passages = candidates.get("passages", [])
    queue_by_pid = {str(row.get("source", {}).get("pid")): row for row in queue.get("entities", []) if row.get("type") == "passage"}
    packet_series: list[dict[str, Any]] = []
    for entry in batch.get("series", []):
        series = catalog_by_key.get(entry.get("seriesKey"), {})
        terms = selectors(series.get("sourceArea", ""))
        matches = [row for row in passages if any(term.casefold() in row.get("title", "").casefold() for term in terms)]
        evidence: list[dict[str, Any]] = []
        for passage in matches:
            entity = queue_by_pid.get(str(passage.get("pid")))
            if not entity:
                continue
            evidence.append({
                "entityKey": entity["key"],
                "pid": passage["pid"],
                "title": passage["title"],
                "passageSha256": passage.get("content_sha256"),
                "tags": passage.get("tags", []),
                "priority": entity.get("priority", 0),
                "evidence": entity.get("evidence", {}),
            })
        evidence.sort(key=lambda row: (-row["priority"], str(row["pid"])))
        packet_series.append({
            "seriesKey": entry["seriesKey"],
            "title": entry["title"],
            "sourceArea": series.get("sourceArea", ""),
            "selectors": terms,
            "candidatePassageCount": len(matches),
            "indexedEntityCount": len(evidence),
            "sampleEvidence": evidence[:20],
            "reviewStatus": "pending",
            "blockers": [
                "event-boundary-unknown",
                "natural-source-unknown",
                "story-start-unknown",
            ],
            "disclaimer": "Selector matches are candidate source evidence only; no series boundary, condition, natural entry, or node verification is asserted.",
        })
    return {
        "schemaVersion": 1,
        "packetId": f"story-source-packet-{batch_id}",
        "workflow": "G0",
        "batchId": batch_id,
        "status": "evidence-index-pending-review",
        "generatedBy": "tools/build_story_source_packet.py",
        "inputs": {
            "host": {"file": str(host_file), "version": "0.5.10.12", "sha256": sha256(host_file)},
            "candidateExtract": {"file": str(candidate_file), "sha256": sha256(candidate_file)},
            "sourceEntityQueue": {"file": str(queue_file), "sha256": sha256(queue_file), "aggregationKeyVersion": queue.get("aggregationKeyVersion")},
        },
        "series": packet_series,
        "summary": {
            "seriesCount": len(packet_series),
            "candidatePassages": sum(row["candidatePassageCount"] for row in packet_series),
            "indexedEntities": sum(row["indexedEntityCount"] for row in packet_series),
            "promotedNodes": 0,
            "verifiedNodes": 0,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, required=True)
    parser.add_argument("--batches", type=Path, required=True)
    parser.add_argument("--candidates", type=Path, required=True)
    parser.add_argument("--queue", type=Path, required=True)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--batch-id", default="G0-01")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    packet = build(load(args.catalog), load(args.batches), load(args.candidates), load(args.queue), batch_id=args.batch_id, host_file=args.host, candidate_file=args.candidates, queue_file=args.queue)
    args.output.write_text(json.dumps(packet, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {args.output} ({packet['summary']['seriesCount']} series, {packet['summary']['indexedEntities']} indexed entities)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
