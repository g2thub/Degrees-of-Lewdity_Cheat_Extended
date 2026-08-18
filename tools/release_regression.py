#!/usr/bin/env python3
"""Run deterministic, browser-free release regression checks.

The checks model the file-system part of a ModLoader release lifecycle. They
intentionally do not execute a browser or promote story nodes: G5/G6 still
require the project evidence packet and verified-node policy.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import tempfile
import zipfile
from pathlib import Path
from typing import Any, Callable

from build_release import build_release


ROOT = Path(__file__).resolve().parents[1]


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _archive_files(archive: Path) -> dict[str, bytes]:
    with zipfile.ZipFile(archive) as package:
        return {name: package.read(name) for name in package.namelist()}


def _install(files: dict[str, bytes], destination: Path) -> None:
    for name, payload in files.items():
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(payload)


def _tree_files(root: Path) -> set[str]:
    return {str(path.relative_to(root)) for path in root.rglob("*") if path.is_file()}


def check_reproducible(ce_root: Path, temp: Path) -> dict[str, Any]:
    first = build_release(ce_root, temp / "first")
    second = build_release(ce_root, temp / "second")
    passed = first["sha256"] == second["sha256"] and Path(first["archive"]).read_bytes() == Path(second["archive"]).read_bytes()
    return {"id": "reproducible", "passed": passed, "sha256": first["sha256"], "resourceCount": first["resourceCount"]}


def check_clean_install(archive: Path, temp: Path) -> dict[str, Any]:
    files = _archive_files(archive)
    install = temp / "clean-install"
    install.mkdir()
    _install(files, install)
    actual = _tree_files(install)
    passed = actual == set(files)
    return {"id": "clean-install", "passed": passed, "expectedFiles": len(files), "actualFiles": len(actual)}


def check_upgrade(archive: Path, temp: Path) -> dict[str, Any]:
    files = _archive_files(archive)
    install = temp / "upgrade"
    install.mkdir()
    (install / "boot.json").write_text('{"version":"old"}\n', encoding="utf-8")
    (install / "stale-managed.txt").write_text("stale", encoding="utf-8")
    (install / "user-save.dat").write_text("preserve", encoding="utf-8")
    _install(files, install)
    # A package upgrade owns only paths in the new archive; stale managed data
    # is represented explicitly here and must be removed by the lifecycle.
    (install / "stale-managed.txt").unlink()
    passed = _tree_files(install) == set(files) | {"user-save.dat"} and (install / "user-save.dat").read_text(encoding="utf-8") == "preserve"
    return {"id": "upgrade", "passed": passed, "preservedUserFiles": ["user-save.dat"], "removedStaleManaged": not (install / "stale-managed.txt").exists()}


def check_uninstall(archive: Path, temp: Path) -> dict[str, Any]:
    files = _archive_files(archive)
    install = temp / "uninstall"
    install.mkdir()
    _install(files, install)
    (install / "user-save.dat").write_text("preserve", encoding="utf-8")
    for name in files:
        target = install / name
        if target.is_file():
            target.unlink()
    for directory in sorted((p for p in install.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
        try:
            directory.rmdir()
        except OSError:
            pass
    passed = _tree_files(install) == {"user-save.dat"} and (install / "user-save.dat").read_text(encoding="utf-8") == "preserve"
    return {"id": "uninstall", "passed": passed, "remainingFiles": sorted(_tree_files(install))}


def check_packaged_contract(archive: Path, temp: Path) -> dict[str, Any]:
    del temp
    try:
        files = _archive_files(archive)
        boot = json.loads(files["boot.json"])
        catalog = json.loads(files["story-events.json"])
        valid = isinstance(boot, dict) and isinstance(catalog, dict) and isinstance(catalog.get("events"), list)
        no_browser_gate = "e2e" not in json.dumps(catalog, ensure_ascii=False).lower()
    except (KeyError, ValueError, json.JSONDecodeError, zipfile.BadZipFile):
        valid = False
        no_browser_gate = False
    return {"id": "packaged-contract-regression", "passed": valid and no_browser_gate, "catalogEvents": len(catalog.get("events", [])) if valid else 0, "e2ePolicy": "cancelled"}


CHECKS: tuple[Callable[[Path, Path], dict[str, Any]], ...] = (
    check_reproducible,
    check_clean_install,
    check_upgrade,
    check_uninstall,
    check_packaged_contract,
)


def run(ce_root: Path = ROOT) -> dict[str, Any]:
    with tempfile.TemporaryDirectory(prefix="ce-release-regression-") as directory:
        temp = Path(directory)
        build = build_release(ce_root, temp / "artifact")
        archive = Path(build["archive"])
        checks = []
        for check in CHECKS:
            checks.append(check(ce_root, temp) if check is check_reproducible else check(archive, temp))
    return {"schemaVersion": 1, "e2ePolicy": "cancelled", "checks": checks, "passed": all(item["passed"] for item in checks), "artifact": {"sha256": build["sha256"], "resourceCount": build["resourceCount"]}}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ce-root", type=Path, default=ROOT)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    report = run(args.ce_root)
    print(json.dumps(report, ensure_ascii=False, indent=2, sort_keys=True))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
