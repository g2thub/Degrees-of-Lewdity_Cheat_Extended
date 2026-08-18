# Random Selector Adapter Strategy

**Adapter Family:** Random Selector  
**Design Date:** 2026-08-18  
**Status:** `no-acceptable-node-found`

## Problem Statement

Random selector nodes require:
1. **Stable selector context:** The choice point must be deterministic given a seed
2. **Auditable candidate pool:** All possible outcomes must be enumerable
3. **Native selector replay:** Must lock/replay the selector mechanism, NOT jump to a pre-chosen result passage

## Previous Search Results

The previous open-ended search produced **no acceptable node** and added no catalog entry.

## Blocker Analysis

### Why No Node Was Found

Most DoL random selections fall into these categories:

1. **Widget-embedded randomness:** Random calls inside `<<widget>>` definitions, which are mechanical continuations without clear story boundaries
2. **Combat/event RNG:** Random outcomes embedded in complex combat or event resolution, which require combat-captivity adapter approval first
3. **Dynamic passage targets:** Links constructed with `either()` or `random()` that generate passage names, making the candidate pool non-enumerable without full source execution
4. **Mechanical timers:** Random delays or check frequencies that are gameplay mechanics, not story choices

### What Would Be Acceptable

An acceptable random selector node would have:

- **Entry passage** that sets up the selector context
- **Explicit candidate list** in source (e.g., `<<set _choices = ["A", "B", "C"]>>`)
- **Single random selection** that determines the story branch
- **No combat/captivity/overlay dependencies**
- **No widget-shared state pollution**
- **Deterministic replay** given the same seed and state

Example (hypothetical):

```
:: Morning Dream Choice
You wake from a dream. What did you dream about?

<<set _dreams = ["swimming", "flying", "falling"]>>
<<set _choice = _dreams.random()>>
<<if _choice == "swimming">>
  [[Dream of Swimming]]
<<elseif _choice == "flying">>
  [[Dream of Flying]]
<<else>>
  [[Dream of Falling]]
<</if>>
```

This would be adaptable because:
- Candidate pool is explicit (`_dreams` array)
- Selection is isolated (no complex state dependencies)
- Outcomes are enumerable (3 passages)
- No combat/overlay/widget pollution

## Adapter Design (If Node Found)

### Interface

```javascript
function createRandomSelectorTransaction(host, seed) {
  // host provides:
  // - getCandidatePool() -> string[] of passage names
  // - getCurrentSeed() -> number
  // - setSeed(seed) -> void
  // - executeSelector() -> string (selected passage)
  
  const candidatePool = host.getCandidatePool();
  const lockedSeed = seed ?? host.getCurrentSeed();
  
  return {
    ok: true,
    changed: false, // Random selection doesn't modify persistent state
    candidatePool: candidatePool,
    lockedSeed: lockedSeed,
    
    apply: () => {
      // Lock the seed before selection
      host.setSeed(lockedSeed);
      const selected = host.executeSelector();
      return selected;
    },
    
    compensate: () => {
      // No state compensation needed if selection is pure
      // (temporary variables cleared by story execution scope)
    },
  };
}
```

### Test Requirements

1. **Determinism:** Same seed produces same selection across 100 runs
2. **Coverage:** All candidates selected at least once over 1000 runs with different seeds
3. **Isolation:** No persistent state modified by selection
4. **Replay:** Locked seed survives story execution and produces consistent branching

## Implementation Blockers

- [ ] No acceptable node identified in the historical G0-07–10 freeze (235 nodes / 39 series; not the 453/99 product denominator)
- [ ] Search expansion across the remaining included nodes (product scope is 453 nodes / 99 series) not yet performed
- [ ] Manual source review required to find explicit candidate pools
- [ ] Seed-locking mechanism design pending (SugarCube `State.prng` vs custom)

## Recommendation

**Defer random-selector adapter family to post-G2.**

Reasons:
1. No representative node found in current search
2. Most DoL randomness is combat/widget-embedded (requires other families first)
3. Expanding search to all 453 nodes is high cost for uncertain return
4. No user-facing story in current batch explicitly requires random-selector approval

**Alternative path:**
- Mark random-selector as `deferred-no-representative`
- Document the blocker clearly for R3 review
- Revisit after combat-captivity and widget-context families are approved
- If a suitable node emerges during G3 adaptation, design adapter then

## Next Steps

1. Update G2 status: mark random-selector as `deferred-no-representative`
2. Document search scope and negative results
3. Proceed with pregnancy/endings strategy (R3-level)
4. Generate G2 completion report with 7/10 families approved, 3 deferred

## Notes

- This is NOT a failure; it's evidence-based prioritization
- Random selector approval is not blocking any current G0 node
- Deferral is explicitly permitted by "no acceptable node found" in remaining work
- Can revisit when more G0 nodes are source-reviewed
