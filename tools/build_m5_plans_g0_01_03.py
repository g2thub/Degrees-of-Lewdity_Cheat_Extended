#!/usr/bin/env python3
"""Build conservative M5 condition inventories for G0-01 through G0-03."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/story/0.5.10.12"
sys.path.insert(0, str(ROOT / "tools"))
from extract_story_candidates import PassageParser  # noqa: E402


TOKEN_RE = re.compile(r"<<[^>]*>>|\[\[[^\]]+\]\]", re.DOTALL)
CONTROL_RE = re.compile(r"<<\s*(if|elseif|unless|switch|case)\b(.*?)>>", re.DOTALL | re.IGNORECASE)
STATE_RE = re.compile(
    r"(?<![\w$])(?:"
    r"\$[A-Za-z][\w]*(?:\.[A-Za-z_$][\w$]*|\[[^\]\n]{1,80}\])*|"
    r"_[A-Za-z][\w]*(?:\.[A-Za-z_$][\w$]*)*|"
    r"(?:V|T)\.[A-Za-z][\w]*(?:\.[A-Za-z_$][\w$]*)*|"
    r"C\.npc\.[A-Za-z][\w]*(?:\.[A-Za-z_$][\w$]*)*|"
    r"Time\.[A-Za-z][\w]*(?:\([^>\n]{0,120}\))?"
    r")"
)


ADAPTED = {
    "dol-0.5.10.12:soup-kitchen:maths-help": {
        "requirements": [
            ("maths-project-active", "V.mathsproject == 'ongoing'", "task"),
            ("maths-project-days-initialized", "V.mathsprojectdays >= 0", "task"),
            ("maths-chance-initialized", "V.mathschance >= 0", "task"),
            ("not-already-helped", "V.river_help != 1", "task"),
            ("river-exists", "C.npc.River exists", "relationship"),
            ("river-love", "C.npc.River.love >= 30", "relationship"),
            ("source-initialized", "V.soup_kitchen_init == 1", "task"),
            ("source-open", "Time.hour < 21", "time"),
        ],
        "remedies": [{
            "requirementId": "river-love",
            "strategy": "native-relationship-transaction",
            "approvedBy": "scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js",
        }],
        "allowedPaths": [],
        "temporaryState": {"paths": ["V.molestavoid", "V.phase", "V.phase2", "V.phaselast"], "policy": "trigger-only-native-source-link"},
        "cleanup": ["conditionally compensate native River relationship transaction", "clear StoryRuntime lifecycle hooks"],
        "validate": ["all eight conditionAssertions pass", "rendered passage equals Soup Kitchen Maths"],
        "riskLevel": "R1",
        "reversible": True,
        "externalWrites": {"policy": "none", "paths": []},
        "adapterFamilies": ["relationship", "task", "time", "temporary-context"],
        "triggerStrategy": "source-link",
        "sourceEvidence": [
            "scripts/CE_StoryPlanner_C1_SoupKitchenMaths.js",
            "scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js",
        ],
    },
    "dol-0.5.10.12:robin:hug-cuddle": {
        "requirements": [
            ("player-trauma", "V.trauma >= 1000", "numeric-attributes"),
            ("robin-exists", "C.npc.Robin exists", "relationship"),
            ("robin-initialized", "C.npc.Robin.init == 1", "relationship"),
            ("robin-love", "C.npc.Robin.love >= 49", "relationship"),
            ("robin-trauma", "C.npc.Robin.trauma < 80", "relationship"),
            ("robin-hurt", "V.robin.timer.hurt == 0", "relationship"),
            ("debt-route", "Robin debt route is not pre-empting the source", "task"),
            ("missing-route", "V.robinmissing == 0", "task"),
            ("room-location", "getRobinLocation() == 'orphanage'", "relationship"),
            ("source-priority", "higher-priority Robin source branches are inactive", "task"),
            ("not-already-hugging", "V.robinhugging != 1", "temporary-context"),
        ],
        "remedies": [
            {"requirementId": "player-trauma", "strategy": "set-boundary", "path": "V.trauma", "value": 1000},
            {"requirementId": "robin-love/robin-trauma/robin-hurt", "strategy": "native-relationship-transaction", "approvedBy": "scripts/CE_StoryAdapter_C2_RobinHugCuddle.js"},
        ],
        "allowedPaths": ["V.trauma"],
        "temporaryState": {"paths": ["_robin"], "policy": "native widget read-only; no temporary writes"},
        "cleanup": ["restore V.trauma, V.stress, V.robinhugging and Robin love", "restore absolute time", "disarm intermediate passage hook"],
        "validate": ["all eleven conditionAssertions pass", "rendered passage equals Robin Hug Cuddle"],
        "riskLevel": "R2",
        "reversible": True,
        "externalWrites": {"policy": "none", "paths": []},
        "adapterFamilies": ["numeric-attributes", "relationship", "task", "time", "temporary-context"],
        "triggerStrategy": "native-source-link-chain",
        "sourceEvidence": [
            "scripts/CE_StoryPlanner_C2_RobinHugCuddle.js",
            "scripts/CE_StoryAdapter_C2_RobinHugCuddle.js",
        ],
    },
}


def link_target(markup: str) -> str:
    text = markup.strip()
    if "->" in text:
        return text.split("->", 1)[1].strip()
    if "<-" in text:
        return text.split("<-", 1)[0].strip()
    if "|" in text:
        return text.rsplit("|", 1)[1].strip()
    return text


def enclosing_entry_conditions(content: str, target: str) -> list[str]:
    stack: list[dict[str, str]] = []
    found: list[str] = []
    for match in TOKEN_RE.finditer(content):
        token = match.group(0)
        if token.startswith("[["):
            if link_target(token[2:-2]) == target:
                found.extend(frame["current"] for frame in stack if frame["current"])
            continue
        body = token[2:-2].strip()
        lowered = body.lower()
        if lowered.startswith("/if") or lowered.startswith("/unless"):
            if stack:
                stack.pop()
            continue
        control = CONTROL_RE.fullmatch(token)
        if not control:
            continue
        kind, expression = control.group(1).lower(), " ".join(control.group(2).split())
        if kind == "if":
            stack.append({"root": expression, "current": expression})
        elif kind == "unless":
            stack.append({"root": expression, "current": f"NOT ({expression})"})
        elif kind == "elseif" and stack:
            stack[-1]["current"] = expression
        elif kind == "case" and stack:
            stack[-1]["current"] = f"CASE {expression}"
    return list(dict.fromkeys(found))


def passage_conditions(content: str) -> list[str]:
    expressions = [" ".join(match.group(2).split()) for match in CONTROL_RE.finditer(content) if match.group(2).strip()]
    return list(dict.fromkeys(expressions))


def state_reads(expression: str) -> list[str]:
    return list(dict.fromkeys(match.group(0) for match in STATE_RE.finditer(expression)))


def families_for(reads: list[str], expressions: list[str]) -> list[str]:
    joined = " ".join(reads + expressions).lower()
    result = []
    rules = [
        ("time", ("time.", "$hour", "$day", "$month", "$season", "$weekday")),
        ("clothing", ("$worn", "$wardrobe", "$exposed", "clothes", "outfit")),
        ("relationship", ("c.npc", ".love", ".lust", ".trauma", "$robin", "$sydney", "$avery", "$whitney")),
        ("inventory", ("$inventory", "$foodstuff", "item", "owned")),
        ("numeric-attributes", ("$money", "$stress", "$trauma", "$arousal", "$pain", "$tiredness")),
        ("task", ("stage", "project", "quest", "$daily", "intro", "completed", "missing")),
        ("random-pool", ("random", "$rng", "either(")),
        ("combat-captivity", ("combat", "prison", "bound", "captiv", "pillory", "rape")),
        ("pregnancy", ("pregnan", "birth", "child")),
        ("temporary-context", (" _", "t.", "widget")),
    ]
    for family, needles in rules:
        if any(needle in joined for needle in needles):
            result.append(family)
    return result


def risk_for(series_title: str, node_title: str, expressions: list[str]) -> str:
    text = " ".join((series_title, node_title, *expressions)).lower()
    if any(word in text for word in ("captivity", "abduction", "prison", "underground", "pillory", "corrupt", "rape", "pregnan")):
        return "R3"
    if any(word in text for word in ("sex", "intimacy", "trauma", "abuse", "nude", "punish", "bondage")):
        return "R2"
    return "R1"


def parse_host() -> dict[str, dict[str, Any]]:
    matches = sorted(ROOT.parent.glob("DoL-0.5.10.12*/Degrees of Lewdity.html"))
    if len(matches) != 1:
        raise RuntimeError(f"expected one frozen DoL host, found {len(matches)}")
    parser = PassageParser()
    with matches[0].open("r", encoding="utf-8", errors="replace") as handle:
        while chunk := handle.read(1024 * 1024):
            parser.feed(chunk)
    parser.close()
    return {row["title"]: row for row in parser.passages}


def requirement_rows(node: dict[str, Any], source: dict[str, Any], target: dict[str, Any]) -> list[dict[str, Any]]:
    rows = []
    source_expressions = enclosing_entry_conditions(source["content"], node["storyStart"])
    target_expressions = passage_conditions(target["content"])
    for scope, expressions, passage in (("entry-guard", source_expressions, source), ("story-bootstrap", target_expressions, target)):
        for index, expression in enumerate(expressions, 1):
            rows.append({
                "id": f"observed-{scope}-{index:02d}",
                "kind": "observed-source-condition",
                "scope": scope,
                "expression": expression,
                "stateReads": state_reads(expression),
                "sourceRef": f"Degrees of Lewdity.html#passage-pid={passage['pid']};sha256={passage['content_sha256']}",
                "completeness": "observed-not-approved",
            })
    return rows


def build_candidate(series: dict[str, Any], node: dict[str, Any], passages: dict[str, dict[str, Any]]) -> dict[str, Any]:
    source, target = passages[node["naturalSource"]], passages[node["storyStart"]]
    requirements = requirement_rows(node, source, target)
    expressions = [row["expression"] for row in requirements]
    reads = list(dict.fromkeys(read for row in requirements for read in row["stateReads"]))
    families = families_for(reads, expressions)
    blockers = [{
        "code": "remedy-unapproved" if requirements else "condition-source-unknown",
        "detail": "Static conditions were observed but the complete enclosing/widget condition set and safe writes are not approved." if requirements else "No controlling static condition was recoverable from the immediate source and first passage; widget/runtime tracing is required.",
        "nextAction": "Review invoked widgets and enclosing branches, then approve typed requirements and minimal remedies with exact write paths.",
    }, {
        "code": "temporary-state-unknown",
        "detail": "Temporary variables, widget arguments, and source-entry side effects have not been completely inventoried.",
        "nextAction": "Trace invoked widgets and all source-entry writes before defining temporary state or a trigger adapter.",
    }, {
        "code": "rollback-unplanned",
        "detail": "No allowlisted write plan exists, so reversibility and cleanup cannot yet be demonstrated.",
        "nextAction": "Approve minimal writes, snapshot scope, conditional compensation, cleanup hooks, and failure assertions together.",
    }]
    return {
        "eventId": node["eventId"],
        "title": node["title"],
        "naturalSource": node["naturalSource"],
        "storyStart": node["storyStart"],
        "requirements": requirements,
        "remedies": [],
        "allowedPaths": [],
        "temporaryState": {"status": "unreviewed", "paths": []},
        "cleanup": [],
        "validate": [f"rendered passage must equal {node['storyStart']}", "all approved requirements must pass before navigation"],
        "riskLevel": risk_for(series["title"], node["title"], expressions),
        "reversible": False,
        "externalWrites": {"policy": "not-approved", "paths": []},
        "adapterFamilies": families,
        "triggerStrategy": "widget" if "widget" in node["naturalSource"].lower() else "source-entry",
        "adaptationStatus": "candidate",
        "blockers": blockers,
        "sourceEvidence": [
            *node["sourceRefs"],
            f"Degrees of Lewdity.html#passage-pid={source['pid']};sha256={source['content_sha256']}",
            f"Degrees of Lewdity.html#passage-pid={target['pid']};sha256={target['content_sha256']}",
        ],
    }


def build_adapted(node: dict[str, Any]) -> dict[str, Any]:
    plan = ADAPTED[node["eventId"]]
    requirements = [{
        "id": req_id,
        "kind": "typed-condition",
        "expression": expression,
        "adapterFamily": family,
        "completeness": "implemented-source-adapter",
    } for req_id, expression, family in plan["requirements"]]
    return {
        "eventId": node["eventId"],
        "title": node["title"],
        "naturalSource": node["naturalSource"],
        "storyStart": node["storyStart"],
        "requirements": requirements,
        "remedies": plan["remedies"],
        "allowedPaths": plan["allowedPaths"],
        "temporaryState": plan["temporaryState"],
        "cleanup": plan["cleanup"],
        "validate": plan["validate"],
        "riskLevel": plan["riskLevel"],
        "reversible": plan["reversible"],
        "externalWrites": plan["externalWrites"],
        "adapterFamilies": plan["adapterFamilies"],
        "triggerStrategy": plan["triggerStrategy"],
        "adaptationStatus": "source-adapted",
        "blockers": [{
            "code": "runtime-only-dependency",
            "detail": "Real-host render and rollback verification are intentionally deferred until the complete development package is delivered.",
            "nextAction": "Run the post-development host test before any verified promotion.",
        }],
        "sourceEvidence": [*node["sourceRefs"], *plan["sourceEvidence"]],
    }


def main() -> int:
    passages = parse_host()
    for batch_id in ("G0-01", "G0-02", "G0-03"):
        review_path = DATA / f"m4-semantic-review-{batch_id}.json"
        review = json.loads(review_path.read_text(encoding="utf-8"))
        series_rows = []
        for series in review["series"]:
            nodes = []
            for node in series["nodes"]:
                if node["naturalSource"] not in passages or node["storyStart"] not in passages:
                    raise ValueError(f"missing passage for {node['eventId']}")
                nodes.append(build_adapted(node) if node["eventId"] in ADAPTED else build_candidate(series, node, passages))
            series_rows.append({"seriesKey": series["seriesKey"], "title": series["title"], "nodes": nodes})
        all_nodes = [node for series in series_rows for node in series["nodes"]]
        artifact = {
            "schemaVersion": 1,
            "batchIds": [batch_id],
            "reviewStatus": "m5-condition-inventory-with-blockers",
            "host": review["host"],
            "generatedBy": "tools/build_m5_plans_g0_01_03.py",
            "series": series_rows,
            "summary": {
                "series": len(series_rows),
                "nodes": len(all_nodes),
                "candidateNodes": sum(node["adaptationStatus"] == "candidate" for node in all_nodes),
                "conditionPlannedNodes": 0,
                "sourceAdaptedNodes": sum(node["adaptationStatus"] == "source-adapted" for node in all_nodes),
                "verifiedNodes": 0,
                "requirements": sum(len(node["requirements"]) for node in all_nodes),
                "approvedRemedies": sum(len(node["remedies"]) for node in all_nodes),
                "nodesWithoutObservedConditions": sum(not node["requirements"] for node in all_nodes),
                "nodesWithoutAdapterFamily": sum(not node["adapterFamilies"] for node in all_nodes),
                "unapprovedRemedyNodes": sum(node["adaptationStatus"] == "candidate" for node in all_nodes),
                "rollbackUnplannedNodes": sum(node["adaptationStatus"] == "candidate" for node in all_nodes),
                "blockedNodes": sum(bool(node["blockers"]) for node in all_nodes),
            },
        }
        output = DATA / f"m5-condition-plans-{batch_id}.json"
        output.write_text(json.dumps(artifact, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{batch_id}: {len(series_rows)} series, {len(all_nodes)} nodes -> {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
