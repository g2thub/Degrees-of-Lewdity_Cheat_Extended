/** Native passage adapter for the three mine entry points in DoL 0.5.13.8. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryMineAdapter = api.createBrowserFacade(target);
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const GAME_VERSION = "0.5.10.12";
    const IDS = Object.freeze({
        intro: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro",
        regular: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines",
        escape: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape",
    });
    const DEFINITIONS = Object.freeze({
        [IDS.intro]: Object.freeze({ eventId: IDS.intro, storyStart: "Mine Intro", entryPassage: "Mine Intro" }),
        [IDS.regular]: Object.freeze({ eventId: IDS.regular, storyStart: "Mine", entryPassage: "Mine Return" }),
        [IDS.escape]: Object.freeze({ eventId: IDS.escape, storyStart: "Mine Escape", entryPassage: "Mine Escape" }),
    });

    function storyApi(root) { return root?.SugarCube?.Story || root?.Story || null; }
    function engineApi(root) { return root?.SugarCube?.Engine || root?.Engine || null; }
    function passageExists(root, title) {
        const story = storyApi(root);
        return typeof story?.has === "function" && story.has(title);
    }
    function variables(root) { return root?.State?.variables || root?.V || {}; }
    function hasMineState(root) {
        const mine = variables(root).mine;
        return mine && typeof mine === "object" && !Array.isArray(mine);
    }
    function hasMineRuntimeState(root) {
        const mine = variables(root).mine;
        return hasMineState(root)
            && mine.setup && typeof mine.setup === "object"
            && mine.tunnel && typeof mine.tunnel === "object";
    }
    function hasMineEscapeState(root) {
        const npcList = variables(root).NPCList;
        return hasMineRuntimeState(root) && npcList && typeof npcList === "object";
    }
    function hasSandboxMineSetup(recipe, eventId) {
        const setup = recipe?.setup;
        if (!setup || typeof setup !== "object") return false;
        const flagsMine = setup.flags?.mine ?? setup.stage?.mine;
        const varsMine = setup.variables?.mine;
        const hasMine = flagsMine === true
            || (flagsMine && typeof flagsMine === "object" && flagsMine.setup && flagsMine.tunnel)
            || (varsMine && typeof varsMine === "object" && varsMine.setup && varsMine.tunnel)
            || (setup.variables?.["mine.setup"] !== undefined && setup.variables?.["mine.tunnel"] !== undefined);
        if (!hasMine) return false;
        if (eventId !== IDS.escape) return true;
        const npcs = setup.npcs;
        const hasNpcs = Array.isArray(npcs)
            ? npcs.length > 0
            : Boolean(npcs && typeof npcs === "object" && Object.keys(npcs).length > 0);
        return hasNpcs || Boolean(setup.variables?.NPCList && typeof setup.variables.NPCList === "object");
    }
    function inspect(root, eventId, options = {}) {
        const definition = DEFINITIONS[eventId];
        if (!definition) return { ok: false, eventId, diagnostics: [{ code: "event-not-found" }], writes: [] };
        const diagnostics = [];
        const allowSandboxMineInit = options?.mode === "sandbox" && hasSandboxMineSetup(options?.recipe, eventId);
        if (!passageExists(root, definition.storyStart)) {
            diagnostics.push({ code: "story-start-unavailable", passage: definition.storyStart });
        }
        if (!passageExists(root, definition.entryPassage)) {
            diagnostics.push({ code: "entry-passage-unavailable", passage: definition.entryPassage });
        }
        if (typeof engineApi(root)?.play !== "function") {
            diagnostics.push({ code: "native-navigation-unavailable" });
        }
        if (eventId === IDS.intro && !passageExists(root, "Mine Intro 2")) {
            diagnostics.push({ code: "mine-continuation-unavailable", passage: "Mine Intro 2" });
        }
        if (eventId === IDS.regular && !hasMineRuntimeState(root) && !allowSandboxMineInit) {
            diagnostics.push({ code: "mine-context-unavailable", required: "V.mine.setup", alsoRequired: "V.mine.tunnel" });
        }
        if (eventId === IDS.regular && !passageExists(root, "Mine Explore")) {
            diagnostics.push({ code: "mine-continuation-unavailable", passage: "Mine Explore" });
        }
        if (eventId === IDS.regular && !passageExists(root, "Barb Street")) {
            diagnostics.push({ code: "mine-continuation-unavailable", passage: "Barb Street" });
        }
        if (eventId === IDS.escape && !hasMineEscapeState(root) && !allowSandboxMineInit) {
            diagnostics.push({ code: "mine-context-unavailable", required: "V.mine.setup, V.mine.tunnel, and V.NPCList" });
        }
        if (eventId === IDS.escape && !passageExists(root, "Mine Escape Maze")) {
            diagnostics.push({ code: "mine-continuation-unavailable", passage: "Mine Escape Maze" });
        }
        return Object.freeze({
            ok: diagnostics.length === 0,
            eventId,
            storyStart: definition.storyStart,
            entryPassage: definition.entryPassage,
            writes: [],
            allowedPaths: [],
            diagnostics,
        });
    }
    function createEventAdapter(root, eventId) {
        return Object.freeze({
            inspect: options => inspect(root, eventId, options),
            launch: () => {
                const plan = inspect(root, eventId);
                if (!plan.ok) return { ok: false, reason: "conditions-unresolved", plan };
                const engine = engineApi(root);
                if (typeof engine?.play !== "function") return { ok: false, reason: "native-navigation-unavailable", plan };
                try {
                    engine.play(plan.entryPassage);
                    return { ok: true, eventId, storyStart: plan.storyStart, entryPassage: plan.entryPassage, writes: [] };
                } catch (error) {
                    return { ok: false, reason: "native-navigation-error", error: String(error?.message || error), plan };
                }
            },
        });
    }
    function createBrowserFacade(root) {
        return Object.freeze({
            eventIds: () => Object.keys(DEFINITIONS),
            adapterFor: eventId => DEFINITIONS[eventId] ? createEventAdapter(root, eventId) : null,
            inspect: (eventId, options) => DEFINITIONS[eventId] ? inspect(root, eventId, options) : null,
            launch: eventId => DEFINITIONS[eventId]
                ? createEventAdapter(root, eventId).launch()
                : { ok: false, reason: "event-not-found" },
        });
    }

    return { GAME_VERSION, IDS, DEFINITIONS, passageExists, hasMineState, hasMineRuntimeState, hasMineEscapeState, inspect, createEventAdapter, createBrowserFacade };
});
