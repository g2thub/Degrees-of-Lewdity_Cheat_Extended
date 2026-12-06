# Retired 0.5.10.12 Historical Artifacts

This directory (`data/story/0.5.10.12/`), together with `data/story-node-worklist-0.5.10.12.json`, `data/story-series-catalog-0.5.10.12.json`, `data/story-delivery-evidence-0.5.10.12.json`, `data/host/0.5.10.12-*.json`, and `fixtures/story-launcher/0.5.10.12/`, contains **retired historical DoL `0.5.10.12` Story Launcher ledger, review, and fixture artifacts**.

## Boundary Rules

1. **Runtime target is DoL `0.5.13.8`**: Active Story Launcher runtime data lives under `data/story/0.5.13.8/`, `story-events.json` (Schema v2), and `scripts/CE_StoryCatalog.js`.
2. **Never package into release ZIP**: None of the files in `data/story/0.5.10.12/`, `data/host/`, `fixtures/`, or `docs/archive/` may be added to `boot.json` or shipped inside `cheat-extended.mod.zip`.
3. **Preserved for CI / historical contract checks only**: These files remain at their repository paths solely so existing CI verification and contract tests continue to pass:
   - `tools/audit_story_review_pipeline.py`
   - `tools/validate_story_ledger.py`
   - `tools/story_state_fixtures.py`
   - `tools/build_story_catalog_0_5_13_8.py` (optional `legacyEventIds` backfill)
