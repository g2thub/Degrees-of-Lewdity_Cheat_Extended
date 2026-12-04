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

    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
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

    function setByDotPath(rootObj, rawPath, value, cloneFn) {
        if (!rootObj || typeof rootObj !== "object") throw new Error("state root is unavailable");
        if (!isNonEmptyString(rawPath)) throw new Error("variable path must be a non-empty string");
        const cleanPath = rawPath.replace(/^(V|T)\./, "");
        const segments = cleanPath.split(".");
        if (!segments.length || segments.some(seg => !seg || FORBIDDEN_SEGMENTS.has(seg))) {
            throw new Error(`unsafe variable path: ${rawPath}`);
        }
        let cursor = rootObj;
        for (let i = 0; i < segments.length - 1; i += 1) {
            const segment = segments[i];
            const nextSegment = segments[i + 1];
            if (!Object.prototype.hasOwnProperty.call(cursor, segment) || cursor[segment] == null || typeof cursor[segment] !== "object") {
                cursor[segment] = /^\d+$/.test(nextSegment) ? [] : {};
            }
            cursor = cursor[segment];
        }
        cursor[segments[segments.length - 1]] = cloneFn(value);
    }

    function applyTimeSetup(host, vars, timeSpec, assignWritable) {
        if (timeSpec == null) return;
        const timeApi = host?.Time || null;
        if (typeof timeSpec === "number" && Number.isFinite(timeSpec)) {
            if (vars) vars.timeStamp = timeSpec;
            if (typeof timeApi?.set === "function") timeApi.set(timeSpec);
            return;
        }
        if (!isPlainObject(timeSpec)) return;
        if (timeSpec.timeStamp != null) {
            if (vars) vars.timeStamp = timeSpec.timeStamp;
            if (typeof timeApi?.set === "function") timeApi.set(timeSpec.timeStamp);
        }
        if (timeSpec.hour != null || timeSpec.minute != null) {
            const hour = Number.isFinite(timeSpec.hour) ? timeSpec.hour : 0;
            const minute = Number.isFinite(timeSpec.minute) ? timeSpec.minute : 0;
            if (typeof timeApi?.setTime === "function") {
                timeApi.setTime(hour, minute);
            } else if (typeof timeApi?.set === "function" && Number.isFinite(vars?.timeStamp)) {
                const baseDay = Math.floor(vars.timeStamp / 86400) * 86400;
                const nextTs = baseDay + (hour * 3600) + (minute * 60);
                vars.timeStamp = nextTs;
                timeApi.set(nextTs);
            } else if (vars) {
                assignWritable(vars, "hour", hour);
                assignWritable(vars, "minute", minute);
            }
        }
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
        if (!options.hasTimeApplier && setup.time !== undefined) {
            applyTimeSetup(host, vars, setup.time, helpers.assignWritableProperty);
            appliedWrites.push({ path: "V.timeStamp", value: setup.time });
        }
        if (isPlainObject(setup.variables)) {
            for (const [key, value] of Object.entries(setup.variables)) {
                if (key.startsWith("T.")) {
                    tempWrites.push([key, value]);
                } else {
                    if (vars) setByDotPath(vars, key, value, cloneFn);
                    appliedWrites.push({ path: key.startsWith("V.") ? key : `V.${key}`, value });
                }
            }
        }
        if (isPlainObject(setup.temporary)) {
            for (const [key, value] of Object.entries(setup.temporary)) {
                tempWrites.push([key.startsWith("T.") ? key : `T.${key}`, value]);
            }
        }
        for (const [tempPath, value] of tempWrites) {
            if (temps) setByDotPath(temps, tempPath, value, cloneFn);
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
            return recipe.trigger.passage
                || recipe.trigger.target
                || recipe.trigger.storyStart
                || recipe.trigger.entryPassage;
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
                    let cleanupTempHook = null;
                    if (tempWrites.length > 0 && host?.document && typeof host?.jQuery === "function") {
                        const jq = host.jQuery(host.document);
                        const eventName = ":passageinit.CEStoryRecipeRunnerTemp";
                        const onInit = payload => {
                            const apis = hostApis();
                            const title = payload?.passage?.title || payload?.passage?.name || payload?.title || apis.state?.passage;
                            if (title !== targetPassage) return;
                            if (apis.temporary) {
                                for (const [tempPath, val] of tempWrites) {
                                    setByDotPath(apis.temporary, tempPath, val, deps.helpers.cloneValue);
                                }
                            }
                            jq.off(eventName, onInit);
                        };
                        jq.off(eventName).on(eventName, onInit);
                        cleanupTempHook = () => jq.off(eventName, onInit);
                    }

                    try {
                        const result = engine.play(targetPassage);
                        if (result === false || (result && typeof result === "object" && result.ok === false)) {
                            if (cleanupTempHook) cleanupTempHook();
                            return { ok: false, reason: "navigation-rejected", targetPassage };
                        }
                        return { ok: true, targetPassage };
                    } catch (error) {
                        if (cleanupTempHook) cleanupTempHook();
                        throw error;
                    }
                },
            };
        }

        function chainHandler() {
            return {
                inspect(recipe) {
                    const adapter = resolveLegacyAdapter(recipe);
                    if (!adapter) {
                        return {
                            ok: false,
                            targetPassage: recipe.trigger.storyStart || recipe.trigger.entryPassage || null,
                            diagnostics: [{ code: "adapter-unavailable", adapterKey: recipe.trigger.adapterKey || recipe.adapterKey }],
                        };
                    }
                    const plan = adapter.inspect();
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
            const validation = schema.validateRecipe(recipe);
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
            if (!handler) {
                diagnostics.push({ code: "trigger-handler-unavailable", kind: recipe.trigger.kind });
            } else if (typeof handler.inspect === "function") {
                const triggerInspect = handler.inspect(recipe, { host, mode, options: inspectOptions });
                targetPassage = triggerInspect.targetPassage || null;
                if (Array.isArray(triggerInspect.diagnostics)) {
                    diagnostics.push(...triggerInspect.diagnostics);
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
                writes: Object.freeze([]),
                versionAssessment,
            });
        }

        function confirmLiveRisk(recipe, launchOptions) {
            if (!["R2", "R3"].includes(recipe.riskLevel)) return true;
            if (typeof launchOptions.confirmRisk === "function") return launchOptions.confirmRisk(recipe) === true;
            if (typeof options.confirmRisk === "function") return options.confirmRisk(recipe) === true;
            if (typeof host?.confirmRisk === "function") return host.confirmRisk(recipe) === true;
            if (typeof host?.confirm === "function") {
                const title = recipe.titleZhCN || recipe.title || recipe.eventId;
                return host.confirm(`${title} 为 ${recipe.riskLevel} 高风险事件入口。确认在当前存档就地触发？`) === true;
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
                applyWeather: deps.widgetTrigger?.applyWeather,
            });
            appliedWrites.push(...baseResult.appliedWrites);
            tempWrites.push(...baseResult.tempWrites);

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

            if (mode === "live" && !confirmLiveRisk(recipe, launchOptions)) {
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

            const rollback = () => {
                if (mode === "sandbox") {
                    deps.sandbox.exit({ navigate: false });
                } else {
                    deps.helpers.restoreStateSnapshot(host, liveSnapshot, { restoreStorage: false, navigate: false });
                }
            };

            try {
                for (const hook of preLaunchHooks.values()) {
                    const hookFn = typeof hook === "function" ? hook : hook.run;
                    if (typeof hookFn !== "function") continue;
                    const hookResult = hookFn(recipe, { host, mode, options: launchOptions });
                    if (hookResult === false || (hookResult && typeof hookResult === "object" && hookResult.ok === false)) {
                        rollback();
                        return Object.freeze({
                            ok: false,
                            reason: hookResult?.reason || "pre-launch-rejected",
                            mode,
                            eventId: recipe.eventId,
                            rolledBack: true,
                        });
                    }
                }

                const { appliedWrites, tempWrites } = applySetup(recipe, launchOptions);
                const handler = triggerRegistry.get(recipe.trigger.kind);
                const execResult = handler.execute({
                    recipe,
                    mode,
                    host,
                    options: launchOptions,
                    appliedWrites,
                    tempWrites,
                });

                if (!execResult || execResult.ok !== true) {
                    rollback();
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

                if (typeof launchOptions.verify === "function") {
                    const verified = launchOptions.verify({ recipe, mode, host, execResult });
                    if (verified === false) {
                        rollback();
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
                rollback();
                return Object.freeze({
                    ok: false,
                    reason: "launch-failed",
                    mode,
                    eventId: recipe.eventId,
                    rolledBack: true,
                    error: String(error?.message || error),
                });
            }
        }

        return Object.freeze({
            inspect,
            launch,
            registerTrigger,
            registerPreLaunchHook,
            registerSetupApplier,
            getSandbox: () => deps.sandbox,
        });
    }

    return {
        createRunner,
    };
});
