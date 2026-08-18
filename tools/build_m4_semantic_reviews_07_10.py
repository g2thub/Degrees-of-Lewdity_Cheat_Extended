#!/usr/bin/env python3
"""Build exact-host M4 semantic review artifacts for G0-07 through G0-10."""

from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path
from typing import Any

from extract_story_candidates import ENGINE_PLAY_RE, LINK_RE, PassageParser, _split_link_target


HOST_SHA256 = "d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a"
HOST_VERSION = "0.5.10.12"
HOST_REF = "DoL-0.5.10.12/Degrees of Lewdity.html"


# These are player-visible event roots, not every branch/continuation passage.
# The exact-host graph supplies the natural source and immutable PID/SHA anchors.
BATCH_NODES: dict[str, dict[str, list[str]]] = {
    "G0-07": {
        "museum-antiques-bdsm-and-painting-events": [
            "Museum", "Museum Sell", "Museum Duck", "Museum Horse", "Museum Famous Horse Agree",
            "Museum Attack", "Museum Hopeless Cycle Painting", "Museum Bleeding Ward Painting",
        ],
        "town-streets-alleys-and-scavenging-encounters": [
            "Alley Dog", "Alleyways Rescue", "Alleyways Capture", "StreetEx1", "Street Molestation",
            "Street Pair", "Street Dogs", "Street Car", "Street Follow", "Street Box", "Street Van Help",
            "Street Kidnap Give", "Street Rainy Follow", "Street Cardboard Box Inspect", "Street Crossing Step",
        ],
        "flats-danube-domus-homes-and-neighbourhood-events": [
            "Flats Auction", "Flats Canal", "Flats Events Knees", "Flats Hookah", "Flats Knock Intro",
            "Danube House Sneak", "Danube Party Intro", "Danube Tea Intro", "Danube Garden Intro",
            "Domus Window", "Domus Babysitting Intro", "Domus Tech Support Intro", "Domus Loft Intro",
        ],
        "pound-and-animal-related-rescue-encounters": [
            "Pound Abduction", "Pound Food Event", "Pound Show", "Pound Escape",
        ],
        "monster-tower": ["Monster Tower"],
        "forest-exploration-and-random-encounters": [
            "Forest", "Forest Clearing", "Forest Mushrooms", "Forest Wolf", "Forest Hunter Intro",
            "Forest Snake", "Forest Cutter", "Forest Deer", "Forest Orchid", "Forest Pitcher",
            "Forest Wasps", "Forest Honey Pick", "Forest Plant Snare", "Forest Boar Brace",
            "Forest Nest Climb", "Forest Snow", "Forest Box",
        ],
        "wolf-pack-hunts-and-attacks": ["Wolf Pack"],
        "lake-and-ivory-route": [
            "Lake Stroll", "Lake Mermaid", "Lake Journey", "Lake Ritual", "Lake Ruin Prison Intro",
            "Lake Mason Intro", "Lake Skate", "Lake Ruin", "Lake Ruin Ivory",
        ],
        "forest-shop-and-gwylan-rituals": [
            "Forest Shop Entrance", "Forest Shop Intro", "Forest Shop Thief", "Forest Shop Trauma",
            "Forest Shop Intruder", "Forest Shop Taken Start", "Forest Shop Hunt Intro", "Gwylan Ritual Bait",
            "Gwylan Ritual Select", "Gwylan Ritual Start",
        ],
        "tentacle-world-and-tentacle-encounters": ["Tentacle World Intro"],
    },
    "G0-08": {
        "asylum-and-asylum-cell-route": [
            "Asylum Intro", "Asylum Cell", "Asylum Button Press", "Asylum Inkblot Answer Honestly",
            "Asylum Machine", "Asylum Pill Sit", "Asylum Socialise", "Asylum Study", "Asylum Shower",
            "Asylum Garden", "Asylum Fake Treatment", "Asylum Escape",
        ],
        "churchyard-and-cemetery-scenes": ["Churchyard", "Churchyard Catacombs Intro"],
        "bog-and-moor-events": [
            "Bog Intro", "Bog Lizard Stand", "Bog Tentacles", "Bog Lost", "Moor Abduction",
            "Moor Quicksand", "Moor Vehicle", "Moor Flower", "Moor Tentacles", "Moor Youths",
        ],
        "bird-tower-and-bird-events": [
            "Bird Capture", "Bird Tower", "Bird Hunt Intro", "Bird Tower Night Flight",
            "Bird Tower Build", "Bird Tower Casual Flight", "Bird Tower Mating Ritual Start",
        ],
        "estate-and-manor-events": [
            "Estate", "Estate Approach", "Estate Cards Intro", "Estate Stone Approach", "Estate Manor Approach",
        ],
        "riding-and-horse-events": ["Riding School Register", "Riding School Lesson", "Riding School Contact"],
        "maze-and-special-plains-encounters": ["Maze Intro Explain", "Maze Entrance", "Maze Painting"],
        "island-arrival-exploration-and-return-voyage": [
            "Island", "Island Explore", "Island Castle Approach", "Island Sail", "Island Return Voyage",
        ],
        "island-construction-shelter-and-raft": [
            "Island Build", "Island Build Simple Trap", "Island Build Simple Curtains",
            "Island Build Simple Camouflage", "Island Build Raft",
        ],
        "island-survival-hunger-sleep-and-defeat": [
            "Island Hunger", "Island Sleep", "Island Passout", "Island Defeat",
        ],
    },
    "G0-09": {
        "island-resource-gathering-and-crafting-events": [
            "Island Plumeria", "Island Walnut Punch", "Island Walnut Gather", "Island Rope",
        ],
        "island-animal-plant-and-hunting-encounters": [
            "Island Snake Rape", "Island Trap Fight", "Island Wood Ask", "Island Hunted Confront",
            "Island Cats Run", "Island Slugs", "Island Beach", "Island Treeline",
        ],
        "island-rune-submission-and-supernatural-encounters": [
            "Island Runes Physique", "Island Runes Willpower", "Island Runes Submit",
        ],
        "islander-contact-captivity-and-return": ["Islander", "Islander Return Held", "Islander Pirate Return"],
        "pirate-arrival-and-ship-introduction": ["Pirate Intro", "Pirate Deck", "Pirate Passout"],
        "pirate-daily-activities-and-socialisation": [
            "Pirate Dawn", "Pirate Dusk", "Pirate Socialise", "Pirate Search",
        ],
        "pirate-work-rope-and-deck-encounters": [
            "Pirate Swab", "Pirate Rope", "Pirate Work Refuse", "Pirate Scum Deck Rope",
            "Pirate Scum Deck Mop Kick", "Pirate Scum Deck Shanty Join",
        ],
        "pirate-punishments-and-coercive-routes": ["Pirate Punish", "Pirate Punish Figurehead"],
        "pirate-attacks-fights-and-captivity": ["Pirate Attack", "Pirate Scum Bilge Endure"],
        "pirate-return-escape-and-ending-routes": [
            "Pirate Return", "Pirate Smuggler Entrance", "Pirate End",
        ],
    },
    "G0-10": {
        "underground-entry-caves-mines-and-sewers": [
            "Underground Intro", "Underground Cell", "Underground Escape", "Mines Intro", "Mines",
            "Mines Escape", "Sewers Descend", "Sewers Intro", "Sewers Escape",
        ],
        "smuggler-route": [
            "Smuggler Pub Intro", "Smuggler Pub", "Smuggler Pub Sewer Intro",
            "Smuggler Pub Beach Cave Intro", "Smuggler Forest", "Smuggler Steal",
        ],
        "underground-robin-encounters": [
            "Underground Cell Robin Talk", "Underground Robin Stage Intro", "Underground Robin Dice Intro",
            "Underground Robin Tentacles Intro", "Underground Robin Machine Intro",
            "Underground Robin Kiss Intro", "Underground Robin Hunt Intro", "Underground Robin Escape Stalk",
        ],
        "pregnancy-and-children": [
            "Pregnancy Introduction", "Pregnancy ultrasound", "Pregnancy Birth Hospital",
            "Pregnancy Birth Forest Shop", "Pregnancy Birth Asylum", "Children Activity Events",
        ],
        "nightmare-and-corruption-scenes": [
            "Nightmare Eden", "Nightmare Wraith", "Nightmare Bird", "Nightmare Harper",
            "Nightmare Corrupt Sydney", "Nightmare Alex", "Nightmare Witch", "Nightmare Gwylan", "Nightmare Office",
        ],
        "exhibition-and-public-exposure-events": [
            "Street Private Show Strip", "Street Private Photoshoot Alley", "Street Exhibitionism Fame Shamed",
            "Forest Cutter Exhibitionism", "Moor Youths Exhibitionism",
        ],
        "masturbation-and-body-state-scenes": [
            "Masturbation", "Lake Masturbation", "Island Masturbation", "Asylum Masturbation",
            "Moor Flower Masturbation",
        ],
        "seasonal-christmas-halloween-and-valentine-events": [
            "Christmas Mirror", "Lake Halloween Party", "Eden Halloween", "Eden Christmas Meal",
            "Eden Valentines Bath", "Gwylan Talk Clothes Halloween",
            "Gwylan Talk Clothes Valentines",
        ],
        "hopeless-cycle-and-other-ending-routes": [
            "Hopeless Cycle Ending F", "Hopeless Cycle Ending E", "Hopeless Cycle Ending D",
            "Hopeless Cycle Ending C", "Hopeless Cycle Ending B", "Hopeless Cycle Ending A",
            "Hopeless Cycle Ending S",
        ],
    },
}


