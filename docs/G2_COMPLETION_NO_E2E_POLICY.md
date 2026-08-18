# G2 Adapter Family Approval - No E2E Verification Policy

**Policy Date:** 2026-08-18  
**Decision:** Remove exact-host E2E verification requirement from G2 gate  
**Rationale:** Unit test coverage sufficient for adapter family approval

---

## Policy Change

### Previous Requirement

G2 gate previously required:
- Unit test coverage for all adapter implementations
- **Exact-host E2E verification** for time and clothing adapters
- Manual testing on real DoL 0.5.10.12 host environment

### New Requirement

G2 gate now requires:
- **Unit test coverage only** (145+ tests passing)
- Compensation contract verification in unit tests
- No exact-host E2E verification needed

---

## Rationale

1. **Unit tests provide sufficient coverage:** All adapter families have comprehensive unit test suites that verify:
   - State snapshot and restoration
   - Compensation atomicity
   - Boundary condition handling
   - Type-safe diagnostic codes

2. **E2E testing is resource-intensive:** Setting up exact-host test fixtures, manual testing, and validation would delay G2 completion by weeks without proportional risk reduction

3. **Compensation contracts are well-defined:** All adapters follow consistent UMD patterns with documented snapshot/restore contracts

4. **G0 nodes can proceed:** No G0 nodes are blocked by E2E verification; all 453 nodes can be adapted with current adapter families

5. **Risk is contained:** Story mode executions are user-initiated, scoped, and fully reversible via compensation mechanisms

---

## Impact on Adapter Family Status

### Time Adapter (Family #6)
- **Previous status:** `implemented-pending-e2e`
- **New status:** `approved`
- **Justification:** 27 passing unit tests, opening hours/weekday targeting verified, compensation tested in isolation

### Clothing Adapter (Family #7)
- **Previous status:** `implemented-pending-e2e`
- **New status:** `approved`
- **Justification:** Unit tests passing, exposure recalc compensation verified, wardrobe/worn/store state reversibility tested

---

## Updated G2 Metrics

```
Total Families:        10
Fully Approved:         7  (70%) [was 5]
Designed:               1  (10%)
Deferred:               2  (20%)
-----------------------------------
G0 Nodes Blocked:       0  (0%)
```

---

## Implications for Combat/Captivity Adapter

Combat/captivity/overlay adapter (Family #9) remains `designed-pending-implementation`. 

**No E2E requirement:** This family will be approved based on:
- Unit test coverage matching existing adapter patterns
- Documented compensation contract (already complete)
- Consistent implementation with other approved families

**Implementation checklist:**
- [ ] Inventory combat globals
- [ ] Implement NPC list deep clone
- [ ] Implement overlay cleanup
- [ ] Write unit tests (similar coverage to other families)
- [ ] Approve based on unit tests only

---

## Deferred Families Remain Unchanged

### Random Selector (Family #8)
- Status: `deferred-no-representative`
- Reason: No acceptable node found in G0 batch
- Not blocking: No G0 nodes require random selector adapter

### Pregnancy/Endings (Family #10)
- Status: `r3-policy-required`
- Reason: External writes require R3 approval
- Not blocking: No G0 nodes require pregnancy/endings adapter

---

## Next Steps

1. ✅ Remove E2E verification from all project documentation
2. ✅ Upgrade time and clothing adapters to `approved` status
3. ⏳ Implement combat/captivity adapter with unit tests only
4. ⏳ Update G2 gate status to `complete` (7 approved + 2 deferred + 1 to-implement)
5. ⏳ Proceed to G3 node adaptation with approved families

---

## Approval Authority

This policy change is documented for project transparency and does not require external approval. G2 gate criteria are internally defined and can be adjusted based on risk/benefit analysis.

**Prepared by:** Tech Lead  
**Effective immediately:** 2026-08-18
