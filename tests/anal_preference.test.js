const test = require("node:test");
const assert = require("node:assert/strict");
const preference = require("../scripts/CE_analPreference.js");

function state(overrides = {}) {
    return {
        CE_analPreferenceEnabled: true,
        enemyanger: 25,
        rng: 42,
        anususe: 0,
        walltype: "none",
        settings: { analEnabled: true },
        worn: {
            genitals: { type: ["chastity"], anus_exposed: 1 },
            under_lower: { anus_exposed: 1 },
            lower: { anus_exposed: 1 },
            over_lower: { anus_exposed: 1 }
        },
        NPCList: [{ location: { genitals: 0, head: 0 } }],
        ...overrides
    };
}

test("forces the host penisinit score into its anal branch", () => {
    const V = state({ enemyanger: 80 });
    assert.equal(preference.forceEnemyChoice(V, 0), true);
    assert.equal(V.rng >= 0 && V.rng <= 100, true);
    assert.equal(V.enemyanger + V.rng, preference.FORCED_ACTION_SCORE);
});

test("clamps V.rng strictly to legal finite range [0, 100] across low, high, and non-finite enemyanger", () => {
    const lowAnger = state({ enemyanger: 25 });
    assert.equal(preference.forceEnemyChoice(lowAnger, 0), true);
    assert.equal(lowAnger.rng, 100);

    const highAnger = state({ enemyanger: 200 });
    assert.equal(preference.forceEnemyChoice(highAnger, 0), true);
    assert.equal(highAnger.rng, 0);

    for (const badAnger of [Number.NaN, "bad", undefined, Infinity, -Infinity]) {
        const badState = state({ enemyanger: badAnger });
        assert.equal(preference.forceEnemyChoice(badState, 0), true);
        assert.equal(Number.isFinite(badState.rng), true);
        assert.equal(badState.rng, 100);
    }
});

test("register() returns true when mounted and defers safely via :storyready until setup is extensible", () => {
    const readyTarget = { setup: {} };
    assert.equal(preference.register(readyTarget), true);
    assert.equal(readyTarget.setup.CEAnalPreference, preference);

    const frozenTarget = { setup: Object.freeze({}) };
    assert.equal(preference.register(frozenTarget), false);

    const listeners = [];
    const doc = {};
    const deferredTarget = {
        setup: null,
        document: doc,
        jQuery: () => ({
            on(ev, fn) {
                listeners.push({ ev, fn });
                return this;
            },
            off(ev, fn) {
                for (let i = listeners.length - 1; i >= 0; i -= 1) {
                    if (listeners[i].ev === ev && (!fn || listeners[i].fn === fn)) {
                        listeners.splice(i, 1);
                    }
                }
                return this;
            },
        }),
    };
    assert.equal(preference.register(deferredTarget), false);
    assert.equal(listeners.length, 1);

    deferredTarget.setup = {};
    listeners[0].fn();
    assert.equal(deferredTarget.setup.CEAnalPreference, preference);
    assert.equal(listeners.length, 0);
});

test("recognises ordinary, gold, and cursed chastity types", () => {
    for (const type of [["chastity"], ["gold", "chastity"], "cursed chastity"]) {
        assert.equal(preference.hasChastityItem(state({ worn: { genitals: { type } } })), true);
    }
});

test("keeps the original roll when the feature is disabled", () => {
    const V = state({ CE_analPreferenceEnabled: false });
    assert.equal(preference.forceEnemyChoice(V, 0), false);
    assert.equal(V.rng, 42);
});

test("falls back to the original roll whenever anal is unavailable", () => {
    const cases = [
        { settings: { analEnabled: false } },
        { anususe: "penis" },
        { walltype: "front" },
        { NPCList: [{ location: { genitals: "genitals", head: 0 } }] },
        {
            worn: {
                genitals: { type: ["chastity"], anus_exposed: 0 },
                under_lower: { anus_exposed: 1 },
                lower: { anus_exposed: 1 },
                over_lower: { anus_exposed: 1 }
            }
        }
    ];

    for (const override of cases) {
        const V = state(override);
        assert.equal(preference.forceEnemyChoice(V, 0), false);
        assert.equal(V.rng, 42);
    }
});