SERIES_ENTRY_HINTS: dict[str, list[str]] = {
    "museum-antiques-bdsm-and-painting-events": ["Oxford Street", "Museum"],
    "town-streets-alleys-and-scavenging-encounters": ["Connudatus Street", "Nightingale Street", "Elk Street", "Widgets Events Street", "Widgets Street"],
    "flats-danube-domus-homes-and-neighbourhood-events": ["Danube Street", "Domus Street", "Flats"],
    "pound-and-animal-related-rescue-encounters": ["Pound Cage", "Pound Door"],
    "monster-tower": ["Moor"],
    "forest-exploration-and-random-encounters": ["Forest", "Widgets Forest"],
    "wolf-pack-hunts-and-attacks": ["Forest", "Wolf Cave"],
    "lake-and-ivory-route": ["Forest", "Lake Shore", "Lake Office"],
    "forest-shop-and-gwylan-rituals": ["Forest", "Forest Shop", "Forest Shop Widgets"],
    "tentacle-world-and-tentacle-encounters": ["Tentacle Plains", "Tentacle World"],
    "asylum-and-asylum-cell-route": ["Hospital Bed Examination", "Asylum Cell", "Asylum"],
    "churchyard-and-cemetery-scenes": ["Forest", "Churchyard"],
    "bog-and-moor-events": ["Lake Depths", "Bog", "Moor", "Widgets Bog", "Widgets Moor"],
    "bird-tower-and-bird-events": ["Moor", "Bird Tower", "Widgets Bird"],
    "estate-and-manor-events": ["Moor", "Estate", "Estate Manor"],
    "riding-and-horse-events": ["Harvest Street", "Riding School"],
    "maze-and-special-plains-encounters": ["Plains", "Maze Entrance"],
    "island-arrival-exploration-and-return-voyage": ["Sea", "Island", "Widgets Island"],
    "island-construction-shelter-and-raft": ["Island", "Island Build", "Widgets Island"],
    "island-survival-hunger-sleep-and-defeat": ["Island", "Island Bed", "Widgets Island"],
    "island-resource-gathering-and-crafting-events": ["Island", "Widgets Island"],
    "island-animal-plant-and-hunting-encounters": ["Island", "Island Beach", "Island Treeline", "Widgets Island"],
    "island-rune-submission-and-supernatural-encounters": ["Island", "Widgets Island"],
    "islander-contact-captivity-and-return": ["Island", "Islander", "Widgets Island"],
    "pirate-arrival-and-ship-introduction": ["Sea", "Pirate Intro", "Pirate Deck", "Widgets Pirates"],
    "pirate-daily-activities-and-socialisation": ["Pirate Deck", "Pirate Cabin", "Widgets Pirates"],
    "pirate-work-rope-and-deck-encounters": ["Pirate Deck", "Pirate Cabin", "Widgets Pirates"],
    "pirate-punishments-and-coercive-routes": ["Pirate Deck", "Pirate Cabin", "Widgets Pirates"],
    "pirate-attacks-fights-and-captivity": ["Pirate Deck", "Pirate Cabin", "Widgets Pirates"],
    "pirate-return-escape-and-ending-routes": ["Pirate Deck", "Pirate Zephyr", "Widgets Pirates"],
    "underground-entry-caves-mines-and-sewers": ["Underground Intro", "Underground Cell", "Mines", "Sewers Intro", "Widgets Underground"],
    "smuggler-route": ["Pub", "Smuggler Pub", "Widgets Smuggler"],
    "underground-robin-encounters": ["Underground Cell", "Widgets Underground"],
    "pregnancy-and-children": ["Hospital", "Forest Shop", "Asylum", "Widgets Pregnancy", "Widgets children"],
    "nightmare-and-corruption-scenes": ["Bedroom", "Widgets Nightmares"],
    "exhibition-and-public-exposure-events": ["Widgets Exhibitionism", "Widgets Events Street", "Forest", "Moor"],
    "masturbation-and-body-state-scenes": ["Bedroom", "Lake", "Island", "Asylum Cell", "Moor"],
    "seasonal-christmas-halloween-and-valentine-events": ["Bedroom", "Lake", "Eden Cabin", "Forest Shop"],
    "hopeless-cycle-and-other-ending-routes": ["Museum Hopeless Cycle Painting", "Hopeless Cycle"],
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.casefold()).strip("-")


