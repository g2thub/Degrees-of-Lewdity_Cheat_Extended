const test = require("node:test");
const assert = require("node:assert/strict");
const adapter = require("../scripts/CE_StoryAdapter_Wave3C.js");

function readyContract(overrides = {}) {
    return {
        eventId: "dol-0.5.10.12:estate-and-manor-events:estate-manor-approach",
        riskLevel: "R2",
        entryPassage: "Estate Manor",
        storyStart: "Estate Manor Approach",
        sourceFingerprints: ["a".repeat(64), "b".repeat(64)],
        nativeLink: { observed: true, count: 1 },
        confirmation: { required: true, failClosedWithoutAccept: true },
        conditionContract: {
            mode: "native-link-presence-plus-source-predicates-diagnostic",
            rule: "launch only when confirmation accepted AND exactly one visible native link targets storyStart",
            failure: "fail-closed-without-state-write",
        },
        remedyContract: { mode: "already-satisfied-or-native-link-only", allowedPaths: [], writes: [], inventedState: false },
        rollbackContract: {
            adapterWrites: 0,
            recoveryPolicy: "history-first",
            cleanup: ["remove-runtime-lifecycle-hooks", "clear-launch-watchdog", "clear-pending-transaction"],
        },
        promotion: { status: "integration-ready", verified: false, sourceAdaptedRecommended: true },
        retainedBlockers: ["r2-explicit-confirmation-required", "per-node-native-cleanup-proof-required"],
        ...overrides,
    };
}

function link(target, options = {}) {
    return {
        hidden: options.hidden === true,
        clicks: 0,
        getAttribute(name) { return name === "data-passage" ? target : null; },
        click() { this.clicks += 1; },
    };
}

test("normalizeContract accepts ready unique-link R2 contracts and rejects writes or verified claims", () => {
    const normalized = adapter.normalizeContract(readyContract());
    assert.equal(normalized.held, false);
    assert.equal(normalized.gameVersion, "0.5.10.12");
    assert.throws(() => adapter.normalizeContract(readyContract({
        remedyContract: { mode: "already-satisfied-or-native-link-only", allowedPaths: [], writes: [{ path: "V.money" }], inventedState: false },
    })), /permits state writes/);
    assert.throws(() => adapter.normalizeContract(readyContract({
        promotion: { status: "integration-ready", verified: true, sourceAdaptedRecommended: true },
    })), /cannot claim verified/);
});

test("inspect is read-only and held contracts stay fail-closed", () => {
    const state = { money: 1 };
    const snapshot = structuredClone(state);
    const ready = adapter.normalizeContract(readyContract());
    const held = adapter.normalizeContract(readyContract({
        eventId: "dol-0.5.10.12:asylum-and-asylum-cell-route:asylum-button-press",
        nativeLink: { observed: false, count: 2 },
        promotion: { status: "held", verified: false, sourceAdaptedRecommended: false },
    }));
    assert.equal(adapter.inspect(ready, state, { gameVersion: "0.5.10.12", passageExists: () => true, visibleLinkCount: 1 }).ok, true);
    assert.equal(adapter.inspect(held, state, { gameVersion: "0.5.10.12", passageExists: () => true, visibleLinkCount: 2 }).ok, false);
    assert.deepEqual(state, snapshot);
});

test("confirmAndLaunch requires confirmation and a unique visible native link", () => {
    const contract = adapter.normalizeContract(readyContract());
    const visible = link(contract.storyStart);
    const hidden = link(contract.storyStart, { hidden: true });
    const extra = link("Other Passage");
    const root = {
        document: { querySelectorAll: () => [visible, hidden, extra] },
        setup: {},
    };
    let began = null;
    const runtime = {
        begin(plan) {
            began = plan;
            plan.onEntryDisplay();
            return { ok: true, token: "wave3c" };
        },
        cancel() { return { ok: true }; },
    };
    assert.equal(adapter.confirmAndLaunch(contract, { accepted: false, runtime, root }).reason, "r2-confirmation-required");
    assert.equal(visible.clicks, 0);
    const launched = adapter.confirmAndLaunch(contract, { accepted: true, runtime, root });
    assert.equal(launched.ok, true);
    assert.equal(visible.clicks, 1);
    assert.deepEqual(began.writes, []);
    assert.equal(began.recoveryPolicy, "history-first");
});

test("zero or two visible links fail closed and cancel leftover runtime state", () => {
    const contract = adapter.normalizeContract(readyContract());
    const first = link(contract.storyStart);
    const second = link(contract.storyStart);
    let cancelled = null;
    const runtime = {
        begin(plan) { plan.onEntryDisplay(); return { ok: true, token: "wave3c" }; },
        cancel(reason) { cancelled = reason; return { ok: true }; },
    };
    const none = adapter.confirmAndLaunch(contract, {
        accepted: true,
        runtime,
        root: { document: { querySelectorAll: () => [] }, setup: {} },
    });
    assert.equal(none.ok, false);
    assert.equal(cancelled, "wave3c-launch-error");
    cancelled = null;
    const two = adapter.confirmAndLaunch(contract, {
        accepted: true,
        runtime,
        root: { document: { querySelectorAll: () => [first, second] }, setup: {} },
    });
    assert.equal(two.ok, false);
    assert.equal(first.clicks + second.clicks, 0);
});

test("held contracts never launch even with confirmation", () => {
    const held = adapter.normalizeContract(readyContract({
        nativeLink: { observed: false, count: 4 },
        promotion: { status: "held", verified: false, sourceAdaptedRecommended: false },
    }));
    const result = adapter.confirmAndLaunch(held, {
        accepted: true,
        runtime: { begin() { assert.fail("must not begin"); } },
        root: { document: { querySelectorAll: () => [link(held.storyStart)] } },
    });
    assert.equal(result.reason, "native-link-ambiguous");
});
