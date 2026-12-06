import json
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path

import release_regression


ROOT = Path(__file__).resolve().parents[1]


class ReleaseRegressionTest(unittest.TestCase):
    def test_browser_free_release_lifecycle_passes(self):
        report = release_regression.run(ROOT)
        self.assertTrue(report["passed"], report)
        self.assertEqual(report["e2ePolicy"], "enabled")
        self.assertEqual(
            [item["id"] for item in report["checks"]],
            ["reproducible", "clean-install", "upgrade", "uninstall", "packaged-contract-regression"],
        )
        packaged = report["checks"][-1]
        self.assertEqual(packaged["catalogEvents"], 1979)
        self.assertEqual(packaged["e2ePolicy"], "enabled")
        self.assertTrue(set(packaged["requiredLegacyIds"]) <= set(packaged["legacyL2EventIds"]))
        self.assertEqual(len(packaged["requiredLegacyIds"]), 9)
        self.assertTrue(packaged["runtimeCatalogMatches"])
        self.assertTrue(packaged["compactRuntimeCatalog"])
        self.assertEqual(packaged["missingFiles"], [])
        self.assertEqual(packaged["forbiddenFiles"], [])
        self.assertEqual(packaged["schemaErrors"], [])

    def test_packaged_contract_rejects_missing_tampered_or_unslimmed_artifacts(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            files = release_regression._archive_files(Path(artifact["archive"]))

            missing_catalog = temp / "missing-catalog.zip"
            without_catalog = {k: v for k, v in files.items() if k != release_regression.RUNTIME_CATALOG_PATH}
            with zipfile.ZipFile(missing_catalog, "w") as package:
                for name, payload in without_catalog.items():
                    package.writestr(name, payload)
            missing = release_regression.check_packaged_contract(missing_catalog, temp, ce_root=ROOT)
            self.assertFalse(missing["passed"])
            self.assertEqual(missing["missingFiles"], [release_regression.RUNTIME_CATALOG_PATH])

            bloated_zip = temp / "bloated.zip"
            with_offline = {**files, "story-events.json": (ROOT / "story-events.json").read_bytes()}
            with zipfile.ZipFile(bloated_zip, "w") as package:
                for name, payload in with_offline.items():
                    package.writestr(name, payload)
            bloated = release_regression.check_packaged_contract(bloated_zip, temp, ce_root=ROOT)
            self.assertFalse(bloated["passed"])
            self.assertIn("story-events.json", bloated["forbiddenFiles"])

            corrupted_runtime = temp / "corrupted-runtime.zip"
            altered_runtime = {
                **files,
                release_regression.RUNTIME_CATALOG_PATH: files[release_regression.RUNTIME_CATALOG_PATH] + b"\n// deepFreeze\n",
            }
            with zipfile.ZipFile(corrupted_runtime, "w") as package:
                for name, payload in altered_runtime.items():
                    package.writestr(name, payload)
            corrupted_js = release_regression.check_packaged_contract(corrupted_runtime, temp, ce_root=ROOT)
            self.assertFalse(corrupted_js["passed"])
            self.assertFalse(corrupted_js["runtimeCatalogMatches"])

            fake_root = temp / "fake-root"
            shutil.copytree(ROOT / "data", fake_root / "data")
            shutil.copyfile(ROOT / "story-events.json", fake_root / "story-events.json")
            profile_path = fake_root / release_regression.RELEASE_PROFILE_PATH
            profile = json.loads(profile_path.read_text(encoding="utf-8"))
            profile["legacyL2EventIds"].append("dol-0.5.13.8:missing:fake-l2-adapter")
            profile_path.write_text(json.dumps(profile), encoding="utf-8")
            corrupted = release_regression.check_packaged_contract(Path(artifact["archive"]), temp, ce_root=fake_root)
            self.assertFalse(corrupted["passed"])
            self.assertNotEqual(corrupted["requiredLegacyIds"], corrupted["legacyL2EventIds"])

            stale_count_root = temp / "stale-count-root"
            shutil.copytree(ROOT / "data", stale_count_root / "data")
            shutil.copyfile(ROOT / "story-events.json", stale_count_root / "story-events.json")
            stale_profile_path = stale_count_root / release_regression.RELEASE_PROFILE_PATH
            stale_profile = json.loads(stale_profile_path.read_text(encoding="utf-8"))
            stale_profile["scope"]["expectedCatalogEvents"] = 1946
            stale_profile_path.write_text(json.dumps(stale_profile), encoding="utf-8")
            stale_count = release_regression.check_packaged_contract(Path(artifact["archive"]), temp, ce_root=stale_count_root)
            self.assertFalse(stale_count["passed"])

            disabled_e2e_root = temp / "disabled-e2e-root"
            shutil.copytree(ROOT / "data", disabled_e2e_root / "data")
            shutil.copyfile(ROOT / "story-events.json", disabled_e2e_root / "story-events.json")
            disabled_profile_path = disabled_e2e_root / release_regression.RELEASE_PROFILE_PATH
            disabled_profile = json.loads(disabled_profile_path.read_text(encoding="utf-8"))
            disabled_profile["e2ePolicy"] = "cancelled-by-product-decision"
            disabled_profile_path.write_text(json.dumps(disabled_profile), encoding="utf-8")
            disabled_e2e = release_regression.check_packaged_contract(Path(artifact["archive"]), temp, ce_root=disabled_e2e_root)
            self.assertFalse(disabled_e2e["passed"])

    def test_uninstall_keeps_user_file(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            result = release_regression.check_uninstall(Path(artifact["archive"]), temp)
        self.assertTrue(result["passed"], result)
        self.assertEqual(result["remainingFiles"], ["user-save.dat"])


if __name__ == "__main__":
    unittest.main()
