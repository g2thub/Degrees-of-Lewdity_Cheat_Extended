#!/usr/bin/env python3
"""Machine-verifiable G0-G6 completion gate for the retired 0.5.10.12 Story Launcher ledger.

For the retired 0.5.10.12 historical ledger, source adaptation is proven by
reproducible unit/contract evidence; ``nodeE2E`` is retained only as a legacy
0.5.10.12 audit field and never gates promotion.  Active 0.5.13.8 Cloud Browser
E2E is governed separately by ``data/story/0.5.13.8/release-profile.json`` and
``.github/workflows/e2e-browser.yml``.
"""

import argparse
import hashlib
import json
import sys
import zipfile
from pathlib import Path

from build_release import FORBIDDEN_RELEASE_FILES
from build_story_catalog import extract_runtime_catalog_metadata, render as render_story_catalog
from build_story_series_batches import validate_batches


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SERIES = ROOT / "data/story-series-catalog-0.5.10.12.json"
DEFAULT_NODES = ROOT / "data/story-node-worklist-0.5.10.12.json"
DEFAULT_EVENTS = ROOT / "story-events.json"
DEFAULT_EVIDENCE = ROOT / "data/story-delivery-evidence-0.5.10.12.json"
DEFAULT_SERIES_BATCHES = ROOT / "data/story/0.5.10.12/series-review-batches.json"

FAILURE_PATHS = {
    "navigation-failure",
    "wrong-passage",
    "render-failure",
    "timeout",
    "double-click",
    "cleanup-failure",
}
ADAPTER_FAMILIES = {
    "time-date-weekday-weather",
    "clothing-outfit-exposure-wardrobe",
    "numeric-attributes-money",
    "relationship-npc",
    "inventory-items",
    "task-stage-flags",
    "random-selectors",
    "temporary-widget-context",
    "combat-captivity-overlay",
    "pregnancy-endings-external-writes",
}
ADAPTER_DEFERRALS = {"deferred-no-representative", "r3-policy-required"}
NODE_E2E_CHECKS = {
    "story-start-renders",
    "failed-launch-compensates",
    "hooks-zero",
    "confirmations-enforced",
    "fingerprint-isolation",
}
NODE_CONTRACT_CHECKS = {
    "planner-contract",
    "transaction-compensation",
    "source-start-contract",
}
FIXTURE_CLASSES = {"new", "early", "mid", "late"}
RELEASE_CHECKS = {
    "reproducible",
    "clean-install",
    "upgrade",
    "uninstall",
    "packaged-contract-regression",
}


def _load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def _sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _nonempty(value):
    return isinstance(value, str) and bool(value.strip())


def _valid_proof(value):
    """Require a reproducible observation for every positive gate claim."""
    return (
        isinstance(value, dict)
        and value.get("passed") is True
        and _nonempty(value.get("testCommand"))
        and isinstance(value.get("testFiles"), list)
        and bool(value["testFiles"])
        and all(_nonempty(item) for item in value["testFiles"])
        and _nonempty(value.get("testedAt"))
    )


def _passed_names(records):
    return {
        record.get("id") or record.get("name")
        for record in records or []
        if isinstance(record, dict) and record.get("passed") is True
    }


def _evidence_by_id(records, field):
    result = {}
    for record in records or []:
        if isinstance(record, dict) and _nonempty(record.get(field)):
            result[record[field]] = record
    return result


