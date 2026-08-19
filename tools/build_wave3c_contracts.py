#!/usr/bin/env python3
"""Build executable Wave 3C R2 native-link contracts from the admission ledger.

This artifact never marks a node verified. Unique observed links may be
recommended for source-adapted integration; ambiguous links stay held.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
CLEANUP = [
    "remove-runtime-lifecycle-hooks",
    "clear-launch-watchdog",
    "clear-pending-transaction",
]


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def dump(path: Path, value: dict[str, Any]) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def contract_from_row(row: dict[str, Any], node: dict[str, Any]) -> dict[str, Any]:
    native = row["nativeLink"]
    unique = native.get("observed") is True and native.get("count") == 1
    fingerprints = [native["sourceSha256"], native["targetSha256"]]
    blockers = list(row.get("retainedBlockers") or [])
    if unique and "per-node-combat-rollback-contract-required" not in blockers:
        blockers.append("per-node-combat-rollback-contract-required")
    if unique and "high-risk-manual-approval-pending" not in blockers:
        blockers.append("high-risk-manual-approval-pending")
    return {
        "eventId": row["eventId"],
        "riskLevel": "R2",
        "entryPassage": row["entryPassage"],
        "storyStart": row["storyStart"],
        "sourceFingerprints": fingerprints,
        "nativeLink": {
            "observed": bool(native.get("observed")),
            "count": native.get("count"),
            "sourcePid": native.get("sourcePid"),
            "targetPid": native.get("targetPid"),
            "sourceSha256": native["sourceSha256"],
            "targetSha256": native["targetSha256"],
            "label": native.get("label"),
        },
        "confirmation": {"required": True, "failClosedWithoutAccept": True},
        "conditionContract": {
            "mode": "native-link-presence-plus-source-predicates-diagnostic",
            "rule": "launch only when confirmation accepted AND exactly one visible native link targets storyStart",
            "failure": "fail-closed-without-state-write",
            "requirements": node.get("requirements") or [],
        },
        "remedyContract": {
            "mode": "already-satisfied-or-native-link-only",
            "allowedPaths": [],
            "writes": [],
            "inventedState": False,
        },
        "rollbackContract": {
            "adapterWrites": 0,
            "recoveryPolicy": "history-first",
            "cleanup": list(CLEANUP),
        },
        "promotion": {
            "status": "integration-ready" if unique else "held",
            "verified": False,
            "sourceAdaptedRecommended": unique,
        },
        "retainedBlockers": blockers,
        "eligibility": row.get("eligibility"),
        "title": node.get("title"),
        "seriesKey": node.get("seriesKey"),
    }


def build(worklist: dict[str, Any], eligibility: dict[str, Any]) -> dict[str, Any]:
    nodes = {node["eventId"]: node for node in worklist["nodes"]}
    contracts = []
    for row in eligibility["rows"]:
        node = nodes.get(row["eventId"])
        if node is None:
            raise ValueError(f"eligibility row missing from worklist: {row['eventId']}")
        contracts.append(contract_from_row(row, node))
    ready = [row for row in contracts if row["promotion"]["sourceAdaptedRecommended"]]
    held = [row for row in contracts if not row["promotion"]["sourceAdaptedRecommended"]]
    return {
        "schemaVersion": 1,
        "gameVersion": "0.5.10.12",
        "wave": "G3-Wave3C",
        "status": "r2-unique-link-contracts-ready",
        "policy": {
            "e2e": "cancelled-by-product-decision",
            "promotion": "source-adapted only; verified remains false",
            "confirmation": "R2 launch requires accepted === true",
            "writes": "adapter writes stay empty",
        },
        "summary": {
            "admitted": len(contracts),
            "integrationReady": len(ready),
            "held": len(held),
            "verified": 0,
        },
        "contracts": contracts,
    }


JS_PREFIX = '''/** Generated from data/story/0.5.10.12/wave3c-r2-contracts.json. Do not edit rows by hand. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (!target.setup || !Object.isExtensible(target.setup)) return false;
        target.setup.CEStoryWave3CContracts = api.contracts;
        target.setup.CEStoryWave3CContractRegistry = api;
        return true;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") {
        if (!api.register(root) && root.document && typeof root.jQuery === "function") {
            const namespace = ".CEStoryWave3CContractsRegister";
            const retry = () => {
                if (!api.register(root)) return;
                root.jQuery(root.document).off(":storyready" + namespace, retry);
            };
            root.jQuery(root.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        }
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const CONTRACTS = Object.freeze('''

JS_SUFFIX = ''');
    return { schemaVersion: 1, gameVersion: "0.5.10.12", contracts: CONTRACTS };
});
'''


def emit_js(packet: dict[str, Any]) -> str:
    return JS_PREFIX + json.dumps(packet["contracts"], ensure_ascii=False, separators=(",", ":")) + JS_SUFFIX


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    root = args.root
    packet = build(
        load(root / "data/story-node-worklist-0.5.10.12.json"),
        load(root / "data/story/0.5.10.12/wave3-r2-native-link-eligibility.json"),
    )
    json_path = root / "data/story/0.5.10.12/wave3c-r2-contracts.json"
    js_path = root / "scripts/CE_StoryWave3CContracts.js"
    encoded = json.dumps(packet, ensure_ascii=False, indent=2) + "\n"
    js = emit_js(packet)
    if args.check:
        if json_path.read_text(encoding="utf-8") != encoded:
            raise SystemExit("wave3c-r2-contracts.json is stale")
        if js_path.read_text(encoding="utf-8") != js:
            raise SystemExit("CE_StoryWave3CContracts.js is stale")
        print(json.dumps(packet["summary"], sort_keys=True))
        return 0
    dump(json_path, packet)
    js_path.write_text(js, encoding="utf-8")
    print(json.dumps(packet["summary"], sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
