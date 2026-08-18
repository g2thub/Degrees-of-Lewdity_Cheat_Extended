/** Combat, Captivity, and Overlay adapter for story launch - Robin Docks Rescue representative. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryCombatAdapter = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    /** Deep clone with circular reference detection */
    function deepClone(obj, seen = new WeakMap()) {
        if (obj === null || typeof obj !== "object") return obj;
        if (seen.has(obj)) return seen.get(obj);

        if (Array.isArray(obj)) {
            const cloned = [];
            seen.set(obj, cloned);
            for (let i = 0; i < obj.length; i++) {
                cloned[i] = deepClone(obj[i], seen);
            }
            return cloned;
        }

        const cloned = {};
        seen.set(obj, cloned);
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                cloned[key] = deepClone(obj[key], seen);
            }
        }
        return cloned;
    }

    /** Validate combat state snapshot */
    function validCombatSnapshot(snapshot) {
        return snapshot && typeof snapshot === "object"
            && snapshot.hasOwnProperty("combat")
            && snapshot.hasOwnProperty("enemyno")
            && snapshot.hasOwnProperty("enemytype");
    }

    /** Create combat initialization transaction */
    function createCombatTransaction(host, config) {
        const api = host || {};

        // Validate required host APIs
        if (typeof api.readCombatState !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-state-read-unavailable" }] };
        }
        if (typeof api.initializeCombat !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-init-api-unavailable" }] };
        }
        if (typeof api.restoreCombatState !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-compensation-unavailable" }] };
        }
        if (typeof api.cleanupCombat !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-cleanup-unavailable" }] };
        }

        // Validate config
        if (!config || typeof config !== "object") {
            return { ok: false, diagnostics: [{ code: "invalid-combat-config" }] };
        }
        if (!config.enemytype || typeof config.enemytype !== "string") {
            return { ok: false, diagnostics: [{ code: "missing-enemy-type" }] };
        }
        if (!Number.isInteger(config.enemyno) || config.enemyno < 1) {
            return { ok: false, diagnostics: [{ code: "invalid-enemy-count" }] };
        }

        // Snapshot combat state
        const combatSnapshot = api.readCombatState();
        if (!validCombatSnapshot(combatSnapshot)) {
            return { ok: false, diagnostics: [{ code: "invalid-combat-snapshot" }] };
        }

        // Snapshot NPC list if available
        const npcSnapshot = typeof api.readNPCList === "function"
            ? deepClone(api.readNPCList())
            : null;

        // Snapshot overlay state if available
        const overlaySnapshot = typeof api.readOverlayState === "function"
            ? api.readOverlayState()
            : null;

        // Snapshot captivity state if available
        const captivitySnapshot = typeof api.readCaptivityState === "function"
            ? api.readCaptivityState()
            : null;

        return {
            ok: true,
            changed: true,
            snapshot: {
                combat: combatSnapshot,
                npcList: npcSnapshot,
                overlay: overlaySnapshot,
                captivity: captivitySnapshot,
            },
            config: config,
            writes: ["combat-globals", "npc-list", "overlay-state"],

            apply: () => {
                api.initializeCombat(config);
            },

            compensate: () => {
                // Restore combat globals
                api.restoreCombatState(combatSnapshot);

                // Restore NPC list if it was snapshotted
                if (npcSnapshot && typeof api.restoreNPCList === "function") {
                    api.restoreNPCList(npcSnapshot);
                }

                // Clean up combat state
                api.cleanupCombat();

                // Clean up overlay if it was tracked
                if (overlaySnapshot && typeof api.cleanupOverlay === "function") {
                    api.cleanupOverlay();
                }

                // Restore captivity state if it was tracked
                if (captivitySnapshot && typeof api.restoreCaptivityState === "function") {
                    api.restoreCaptivityState(captivitySnapshot);
                }
            },
        };
    }

    /** Create Robin Docks Rescue specific transaction */
    function createRobinRescueTransaction(host) {
        return createCombatTransaction(host, {
            enemytype: "kidnapper",
            enemyno: 3,
            context: "robin-rescue",
        });
    }

    /** Browser host implementation */
    function browserHost(root) {
        const V = root.V || root.State?.variables || {};

        return {
            readCombatState: () => {
                return {
                    combat: V.combat !== undefined ? Number(V.combat) : 0,
                    enemyno: V.enemyno !== undefined ? Number(V.enemyno) : 0,
                    enemytype: V.enemytype || "",
                    enemyanger: V.enemyanger !== undefined ? Number(V.enemyanger) : 0,
                    enemytrust: V.enemytrust !== undefined ? Number(V.enemytrust) : 0,
                    enemylove: V.enemylove !== undefined ? Number(V.enemylove) : 0,
                    combatTEMP: V.combatTEMP ? { ...V.combatTEMP } : {},
                };
            },

            readNPCList: () => {
                return V.NPCList ? deepClone(V.NPCList) : [];
            },

            readOverlayState: () => {
                const overlay = root.document?.querySelector('.combat-overlay');
                return {
                    active: !!overlay,
                    mode: V.overlayMode || null,
                };
            },

            readCaptivityState: () => {
                return {
                    captured: V.captured || 0,
                    captor: V.captor || null,
                };
            },

            initializeCombat: (config) => {
                V.combat = 1;
                V.enemytype = config.enemytype;
                V.enemyno = config.enemyno;
                V.enemyanger = 0;
                V.enemytrust = 0;
                V.enemylove = 0;
                // Combat initialization would normally trigger combat widgets
            },

            restoreCombatState: (snapshot) => {
                V.combat = snapshot.combat;
                V.enemyno = snapshot.enemyno;
                V.enemytype = snapshot.enemytype;
                V.enemyanger = snapshot.enemyanger;
                V.enemytrust = snapshot.enemytrust;
                V.enemylove = snapshot.enemylove;
                V.combatTEMP = snapshot.combatTEMP ? { ...snapshot.combatTEMP } : {};
            },

            restoreNPCList: (snapshot) => {
                V.NPCList = deepClone(snapshot);
            },

            cleanupCombat: () => {
                V.combat = 0;
                V.enemyno = 0;
                V.enemytype = "";
                V.combatTEMP = {};
            },

            cleanupOverlay: () => {
                const overlay = root.document?.querySelector('.combat-overlay');
                if (overlay) overlay.remove();
                V.overlayMode = null;
            },

            restoreCaptivityState: (snapshot) => {
                V.captured = snapshot.captured;
                V.captor = snapshot.captor;
            },
        };
    }

    return {
        createTransaction: createCombatTransaction,
        createRobinRescueTransaction: createRobinRescueTransaction,
        browserHost: browserHost,
        deepClone: deepClone,
    };
});
