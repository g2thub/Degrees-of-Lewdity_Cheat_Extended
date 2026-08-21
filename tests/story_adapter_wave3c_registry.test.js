const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const adapter = require("../scripts/CE_StoryAdapter_Wave3C.js");
const registry = require("../scripts/CE_StoryWave3CContracts.js");
const packet = JSON.parse(fs.readFileSync(path.join(ROOT, "data/story/0.5.10.12/wave3c-r2-contracts.json"), "utf8"));
const boot = JSON.parse(fs.readFileSync(path.join(ROOT, "boot.json"), "utf8"));

test("Wave 3C registry matches the generated 24-node packet", () => {
    assert.equal(registry.gameVersion, adapter.GAME_VERSION);
    assert.equal(registry.contracts.length, 24);
    assert.deepEqual(registry.contracts.map(row => row.eventId), packet.contracts.map(row => row.eventId));
    assert.equal(registry.contracts.filter(row => row.promotion.sourceAdaptedRecommended).length, 22);
    assert.equal(registry.contracts.every(row => row.promotion.verified === false), true);
    assert.ok(boot.scriptFileList.indexOf("scripts/CE_StoryWave3CContracts.js")
        < boot.scriptFileList.indexOf("scripts/CE_StoryAdapter_Wave3C.js"));
});

test("facade inspects every contract and only launches unique confirmed links", () => {
    const facade = adapter.createFacadeFromRegistry({ setup: {} }, registry);
    assert.equal(facade.eventIds().length, 24);
    assert.deepEqual(facade.errors(), []);
    const ready = registry.contracts.find(row => row.promotion.sourceAdaptedRecommended);
    const held = registry.contracts.find(row => row.promotion.status === "held");
    const inspectReady = facade.inspect(ready.eventId, {}, {
        gameVersion: "0.5.10.12",
        passageExists: () => true,
        visibleLinkCount: 1,
    });
    assert.equal(inspectReady.ok, true);
    assert.deepEqual(inspectReady.writes, []);
    assert.equal(facade.inspect(held.eventId, {}, {
        gameVersion: "0.5.10.12",
        passageExists: () => true,
        visibleLinkCount: held.nativeLink.count,
    }).ok, false);

    let followed = null;
    const launched = facade.confirmAndLaunch(ready.eventId, {
        accepted: true,
        runtime: { begin(plan) { followed = plan.storyStart; return { ok: true, token: "w3c" }; } },
        adapter: { followPassageLink: passage => { followed = passage; return true; } },
    });
    assert.equal(launched.ok, true);
    assert.equal(followed, ready.storyStart);
    assert.equal(facade.confirmAndLaunch(ready.eventId, {
        accepted: false,
        runtime: { begin() { assert.fail("must not begin"); } },
    }).reason, "r2-confirmation-required");
    assert.equal(facade.confirmAndLaunch(held.eventId, {
        accepted: true,
        runtime: { begin() { assert.fail("must not begin held"); } },
    }).reason, "native-link-ambiguous");
});
