#!/usr/bin/env python3
"""Generate the browser registry directly from the complete contract artifact."""
from __future__ import annotations

import argparse
import json
from pathlib import Path


HEAD = '''/** Generated from wave3-low-risk-bulk-contracts.json; do not edit rows by hand. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (!target.setup || !Object.isExtensible(target.setup)) return false;
        target.setup.CEStoryLowRiskBulkContracts = api.contracts;
        target.setup.CEStoryLowRiskBulkContractRegistry = api;
        return true;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") {
        if (!api.register(root) && root.document && typeof root.jQuery === "function") {
            const namespace = ".CEStoryLowRiskBulkContractsRegister";
            const retry = () => { if (!api.register(root)) return; root.jQuery(root.document).off(":storyready" + namespace, retry); };
            root.jQuery(root.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        }
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const contracts = Object.freeze('''
TAIL = '''.map(row => Object.freeze(row)));
    return { schemaVersion: 1, gameVersion: "0.5.10.12", contracts };
});
'''


def build(artifact: dict) -> str:
    return HEAD + json.dumps(artifact["contracts"], ensure_ascii=False, separators=(",", ":")) + TAIL


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--contracts", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    artifact = json.loads(args.contracts.read_text(encoding="utf-8"))
    args.output.write_text(build(artifact), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
