#!/usr/bin/env python3
"""Serve an exact DoL host with isolated runtime-baseline test Mods.

Example:
  python3 tools/runtime_baseline_harness.py \
    --host-html /path/to/game.html \
    --maplebirch-zip /path/to/maplebirch.mod.zip \
    --ce-root .

The server binds to loopback by default. It builds the current CE and a
test-only capture Mod in a temporary directory, prints all artifact hashes,
and removes the temporary directory on Ctrl-C or SIGTERM.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import signal
import subprocess
import sys
import tempfile
import threading
import zipfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath
from typing import Any, Iterable
from urllib.parse import unquote, urlsplit

from extract_host_mod_inventory import (
    MAX_MOD_BOOT_BYTES,
    MAX_MOD_ZIP_TOTAL_BYTES,
    extract_inventory,
    safe_read_zip_member,
)


CAPTURE_RESULT_ID = "ce-runtime-baseline-result"
EXTERNAL_MOD_PATHS = (
    "/mods/maplebirch.mod.zip",
    "/mods/cheat-extended.mod.zip",
    "/mods/runtime-baseline-capture.mod.zip",
)
MANIFEST_FILE_LIST_KEYS = {
    "additionBinaryFile",
    "additionFile",
    "imgFileList",
    "imgFileReplaceList",
    "scriptFileList",
    "scriptFileList_earlyload",
    "scriptFileList_inject_early",
    "scriptFileList_preload",
    "styleFileList",
    "tweeFileList",
}
FIXED_ZIP_TIME = (1980, 1, 1, 0, 0, 0)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def canonical_json(value: Any) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode(
        "utf-8"
    )


def _relative_manifest_path(value: str) -> PurePosixPath:
    path = PurePosixPath(value)
    if path.is_absolute() or ".." in path.parts or not path.parts:
        raise ValueError(f"unsafe manifest path: {value!r}")
    return path


def _strings_in(value: Any) -> Iterable[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from _strings_in(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from _strings_in(item)


def manifest_resource_paths(boot: dict[str, Any]) -> list[PurePosixPath]:
    values: set[PurePosixPath] = {PurePosixPath("boot.json")}
    for key in MANIFEST_FILE_LIST_KEYS:
        for item in _strings_in(boot.get(key, [])):
            values.add(_relative_manifest_path(item))

    def visit(value: Any) -> None:
        if isinstance(value, list):
            for item in value:
                visit(item)
        elif isinstance(value, dict):
            for key, item in value.items():
                if key == "replaceFile" and isinstance(item, str):
                    values.add(_relative_manifest_path(item))
                else:
                    visit(item)

    visit(boot.get("addonPlugin", []))
    return sorted(values, key=str)


def deterministic_zip(files: dict[str, bytes]) -> bytes:
    output = tempfile.SpooledTemporaryFile(max_size=16 * 1024 * 1024)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, FIXED_ZIP_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o100644 << 16
            archive.writestr(info, files[name])
    output.seek(0)
    data = output.read()
    output.close()
    return data


def build_ce_zip(ce_root: Path) -> tuple[bytes, dict[str, Any], list[str]]:
    root = ce_root.resolve()
    boot_path = root / "boot.json"
    try:
        boot = json.loads(boot_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"cannot read CE boot.json: {exc}") from exc
    if not isinstance(boot, dict):
        raise ValueError("CE boot.json root must be an object")

    files: dict[str, bytes] = {}
    resources = manifest_resource_paths(boot)
    for relative in resources:
        source = (root / Path(*relative.parts)).resolve()
        try:
            source.relative_to(root)
        except ValueError as exc:
            raise ValueError(f"manifest resource escapes CE root: {relative}") from exc
        if not source.is_file():
            raise ValueError(f"CE manifest resource is missing: {relative}")
        files[str(relative)] = source.read_bytes()
    return deterministic_zip(files), boot, [str(path) for path in resources]


def _capture_runner(
    capture_source: str,
    baseline: dict[str, Any],
    expected_runtime_mods: list[dict[str, str]],
) -> str:
    source_literal = json.dumps(capture_source, ensure_ascii=False)
    result_id_literal = json.dumps(CAPTURE_RESULT_ID)
    baseline_literal = json.dumps(baseline, ensure_ascii=False, sort_keys=True)
    expected_mods_literal = json.dumps(expected_runtime_mods, ensure_ascii=False, sort_keys=True)
    return f"""(() => {{
  \"use strict\";
  const captureSource = {source_literal};
  const resultId = {result_id_literal};
  const baseline = {baseline_literal};
  const expectedRuntimeMods = {expected_mods_literal};
  const runCapture = async () => {{
    let result;
    try {{
      const report = await (0, eval)(captureSource);
      const observedByName = new Map();
      for (const mod of report.mods) {{
        const values = observedByName.get(mod.name) || [];
        values.push(mod);
        observedByName.set(mod.name, values);
      }}
      const duplicateObservedNames = Array.from(observedByName.entries())
        .filter(([, values]) => values.length > 1)
        .map(([name]) => name)
        .sort();
      const expectedByName = new Map(expectedRuntimeMods.map(mod => [mod.name, mod]));
      const missing = expectedRuntimeMods
        .filter(expected => !observedByName.has(expected.name))
        .map(expected => expected.name);
      const versionMismatches = expectedRuntimeMods.flatMap(expected => {{
        const observed = observedByName.get(expected.name)?.[0];
        return observed && observed.version !== expected.version
          ? [{{ name: expected.name, expected: expected.version, observed: observed.version }}]
          : [];
      }});
      const unexpected = report.mods
        .filter(mod => !expectedByName.has(mod.name))
        .map(mod => ({{ name: mod.name, version: mod.version, runtimeOrder: mod.runtimeOrder }}));
      const observedRuntimeMods = expectedRuntimeMods.map(expected => {{
        const observed = observedByName.get(expected.name)?.[0];
        return {{
          ...expected,
          observed: Boolean(observed),
          observedVersion: observed?.version ?? null,
          runtimeOrder: observed?.runtimeOrder ?? null,
        }};
      }});
      const modLoadCompleted =
        duplicateObservedNames.length === 0 && missing.length === 0 &&
        versionMismatches.length === 0 && unexpected.length === 0 &&
        report.mods.length === expectedRuntimeMods.length;
      result = {{
        schemaVersion: 1,
        status: \"ok\",
        capturePhase: \"storyready\",
        storyReadyObserved: true,
        modLoadCompleted,
        modLoadEvidence: {{
          expectedRuntimeMods,
          observedRuntimeMods,
          duplicateObservedNames,
          missing,
          versionMismatches,
          unexpected,
          expectedCount: expectedRuntimeMods.length,
          observedCount: report.mods.length,
        }},
        ...baseline,
        capturedAt: report.capturedAt,
        gameVersion: report.gameVersion,
        modLoaderVersion: report.modLoaderVersion,
        browser: report.browser,
        runtimeModSetAndOrderSha256: report.runtimeModSetAndOrderSha256,
        runtimeCompositeSha256: report.runtimeInventorySha256,
        mods: report.mods,
        story: {{
          enumerationSource: report.story.enumerationSource,
          passageCount: report.story.passageCount,
          fingerprintSha256: report.story.fingerprintSha256,
        }},
        setup: {{
          keyCount: report.setup.keyCount,
          surfaceFingerprintSha256: report.setup.surfaceFingerprintSha256,
        }},
      }};
    }} catch (error) {{
      result = {{
        schemaVersion: 1,
        status: \"error\",
        error: {{
          name: error?.name || \"Error\",
          message: error?.message || String(error),
          stack: error?.stack || null,
        }},
      }};
    }}
    let node = document.getElementById(resultId);
    if (!node) {{
      node = document.createElement(\"pre\");
      node.id = resultId;
      node.hidden = true;
      document.body.appendChild(node);
    }}
    node.textContent = JSON.stringify(result);
    window.CE_RUNTIME_BASELINE_RESULT = result;
  }};
  const addonPluginManager = window.modSC2DataManager?.getAddonPluginManager?.();
  if (!addonPluginManager?.registerAddonPlugin) {{
    throw new Error("CE runtime baseline cannot access ModLoader AddonPluginManager");
  }}
  addonPluginManager.registerAddonPlugin(
    "CE Runtime Baseline Capture",
    "RuntimeBaselineCapture",
    {{
      async whenSC2StoryReady() {{
        await runCapture();
      }},
    }},
  );
}})();
"""


def build_capture_mod(
    capture_script: Path,
    baseline: dict[str, Any] | None = None,
    expected_runtime_mods: list[dict[str, str]] | None = None,
) -> tuple[bytes, dict[str, Any]]:
    try:
        capture_source = capture_script.read_text(encoding="utf-8")
    except OSError as exc:
        raise ValueError(f"cannot read runtime fingerprint collector: {exc}") from exc
    boot = {
        "name": "CE Runtime Baseline Capture",
        "version": "1.0.0",
        "styleFileList": [],
        "scriptFileList": [],
        "tweeFileList": [],
        "imgFileList": [],
        "scriptFileList_inject_early": ["runtime-capture-runner.js"],
        "scriptFileList_earlyload": [],
        "scriptFileList_preload": [],
        "additionFile": ["capture_runtime_story_fingerprint.js"],
        "dependenceInfo": [
            {"modName": "ModLoader", "version": ">=2.17.0"},
            {"modName": "cheat extended", "version": ">=1.22.1"},
        ],
    }
    files = {
        "boot.json": canonical_json(boot),
        "capture_runtime_story_fingerprint.js": capture_source.encode("utf-8"),
        "runtime-capture-runner.js": _capture_runner(
            capture_source, baseline or {}, expected_runtime_mods or []
        ).encode("utf-8"),
    }
    return deterministic_zip(files), boot


def git_head(path: Path) -> str | None:
    try:
        result = subprocess.run(
            ["git", "-C", str(path), "rev-parse", "HEAD"],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return None
    return result.stdout.strip() or None


def read_mod_boot(path: Path) -> dict[str, Any]:
    try:
        with zipfile.ZipFile(path) as archive:
            raw = safe_read_zip_member(
                archive,
                "boot.json",
                max_member_bytes=MAX_MOD_BOOT_BYTES,
                max_total_bytes=MAX_MOD_ZIP_TOTAL_BYTES,
            )
            value = json.loads(raw)
    except (OSError, KeyError, ValueError, json.JSONDecodeError, zipfile.BadZipFile) as exc:
        raise ValueError(f"cannot read Mod boot.json from {path}: {exc}") from exc
    if not isinstance(value, dict) or not isinstance(value.get("name"), str) or not isinstance(
        value.get("version"), str
    ):
        raise ValueError(f"Mod boot.json requires string name/version: {path}")
    return value


class HarnessServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address: tuple[str, int], routes: dict[str, tuple[str, Path | bytes]]):
        self.routes = routes
        super().__init__(address, HarnessRequestHandler)


class HarnessRequestHandler(BaseHTTPRequestHandler):
    server: HarnessServer

    def do_GET(self) -> None:  # noqa: N802 - BaseHTTPRequestHandler API
        path = unquote(urlsplit(self.path).path)
        route = self.server.routes.get(path)
        if route is None:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        content_type, source = route
        try:
            data = source.read_bytes() if isinstance(source, Path) else source
        except OSError:
            self.send_error(HTTPStatus.INTERNAL_SERVER_ERROR)
            return
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stderr.write(f"runtime-baseline-http: {fmt % args}\n")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Serve a DoL host with maplebirch, current CE, and a test-only runtime capture Mod.",
        epilog="Stop with Ctrl-C; generated ZIPs live in a temporary directory and are removed on exit.",
    )
    parser.add_argument("--host-html", required=True, type=Path)
    parser.add_argument("--maplebirch-zip", required=True, type=Path)
    parser.add_argument("--ce-root", required=True, type=Path)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", default=0, type=int)
    return parser


def main(argv: Iterable[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    host = args.host_html.resolve()
    maplebirch = args.maplebirch_zip.resolve()
    ce_root = args.ce_root.resolve()
    capture_script = Path(__file__).with_name("capture_runtime_story_fingerprint.js")
    for label, path in (("host HTML", host), ("maplebirch ZIP", maplebirch)):
        if not path.is_file():
            print(f"error: {label} not found: {path}", file=sys.stderr)
            return 2

    try:
        ce_zip, ce_boot, ce_resources = build_ce_zip(ce_root)
        maplebirch_boot = read_mod_boot(maplebirch)
        host_sha256 = sha256_file(host)
        maplebirch_sha256 = sha256_file(maplebirch)
        ce_zip_sha256 = sha256_bytes(ce_zip)
        ce_commit = git_head(ce_root)
        embedded_inventory = extract_inventory(host)
        embedded_inventory_sha256 = embedded_inventory["inventorySha256"]
        baseline = {
            "hostSha256": host_sha256,
            "embeddedModInventorySha256": embedded_inventory_sha256,
            "maplebirchSha256": maplebirch_sha256,
            "ceCommit": ce_commit,
            "ceZipSha256": ce_zip_sha256,
        }
        expected_runtime_mods = [
            {"name": mod["name"], "version": mod["version"]}
            for mod in embedded_inventory["mods"]
        ] + [
            {"name": maplebirch_boot["name"], "version": maplebirch_boot["version"]},
            {"name": ce_boot["name"], "version": ce_boot["version"]},
            {"name": "CE Runtime Baseline Capture", "version": "1.0.0"},
        ]
        expected_names = [mod["name"] for mod in expected_runtime_mods]
        if len(expected_names) != len(set(expected_names)):
            raise ValueError("expected runtime Mod names are not unique")
        capture_zip, capture_boot = build_capture_mod(
            capture_script, baseline, expected_runtime_mods
        )
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    mod_list = canonical_json(list(EXTERNAL_MOD_PATHS))
    temp = tempfile.TemporaryDirectory(prefix="ce-runtime-baseline-")
    temp_root = Path(temp.name)
    ce_path = temp_root / "cheat-extended.mod.zip"
    capture_path = temp_root / "runtime-baseline-capture.mod.zip"
    ce_path.write_bytes(ce_zip)
    capture_path.write_bytes(capture_zip)
    routes: dict[str, tuple[str, Path | bytes]] = {
        "/": ("text/html; charset=utf-8", host),
        f"/{host.name}": ("text/html; charset=utf-8", host),
        "/modList.json": ("application/json; charset=utf-8", mod_list),
        EXTERNAL_MOD_PATHS[0]: ("application/zip", maplebirch),
        EXTERNAL_MOD_PATHS[1]: ("application/zip", ce_path),
        EXTERNAL_MOD_PATHS[2]: ("application/zip", capture_path),
    }

    try:
        server = HarnessServer((args.bind, args.port), routes)
    except OSError as exc:
        temp.cleanup()
        print(f"error: cannot start HTTP server: {exc}", file=sys.stderr)
        return 2

    port = server.server_address[1]
    ready = {
        "event": "runtime-baseline-harness-ready",
        "url": f"http://{args.bind}:{port}/",
        "resultDomId": CAPTURE_RESULT_ID,
        "capturePoint": "first-storyready-no-interaction-required",
        "staticAssetPolicy": "unserved-static-assets-may-404-and-are-outside-the-structure-baseline",
        "expectedRuntimeModCount": len(expected_runtime_mods),
        "externalModOrder": list(EXTERNAL_MOD_PATHS),
        "hashes": {
            "hostSha256": host_sha256,
            "embeddedModInventorySha256": embedded_inventory_sha256,
            "maplebirchSha256": maplebirch_sha256,
            "ceZipSha256": ce_zip_sha256,
            "captureZipSha256": sha256_bytes(capture_zip),
            "modListSha256": sha256_bytes(mod_list),
        },
        "ce": {
            "name": ce_boot.get("name"),
            "version": ce_boot.get("version"),
            "commit": ce_commit,
            "resourceCount": len(ce_resources),
        },
        "captureMod": {
            "name": capture_boot["name"],
            "version": capture_boot["version"],
        },
        "temporaryDirectory": str(temp_root),
    }
    print(json.dumps(ready, ensure_ascii=False, sort_keys=True), flush=True)

    previous_sigterm = signal.getsignal(signal.SIGTERM)
    signal.signal(signal.SIGTERM, lambda _signum, _frame: (_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        pass
    finally:
        signal.signal(signal.SIGTERM, previous_sigterm)
        server.server_close()
        temp.cleanup()
        print(json.dumps({"event": "runtime-baseline-harness-stopped", "cleaned": True}), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
