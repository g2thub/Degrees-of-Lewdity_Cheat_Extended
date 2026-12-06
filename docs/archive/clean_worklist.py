#!/usr/bin/env python3
"""Strip G2-approved adapter-family-unapproved blockers from the worklist.

A blocker is removed iff it is adapter-family-unapproved:<approved-family-or-alias>.
Deferred-family unapproved blockers and all other blocker kinds are kept.
Family membership of the node is not consulted.
"""

import json
import sys
from collections import Counter, defaultdict

WORKLIST_PATH = "data/story-node-worklist-0.5.10.12.json"
PREFIX = "adapter-family-unapproved:"

# G2 approved families plus obvious slug aliases used on worklist blockers.
APPROVED_FAMILIES = {
    # numeric / money
    "numeric-attributes-money",
    "numeric-attributes",
    "numeric-money",
    "numeric-and-money",
    # relationship / NPC
    "relationship-npc-state",
    "relationship-npc",
    "relationship",
    # task / stage
    "task-stage-flags",
    "task-stage-bundle",
    "task-stage",
    "task",
    # inventory / items
    "inventory-items",
    "inventory-item",
    "inventory",
    # temporary / widget context
    "temporary-widget-context",
    "temporary-context",
    "temporary-state",
    "temporary-component-context",
    # time / date / weekday / weather
    "time-date-weekday-weather",
    "time-temporal",
    "time",
    # clothing / outfit / exposure
    "clothing-outfit-exposure",
    "clothing-wardrobe",
    "clothing",
    # combat / captivity / overlay
    "combat-captivity-overlay",
    "combat-captivity",
    "combat",
    "captivity",
}

# G2 deferred families — never strip these unapproved blockers.
DEFERRED_FAMILIES = {
    "random-selector",
    "pregnancy-ending-external-write",
    "pregnancy-endings",
    "pregnancy-ending",
}


def family_from_blocker(blocker):
    if not isinstance(blocker, str) or not blocker.startswith(PREFIX):
        return None
    return blocker[len(PREFIX):]


def should_remove_blocker(blocker):
    family = family_from_blocker(blocker)
    if family is None:
        return False
    if family in DEFERRED_FAMILIES:
        return False
    return family in APPROVED_FAMILIES


def count_status(nodes):
    return Counter(node.get("adaptationStatus") for node in nodes)


def count_family_unapproved(nodes):
    counts = Counter()
    for node in nodes:
        for blocker in node.get("blockers") or []:
            family = family_from_blocker(blocker)
            if family is not None:
                counts[blocker] += 1
    return counts


def print_counter(title, counts):
    print(title)
    if not counts:
        print("  (none)")
        return
    for key, value in sorted(counts.items(), key=lambda item: (-item[1], item[0])):
        print(f"  {key}: {value}")


def clean_worklist(path):
    print(f"Reading {path}...")
    with open(path, "r", encoding="utf-8") as handle:
        data = json.load(handle)

    nodes = data.get("nodes", [])
    before_status = count_status(nodes)
    before_family = count_family_unapproved(nodes)
    before_nodes = len(nodes)

    print(f"Before nodes: {before_nodes}")
    print(f"Before status: {dict(before_status)}")
    print_counter("Before adapter-family-unapproved blockers:", before_family)

    nodes_modified = 0
    blockers_removed_count = 0
    blocker_types_removed = defaultdict(int)

    for node in nodes:
        blockers = node.get("blockers")
        if not blockers:
            continue
        kept = []
        removed = []
        for blocker in blockers:
            if should_remove_blocker(blocker):
                removed.append(blocker)
                blocker_types_removed[blocker] += 1
            else:
                kept.append(blocker)
        if removed:
            node["blockers"] = kept
            nodes_modified += 1
            blockers_removed_count += len(removed)

    after_status = count_status(nodes)
    after_family = count_family_unapproved(nodes)
    after_nodes = len(nodes)
    verified_false = sum(1 for node in nodes if not node.get("verified"))

    print(f"\nSaving {path}...")
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2, ensure_ascii=False)
        handle.write("\n")

    print("\n" + "=" * 70)
    print("WAVE 0.2 - WORKLIST CLEANUP SUMMARY")
    print("=" * 70)
    print(f"Nodes before/after: {before_nodes}/{after_nodes}")
    print(f"Status before: {dict(before_status)}")
    print(f"Status after:  {dict(after_status)}")
    print(f"verified=false after: {verified_false}")
    print(f"Nodes touched: {nodes_modified}")
    print(f"Total blockers removed: {blockers_removed_count}")
    print_counter("Blockers removed by type:", blocker_types_removed)
    print_counter("Remaining adapter-family-unapproved blockers:", after_family)
    print("=" * 70)

    return {
        "total_nodes": after_nodes,
        "nodes_modified": nodes_modified,
        "blockers_removed": blockers_removed_count,
        "blocker_types": dict(blocker_types_removed),
        "remaining_family_unapproved": dict(after_family),
        "status_before": dict(before_status),
        "status_after": dict(after_status),
    }


if __name__ == "__main__":
    try:
        clean_worklist(WORKLIST_PATH)
        print("\nWorklist cleaned successfully.")
        sys.exit(0)
    except Exception as exc:
        print(f"\nError: {exc}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)
