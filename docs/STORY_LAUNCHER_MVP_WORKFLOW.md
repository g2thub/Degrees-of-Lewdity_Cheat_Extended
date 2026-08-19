> **已退役（2026-08-19）**：本文的 MVP 交付流程和门禁不再作为执行计划，仅作历史参考。正式 UI、代码和数据不因本声明自动改变；后续范围由用户另行指定。

# Story Launcher MVP Delivery Workflow

**Status:** retired historical MVP workflow; existing implementation remains
**Effective date:** 2026-08-19
**Host:** DoL `0.5.10.12`
**Release target:** Cheat Extended 1.22.1 Story Launcher MVP
**Owner:** project lead (`/root`)

This workflow turns the MVP decision into an executable delivery process. It is
an overlay on the long-term G0-G6 plan, not a new product denominator. The
long-term inventory remains 99 series and 453 launchable nodes; the first user
release enables only five already-verified R1 nodes.

## 1. MVP Contract

The release-enabled set is exactly:

```text
dol-0.5.10.12:dance-studio:dancing-lesson
dol-0.5.10.12:dance-studio:heel-lesson
dol-0.5.10.12:dance-studio:yoga-class
dol-0.5.10.12:soup-kitchen:maths-help
dol-0.5.10.12:market:stall-rent
```

The MVP guarantees that a selected event can inspect its current requirements,
enter through its registered native source, and reach the declared `storyStart`
contract. It does not claim that all 453 nodes or all downstream story endings
are available.

The recovery policy is `history-first`:

- after the target story has been entered, a game or Debug Back is the primary
  user recovery path;
- CE clears its pending transaction and lifecycle hooks, but does not perform
  a full post-entry state compensation for MVP events;
- any native time/clothing operation that must happen before navigation either
  moves to the target entry `:passageinit` or keeps only a small navigation-
  failure cleanup;
- low-risk native-link contracts have no state writes and no per-node
  compensation code.

This policy is deliberately different from the long-term policy for R2/R3
events. R2/R3, random selectors, combat/captivity, pregnancy/endings and
external writes remain deferred and cannot enter the MVP registry.

## 2. Delivery Tracks

### Track A: Baseline and registry

Input:

- current worktree and `data/story-node-worklist-0.5.10.12.json`;
- `story-events.json` and generated `scripts/CE_StoryCatalog.js`;
- Wave 3 contract ledgers and evidence files.

Tasks:

1. Recompute the worktree counts and record `338 candidate / 110
   source-adapted / 5 verified`.
2. Freeze the five MVP event IDs in a machine-readable release profile.
3. Keep the worklist as the inventory ledger and the runtime registry as the
   executable catalog; do not silently promote all worklist rows.
4. Make catalog, UI, tests and release checks consume the same MVP profile.

Output:

```text
data/story/0.5.10.12/mvp-release-profile.json
updated story-events.json / generated catalog when required
baseline count and registry evidence
```

### Track B: Runtime and recovery

Tasks:

1. Add the `history-first` policy to the runtime contract without rewriting the
   tested state-path validation core.
2. Ensure a successful or failed launch always removes CE lifecycle hooks and
   clears pending state.
3. Move or isolate pre-navigation time/clothing operations so that Back is a
   meaningful recovery path after entry.
4. Keep one active launch token and target-passage verification; these are
   lifecycle correctness checks, not full gameplay rollback.

Output:

```text
runtime policy and focused tests
MVP launch plans for the five event IDs
no stale hooks after success, error, cancel or Back path
```

### Track C: Generic native-link adapter

Tasks:

1. Merge Wave 3A and low-risk bulk behavior into one declarative
   `NativeLinkAdapter` and one contracts registry.
2. Remove the need for one JS adapter file per low-risk node.
3. For each contract, require non-empty source fingerprints, pinned host/version,
   entry and target passage existence, and exactly one visible native link at
   runtime. When structured link evidence exists it is validated strictly;
   otherwise the valid fingerprint pair is reused and the runtime link check is
   the final dispatch gate.
4. Generate per-node evidence from the contract matrix. A generic adapter test
   proves the adapter family; it does not erase a node's source evidence.
5. Keep these nodes out of the MVP enabled set until their selected
   `verificationProfile` contract is complete.

Output:

