# Story Series Adaptation Workflow

This is the active workflow for the next implementation cycle. It inherits the
scope and safety decisions from:

- [PROJECT_BLUEPRINT_STORY_EVENT_LAUNCHER.md](PROJECT_BLUEPRINT_STORY_EVENT_LAUNCHER.md)
- [STORY_EVENT_CATALOG.md](STORY_EVENT_CATALOG.md)
- [STORY_SERIES_CATALOG_0.5.10.12.md](STORY_SERIES_CATALOG_0.5.10.12.md)
- the `0.5.10.12` review ledger and source-entity queue

The previous workflow remains historical evidence. Its incomplete tasks are
reopened here; no old `source-adapted` item is treated as `verified`.

## 1. Work Unit

The work unit is a **series**, followed by one or more **launchable nodes**:

```text
seriesId
  -> node/eventId
    -> naturalSource -> storyStart
      -> conditions -> minimal remedies -> trigger -> verification
```

A series is counted once for coverage. A node is a player-visible starting
point within that series. Shared passages, effects widgets, continuation pages
and combat cleanup are dependencies of a node, not separate series.

Each node must have a record containing:

```text
seriesId / eventId / title / gameVersion
sourceRefs / contentFingerprint
naturalSource / storyStart / triggerStrategy
requirements / remedies / allowedPaths
temporaryState / cleanup / reversible / externalWrites
risk / testedFixtures / lastVerified / verifiedBy
```

## 2. Status Model

Series status:

```text
cataloged -> partitioned -> nodes-reviewed -> series-complete
```

Node status follows the blueprint:

```text
candidate -> cataloged -> condition-planned -> direct-safe
          -> source-adapted -> verified
```

`series-complete` means every included node is either `verified` or explicitly
blocked/excluded with evidence. It does not mean every node is safe to launch.

## 3. Per-Node Procedure

Every node goes through the same bounded procedure:

1. **Boundary**: identify the series, natural source, first narrative page and
   all continuation/branch pages. Merge shared fragments instead of creating
   duplicate nodes.
2. **Source evidence**: record exact Twee/JavaScript anchors and passage/widget
   fingerprints for the frozen host.
3. **State inventory**: list every condition read by the enclosing branch,
   source entry, first page and immediate bootstrap widgets. Derived values such
   as `V.exposed` are read-only observations.
4. **Typed plan**: express each confirmed condition with a typed resolver and a
   finite remedy. Unknown dynamic conditions remain blockers; the planner never
   guesses or loops through writes.
5. **Minimal state adapter**: implement only the node's allowlisted writes.
   Prefer host APIs and native widgets; snapshot all side effects needed for
   conditional rollback.
6. **Trigger adapter**: choose `direct`, `source-entry`, `widget` or
   `custom-bootstrap`. Preserve the original source side effects exactly once.
7. **Lifecycle and recovery**: delay writes until the new history node's
   `:passageinit`, verify at `:passagestart`/`:passagedisplay`, clear hooks, and
   provide CE return-home/back-to-safety cleanup for post-entry escape.
8. **Fixtures and E2E**: test new, early, mid, missing-condition, boundary,
   conflict and special-state saves as applicable. Real-host E2E must render the
   declared `storyStart` without an uncaught error.
9. **Release decision**: only `verified` nodes can be enabled in the formal Tab;
   all other nodes remain visible with blockers, planned changes and risk.

## 4. Adapter Families

Implement reusable state adapters only after one node supplies source evidence
and fixtures for that family:

| Family | First representative | Safety requirement |
| --- | --- | --- |
| time/date/weekday | Dancing Lesson / Heel Lesson | native time API, snapshot and compensating restore or explicit non-reversible gate |
| numeric attributes/money | Dancing Lesson | nearest boundary, allowlist, host money API where required |
| clothing/exposure | Dancing Lesson / Heel Lesson | native wear/wardrobe path, `exposure()` recheck, wardrobe/worn rollback |
| relationship/NPC state | Robin Hug/Cuddle or Soup Kitchen Maths | relationship-only remedy first; preserve trauma, quest and NPC existence gates |
| items/inventory | Stall Rent | native item API and ownership rollback |
| random pool | first audited selector node | lock the original selector context, never jump directly to a result page |
| temporary/widget context | first widget-parameter node | inject only at the target history node and clear one-shot state |
| combat/captivity | first low-risk rescue node | combat/overlay cleanup and CE escape path |
| task/ending/high-risk | last | R2/R3 confirmation, explicit external-write policy and manual approval |

## 5. Execution Order

The catalog is the source list. Work proceeds in vertical slices so each new
adapter family is proven before being reused:

1. Finish the B1 Dancing Lesson node: second-reviewer evidence, time adapter,
   native clothing adapter, real-host launch and rollback E2E.
2. Add D1 Heel Lesson using the proven time/clothing families, while preserving
   its weekday and footwear-specific conditions.
3. Add B2 Yoga Classes and one low-risk school/work node.
4. Add C1 Soup Kitchen Maths and C2 Robin Hug/Cuddle with relationship/NPC
   state diagnostics and confirmation gates.
5. Add D2 Stall Rent with item/money API handling.
6. Add one random-pool node, one temporary-context node and one combat/rescue
   node.
7. Expand series-by-series across the catalog: character, school/work, public
   locations, forest/plains, island/pirates, underground, seasonal and endings.
8. Close every catalog row as included, excluded or blocked; no unexplained
   pending rows remain before full release.

## 6. Definition of Done

For a node:

- source and series boundary are fingerprinted;
- conditions are complete and deterministic;
- writes are allowlisted and minimal;
- native source side effects run once;
- target opening renders in the exact host version;
- failed preparation/launch rolls back and clears hooks;
- fixtures and real-browser E2E pass;
- risk, reversibility and verification metadata are recorded.

For a series:

- all included launchable nodes are enumerated;
- shared fragments and continuations are merged;
- each node is `verified` or has a concrete blocker;
- series coverage is reported separately from node coverage;
- the formal Tab exposes the series and nodes without enabling unverified ones.

## 7. Current Baseline

At workflow creation:

- the series-level catalog exists for DoL `0.5.10.12`;
- the runtime, planner, registry and Tab contracts exist;
- B1 has a source adapter and tests but is not real-host `verified`;
- time and clothing adapters remain the first implementation blockers;
- real browser launch, save rollback and full-series node enumeration remain open.