def evaluate(series_catalog, worklist, registry, evidence, *, root=ROOT, queue_summary=None, series_batches=None):
    """Return a deterministic report.  No status flag can bypass evidence."""
    series = series_catalog.get("series", [])
    nodes = worklist.get("nodes", [])
    events = registry.get("events", registry if isinstance(registry, list) else [])
    event_by_id = _evidence_by_id(events, "eventId")
    node_e2e = _evidence_by_id(evidence.get("nodeE2E"), "eventId")
    node_contracts = _evidence_by_id(evidence.get("nodeContracts"), "eventId")
    adapter_evidence = _evidence_by_id(evidence.get("adapterFamilies"), "family")

    included_nodes = [node for node in nodes if node.get("disposition", "included") != "excluded"]
    excluded_nodes = [node for node in nodes if node.get("disposition") == "excluded"]
    partitioned_nodes = [node for node in included_nodes if node.get("partitionStatus") == "partitioned"]
    verified_claims = [node for node in included_nodes if node.get("verified") is True]

    included_series = [item for item in series if item.get("status") == "partitioned"]
    excluded_series = [item for item in series if item.get("status") == "excluded"]
    unresolved_series = [item for item in series if item.get("status") not in {"partitioned", "excluded"}]
    nodes_by_series = {}
    for node in included_nodes:
        nodes_by_series.setdefault(node.get("seriesKey"), []).append(node)

    evidence_node_ids = set(node_e2e)
    verified_with_contract = []
    for node in verified_claims:
        contract = node_contracts.get(node.get("eventId"), {})
        if contract.get("passed") is True and _valid_proof(contract.get("evidence")):
            verified_with_contract.append(node)

    source_total = source_pending = 0
    if isinstance(queue_summary, dict):
        summary = queue_summary.get("summary", queue_summary)
        source_total = int(summary.get("entityCount", 0) or 0)
        source_pending = int(summary.get("pendingCount", 0) or 0)

    metrics = {
        "series": {
            "total": len(series),
            "partitioned": len(included_series),
            "excluded": len(excluded_series),
            "unresolved": len(unresolved_series),
        },
        "nodes": {
            "included": len(included_nodes),
            "partitioned": len(partitioned_nodes),
            "excluded": len(excluded_nodes),
            "verifiedClaims": len(verified_claims),
            "exactHostE2E": len(evidence_node_ids & {node.get("eventId") for node in included_nodes}),
            "verifiedWithEvidence": len(verified_with_contract),
        },
        "sourceEntities": {
            "total": source_total,
            "reviewed": max(0, source_total - source_pending),
            "pending": source_pending,
        },
        "adapterFamilies": {
            "required": len(ADAPTER_FAMILIES),
            "verified": sum(
                1
                for family in ADAPTER_FAMILIES
                if adapter_evidence.get(family, {}).get("passed") is True
                and _nonempty(adapter_evidence.get(family, {}).get("approvedBy"))
            ),
        },
    }

    gates = {}

    g0 = []
    if len(series) != 99:
        g0.append(f"series denominator is {len(series)}, expected 99")
    if unresolved_series:
        g0.append(f"{len(unresolved_series)} series are not partitioned or evidenced exclusions")
    bad_series_exclusions = [item for item in excluded_series if not _nonempty(item.get("exclusionEvidence"))]
    if bad_series_exclusions:
        g0.append(f"{len(bad_series_exclusions)} excluded series lack exclusionEvidence")
    empty_series = [item for item in included_series if not nodes_by_series.get(item.get("seriesKey"))]
    if empty_series:
        g0.append(f"{len(empty_series)} partitioned series have no included nodes")
    required_node_fields = ("eventId", "seriesKey", "naturalSource", "storyStart", "owner")
    incomplete_nodes = [
        node for node in included_nodes
        if node.get("partitionStatus") != "partitioned"
        or any(not _nonempty(node.get(field)) for field in required_node_fields)
        or not node.get("sourceRefs")
    ]
    if incomplete_nodes:
        g0.append(f"{len(incomplete_nodes)} included nodes lack a complete partition contract")
    bad_node_exclusions = [node for node in excluded_nodes if not _nonempty(node.get("exclusionEvidence"))]
    if bad_node_exclusions:
        g0.append(f"{len(bad_node_exclusions)} excluded nodes lack exclusionEvidence")
    if evidence.get("denominatorFrozen") is not True:
        g0.append("included node denominator is not frozen by delivery evidence")
    elif not _valid_proof(evidence.get("denominatorEvidence")):
        g0.append("denominatorFrozen lacks reproducible denominatorEvidence")
    if series_batches is not None:
        batch_errors = validate_batches(series_catalog, series_batches)
        if batch_errors:
            g0.append("series review batches invalid: " + "; ".join(batch_errors))
    gates["G0"] = g0

    g1 = []
    platform = evidence.get("platform", {})
    failure_records = {
        item.get("id") or item.get("name"): item
        for item in platform.get("failurePaths", [])
        if isinstance(item, dict)
    }
    missing_failure_paths = {
        path for path in FAILURE_PATHS
        if not (
            failure_records.get(path, {}).get("passed") is True
            and _valid_proof(failure_records.get(path, {}).get("evidence"))
        )
    }
    if missing_failure_paths:
        g1.append("platform failure-path evidence missing: " + ", ".join(sorted(missing_failure_paths)))
    for field in ("singleCatalog", "runtimeHardeningApproved", "pendingHooksZero"):
        if platform.get(field) is not True or not _valid_proof(platform.get("proofs", {}).get(field)):
            g1.append(f"platform.{field} is not proven true")
    gates["G1"] = g1

    g2 = []
    missing_families = []
    for family in sorted(ADAPTER_FAMILIES):
        item = adapter_evidence.get(family, {})
        approved = (
            item.get("passed") is True
            and item.get("nativeSideEffectsOnce") is True
            and item.get("failureRestoresSnapshot") is True
            and _nonempty(item.get("approvedBy"))
            and _valid_proof(item.get("evidence"))
        )
        deferred = (
            item.get("status") in ADAPTER_DEFERRALS
            and _nonempty(item.get("deferralReason"))
            and isinstance(item.get("blockers"), list)
            and bool(item["blockers"])
        )
        if not (approved or deferred):
            missing_families.append(family)
    if missing_families:
        g2.append(f"{len(missing_families)} adapter families lack approved unit/contract evidence: " + ", ".join(missing_families))
    gates["G2"] = g2

    g3 = []
    not_adapted = [node for node in included_nodes if node.get("adaptationStatus") != "source-adapted" and node.get("adaptationStatus") != "verified"]
    if not_adapted:
        g3.append(f"{len(not_adapted)} included nodes are not source-adapted")
    missing_registry = [node for node in included_nodes if node.get("eventId") not in event_by_id]
    if missing_registry:
        g3.append(f"{len(missing_registry)} included nodes are absent from story-events.json")
    missing_contracts = [node for node in included_nodes if node.get("eventId") not in node_contracts]
    if missing_contracts:
        g3.append(f"{len(missing_contracts)} included nodes lack unit/contract evidence")
    for node in included_nodes:
        contract = node_contracts.get(node.get("eventId"), {})
        checks = _passed_names(contract.get("checks"))
        if contract.get("passed") is not True or not NODE_CONTRACT_CHECKS <= checks or not _valid_proof(contract.get("evidence")):
            g3.append(f"node {node.get('eventId')!r} has incomplete unit/contract evidence")
    gates["G3"] = g3

    g4 = []
    product = evidence.get("product", {})
    if len(events) != len(included_nodes):
        g4.append(f"catalog count mismatch: registry={len(events)}, included nodes={len(included_nodes)}")
    for field in ("uiCountParity", "verifiedOnlyEnabled", "noHardcodedDefinitions"):
        if product.get(field) is not True:
            g4.append(f"product.{field} is not proven true")
    gates["G4"] = g4

    g5 = []
    if len(verified_with_contract) != len(included_nodes):
        g5.append(
            f"verified nodes with approved unit/contract evidence={len(verified_with_contract)}, "
            f"included nodes={len(included_nodes)}"
        )
    for node in included_nodes:
        event_id = node.get("eventId")
        item = node_contracts.get(event_id, {})
        missing_checks = NODE_CONTRACT_CHECKS - _passed_names(item.get("checks"))
        # Contract evidence must cover the lifecycle states that can expose
        # stale writes or failed compensation.  For the retired 0.5.10.12
        # baseline, fixture declarations serve as portable regression evidence.
        missing_fixtures = FIXTURE_CLASSES - set(item.get("fixtures", []))
        if missing_checks or missing_fixtures:
            g5.append(
                f"node {event_id!r} incomplete regression evidence: "
                f"checks={sorted(missing_checks)}, fixtures={sorted(missing_fixtures)}"
            )
    if included_nodes and len(included_series) == 0:
        g5.append("no included series is declared partitioned/series-complete")
    if any(node.get("blockers") for node in included_nodes):
        g5.append("one or more included nodes still have working blockers")
    gates["G5"] = g5

    g6 = []
    release = evidence.get("release", {})
    artifact = release.get("artifact", {})
    artifact_path = Path(artifact.get("path", "")) if _nonempty(artifact.get("path")) else None
    if artifact_path is not None and not artifact_path.is_absolute():
        artifact_path = Path(root) / artifact_path
    if artifact_path is None or not artifact_path.is_file():
        g6.append("release ZIP artifact is missing")
    elif not _nonempty(artifact.get("sha256")) or _sha256(artifact_path) != artifact.get("sha256"):
        g6.append("release ZIP SHA-256 does not match the artifact")
    else:
        try:
            with zipfile.ZipFile(artifact_path) as packaged:
                names = set(packaged.namelist())
                required_files = {"boot.json", "scripts/CE_StoryCatalog.js", "CHANGELOG.md"}
                missing_files = required_files - names
                if missing_files:
                    g6.append("release ZIP missing required files: " + ", ".join(sorted(missing_files)))
                forbidden_files = sorted(FORBIDDEN_RELEASE_FILES & names)
                if forbidden_files:
                    g6.append("release ZIP contains forbidden redundant or legacy files: " + ", ".join(forbidden_files))
                if "boot.json" in names:
                    boot = json.loads(packaged.read("boot.json"))
                    if not _nonempty(release.get("version")) or boot.get("version") != release.get("version"):
                        g6.append("packaged boot.json version does not match release.version")
                if "scripts/CE_StoryCatalog.js" in names:
                    runtime_js = packaged.read("scripts/CE_StoryCatalog.js").decode("utf-8")
                    meta = extract_runtime_catalog_metadata(runtime_js)
                    expected_digest = release.get("catalogSha256")
                    expected_rendered = render_story_catalog(
                        {"schemaVersion": meta["schemaVersion"], "events": meta["events"]},
                        source_digest=expected_digest if _nonempty(expected_digest) else meta["sourceSha256"],
                    )
                    if meta["hasDeepFreeze"] or "Object.freeze(JSON.parse(" not in runtime_js:
                        g6.append("packaged scripts/CE_StoryCatalog.js must use compact JSON.parse format without deepFreeze")
                    if not _nonempty(expected_digest) or meta["sourceSha256"] != expected_digest:
                        g6.append("packaged scripts/CE_StoryCatalog.js Source SHA-256 does not match catalogSha256")
                    if runtime_js != expected_rendered or meta["events"] != events:
                        g6.append("packaged scripts/CE_StoryCatalog.js does not match expected catalog events")
        except (OSError, UnicodeDecodeError, ValueError, zipfile.BadZipFile, KeyError) as error:
            g6.append(f"release ZIP cannot be inspected: {error}")
    if not all(_nonempty(release.get(field)) for field in ("version", "tag", "supportKeySha256")):
        g6.append("release version, tag, or support-key SHA-256 is missing")
    missing_release_checks = RELEASE_CHECKS - _passed_names(release.get("checks"))
    if missing_release_checks:
        g6.append("release evidence missing: " + ", ".join(sorted(missing_release_checks)))
    if any(gates[f"G{number}"] for number in range(6)):
        g6.append("G0-G5 have not all passed")
    gates["G6"] = g6

    gate_report = {
        name: {"passed": not errors, "errors": errors}
        for name, errors in gates.items()
    }
    return {
        "schemaVersion": 1,
        "complete": all(item["passed"] for item in gate_report.values()),
        "metrics": metrics,
        "gates": gate_report,
    }


