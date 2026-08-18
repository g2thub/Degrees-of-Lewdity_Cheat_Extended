#!/usr/bin/env python3
"""Build the auditable M4 semantic reviews for G0-01 through G0-03."""

from __future__ import annotations

import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/story/0.5.10.12"
CANDIDATES = DATA / "dol-0.5.10.12-extracted-candidates.json"
BATCHES = DATA / "series-review-batches.json"
REVIEW_DATE = "2026-08-18"


# Each tuple is (natural source, first player-visible story passage, optional status).
# Continuations and branch-result passages are deliberately not promoted to nodes.
PARTITIONS = {
    "G0-01": {
        "avery-mansion-office-party-skyscraper-and-captivity": [
            ("Domus Street", "Avery Card"), ("Domus Street", "Avery Date"),
            ("Office Agency", "Avery Office Assistant"), ("Office Agency Manager", "Avery Office Meeting"),
            ("Oxford Street", "Avery Helicopter"), ("Pub", "Avery Dismissal Bar"),
            ("Mansion Enter", "Avery Valentines Invite Mansion"),
            ("Mansion Intro Orphanage 3", "Mansion Intro Orphanage Avery"),
            ("Skyscraper Foundation Yes", "Skyscraper Foundation Avery"),
            ("Underground Cell", "Underground Avery Reunion"),
        ],
        "doren-apartment-and-relationship": [
            ("Barb Street", "Doren Entrance"), ("English Events Police", "Doren Intro"),
            ("Park", "Doren Loft"), ("Beach", "Doren Beach Volleyball"),
            ("Beach", "Doren Beach Volunteer"), ("Robin Chocolate Help", "Hot Chocolate Doren"),
            ("School Infirmary Wakeup", "School Infirmary Doren"),
        ],
        "eden-cabin-and-gifts": [
            ("Forest Cabin", "Eden Cabin"), ("Forest Snow Call", "Eden Recaptured"),
            ("Asylum", "Eden Asylum Rescue"), ("Shopping Centre", "Eden Supplies"),
            ("Shopping Centre", "Shop Eden Gift"), ("Widgets Rent", "Eden Caged Intro"),
            ("Widgets Cabin", "Eden Halloween"), ("Widgets Cabin", "Eden Spring Intro"),
            ("Widgets Cabin", "Eden Radio Intro"),
        ],
        "kylar-stalking-abduction-manor-and-stockholm": [
            ("Widgets Street", "Kylar Abduction Intro"), ("School Passout", "Kylar Basement"),
            ("Manor Hall", "Manor Kylar Room"), ("Library Widgets", "Kylar Library"),
            ("Park", "Kylar Park"), ("Arcade", "Kylar Arcade"),
            ("School Rear Courtyard", "Kylar Courtyard"), ("Sleep", "Kylar Christmas"),
            ("Prison Block", "Prison Kylar"), ("Bedroom", "Bedroom Kylar Camera"),
        ],
        "leighton-relationship-and-abuse": [
            ("Brothel", "Brothel Leighton Sit"), ("Police Station", "Police Leighton"),
            ("Dance", "Leighton Private"),
            ("School Detention Paddle Cream", "School Detention Paddle Cream Leighton"),
            ("Swimming Lesson", "Pool Leighton Nude Punishment"),
            ("School Library", "Sydney Leighton Intervene"),
        ],
        "robin-core-relationship-and-orphanage": [
            ("Start2", "Robin's Room Entrance"), ("Orphanage", "Robin CD Socialise"),
            ("Park", "Robin Chocolate"), ("Widgets Robin", "Robin Hug Cuddle", "source-adapted"),
            ("Widgets Home", "Robin Weekend Gift"),
            ("Orphanage", "Home Robin Mansion Address"),
        ],
        "robin-school-study-and-projects": [
            ("Widgets School", "Robin After Class"), ("History Classroom", "History Robin New"),
            ("Maths Project Stim", "Maths Project Robin"), ("Canteen", "Canteen Lunch Robin"),
            ("School Infirmary Wakeup", "School Infirmary Robin Accept"),
        ],
        "robin-walks-lemonade-and-local-outings": [
            ("Beach", "Robin's Lemonade"), ("SV Tutorial", "Robin Walk School"),
            ("Oxford Street", "Robin Walk Home"), ("Garden", "Robin Bird Visit"),
            ("Garden Flowers", "Garden Robin Help"),
        ],
        "robin-forest-lake-and-hunting-encounters": [
            ("Forest Shop Entrance", "Forest Christmas Robin"),
            ("Forest Shop Entrance", "Robin Forest Costume Intro"),
            ("Forest Shop Entrance", "Robin Forest Shop Home"),
            ("Robin Forest Crash Taken", "Eden Robin Caged Caught"),
        ],
        "robin-amusement-park-and-cinema": [
            ("Robin Walk", "Robin Amusements"), ("Robin Walk", "Robin Walk Cinema"),
        ],
    },
    "G0-02": {
        "robin-bath-bedroom-and-intimacy": [
            ("Widgets Home", "Robin Bath"), ("Bath", "Bath Robin Join"),
            ("Sleep", "Bed Robin Sex"), ("Sleep", "Robin Bed Dominant"),
        ],
        "robin-trauma-pillory-dungeon-and-rescue": [
            ("Bedroom", "Robin Trauma Visit"), ("Cliff Street", "Robin Pillory Failure"),
            ("Cliff Street", "Robin Pillory Watch"),
            ("Widgets Underground", "Underground Cell Robin Talk"),
            ("Underground Cell Sneak", "Underground Robin Escape Orphanage"),
            ("Underground Lake", "Underground Robin Escape Swim"),
        ],
        "robin-pregnancy-and-child-related-scenes": [
            ("Widgets Robin", "Robin Pregnancy Purpose"),
            ("Widgets Robin", "Robin Pregnancy Accident"),
            ("Widgets Robin", "Robin Pregnancy Raped"),
        ],
        "sam-relationship-and-park-scenes": [
            ("Park", "Sam Park Intro"), ("Park", "Sam Park"),
            ("Chef Opening 11", "Chef Opening Sam"),
        ],
        "sydney-adult-shop-relationship": [
            ("Adult Shop", "Adult Shop Approach Sydney"),
            ("Adult Shop Event Widgets", "Sydney Backroom Intro"),
            ("Adult Shop", "Sydney Ride Home"),
        ],
        "sydney-temple-purity-route": [
            ("Widgets Sydney", "Sydney Temple Pure"), ("Temple", "Sydney Temple Test"),
            ("Temple", "Temple Sydney"),
        ],
        "sydney-temple-corruption-route": [
            ("Widgets Sydney", "Sydney Temple Corrupt"),
            ("Temple Confess", "Temple Confess Sydney Tempt"),
            ("Nightmare Test", "Nightmare Corrupt Sydney"),
            ("Temple", "Sydney Temple Punish Intro"),
        ],
        "sydney-walks-shopping-and-beach-dates": [
            ("Widgets Sydney", "Sydney Walk"), ("Sydney Walk", "Sydney Walk Shopping"),
            ("Sydney Walk", "Sydney Walk Beach"), ("Sydney Walk Beach", "Sydney Beach Start"),
        ],
        "sydney-library-school-and-leighton-incidents": [
            ("School Library", "Sydney Library Intro"), ("Canteen", "Canteen Lunch Sydney"),
            ("English Classroom", "English Play Intro Sydney"),
            ("School Library", "Sydney Leighton Intervene"),
        ],
        "sydney-gifts-romance-and-sexual-branches": [
            ("Sydney Gifts List", "Sydney Gifts"), ("Widgets Sydney", "Sydney Romance"),
            ("Adult Shop Event Widgets", "Adult Shop Sydney Beads Sex"),
        ],
    },
    "G0-03": {
        "whitney-school-street-and-home-relationship": [
            ("Barb Street", "Whitney Home Knock"),
            ("Widgets Events Street", "Whitney Shopping Centre"),
            ("Widgets School Events", "Whitney Roof Fight"),
            ("School Front Courtyard", "School Leave Whitney"),
            ("Passout street", "Whitney Abduction"),
        ],
        "whitney-park-gifts-and-seasonal-scenes": [
            ("Park", "Whitney Park"), ("Whitney Gifts List", "Whitney Gifts"),
        ],
        "wren-underground-and-prison-route": [
            ("Smuggler Pub", "Smuggler Pub Wren Intro"), ("Pub Landry", "Wren Heist Intro"),
            ("Prison Yard", "Prison Wren Intro"), ("Prison Beach", "Prison Beach Wren"),
            ("Moor Widgets", "Moor Wren Meeting"),
        ],
        "bailey-temple-and-school-route": [
            ("Orphanage", "Bailey's Office"), ("Temple", "Temple Bailey Intro Nod"),
            ("Widgets Temple", "Temple Bailey Pay"),
            ("Widgets Robin", "Robin Bailey Subject"),
        ],
        "river-soup-kitchen-and-maths-project": [
            ("Soup Kitchen", "River Loft"),
            ("Soup Kitchen", "Soup Kitchen Maths", "source-adapted"),
            ("School Infirmary Wakeup", "School Infirmary River"),
            ("Widgets Events Maths", "Maths Whitney River"),
        ],
        "gwylan-forest-shop-and-ritual-route": [
            ("Forest Shop Entrance", "Gwylan Talk Shop"),
            ("Forest Shop Locked", "Gwylan Yearning Start"),
            ("Forest Snake Finish", "Forest Gwylan Ritual Forced"),
            ("Danube Street", "Gwylan Walk Cafe Solo"),
            ("Ocean Breeze", "Gwylan Ocean Breeze"),
            ("Gwylan Gifts List", "Gwylan Gifts"),
        ],
        "olive-school-route": [("School Library", "Olive Book 1")],
        "scarlet-school-route": [("School Library", "ScarletBook1")],
        "school-daily-classes-english": [
            ("Hallways", "English Classroom"), ("School Infirmary Doren", "English Lesson"),
            ("English Lesson", "English Exam"),
        ],
        "school-daily-classes-history": [
            ("Hallways", "History Classroom"), ("School Infirmary Winter", "History Lesson"),
            ("History Lesson", "History Exam"),
        ],
    },
}