def parse_host(path: Path) -> list[dict[str, Any]]:
    parser = PassageParser()
    with path.open(encoding="utf-8", errors="replace") as handle:
        while chunk := handle.read(1024 * 1024):
            parser.feed(chunk)
    parser.close()
    return parser.passages


def build_incoming(passages: list[dict[str, Any]]) -> dict[str, list[str]]:
    titles = {row["title"] for row in passages}
    incoming: dict[str, set[str]] = defaultdict(set)
    for row in passages:
        for match in LINK_RE.finditer(row["content"]):
            target = _split_link_target(match.group(1))
            if target in titles:
                incoming[target].add(row["title"])
        for match in ENGINE_PLAY_RE.finditer(row["content"]):
            target = match.group(1).strip()
            if target in titles:
                incoming[target].add(row["title"])
    return {key: sorted(value) for key, value in incoming.items()}


def choose_source(
    title: str,
    series_slug: str,
    incoming: dict[str, list[str]],
    passages: list[dict[str, Any]],
) -> tuple[str, str]:
    candidates = [
        source for source in incoming.get(title, [])
        if source != title and not source.startswith("Widgets ") and "Debug" not in source
    ]
    hints = SERIES_ENTRY_HINTS[series_slug]
    for hint in hints:
        if hint in candidates:
            return hint, "exact-host-static-link"
    clean = [
        source for source in candidates
        if not re.search(r"(?: Finish| End| Return| Leave| Back| \d+)$", source)
    ]
    if clean:
        return clean[0], "exact-host-static-link"
    # Dynamic event tables frequently quote a passage in a widget rather than
    # exposing a static SugarCube link. An exact string reference is still an
    # auditable dispatch trace and is preferred over any return/back-link.
    referrers = [
        row["title"] for row in passages
        if row["title"] != title and title in row["content"] and "Debug" not in row["title"]
    ]
    widget_referrers = [source for source in referrers if source.startswith("Widgets ")]
    if widget_referrers or referrers:
        return (widget_referrers or referrers)[0], "exact-host-string-dispatch"
    # A series entry hint is not enough to claim the semantic trace complete.
    # Preserve it as the next passage to inspect and count this node unresolved.
    for hint in hints:
        if any(row["title"] == hint for row in passages) and hint != title:
            return hint, "unresolved-dynamic-entry"
    return title, "unresolved-natural-source"


