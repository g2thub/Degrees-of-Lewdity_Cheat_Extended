import copy
import json
import unittest
from pathlib import Path

from audit_story_review_pipeline import audit_pipeline


ROOT = Path(__file__).resolve().parents[1]


def load(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


class StoryReviewPipelineAuditTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = load("data/story-series-catalog-0.5.10.12.json")
        cls.batches = load("data/story/0.5.10.12/series-review-batches.json")
        cls.ledger = load("data/story/0.5.10.12/review-ledger.json")
        cls.queue = load("data/story/0.5.10.12/source-entity-queue.json")
        cls.summary = load("data/story/0.5.10.12/source-entity-queue.summary.json")
        cls.review_batch = load("data/story/0.5.10.12/review-batch-001.json")

    def test_current_pipeline_is_consistent(self):
        report = audit_pipeline(self.catalog, self.batches, self.ledger, self.queue, self.summary, self.review_batch)
        self.assertEqual(report["errors"], [])
        self.assertEqual(report["metrics"]["series"]["total"], 99)
        self.assertEqual(report["metrics"]["sourceEntities"]["total"], 20579)
        self.assertEqual(report["metrics"]["reviewBatch"]["reviewed"], 33)

    def test_detects_host_drift(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["host"]["sha256"] = "f" * 64
        report = audit_pipeline(self.catalog, self.batches, ledger, self.queue)
        self.assertTrue(any("host.sha256" in error for error in report["errors"]))

    def test_detects_batch_summary_drift_and_unknown_entity(self):
        review_batch = copy.deepcopy(self.review_batch)
        review_batch["items"][0]["candidateKey"] = "missing:entity"
        review_batch["summary"]["reviewed"] = 32
        report = audit_pipeline(self.catalog, self.batches, self.ledger, self.queue, review_batch=review_batch)
        self.assertTrue(any("candidateKey is absent" in error for error in report["errors"]))
        self.assertTrue(any("reviewed does not match" in error for error in report["errors"]))

    def test_does_not_promote_pending_ledger_records(self):
        report = audit_pipeline(self.catalog, self.batches, self.ledger, self.queue)
        self.assertEqual(report["metrics"]["ledger"]["byDisposition"], {"included": 1, "pending": 5})


if __name__ == "__main__":
    unittest.main()
