#!/usr/bin/env python3
import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from build_story_review_queue import build_queue, build_summary, main


CATALOG = {
    "schema_version": 1,
    "host": {
        "file": "game.html",
        "version": "0.5.10.12",
        "sha256": "a" * 64,
    },
    "passages": [
        {"pid": "1", "title": "Hub", "tags": [], "content_sha256": "1" * 64, "content_length": 1},
        {"pid": "2", "title": "Ending", "tags": ["ending"], "content_sha256": "2" * 64, "content_length": 1},
        {"pid": "3", "title": "Widgets", "tags": ["widget"], "content_sha256": "3" * 64, "content_length": 1},
    ],
    "candidate_clues": [
        {"kind": "internal-link", "passage": "Hub", "target": "Ending"},
        {"kind": "internal-link", "passage": "Hub", "target": "$dynamic"},
        {"kind": "widget-call", "passage": "Hub", "target": "eventCheck"},
        {"kind": "widget-definition", "passage": "Widgets", "target": "eventCheck"},
    ],
}


class ReviewQueueTest(unittest.TestCase):
    def test_builds_all_entity_types_with_blockers(self) -> None:
        queue = build_queue(CATALOG, "b" * 64)
        self.assertEqual(queue["summary"]["byType"], {
            "dynamic-target": 1,
            "passage": 3,
            "widget": 1,
        })
        self.assertEqual(queue["summary"]["pendingCount"], 5)
        self.assertEqual(len({row["key"] for row in queue["entities"]}), 5)
        self.assertTrue(all(row["disposition"] == "pending" for row in queue["entities"]))
        self.assertTrue(all(row["blockers"] for row in queue["entities"]))

    def test_preserves_static_edges_and_marks_dynamic_target(self) -> None:
        queue = build_queue(CATALOG, "b" * 64)
        hub = next(row for row in queue["entities"] if row["key"].endswith(":passage:1"))
        self.assertEqual(hub["evidence"]["resolvedLinkTargets"], ["Ending"])
        self.assertEqual(hub["evidence"]["unresolvedLinkTargets"], ["$dynamic"])
        dynamic = next(row for row in queue["entities"] if row["type"] == "dynamic-target")
        self.assertIn("dynamic-target-unresolved", dynamic["blockers"])

    def test_priority_is_evidence_only_and_deterministic(self) -> None:
        first = build_queue(CATALOG, "b" * 64)
        second = build_queue(CATALOG, "b" * 64)
        self.assertEqual(first, second)
        ending = next(row for row in first["entities"] if row["key"].endswith(":passage:2"))
        self.assertIn("ending-tag:+8", ending["prioritySignals"])
        self.assertIn("static-incoming:+4", ending["prioritySignals"])
        self.assertEqual(first["queueDigest"], second["queueDigest"])

    def test_cli_writes_compact_queue_and_summary(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "candidates.json"
            output = Path(directory) / "queue.json"
            summary = Path(directory) / "summary.json"
            source.write_text(json.dumps(CATALOG), encoding="utf-8")
            self.assertEqual(main([str(source), "-o", str(output), "--summary", str(summary)]), 0)
            queue = json.loads(output.read_text(encoding="utf-8"))
            actual_summary = json.loads(summary.read_text(encoding="utf-8"))
            self.assertEqual(actual_summary, build_summary(queue))
            self.assertEqual(
                queue["extractorInput"]["sha256"],
                hashlib.sha256(source.read_bytes()).hexdigest(),
            )


if __name__ == "__main__":
    unittest.main()
