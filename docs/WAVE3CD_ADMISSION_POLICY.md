> **已退役（2026-08-19）**：本文的 Wave 3C/3D 准入政策不再适用，仅作历史参考。不得据此继续准入、晋级或派工；现有合同和代码保留。

# Wave 3C/3D Admission Policy

Wave 3C/3D admission is a construction-planning decision, not node promotion. The authoritative machine-readable ledger is `data/story/0.5.10.12/wave3cd-admission.json`; it is regenerated and checked by `tools/build_wave3cd_admission.py`.

The policy admits a candidate only to per-node contract work when every referenced adapter family is approved and the node has no deferred random-selector or pregnancy/endings dependency and no unapproved external write. Admission never removes worklist blockers, changes `adaptationStatus`, or sets `verified`.

Combat/captivity is an approved family, but approval is not a blanket remedy. Every admitted combat node retains `per-node-combat-rollback-contract-required`. Its condition inventory, typed remedies, atomic snapshot/rollback, captivity state, and overlay cleanup must be demonstrated before source adaptation.

Nodes remain on hard hold when any of these conditions applies:

- random selection lacks a stable, auditable selector context;
- pregnancy, ending, terminal-state, achievement, save, or other external-write policy is unresolved;
- combat/captivity/overlay cleanup is explicitly unresolved;
- an adapter family is unknown or not approved.

No external-write path, reversibility claim, terminal behavior, or remedy may be inferred. E2E is not a gate; deterministic policy generation and contract tests are the evidence for this admission ledger.
