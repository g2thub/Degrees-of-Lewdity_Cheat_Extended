#!/usr/bin/env python3
"""Extract deterministic metadata for ModLoader ZIPs embedded in a DoL HTML."""

from __future__ import annotations

import argparse
import base64
import binascii
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any, Iterable


ARRAY_PREFIX = b"window.modDataValueZipList = "
VERSION_RE = re.compile(
    rb"(?:\bStartConfig\.version\s*=|"
    rb"\b(?:const|let|var)\s+StartConfig\s*=\s*\{.{0,8192}?\bversion\s*:)"
    rb"\s*[\"']([^\"']+)[\"']",
    re.DOTALL,
)


def _canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _embedded_zip_strings(html: bytes) -> list[str]:
    start = html.find(ARRAY_PREFIX)
    if start < 0:
        raise ValueError("window.modDataValueZipList assignment not found")
    start += len(ARRAY_PREFIX)
    end = html.find(b"];", start)
    if end < 0:
        raise ValueError("window.modDataValueZipList assignment is unterminated")
    value = json.loads(html[start : end + 1])
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ValueError("window.modDataValueZipList is not a string array")
    return value


def _boot_json(zip_bytes: bytes) -> tuple[str, dict[str, Any], bytes]:
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
        paths = [
            name
            for name in archive.namelist()
            if name == "boot.json" or name.endswith("/boot.json")
        ]
        if len(paths) != 1:
            raise ValueError(f"expected one boot.json, found {len(paths)}")
        raw = archive.read(paths[0])
    value = json.loads(raw)
    if not isinstance(value, dict):
        raise ValueError("boot.json root is not an object")
    if not isinstance(value.get("name"), str) or not isinstance(value.get("version"), str):
        raise ValueError("boot.json requires string name and version")
    return paths[0], value, raw


def extract_inventory(source: Path) -> dict[str, Any]:
    html = source.read_bytes()
    version_match = VERSION_RE.search(html)
    mods: list[dict[str, Any]] = []

    for order, encoded in enumerate(_embedded_zip_strings(html), start=1):
        try:
            zip_bytes = base64.b64decode(encoded, validate=True)
            boot_path, boot, boot_raw = _boot_json(zip_bytes)
        except (binascii.Error, ValueError, json.JSONDecodeError, zipfile.BadZipFile) as exc:
            raise ValueError(f"embedded Mod #{order}: {exc}") from exc
        mods.append(
            {
                "embeddedOrder": order,
                "name": boot["name"],
                "version": boot["version"],
                "zipSize": len(zip_bytes),
                "zipSha256": _sha256(zip_bytes),
                "bootJsonPath": boot_path,
                "bootJsonSha256": _sha256(boot_raw),
                "aliases": boot.get("alias", []),
                "dependencies": boot.get("dependenceInfo", []),
                "staticState": "embedded-loader-input",
                "runtimeEnabled": None,
            }
        )

    identity_rows = [
        {
            "embeddedOrder": mod["embeddedOrder"],
            "name": mod["name"],
            "version": mod["version"],
            "zipSha256": mod["zipSha256"],
            "bootJsonSha256": mod["bootJsonSha256"],
        }
        for mod in mods
    ]
    return {
        "schemaVersion": 1,
        "host": {
            "file": source.name,
            "size": len(html),
            "sha256": _sha256(html),
            "gameVersion": (
                version_match.group(1).decode("utf-8") if version_match else "unknown"
            ),
        },
        "source": {
            "expression": "window.modDataValueZipList",
            "embeddedCount": len(mods),
            "orderMeaning": "ModLoader LocalLoader input order before runtime dependency handling",
            "enabledStateMeaning": (
                "embedded-loader-input proves presence and parseability only; "
                "runtimeEnabled requires a post-load browser capture"
            ),
        },
        "inventorySha256": _sha256(_canonical_bytes(identity_rows)),
        "mods": mods,
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Extract embedded ModLoader ZIP identities from a DoL HTML build."
    )
    parser.add_argument("source", type=Path, help="DoL HTML file")
    parser.add_argument("-o", "--output", type=Path, help="JSON output path")
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        inventory = extract_inventory(args.source)
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    output = json.dumps(inventory, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(output, encoding="utf-8")
    else:
        sys.stdout.write(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
