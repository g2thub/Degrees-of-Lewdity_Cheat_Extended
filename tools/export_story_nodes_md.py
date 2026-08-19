#!/usr/bin/env python3
"""Export the current story-node worklist as a readable, read-only index."""
import json
from collections import OrderedDict
from pathlib import Path

root = Path(__file__).resolve().parents[1]
worklist = json.loads((root / "data/story-node-worklist-0.5.10.12.json").read_text())
groups = OrderedDict()
for node in worklist["nodes"]:
    groups.setdefault(node.get("seriesKey", "unassigned"), []).append(node)

lines = [
    "# DoL 0.5.10.12 Story Node Index",
    "",
    f"> Read-only export of all {len(worklist['nodes'])} nodes in `data/story-node-worklist-0.5.10.12.json`.",
    "> Generated from the current worklist; this document does not change adaptation status or verification policy.",
    "",
    "## Summary",
    "",
    f"- Total nodes: **{len(worklist['nodes'])}**",
    f"- Series represented: **{len(groups)}**",
    "- E2E policy: cancelled",
    "",
    "## Node Listing",
    "",
]
for series, nodes in groups.items():
    lines += [f"### {series}", "", f"Nodes: {len(nodes)}", "", "| # | Event ID | Title | Natural source | Story start | Risk | Status | Verified |", "|---:|---|---|---|---|:---:|---|:---:|"]
    for index, node in enumerate(nodes, 1):
        def cell(value):
            return str(value or "").replace("|", "\\|").replace("\n", " ")
        lines.append("| {} | `{}` | {} | {} | {} | {} | {} | {} |".format(
            index, cell(node.get("eventId")), cell(node.get("title")),
            cell(node.get("naturalSource")), cell(node.get("storyStart")),
            cell(node.get("riskLevel")), cell(node.get("adaptationStatus")),
            "yes" if node.get("verified") else "no"))
    lines.append("")

(root / "docs/story-node-index-0.5.10.12.md").write_text("\n".join(lines) + "\n")
print(f"wrote docs/story-node-index-0.5.10.12.md: {len(worklist['nodes'])} nodes, {len(groups)} series")
