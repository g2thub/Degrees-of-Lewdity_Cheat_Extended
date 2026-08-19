> **已退役（2026-08-19）**：本文的 Wave 5/6 发布检查单不再适用，仅作历史参考。不得据此执行发布或判定 G5/G6；现有代码和发布工具保留。

# Wave 5/6 Release Checklist

This checklist is the browser-free release path. Browser/host E2E is
cancelled and must not be reintroduced as a required check. These checks do
not promote `candidate` or `source-adapted` nodes to `verified`; G5 remains
blocked until every included node has approved contract evidence and all
genuine technical blockers are resolved.

## Wave 5: Regression evidence

Run from the repository root:

```sh
python3 tools/release_regression.py --json
```

The report must contain passing records for:

- `reproducible`: two independent builds are byte-identical and have the
  same SHA-256;
- `clean-install`: an empty install contains exactly the manifest resources;
- `upgrade`: managed resources are replaced, stale managed files are removed,
  and an unrelated user save remains untouched;
- `uninstall`: only managed resources are removed and user data remains;
- `packaged-contract-regression`: packaged `boot.json` and
  `story-events.json` are parseable and the package carries no browser-E2E
  requirement.

The script uses a temporary directory and does not write `dist/` or create a
release tag. Save its JSON output as review evidence when a release candidate
is actually prepared.

## Wave 6: Release approval

Before publishing an archive, a release owner must additionally confirm:

1. `tools/story_delivery_gate.py --json` and
   `tools/validate_story_delivery_evidence.py` are run against the exact
   evidence packet and commit.
2. Every included node has `adaptationStatus: "verified"`, approved
   `nodeContracts`, all four fixture classes (`new`, `early`, `mid`, `late`),
   and no unresolved blocker. The contract gate does not infer this from a
   node flag alone.
3. The archive SHA-256 and catalog digest are recorded in the release packet.
4. Installation, upgrade, and uninstall output is retained with the commit
   and package provenance.

Until those conditions are met, G5/G6 are explicitly **not passed** and no
release artifact should be presented as production-ready.
