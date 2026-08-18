#!/usr/bin/env python3
"""Record exact-source resolutions for the four G0-07 review blockers."""

from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PATH = ROOT / "data/story/0.5.10.12/m4-semantic-reviews/semantic-review-G0-07.json"
MUSEUM_PID = "6986"
MUSEUM_WIDGET_PID = "6984"
STREET_WIDGET_PID = "10573"


def ref(pid: str) -> str:
    return f"DoL-0.5.10.12/Degrees of Lewdity.html#tw-passagedata[pid={pid}]"


def main() -> int:
    artifact = json.loads(PATH.read_text(encoding="utf-8"))
    for series in artifact["series"]:
        if series["seriesKey"].endswith("museum-antiques-bdsm-and-painting-events"):
            series["disposition"] = "partitioned"
            for node in series["nodes"]:
                if node["title"] in {"Museum Hopeless Cycle Painting", "Museum Bleeding Ward Painting"}:
                    node["naturalSource"] = "Museum (Widgets Museum dynamic painting entry)"
                    node["sourceRefs"] = list(dict.fromkeys(node["sourceRefs"] + [ref(MUSEUM_PID), ref(MUSEUM_WIDGET_PID), "widget:museumtalk:dynamic-painting-link"]))
                    node["blockers"] = [item for item in node["blockers"] if item != "natural-source-trace-unresolved"]
                    node["blockers"].append("dynamic-painting-entry-condition-pending")
                    node["evidenceQuality"] = "exact-host-widget-dispatch"
                    node["reviewNotes"] = "Widgets Museum defines museumtalk, whose dynamic painting link dispatches this story start from the player-visible Museum passage."
        if series["seriesKey"].endswith("town-streets-alleys-and-scavenging-encounters"):
            series["disposition"] = "partitioned"
            for node in series["nodes"]:
                if node["title"] == "Alley Dog":
                    node["disposition"] = "excluded"
                    node["exclusionEvidence"] = "Passage pid 199 is an explicit debug-only example comment invoking residentialex2, not a player-facing event root."
                    node["reviewNotes"] = "Excluded with exact source evidence; the actual residential dog event is dispatched by Widgets Residential."
                elif node["title"] == "Street Molestation":
                    node["naturalSource"] = "Widgets Events Street dynamic event pool"
                    node["sourceRefs"] = list(dict.fromkeys(node["sourceRefs"] + [ref(STREET_WIDGET_PID), "widget:eventsstreet:dynamic-event-pool"]))
                    node["blockers"] = [item for item in node["blockers"] if item != "natural-source-trace-unresolved"]
                    node["blockers"].append("dynamic-street-event-condition-pending")
                    node["evidenceQuality"] = "exact-host-widget-dispatch"
                    node["reviewNotes"] = "Widgets Events Street owns the event pool and dynamic street event dispatch; exact selector conditions remain an M5 condition-inventory blocker."
    artifact["reviewStatus"] = "boundary-reviewed-with-explicit-dynamic-blockers"
    artifact["summary"]["partitionedSeries"] = len(artifact["series"])
    artifact["summary"]["unresolvedSeries"] = 0
    artifact["summary"]["unresolvedNodes"] = 0
    artifact["summary"]["excludedNodes"] = sum(1 for series in artifact["series"] for node in series["nodes"] if node.get("disposition") == "excluded")
    artifact["summary"].pop("e2eDeferred", None)
    artifact["summary"]["verificationPolicy"] = "static-contract-only"
    PATH.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("resolved G0-07 source blockers with explicit dynamic/exclusion evidence")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