```text
one generic adapter facade compatible with CE_StoryEventsTab
one generated low-risk contract registry
parameterized contract matrix and evidence summary
```

### Track D: MVP QA and release

Tasks:

1. Run the five-node planner/source-start contract matrix.
2. Check wrong version, missing passage, duplicate click, target mismatch and
   hook cleanup paths.
3. Run static manifest checks and release regression checks.
4. Build a preview/MVP artifact whose UI enables exactly five event IDs.
5. Record known limitations: history-first recovery, no R2/R3, and no claim of
   full 453-node coverage.

Output:

```text
MVP evidence ledger
release regression report
reproducible MVP ZIP and CHANGELOG entry
```

## 3. Team Assignment

Work is parallel where files and contracts are independent. Changes to the
runtime API, release profile and generated catalog are integrated by the
project lead in sequence.

| Role | Responsibility | Required handoff |
| --- | --- | --- |
| Project lead / PM | baseline, scope decisions, integration, final gate | merged decision log and release approval |
| Data and registry engineer | counts, MVP profile, generated catalog and ledger consistency | profile JSON, regenerated artifacts, count report |
| Runtime engineer | history-first policy, hook lifecycle, pre-navigation handling | code diff and focused runtime tests |
| Adapter engineer | NativeLinkAdapter, contract registry, Tab facade | generic adapter, matrix tests, evidence generator |
| QA/release engineer | MVP acceptance, regression, package and limitations | test report, release artifact, known-risk list |

Each handoff must include changed files, commands run, result, and any blocker.
No agent may change another agent's unrelated worktree edits or mark a node
`verified` without the profile evidence required by this document.

## 4. Gates

### Gate M0: Baseline frozen ✅

- worklist counts are reproducible;
- MVP IDs are exactly five;
- plan document and generated evidence use the same baseline;
- no unrelated worktree change was reverted.

### Gate M1: Runtime contract ✅

- `history-first` behavior is explicit;
- hooks are zero after success, failure, cancel and stale navigation;
- no pre-navigation write is left undocumented;
- existing runtime core tests remain green.

### Gate M2: Registry and adapter ✅

- Tab resolves all five MVP adapters;
- generic native-link contracts use one facade and no per-node JS;
- source evidence and unique-link checks are present;
- unverified bulk nodes remain disabled in the formal UI.

### Gate M3: MVP release ✅

- exactly five enabled event IDs;
- all five reach `storyStart` in the contract harness;
- version/entry/target failures fail closed;
- package and manifest checks pass;
- release notes state the MVP boundary and history-first recovery policy.

## 5. Final Handoff

Closed on 2026-08-19 with the following evidence:

| Item | Result |
| --- | --- |
| Worklist baseline | 453 nodes: 338 candidate / 110 source-adapted / 5 verified |
| Formal release catalog | 6 events total; exactly the five profile IDs are `verified` |
| Native-link registry | 105 contracts; 35 `structured-link` and 70 `fingerprint-pair` |
| Node regression | Node 261/261; Python 113/113 |
| Release regression | reproducible / clean-install / upgrade / uninstall / packaged-contract all pass |
| MVP artifact | `dist/cheat-extended.mod.zip`, 106 resources, SHA-256 `1fa374e385b39104803c6a848d6c78cda447de24ee4ee62dc8ab3238dce1f173` |

The artifact is the MVP delivery boundary, not a claim that all 453 nodes are
launchable. R2/R3 and deferred families remain outside the formal enabled set.

## 6. Commands

Run from the Cheat Extended repository root:

```bash
node --test tests/story_runtime*.test.js tests/story_adapter_*.test.js tests/story_events_tab*.test.js
/usr/bin/python3 -m unittest discover -s tools -p 'test_*.py' -v
python3 tools/release_regression.py --json
python3 tools/build_release.py --ce-root . --output-dir dist
```

When a command depends on generated artifacts, regenerate the catalog/profile
first and attach the generated hash to the handoff. Browser/precise-host E2E is
not a required MVP gate under the current product policy; do not claim it was
run when it was not.

## 7. Completion Definition

The MVP is complete only when M0-M3 pass, the five IDs are the only formal
launch buttons, and the packaged artifact can be installed independently. The
453-node target remains open and is reported separately in the main progress
plan.
