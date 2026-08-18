import hashlib
import tempfile
import unittest
import zipfile
from pathlib import Path

import build_release


ROOT = Path(__file__).resolve().parents[1]


class BuildReleaseTest(unittest.TestCase):
    def test_build_is_reproducible_and_checksum_matches(self) -> None:
        with tempfile.TemporaryDirectory() as first_dir, tempfile.TemporaryDirectory() as second_dir:
            first = build_release.build_release(ROOT, Path(first_dir))
            second = build_release.build_release(ROOT, Path(second_dir))
            first_zip = Path(first["archive"])
            second_zip = Path(second["archive"])
            first_bytes = first_zip.read_bytes()

            self.assertEqual(first_bytes, second_zip.read_bytes())
            self.assertEqual(first["sha256"], hashlib.sha256(first_bytes).hexdigest())
            self.assertEqual(first["sha256"], second["sha256"])
            self.assertEqual(
                Path(first["checksumFile"]).read_text(encoding="ascii"),
                f"{first['sha256']}  {build_release.DEFAULT_ARCHIVE_NAME}\n",
            )
            self.assertTrue(first["verified"])

            with zipfile.ZipFile(first_zip) as archive:
                self.assertEqual(len(archive.namelist()), first["resourceCount"])
                self.assertEqual(archive.namelist(), sorted(archive.namelist()))
                self.assertIn("boot.json", archive.namelist())
                self.assertNotIn("tools/build_release.py", archive.namelist())

    def test_verifier_rejects_tampered_archive(self) -> None:
        with tempfile.TemporaryDirectory() as output_dir:
            report = build_release.build_release(ROOT, Path(output_dir))
            payload = Path(report["archive"]).read_bytes()
            rebuilt, boot, resources = build_release.build_ce_zip(ROOT)
            self.assertEqual(payload, rebuilt)
            with self.assertRaisesRegex(ValueError, "cannot verify release archive"):
                build_release.verify_release_archive(payload[:-8], ROOT, resources, boot)


if __name__ == "__main__":
    unittest.main()
