> **已废弃（2026-08-18）**
> 本文不再作为项目进度或计划依据。现行唯一进度与计划文件：
> [docs/DEVELOPMENT_PROGRESS_PLAN.md](../DEVELOPMENT_PROGRESS_PLAN.md)
> M4/M5 规划层已并入历史，不再单独作为里程碑。节点完成度以 worklist 与新计划书为准。

# Story Launcher M5 Status

Snapshot: 2026-08-18. Host: DoL `0.5.10.12`.

M5 condition and adaptation planning is integrated for all 453 included
nodes. Every node now carries typed `requirements`, `remedies`,
`allowedPaths`, `temporaryState`, `cleanup`, `validate`, risk, reversibility,
external-write and adapter-family metadata. Plans preserve exact-host source
evidence and never promote a node to `verified`.

| Metric | Result |
| --- | ---: |
| Series covered | 99 / 99 |
| Included nodes planned | 453 |
| Candidate | 443 |
| Condition-planned | 4 |
| Source-adapted | 6 |
| Verified | 0 |
| Excluded plan-only nodes | 1 (Debug-only Alley Dog) |

The plans record unresolved work explicitly: unapproved remedies, unknown
temporary state, rollback design, dynamic condition tracing, high-risk state
confirmation, and runtime-only dependencies. These blockers remain visible in
the worklist. Real-host E2E, browser testing, save-fixture testing and release
verification remain deferred until the final package, per project direction.
