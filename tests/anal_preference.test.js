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
    const V = state();
    assert.equal(preference.forceEnemyChoice(V, 0), true);
    assert.equal(V.enemyanger + V.rng, preference.FORCED_ACTION_SCORE);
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
