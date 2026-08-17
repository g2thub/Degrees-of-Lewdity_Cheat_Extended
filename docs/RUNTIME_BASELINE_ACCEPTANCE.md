# Runtime baseline browser acceptance

The runtime baseline harness prepares deterministic inputs; an HTTP 200 response or a
successful harness start does not approve a browser baseline. Approval requires a fresh
browser run against the exact host, maplebirch ZIP, CE commit, and generated CE ZIP.

## Automated harness gates

Run the full Python suite before opening the browser:

```bash
python3 -m unittest discover -s tools -p 'test_*.py' -v
```

The harness tests require all of the following:

- the generated CE ZIP contains exactly `boot.json` and the resources referenced by
  `boot.json`, with byte-for-byte source content and no capture or harness files;
- CE and capture ZIPs have stable SHA-256 values across repeated builds from unchanged
  inputs;
- `/modList.json` lists maplebirch, CE, and the test-only capture Mod in that order;
- the host, Mod list, and three ZIP routes return 200 with the expected content types,
  including the percent-encoded host filename; undeclared routes return 404;
- the capture ZIP is isolated from the CE release artifact and contains only its manifest,
  runner, and collector.

## Browser acceptance assertions

Start a clean browser context with cache disabled, navigate only to the harness `url`, and
wait for the element whose id equals the startup envelope's `resultDomId`. Read and parse
its `textContent`. The run is approved only when every assertion below passes:

1. The startup envelope reports `expectedRuntimeModCount = 30`, the exact three-entry
   `externalModOrder`, and hashes matching the approved host, embedded inventory,
   maplebirch ZIP, generated CE ZIP, and Mod list.
2. The result has `schemaVersion = 1`, `status = "ok"`,
   `capturePhase = "storyready"`, and `storyReadyObserved = true`.
3. `modLoadCompleted = true`. `modLoadEvidence` has 30 expected and 30 observed Mods,
   with empty `duplicateObservedNames`, `missing`, `versionMismatches`, and `unexpected`
   arrays. The 27 embedded Mods retain their expected name/version identity; maplebirch,
   CE, and the capture Mod are each present exactly once.
4. The observed runtime order is recorded and `runtimeModSetAndOrderSha256` is non-null.
   The capture Mod is last among the three externally supplied Mods. Any approved order
   change requires a new baseline review rather than silently updating the expected hash.
5. `gameVersion`, `hostSha256`, `embeddedModInventorySha256`, `maplebirchSha256`,
   `ceCommit`, and `ceZipSha256` equal the startup envelope and the approved support key.
6. `story.enumerationSource = "sugarcube-story-api"`; DOM fallback is never approvable.
   Passage count and story fingerprint equal the approved runtime baseline.
7. Setup key count and surface fingerprint equal the approved runtime baseline.
   `runtimeCompositeSha256` is present and is stored with the report.
8. The browser console and page contain no uncaught exception, unhandled rejection,
   ModLoader load failure, dependency failure, or CE initialization error before capture.
9. The saved report records browser name/version, harness startup envelope, page URL, and
   capture JSON. A second run from a new browser context produces the same identity and
   structural hashes; timestamps may differ.

The harness intentionally does not proxy game static assets. Asset 404 responses covered by
the startup envelope's `staticAssetPolicy` do not fail this structure-only baseline unless
they cause one of the assertions above to fail. A 404 for the host, Mod list, or any of the
three Mod ZIP routes always fails the run.

## Publication boundary

`runtime-baseline-capture.mod.zip` is a temporary test input. It must not be copied into the
CE release ZIP, committed as a release artifact, or included in a normal user Mod list. A
captured report can approve the fixed runtime support key, but cannot by itself approve an
individual story event; each published event still requires its own source and behavior
checks.

## Approved 0.5.10.12 runtime baseline

The browser baseline for the fixed 0.5.10.12 support key was approved on 2026-08-17 and
is stored in `data/host/0.5.10.12-runtime-baseline.json`. Two independent cold starts in
the Codex in-app browser (Chromium/Chrome 151 on macOS) both observed `storyready`, loaded
the exact 30-Mod set without identity drift, and produced identical Mod-order, Story,
setup, and composite fingerprints. The age confirmation was not submitted.

The isolated server intentionally did not serve image assets. Weather renderer
`drawImage` errors caused by those missing assets were classified under the documented
static-asset policy. Focused checks found no CE, maplebirch, ModLoader, dependency,
unhandled-rejection, uncaught-exception, or Story-initialization error in either run.
