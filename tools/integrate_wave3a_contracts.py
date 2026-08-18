#!/usr/bin/env python3
"""Apply proven no-write Wave 3A contracts to the story worklist.

The generic adapter follows a visible native source link and cannot write host
state.  This script records that integration as ``source-adapted`` while
deliberately leaving every node unverified.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


def load(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def integrate(worklist: dict[str, Any], contracts: dict[str, Any]) -> dict[str, Any]:
    by_id = {node["eventId"]: node for node in worklist["nodes"]}
    ready = contracts["contracts"]
    ids = [row["eventId"] for row in ready]
    if len(ids) != len(set(ids)):
        raise ValueError("Wave 3A contract artifact contains duplicate event IDs")

    for contract in ready:
        node = by_id.get(contract["eventId"])
        if node is None:
            raise ValueError(f"Wave 3A contract is missing from worklist: {contract['eventId']}")
        if node["adaptationStatus"] not in {"candidate", "source-adapted"}:
            raise ValueError(f"Wave 3A contract has invalid starting status: {contract['eventId']}")
        if node.get("riskLevel") not in {"R0", "R1"}:
            raise ValueError(f"Wave 3A contract is not low-risk: {contract['eventId']}")
        if contract["remedyContract"]["writes"] or contract["remedyContract"]["allowedPaths"]:
            raise ValueError(f"Wave 3A contract writes state: {contract['eventId']}")

        node.update({
            "adaptationStatus": "source-adapted",
            "verified": False,
            "owner": "Wave 3A native-link adapter",
            "nextAction": "native-link contract is integrated; retain existing condition evidence for verification review",
            "wave3AIntegration": {
                "contract": "data/story/0.5.10.12/wave3a-contracts.json",
                "strategy": "unique-native-source-link",
                "writes": 0,
                "verified": False,
            },
        })
    return worklist


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worklist", type=Path, required=True)
    parser.add_argument("--contracts", type=Path, required=True)
    args = parser.parse_args()
    result = integrate(load(args.worklist), load(args.contracts))
    args.worklist.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"sourceAdapted": len(load(args.contracts)["contracts"])}, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
