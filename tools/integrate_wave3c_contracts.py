#!/usr/bin/env python3
"""Apply proven no-write Wave 3C R2 contracts to the story worklist.

Admission already allowed contract work for 24 R2 nodes.  This script records
integration-ready unique-link contracts as ``source-adapted`` and leaves every
node unverified.  Ambiguous-link or held contracts stay ``candidate``.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


REQUIRED_CLEANUP = {
    "remove-runtime-lifecycle-hooks",
    "clear-launch-watchdog",
    "clear-pending-transaction",
}


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _contracts(packet: dict[str, Any]) -> list[dict[str, Any]]:
    rows = packet.get("contracts") or packet.get("nodes") or []
    if not isinstance(rows, list):
        raise ValueError("Wave 3C packet is missing a contracts list")
    return rows


def _ready(contract: dict[str, Any]) -> bool:
    promotion = contract.get("promotion") or {}
    if promotion.get("verified") is True:
        raise ValueError(f"Wave 3C contract falsely verifies {contract.get('eventId')}")
    if promotion.get("status") != "integration-ready":
        return False
    if promotion.get("sourceAdaptedRecommended") is not True:
        return False
    native = contract.get("nativeLink") or {}
    if native.get("observed") is not True or native.get("count") != 1:
        return False
    confirmation = contract.get("confirmation") or {}
    if confirmation.get("required") is not True or confirmation.get("failClosedWithoutAccept") is not True:
        return False
    remedy = contract.get("remedyContract") or {}
    if remedy.get("writes") or remedy.get("allowedPaths") or remedy.get("inventedState") is not False:
        raise ValueError(f"Wave 3C contract writes state: {contract.get('eventId')}")
    rollback = contract.get("rollbackContract") or {}
    cleanup = set(rollback.get("cleanup") or [])
    if rollback.get("adapterWrites") not in (0, None) or not REQUIRED_CLEANUP.issubset(cleanup):
        raise ValueError(f"Wave 3C rollback contract is incomplete: {contract.get('eventId')}")
    fingerprints = contract.get("sourceFingerprints") or []
    if len(fingerprints) != 2 or any(not isinstance(item, str) or len(item) != 64 for item in fingerprints):
        raise ValueError(f"Wave 3C fingerprints are incomplete: {contract.get('eventId')}")
    return True


def integrate(worklist: dict[str, Any], *packets: dict[str, Any]) -> dict[str, Any]:
    by_id = {node["eventId"]: node for node in worklist["nodes"]}
    ready: list[dict[str, Any]] = []
    seen: set[str] = set()
    for packet in packets:
        for contract in _contracts(packet):
            event_id = contract.get("eventId")
            if not event_id:
                raise ValueError("Wave 3C contract is missing eventId")
            if event_id in seen:
                raise ValueError(f"Wave 3C contract artifact contains duplicate event IDs: {event_id}")
            seen.add(event_id)
            if _ready(contract):
                ready.append(contract)

    for contract in ready:
        node = by_id.get(contract["eventId"])
        if node is None:
            raise ValueError(f"Wave 3C contract is missing from worklist: {contract['eventId']}")
        if node["adaptationStatus"] not in {"candidate", "source-adapted"}:
            raise ValueError(f"Wave 3C contract has invalid starting status: {contract['eventId']}")
        if node.get("riskLevel") != "R2":
            raise ValueError(f"Wave 3C contract is not R2: {contract['eventId']}")
        blockers = [
            blocker for blocker in (node.get("blockers") or [])
            if blocker not in {
                "condition-inventory-pending",
                "typed-remedy-review-pending",
                "rollback-contract-pending",
                "high-risk-manual-approval-pending",
            }
        ]
        retained = list(contract.get("retainedBlockers") or [])
        if "r2-explicit-confirmation-required" not in retained:
            retained.append("r2-explicit-confirmation-required")
        if "per-node-native-cleanup-proof-required" not in retained:
            retained.append("per-node-native-cleanup-proof-required")
        merged = list(dict.fromkeys([*blockers, *retained]))
        node.update({
            "adaptationStatus": "source-adapted",
            "verified": False,
            "owner": "Wave 3C R2 native-link adapter",
            "nextAction": "R2 confirmation and unique native-link contract are integrated; overlay cleanup remains a typed blocker",
            "blockers": merged,
            "wave3CIntegration": {
                "strategy": "unique-native-source-link",
                "writes": 0,
                "verified": False,
                "confirmationRequired": True,
                "sourceFingerprints": list(contract["sourceFingerprints"]),
            },
        })
    return worklist


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--contracts", type=Path, nargs="+", required=True)
    args = parser.parse_args()
    packets = [load(path) for path in args.contracts]
    result = integrate(load(args.worklist), *packets)
    args.worklist.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ready = sum(1 for packet in packets for row in _contracts(packet) if _ready(row))
    print(json.dumps({"sourceAdapted": ready, "packets": len(packets)}, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
