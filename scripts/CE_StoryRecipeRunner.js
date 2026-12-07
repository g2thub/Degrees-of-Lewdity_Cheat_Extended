/** Unified Schema v2 Launch Recipe runner supporting sandbox & live modes with extensible triggers/hooks. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (installed) return true;
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStoryRecipeRunner = pluginApi.createRunner(target);
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryRecipeRunnerRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const nodeSchema = typeof require === "function" ? require("./CE_StoryRecipeSchema.js") : null;
    const nodePolicy = typeof require === "function" ? require("./CE_StoryVersionPolicy.js") : null;
    const nodeSandbox = typeof require === "function" ? require("./CE_StorySandbox.js") : null;
    const nodePoolPin = typeof require === "function" ? require("./CE_StoryPoolPin.js") : null;
    const nodeWidgetTrigger = typeof require === "function" ? require("./CE_StoryWidgetTrigger.js") : null;
    const nodeChastityOverride = typeof require === "function" ? require("./CE_StoryChastityOverride.js") : null;

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    const BUILTIN_SETUP_KEYS = new Set([
        "location", "bus", "weather", "outside", "inwater", "time", "npcs", "items", "inventory",
        "clothing", "wardrobe", "flags", "stage", "variables", "temporary", "chastity",
    ]);

    function normalizeBinaryFlag(value) {
        return typeof value === "boolean" ? (value ? 1 : 0) : value;
    }

    function resolveConfirmWriteSummary(summaryOrContext, schema = nodeSchema) {
        if (typeof summaryOrContext === "string") return summaryOrContext;
        if (summaryOrContext && typeof summaryOrContext === "object") {
            if (typeof summaryOrContext.summary === "string") return summaryOrContext.summary;
            if (Array.isArray(summaryOrContext.writes) && typeof schema?.formatWriteSummary === "function") {
                return schema.formatWriteSummary(summaryOrContext.writes);
            }
        }
        return "";
    }

    function formatLiveRiskConfirmMessage(definition = {}, summaryOrContext = "") {
        const title = definition?.titleZhCN || definition?.title || definition?.eventId || "当前事件入口";
        const riskLevel = definition?.riskLevel || "R2";
        const summary = resolveConfirmWriteSummary(summaryOrContext, nodeSchema);
        const writesBlock = summary ? `\n\n准备修改：\n${summary}` : "";
        return `${title} 为 ${riskLevel} 高风险事件入口，就地触发会直接修改当前存档。确认继续？${writesBlock}`;
    }

    function recordWrite(writes, path, value) {
        const existing = writes.find(w => w.path === path);
        if (existing) existing.value = value;
        else writes.push({ path, value });
    }

    function summarizeLocationAndTimeWrites(setup, cloneFn, writes) {
        if (isNonEmptyString(setup.location)) {
            writes.push({ path: "V.location", value: setup.location });
        } else if (isPlainObject(setup.location)) {
            for (const field of ["location", "bus"]) {
                if (isNonEmptyString(setup.location[field])) {
                    writes.push({ path: `V.${field}`, value: setup.location[field] });
                }
            }
            for (const flagField of ["outside", "inwater"]) {
                if (setup.location[flagField] !== undefined && setup.location[flagField] !== null) {
                    writes.push({ path: `V.${flagField}`, value: normalizeBinaryFlag(setup.location[flagField]) });
                }
            }
            if (isNonEmptyString(setup.location.weather)) {
                writes.push({ path: "V.weather", value: setup.location.weather });
            }
        }
        if (isNonEmptyString(setup.bus) && !writes.some(w => w.path === "V.bus")) {
            writes.push({ path: "V.bus", value: setup.bus });
        }
        if (isNonEmptyString(setup.weather) && !writes.some(w => w.path === "V.weather")) {
            writes.push({ path: "V.weather", value: setup.weather });
        }
        for (const flagField of ["outside", "inwater"]) {
            if (setup[flagField] !== undefined && setup[flagField] !== null) {
                recordWrite(writes, `V.${flagField}`, normalizeBinaryFlag(setup[flagField]));
            }
        }
        if (setup.time === undefined || setup.time === null) return;
        if (typeof setup.time === "number" && Number.isFinite(setup.time)) {
            writes.push({ path: "V.timeStamp", value: setup.time });
            return;
        }
        if (!isPlainObject(setup.time)) return;
        const requestedDayState = setup.time.daystate ?? setup.time.dayState;
        const hasTimeChange = setup.time.timeStamp != null || setup.time.year != null
            || setup.time.month != null || setup.time.monthDay != null || setup.time.day != null
            || setup.time.weekDay != null || setup.time.hour != null || setup.time.minute != null
            || requestedDayState != null;
        if (hasTimeChange) writes.push({ path: "V.timeStamp", value: cloneFn(setup.time) });
        if (requestedDayState !== undefined) writes.push({ path: "V.daystate", value: requestedDayState });
    }

    function summarizeNpcWrites(npcsSpec, cloneFn, writes) {
        if (Array.isArray(npcsSpec)) {
            for (const entry of npcsSpec) {
                if (isNonEmptyString(entry)) {
                    writes.push({ path: `V.NPCName[${entry.trim()}]`, value: { init: 1 } });
                } else if (isPlainObject(entry)) {
                    if (entry.slot != null || entry.npcListIndex != null) {
                        const rest = { ...entry };
                        delete rest.slot;
                        delete rest.npcListIndex;
                        writes.push({ path: `V.NPCList.${Number(entry.slot ?? entry.npcListIndex)}`, value: rest });
                    } else {
                        const npcName = entry.name || entry.id || entry.nam;
                        if (isNonEmptyString(npcName)) {
                            const patch = { ...entry };
                            delete patch.name;
                            delete patch.id;
                            delete patch.nam;
                            writes.push({ path: `V.NPCName[${npcName.trim()}]`, value: patch });
                        }
                    }
                }
            }
            return;
        }
        if (!isPlainObject(npcsSpec)) return;
        for (const [key, patch] of Object.entries(npcsSpec)) {
            if (key === "saved") writes.push({ path: "V.per_npc", value: cloneFn(patch) });
            else if (key === "NPCList") writes.push({ path: "V.NPCList", value: cloneFn(patch) });
            else if (/^\d+$/.test(key)) writes.push({ path: `V.NPCList.${key}`, value: cloneFn(patch) });
            else writes.push({ path: `V.NPCName[${key}]`, value: cloneFn(patch) });
        }
    }

    function summarizeItemWrites(itemsSpec, cloneFn, writes) {
        if (Array.isArray(itemsSpec)) {
            for (const item of itemsSpec) {
                if (item === "fishingRod" || item === "fishing rod" || item === "fishing_rod") {
                    writes.push({ path: "V.worn.handheld", value: "fishing rod" });
                }
            }
            return;
        }
        if (!isPlainObject(itemsSpec)) return;
        if (itemsSpec.fishingRod) {
            writes.push({ path: "V.worn.handheld", value: typeof itemsSpec.fishingRod === "string" ? itemsSpec.fishingRod : "fishing rod" });
        }
        if (itemsSpec.handheld !== undefined) writes.push({ path: "V.worn.handheld", value: cloneFn(itemsSpec.handheld) });
        if (itemsSpec.bait !== undefined) {
            const baitName = typeof itemsSpec.bait === "string"
                ? itemsSpec.bait
                : (itemsSpec.bait?.type || itemsSpec.bait?.name || itemsSpec.bait?.current || itemsSpec.bait);
            writes.push({ path: "V.fishing.currentBait", value: cloneFn(baitName) });
        }
        if (Array.isArray(itemsSpec.keys)) {
            for (const k of itemsSpec.keys) {
                if (isNonEmptyString(k)) writes.push({ path: `V.${k.trim().replace(/^V\./, "")}`, value: 1 });
            }
        } else if (isPlainObject(itemsSpec.keys)) {
            for (const [k, v] of Object.entries(itemsSpec.keys)) {
                writes.push({ path: `V.${k.replace(/^V\./, "")}`, value: cloneFn(v) });
            }
        }
        if (isPlainObject(itemsSpec.foodstuff)) {
            for (const [k, v] of Object.entries(itemsSpec.foodstuff)) {
                writes.push({ path: `V.foodstuff.${k}`, value: cloneFn(v) });
            }
        }
        const plants = itemsSpec.plants_known ?? itemsSpec.plantsKnown;
        if (Array.isArray(plants)) writes.push({ path: "V.plants_known", value: cloneFn(plants) });
        const unlocked = itemsSpec.unlockedClothes ?? itemsSpec.specialClothes;
        if (Array.isArray(unlocked)) writes.push({ path: "V.unlockedClothes", value: cloneFn(unlocked) });
    }

    function summarizeClothingWrites(clothingSpec, cloneFn, writes) {
        if (isNonEmptyString(clothingSpec)) {
            writes.push({ path: "V.worn", value: clothingSpec.trim() });
            return;
        }
        if (!isPlainObject(clothingSpec)) return;
        const presetName = clothingSpec.preset || clothingSpec.outfit;
        if (isNonEmptyString(presetName)) writes.push({ path: "V.worn", value: presetName.trim() });
        if (isPlainObject(clothingSpec.worn)) {
            for (const [slot, itemSpec] of Object.entries(clothingSpec.worn)) {
                writes.push({ path: `V.worn.${slot}`, value: cloneFn(itemSpec) });
            }
        }
        if (isPlainObject(clothingSpec.wardrobe)) {
            for (const [slot, items] of Object.entries(clothingSpec.wardrobe)) {
                writes.push({ path: `V.wardrobe.${slot}`, value: cloneFn(items) });
            }
        }
        if (Array.isArray(clothingSpec.outfits)) writes.push({ path: "V.outfit", value: cloneFn(clothingSpec.outfits) });
    }

    function summarizeVariableAndFlagWrites(setup, cloneFn, writes) {
        const tempWrites = [];
        const flagsSpec = setup.flags !== undefined ? setup.flags : setup.stage;
        if (isPlainObject(flagsSpec)) {
            for (const [key, val] of Object.entries(flagsSpec)) {
                if (key === "transformations" && isPlainObject(val)) {
                    writes.push({ path: "V.transformationParts", value: cloneFn(val) });
                } else {
                    writes.push({ path: key.startsWith("V.") ? key : `V.${key}`, value: cloneFn(val) });
                }
            }
        }
        if (isPlainObject(setup.variables)) {
            for (const [key, val] of Object.entries(setup.variables)) {
                if (key.startsWith("T.")) tempWrites.push([key, cloneFn(val)]);
                else writes.push({ path: key.startsWith("V.") ? key : `V.${key}`, value: cloneFn(val) });
            }
        }
        if (isPlainObject(setup.temporary)) {
            for (const [key, val] of Object.entries(setup.temporary)) {
                tempWrites.push([key.startsWith("T.") ? key : `T.${key}`, cloneFn(val)]);
            }
        }
        for (const [tempPath, val] of tempWrites) {
            writes.push({ path: tempPath, value: val });
        }
    }

    function summarizeChastityWrites(recipe, setup, host, deps, cloneFn, writes) {
        const explicitReq = setup.chastity === true
            ? { required: true }
            : (isPlainObject(setup.chastity) && setup.chastity.required !== false
                && (setup.chastity.required === true || setup.chastity.variant || setup.chastity.item || setup.chastity.name || setup.chastity.index !== undefined || setup.chastity.upperChastity)
                ? setup.chastity
                : null);
        const chastityReq = deps.chastityOverride?.detectRequiredChastity?.(recipe) || explicitReq;
        if (!chastityReq) return;
        const vars = deps.helpers?.resolveHostApis?.(host)?.variables;
        const alreadyEquippedGenitals = typeof deps.chastityOverride?.hasMatchingGenitalChastityEquipped === "function"
            ? deps.chastityOverride.hasMatchingGenitalChastityEquipped(vars, chastityReq)
            : (typeof deps.chastityOverride?.hasMatchingChastityEquipped === "function"
                ? deps.chastityOverride.hasMatchingChastityEquipped(vars, { ...chastityReq, upperChastity: false })
                : false);
        if (chastityReq.required !== false && !alreadyEquippedGenitals) {
            writes.push({ path: "V.worn.genitals", value: chastityReq.variant || chastityReq.item || chastityReq.name || "chastity" });
        }
        if (chastityReq.upperChastity) {
            const alreadyEquippedUpper = typeof deps.chastityOverride?.hasMatchingUpperChastityEquipped === "function"
                ? deps.chastityOverride.hasMatchingUpperChastityEquipped(vars)
                : false;
            if (!alreadyEquippedUpper) {
                writes.push({ path: "V.worn.under_upper", value: "chastity bra" });
            }
        }
        for (const flag of ["vaginalchastity", "penilechastity", "analchastity"]) {
            if (chastityReq[flag] !== undefined) writes.push({ path: `V.${flag}`, value: chastityReq[flag] });
        }
        if (isPlainObject(chastityReq.keys)) {
            for (const [keyPath, val] of Object.entries(chastityReq.keys)) {
                const writePath = keyPath.startsWith("C.npc.")
                    ? keyPath
                    : `V.${keyPath.replace(/^V\./, "")}`;
                writes.push({ path: writePath, value: cloneFn(val) });
            }
        }
    }

    function summarizeSetupWrites(recipe, host, deps, setupAppliers) {
        const setup = isPlainObject(recipe?.setup) ? recipe.setup : {};
        const cloneFn = deps.helpers?.cloneValue || (v => v);
        const writes = [];
        summarizeLocationAndTimeWrites(setup, cloneFn, writes);
        summarizeNpcWrites(setup.npcs, cloneFn, writes);
        summarizeItemWrites(setup.items !== undefined ? setup.items : setup.inventory, cloneFn, writes);
        summarizeClothingWrites(setup.clothing !== undefined ? setup.clothing : setup.wardrobe, cloneFn, writes);
        summarizeVariableAndFlagWrites(setup, cloneFn, writes);
        summarizeChastityWrites(recipe, setup, host, deps, cloneFn, writes);
        if (setupAppliers) {
            for (const key of setupAppliers.keys()) {
                if (!BUILTIN_SETUP_KEYS.has(key) && setup[key] !== undefined) {
                    writes.push({ path: `setup.${key}`, value: cloneFn(setup[key]) });
                }
            }
        }
        return writes.map(w => Object.freeze(w));
    }

    function resolveDeps(host, options = {}) {
        const schema = options.schema || host?.setup?.CEStoryRecipeSchema || nodeSchema;
        const policy = options.versionPolicy || host?.setup?.CEStoryVersionPolicy || nodePolicy;
        const sandbox = options.sandbox || host?.setup?.CEStorySandbox || (nodeSandbox ? nodeSandbox.createSandbox(host) : null);
        const helpers = sandbox?.helpers || host?.setup?.CEStorySandbox?.helpers || nodeSandbox;
        const poolPin = options.poolPin || host?.setup?.CEStoryPoolPin || nodePoolPin;
        const widgetTrigger = options.widgetTrigger || host?.setup?.CEStoryWidgetTrigger || nodeWidgetTrigger;
        const chastityOverride = options.chastityOverride || host?.setup?.CEStoryChastityOverride || nodeChastityOverride;
        return { schema, policy, sandbox, helpers, poolPin, widgetTrigger, chastityOverride };
    }

    function applyBaseSetupFields(host, setup, vars, temps, helpers, options = {}) {
        const appliedWrites = [];
        const tempWrites = [];
        const cloneFn = helpers.cloneValue;

        if (!options.hasLocationApplier && isNonEmptyString(setup.location) && vars) {
            vars.location = setup.location;
            appliedWrites.push({ path: "V.location", value: setup.location });
        }
        if (isNonEmptyString(setup.bus) && vars) {
            vars.bus = setup.bus;
            appliedWrites.push({ path: "V.bus", value: setup.bus });
        }
        if (isNonEmptyString(setup.weather) && vars) {
            if (typeof options.applyWeather === "function") {
                options.applyWeather(host, vars, setup.weather);
            } else {
                vars.weather = setup.weather;
            }
            appliedWrites.push({ path: "V.weather", value: setup.weather });
        }
        for (const flagField of ["outside", "inwater"]) {
            if (setup[flagField] !== undefined && setup[flagField] !== null && vars) {
                const val = normalizeBinaryFlag(setup[flagField]);
                vars[flagField] = val;
                recordWrite(appliedWrites, `V.${flagField}`, val);
            }
        }
        if (!options.hasTimeApplier && setup.time !== undefined) {
            const timeHandler = options.applyTime || helpers.resolveTimeSpec;
            if (typeof timeHandler === "function") {
                appliedWrites.push(...timeHandler(setup.time, { host, vars }));
            }
        }
        if (isPlainObject(setup.variables)) {
            let touchedStoreClothing = false;
            for (const [key, value] of Object.entries(setup.variables)) {
                if (key.startsWith("T.")) {
                    tempWrites.push([key, value]);
                } else {
                    if (
                        key === "store" || key === "V.store" || key.startsWith("store.") || key.startsWith("V.store.")
                        || key === "worn" || key === "V.worn" || key.startsWith("worn.") || key.startsWith("V.worn.")
                    ) {
                        touchedStoreClothing = true;
                    }
                    if (vars) helpers.setByDotPath(vars, key, value, cloneFn);
                    appliedWrites.push({ path: key.startsWith("V.") ? key : `V.${key}`, value });
                }
            }
            if (touchedStoreClothing && vars && typeof options.normalizeStoreClothing === "function") {
                options.normalizeStoreClothing(host, vars, cloneFn);
            }
        }
        if (isPlainObject(setup.temporary)) {
            for (const [key, value] of Object.entries(setup.temporary)) {
                tempWrites.push([key.startsWith("T.") ? key : `T.${key}`, value]);
            }
        }
        for (const [tempPath, value] of tempWrites) {
            if (temps) helpers.setByDotPath(temps, tempPath, value, cloneFn);
            appliedWrites.push({ path: tempPath, value });
        }
        return { appliedWrites, tempWrites };
    }

    function createRunner(host = {}, options = {}) {
        const deps = resolveDeps(host, options);
        const triggerRegistry = new Map();
        const preLaunchHooks = new Map();
        const setupAppliers = new Map();

        function hostApis() {
            return deps.helpers.resolveHostApis(host);
        }

        function registerTrigger(kind, handler) {
            if (!isNonEmptyString(kind)) throw new Error("trigger kind must be a non-empty string");
            if (!handler || typeof handler.execute !== "function") {
                throw new Error("trigger handler requires execute()");
            }
            triggerRegistry.set(kind, handler);
        }

        function registerPreLaunchHook(name, hook) {
            if (!isNonEmptyString(name) || typeof hook !== "function") {
                throw new Error("preLaunchHook requires name and function");
            }
            preLaunchHooks.set(name, hook);
        }

        function registerSetupApplier(key, applier) {
            if (!isNonEmptyString(key) || typeof applier !== "function") {
                throw new Error("setupApplier requires key and function");
            }
            setupAppliers.set(key, applier);
        }

        function resolveLegacyAdapter(recipe) {
            const key = recipe?.trigger?.adapterKey || recipe?.adapterKey;
            if (!isNonEmptyString(key)) return null;
            const specialized = host?.setup?.[key];
            if (!specialized) return null;
            if (typeof specialized.adapterFor === "function") {
                return specialized.adapterFor(recipe.eventId) || null;
            }
            if (typeof specialized.inspect === "function" && typeof specialized.launch === "function") {
                return specialized;
            }
            return null;
        }

        function passageTarget(recipe) {
            if (typeof deps.schema?.resolveTriggerTarget === "function") {
                return deps.schema.resolveTriggerTarget(recipe).passage;
            }
            return recipe.trigger.passage
                || recipe.trigger.target
                || recipe.trigger.storyStart
                || recipe.trigger.entryPassage;
        }

        function installEmptyPassageFallbackHook(targetPassage, followPassage) {
            if (!targetPassage || !host?.document || typeof host?.jQuery !== "function") return;
            const jq = host.jQuery;
            const $doc = jq(host.document);
            if (!$doc || typeof $doc.on !== "function") return;
            const ns = ".CEStoryRecipeRunnerEmptyFallback";
            if (typeof $doc.off === "function") $doc.off(ns);
            const onDisplay = ev => {
                if (typeof $doc.off === "function") $doc.off(ns, onDisplay);
                const { story, state } = hostApis();
                const title = ev?.passage?.title || ev?.passage?.name || ev?.title || state?.active?.title || state?.passage || host?.V?.passage;
                if (title !== targetPassage) return;
                const doc = host.document;
                const container = doc.querySelector?.("#passages .passage:last-child")
                    || doc.querySelector?.("#passages .passage")
                    || doc.getElementById?.("passages");
                if (!container || typeof container.querySelector !== "function") return;
                if (container.querySelector(".error, .error-view, .error-source")) return;
                const actionSelector = 'a, button, input[type="button"], input[type="submit"]';
                const isUsableActionEl = el => {
                    if (!el) return false;
                    if (el.classList?.contains("link-broken") || el.classList?.contains("hidden")) return false;
                    if (typeof el.closest === "function" && el.closest("#exportWarning, #customOverlayContainer, #debugOverlay, #CE-story-sandbox-bar, .hidden")) {
                        return false;
                    }
                    return true;
                };
                const actionCandidates = typeof container.querySelectorAll === "function"
                    ? Array.from(container.querySelectorAll(actionSelector))
                    : [container.querySelector(actionSelector)].filter(Boolean);
                if (actionCandidates.some(isUsableActionEl)) return;
                const dest = (isNonEmptyString(followPassage) && (typeof story?.has !== "function" || story.has(followPassage)))
                    ? followPassage.trim()
                    : (typeof story?.has !== "function" || story.has("Bedroom") ? "Bedroom" : null);
                if (!dest) return;
                const wrap = doc.createElement("div");
                wrap.className = "ce-empty-passage-continue";
                const WikifierCtor = host?.SugarCube?.Wikifier || host?.Wikifier;
                if (typeof WikifierCtor === "function") {
                    new WikifierCtor(wrap, `<br><br><<link "继续" ${JSON.stringify(dest)}>><</link>>`);
                } else {
                    const a = doc.createElement("a");
                    if (typeof a.setAttribute === "function") a.setAttribute("data-passage", dest);
                    a.href = "#";
                    a.textContent = "继续";
                    wrap.appendChild(a);
                }
                if (typeof container.appendChild === "function") container.appendChild(wrap);
            };
            if (typeof $doc.one === "function") $doc.one(`:passagedisplay${ns}`, onDisplay);
            else $doc.on(`:passagedisplay${ns}`, onDisplay);
        }

        function passageHandler() {
            return {
                inspect(recipe) {
                    const targetPassage = passageTarget(recipe);
                    const diagnostics = [];
                    const { story, engine } = hostApis();
                    if (typeof story?.has !== "function") {
                        diagnostics.push({ code: "passage-api-unavailable" });
                    } else if (!story.has(targetPassage)) {
                        diagnostics.push({ code: "story-start-unavailable", passage: targetPassage });
                    }
                    if (typeof engine?.play !== "function") {
                        diagnostics.push({ code: "native-navigation-unavailable" });
                    }
                    return { ok: diagnostics.length === 0, targetPassage, diagnostics };
                },
                execute({ recipe, tempWrites }) {
                    const targetPassage = passageTarget(recipe);
                    const { engine } = hostApis();
                    if (typeof engine?.play !== "function") {
                        return { ok: false, reason: "native-navigation-unavailable" };
                    }

                    // In SugarCube, Engine.play clears State.temporary before :passageinit.
                    // Re-apply T.* writes on :passageinit for targetPassage when jQuery is present.
                    const cleanupTempHook = tempWrites.length > 0 && typeof deps.helpers.installOneShotPassageInitHook === "function"
                        ? deps.helpers.installOneShotPassageInitHook(host, targetPassage, apis => {
                            if (!apis.temporary) return;
                            for (const [tempPath, val] of tempWrites) {
                                deps.helpers.setByDotPath(apis.temporary, tempPath, val, deps.helpers.cloneValue);
                            }
                        }, "CEStoryRecipeRunnerTemp")
                        : null;
                    installEmptyPassageFallbackHook(targetPassage, recipe?.trigger?.followPassage);

                    try {
                        const result = engine.play(targetPassage);
                        if (result === false || (result && typeof result === "object" && result.ok === false)) {
                            return { ok: false, reason: "navigation-rejected", targetPassage };
                        }
                        return { ok: true, targetPassage };
                    } finally {
                        if (cleanupTempHook) cleanupTempHook();
                    }
                },
            };
        }

        function hasBridgingChainSetup(setup) {
            if (!isPlainObject(setup)) return false;
            for (const key of ["items", "inventory", "clothing", "wardrobe", "variables", "flags", "stage", "time"]) {
                if (setup[key] !== undefined && setup[key] !== null) return true;
            }
            if (isPlainObject(setup.npcs)) {
                for (const patch of Object.values(setup.npcs)) {
                    if (isPlainObject(patch) && Object.keys(patch).some(k => k !== "init")) return true;
                }
            }
            return false;
        }

        function chainHandler() {
            return {
                inspect(recipe, context = {}) {
                    const adapter = resolveLegacyAdapter(recipe);
                    if (!adapter) {
                        return {
                            ok: false,
                            targetPassage: recipe.trigger.storyStart || recipe.trigger.entryPassage || null,
                            diagnostics: [{ code: "adapter-unavailable", adapterKey: recipe.trigger.adapterKey || recipe.adapterKey }],
                        };
                    }
                    const inspectHost = context?.host || host;
                    let plan = adapter.inspect({ mode: context?.mode, recipe, host: inspectHost });
                    const allowLiveBridge = context?.mode !== "live" || recipe?.defaultMode === "live";
                    if (
                        plan?.ok !== true
                        && allowLiveBridge
                        && hasBridgingChainSetup(recipe?.setup)
                        && inspectHost === host
                        && typeof deps.helpers?.captureStateSnapshot === "function"
                        && typeof deps.helpers?.restoreStateSnapshot === "function"
                        && hostApis().variables
                    ) {
                        const snap = deps.helpers.captureStateSnapshot(host, { includeStorage: false });
                        try {
                            applySetup(recipe, context?.options || {});
                            plan = adapter.inspect({ mode: context?.mode, recipe, host: inspectHost });
                        } finally {
                            deps.helpers.restoreStateSnapshot(host, snap, { restoreStorage: false, navigate: false });
                        }
                    }
                    return {
                        ok: plan?.ok === true,
                        targetPassage: recipe.trigger.storyStart || recipe.trigger.entryPassage || null,
                        diagnostics: Array.isArray(plan?.diagnostics) ? plan.diagnostics : [],
                        plan,
                    };
                },
                execute({ recipe }) {
                    const adapter = resolveLegacyAdapter(recipe);
                    if (!adapter) return { ok: false, reason: "adapter-unavailable" };
                    return adapter.launch();
                },
            };
        }

        if (options.registerBuiltinTriggers !== false) {
            registerTrigger("passage", passageHandler());
            registerTrigger("chain", chainHandler());
            if (deps.poolPin && typeof deps.poolPin.createHandler === "function") {
                registerTrigger("pool-pin", deps.poolPin.createHandler(host));
            }
            if (deps.widgetTrigger && typeof deps.widgetTrigger.createHandler === "function") {
                registerTrigger("widget", deps.widgetTrigger.createHandler(host));
            }
        }
        if (options.registerBuiltinPresets !== false
            && deps.widgetTrigger
            && typeof deps.widgetTrigger.registerDefaultSetupAppliers === "function") {
            deps.widgetTrigger.registerDefaultSetupAppliers({ registerSetupApplier });
        }
        if (options.registerBuiltinChastity !== false
            && deps.chastityOverride
            && typeof deps.chastityOverride.installOnRunner === "function") {
            deps.chastityOverride.installOnRunner({ registerPreLaunchHook, registerSetupApplier }, { host, runnerOptions: options });
        }

        function resolveRecipeAndMode(rawRecipe, callOptions = {}) {
            const schema = deps.schema;
            if (!schema || typeof schema.normalizeRecipe !== "function") {
                return { ok: false, diagnostics: [{ code: "recipe-schema-unavailable" }] };
            }
            let recipe;
            try {
                recipe = schema.normalizeRecipe(rawRecipe);
            } catch (error) {
                return { ok: false, diagnostics: [{ code: "invalid-recipe", message: String(error?.message || error) }] };
            }
            const validation = schema.validateRecipe(recipe, { allowedSetupKeys: [...setupAppliers.keys()] });
            if (!validation.valid) {
                return {
                    ok: false,
                    recipe,
                    diagnostics: validation.errors.map(message => ({ code: "invalid-recipe", message })),
                };
            }
            const mode = callOptions.mode || recipe.defaultMode;
            if (!schema.LAUNCH_MODES.includes(mode)) {
                return { ok: false, recipe, diagnostics: [{ code: "invalid-launch-mode", mode }] };
            }
            return { ok: true, recipe, mode };
        }

        function inspect(rawRecipe, inspectOptions = {}) {
            const resolved = resolveRecipeAndMode(rawRecipe, inspectOptions);
            if (!resolved.ok) {
                return Object.freeze({
                    ok: false,
                    recipe: resolved.recipe || null,
                    mode: null,
                    targetPassage: null,
                    diagnostics: Object.freeze(resolved.diagnostics),
                    writes: Object.freeze([]),
                    versionAssessment: null,
                });
            }

            const { recipe, mode } = resolved;
            const diagnostics = [];
            const policy = deps.policy;
            let versionAssessment = null;
            const hostVersion = host?.StartConfig?.version || null;

            if (!policy || typeof policy.assessHostVersion !== "function") {
                diagnostics.push({ code: "version-policy-unavailable" });
            } else {
                const catalogVersion = recipe.gameVersion || policy.PHASE1_BASELINE_VERSION;
                if (!policy.validateCatalogVersion(catalogVersion)) {
                    diagnostics.push({ code: "unsupported-catalog-version", actual: catalogVersion });
                } else {
                    versionAssessment = policy.assessHostVersion(hostVersion, catalogVersion);
                    if (!versionAssessment.supported) {
                        diagnostics.push({ code: "game-version-mismatch", expected: catalogVersion, actual: hostVersion });
                    }
                }
            }

            const handler = triggerRegistry.get(recipe.trigger.kind);
            let targetPassage = null;
            const plannedWrites = summarizeSetupWrites(recipe, host, deps, setupAppliers);
            if (!handler) {
                diagnostics.push({ code: "trigger-handler-unavailable", kind: recipe.trigger.kind });
            } else if (typeof handler.inspect === "function") {
                const triggerInspect = handler.inspect(recipe, { host, mode, options: inspectOptions });
                targetPassage = triggerInspect.targetPassage || null;
                if (Array.isArray(triggerInspect.diagnostics)) {
                    diagnostics.push(...triggerInspect.diagnostics);
                }
                const extraWrites = Array.isArray(triggerInspect.writes)
                    ? triggerInspect.writes
                    : (Array.isArray(triggerInspect.plan?.writes) ? triggerInspect.plan.writes : []);
                for (const extra of extraWrites) {
                    if (extra && typeof extra.path === "string" && !plannedWrites.some(w => w.path === extra.path)) {
                        plannedWrites.push(Object.freeze({ path: extra.path, value: extra.value }));
                    }
                }
            }

            for (const hook of preLaunchHooks.values()) {
                if (typeof hook.inspect === "function") {
                    const hookResult = hook.inspect(recipe, { host, mode, options: inspectOptions });
                    if (Array.isArray(hookResult?.diagnostics)) diagnostics.push(...hookResult.diagnostics);
                }
            }

            return Object.freeze({
                ok: diagnostics.length === 0,
                recipe,
                mode,
                targetPassage,
                diagnostics: Object.freeze(diagnostics),
                writes: Object.freeze(plannedWrites),
                versionAssessment,
            });
        }

        function confirmLiveRisk(recipe, launchOptions, plannedWrites = []) {
            if (!["R2", "R3"].includes(recipe.riskLevel)) return true;
            const formatter = deps.schema?.formatWriteSummary || nodeSchema?.formatWriteSummary;
            const summary = typeof formatter === "function" ? formatter(plannedWrites) : "";
            const context = { writes: plannedWrites, summary, mode: "live" };
            if (typeof launchOptions.confirmRisk === "function") return launchOptions.confirmRisk(recipe, context) === true;
            if (typeof options.confirmRisk === "function") return options.confirmRisk(recipe, context) === true;
            if (typeof host?.confirmRisk === "function") return host.confirmRisk(recipe, context) === true;
            if (typeof host?.confirm === "function") {
                return host.confirm(formatLiveRiskConfirmMessage(recipe, summary)) === true;
            }
            return false;
        }

        function collectApplierWrites(applier, value, ctx, appliedWrites, tempWrites) {
            const out = applier(value, ctx);
            if (Array.isArray(out)) {
                appliedWrites.push(...out);
            } else if (out && typeof out === "object") {
                if (Array.isArray(out.writes)) appliedWrites.push(...out.writes);
                if (Array.isArray(out.tempWrites)) tempWrites.push(...out.tempWrites);
            }
        }

        function syncLegacyPregnancyBridge(setup, vars, cloneFn) {
            if (!vars || !Array.isArray(vars.pregnancies) || !Array.isArray(vars.childRecords)) return;
            const setupVars = isPlainObject(setup?.variables) ? setup.variables : null;
            if (!setupVars || (setupVars.pregnancies === undefined && setupVars["V.pregnancies"] === undefined)) {
                return;
            }
            // DoL 0.5.13+ reads pregnancies directly from V.pregnancies + V.childRecords.
            // Keep V.sexStats.*.pregnancy completely untouched on 0.5.13+ hosts.
            if (typeof host?.getLabouringPregnancy === "function") return;

            const toLegacyFetus = (preg, child) => ({
                type: child?.species || preg.donorSpecies || "human",
                mother: preg.carrier || "pc",
                father: preg.donor || "unknown",
                fatherKnown: true,
                motherKnown: true,
                gender: child?.gender || "f",
                features: cloneFn(child?.features || {}),
                conceivedLocation: preg.conceivedLocation || "unknown",
                name: child?.name || "Baby",
            });
            const toPotentialFathers = preg => (
                Array.isArray(preg.possibleDonors)
                    ? preg.possibleDonors.map(name => ({
                        type: preg.donorSpecies || "human",
                        source: typeof name === "string" ? name : name?.source || "unknown",
                    }))
                    : []
            );

            const activePcPregs = vars.pregnancies.filter(
                p => p && p.carrier === "pc" && (p.deliveredDate === null || p.deliveredDate === undefined),
            );
            const pcPreg = activePcPregs.find(p => p.waterBreaking) || activePcPregs[0] || null;
            if (pcPreg && isPlainObject(vars.sexStats)) {
                const orifice = pcPreg.orifice === "anus"
                    ? "anus"
                    : (vars.player?.vaginaExist === false ? "anus" : "vagina");
                if (!isPlainObject(vars.sexStats[orifice])) vars.sexStats[orifice] = {};
                if (!isPlainObject(vars.sexStats[orifice].pregnancy)) vars.sexStats[orifice].pregnancy = {};
                const pregSlot = vars.sexStats[orifice].pregnancy;
                if (pregSlot.type !== "parasite") {
                    const matchingChildren = vars.childRecords.filter(c => c && c.pregnancyId === pcPreg.pregnancyId);
                    const fetusList = matchingChildren.length > 0
                        ? matchingChildren.map(child => toLegacyFetus(pcPreg, child))
                        : [toLegacyFetus(pcPreg, null)];
                    Object.assign(pregSlot, {
                        type: pcPreg.donorSpecies || fetusList[0].type || "human",
                        fetus: fetusList,
                        timer: 280,
                        timerEnd: 280,
                        waterBreaking: Boolean(pcPreg.waterBreaking),
                        awareOf: true,
                        potentialFathers: toPotentialFathers(pcPreg),
                    });
                }
            }

            const npcMap = host?.C?.npc;
            if (isPlainObject(npcMap)) {
                for (const p of vars.pregnancies) {
                    if (!p || !p.carrier || p.carrier === "pc") continue;
                    if (p.deliveredDate !== null && p.deliveredDate !== undefined) continue;
                    const npc = npcMap[p.carrier];
                    if (!isPlainObject(npc)) continue;
                    if (!isPlainObject(npc.pregnancy)) npc.pregnancy = {};
                    const matchingChildren = vars.childRecords.filter(c => c && c.pregnancyId === p.pregnancyId);
                    const fetusList = matchingChildren.length > 0
                        ? matchingChildren.map(child => toLegacyFetus(p, child))
                        : [toLegacyFetus(p, null)];
                    Object.assign(npc.pregnancy, {
                        enabled: true,
                        type: p.donorSpecies || fetusList[0].type || "human",
                        fetus: fetusList,
                        timer: 280,
                        timerEnd: 280,
                        waterBreaking: Boolean(p.waterBreaking),
                        awareOf: true,
                        potentialFathers: toPotentialFathers(p),
                    });
                }
            }

            if (!isPlainObject(vars.children)) vars.children = {};
        }

        function applySetup(recipe, launchOptions) {
            const setup = recipe.setup || {};
            const { variables, temporary } = hostApis();
            const appliedWrites = [];
            const tempWrites = [];
            const ctx = { host, recipe, vars: variables, temps: temporary, launchOptions };

            for (const [key, applier] of setupAppliers.entries()) {
                if (key === "chastity") continue;
                if (setup[key] !== undefined) {
                    collectApplierWrites(applier, setup[key], ctx, appliedWrites, tempWrites);
                }
            }

            const baseResult = applyBaseSetupFields(host, setup, variables, temporary, deps.helpers, {
                hasLocationApplier: setupAppliers.has("location"),
                hasTimeApplier: setupAppliers.has("time"),
                applyTime: deps.widgetTrigger?.applyTimePreset,
                applyWeather: deps.widgetTrigger?.applyWeather,
                normalizeStoreClothing: deps.widgetTrigger?.normalizeStoreClothing,
            });
            appliedWrites.push(...baseResult.appliedWrites);
            tempWrites.push(...baseResult.tempWrites);

            syncLegacyPregnancyBridge(setup, variables, deps.helpers?.cloneValue || (v => v));

            if (
                variables
                && (variables.index === undefined || variables.index === null)
                && Array.isArray(variables.NPCList)
            ) {
                variables.index = 0;
            }

            const chastityApplier = setupAppliers.get("chastity");
            if (typeof chastityApplier === "function") {
                const chastitySpec = setup.chastity !== undefined
                    ? setup.chastity
                    : deps.chastityOverride?.detectRequiredChastity?.(recipe);
                if (chastitySpec !== undefined && chastitySpec !== null) {
                    collectApplierWrites(chastityApplier, chastitySpec, ctx, appliedWrites, tempWrites);
                }
            }

            return { appliedWrites, tempWrites };
        }

        function launch(rawRecipe, launchOptions = {}) {
            deps.widgetTrigger?.installNpcClothesCompatGuard?.(host);
            deps.helpers?.installHostWeatherGuards?.(host);
            const inspected = inspect(rawRecipe, launchOptions);
            if (!inspected.ok) {
                return Object.freeze({
                    ok: false,
                    reason: "inspect-failed",
                    diagnostics: inspected.diagnostics,
                    inspection: inspected,
                });
            }

            const { recipe, mode } = inspected;

            if (mode === "live" && !confirmLiveRisk(recipe, launchOptions, inspected.writes)) {
                return Object.freeze({
                    ok: false,
                    reason: "confirmation-required",
                    mode,
                    riskLevel: recipe.riskLevel,
                    eventId: recipe.eventId,
                });
            }

            let liveSnapshot = null;
            if (mode === "sandbox") {
                if (!deps.sandbox) {
                    return Object.freeze({ ok: false, reason: "sandbox-unavailable", mode });
                }
                const beginResult = deps.sandbox.begin(recipe);
                if (!beginResult.ok) {
                    return Object.freeze({
                        ok: false,
                        reason: beginResult.reason || "sandbox-begin-failed",
                        mode,
                        sandboxResult: beginResult,
                    });
                }
            } else {
                liveSnapshot = deps.helpers.captureStateSnapshot(host, { includeStorage: false });
            }

            const currentPassageTitle = () => {
                const apis = hostApis();
                return apis.state?.active?.title ?? apis.state?.passage ?? apis.variables?.passage ?? null;
            };
            const initialPassage = currentPassageTitle();
            const rollback = (rollbackOptions = {}) => {
                const shouldNavigate = rollbackOptions.navigate === true;
                if (mode === "sandbox") {
                    deps.sandbox.exit({ navigate: shouldNavigate });
                } else {
                    deps.helpers.restoreStateSnapshot(host, liveSnapshot, { restoreStorage: false, navigate: shouldNavigate });
                }
            };

            let cleanupDeferredHook = null;
            const cleanupHook = () => {
                if (!cleanupDeferredHook) return;
                const fn = cleanupDeferredHook;
                cleanupDeferredHook = null;
                fn();
            };
            let execStarted = false;
            let execSucceeded = false;
            let deferredSetupError = null;
            const shouldRestoreVisibleScene = () => Boolean(
                execSucceeded
                || deferredSetupError
                || (execStarted && currentPassageTitle() !== initialPassage)
            );
            try {
                for (const hook of preLaunchHooks.values()) {
                    const hookResult = hook(recipe, { host, mode, options: launchOptions });
                    if (hookResult === false || (hookResult && typeof hookResult === "object" && hookResult.ok === false)) {
                        rollback({ navigate: false });
                        return Object.freeze({
                            ok: false,
                            reason: hookResult?.reason || "pre-launch-rejected",
                            mode,
                            eventId: recipe.eventId,
                            rolledBack: true,
                        });
                    }
                }

                const shouldDeferSetup = mode === "live"
                    && recipe.trigger.kind === "passage"
                    && Boolean(host?.document && typeof host?.jQuery === "function")
                    && typeof deps.helpers.installOneShotPassageInitHook === "function";

                let appliedWrites = [];
                let tempWrites = [];

                if (shouldDeferSetup) {
                    const targetPassage = passageTarget(recipe);
                    cleanupDeferredHook = deps.helpers.installOneShotPassageInitHook(host, targetPassage, () => {
                        try {
                            const setupOut = applySetup(recipe, launchOptions);
                            appliedWrites = setupOut.appliedWrites;
                            tempWrites = setupOut.tempWrites;
                        } catch (error) {
                            deferredSetupError = error;
                        }
                    }, "CEStoryRecipeRunnerLiveSetup");
                } else {
                    const setupOut = applySetup(recipe, launchOptions);
                    appliedWrites = setupOut.appliedWrites;
                    tempWrites = setupOut.tempWrites;
                }

                execStarted = true;
                const handler = triggerRegistry.get(recipe.trigger.kind);
                const execResult = handler.execute({
                    recipe,
                    mode,
                    host,
                    options: launchOptions,
                    appliedWrites,
                    tempWrites,
                });
                cleanupHook();

                if (deferredSetupError) {
                    rollback({ navigate: shouldRestoreVisibleScene() });
                    return Object.freeze({
                        ok: false,
                        reason: "launch-failed",
                        detailReason: "passage-init-setup-failed",
                        mode,
                        eventId: recipe.eventId,
                        rolledBack: true,
                        error: String(deferredSetupError?.message || deferredSetupError),
                    });
                }

                if (!execResult || execResult.ok !== true) {
                    rollback({ navigate: shouldRestoreVisibleScene() });
                    const failure = {
                        ok: false,
                        reason: "launch-failed",
                        detailReason: execResult?.reason || "trigger-rejected",
                        mode,
                        eventId: recipe.eventId,
                        rolledBack: true,
                    };
                    if (execResult?.diagnostic) failure.diagnostic = execResult.diagnostic;
                    if (Array.isArray(execResult?.diagnostics)) failure.diagnostics = Object.freeze([...execResult.diagnostics]);
                    return Object.freeze(failure);
                }

                execSucceeded = true;
                if (typeof launchOptions.verify === "function") {
                    const verified = launchOptions.verify({ recipe, mode, host, execResult });
                    if (verified === false) {
                        rollback({ navigate: shouldRestoreVisibleScene() });
                        return Object.freeze({
                            ok: false,
                            reason: "launch-failed",
                            detailReason: "post-launch-verify-failed",
                            mode,
                            eventId: recipe.eventId,
                            rolledBack: true,
                        });
                    }
                }

                return Object.freeze({
                    ok: true,
                    mode,
                    eventId: recipe.eventId,
                    targetPassage: execResult.targetPassage || inspected.targetPassage,
                    writes: Object.freeze(appliedWrites),
                    sandbox: mode === "sandbox" ? deps.sandbox.getState() : null,
                });
            } catch (error) {
                cleanupHook();
                rollback({ navigate: shouldRestoreVisibleScene() });
                return Object.freeze({
                    ok: false,
                    reason: "launch-failed",
                    mode,
                    eventId: recipe.eventId,
                    rolledBack: true,
                    error: String(error?.message || error),
                });
            } finally {
                cleanupHook();
            }
        }

        return Object.freeze({
            inspect,
            launch,
            registerTrigger,
            registerPreLaunchHook,
            registerSetupApplier,
            getSandbox: () => deps.sandbox,
            formatLiveRiskConfirmMessage: (definition, summaryOrContext) => formatLiveRiskConfirmMessage(
                definition,
                typeof summaryOrContext === "string" || typeof summaryOrContext?.summary === "string"
                    ? summaryOrContext
                    : resolveConfirmWriteSummary(summaryOrContext, deps.schema || nodeSchema)
            ),
        });
    }

    return {
        createRunner,
        formatLiveRiskConfirmMessage,
    };
});