def source_ref(row: dict[str, Any]) -> str:
    return f"{HOST_REF}#tw-passagedata[pid={row['pid']}]"


def build_batch(
    batch_id: str,
    series_defs: dict[str, list[str]],
    catalog_by_slug: dict[str, dict[str, Any]],
    passages_by_title: dict[str, dict[str, Any]],
    incoming: dict[str, list[str]],
) -> dict[str, Any]:
    reviewed_series: list[dict[str, Any]] = []
    for series_slug, starts in series_defs.items():
        catalog = catalog_by_slug[series_slug]
        nodes: list[dict[str, Any]] = []
        evidence: list[dict[str, Any]] = []
        for start in starts:
            start_row = passages_by_title.get(start)
            if start_row is None:
                raise ValueError(f"{batch_id}/{series_slug}: missing exact-host passage {start!r}")
            natural_source, entry_quality = choose_source(start, series_slug, incoming, list(passages_by_title.values()))
            source_row = passages_by_title[natural_source]
            refs = list(dict.fromkeys([source_ref(source_row), source_ref(start_row)]))
            blockers = ["condition-inventory-pending"]
            if entry_quality.startswith("unresolved-"):
                blockers.insert(0, "natural-source-trace-unresolved")
            node = {
                "eventId": f"dol-0.5.10.12:{series_slug}:{slug(start)}",
                "title": start,
                "naturalSource": natural_source,
                "storyStart": start,
                "sourceRefs": refs,
                "blockers": blockers,
                "adaptationStatus": "candidate",
                "evidenceQuality": entry_quality,
                "reviewNotes": "Player-visible root retained; numbered/choice/sex/finish/result continuations are merged into this node boundary.",
            }
            nodes.append(node)
            evidence.append({
                "entityKey": f"d6b1e6ac8ba2:passage:{start_row['pid']}",
                "pid": start_row["pid"],
                "title": start,
                "passageSha256": start_row["content_sha256"],
                "sourceRef": source_ref(start_row),
                "incomingSource": natural_source,
            })
        reviewed_series.append({
            "seriesKey": catalog["seriesKey"],
            "title": catalog["title"],
            "disposition": "partitioned" if not any(
                node["evidenceQuality"].startswith("unresolved-") for node in nodes
            ) else "pending",
            "sourceArea": catalog["sourceArea"],
            "sourceEvidence": evidence,
            "nodes": nodes,
            "evidenceQuality": "exact-host-passage-and-entry-trace" if not any(
                node["evidenceQuality"].startswith("unresolved-") for node in nodes
            ) else "partial-exact-host-entry-trace",
            "reviewNotes": "The series is partitioned at player-visible roots. Mechanical hubs, widgets and branch continuations are not independent launch nodes.",
        })
    unresolved_series = sum(row["disposition"] == "pending" for row in reviewed_series)
    unresolved_nodes = sum(
        node["evidenceQuality"].startswith("unresolved-")
        for row in reviewed_series for node in row["nodes"]
    )
    partitioned_series = sum(row["disposition"] == "partitioned" for row in reviewed_series)
    return {
        "schemaVersion": 1,
        "batchIds": [batch_id],
        "reviewStatus": "semantic-review-complete-static-evidence" if unresolved_series == 0 else "semantic-review-incomplete",
        "host": {"version": HOST_VERSION, "sha256": HOST_SHA256, "source": HOST_REF},
        "series": reviewed_series,
        "summary": {
            "assignedSeries": len(series_defs),
            "partitionedSeries": partitioned_series,
            "excludedSeries": 0,
            "candidateNodes": sum(len(row["nodes"]) for row in reviewed_series),
            "unresolvedSeries": unresolved_series,
            "unresolvedNodes": unresolved_nodes,
            "verifiedNodes": 0,
            "verificationPolicy": "static-contract-only",
        },
    }


