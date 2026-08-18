#!/usr/bin/env python3
"""Build conservative M5 condition/adaptation plans for G0-07 through G0-10."""

from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from extract_story_candidates import PassageParser


HOST_SHA256 = "d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a"
HOST_VERSION = "0.5.10.12"
PID_RE = re.compile(r"pid=(\d+)")
CONDITION_RE = re.compile(r"<<\s*(if|elseif|unless)\s+(.+?)>>", re.IGNORECASE | re.DOTALL)
SPACE_RE = re.compile(r"\s+")
VARIABLE_RE = re.compile(r"(?<![\w])(?:\$[A-Za-z][\w.]*(?:\[[^\]]+\])?|C\.npc\.[A-Za-z][\w.]*|Time\.[A-Za-z][\w.]*)")


FAMILY_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("time-date-weekday-weather", re.compile(r"\b(?:Time\.|weather|weekday|dayState|hour|season)\b", re.I)),
    ("clothing-outfit-exposure", re.compile(r"\b(?:worn|wardrobe|clothes|clothing|exposed|naked|strip|undies|outfit)\b", re.I)),
    ("numeric-attributes-money", re.compile(r"\b(?:money|stress|trauma|arousal|control|physique|willpower|awareness|fame|purity|corruption)\b", re.I)),
    ("relationship-npc-state", re.compile(r"\b(?:C\.npc|love|lust|dom|rage|Robin|Eden|Gwylan|Ivory|Harper|Sydney|Wren|Remy)\b", re.I)),
    ("inventory-items", re.compile(r"\b(?:inventory|owned|item|food|wood|rope|trap|raft|keycard|weapon|antique|painting)\b", re.I)),
    ("task-stage-flags", re.compile(r"\b(?:stage|task|quest|daily|intro|met|history|ending|cycle|event)\b", re.I)),
    ("random-selector", re.compile(r"\b(?:random|either|event pool|selector|weighted|rng|dice|chance)\b", re.I)),
    ("temporary-widget-context", re.compile(r"\b(?:widget|temporary|_\w+|dynamic|dispatch|context)\b", re.I)),
    ("combat-captivity-overlay", re.compile(r"\b(?:fight|combat|rape|abduction|capture|captiv|punish|asylum|pound|prison|underground|pirate|defeat|escape|shackle|bound|tentacle)\b", re.I)),
    ("pregnancy-ending-external-write", re.compile(r"\b(?:pregnan|birth|children|child|ending|hopeless|localStorage|indexedDB|Save\.|external write)\b", re.I)),
]


R3_RE = re.compile(r"\b(?:pregnan|birth|ending|hopeless|external write|localStorage|indexedDB|Save\.)\b", re.I)
R2_RE = re.compile(r"\b(?:fight|combat|rape|abduction|capture|captiv|punish|asylum|pound|prison|underground|pirate|defeat|shackle|bound|tentacle|nightmare)\b", re.I)
R1_RE = re.compile(r"\b(?:random|selector|widget|dynamic|clothes|money|relationship|task|stage|inventory|masturbation|exhibition)\b", re.I)
EXTERNAL_WRITE_RE = re.compile(r"\b(?:localStorage|indexedDB|Save\.|memorystore|sessionStorage)\b")


def parse_host(path: Path) -> dict[str, dict[str, Any]]:
    parser = PassageParser()
    with path.open(encoding="utf-8", errors="replace") as handle:
        while chunk := handle.read(1024 * 1024):
            parser.feed(chunk)
    parser.close()
    return {row["pid"]: row for row in parser.passages}


def compact(value: str, limit: int = 600) -> str:
    text = SPACE_RE.sub(" ", value).strip()
    return text if len(text) <= limit else text[: limit - 3] + "..."


