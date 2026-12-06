import ast
import copy
import hashlib
import io
import json
import tempfile
import unittest
import zipfile
from contextlib import redirect_stdout
from pathlib import Path

from build_story_catalog import render as render_story_catalog
from story_delivery_gate import (
    ADAPTER_FAMILIES,
    FAILURE_PATHS,
    FIXTURE_CLASSES,
    NODE_E2E_CHECKS,
    NODE_CONTRACT_CHECKS,
    RELEASE_CHECKS,
    evaluate,
    main,
)


ROOT = Path(__file__).resolve().parents[1]


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


class StoryDeliveryGateTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.series = json.loads((ROOT / "data/story-series-catalog-0.5.10.12.json").read_text())
        cls.nodes = json.loads((ROOT / "data/story-node-worklist-0.5.10.12.json").read_text())
        cls.events = json.loads((ROOT / "story-events.json").read_text())
        cls.queue = json.loads((ROOT / "data/story/0.5.10.12/source-entity-queue.summary.json").read_text())
        cls.profile = json.loads((ROOT / "data/story/0.5.10.12/mvp-release-profile.json").read_text())
        cls.enabled_ids = set(cls.profile["enabledEventIds"])

    def test_current_repository_reports_exact_incomplete_counts(self):
        report = evaluate(self.series, self.nodes, self.events, {}, queue_summary=self.queue)

        self.assertFalse(report["complete"])
        self.assertEqual(
            report["metrics"],
            {
                "series": {"total": 99, "partitioned": 99, "excluded": 0, "unresolved": 0},
                "nodes": {
                "included": 453,
                "partitioned": 453,
                    "excluded": 0,
                    "verifiedClaims": len(self.enabled_ids),
                    "exactHostE2E": 0,
                    "verifiedWithEvidence": 0,
                },
                "sourceEntities": {"total": 20579, "reviewed": 0, "pending": 20579},
                "adapterFamilies": {"required": 10, "verified": 0},
            },
        )
        self.assertTrue(all(not gate["passed"] for gate in report["gates"].values()))

    def test_verified_flag_without_contract_evidence_is_rejected(self):
        nodes = copy.deepcopy(self.nodes)
        unverified = next(node for node in nodes["nodes"] if not node.get("verified"))
        unverified["verified"] = True
        unverified["adaptationStatus"] = "verified"

        report = evaluate(self.series, nodes, self.events, {})

        self.assertEqual(report["metrics"]["nodes"]["verifiedClaims"], len(self.enabled_ids) + 1)
        self.assertEqual(report["metrics"]["nodes"]["verifiedWithEvidence"], 0)
        self.assertFalse(report["gates"]["G3"]["passed"])
        self.assertFalse(report["gates"]["G5"]["passed"])

    def test_g3_accepts_reproducible_contract_without_e2e(self):
        node = copy.deepcopy(self.nodes["nodes"][0])
        node["adaptationStatus"] = "source-adapted"
        node["verified"] = False
        event_id = node["eventId"]
        proof = {
            "passed": True,
            "testCommand": "node --test tests/story_adapter_c1.test.js",
            "testFiles": ["tests/story_adapter_c1.test.js"],
            "testedAt": "2026-08-18T00:00:00Z",
        }
        report = evaluate(
            {"gameVersion": "0.5.10.12", "series": []},
            {"nodes": [node]},
            {"events": [{"eventId": event_id}]},
            {"nodeContracts": [{
                "eventId": event_id,
                "passed": True,
                "checks": [{"id": name, "passed": True} for name in NODE_CONTRACT_CHECKS],
                "evidence": proof,
            }]},
        )

        self.assertTrue(report["gates"]["G3"]["passed"], report["gates"]["G3"])

    def test_unpartitioned_series_cannot_be_hidden_by_one_partitioned_node(self):
        series = copy.deepcopy(self.series)
        for item in series["series"]:
            item["status"] = "cataloged"
        report = evaluate(series, self.nodes, self.events, {"denominatorFrozen": True})

        self.assertIn(
            "99 series are not partitioned or evidenced exclusions",
            report["gates"]["G0"]["errors"],
        )

    def test_positive_g1_claims_without_reproducible_proof_are_rejected(self):
        evidence = {
            "denominatorFrozen": True,
            "platform": {
                "singleCatalog": True,
                "runtimeHardeningApproved": True,
                "pendingHooksZero": True,
                "failurePaths": [{"id": name, "passed": True} for name in FAILURE_PATHS],
            },
        }
        report = evaluate(self.series, self.nodes, self.events, evidence)
        self.assertFalse(report["gates"]["G0"]["passed"])
        self.assertFalse(report["gates"]["G1"]["passed"])
        self.assertIn("denominatorFrozen lacks reproducible denominatorEvidence", report["gates"]["G0"]["errors"])
        self.assertTrue(any("platform." in error for error in report["gates"]["G1"]["errors"]))

    def test_g2_accepts_explicit_typed_deferrals_but_not_bare_missing_families(self):
        evidence = {"adapterFamilies": []}
        for family in sorted(ADAPTER_FAMILIES):
            evidence["adapterFamilies"].append({
                "family": family,
                "status": "deferred-no-representative",
                "deferralReason": "No safe representative exists in the admitted cohort.",
                "blockers": ["representative-policy-pending"],
            })
        report = evaluate(self.series, self.nodes, self.events, evidence)
        self.assertTrue(report["gates"]["G2"]["passed"])

        del evidence["adapterFamilies"][0]["deferralReason"]
        report = evaluate(self.series, self.nodes, self.events, evidence)
        self.assertFalse(report["gates"]["G2"]["passed"])

    def test_complete_fixture_passes_every_gate(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            artifact = root / "release.zip"
            catalog = root / "story-events.json"
            events = {
                "schemaVersion": 1,
                "events": [{"eventId": "event-1"}],
            }
            catalog.write_text(json.dumps(events), encoding="utf-8")
            with zipfile.ZipFile(artifact, "w") as package:
                package.writestr("boot.json", json.dumps({"version": "1.23.0"}))
                package.writestr(
                    "scripts/CE_StoryCatalog.js",
                    render_story_catalog(events, catalog.read_bytes()),
                )
                package.writestr("CHANGELOG.md", "# 1.23.0\n")
            series = {
                "gameVersion": "0.5.10.12",
                "series": [
                    {
                        "seriesKey": f"series-{index}",
                        "status": "partitioned" if index == 0 else "excluded",
                        **({} if index == 0 else {"exclusionEvidence": f"review:{index}"}),
                    }
                    for index in range(99)
                ],
            }
            nodes = {
                "nodes": [
                    {
                        "eventId": "event-1",
                        "seriesKey": "series-0",
                        "naturalSource": "source",
                        "storyStart": "start",
                        "owner": "Sol",
                        "sourceRefs": ["source:1"],
                        "partitionStatus": "partitioned",
                        "adaptationStatus": "verified",
                        "verified": True,
                        "blockers": [],
                    }
                ]
            }
            evidence = {
                "denominatorFrozen": True,
                "denominatorEvidence": {
                    "passed": True,
                    "testCommand": "python3 tools/test_story_delivery_gate.py",
                    "testFiles": ["tools/test_story_delivery_gate.py"],
                    "testedAt": "2026-08-18T00:00:00Z",
                },
                "platform": {
                    "singleCatalog": True,
                    "runtimeHardeningApproved": True,
                    "pendingHooksZero": True,
                    "proofs": {
                        field: {
                            "passed": True,
                            "testCommand": "node --test tests/story_runtime_core.test.js",
                            "testFiles": ["tests/story_runtime_core.test.js"],
                            "testedAt": "2026-08-18T00:00:00Z",
                        }
                        for field in ("singleCatalog", "runtimeHardeningApproved", "pendingHooksZero")
                    },
                    "failurePaths": [{
                        "id": name,
                        "passed": True,
                        "evidence": {
                            "passed": True,
                            "testCommand": "node --test tests/story_runtime_core.test.js",
                            "testFiles": ["tests/story_runtime_core.test.js"],
                            "testedAt": "2026-08-18T00:00:00Z",
                        },
                    } for name in FAILURE_PATHS],
                },
                    "adapterFamilies": [
                    {
                        "family": family,
                        "passed": True,
                        "nativeSideEffectsOnce": True,
                        "failureRestoresSnapshot": True,
                        "approvedBy": "Sol reviewer",
                        "evidence": {
                            "passed": True,
                            "testCommand": "node --test tests/story_adapter_c1.test.js",
                            "testFiles": ["tests/story_adapter_c1.test.js"],
                            "testedAt": "2026-08-18T00:00:00Z",
                        },
                    }
                    for family in ADAPTER_FAMILIES
                ],
                "nodeE2E": [
                    {
                        "eventId": "event-1",
                        "passed": True,
                        "gameVersion": "0.5.10.12",
                        "hostSha256": "b" * 64,
                        "approvedBy": "Sol reviewer",
                        "fixtures": sorted(FIXTURE_CLASSES),
                        "checks": [{"id": name, "passed": True} for name in NODE_E2E_CHECKS],
                    }
                ],
                "nodeContracts": [{
                    "eventId": "event-1",
                    "passed": True,
                    "checks": [{"id": name, "passed": True} for name in NODE_CONTRACT_CHECKS],
                    "fixtures": sorted(FIXTURE_CLASSES),
                    "evidence": {
                        "passed": True,
                        "testCommand": "node --test tests/g3_wave1_contract.test.js",
                        "testFiles": ["tests/g3_wave1_contract.test.js"],
                        "testedAt": "2026-08-18T00:00:00Z",
                    },
                }],
                "product": {
                    "uiCountParity": True,
                    "verifiedOnlyEnabled": True,
                    "noHardcodedDefinitions": True,
                },
                "release": {
                    "artifact": {"path": "release.zip", "sha256": sha256(artifact)},
                    "catalogSha256": sha256(catalog),
                    "version": "1.23.0",
                    "tag": "v1.23.0",
                    "supportKeySha256": "c" * 64,
                    "checks": [{"id": name, "passed": True} for name in RELEASE_CHECKS],
                },
            }

            report = evaluate(series, nodes, events, evidence, root=root)

            self.assertTrue(report["complete"], report)
            self.assertTrue(all(gate["passed"] for gate in report["gates"].values()))

    def test_release_claim_with_wrong_artifact_hash_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            artifact = root / "release.zip"
            with zipfile.ZipFile(artifact, "w") as package:
                package.writestr("boot.json", "{}")
                package.writestr("story-events.json", "{}")
                package.writestr("CHANGELOG.md", "")
            (root / "story-events.json").write_text("{}", encoding="utf-8")
            report = evaluate(
                {"gameVersion": "0.5.10.12", "series": []},
                {"nodes": []},
                {"events": []},
                {
                    "release": {
                        "artifact": {"path": "release.zip", "sha256": "0" * 64},
                        "catalogSha256": sha256(root / "story-events.json"),
                    }
                },
                root=root,
            )

            self.assertIn(
                "release ZIP SHA-256 does not match the artifact",
                report["gates"]["G6"]["errors"],
            )

    def test_g6_validates_compact_runtime_catalog_and_rejects_redundant_offline_json(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            catalog = root / "story-events.json"
            events = {"schemaVersion": 2, "events": [{"eventId": "event-1"}]}
            catalog.write_text(json.dumps(events), encoding="utf-8")
            catalog_bytes = catalog.read_bytes()
            runtime_js = render_story_catalog(events, catalog_bytes)

            def run_zip_case(files):
                artifact = root / "release.zip"
                with zipfile.ZipFile(artifact, "w") as package:
                    for name, data in files.items():
                        package.writestr(name, data)
                return evaluate(
                    {"gameVersion": "0.5.13.8", "series": []},
                    {"nodes": []},
                    events,
                    {
                        "release": {
                            "artifact": {"path": "release.zip", "sha256": sha256(artifact)},
                            "catalogSha256": sha256(catalog),
                            "version": "1.23.0",
                            "tag": "v1.23.0",
                            "supportKeySha256": "c" * 64,
                            "checks": [{"id": name, "passed": True} for name in RELEASE_CHECKS],
                        }
                    },
                    root=root,
                )["gates"]["G6"]["errors"]

            missing_runtime = run_zip_case({
                "boot.json": json.dumps({"version": "1.23.0"}),
                "CHANGELOG.md": "# 1.23.0\n",
            })
            self.assertTrue(any("scripts/CE_StoryCatalog.js" in err for err in missing_runtime), missing_runtime)

            redundant_offline = run_zip_case({
                "boot.json": json.dumps({"version": "1.23.0"}),
                "scripts/CE_StoryCatalog.js": runtime_js,
                "story-events.json": catalog_bytes,
                "CHANGELOG.md": "# 1.23.0\n",
            })
            self.assertTrue(any("story-events.json" in err for err in redundant_offline), redundant_offline)

            tampered_runtime = run_zip_case({
                "boot.json": json.dumps({"version": "1.23.0"}),
                "scripts/CE_StoryCatalog.js": runtime_js.replace("event-1", "event-2"),
                "CHANGELOG.md": "# 1.23.0\n",
            })
            self.assertTrue(any("CE_StoryCatalog.js" in err or "SHA-256" in err for err in tampered_runtime), tampered_runtime)

    def test_cli_is_nonzero_and_json_is_machine_readable(self):
        output = io.StringIO()
        with redirect_stdout(output):
            exit_code = main(["--json"])

        self.assertEqual(exit_code, 1)
        report = json.loads(output.getvalue())
        self.assertFalse(report["complete"])
        self.assertEqual(report["metrics"]["series"]["total"], 99)

    def test_all_zipfile_opens_in_tools_use_with_context_manager(self) -> None:
        tools_dir = ROOT / "tools"
        violations = []
        for py_path in sorted(tools_dir.glob("*.py")):
            tree = ast.parse(py_path.read_text(encoding="utf-8"), filename=str(py_path))
            with_calls: set[int] = set()
            for node in ast.walk(tree):
                if isinstance(node, ast.With):
                    for item in node.items:
                        if isinstance(item.context_expr, ast.Call):
                            with_calls.add(id(item.context_expr))
            for node in ast.walk(tree):
                if isinstance(node, ast.Call):
                    func = node.func
                    is_zipfile = (
                        (isinstance(func, ast.Attribute) and func.attr == "ZipFile")
                        or (isinstance(func, ast.Name) and func.id == "ZipFile")
                    )
                    if is_zipfile and id(node) not in with_calls:
                        violations.append(f"{py_path.name}:{node.lineno}")
        self.assertEqual(violations, [], f"Unclosed ZipFile outside `with` context manager: {violations}")


if __name__ == "__main__":
    unittest.main()
