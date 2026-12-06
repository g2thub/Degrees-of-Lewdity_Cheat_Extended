import hashlib
import io
import json
import shutil
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest import mock

import build_full_story_catalog


ROOT = Path(__file__).resolve().parents[1]


class BuildFullStoryCatalogGuardTest(unittest.TestCase):
    def _setup_temp_root(self, temp_dir: Path, *, with_v2_catalog: bool = False) -> Path:
        root = temp_dir / "repo"
        (root / "data").mkdir(parents=True)
        shutil.copyfile(
            ROOT / "data" / "story-node-worklist-0.5.10.12.json",
            root / "data" / "story-node-worklist-0.5.10.12.json",
        )
        shutil.copyfile(
            ROOT / "data" / "story-series-catalog-0.5.10.12.json",
            root / "data" / "story-series-catalog-0.5.10.12.json",
        )
        if with_v2_catalog:
            (root / "story-events.json").write_text(
                json.dumps({"schemaVersion": 2, "gameVersion": "0.5.13.8", "events": []}) + "\n",
                encoding="utf-8",
            )
        return root

    def test_default_root_refuses_to_overwrite_schema_v2_without_force_flag(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            fake_root = self._setup_temp_root(Path(tmp), with_v2_catalog=True)
            before_bytes = (fake_root / "story-events.json").read_bytes()
            stderr = io.StringIO()
            with mock.patch.object(build_full_story_catalog, "ROOT", fake_root):
                with redirect_stderr(stderr):
                    rc = build_full_story_catalog.main(["--root", str(fake_root)])
            self.assertNotEqual(rc, 0)
            self.assertEqual((fake_root / "story-events.json").read_bytes(), before_bytes)
            self.assertIn("force-legacy-v1", stderr.getvalue())

    def test_external_root_with_schema_v2_refuses_without_force_flag_and_allows_when_forced(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ext_root = self._setup_temp_root(Path(tmp), with_v2_catalog=True)
            before_bytes = (ext_root / "story-events.json").read_bytes()

            stderr = io.StringIO()
            with redirect_stderr(stderr):
                rc_refused = build_full_story_catalog.main(["--root", str(ext_root)])
            self.assertNotEqual(rc_refused, 0)
            self.assertEqual((ext_root / "story-events.json").read_bytes(), before_bytes)

            stdout = io.StringIO()
            with redirect_stdout(stdout):
                rc_forced = build_full_story_catalog.main(["--root", str(ext_root), "--force-legacy-v1"])
            self.assertEqual(rc_forced, 0)
            written = json.loads((ext_root / "story-events.json").read_text(encoding="utf-8"))
            self.assertEqual(written["schemaVersion"], 1)
            self.assertEqual(len(written["events"]), 453)

    def test_external_root_without_schema_v2_generates_and_checks_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ext_root = self._setup_temp_root(Path(tmp), with_v2_catalog=False)
            stdout = io.StringIO()
            with redirect_stdout(stdout):
                rc_gen = build_full_story_catalog.main(["--root", str(ext_root)])
            self.assertEqual(rc_gen, 0)
            written = json.loads((ext_root / "story-events.json").read_text(encoding="utf-8"))
            self.assertEqual(written["schemaVersion"], 1)
            self.assertEqual(len(written["events"]), 453)

            with redirect_stdout(io.StringIO()):
                rc_chk = build_full_story_catalog.main(["--root", str(ext_root), "--check"])
            self.assertEqual(rc_chk, 0)

    def test_real_repo_root_default_invocation_refuses_and_preserves_shipped_catalog(self) -> None:
        shipped = ROOT / "story-events.json"
        before_sha = hashlib.sha256(shipped.read_bytes()).hexdigest()
        # Only run against real ROOT once --force-legacy-v1 guard exists or check default refusal safely:
        self.assertEqual(json.loads(shipped.read_text(encoding="utf-8"))["schemaVersion"], 2)
        if "--force-legacy-v1" in (ROOT / "tools" / "build_full_story_catalog.py").read_text(encoding="utf-8"):
            stderr = io.StringIO()
            with redirect_stderr(stderr):
                rc = build_full_story_catalog.main([])
            self.assertNotEqual(rc, 0)
            self.assertEqual(hashlib.sha256(shipped.read_bytes()).hexdigest(), before_sha)
        else:
            self.fail("build_full_story_catalog.py lacks --force-legacy-v1 guard")


if __name__ == "__main__":
    unittest.main()