def slug(value: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return value or "node"


def main() -> int:
    raw = json.loads(CANDIDATES.read_text(encoding="utf-8"))
    batch_data = json.loads(BATCHES.read_text(encoding="utf-8"))
    passages = {row["title"]: row for row in raw["passages"]}
    links = {(row["passage"], row["target"]) for row in raw["candidate_clues"] if row["kind"] == "internal-link"}
    batches = {row["batchId"]: row for row in batch_data["batches"]}

    for batch_id, partitions in PARTITIONS.items():
        expected = {row["seriesKey"] for row in batches[batch_id]["series"]}
        actual = {f"dol-0.5.10.12:{key}" for key in partitions}
        if expected != actual:
            raise ValueError(f"{batch_id}: series mismatch: {sorted(expected ^ actual)}")
        series_rows = []
        for short_key, specs in partitions.items():
            series_key = f"dol-0.5.10.12:{short_key}"
            batch_row = next(row for row in batches[batch_id]["series"] if row["seriesKey"] == series_key)
            nodes = []
            evidence_entities = set()
            for spec in specs:
                natural, story_start = spec[:2]
                status = spec[2] if len(spec) > 2 else "candidate"
                if story_start not in passages or natural not in passages:
                    raise ValueError(f"{series_key}: missing passage {natural!r} or {story_start!r}")
                if (natural, story_start) not in links:
                    raise ValueError(f"{series_key}: no static link {natural!r} -> {story_start!r}")
                target = passages[story_start]
                source = passages[natural]
                evidence_entities.update((natural, story_start))
                event_id = (
                    "dol-0.5.10.12:robin:hug-cuddle" if story_start == "Robin Hug Cuddle" else
                    "dol-0.5.10.12:soup-kitchen:maths-help" if story_start == "Soup Kitchen Maths" else
                    f"{series_key}:{slug(story_start)}"
                )
                high_risk = any(word in story_start.lower() for word in ("abduction", "underground", "prison", "pillory", "corrupt", "egg laying", "rape", "captiv", "punish"))
                if status == "source-adapted":
                    blockers = [{
                        "code": "runtime-only-dependency",
                        "detail": "The source adapter exists, but real-host rendering and rollback verification are intentionally deferred.",
                        "nextAction": "Run the agreed post-development host verification before promoting this node to verified.",
                    }]
                else:
                    blockers = [{
                        "code": "condition-source-unknown",
                        "detail": "All enclosing conditions and immediate bootstrap state have not yet been inventoried for this partitioned node.",
                        "nextAction": "Trace the enclosing branch and first-passage state reads before condition planning.",
                    }]
                    if high_risk:
                        blockers.append({
                            "code": "runtime-only-dependency",
                            "detail": "This high-risk route depends on mutable captivity, combat, pregnancy, trauma, or quest state.",
                            "nextAction": "Require typed state adapters, rollback coverage, and an explicit release risk decision.",
                        })
                nodes.append({
                    "eventId": event_id,
                    "title": story_start,
                    "naturalSource": natural,
                    "storyStart": story_start,
                    "sourceRefs": [
                        f"Degrees of Lewdity.html#passage-pid={source['pid']}",
                        f"Degrees of Lewdity.html#passage-pid={target['pid']}",
                        f"static-link:{natural} -> {story_start}",
                        f"passage-sha256:{target['content_sha256']}",
                    ],
                    "blockers": blockers,
                    "adaptationStatus": status,
                    "evidenceQuality": "strong" if not natural.startswith("Widgets") else "moderate",
                    "reviewNotes": "Static source-to-start edge and frozen passage fingerprint confirmed. Continuations and branch results remain merged into this node; no runtime verification is asserted.",
                })
            source_evidence = []
            for title in sorted(evidence_entities):
                passage = passages[title]
                source_evidence.append({
                    "kind": "passage-metadata",
                    "title": title,
                    "pid": str(passage["pid"]),
                    "sha256": passage["content_sha256"],
                    "hostSha256": raw["host"]["sha256"],
                })
            series_rows.append({
                "seriesKey": series_key,
                "title": batch_row["title"],
                "disposition": "partitioned",
                "sourceEvidence": source_evidence,
                "nodes": nodes,
                "evidenceQuality": "strong" if all(n["evidenceQuality"] == "strong" for n in nodes) else "moderate",
                "reviewNotes": "Major player-visible starts are partitioned from exact static source edges. Shared widgets, continuations, and choice-result passages are evidence/dependencies, not independent nodes.",
            })
        node_count = sum(len(row["nodes"]) for row in series_rows)
        source_count = sum(len(row["sourceEvidence"]) for row in series_rows)
        artifact = {
            "schemaVersion": 1,
            "batchIds": [batch_id],
            "reviewStatus": "semantic-review-complete-with-node-blockers",
            "host": raw["host"],
            "reviewedAt": REVIEW_DATE,
            "reviewedBy": "m4-batches-01-03",
            "series": series_rows,
            "summary": {
                "assignedSeries": len(expected),
                "partitionedSeries": len(series_rows),
                "excludedSeries": 0,
                "candidateNodes": sum(n["adaptationStatus"] == "candidate" for row in series_rows for n in row["nodes"]),
                "conditionPlannedNodes": 0,
                "sourceAdaptedNodes": sum(n["adaptationStatus"] == "source-adapted" for row in series_rows for n in row["nodes"]),
                "totalNodes": node_count,
                "sourceEvidenceRecords": source_count,
                "verifiedNodes": 0,
                "unresolvedSeries": 0,
                "nodesWithBlockers": node_count,
            },
        }
        output = DATA / f"m4-semantic-review-{batch_id}.json"
        output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{batch_id}: {len(series_rows)} series, {node_count} nodes, {source_count} evidence records -> {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
