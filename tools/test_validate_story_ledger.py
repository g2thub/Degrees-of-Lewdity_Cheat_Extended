import copy
import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from validate_story_ledger import main, validate_semantics


ROOT = Path(__file__).resolve().parents[1]
LEDGER_PATH = ROOT / "data/story/0.5.10.12/review-ledger.json"
SCHEMA_PATH = ROOT / "data/story/0.5.10.12/review-ledger.schema.json"


class StoryLedgerSemanticValidationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ledger = json.loads(LEDGER_PATH.read_text(encoding="utf-8"))

    def test_current_b1_ledger_is_semantically_valid(self):
        self.assertEqual(validate_semantics(self.ledger), [])

    def test_rejects_duplicate_record_candidate_key(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["records"][1]["candidateKey"] = ledger["records"][0]["candidateKey"]

        errors = validate_semantics(ledger)

        self.assertTrue(any("duplicate candidateKey" in error for error in errors))

    def test_rejects_duplicate_non_null_record_event_id(self):
        ledger = copy.deepcopy(self.ledger)
        duplicate = copy.deepcopy(ledger["records"][-1])
        duplicate["candidateKey"] = "unique:candidate"
        duplicate["slotId"] = None
        ledger["records"].append(duplicate)

        errors = validate_semantics(ledger)

        self.assertTrue(any("duplicate eventId" in error for error in errors))

    def test_rejects_duplicate_non_null_record_slot_id(self):
        ledger = copy.deepcopy(self.ledger)
        duplicate = copy.deepcopy(ledger["records"][-1])
        duplicate["candidateKey"] = "unique:candidate"
        duplicate["eventId"] = "unique:event"
        ledger["records"].append(duplicate)

        errors = validate_semantics(ledger)

        self.assertTrue(any("duplicate slotId" in error for error in errors))

    def test_rejects_duplicate_or_incomplete_slot_id_set(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["reviewSlots"][1]["slotId"] = "A1"

        errors = validate_semantics(ledger)

        self.assertTrue(any("duplicate slotId" in error for error in errors))
        self.assertTrue(any("must contain exactly A1 through J2" in error for error in errors))

    def test_rejects_active_slot_without_exactly_one_record(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["reviewSlots"][2]["candidateKey"] = "missing:candidate"

        errors = validate_semantics(ledger)

        self.assertTrue(any("must reference exactly one record; found 0" in error for error in errors))

    def test_rejects_two_active_slots_referencing_one_record(self):
        ledger = copy.deepcopy(self.ledger)
        first = ledger["reviewSlots"][2]
        second = ledger["reviewSlots"][3]
        second.update({
            "status": "assigned",
            "candidateKey": first["candidateKey"],
            "eventId": first["eventId"],
            "owner": "second-reviewer",
        })

        errors = validate_semantics(ledger)

        self.assertTrue(any("referenced record does not point back to this slot" in error for error in errors))

    def test_rejects_slot_and_record_reference_mismatches(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["reviewSlots"][2]["eventId"] = "different:event"
        ledger["records"][-1]["slotId"] = "B2"

        errors = validate_semantics(ledger)

        self.assertTrue(any("does not match referenced record eventId" in error for error in errors))
        self.assertTrue(any("referenced record does not point back" in error for error in errors))
        self.assertTrue(any("record must reference a proposed or assigned slot" in error for error in errors))

    def test_active_slot_stage_gate_for_proposed_and_assigned(self):
        stages = {
            "queued": False,
            "triaged": False,
            "boundary-reviewed": False,
            "evidence-reviewed": True,
            "ready-for-catalog": True,
            "closed": True,
        }
        for status in ("proposed", "assigned"):
            for stage, valid in stages.items():
                with self.subTest(status=status, stage=stage):
                    ledger = copy.deepcopy(self.ledger)
                    ledger["reviewSlots"][2]["status"] = status
                    ledger["records"][-1]["reviewStage"] = stage

                    errors = validate_semantics(ledger)

                    gate_errors = [error for error in errors if "at least evidence-reviewed" in error]
                    self.assertEqual(gate_errors == [], valid)

    def test_rejects_active_record_without_included_handoff(self):
        ledger = copy.deepcopy(self.ledger)
        record = ledger["records"][-1]
        record["disposition"] = "pending"
        record["catalogHandoff"] = None

        errors = validate_semantics(ledger)

        self.assertTrue(any("disposition 'included'" in error for error in errors))
        self.assertTrue(any("non-empty catalogHandoff" in error for error in errors))

    def test_rejects_missing_owner_after_queue_or_on_active_slot(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["reviewSlots"][2]["owner"] = None
        ledger["records"][-1]["owner"] = None

        errors = validate_semantics(ledger)

        self.assertTrue(any("non-queued record must have an owner" in error for error in errors))
        self.assertTrue(any("proposed slot must have an owner" in error for error in errors))

    def test_rejects_non_null_unassigned_references(self):
        ledger = copy.deepcopy(self.ledger)
        slot = ledger["reviewSlots"][0]
        slot["candidateKey"] = "candidate"
        slot["eventId"] = "event"
        slot["owner"] = "owner"

        errors = validate_semantics(ledger)

        self.assertEqual(sum("unassigned slot reference must be null" in error for error in errors), 3)

    def test_rejects_unavailable_references_and_empty_scope_note(self):
        ledger = copy.deepcopy(self.ledger)
        slot = ledger["reviewSlots"][0]
        slot.update({
            "status": "unavailable",
            "candidateKey": "candidate",
            "eventId": "event",
            "notes": "  ",
        })

        errors = validate_semantics(ledger)

        self.assertEqual(sum("unavailable slot reference must be null" in error for error in errors), 2)
        self.assertTrue(any("must document the reviewed scope" in error for error in errors))

    def test_cli_accepts_current_ledger(self):
        output = io.StringIO()

        with redirect_stdout(output):
            exit_code = main([str(LEDGER_PATH), str(SCHEMA_PATH)])

        self.assertEqual(exit_code, 0)
        self.assertEqual(
            output.getvalue(),
            f"valid: {LEDGER_PATH} against {SCHEMA_PATH}, including semantic checks\n",
        )

    def test_cli_semantic_failures_are_nonzero_and_stably_ordered(self):
        ledger = copy.deepcopy(self.ledger)
        ledger["records"][0]["candidateKey"] = ledger["records"][1]["candidateKey"]
        ledger["records"][0]["slotId"] = ledger["records"][-1]["slotId"]
        duplicate_slot_index = next(
            index
            for index, record in enumerate(ledger["records"][1:], start=1)
            if record["slotId"] == ledger["records"][0]["slotId"]
        )
        invalid_path = ROOT / "data/story/0.5.10.12/.test-invalid-review-ledger.json"
        invalid_path.write_text(json.dumps(ledger), encoding="utf-8")
        self.addCleanup(invalid_path.unlink, missing_ok=True)

        outputs = []
        for _ in range(2):
            output = io.StringIO()
            with redirect_stdout(output):
                exit_code = main([str(invalid_path), str(SCHEMA_PATH)])
            self.assertEqual(exit_code, 1)
            outputs.append(output.getvalue().splitlines())

        self.assertEqual(outputs[0], outputs[1])
        self.assertEqual(
            outputs[0][:2],
            [
                "records.0.candidateKey, records.1.candidateKey: duplicate candidateKey "
                f"{ledger['records'][1]['candidateKey']!r}",
                f"records.0.slotId, records.{duplicate_slot_index}.slotId: duplicate slotId 'B1'",
            ],
        )


if __name__ == "__main__":
    unittest.main()
