import json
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
        self.assertEqual(report["e2ePolicy"], "cancelled")
        self.assertEqual(
            [item["id"] for item in report["checks"]],
            ["reproducible", "clean-install", "upgrade", "uninstall", "packaged-contract-regression"],
        )
        packaged = report["checks"][-1]
        self.assertGreaterEqual(packaged["catalogEvents"], 1000)
        self.assertLessEqual(packaged["catalogEvents"], 2000)
        self.assertTrue(set(packaged["requiredLegacyIds"]) <= set(packaged["legacyL2EventIds"]))
        self.assertTrue(packaged["runtimeCatalogMatches"])
        self.assertEqual(packaged["missingFiles"], [])
        self.assertEqual(packaged["schemaErrors"], [])

    def test_packaged_contract_rejects_missing_or_corrupted_release_profile(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            files = release_regression._archive_files(Path(artifact["archive"]))

            missing_profile = temp / "missing-profile.zip"
            without_profile = dict(files)
            del without_profile[release_regression.RELEASE_PROFILE_PATH]
            with zipfile.ZipFile(missing_profile, "w") as package:
                for name, payload in without_profile.items():
                    package.writestr(name, payload)
            missing = release_regression.check_packaged_contract(missing_profile, temp)
            self.assertFalse(missing["passed"])
            self.assertEqual(missing["missingFiles"], [release_regression.RELEASE_PROFILE_PATH])

            corrupted_profile = temp / "corrupted-profile.zip"
            profile = json.loads(files[release_regression.RELEASE_PROFILE_PATH])
            profile["legacyL2EventIds"].append("dol-0.5.13.8:missing:fake-l2-adapter")
            altered = {**files, release_regression.RELEASE_PROFILE_PATH: json.dumps(profile).encode("utf-8")}
            with zipfile.ZipFile(corrupted_profile, "w") as package:
                for name, payload in altered.items():
                    package.writestr(name, payload)
            corrupted = release_regression.check_packaged_contract(corrupted_profile, temp)
            self.assertFalse(corrupted["passed"])
            self.assertNotEqual(corrupted["requiredLegacyIds"], corrupted["legacyL2EventIds"])

    def test_uninstall_keeps_user_file(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            result = release_regression.check_uninstall(Path(artifact["archive"]), temp)
        self.assertTrue(result["passed"], result)
        self.assertEqual(result["remainingFiles"], ["user-save.dat"])


if __name__ == "__main__":
    unittest.main()
