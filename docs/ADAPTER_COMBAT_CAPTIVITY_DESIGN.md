# Combat, Captivity, and Overlay Adapter Design

**Adapter Family:** Combat/Captivity/Overlay  
**Representative Node:** Robin Docks Rescue  
**Design Date:** 2026-08-18  
**Status:** `condition-planned` (awaiting full compensation contract)

## Natural Source Context

- **Source Location:** Docks (pid 5738)
- **Entry Passage:** `Docks_Robin` (pid 13506)
- **Known Gates:**
  - `robindebtevent >= 1`
  - `docksrobinintro != 1`
  - `robinmissing == "docks"`
- **Time Advance:** Source link advances 20 minutes

## Problem Statement

Robin Docks Rescue introduces complex state domains that diverge based on combat outcome:

1. **Fight Initialization:** Combat globals (`$enemyno`, `$enemytype`, `$combat`, etc.)
2. **NPC List Management:** Dynamic NPC state in `$NPCList` array
3. **Overlay State:** UI overlay activation and cleanup
4. **Victory Path:** Rescue completion, relationship updates, Robin state restoration
5. **Failure Path:** Captivity state, player capture mechanics

Current blocker: **No approved full compensation snapshot contract exists** for the victory/failure divergence.

## Compensation Strategy

### Phase 1: Combat Entry Snapshot

Before combat initialization, capture:

```javascript
const combatSnapshot = {
  combat: clone($combat),
  combatTEMP: clone($combatTEMP),
  enemyno: $enemyno,
  enemytype: $enemytype,
  NPCList: deepClone($NPCList),
  enemyanger: $enemyanger,
  enemytrust: $enemytrust,
  enemylove: $enemylove,
  // All combat-related globals
};
```

### Phase 2: Overlay State Capture

Track UI overlay state:

```javascript
const overlaySnapshot = {
  overlayActive: !!document.querySelector('.combat-overlay'),
  overlayMode: $overlayMode,
  previousPassage: State.passage,
};
```

### Phase 3: Divergent Outcome Compensation

**Victory Compensation:**
- Restore all combat globals to snapshot
- Clear NPC list modifications
- Remove overlay elements
- **Do not restore Robin's rescued state** (this is the legitimate outcome)
- Restore player combat stats (pain, arousal, stress changes)

**Failure Compensation:**
- Restore all combat globals
- Restore NPC list
- Clear captivity flags (`$captured`, `$captor`, etc.)
- Restore player position/location
- Remove overlay

### Phase 4: Robin-Specific State Handling

Robin's state changes are the **intended outcome**, not side effects to compensate:

- `robinmissing`: Legitimately changes from `"docks"` to `undefined`
- `robindebt`: May decrease (payment for rescue)
- Robin relationship values: May increase (rescue gratitude)

**Compensation Rule:** Only restore Robin state if story execution is **cancelled before completion**. If combat resolves (win or lose), Robin state changes are committed.

## Implementation Contract

### Adapter Interface

```javascript
function createRobinDocksRescueTransaction(host) {
  // host provides:
  // - readCombatState()
  // - readNPCList()
  // - readOverlayState()
  // - initializeCombat(config)
  // - cleanupCombat()
  // - cleanupOverlay()
  // - restoreCombatState(snapshot)
  // - restoreNPCList(snapshot)
  
  const snapshot = {
    combat: host.readCombatState(),
    npcList: host.readNPCList(),
    overlay: host.readOverlayState(),
    robin: host.readRobinState(),
  };
  
  return {
    ok: true,
    changed: true,
    apply: () => {
      // Initialize combat with rescue context
      host.initializeCombat({
        enemytype: 'kidnapper',
        enemyno: 3,
        robinRescue: true,
      });
    },
    compensate: () => {
      // Full restoration of combat/overlay side effects
      host.restoreCombatState(snapshot.combat);
      host.restoreNPCList(snapshot.npcList);
      host.cleanupCombat();
      host.cleanupOverlay();
      // Robin state: only restore if execution cancelled,
      // not if combat completed (win or lose)
    },
  };
}
```

## Test Requirements

1. **Combat initialization reversibility:** All combat globals restored
2. **NPC list isolation:** No persistent NPC modifications
3. **Overlay cleanup:** No DOM remnants after compensation
4. **Victory path:** Robin rescued, all side effects compensated
5. **Failure path:** Player not captured, all side effects compensated
6. **Cancellation path:** All state including Robin state restored

## Approval Blockers

- [ ] Define exhaustive combat global inventory for this DoL version
- [ ] Confirm NPC list cloning strategy (deep copy with circular reference handling)
- [ ] Document overlay cleanup contract (DOM + SugarCube state)
- [ ] Specify Robin state commit vs rollback decision point
- [ ] Verify captivity state domain (all flags that set `$captured`)
- [ ] Test fixture: save with all rescue gates met
- [ ] Contract approval: deterministic combat execution + compensation

## Next Steps

1. Inventory all combat globals in DoL 0.5.10.12
2. Design NPC list deep clone with cycle detection
3. Audit overlay cleanup requirements
4. Create test fixture with rescue-ready state
5. Implement adapter with full unit test coverage
6. Submit for contract review and static regression approval

## Notes

- This is a **P1 representative family**; approval unblocks similar combat nodes
- Do NOT implement a "jump to rescue result" shortcut; execute actual combat
- Compensation must be **atomic**: all-or-nothing restoration
- Victory/failure outcomes are **legitimate story branches**, not side effects
