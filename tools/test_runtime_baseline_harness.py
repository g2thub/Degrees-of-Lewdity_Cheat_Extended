import hashlib
import io
import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

import runtime_baseline_harness as harness


ROOT = Path(__file__).resolve().parents[1]
COLLECTOR = ROOT / "tools" / "capture_runtime_story_fingerprint.js"
APPROVED_BASELINE = ROOT / "data" / "host" / "0.5.10.12-runtime-baseline.json"


class RuntimeBaselineHarnessTest(unittest.TestCase):
    def test_approved_runtime_baseline_contract(self) -> None:
        report = json.loads(APPROVED_BASELINE.read_text(encoding="utf-8"))

        self.assertEqual(report["approvalStatus"], "approved")
        self.assertEqual(report["supportKey"]["gameVersion"], "0.5.10.12")
        self.assertEqual(
            report["supportKey"]["hostSha256"],
            "d6b1e6ac8ba29ea48154e5716121a05f73418039b407a82afa80fdebd3018c4a",
        )
        self.assertTrue(report["browser"]["userAgent"])
        self.assertTrue(report["browser"]["platform"])
        self.assertTrue(report["capture"]["storyReadyObserved"])
        self.assertTrue(report["capture"]["modLoadCompleted"])
        self.assertEqual(report["capture"]["story"]["enumerationSource"], "sugarcube-story-api")
        self.assertEqual(report["capture"]["expectedModCount"], 30)
        self.assertEqual(report["capture"]["observedModCount"], 30)
        self.assertEqual(
            [mod["runtimeOrder"] for mod in report["capture"]["mods"]], list(range(1, 31))
        )
        self.assertEqual(report["capture"]["mods"][-3]["name"], "maplebirch")
        self.assertEqual(report["capture"]["mods"][-2]["name"], "cheat extended")
        self.assertEqual(report["capture"]["mods"][-1]["name"], "CE Runtime Baseline Capture")
        self.assertEqual(len(report["repeatability"]["runs"]), 2)
        self.assertTrue(report["repeatability"]["allStable"])

    def test_ce_zip_contains_exactly_manifest_resources(self) -> None:
        payload, boot, resources = harness.build_ce_zip(ROOT)

        self.assertIsInstance(boot.get("name"), str)
        self.assertIsInstance(boot.get("version"), str)
        self.assertEqual(resources, sorted(resources))
        self.assertEqual(resources, [str(path) for path in harness.manifest_resource_paths(boot)])
        self.assertNotIn("tools/capture_runtime_story_fingerprint.js", resources)
        self.assertNotIn("tools/runtime_baseline_harness.py", resources)

        with zipfile.ZipFile(io.BytesIO(payload)) as archive:
            self.assertEqual(archive.namelist(), resources)
            self.assertEqual(json.loads(archive.read("boot.json")), boot)
            for resource in resources:
                self.assertEqual(archive.read(resource), (ROOT / resource).read_bytes(), resource)
            self.assertTrue(all(info.date_time == harness.FIXED_ZIP_TIME for info in archive.infolist()))

    def test_ce_and_capture_zip_builds_are_reproducible_and_isolated(self) -> None:
        ce_first, _, ce_resources = harness.build_ce_zip(ROOT)
        ce_second, _, _ = harness.build_ce_zip(ROOT)
        baseline = {
            "hostSha256": "1" * 64,
            "embeddedModInventorySha256": "2" * 64,
            "maplebirchSha256": "3" * 64,
            "ceCommit": "4" * 40,
            "ceZipSha256": hashlib.sha256(ce_first).hexdigest(),
        }
        expected_mods = [
            {"name": "maplebirch", "version": "4.1.14"},
            {"name": "cheat extended", "version": "1.22.1"},
            {"name": "CE Runtime Baseline Capture", "version": "1.0.0"},
        ]
        capture_first, capture_boot = harness.build_capture_mod(
            COLLECTOR, baseline, expected_mods
        )
        capture_second, _ = harness.build_capture_mod(COLLECTOR, baseline, expected_mods)

        self.assertEqual(hashlib.sha256(ce_first).digest(), hashlib.sha256(ce_second).digest())
        self.assertEqual(
            hashlib.sha256(capture_first).digest(), hashlib.sha256(capture_second).digest()
        )
        self.assertFalse(
            {"runtime-capture-runner.js", "capture_runtime_story_fingerprint.js"}
            & set(ce_resources)
        )
        with zipfile.ZipFile(io.BytesIO(capture_first)) as archive:
            self.assertEqual(
                set(archive.namelist()),
                {"boot.json", "capture_runtime_story_fingerprint.js", "runtime-capture-runner.js"},
            )
            self.assertEqual(json.loads(archive.read("boot.json")), capture_boot)
            runner = archive.read("runtime-capture-runner.js").decode("utf-8")
        self.assertEqual(capture_boot["scriptFileList"], [])
        self.assertEqual(
            capture_boot["scriptFileList_inject_early"], ["runtime-capture-runner.js"]
        )
        self.assertIn("registerAddonPlugin", runner)
        self.assertIn("whenSC2StoryReady", runner)
        self.assertNotIn('jQuery(document).one(\":storyready', runner)
        for field in (
            "capturePhase",
            "storyReadyObserved",
            "modLoadCompleted",
            "modLoadEvidence",
            "browser: report.browser",
            "runtimeModSetAndOrderSha256",
            "runtimeCompositeSha256",
        ):
            self.assertIn(field, runner)
        for value in baseline.values():
            self.assertIn(value, runner)
        for mod in expected_mods:
            self.assertIn(mod["name"], runner)
            self.assertIn(mod["version"], runner)

    def test_external_mod_order_keeps_capture_last(self) -> None:
        self.assertEqual(
            harness.EXTERNAL_MOD_PATHS,
            (
                "/mods/maplebirch.mod.zip",
                "/mods/cheat-extended.mod.zip",
                "/mods/runtime-baseline-capture.mod.zip",
            ),
        )
        self.assertEqual(
            json.loads(harness.canonical_json(list(harness.EXTERNAL_MOD_PATHS))),
            list(harness.EXTERNAL_MOD_PATHS),
        )

    def test_manifest_rejects_unsafe_or_missing_resources(self) -> None:
        with self.assertRaisesRegex(ValueError, "unsafe manifest path"):
            harness.manifest_resource_paths({"scriptFileList": ["../outside.js"]})
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "boot.json").write_text(
                json.dumps({"name": "CE", "version": "1", "scriptFileList": ["missing.js"]}),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "manifest resource is missing"):
                harness.build_ce_zip(root)

    def test_http_server_serves_only_declared_routes(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            host = root / "Degrees of Lewdity.html"
            host.write_bytes(b"<html>host</html>")
            mod_list = harness.canonical_json(list(harness.EXTERNAL_MOD_PATHS))
            routes: dict[str, tuple[str, Path | bytes]] = {
                "/": ("text/html; charset=utf-8", host),
                "/Degrees of Lewdity.html": ("text/html; charset=utf-8", host),
                "/modList.json": ("application/json; charset=utf-8", mod_list),
                harness.EXTERNAL_MOD_PATHS[0]: ("application/zip", b"maplebirch"),
                harness.EXTERNAL_MOD_PATHS[1]: ("application/zip", b"ce"),
                harness.EXTERNAL_MOD_PATHS[2]: ("application/zip", b"capture"),
            }
            server = harness.HarnessServer(("127.0.0.1", 0), routes)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{server.server_address[1]}"
            try:
                expected = {
                    "/": b"<html>host</html>",
                    "/Degrees%20of%20Lewdity.html": b"<html>host</html>",
                    "/modList.json?cache=bust": mod_list,
                    harness.EXTERNAL_MOD_PATHS[0]: b"maplebirch",
                    harness.EXTERNAL_MOD_PATHS[1]: b"ce",
                    harness.EXTERNAL_MOD_PATHS[2]: b"capture",
                }
                for path, body in expected.items():
                    with urllib.request.urlopen(base + path, timeout=2) as response:
                        self.assertEqual(response.status, 200, path)
                        self.assertEqual(response.read(), body, path)
                        self.assertEqual(response.headers["Cache-Control"], "no-store", path)
                        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff", path)
                for path in ("/missing", "/tools/runtime_baseline_harness.py", "/mods/unknown.zip"):
                    with self.assertRaises(urllib.error.HTTPError) as raised:
                        urllib.request.urlopen(base + path, timeout=2)
                    self.assertEqual(raised.exception.code, 404, path)
                    raised.exception.close()
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=2)


    def test_read_mod_boot_rejects_zip_bomb(self) -> None:
        from extract_host_mod_inventory import MAX_MOD_BOOT_BYTES

        with tempfile.TemporaryDirectory() as tmp:
            bomb_zip = Path(tmp) / "bomb.mod.zip"
            with zipfile.ZipFile(bomb_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
                archive.writestr("boot.json", b" " * (MAX_MOD_BOOT_BYTES + 1024))
            with self.assertRaisesRegex(ValueError, "exceeds"):
                harness.read_mod_boot(bomb_zip)


if __name__ == "__main__":
    unittest.main()
