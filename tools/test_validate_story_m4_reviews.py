import unittest

from validate_story_m4_reviews import validate


class ValidateStoryM4ReviewsTest(unittest.TestCase):
    def setUp(self):
        self.catalog = {"series": [{"seriesKey": "s1"}, {"seriesKey": "s2"}]}
        self.batches = {"batches": [{"batchId": "G0-01", "series": [{"seriesKey": "s1"}, {"seriesKey": "s2"}]}]}
        self.node = {
            "eventId": "event-1", "title": "Event", "naturalSource": "Source",
            "storyStart": "Start", "sourceRefs": ["pid:1"], "blockers": [],
            "adaptationStatus": "candidate",
        }

    def test_accepts_complete_partition_and_exclusion(self):
        review = {"batchIds": ["G0-01"], "series": [
            {"seriesKey": "s1", "disposition": "partitioned", "sourceEvidence": ["pid:1"], "nodes": [self.node]},
            {"seriesKey": "s2", "disposition": "excluded", "sourceEvidence": ["pid:2"], "nodes": [], "exclusionEvidence": "UI only"},
        ]}
        errors, metrics = validate(self.catalog, self.batches, [review])
        self.assertEqual(errors, [])
        self.assertEqual(metrics, {"catalogSeries": 2, "reviewedSeries": 2, "partitionedSeries": 1, "excludedSeries": 1, "includedNodes": 1})

    def test_rejects_missing_evidence_duplicate_nodes_and_verification(self):
        bad = dict(self.node, verified=True)
        review = {"batchIds": ["G0-01"], "series": [
            {"seriesKey": "s1", "disposition": "partitioned", "sourceEvidence": [], "nodes": [bad, dict(bad)]},
        ]}
        errors, _ = validate(self.catalog, self.batches, [review])
        self.assertTrue(any("lacks sourceEvidence" in error for error in errors))
        self.assertTrue(any("duplicate eventId" in error for error in errors))
        self.assertTrue(any("cannot verify" in error for error in errors))
        self.assertTrue(any("lack M4 review" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
