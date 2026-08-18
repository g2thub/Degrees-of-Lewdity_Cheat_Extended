import json
import tempfile
import unittest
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

    def test_uninstall_keeps_user_file(self):
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            artifact = release_regression.build_release(ROOT, temp / "artifact")
            result = release_regression.check_uninstall(Path(artifact["archive"]), temp)
        self.assertTrue(result["passed"], result)
        self.assertEqual(result["remainingFiles"], ["user-save.dat"])


if __name__ == "__main__":
    unittest.main()
