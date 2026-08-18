> **已废弃（2026-08-18）**
> 本文不再作为项目进度或计划依据。现行唯一进度与计划文件：
> [docs/DEVELOPMENT_PROGRESS_PLAN.md](../DEVELOPMENT_PROGRESS_PLAN.md)
> 施工顺序以新计划书 Wave 1–3 为准，本队列不再维护。

# Story Series Adaptation Queue

This queue is managed by [STORY_SERIES_ADAPTATION_WORKFLOW.md](STORY_SERIES_ADAPTATION_WORKFLOW.md).
It is intentionally node-based; the parent series is shown in the first column.

| Order | Series | Node / eventId | Status | Immediate blocker or exit evidence |
| ---: | --- | --- | --- | --- |
| 1 | Dance Studio Courses | Dancing Lesson / `dol-0.5.10.12:dance-studio:dancing-lesson` | source-adapted | time adapter, native clothing adapter, real-host E2E |
| 2 | Dance Studio Courses | Heel Lesson / `dol-0.5.10.12:dance-studio:heel-lesson` | source-adapted | weekday/clothing transactions and source-link rollback pass fixtures; adapter-family approval and exact-host E2E remain |
| 3 | Dance Studio Courses | Yoga Classes Change Room / `dol-0.5.10.12:dance-studio:yoga-class` | source-adapted | weekday transaction and source-link rollback pass fixtures; exact-host E2E remains |
| 4 | School / Work | selected low-risk course or work node | queued | choose after B1 adapter families are proven |
| 5 | River / Soup Kitchen | Soup Kitchen Maths / `dol-0.5.10.12:soup-kitchen:maths-help` | source-adapted | task/completion/NPC/source gates preserved; relationship boundary and native source-link rollback pass fixtures; adapter-family approval and exact-host E2E remain |
| 6 | Robin | Robin Hug Cuddle / `dol-0.5.10.12:robin:hug-cuddle` | source-adapted | route/priority gates preserved; relationship boundary and native two-link rollback pass fixtures; R2 review and exact-host E2E remain |
| 7 | Market | Stall Rent / `dol-0.5.10.12:market:stall-rent` | source-adapted | dawn/clothing and read-only owned-food transactions plus money/daily/stall rollback pass fixtures; adapter approval and exact-host E2E remain |
| 8 | Random Pool | first audited selector node | queued | identify selector and lock context, not result passage |
| 9 | Temporary Context | first widget-parameter node | queued | `_` variable/passage lifecycle evidence |
| 10 | Combat / Rescue | first reversible rescue node | queued | combat and overlay cleanup fixture |

## Queue Rules

- `cataloged` means the series/node boundary and source are known; it is not a
  launch approval.
- A node moves to `condition-planned` only after every enclosing branch gate is
  represented or explicitly blocked.
- A node moves to `source-adapted` only after the native entry side effects and
  rollback path are tested in fixtures.
- A node moves to `verified` only after exact-host browser E2E and the declared
  `storyStart` render check.
- New nodes are appended from the series catalog; they are not inserted merely
  because a passage name looks interesting.
