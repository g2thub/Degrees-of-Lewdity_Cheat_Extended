> **已废弃（2026-08-18）**
> 本文不再作为项目进度或计划依据。现行唯一进度与计划文件：
> [docs/DEVELOPMENT_PROGRESS_PLAN.md](../DEVELOPMENT_PROGRESS_PLAN.md)
> 文中“6 个纳入节点、0 个已批准家族、G0 未冻结”等数字全部过期。

# Story Launcher Remaining Work

Snapshot date: 2026-08-18

Supported host: DoL `0.5.10.12`
Workflow: [STORY_FULL_DELIVERY_WORKFLOW.md](STORY_FULL_DELIVERY_WORKFLOW.md)

This is the restart ledger for all work remaining after the six-node adaptation
batch. It records implementation progress separately from exact-host approval.
No item in this document is evidence of `verified` status.

## Frozen Baseline

- Cataloged/candidate series: 99.
- Deterministic review batches: 10, covering 99/99 series.
- Series semantically partitioned or evidenced excluded: 0/99.
- Source entities reviewed: 0/20,579.
- Included and partitioned nodes: 6.
- Source-adapted nodes: 6.
- Exact-host E2E-approved nodes: 0.
- Approved adapter families: 0/10.
- Automated checks at freeze: Node 145/145; Python 54/54.
- Exact-host UI smoke: Story Tab rendered 0/6 verified and 6/6 source-adapted;
  all six launch buttons remained disabled.

Current source-adapted nodes:

1. B1 Dancing Lesson.
2. D1 Heel Lesson.
3. B2 Yoga Classes Change Room.
4. C1 Soup Kitchen Maths.
5. C2 Robin Hug/Cuddle.
6. D2 Stall Rent.

## Immediate Adaptation Queue

### P0: Finish Existing Node Blockers

1. C1 task/stage bundle.
   - Audited initialization bundle: `mathsproject=ongoing`,
     `mathsprojectdays=21+(7-weekDay)`, `mathschance=0`, conditional
     `mathsstim=0`, and zero initialization for `mathsstimused`,
     `mathsstimbought`, `mathsstimstolen`, and `mathsinfo`.
   - `river_help` must remain naturally uninitialized before the lesson.
   - Soup Kitchen introduction and the `<21:00` opening condition must not be
     bypassed by isolated flag writes.
   - Deliver a coherent reversible bundle or retain typed blockers.
2. Run exact-host success and failure E2E for all six nodes using approved
   new, early, mid, and late saves. Record story-start rendering, compensation,
   zero hooks, confirmation enforcement, and fingerprint isolation.
3. Review and approve the implemented time, clothing, numeric/money,
   relationship/NPC, inventory/items, task/stage, and temporary-context
   adapter families. Implementation and unit tests alone are not approval.

### P1: Next Representative Families

1. Combat/captivity/overlay representative: Robin Docks Rescue.
   - Natural source: `Docks` (pid 5738).
   - Candidate start: `Docks_Robin` (pid 13506).
   - Known gates: `robindebtevent >= 1`, `docksrobinintro != 1`, and
     `robinmissing == docks`; source link advances 20 minutes.
   - Fight initialization, combat globals, `NPCList`, overlay cleanup, victory
     rescue cleanup, and failure captivity diverge and lack an approved full
     compensation snapshot. Keep this node `condition-planned` until that
     contract exists; do not jump to the rescue result.
2. Random-selector representative.
   - Select a node with a stable selector context and auditable candidate pool.
   - Lock or replay the native selector, never a chosen result passage.
   - The previous open-ended search produced no acceptable node and added no
     catalog entry.
3. Pregnancy/endings/external-writes representative.
   - Requires R3 confirmation, external-write inventory, and manual rollback
     policy before implementation.

### P2: Denominator and Full Adaptation

1. Process `series-review-batches.json` G0-01 through G0-10.
2. For every series, perform source-boundary review and attach every source
   entity to an included node, evidenced exclusion, merge, or active blocker.
3. Freeze the included-node denominator only after all 99 series are resolved.
4. Adapt each included node through boundary, source evidence, conditions,
   minimal remedy, native trigger, compensation, fixtures, and exact-host E2E.
5. Complete product search/filter/favourites/recent-launch features only after
   the single catalog denominator is stable.

## Gate Work Remaining

- G0: Resolve all 99 series and freeze the node denominator.
- G1: Record approved evidence for runtime failure paths, single-catalog use,
  runtime hardening, and zero pending hooks.
- G2: Obtain exact-host approval for all 10 adapter families.
- G3: Adapt and exact-host verify every included node.
- G4: Prove catalog/UI count parity, verified-only enabling, and removal of
  launchable hard-coded definitions.
- G5: Supply new/early/mid/late save evidence and all five regression checks
  for every node; resolve every blocker.
- G6: Produce the versioned reproducible ZIP, changelog, tag, support-key hash,
  clean-install, upgrade, uninstall, and packaged-E2E evidence after G0-G5 pass.

## Restart Rules

- Resume P0 before opening additional infrastructure work.
- Parallel work is limited to independent node adapters or source-review
  batches; shared catalog and runtime changes are serialized.
- Never promote a node or adapter family from unit tests alone.
- Never write derived exposure, invent inventory, clear a route conflict, or
  skip material source initialization to make an entry clickable.
- Run `node --test tests/*.test.js`, the Python tool suite, ledger/catalog
  validation, `git diff --check`, exact-host UI/E2E, and the delivery gate at
  every batch boundary.
