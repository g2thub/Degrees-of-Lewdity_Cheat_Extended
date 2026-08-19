import json
import tempfile
import unittest
from pathlib import Path

from recover_low_risk_unique_static_links import load_passages, recover


class RecoverLowRiskLinksTest(unittest.TestCase):
    def test_accepts_only_unique_target_link_and_records_hashes(self):
        with tempfile.TemporaryDirectory() as directory:
            host = Path(directory) / "host.html"
            host.write_text('<tw-passagedata pid="1" name="Entry">[[Go->Start]]</tw-passagedata><tw-passagedata pid="2" name="Start">body</tw-passagedata>', encoding="utf-8")
            worklist = {"nodes": [{"eventId": "e", "riskLevel": "R1", "adaptationStatus": "candidate", "naturalSource": "Entry", "storyStart": "Start"}]}
            result = recover(worklist, host)
            self.assertEqual(result["summary"], {"candidates": 1, "recovered": 1, "held": 0})
            self.assertEqual(worklist["nodes"][0]["recoveredSourceLink"]["count"], 1)
            self.assertEqual(worklist["nodes"][0]["recoveredSourceLink"]["sourcePid"], "1")

    def test_rejects_ambiguous_and_non_low_risk(self):
        with tempfile.TemporaryDirectory() as directory:
            host = Path(directory) / "host.html"
            host.write_text('<tw-passagedata pid="1" name="Entry">[[Start]][[Start]]</tw-passagedata><tw-passagedata pid="2" name="Start">body</tw-passagedata>', encoding="utf-8")
            worklist = {"nodes": [{"eventId": "e", "riskLevel": "R1", "adaptationStatus": "candidate", "naturalSource": "Entry", "storyStart": "Start"}, {"eventId": "x", "riskLevel": "R2", "adaptationStatus": "candidate", "naturalSource": "Entry", "storyStart": "Start"}]}
            result = recover(worklist, host)
            self.assertEqual(result["summary"]["held"], 1)
            self.assertNotIn("sourceEvidence", worklist["nodes"][0])


if __name__ == "__main__":
    unittest.main()