def _text_report(report):
    metrics = report["metrics"]
    lines = ["Story Launcher delivery: " + ("COMPLETE" if report["complete"] else "INCOMPLETE")]
    lines.append(
        "Series: {partitioned}/{total} partitioned, {excluded} excluded, {unresolved} unresolved".format(
            **metrics["series"]
        )
    )
    lines.append(
        "Nodes: {verifiedWithEvidence}/{included} proven with unit/contract evidence "
        "({partitioned} partitioned, {verifiedClaims} verified claims)".format(
            **metrics["nodes"]
        )
    )
    lines.append(
        "Source entities: {reviewed}/{total} reviewed, {pending} pending".format(
            **metrics["sourceEntities"]
        )
    )
    lines.append(
        "Adapter families: {verified}/{required} verified".format(**metrics["adapterFamilies"])
    )
    for name, gate in report["gates"].items():
        lines.append(f"{name}: " + ("PASS" if gate["passed"] else "FAIL"))
        lines.extend(f"  - {error}" for error in gate["errors"])
    return "\n".join(lines) + "\n"


def _parser():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--series", type=Path, default=DEFAULT_SERIES)
    parser.add_argument("--nodes", type=Path, default=DEFAULT_NODES)
    parser.add_argument("--events", type=Path, default=DEFAULT_EVENTS)
    parser.add_argument("--evidence", type=Path, default=DEFAULT_EVIDENCE)
    parser.add_argument("--queue-summary", type=Path)
    parser.add_argument("--series-batches", type=Path, default=DEFAULT_SERIES_BATCHES)
    parser.add_argument("--json", action="store_true", help="emit the report as JSON")
    return parser


def main(argv=None):
    args = _parser().parse_args(argv)
    try:
        series = _load_json(args.series)
        nodes = _load_json(args.nodes)
        events = _load_json(args.events)
        evidence = _load_json(args.evidence) if args.evidence.is_file() else {}
        queue_path = args.queue_summary
        if queue_path is None:
            version = series.get("gameVersion", "0.5.10.12")
            queue_path = ROOT / f"data/story/{version}/source-entity-queue.summary.json"
        queue_summary = _load_json(queue_path) if queue_path.is_file() else None
        batches = _load_json(args.series_batches) if args.series_batches.is_file() else None
        report = evaluate(series, nodes, events, evidence, root=ROOT, queue_summary=queue_summary, series_batches=batches)
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"delivery gate input error: {error}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(report, ensure_ascii=True, indent=2, sort_keys=True))
    else:
        print(_text_report(report), end="")
    return 0 if report["complete"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
