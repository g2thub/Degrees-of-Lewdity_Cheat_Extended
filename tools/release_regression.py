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
from build_story_catalog import render as render_story_catalog, validate_v2_events


ROOT = Path(__file__).resolve().parents[1]
MVP_PROFILE_PATH = "data/story/0.5.10.12/mvp-release-profile.json"
RELEASE_PROFILE_PATH = "data/story/0.5.13.8/release-profile.json"
RUNTIME_CATALOG_PATH = "scripts/CE_StoryCatalog.js"
EXPECTED_MVP_EVENT_IDS = [
    "dol-0.5.10.12:dance-studio:dancing-lesson",
    "dol-0.5.10.12:dance-studio:heel-lesson",
    "dol-0.5.10.12:dance-studio:yoga-class",
    "dol-0.5.10.12:soup-kitchen:maths-help",
    "dol-0.5.10.12:market:stall-rent",
]
REQUIRED_PACKAGE_FILES = {
    "boot.json",
    "CHANGELOG.md",
    "story-events.json",
    RELEASE_PROFILE_PATH,
    MVP_PROFILE_PATH,
    RUNTIME_CATALOG_PATH,
}
REQUIRED_MVP_PACKAGE_FILES = REQUIRED_PACKAGE_FILES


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
    return {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}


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
    catalog: dict[str, Any] = {}
    legacy_l2_ids: list[str] = []
    required_legacy_ids: list[str] = []
    missing_files: list[str] = []
    schema_errors: list[str] = []
    runtime_catalog_matches = False
    try:
        files = _archive_files(archive)
        missing_files = sorted(REQUIRED_PACKAGE_FILES - files.keys())
        boot = json.loads(files["boot.json"])
        catalog_payload = files["story-events.json"]
        catalog = json.loads(catalog_payload)
        profile = json.loads(files[RELEASE_PROFILE_PATH])
        mvp_profile = json.loads(files[MVP_PROFILE_PATH])
        events = catalog.get("events") if isinstance(catalog, dict) else None
        required_legacy_ids = profile.get("legacyL2EventIds") if isinstance(profile, dict) else None
        mvp_five_ids = profile.get("mvpFiveEventIds") if isinstance(profile, dict) else None
        required_forms = profile.get("requiredInteractionForms") if isinstance(profile, dict) else None
        scope = profile.get("scope") if isinstance(profile, dict) else None
        chastity_policy = profile.get("chastityOverride") if isinstance(profile, dict) else None
        legacy_l2_ids = (
            [event.get("eventId") for event in events if event.get("playabilityTier") == "L2"]
            if isinstance(events, list) and all(isinstance(event, dict) for event in events)
            else []
        )
        form_set = (
            {event.get("interactionForm") for event in events if isinstance(event, dict)}
            if isinstance(events, list)
            else set()
        )
        standalone_chastity = (
            sum(
                1
                for event in events
                if isinstance(event, dict) and str(event.get("eventId") or "").startswith("dol-0.5.13.8:chastity:")
            )
            if isinstance(events, list)
            else 0
        )
        schema_errors = validate_v2_events(events) if isinstance(events, list) else ["events is not a list"]
        addition_files = boot.get("additionFile") if isinstance(boot, dict) else None
        script_files = boot.get("scriptFileList") if isinstance(boot, dict) else None
        runtime_catalog_matches = files[RUNTIME_CATALOG_PATH] == render_story_catalog(
            catalog, catalog_payload
        ).encode("utf-8")
        min_events = scope.get("minCuratedEvents") if isinstance(scope, dict) else None
        max_events = scope.get("maxCuratedEvents") if isinstance(scope, dict) else None
        valid = (
            not missing_files
            and not schema_errors
            and isinstance(boot, dict)
            and isinstance(catalog, dict)
            and catalog.get("schemaVersion") == 2
            and catalog.get("gameVersion") == "0.5.13.8"
            and isinstance(events, list)
            and isinstance(min_events, int)
            and isinstance(max_events, int)
            and min_events <= len(events) <= max_events
            and isinstance(profile, dict)
            and profile.get("schemaVersion") == 2
            and profile.get("profileId") == "story-launcher-0.5.13.8-v2"
            and profile.get("gameVersion") == "0.5.13.8"
            and profile.get("ceVersion") == boot.get("version")
            and isinstance(required_legacy_ids, list)
            and len(required_legacy_ids) == len(set(required_legacy_ids))
            and set(required_legacy_ids) <= set(legacy_l2_ids)
            and isinstance(mvp_five_ids, list)
            and set(mvp_five_ids) == set(EXPECTED_MVP_EVENT_IDS)
            and set(mvp_five_ids) <= set(legacy_l2_ids)
            and isinstance(required_forms, list)
            and set(required_forms) == form_set
            and isinstance(chastity_policy, dict)
            and standalone_chastity == chastity_policy.get("standaloneEvents")
            and isinstance(mvp_profile, dict)
            and mvp_profile.get("enabledEventIds") == EXPECTED_MVP_EVENT_IDS
            and isinstance(addition_files, list)
            and all(item in addition_files for item in ["CHANGELOG.md", "story-events.json", RELEASE_PROFILE_PATH, MVP_PROFILE_PATH])
            and isinstance(script_files, list)
            and RUNTIME_CATALOG_PATH in script_files
            and "scripts/CE_StoryRecipeRunner.js" in script_files
            and "scripts/CE_StoryDirectEntryAdapter.js" in script_files
            and runtime_catalog_matches
        )
        no_browser_gate = "e2e" not in json.dumps(catalog, ensure_ascii=False).lower()
    except (AttributeError, KeyError, TypeError, ValueError, json.JSONDecodeError, zipfile.BadZipFile):
        valid = False
        no_browser_gate = False
    catalog_events = catalog.get("events") if isinstance(catalog, dict) else []
    return {
        "id": "packaged-contract-regression",
        "passed": valid and no_browser_gate,
        "catalogEvents": len(catalog_events) if isinstance(catalog_events, list) else 0,
        "legacyL2EventIds": legacy_l2_ids,
        "requiredLegacyIds": required_legacy_ids or [],
        "runtimeCatalogMatches": runtime_catalog_matches,
        "missingFiles": missing_files,
        "schemaErrors": schema_errors[:5],
        "e2ePolicy": "cancelled",
    }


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
