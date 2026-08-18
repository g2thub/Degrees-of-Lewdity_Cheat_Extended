/** Wave 2 combat/captivity contracts for Docks activities and Brothel raid. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) {
            target.setup.CEStoryWave2CombatCaptivity = api;
        }
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const combatApi = typeof require === "function" ? require("./CE_StoryCombatAdapter.js") : null;
    const NODES = Object.freeze({
        docks: Object.freeze({
            eventId: "dol-0.5.10.12:docks:activities",
            entryPassage: "Docks",
            storyStart: "Docks Start",
            gates: Object.freeze(["robindebtevent", "docksrobinintro", "robinmissing"]),
            config: Object.freeze({ enemytype: "kidnapper", enemyno: 3, context: "docks-activities" }),
        }),
        brothel: Object.freeze({
            eventId: "dol-0.5.10.12:brothel:raid",
            entryPassage: "Brothel",
            storyStart: "Brothel Raid",
            gates: Object.freeze(["brothel_escortjob", "brothelshowdata"]),
            config: Object.freeze({ enemytype: "police", enemyno: 3, context: "brothel-raid" }),
        }),
    });

    function node(name) {
        const value = NODES[name];
        if (!value) throw new Error(`unknown Wave 2 node: ${name}`);
        return value;
    }

    function readPath(state, path) {
        return path.split(".").reduce((value, key) => value == null ? undefined : value[key], state);
    }

    function gatesSatisfied(name, state) {
        const definition = node(name);
        if (!state || typeof state !== "object") return false;
        if (name === "docks") {
            return Number(state.robindebtevent) >= 1 && state.docksrobinintro !== 1
                && state.robinmissing === "docks";
        }
        return !!state.brothel_escortjob && !!state.brothelshowdata
            && state.brothelshowdata.intro === true;
    }

    function createTransaction(name, host) {
        const definition = node(name);
        const api = combatApi || (typeof window !== "undefined" ? window.setup?.CEStoryCombatAdapter : null);
        if (!api || typeof api.createTransaction !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-adapter-unavailable" }] };
        }
        if (!host || typeof host.readCombatState !== "function") {
            return { ok: false, diagnostics: [{ code: "combat-host-unavailable" }] };
        }
        return api.createTransaction(host, definition.config);
    }

    function inspect(name, state) {
        const definition = node(name);
        const diagnostics = [];
        if (!state || typeof state !== "object") {
            diagnostics.push({ code: "state-unavailable" });
        } else if (!gatesSatisfied(name, state)) {
            for (const gate of definition.gates) {
                const value = readPath(state, gate);
                if (value === undefined) diagnostics.push({ code: "source-gate-unavailable", gate });
                else if (name === "docks" && gate === "robindebtevent" && Number(value) < 1) {
                    diagnostics.push({ code: "robin-debt-event-required", gate });
                } else if (name === "docks" && gate === "docksrobinintro" && value === 1) {
                    diagnostics.push({ code: "robin-rescue-already-introduced", gate });
                } else if (name === "docks" && gate === "robinmissing" && value !== "docks") {
                    diagnostics.push({ code: "robin-not-missing-at-docks", gate });
                } else if (name === "brothel" && gate === "brothelshowdata"
                    && value?.intro !== true) {
                    diagnostics.push({ code: "brothel-show-intro-required", gate });
                }
            }
            diagnostics.push({ code: name === "docks" ? "docks-rescue-gates-unmet" : "raid-route-gates-unmet" });
        }
        return { ok: diagnostics.length === 0, eventId: definition.eventId, diagnostics };
    }

    function createRuntimePlan(name, transaction) {
        const definition = node(name);
        if (!transaction?.ok || typeof transaction.apply !== "function"
            || typeof transaction.compensate !== "function") {
            throw new Error("Wave 2 combat transaction is not reversible");
        }
        return {
            eventId: definition.eventId,
            entryPassage: definition.entryPassage,
            storyStart: definition.storyStart,
            allowedPaths: [],
            writes: ["combat-globals", "npc-list", "overlay-state", "captivity-state"],
            beforeNavigation(context) {
                transaction.apply();
                context.registerCompensation(transaction.compensate);
                return true;
            },
            verify(context) { return context.passage === definition.storyStart; },
        };
    }

    function followExactLink(root, passage) {
        const links = root.document?.querySelectorAll?.("#passages .passage:last-child a[data-passage]") || [];
        const matches = [...links].filter(link => link.getAttribute("data-passage") === passage);
        if (matches.length !== 1 || typeof matches[0].click !== "function") {
            throw new Error(`expected exactly one source link for ${passage}; found ${matches.length}`);
        }
        matches[0].click();
        return true;
    }

    function browserHost(root) {
        const base = (typeof window !== "undefined" ? window.setup?.CEStoryCombatAdapter : null)?.browserHost;
        if (typeof base !== "function") return null;
        return base(root);
    }

    return { NODES, node, gatesSatisfied, inspect, createTransaction, createRuntimePlan,
        followExactLink, browserHost };
});