def validate_artifact(artifact: dict[str, Any]) -> None:
    assert artifact["summary"]["assignedSeries"] == (
        artifact["summary"]["partitionedSeries"]
        + artifact["summary"]["excludedSeries"]
        + artifact["summary"]["unresolvedSeries"]
    )
    event_ids: set[str] = set()
    for series in artifact["series"]:
        assert series["disposition"] in {"partitioned", "excluded", "pending"}
        assert series["sourceEvidence"]
        if series["disposition"] == "partitioned":
            assert series["nodes"]
        for node in series.get("nodes", []):
            assert node["adaptationStatus"] != "verified"
            assert node["naturalSource"] and node["storyStart"] and node["sourceRefs"]
            unresolved = node["evidenceQuality"].startswith("unresolved-")
            assert unresolved == ("natural-source-trace-unresolved" in node["blockers"])
            assert node["eventId"] not in event_ids
            event_ids.add(node["eventId"])
    actual_unresolved_nodes = sum(
        node["evidenceQuality"].startswith("unresolved-")
        for series in artifact["series"] for node in series.get("nodes", [])
    )
    assert artifact["summary"]["unresolvedNodes"] == actual_unresolved_nodes
    assert (artifact["reviewStatus"] == "semantic-review-incomplete") == (actual_unresolved_nodes > 0)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--catalog", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    passages = parse_host(args.host)
    passages_by_title = {row["title"]: row for row in passages}
    incoming = build_incoming(passages)
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    catalog_by_slug = {row["seriesKey"].split(":", 2)[-1]: row for row in catalog["series"]}
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for batch_id, definitions in BATCH_NODES.items():
        artifact = build_batch(batch_id, definitions, catalog_by_slug, passages_by_title, incoming)
        validate_artifact(artifact)
        output = args.output_dir / f"semantic-review-{batch_id}.json"
        output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {output}: {artifact['summary']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
