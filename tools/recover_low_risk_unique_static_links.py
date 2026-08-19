#!/usr/bin/env python3
"""Recover low-risk source links from the pinned host HTML.

Only an exact, unique static SugarCube wikilink in ``naturalSource`` to
``storyStart`` is accepted. Dynamic widgets, missing passages, and ambiguous
links remain unchanged and are reported as held.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

LOW_RISK = {"R0", "R1"}
LINK_RE = re.compile(r"\[\[([^\]]+)\]\]")


class PassageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.passages: dict[str, dict[str, str]] = {}
        self.current: dict[str, str] | None = None
        self.parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() != "tw-passagedata":
            return
        values = dict(attrs)
        self.current = {"pid": values.get("pid", ""), "name": html.unescape(values.get("name", ""))}
        self.parts = []

    def handle_data(self, data: str) -> None:
        if self.current is not None:
            self.parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "tw-passagedata" and self.current is not None:
            row = dict(self.current)
            row["content"] = "".join(self.parts)
            row["sha256"] = hashlib.sha256(row["content"].encode("utf-8")).hexdigest()
            self.passages[row["name"]] = row
            self.current = None
            self.parts = []


def load_passages(path: Path) -> dict[str, dict[str, str]]:
    parser = PassageParser()
    parser.feed(path.read_text(encoding="utf-8"))
    parser.close()
    return parser.passages


def link_target(expression: str) -> str:
    # SugarCube supports [[label->target]], [[label|target]], and [[target]].
    if "->" in expression:
        return expression.rsplit("->", 1)[1].strip()
    if "|" in expression:
        return expression.rsplit("|", 1)[1].strip()
    return expression.strip()


def scan_node(node: dict[str, Any], passages: dict[str, dict[str, str]]) -> dict[str, Any]:
    source = passages.get(node.get("naturalSource", ""))
    target_name = node.get("storyStart", "")
    target = passages.get(target_name)
    links = []
    if source:
        for match in LINK_RE.finditer(source["content"]):
            target_text = link_target(html.unescape(match.group(1)))
            if target_text == target_name:
                links.append({"label": match.group(1), "target": target_text})
    if source and target and len(links) == 1:
        node["recoveredSourceLink"] = {
            "hostRef": "pinned-host-html",
            "sourcePid": source["pid"], "sourceSha256": source["sha256"],
            "targetPid": target["pid"], "targetSha256": target["sha256"],
            "label": links[0]["label"], "target": links[0]["target"], "count": 1,
        }
        return {"eventId": node["eventId"], "status": "recovered", "sourcePid": source["pid"], "targetPid": target["pid"], "link": links[0]}
    reason = "missing-source-or-target-passage" if not source or not target else ("ambiguous-static-link" if len(links) > 1 else "unique-static-link-not-observed")
    return {"eventId": node["eventId"], "status": "held", "reason": reason, "linkCount": len(links)}


def recover(worklist: dict[str, Any], host: Path) -> dict[str, Any]:
    passages = load_passages(host)
    rows = []
    for node in worklist["nodes"]:
        if node.get("riskLevel") not in LOW_RISK:
            continue
        if node.get("adaptationStatus") != "candidate":
            continue
        rows.append(scan_node(node, passages))
    return {"schemaVersion": 1, "host": str(host), "policy": "unique-static-wikilink-only", "summary": {
        "candidates": len(rows), "recovered": sum(row["status"] == "recovered" for row in rows), "held": sum(row["status"] == "held" for row in rows)
    }, "rows": rows}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    worklist = json.loads(args.worklist.read_text(encoding="utf-8"))
    artifact = recover(worklist, args.host)
    args.worklist.write_text(json.dumps(worklist, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    args.output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(artifact["summary"], sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
