/** Fail-closed pool-pin runtime primitive for deterministic DoL event-pool selection. */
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
            setup.CEStoryPoolPin = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryPoolPinRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const nodeSandbox = typeof require === "function" ? require("./CE_StorySandbox.js") : null;
    const UNSAFE_WIDGET_CHARS = /[<>\r\n]/;
    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    function firstNonEmptyString(candidates) {
        for (const value of candidates) {
            if (isNonEmptyString(value)) return value.trim();
        }
        return "";
    }

    function resolveHelpers(host) {
        if (host?.setup?.CEStorySandbox?.helpers) return host.setup.CEStorySandbox.helpers;
        if (nodeSandbox) return nodeSandbox;
        return {
            cloneValue: value => (value && typeof value === "object" ? JSON.parse(JSON.stringify(value)) : value),
            resolveHostApis: target => {
                const story = target?.SugarCube?.Story || target?.Story || null;
                const engine = target?.SugarCube?.Engine || target?.Engine || null;
                const state = target?.SugarCube?.State || target?.State || null;
                const macro = target?.SugarCube?.Macro || target?.Macro || null;
                return {
                    story,
                    engine,
                    state,
                    macro,
                    variables: state?.variables || target?.V || null,
                    temporary: state?.temporary || target?.T || null,
                };
            },
            captureStateSnapshot: () => null,
            restoreStateSnapshot: () => ({ ok: false, navigated: false }),
        };
    }

    function resolveWikifier(host) {
        return host?.SugarCube?.Wikifier || host?.Wikifier || null;
    }

    function hasWikifier(host) {
        const wikifier = resolveWikifier(host);
        return typeof wikifier === "function" || typeof wikifier?.wikifyEval === "function";
    }

    function widgetExists(host, name) {
        const { macro } = resolveHelpers(host).resolveHostApis(host);
        if (!macro) return null;
        if (typeof macro.has === "function") return macro.has(name) === true;
        if (typeof macro.get === "function") return Boolean(macro.get(name));
        return null;
    }

    function resolvePoolTrigger(recipe, host) {
        const trigger = recipe?.trigger || {};
        const pinId = firstNonEmptyString([
            trigger.pinId,
            trigger.poolEventId,
            trigger.event,
            trigger.target,
            trigger.eventId,
        ]);
        const { story } = resolveHelpers(host).resolveHostApis(host);
        const explicitPassage = firstNonEmptyString([trigger.poolPassage]);
        const explicitWidget = firstNonEmptyString([trigger.poolWidget]);
        const genericPool = firstNonEmptyString([trigger.pool, trigger.poolName]);
        const entryPassage = firstNonEmptyString([trigger.entryPassage, explicitPassage]);

        let poolPassage = explicitPassage;
        let poolWidget = explicitWidget;
        if (!poolPassage && !poolWidget) {
            if (genericPool) {
                if (typeof story?.has === "function" && story.has(genericPool)) {
                    poolPassage = genericPool;
                } else if (widgetExists(host, genericPool) === true) {
                    poolWidget = genericPool;
                } else {
                    poolWidget = genericPool;
                }
            } else if (entryPassage) {
                poolPassage = entryPassage;
            }
        }

        const containerLabel = poolPassage || poolWidget || genericPool || entryPassage;
        return {
            pinId,
            poolPassage,
            poolWidget,
            genericPool,
            entryPassage,
            containerLabel,
            widgetArgs: trigger.widgetArgs ?? trigger.args,
        };
    }

    function collectAvailablePoolIds(pool) {
        if (!Array.isArray(pool)) return [];
        const seen = new Set();
        const ids = [];
        for (const entry of pool) {
            const name = entry && typeof entry.name === "string" ? entry.name.trim() : "";
            if (name && !seen.has(name)) {
                seen.add(name);
                ids.push(name);
            }
        }
        return ids;
    }

    function formatWidgetCall(widgetName, widgetArgs) {
        if (!isNonEmptyString(widgetName) || UNSAFE_WIDGET_CHARS.test(widgetName)) {
            throw new Error(`invalid pool widget name: ${widgetName}`);
        }
        if (Array.isArray(widgetArgs) && widgetArgs.length > 0) {
            const formatted = widgetArgs.map(arg => JSON.stringify(arg));
            return `<<${widgetName} ${formatted.join(" ")}>>`;
        }
        if (isNonEmptyString(widgetArgs)) {
            if (UNSAFE_WIDGET_CHARS.test(widgetArgs)) {
                throw new Error(`unsafe widget args for ${widgetName}`);
            }
            return `<<${widgetName} ${widgetArgs.trim()}>>`;
        }
        return `<<${widgetName}>>`;
    }

    function wikifyText(host, text, outputEl) {
        const wikifier = resolveWikifier(host);
        if (typeof wikifier === "function") {
            new wikifier(outputEl, text);
            return outputEl;
        }
        if (typeof wikifier?.wikifyEval === "function") {
            const frag = wikifier.wikifyEval(text);
            if (outputEl && frag && typeof outputEl.appendChild === "function") {
                outputEl.appendChild(frag);
            }
            return outputEl || frag;
        }
        throw new Error("wikifier-unavailable");
    }

    function findPassageMountNode(doc) {
        if (!doc || typeof doc.getElementById !== "function") return null;
        const passages = doc.getElementById("passages");
        if (!passages) return null;
        if (typeof passages.querySelector === "function") {
            const inner = passages.querySelector(".passage");
            if (inner) return inner;
        }
        return passages;
    }

    function mountRenderedChildren(targetEl, sourceEl) {
        if (!targetEl || !sourceEl) return;
        if (typeof targetEl.removeChild === "function" && targetEl.firstChild !== undefined) {
            while (targetEl.firstChild) targetEl.removeChild(targetEl.firstChild);
        } else if (Array.isArray(targetEl.children)) {
            for (const existing of [...targetEl.children]) {
                if (typeof existing.remove === "function") existing.remove();
                else if (typeof targetEl.removeChild === "function") targetEl.removeChild(existing);
            }
        }
        const children = Array.isArray(sourceEl.children) ? [...sourceEl.children] : [...(sourceEl.childNodes || [])];
        for (const child of children) {
            if (typeof targetEl.appendChild === "function") targetEl.appendChild(child);
        }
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
            const seg = segments[i];
            if (!Object.prototype.hasOwnProperty.call(cursor, seg) || !cursor[seg] || typeof cursor[seg] !== "object") {
                cursor[seg] = /^\d+$/.test(segments[i + 1]) ? [] : {};
            }
            cursor = cursor[seg];
        }
        cursor[segments[segments.length - 1]] = cloneFn(value);
    }

    function installTempHook(host, targetPassage, tempWrites, helpers, namespace) {
        if (!tempWrites.length || !host?.document || typeof host?.jQuery !== "function") return null;
        const jq = host.jQuery(host.document);
        const eventName = `:passageinit.${namespace}`;
        const onInit = payload => {
            const currentApis = helpers.resolveHostApis(host);
            const title = payload?.passage?.title || payload?.passage?.name || payload?.title || currentApis.state?.passage;
            if (title !== targetPassage) return;
            if (currentApis.temporary) {
                for (const [tempPath, val] of tempWrites) {
                    setByDotPath(currentApis.temporary, tempPath, val, helpers.cloneValue);
                }
            }
            jq.off(eventName, onInit);
        };
        jq.off(eventName).on(eventName, onInit);
        return () => jq.off(eventName, onInit);
    }

    function installFailClosedGuards(host) {
        if (!host._cePoolPinState) {
            host._cePoolPinState = { activeSession: null };
        }
        const pinState = host._cePoolPinState;
        const { macro } = resolveHelpers(host).resolveHostApis(host);
        const runMacro = typeof macro?.get === "function" ? macro.get("runeventpool") : null;
        if (runMacro && typeof runMacro.handler === "function" && !runMacro.handler._cePoolPinWrapped) {
            const originalHandler = runMacro.handler;
            const wrappedHandler = function cePoolPinRuneventpool(...args) {
                const session = pinState.activeSession;
                if (!session || !session.active) {
                    return originalHandler.apply(this, args);
                }
                const apis = resolveHelpers(host).resolveHostApis(host);
                const pool = Array.isArray(apis.temporary?.eventpool) ? apis.temporary.eventpool : [];
                session.seenRuneventpool = true;
                session.availablePoolIds = collectAvailablePoolIds(pool);
                const match = pool.find(entry => entry && entry.name === session.pinId);

                if (session.probeOnly) {
                    session.matched = Boolean(match);
                    if (apis.variables) delete apis.variables.eventPoolOverride;
                    return undefined;
                }

                if (!match) {
                    session.matched = false;
                    session.aborted = true;
                    if (apis.variables) delete apis.variables.eventPoolOverride;
                    return undefined;
                }

                session.matched = true;
                if (apis.variables) apis.variables.eventPoolOverride = session.pinId;
                const res = originalHandler.apply(this, args);
                if (apis.variables) delete apis.variables.eventPoolOverride;
                return res;
            };
            wrappedHandler._cePoolPinWrapped = true;
            runMacro.handler = wrappedHandler;
        }

        if (typeof host.rollWeightedRandomFromArray === "function" && !host.rollWeightedRandomFromArray._cePoolPinWrapped) {
            const originalRoll = host.rollWeightedRandomFromArray;
            const wrappedRoll = function cePoolPinRollGuard(items, ...rest) {
                const session = pinState.activeSession;
                if (session && session.active && (session.probeOnly || !session.matched)) {
                    session.aborted = true;
                    session.availablePoolIds = collectAvailablePoolIds(items);
                    const apis = resolveHelpers(host).resolveHostApis(host);
                    if (apis.variables) delete apis.variables.eventPoolOverride;
                    return null;
                }
                return originalRoll.call(this, items, ...rest);
            };
            wrappedRoll._cePoolPinWrapped = true;
            host.rollWeightedRandomFromArray = wrappedRoll;
        }
        return pinState;
    }

    function createHandler(defaultHost = {}) {
        return {
            inspect(recipe, context = {}) {
                const host = context.host || defaultHost;
                const helpers = resolveHelpers(host);
                const { story, engine } = helpers.resolveHostApis(host);
                const spec = resolvePoolTrigger(recipe, host);
                const diagnostics = [];

                if (!spec.pinId) {
                    diagnostics.push({ code: "pool-pin-target-missing" });
                }
                if (!spec.containerLabel) {
                    diagnostics.push({ code: "pool-container-missing" });
                } else if (spec.poolPassage) {
                    if (typeof story?.has !== "function") {
                        diagnostics.push({ code: "passage-api-unavailable" });
                    } else if (!story.has(spec.poolPassage)) {
                        diagnostics.push({ code: "pool-container-unavailable", pool: spec.poolPassage });
                    }
                    const canPlay = typeof engine?.play === "function";
                    const canWiki = typeof story?.get === "function" && hasWikifier(host);
                    if (!canPlay && !canWiki) {
                        diagnostics.push({ code: "native-navigation-unavailable" });
                    }
                } else {
                    const widgetKnown = widgetExists(host, spec.poolWidget);
                    const passageKnown = typeof story?.has === "function" && story.has(spec.poolWidget);
                    if (widgetKnown === false && !passageKnown) {
                        diagnostics.push({ code: "pool-container-unavailable", pool: spec.poolWidget });
                    } else if (widgetKnown === null && !passageKnown) {
                        diagnostics.push({ code: "pool-container-unavailable", pool: spec.poolWidget });
                    }
                    if (!hasWikifier(host)) {
                        diagnostics.push({ code: "wikifier-unavailable" });
                    }
                }

                return {
                    ok: diagnostics.length === 0,
                    targetPassage: spec.poolPassage || spec.entryPassage || spec.containerLabel || null,
                    diagnostics,
                };
            },

            execute({ recipe, host: execHost, options = {}, tempWrites = [] }) {
                const host = execHost || defaultHost;
                const helpers = resolveHelpers(host);
                const apis = helpers.resolveHostApis(host);
                const spec = resolvePoolTrigger(recipe, host);
                const pinState = installFailClosedGuards(host);

                if (pinState.activeSession && pinState.activeSession.active) {
                    return { ok: false, reason: "pool-pin-busy" };
                }

                const session = {
                    active: true,
                    probeOnly: false,
                    pinId: spec.pinId,
                    containerLabel: spec.containerLabel,
                    seenRuneventpool: false,
                    matched: false,
                    aborted: false,
                    availablePoolIds: [],
                };
                pinState.activeSession = session;

                const isPassageMode = Boolean(spec.poolPassage)
                    || (!spec.poolWidget && typeof apis.story?.has === "function" && apis.story.has(spec.containerLabel));

                let cleanupTempHook = null;
                try {
                    if (isPassageMode) {
                        const targetPassage = spec.poolPassage || spec.containerLabel;
                        const passageObj = typeof apis.story?.get === "function" ? apis.story.get(targetPassage) : null;
                        const hasPassageText = isNonEmptyString(passageObj?.text);

                        if (hasPassageText && hasWikifier(host) && typeof helpers.captureStateSnapshot === "function") {
                            const preflightSnap = helpers.captureStateSnapshot(host, { includeStorage: false });
                            let probePool = null;
                            try {
                                session.probeOnly = true;
                                if (apis.variables) apis.variables.eventPoolOverride = spec.pinId;
                                if (apis.temporary) {
                                    for (const [tempPath, val] of tempWrites) {
                                        setByDotPath(apis.temporary, tempPath, val, helpers.cloneValue);
                                    }
                                }
                                const probeEl = host?.document?.createElement ? host.document.createElement("div") : null;
                                wikifyText(host, passageObj.text, probeEl);
                                const currentApis = helpers.resolveHostApis(host);
                                probePool = Array.isArray(currentApis.temporary?.eventpool)
                                    ? helpers.cloneValue(currentApis.temporary.eventpool)
                                    : null;
                            } finally {
                                session.probeOnly = false;
                                if (preflightSnap) {
                                    helpers.restoreStateSnapshot(host, preflightSnap, { restoreStorage: false, navigate: false });
                                }
                            }

                            const matchedInProbe = session.matched || (
                                !session.seenRuneventpool
                                && Array.isArray(probePool)
                                && probePool.some(entry => entry && entry.name === spec.pinId)
                            );
                            if (!matchedInProbe) {
                                const availablePoolIds = session.seenRuneventpool
                                    ? session.availablePoolIds
                                    : collectAvailablePoolIds(probePool);
                                if (apis.variables) delete apis.variables.eventPoolOverride;
                                const diagnostic = {
                                    code: "pool-pin-target-absent",
                                    pinId: spec.pinId,
                                    poolPassage: spec.containerLabel,
                                    availablePoolIds,
                                };
                                return {
                                    ok: false,
                                    reason: "pool-pin-target-absent",
                                    diagnostic,
                                    diagnostics: [diagnostic],
                                };
                            }
                            session.seenRuneventpool = false;
                            session.matched = false;
                            session.aborted = false;
                        }

                        cleanupTempHook = installTempHook(host, targetPassage, tempWrites, helpers, "CEStoryPoolPinTemp");

                        if (apis.variables) apis.variables.eventPoolOverride = spec.pinId;
                        const playRes = apis.engine.play(targetPassage);
                        if (playRes === false || (playRes && typeof playRes === "object" && playRes.ok === false)) {
                            return { ok: false, reason: "navigation-rejected", targetPassage };
                        }
                    } else {
                        if (spec.entryPassage && apis.variables) {
                            apis.variables.passage = spec.entryPassage;
                        }
                        if (apis.variables) apis.variables.eventPoolOverride = spec.pinId;
                        const renderEl = host?.document?.createElement ? host.document.createElement("div") : null;
                        const invocation = formatWidgetCall(spec.poolWidget, spec.widgetArgs);
                        wikifyText(host, invocation, renderEl);

                        const currentPool = apis.temporary?.eventpool;
                        const presentInPool = Array.isArray(currentPool)
                            && currentPool.some(entry => entry && entry.name === spec.pinId);
                        if (!session.aborted && (session.matched || (!session.seenRuneventpool && presentInPool))) {
                            const mountTarget = options.container || findPassageMountNode(host?.document);
                            if (mountTarget && renderEl) mountRenderedChildren(mountTarget, renderEl);
                        }
                    }

                    const finalPool = apis.temporary?.eventpool;
                    const fallbackMatch = !session.seenRuneventpool
                        && Array.isArray(finalPool)
                        && finalPool.some(entry => entry && entry.name === spec.pinId);

                    if (session.aborted || (!session.matched && !fallbackMatch)) {
                        const availablePoolIds = session.seenRuneventpool
                            ? session.availablePoolIds
                            : collectAvailablePoolIds(finalPool);
                        const diagnostic = {
                            code: "pool-pin-target-absent",
                            pinId: spec.pinId,
                            poolPassage: spec.containerLabel,
                            availablePoolIds,
                        };
                        return {
                            ok: false,
                            reason: "pool-pin-target-absent",
                            diagnostic,
                            diagnostics: [diagnostic],
                        };
                    }

                    return {
                        ok: true,
                        pinId: spec.pinId,
                        targetPassage: isPassageMode
                            ? (spec.poolPassage || spec.containerLabel)
                            : (spec.entryPassage || spec.containerLabel),
                        availablePoolIds: session.availablePoolIds,
                    };
                } finally {
                    session.active = false;
                    if (pinState.activeSession === session) pinState.activeSession = null;
                    if (cleanupTempHook) cleanupTempHook();
                    const finalApis = helpers.resolveHostApis(host);
                    if (finalApis.variables && Object.prototype.hasOwnProperty.call(finalApis.variables, "eventPoolOverride")) {
                        delete finalApis.variables.eventPoolOverride;
                    }
                }
            },
        };
    }

    return {
        resolvePoolTrigger,
        collectAvailablePoolIds,
        createHandler,
        helpers: Object.freeze({
            isNonEmptyString,
            firstNonEmptyString,
            resolveHelpers,
            resolveWikifier,
            hasWikifier,
            widgetExists,
            formatWidgetCall,
            wikifyText,
            findPassageMountNode,
            mountRenderedChildren,
            setByDotPath,
            installTempHook,
            UNSAFE_WIDGET_CHARS,
        }),
    };
});
