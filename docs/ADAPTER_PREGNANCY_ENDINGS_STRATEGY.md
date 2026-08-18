# Pregnancy, Endings, and External Writes Adapter Strategy

**Adapter Family:** Pregnancy/Endings/External Writes  
**Design Date:** 2026-08-18  
**Status:** `r3-policy-required`

## Problem Statement

Pregnancy and endings represent the highest-risk adapter family due to:

1. **External writes:** Modifications that persist beyond save file state (achievements, unlocks, completion tracking)
2. **Game-ending states:** Transitions that terminate the main gameplay loop
3. **Long-term state dependencies:** Pregnancy mechanics that span real-time or in-game weeks
4. **Multiple outcome branches:** Endings with divergent narrative conclusions
5. **Save invalidation:** Some endings may mark saves as "completed" or "terminal"

## R3 Confirmation Required

Before implementation, R3 must approve:

1. **External write inventory:** Complete list of all non-save-state persistence
2. **Manual rollback policy:** Which external writes can be compensated, which cannot
3. **Terminal state handling:** How to handle "ending" states in story mode context
4. **Save compatibility:** Whether adapted endings can coexist with normal gameplay saves
5. **User consent model:** Whether endings require explicit "this will end your game" warnings

## Known External Write Domains

### 1. Achievements/Unlocks

DoL may track:
- Ending achievements (localStorage, IndexedDB, or external service)
- Character completion flags
- Story milestone markers
- Gallery/scene unlocks

**Question for R3:** Can these be rolled back? Should they be?

### 2. Pregnancy State

Pregnancy mechanics likely involve:
- `$pregnancyStats` object with gestation timers
- Baby/children arrays
- Birth history
- Fertility cycles
- Multiple concurrent pregnancies

**Question for R3:** Are pregnancy timers real-time or in-game-time? Can they be safely snapshotted and restored?

### 3. Ending States

Endings may set:
- `$gameEnded` flag
- `$endingType` (escape, marriage, graduation, etc.)
- Final statistics snapshot
- Credits trigger
- New Game+ unlocks

**Question for R3:** Should story mode allow "experiencing" an ending without committing to it?

## Proposed Compensation Strategy

### Level 1: Pure Story Endings (Safest)

**Example:** "Robin Marriage Ending"

If the ending is purely narrative (cutscene, text, relationship culmination) with no mechanical side effects:

```javascript
function createEndingTransaction(host) {
  const snapshot = {
    endingFlag: host.read('gameEnded'),
    statistics: host.readStatistics(),
  };
  
  return {
    ok: true,
    changed: true,
    apply: () => {
      // Show ending narrative
      host.displayEnding('robin_marriage');
      // Do NOT set $gameEnded permanently
    },
    compensate: () => {
      // No persistent state modified, nothing to restore
    },
  };
}
```

**Policy:** Allow full adaptation if no external writes occur.

### Level 2: Endings with Unlocks (Moderate Risk)

**Example:** "Escaped the Town" ending unlocks New Game+

```javascript
function createUnlockingEndingTransaction(host, confirmExternalWrite) {
  const snapshot = {
    endingFlag: host.read('gameEnded'),
    unlocks: host.readUnlocks(),
  };
  
  return {
    ok: confirmExternalWrite === true,
    changed: true,
    externalWrites: ['newgame_plus_unlock'],
    
    apply: () => {
      host.displayEnding('escaped_town');
      // External write: unlock New Game+
      host.writeUnlock('newgame_plus', true);
    },
    
    compensate: () => {
      // Restore game state
      host.restore(snapshot.endingFlag);
      // CANNOT restore unlock (external write is permanent)
    },
  };
}
```

**Policy:** Require explicit user consent: "This will permanently unlock New Game+. Proceed?"

### Level 3: Terminal Endings (High Risk)

**Example:** "Game Over" ending that invalidates the save

```javascript
function createTerminalEndingTransaction(host) {
  return {
    ok: false, // Never auto-approve terminal endings
    changed: true,
    externalWrites: ['save_invalidation'],
    blockers: ['r3-approval-required', 'terminal-state-policy-pending'],
    
    note: 'Terminal endings cannot be safely adapted without R3 policy on save state preservation',
  };
}
```

**Policy:** Defer until R3 approves terminal state handling.

### Level 4: Pregnancy Mechanics (Complex)

**Example:** "Birth Event" after pregnancy completion

```javascript
function createBirthEventTransaction(host) {
  const snapshot = {
    pregnancyStats: deepClone(host.read('pregnancyStats')),
    children: clone(host.read('children')),
    babyCount: host.read('babyCount'),
  };
  
  return {
    ok: true,
    changed: true,
    
    apply: () => {
      // Execute birth event
      host.executeBirth();
      // Adds to $children array, updates $pregnancyStats
    },
    
    compensate: () => {
      // Restore full pregnancy state
      host.write('pregnancyStats', snapshot.pregnancyStats);
      host.write('children', snapshot.children);
      host.write('babyCount', snapshot.babyCount);
    },
  };
}
```

**Policy:** Pregnancy events are reversible IF they don't trigger external writes (achievements, permanent records).

## External Write Inventory (Needs R3 Completion)

| Domain | Variable/Storage | Reversible? | R3 Decision |
|--------|-----------------|-------------|-------------|
| Achievements | localStorage keys | TBD | Pending |
| Ending unlocks | `$unlockedEndings` | TBD | Pending |
| Statistics | Final stats snapshot | Yes | - |
| Gallery | Scene unlocks | TBD | Pending |
| New Game+ | Mode unlock flag | TBD | Pending |
| Save metadata | Ending completion tags | TBD | Pending |

## Implementation Blockers

- [ ] R3 confirmation on external write policy
- [ ] Complete external write inventory for DoL 0.5.10.12
- [ ] Manual rollback policy document
- [ ] Terminal state handling approval
- [ ] User consent UI design for irreversible actions
- [ ] Test fixtures with pregnancy state and ending triggers
- [ ] Contract validation with deterministic ending fixtures

## Recommendation

**Defer pregnancy/endings adapter family until R3 policy approval.**

Partial implementation path:
1. Start with **pure narrative endings** (no external writes) - these are safe
2. Document all external write call sites in DoL source
3. Submit external write inventory to R3 for approval
4. Implement unlock/achievement compensation only after R3 approves
5. Defer terminal endings indefinitely if R3 rejects terminal state handling

## Test Requirements (Post-R3 Approval)

1. **Pregnancy cycle reversibility:** Start pregnancy, roll back, verify no state pollution
2. **Birth event isolation:** Execute birth, compensate, verify no child records
3. **Ending narrative playback:** Show ending cutscene without setting $gameEnded
4. **External write tracking:** Log all persistence calls during ending execution
5. **Save compatibility:** Load adapted ending save in normal DoL without corruption

## Next Steps

1. Mark family as `r3-policy-required` in G2 status
2. Generate external write inventory from DoL source
3. Submit inventory to R3 with policy questions
4. Wait for R3 approval before implementation
5. Update G2 status when R3 responds

## Notes

- This is the most conservative adapter family by design
- External writes are inherently risky in story mode context
- R3 approval protects users from irreversible modifications
- Partial approval (narrative endings only) is acceptable
- Full approval may never come - and that's OK
