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
        self.assertEqual(packaged["enabledEventIds"], release_regression.EXPECTED_MVP_EVENT_IDS)
        self.assertEqual(set(packaged["verifiedEventIds"]), set(release_regression.EXPECTED_MVP_EVENT_IDS))
        self.assertFalse(packaged["bulkContractsEnabled"])
        self.assertTrue(packaged["runtimeCatalogMatches"])
        self.assertEqual(packaged["missingFiles"], [])

    def test_packaged_contract_rejects_missing_or_expanded_mvp_profile(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            files = release_regression._archive_files(Path(artifact["archive"]))

            missing_profile = temp / "missing-profile.zip"
            without_profile = dict(files)
            del without_profile[release_regression.MVP_PROFILE_PATH]
            with zipfile.ZipFile(missing_profile, "w") as package:
                for name, payload in without_profile.items():
                    package.writestr(name, payload)
            missing = release_regression.check_packaged_contract(missing_profile, temp)
            self.assertFalse(missing["passed"])
            self.assertEqual(missing["missingFiles"], [release_regression.MVP_PROFILE_PATH])

            expanded_profile = temp / "expanded-profile.zip"
            profile = json.loads(files[release_regression.MVP_PROFILE_PATH])
            profile["enabledEventIds"].append("dol-0.5.10.12:test:bulk-row")
            profile["enabledNodeCount"] += 1
            altered = {**files, release_regression.MVP_PROFILE_PATH: json.dumps(profile).encode("utf-8")}
            with zipfile.ZipFile(expanded_profile, "w") as package:
                for name, payload in altered.items():
                    package.writestr(name, payload)
            expanded = release_regression.check_packaged_contract(expanded_profile, temp)
            self.assertFalse(expanded["passed"])
            self.assertNotEqual(expanded["enabledEventIds"], release_regression.EXPECTED_MVP_EVENT_IDS)

    def test_uninstall_keeps_user_file(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            result = release_regression.check_uninstall(Path(artifact["archive"]), temp)
        self.assertTrue(result["passed"], result)
        self.assertEqual(result["remainingFiles"], ["user-save.dat"])


if __name__ == "__main__":
    unittest.main()
