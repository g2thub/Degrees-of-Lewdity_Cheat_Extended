#!/usr/bin/env python3
import json
import tempfile
import unittest
from pathlib import Path

from extract_story_candidates import extract_catalog, main


FIXTURE = """<!doctype html>
<script>const dependency = { version: \"2.6.5\" };</script>
<script>const StartConfig = { version: \"0.5.10.12\" };</script>
<tw-passagedata pid=\"1\" name=\"High Street\" tags=\"\">
  [[Meet|Avery Intro]] &lt;&lt;include \"Street Widget\"&gt;&gt;
  &lt;&lt;link [[Go|Other Place]]&gt;&gt;&lt;&lt;/link&gt;&gt;
  &lt;&lt;run Engine.play('Fallback')&gt;&gt;&lt;&lt;customNpc \"Avery\"&gt;&gt;
</tw-passagedata>
<tw-passagedata pid=\"2\" name=\"Street Widget\" tags=\"widget\">&lt;&lt;widget \"street-helper\"&gt;&gt;&lt;&lt;set $x = 1&gt;&gt;&lt;&lt;/widget&gt;&gt;</tw-passagedata>
"""


class ExtractorTest(unittest.TestCase):
    def test_passages_version_hash_and_clues(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "Degrees of Lewdity.html"
            source.write_text(FIXTURE, encoding="utf-8")
            catalog = extract_catalog(source)

        self.assertEqual(catalog["host"]["version"], "0.5.10.12")
        self.assertEqual([p["title"] for p in catalog["passages"]], ["High Street", "Street Widget"])
        self.assertNotIn("content", catalog["passages"][0])
        self.assertGreater(catalog["passages"][0]["content_length"], 0)
        clues = {(row["kind"], row["target"]) for row in catalog["candidate_clues"]}
        self.assertIn(("internal-link", "Avery Intro"), clues)
        self.assertIn(("engine-play", "Fallback"), clues)
        self.assertIn(("widget-call", "customNpc Avery"), clues)
        self.assertIn(("passage-include", "Street Widget"), clues)
        self.assertIn(("widget-definition", "street-helper"), clues)

    def test_ignores_dependency_version_before_start_config(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            source.write_text(FIXTURE, encoding="utf-8")
            self.assertEqual(extract_catalog(source)["host"]["version"], "0.5.10.12")

    def test_content_is_opt_in(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            output = Path(directory) / "catalog.json"
            source.write_text(FIXTURE, encoding="utf-8")
            self.assertEqual(main([str(source), "--include-content", "-o", str(output)]), 0)
            catalog = json.loads(output.read_text(encoding="utf-8"))
            self.assertIn("content", catalog["passages"][0])
            self.assertEqual(
                catalog["passages"][0]["content_length"],
                len(catalog["passages"][0]["content"]),
            )

    def test_output_is_json_serializable(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "game.html"
            source.write_text(FIXTURE, encoding="utf-8")
            self.assertIsInstance(json.dumps(extract_catalog(source)), str)


if __name__ == "__main__":
    unittest.main()
