import json
import unittest

from compare_story_candidates import compare


class CompareStoryCandidatesTest(unittest.TestCase):
    def test_equal_passages(self):
        value = {"schema_version": 1, "host": {"version": "0.5.10.12"}, "passages": [
            {"pid": "2", "title": "B", "tags": [], "content_length": 1, "content_sha256": "x"},
            {"pid": "1", "title": "A", "tags": ["ending"], "content_length": 2, "content_sha256": "y"},
        ]}
        self.assertEqual(compare(value, json.loads(json.dumps(value))), [])

    def test_detects_content_difference(self):
        left = {"host": {"version": "0.5.10.12"}, "passages": [
            {"pid": "1", "title": "A", "tags": [], "content_length": 1, "content_sha256": "x"},
        ]}
        right = json.loads(json.dumps(left))
        right["passages"][0]["content_sha256"] = "y"
        self.assertEqual(compare(left, right), ["passage 1"])


if __name__ == "__main__":
    unittest.main()
