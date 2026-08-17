import copy
import json
import tempfile
import unittest
from pathlib import Path

from story_state_fixtures import (
    DEFAULT_OUTPUT,
    build_fixtures,
    evaluate_condition,
    main,
    validate_directory,
    validate_fixture,
)


class StoryStateFixtureTest(unittest.TestCase):
    def test_checked_in_fixtures_match_generator(self) -> None:
        self.assertEqual(validate_directory(DEFAULT_OUTPUT, check_generated=True), [])

    def test_generated_fixtures_are_valid_and_cover_baselines(self) -> None:
        fixtures = build_fixtures()
        self.assertEqual(
            {fixture["scenario"]["progression"] for fixture in fixtures},
            {"new-game", "early-game", "mid-game", "condition-deficit"},
        )
        for fixture in fixtures:
            self.assertEqual(validate_fixture(fixture), [])
            self.assertFalse(fixture["provenance"]["importableSave"])
            self.assertFalse(fixture["provenance"]["browserVerified"])

    def test_condition_evaluation(self) -> None:
        self.assertTrue(evaluate_condition({"kind": "number-min", "current": 5, "required": 5}))
        self.assertFalse(evaluate_condition({"kind": "contains", "current": [], "required": "item"}))
        self.assertTrue(evaluate_condition({
            "kind": "time-window", "current": 18,
            "required": {"minInclusive": 18, "maxExclusive": 23},
        }))

    def test_validator_rejects_false_provenance_and_private_keys(self) -> None:
        fixture = copy.deepcopy(build_fixtures()[0])
        fixture["provenance"]["browserVerified"] = True
        fixture["snapshot"]["player_name"] = "not allowed"
        errors = validate_fixture(fixture)
        self.assertTrue(any("provenance" in error for error in errors))
        self.assertTrue(any("private-data" in error for error in errors))

    def test_validator_rejects_invalid_host_variable_ranges(self) -> None:
        fixture = copy.deepcopy(build_fixtures()[0])
        fixture["snapshot"]["variables"]["hour"] = 24
        fixture["snapshot"]["variables"]["days"] = -1
        errors = validate_fixture(fixture)
        self.assertTrue(any("hour" in error for error in errors))
        self.assertTrue(any("days" in error for error in errors))

    def test_generate_validate_and_check_round_trip(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            self.assertEqual(main(["generate", "--output", str(output)]), 0)
            self.assertEqual(validate_directory(output, check_generated=True), [])
            self.assertEqual(main(["check", "--output", str(output)]), 0)
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(len(manifest["fixtures"]), 4)


if __name__ == "__main__":
    unittest.main()
