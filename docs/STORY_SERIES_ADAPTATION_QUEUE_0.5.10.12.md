# Story Series Adaptation Queue

This queue is managed by [STORY_SERIES_ADAPTATION_WORKFLOW.md](STORY_SERIES_ADAPTATION_WORKFLOW.md).
It is intentionally node-based; the parent series is shown in the first column.

| Order | Series | Node / eventId | Status | Immediate blocker or exit evidence |
| ---: | --- | --- | --- | --- |
| 1 | Dance Studio Courses | Dancing Lesson / `dol-0.5.10.12:dance-studio:dancing-lesson` | source-adapted | time adapter, native clothing adapter, real-host E2E |
| 2 | Dance Studio Courses | Heel Lesson / `dol-0.5.10.12:dance-studio:heel-lesson` | cataloged | typed weekday/footwear conditions and source-entry trace |
| 3 | Dance Studio Courses | Yoga Classes Change Room / `dol-0.5.10.12:dance-studio:yoga-class` | cataloged | complete enclosing conditions and initialization trace |
| 4 | School / Work | selected low-risk course or work node | queued | choose after B1 adapter families are proven |
| 5 | River / Soup Kitchen | Soup Kitchen Maths / `dol-0.5.10.12:soup-kitchen:maths-help` | cataloged | task-stage and relationship condition review |
| 6 | Robin | Robin Hug Cuddle / `dol-0.5.10.12:robin:hug-cuddle` | cataloged | NPC trauma/state gates and R2 review |
| 7 | Market | Stall Rent / `dol-0.5.10.12:market:stall-rent` | cataloged | food item API, money deduction and daily flag |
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