def referenced_passages(node: dict[str, Any], by_pid: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    for ref in node.get("sourceRefs", []):
        match = PID_RE.search(ref)
        if not match or match.group(1) in seen:
            continue
        passage = by_pid.get(match.group(1))
        if passage:
            result.append(passage)
            seen.add(match.group(1))
    return result


def source_ref(passage: dict[str, Any]) -> str:
    return f"DoL-0.5.10.12/Degrees of Lewdity.html#tw-passagedata[pid={passage['pid']}]"


def condition_inventory(passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for passage in passages:
        for macro, raw in CONDITION_RE.findall(passage["content"]):
            expression = compact(raw)
            identity = (passage["pid"], expression)
            if identity in seen:
                continue
            seen.add(identity)
            variables = sorted(set(VARIABLE_RE.findall(expression)))
            rows.append({
                "id": f"req-{len(rows) + 1:03d}",
                "kind": "source-predicate",
                "macro": macro.casefold(),
                "predicate": expression,
                "predicateSha256": hashlib.sha256(expression.encode("utf-8")).hexdigest(),
                "variables": variables,
                "sourceEvidence": [source_ref(passage)],
                "status": "evidenced-unapproved",
            })
            if len(rows) == 40:
                return rows
    if rows:
        return rows
    refs = [source_ref(passage) for passage in passages]
    return [{
        "id": "req-runtime-context",
        "kind": "runtime-context",
        "macro": None,
        "predicate": None,
        "predicateSha256": None,
        "variables": [],
        "sourceEvidence": refs,
        "status": "blocked-no-explicit-predicate-in-reviewed-passages",
    }]


def adapter_families(node: dict[str, Any], passages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    corpus = "\n".join([node.get("title", ""), node.get("storyStart", ""), node.get("naturalSource", "")]
        + [passage["content"] for passage in passages])
    families: list[dict[str, Any]] = []
    for family, pattern in FAMILY_PATTERNS:
        match = pattern.search(corpus)
        if not match:
            continue
        families.append({
            "family": family,
            "status": "required-unapproved",
            "evidence": compact(match.group(0), 120),
        })
    if not families:
        families.append({
            "family": "temporary-widget-context",
            "status": "review-required",
            "evidence": "No typed state family was proven by the bounded source inventory.",
        })
    return families


def risk_level(node: dict[str, Any], passages: list[dict[str, Any]], families: list[dict[str, Any]]) -> tuple[str, list[str]]:
    corpus = "\n".join([node.get("title", ""), node.get("storyStart", ""), node.get("naturalSource", "")]
        + [passage["content"] for passage in passages])
    family_names = {row["family"] for row in families}
    if R3_RE.search(corpus) or "pregnancy-ending-external-write" in family_names:
        return "R3", ["pregnancy/ending/external-state family requires explicit release policy and manual approval"]
    if R2_RE.search(corpus) or "combat-captivity-overlay" in family_names:
        return "R2", ["combat, coercion, captivity, overlay or escape cleanup can corrupt active story state"]
    if R1_RE.search(corpus) or len(family_names) > 1:
        return "R1", ["bounded state preparation or dynamic selector context is required"]
    return "R0", ["no mutable condition family was proven by the bounded source inventory"]


def trigger_strategy(node: dict[str, Any], risk: str) -> str:
    quality = node.get("evidenceQuality", "")
    title = node.get("title", "")
    if R3_RE.search(title):
        return "source-entry-outcome-route"
    if "widget" in quality or "dispatch" in quality or "string-dispatch" in quality:
        return "widget-selector-with-locked-context"
    if risk == "R2":
        return "source-entry-with-lifecycle-guard"
    return "source-entry"


def build_plan(node: dict[str, Any], by_pid: dict[str, dict[str, Any]]) -> dict[str, Any]:
    passages = referenced_passages(node, by_pid)
    requirements = condition_inventory(passages)
    families = adapter_families(node, passages)
    risk, risk_reasons = risk_level(node, passages, families)
    external: list[dict[str, str]] = []
    for passage in passages:
        match = EXTERNAL_WRITE_RE.search(passage["content"])
        if match:
            external.append({"api": match.group(0), "sourceRef": source_ref(passage)})
    excluded = node.get("disposition") == "excluded"
    dynamic = any(row["family"] in {"random-selector", "temporary-widget-context"} for row in families)
    blockers = list(dict.fromkeys(node.get("blockers", [])))
    if excluded:
        blockers = ["debug-only-excluded"]
    else:
        blockers.extend(f"adapter-family-unapproved:{row['family']}" for row in families)
        blockers.extend(["typed-remedy-review-pending", "rollback-contract-pending", "exact-host-e2e-deferred"])
        if any(row["status"].startswith("blocked-") for row in requirements):
            blockers.append("source-condition-inventory-incomplete")
        if dynamic:
            blockers.append("selector-context-lock-and-seed-policy-pending")
        if risk in {"R2", "R3"}:
            blockers.append("high-risk-manual-approval-pending")
        if external:
            blockers.append("external-write-policy-pending")
    remedies = [] if excluded else [{
        "requirementId": row["id"],
        "strategy": "diagnostic-only",
        "status": "blocked-pending-semantic-approval",
        "writes": [],
        "reason": "No state write is approved from a raw source predicate without a typed adapter and rollback proof.",
    } for row in requirements]
    source_evidence = [{
        "pid": passage["pid"],
        "title": passage["title"],
        "contentSha256": passage["content_sha256"],
        "sourceRef": source_ref(passage),
    } for passage in passages]
    return {
        "eventId": node["eventId"],
        "seriesId": node["eventId"].rsplit(":", 1)[0],
        "title": node["title"],
        "gameVersion": HOST_VERSION,
        "naturalSource": node["naturalSource"],
        "storyStart": node["storyStart"],
        "contentFingerprint": [passage["content_sha256"] for passage in passages],
        "planDisposition": "excluded" if excluded else "blocked",
        "requirements": [] if excluded else requirements,
        "remedies": remedies,
        "allowedPaths": [],
        "temporaryState": [] if excluded else ([{
            "scope": "target-history-node-only",
            "status": "planned-unapproved",
            "cleanup": "clear on display, cancel, timeout and unexpected passage",
        }] if dynamic else []),
        "cleanup": {
            "status": "not-implemented" if not excluded else "not-applicable",
            "onFailure": ["rollback approved snapshots", "remove one-shot hooks"],
            "onCancel": ["rollback approved snapshots", "return through CE escape action"],
            "onSuccess": ["clear temporary selector/widget context", "remove watchdog hooks"],
        },
        "validate": {
            "status": "planned-not-run" if not excluded else "not-applicable",
            "checks": [
                "supported host SHA and all source fingerprints match",
                "natural source side effects execute exactly once",
                "storyStart renders without an unexpected passage",
                "failure and cancel restore every approved snapshot",
                "no pending hooks or temporary context remain",
            ],
        },
        "riskLevel": risk,
        "riskReasons": risk_reasons,
        "reversible": False,
        "externalWrites": external,
        "triggerStrategy": "excluded" if excluded else trigger_strategy(node, risk),
        "adapterFamilies": [] if excluded else families,
        "adaptationStatus": "candidate",
        "blockers": list(dict.fromkeys(blockers)),
        "sourceEvidence": source_evidence,
        "reviewNotes": node.get("reviewNotes", ""),
    }


def validate(artifact: dict[str, Any]) -> None:
    required = {
        "eventId", "requirements", "remedies", "allowedPaths", "temporaryState", "cleanup", "validate",
        "riskLevel", "reversible", "externalWrites", "adapterFamilies", "adaptationStatus", "blockers", "sourceEvidence",
    }
    event_ids: set[str] = set()
    blocked = excluded = 0
    for series in artifact["series"]:
        for node in series["nodes"]:
            missing = required - node.keys()
            if missing:
                raise ValueError(f"{node.get('eventId')}: missing fields {sorted(missing)}")
            if node["eventId"] in event_ids:
                raise ValueError(f"duplicate eventId: {node['eventId']}")
            event_ids.add(node["eventId"])
            if node["adaptationStatus"] == "verified":
                raise ValueError(f"M5 cannot verify node: {node['eventId']}")
            if node["planDisposition"] == "excluded":
                excluded += 1
                if "debug-only-excluded" not in node["blockers"]:
                    raise ValueError(f"excluded node lacks debug evidence marker: {node['eventId']}")
            else:
                blocked += 1
                if node["allowedPaths"] or any(remedy["writes"] for remedy in node["remedies"]):
                    raise ValueError(f"unapproved plan contains writes: {node['eventId']}")
                if not node["sourceEvidence"]:
                    raise ValueError(f"node lacks exact-host source evidence: {node['eventId']}")
    summary = artifact["summary"]
    if summary["plannedNodes"] != blocked or summary["excludedNodes"] != excluded:
        raise ValueError("summary does not match node dispositions")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", type=Path, required=True)
    parser.add_argument("--review-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    by_pid = parse_host(args.host)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for batch in ("G0-07", "G0-08", "G0-09", "G0-10"):
        review_path = args.review_dir / f"semantic-review-{batch}.json"
        review = json.loads(review_path.read_text(encoding="utf-8"))
        series_rows: list[dict[str, Any]] = []
        for series in review["series"]:
            plans = [build_plan(node, by_pid) for node in series["nodes"]]
            series_rows.append({
                "seriesKey": series["seriesKey"],
                "title": series["title"],
                "nodes": plans,
                "status": "adaptation-planning-blocked" if any(row["planDisposition"] == "blocked" for row in plans) else "excluded",
            })
        all_nodes = [node for series in series_rows for node in series["nodes"]]
        artifact = {
            "schemaVersion": 1,
            "batchIds": [batch],
            "workflow": "M5-condition-and-adapter-planning",
            "status": "plans-drafted-unapproved",
            "host": {"version": HOST_VERSION, "sha256": HOST_SHA256},
            "series": series_rows,
            "summary": {
                "series": len(series_rows),
                "nodes": len(all_nodes),
                "plannedNodes": sum(node["planDisposition"] == "blocked" for node in all_nodes),
                "excludedNodes": sum(node["planDisposition"] == "excluded" for node in all_nodes),
                "conditionPlannedNodes": sum(node["adaptationStatus"] == "condition-planned" for node in all_nodes),
                "candidateNodes": sum(node["adaptationStatus"] == "candidate" and node["planDisposition"] != "excluded" for node in all_nodes),
                "verifiedNodes": 0,
                "risk": {level: sum(node["riskLevel"] == level for node in all_nodes) for level in ("R0", "R1", "R2", "R3")},
            },
        }
        validate(artifact)
        output = args.output_dir / f"adaptation-plan-{batch}.json"
        output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {output}: {artifact['summary']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
