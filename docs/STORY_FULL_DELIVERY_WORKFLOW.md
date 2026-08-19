> **已退役（2026-08-19）**：本文的 G0–G6 完成合同和操作规则不再适用，仅作历史参考。不得据此派工、晋级节点或判断完成度；代码、数据和架构保留不变。

# Story Launcher Full Delivery Workflow

**历史说明：** 本文曾保存 G0–G6 完成合同和操作规则，现已退役；[DEVELOPMENT_PROGRESS_PLAN.md](DEVELOPMENT_PROGRESS_PLAN.md) 也仅作历史参考。

This was the end-to-end workflow used for the DoL `0.5.10.12` Story Launcher.
It supersedes the limited representative-node workflow as the delivery plan, and
uses the blueprint, review ledger and series catalog as inputs. The project is
complete only when every included launchable node in every included series is
`verified` from reproducible unit/contract evidence.

## Completion Contract

```text
99 cataloged/candidate series
  -> all series partitioned into launchable nodes
  -> all included nodes condition-planned and source-adapted
  -> all included nodes verified by reproducible unit/contract evidence
  -> full regression and clean-install release pass
```

`blocked` is a working state, never a completion state. A node may be excluded
only when it is demonstrably UI, debug/test-only, mechanical, unavailable, or a
shared continuation. Difficulty, risk, or incomplete knowledge are not exclusion
reasons.

Completion metrics are always separate:

- series completion: `series-complete / included series`;
- node completion: `verified nodes / included nodes`;
- evidence workload: reviewed source entities only, never a story denominator;
- adapter-family coverage: verified representative family / required families.

## Workstreams and Models

| Work type | Owner model | Rule |
| --- | --- | --- |
| Reproducible source extraction, packet generation, fingerprinting, dedupe and static summaries | Luna | May create proposals only; no story-boundary or trigger decision |
| Template-based catalog formatting, registry generation, fixture matrices, unit/contract test expansion, CI and release checks | Luna | Must use approved contracts; cannot remove a blocker to enable a node |
| Series boundary decisions, semantic source tracing and node merge/split review | Sol | Requires source evidence and reviewer sign-off |
| Runtime design, state adapters, allowlists, native APIs, rollback and compensation | Sol | Changes to core runtime/registry are serialized and reviewed |
| Random/widget/combat/captivity/pregnancy/ending/external-write triggers | Sol | R2/R3 policy and manual acceptance are mandatory |
| Contract evidence review and final batch/release approval | Sol | Only reproducible, Sol-approved contract evidence can promote a node to `verified` |

Luna output is deterministic support work. It cannot assign a final `eventId`,
declare a player-facing series boundary, approve a remedy, assign risk, or mark a
node `verified` without Sol review and reproducible contract evidence.

## G0: Denominator Convergence

Input: `STORY_SERIES_CATALOG_0.5.10.12.md`, official source commit, source
entity queue and review ledger.

For each of the 99 cataloged/candidate series:

1. Luna builds an auditable work packet of exact source entities, static links,
   widget calls, dynamic targets and fingerprints.
2. Sol confirms the player-visible boundary, merges continuations/shared pages,
   and splits independent trigger nodes.
3. Every node receives a stable `seriesId`, `eventId`, natural source, story
   start, source references and an owner.
4. Every source entity is attached to an included node, an evidenced exclusion,
   or an explicit temporary blocker while review is in progress.

Gate: all 99 series are `partitioned`; the included node denominator is frozen;
no unresolved candidate/pending entry lacks an owner and next action.

## G1: Platform Hardening

Create a single machine-readable Story Catalog as the source of truth. The JSON
registry, Tab, tests and progress display are generated or validated from it;
hard-coded duplicate definitions are removed.

Harden StoryRuntime with:

- version, API and per-node fingerprint gates;
- one active transaction at a time and re-entry protection;
- timeout, unexpected-passage and target-render watchdogs;
- explicit cancel and CE escape actions;
- conditional state compensation and one-shot hook cleanup;
- structured launch/rollback audit logs.

Gate: representative navigation failure, wrong passage, render failure, timeout,
double-click and cleanup failure paths pass automated tests with no pending hooks.

## G2: State-Adapter Families

Implement and verify reusable adapter families in dependency order:

1. time, date, weekday and weather;
2. clothing, outfit, exposure and wardrobe;
3. numeric attributes and money;
4. coherent relationship and NPC state;
5. inventory and items;
6. task/stage bundles and one-time flags;
7. random selectors;
8. temporary/widget context;
9. combat/captivity/overlay;
10. pregnancy, endings and external writes.

Each family begins with one Sol-reviewed representative node. It is reusable only
after contract tests prove native side effects occur once and failure restores
the approved snapshot. Derived values such as `V.exposed` are observations, not
write targets.

Initial representative sequence:

```text
B1 Dancing Lesson -> D1 Heel Lesson -> B2 Yoga / low-risk school-work
-> C1 Soup Kitchen Maths -> C2 Robin Hug/Cuddle -> D2 Stall Rent
-> random -> temporary context -> combat/rescue -> high-risk cohorts
```

## G3: Full Node Adaptation

Adapt every node cohort-by-cohort: characters, school/work, public locations,
forest/plains, island/pirates, underground, seasonal content and endings.

For every node, Sol approves the semantic plan and Luna performs approved
template work. The node must complete:

```text
boundary -> source evidence -> condition inventory -> minimal remedy plan
-> native trigger -> rollback/escape -> contract fixtures -> verified
```

No direct jump to a result passage is permitted when the original source entry
has material initialization. No single quest flag or relationship value may be
written without a coherent-state review.

## G4: Product Completion

Build the final Tab from the single catalog:

- series grouping with expandable nodes;
- search, filter, favourites and recent launches;
- source/start detail, requirement diagnostics and planned state diff;
- risk/reversibility/external-write warnings and R2/R3 confirmation;
- per-series and per-node progress views;
- only `verified` nodes enabled in the release UI.

Gate: catalog, registry, UI and tests report identical series/node counts; no
launchable hard-coded definition exists outside the catalog.

## G5: Full Regression

Run static, unit and contract coverage against the pinned DoL,
ModLoader and maplebirch support key. Fixture coverage includes new, early, mid
and late saves; missing and boundary conditions; conflict states; wardrobe,
battle, overlay, captivity, pregnancy and completed-node states.

For every node: declared `storyStart` renders without an uncaught error; failed
preparation or launch compensates state; hooks are zero; required confirmations
are enforced; version/fingerprint mismatch disables only the affected node.

Gate: every included node is `verified`; every included series is
`series-complete`; all exclusions have evidence; no working blocker remains.

## G6: Release

Finalize the manifest, version, changelog, tag, reproducible ZIP and clean
installation test. Verify upgrade and uninstall smoke paths, record support-key
SHA/fingerprints, and rerun the release contract suite from the packaged artifact.

Gate: clean installation passes, packaged artifact matches the approved catalog,
and G0-G5 have passed. Only then is the project marked 100% complete.

## Operating Rules

- Progress updates report series, nodes, evidence and adapter families separately.
- A fast model handles repetition; a frontier model makes semantic and safety
  decisions. The model switch is recorded in each batch review.
- Core runtime and catalog changes are serialized. Parallel work is confined to
  independent series work packets or homogeneous adapter cohorts.
- Browser permission, age confirmation and real-save actions remain user-owned;
  no approval is inferred from this workflow.
