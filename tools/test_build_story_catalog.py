import json
import subprocess
import tempfile
import unittest
from pathlib import Path

import build_story_catalog


ROOT = Path(__file__).resolve().parents[1]


class StoryCatalogBuilderTests(unittest.TestCase):
    def test_checked_in_catalog_is_current_and_matches_registry(self):
        self.assertEqual(build_story_catalog.main(["--check"]), 0)
        expected = json.loads((ROOT / "story-events.json").read_text(encoding="utf-8"))["events"]
        script = "process.stdout.write(JSON.stringify(require('./scripts/CE_StoryCatalog.js').EVENTS))"
        actual = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT, text=True))
        self.assertEqual(actual, expected)

    def test_check_rejects_stale_output(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "catalog.js"
            output.write_text("stale\n", encoding="utf-8")
            self.assertEqual(build_story_catalog.main(["--output", str(output), "--check"]), 1)

    def test_generator_is_deterministic(self):
        registry, payload = build_story_catalog.load_registry(ROOT / "story-events.json")
        self.assertEqual(
            build_story_catalog.render(registry, payload),
            build_story_catalog.render(registry, payload),
        )


if __name__ == "__main__":
    unittest.main()
