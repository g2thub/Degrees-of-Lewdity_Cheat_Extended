/** Unit tests for CE_StoryCombatAdapter.js */
(function () {
    "use strict";

    const adapter = require("../scripts/CE_StoryCombatAdapter.js");
    // Keep the historical QUnit test body runnable under Node's test runner.
    // A browser/QUnit harness, when present, continues to receive the original API.
    const QUnit = globalThis.QUnit || {
        module() {},
        test(name, callback) {
            require("node:test").test(name, () => callback({
                strictEqual: require("node:assert/strict").strictEqual,
                deepEqual: require("node:assert/strict").deepEqual,
                notStrictEqual: require("node:assert/strict").notStrictEqual,
                ok: require("node:assert/strict").ok,
            }));
        },
    };

    function createMockHost() {
        let combatState = {
            combat: 0,
            enemyno: 0,
            enemytype: "",
            enemyanger: 0,
            enemytrust: 0,
            enemylove: 0,
            combatTEMP: {},
        };
        let npcList = [];
        let overlayState = { active: false, mode: null };
        let captivityState = { captured: 0, captor: null };

        return {
            get combatState() { return combatState; },
            set combatState(value) { combatState = value; },
            get npcList() { return npcList; },
            set npcList(value) { npcList = value; },
            get overlayState() { return overlayState; },
            set overlayState(value) { overlayState = value; },
            get captivityState() { return captivityState; },
            set captivityState(value) { captivityState = value; },

            readCombatState: () => ({ ...combatState, combatTEMP: { ...combatState.combatTEMP } }),
            readNPCList: () => adapter.deepClone(npcList),
            readOverlayState: () => ({ ...overlayState }),
            readCaptivityState: () => ({ ...captivityState }),

            initializeCombat: (config) => {
                combatState.combat = 1;
                combatState.enemytype = config.enemytype;
                combatState.enemyno = config.enemyno;
            },

            restoreCombatState: (snapshot) => {
                combatState = { ...snapshot, combatTEMP: { ...snapshot.combatTEMP } };
            },

            restoreNPCList: (snapshot) => {
                npcList = adapter.deepClone(snapshot);
            },

            cleanupCombat: () => {
                combatState.combat = 0;
                combatState.enemyno = 0;
                combatState.enemytype = "";
            },

            cleanupOverlay: () => {
                overlayState.active = false;
                overlayState.mode = null;
            },

            restoreCaptivityState: (snapshot) => {
                captivityState = { ...snapshot };
            },
        };
    }

    QUnit.module("CE_StoryCombatAdapter");

    QUnit.test("deepClone - primitive values", assert => {
        assert.strictEqual(adapter.deepClone(null), null, "null cloned");
        assert.strictEqual(adapter.deepClone(42), 42, "number cloned");
        assert.strictEqual(adapter.deepClone("test"), "test", "string cloned");
        assert.strictEqual(adapter.deepClone(true), true, "boolean cloned");
    });

    QUnit.test("deepClone - simple object", assert => {
        const original = { a: 1, b: "test", c: true };
        const cloned = adapter.deepClone(original);

        assert.deepEqual(cloned, original, "object cloned correctly");
        assert.notStrictEqual(cloned, original, "clone is new object");

        cloned.a = 999;
        assert.strictEqual(original.a, 1, "original unchanged after clone modification");
    });

    QUnit.test("deepClone - nested object", assert => {
        const original = { a: 1, nested: { b: 2, deep: { c: 3 } } };
        const cloned = adapter.deepClone(original);

        assert.deepEqual(cloned, original, "nested object cloned");
        assert.notStrictEqual(cloned.nested, original.nested, "nested is new object");

        cloned.nested.deep.c = 999;
        assert.strictEqual(original.nested.deep.c, 3, "original nested unchanged");
    });

    QUnit.test("deepClone - array", assert => {
        const original = [1, 2, { a: 3 }];
        const cloned = adapter.deepClone(original);

        assert.deepEqual(cloned, original, "array cloned");
        assert.notStrictEqual(cloned, original, "clone is new array");

        cloned[2].a = 999;
        assert.strictEqual(original[2].a, 3, "original array unchanged");
    });

    QUnit.test("deepClone - circular reference", assert => {
        const original = { a: 1 };
        original.self = original;

        const cloned = adapter.deepClone(original);

        assert.strictEqual(cloned.self, cloned, "circular reference preserved");
        assert.strictEqual(cloned.a, 1, "value cloned correctly");
    });

    QUnit.test("createTransaction - missing host API", assert => {
        const tx = adapter.createTransaction({}, { enemytype: "thug", enemyno: 2 });

        assert.strictEqual(tx.ok, false, "transaction failed");
        assert.ok(tx.diagnostics.some(d => d.code === "combat-state-read-unavailable"),
            "diagnostic code present");
    });

    QUnit.test("createTransaction - invalid config", assert => {
        const host = createMockHost();

        const tx1 = adapter.createTransaction(host, null);
        assert.strictEqual(tx1.ok, false, "null config rejected");

        const tx2 = adapter.createTransaction(host, {});
        assert.strictEqual(tx2.ok, false, "missing enemytype rejected");

        const tx3 = adapter.createTransaction(host, { enemytype: "thug" });
        assert.strictEqual(tx3.ok, false, "missing enemyno rejected");

        const tx4 = adapter.createTransaction(host, { enemytype: "thug", enemyno: 0 });
        assert.strictEqual(tx4.ok, false, "zero enemyno rejected");
    });

    QUnit.test("createTransaction - valid initialization", assert => {
        const host = createMockHost();
        const tx = adapter.createTransaction(host, { enemytype: "kidnapper", enemyno: 3 });

        assert.strictEqual(tx.ok, true, "transaction created");
        assert.strictEqual(tx.changed, true, "transaction changed state");
        assert.ok(tx.snapshot, "snapshot captured");
        assert.ok(tx.apply, "apply function present");
        assert.ok(tx.compensate, "compensate function present");
    });

    QUnit.test("apply - initializes combat state", assert => {
        const host = createMockHost();
        const tx = adapter.createTransaction(host, { enemytype: "kidnapper", enemyno: 3 });

        assert.strictEqual(host.combatState.combat, 0, "combat initially 0");

        tx.apply();

        assert.strictEqual(host.combatState.combat, 1, "combat set to 1");
        assert.strictEqual(host.combatState.enemytype, "kidnapper", "enemytype set");
        assert.strictEqual(host.combatState.enemyno, 3, "enemyno set");
    });

    QUnit.test("compensate - restores combat state", assert => {
        const host = createMockHost();
        host.combatState.enemyanger = 50;
        host.combatState.enemytrust = 20;

        const tx = adapter.createTransaction(host, { enemytype: "kidnapper", enemyno: 3 });
        tx.apply();

        host.combatState.enemyanger = 100; // simulate combat modifications

        tx.compensate();

        assert.strictEqual(host.combatState.combat, 0, "combat cleared");
        assert.strictEqual(host.combatState.enemyno, 0, "enemyno cleared");
        assert.strictEqual(host.combatState.enemytype, "", "enemytype cleared");
        assert.strictEqual(host.combatState.enemyanger, 50, "enemyanger restored");
    });

    QUnit.test("compensate - restores NPC list", assert => {
        const host = createMockHost();
        host.npcList = [{ name: "Robin", trust: 30 }, { name: "Sydney", trust: 20 }];

        const tx = adapter.createTransaction(host, { enemytype: "thug", enemyno: 2 });
        const originalList = adapter.deepClone(host.npcList);

        tx.apply();
        host.npcList[0].trust = 100; // simulate combat modification
        host.npcList.push({ name: "Enemy", trust: 0 }); // simulate enemy addition

        tx.compensate();

        assert.deepEqual(host.npcList, originalList, "NPC list restored");
        assert.strictEqual(host.npcList.length, 2, "NPC list length restored");
    });

    QUnit.test("compensate - cleans up overlay", assert => {
        const host = createMockHost();
        host.overlayState.active = true;
        host.overlayState.mode = "combat";

        const tx = adapter.createTransaction(host, { enemytype: "thug", enemyno: 1 });
        tx.apply();

        tx.compensate();

        assert.strictEqual(host.overlayState.active, false, "overlay deactivated");
        assert.strictEqual(host.overlayState.mode, null, "overlay mode cleared");
    });

    QUnit.test("compensate - restores captivity state", assert => {
        const host = createMockHost();
        host.captivityState.captured = 0;
        host.captivityState.captor = null;

        const tx = adapter.createTransaction(host, { enemytype: "kidnapper", enemyno: 3 });
        tx.apply();

        host.captivityState.captured = 1; // simulate capture
        host.captivityState.captor = "Kidnapper";

        tx.compensate();

        assert.strictEqual(host.captivityState.captured, 0, "captured state restored");
        assert.strictEqual(host.captivityState.captor, null, "captor cleared");
    });

    QUnit.test("createRobinRescueTransaction - specific config", assert => {
        const host = createMockHost();
        const tx = adapter.createRobinRescueTransaction(host);

        assert.strictEqual(tx.ok, true, "Robin rescue transaction created");
        assert.strictEqual(tx.config.enemytype, "kidnapper", "enemy type is kidnapper");
        assert.strictEqual(tx.config.enemyno, 3, "3 enemies");
        assert.strictEqual(tx.config.context, "robin-rescue", "context set");
    });

    QUnit.test("snapshot isolation - modifications don't affect original", assert => {
        const host = createMockHost();
        host.combatState.combatTEMP = { phase: 1, damage: 50 };

        const tx = adapter.createTransaction(host, { enemytype: "thug", enemyno: 1 });

        // Modify snapshot directly (shouldn't happen, but test isolation)
        tx.snapshot.combat.combatTEMP.phase = 999;

        assert.strictEqual(host.combatState.combatTEMP.phase, 1, "host state unaffected");
    });

    QUnit.test("multiple apply/compensate cycles", assert => {
        const host = createMockHost();
        host.combatState.enemyanger = 30;

        const tx = adapter.createTransaction(host, { enemytype: "thug", enemyno: 2 });

        tx.apply();
        assert.strictEqual(host.combatState.combat, 1, "first apply");

        tx.compensate();
        assert.strictEqual(host.combatState.combat, 0, "first compensate");
        assert.strictEqual(host.combatState.enemyanger, 30, "anger restored");

        tx.apply();
        assert.strictEqual(host.combatState.combat, 1, "second apply");

        tx.compensate();
        assert.strictEqual(host.combatState.combat, 0, "second compensate");
    });

    QUnit.test("browserHost - reads SugarCube variables", assert => {
        const mockRoot = {
            V: {
                combat: 1,
                enemyno: 2,
                enemytype: "thug",
                enemyanger: 40,
                NPCList: [{ name: "Robin" }],
            },
            State: { variables: {} },
            document: {},
        };

        const host = adapter.browserHost(mockRoot);
        const state = host.readCombatState();

        assert.strictEqual(state.combat, 1, "combat read");
        assert.strictEqual(state.enemyno, 2, "enemyno read");
        assert.strictEqual(state.enemytype, "thug", "enemytype read");
        assert.strictEqual(state.enemyanger, 40, "enemyanger read");
    });

})();
