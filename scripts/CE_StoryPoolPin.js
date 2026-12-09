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
    const nodeSchema = typeof require === "function" ? require("./CE_StoryRecipeSchema.js") : null;
    const UNSAFE_WIDGET_CHARS = /[\s()<>`"'${}\[\];=\\\r\n\0]/;
    const WIDGET_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*$/;
    const SAFE_STRING_ARG_LITERAL = /^(?:-?\d+(?:\.\d+)?|true|false|[A-Za-z_][A-Za-z0-9_-]*)$/;
    const UNSAFE_ARRAY_STRING_ARG = /[\u0000-\u001F\u007F<>`()${}\[\];=\\"]/;
    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
    const FORBIDDEN_WIDGET_MACROS = Object.freeze(new Set([
        "script", "run", "set", "unset", "eval", "print", "silently",
        "if", "elseif", "else", "switch", "case", "default",
        "for", "break", "continue", "capture", "include", "goto",
        "link", "linkappend", "linkprepend", "linkreplace", "button", "actions", "choice",
        "timed", "repeat", "stop", "replace", "append", "prepend", "remove", "copy",
        "addclass", "removeclass", "toggleclass", "do", "redo", "done",
        "type", "textbox", "textarea", "checkbox", "radiobutton", "listbox", "cycle", "numberbox",
        "widget", "remember", "forget",
        "cacheaudio", "audio", "masteraudio", "playlist", "createaudiogroup", "createplaylist", "waitforaudio",
        "back", "return",
    ]));
    const canonicalSetByDotPath = (
        nodeSandbox?.setByDotPath
        || (typeof window !== "undefined" ? window.setup?.CEStorySandbox?.helpers?.setByDotPath : null)
    );

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    function firstNonEmptyString(candidates) {
        for (const value of candidates) {
            if (isNonEmptyString(value)) return value.trim();
        }
        return "";
    }

    function firstRawNonEmptyString(candidates) {
        for (const value of candidates) {
            if (isNonEmptyString(value)) return value;
        }
        return "";
    }

    function isValidWidgetName(name) {
        if (typeof name !== "string" || !WIDGET_NAME_PATTERN.test(name)) return false;
        return !FORBIDDEN_WIDGET_MACROS.has(name.toLowerCase());
    }

    function isValidWidgetArgs(widgetArgs) {
        if (widgetArgs === undefined || widgetArgs === null) return true;
        if (Array.isArray(widgetArgs)) {
            return widgetArgs.every(arg => {
                if (typeof arg === "boolean") return true;
                if (typeof arg === "number") return Number.isFinite(arg);
                if (typeof arg === "string") return !UNSAFE_ARRAY_STRING_ARG.test(arg);
                return false;
            });
        }
        if (typeof widgetArgs === "string") {
            if (widgetArgs === "") return true;
            if (widgetArgs === "null" || widgetArgs === "undefined") return false;
            return SAFE_STRING_ARG_LITERAL.test(widgetArgs);
        }
        return false;
    }

    function resolveSchema(host) {
        return host?.setup?.CEStoryRecipeSchema || nodeSchema;
    }

    function fallbackCloneValue(value, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        if (value instanceof RegExp) return new RegExp(value.source, value.flags);
        if (Array.isArray(value)) {
            const copy = [];
            seen.set(value, copy);
            for (const item of value) copy.push(fallbackCloneValue(item, seen));
            return copy;
        }
        const copy = {};
        seen.set(value, copy);
        for (const key of Object.keys(value)) {
            if (FORBIDDEN_SEGMENTS.has(key)) continue;
            copy[key] = fallbackCloneValue(value[key], seen);
        }
        return copy;
    }

    function fallbackSetByDotPath(rootObj, rawPath, value, cloneFn = fallbackCloneValue) {
        if (!rootObj || typeof rootObj !== "object") throw new Error("state root is unavailable");
        if (typeof rawPath !== "string" || !rawPath.trim()) throw new Error("variable path must be a non-empty string");
        const cleanPath = rawPath.trim().replace(/^(V|T)\./, "");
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
        const clone = typeof cloneFn === "function" ? cloneFn : fallbackCloneValue;
        cursor[segments[segments.length - 1]] = fallbackCloneValue(clone(value));
    }

    function resolveHelpers(host) {
        if (host?.setup?.CEStorySandbox?.helpers) return host.setup.CEStorySandbox.helpers;
        if (nodeSandbox) return nodeSandbox;
        return {
            cloneValue: fallbackCloneValue,
            setByDotPath: canonicalSetByDotPath || fallbackSetByDotPath,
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
        const schema = resolveSchema(host);
        const resolved = typeof schema?.resolveTriggerTarget === "function"
            ? schema.resolveTriggerTarget(recipe)
            : null;
        const rawPinPath = Array.isArray(trigger.pinPath)
            ? trigger.pinPath.map(item => (typeof item === "string" ? item.trim() : "")).filter(Boolean)
            : (Array.isArray(resolved?.pinPath) ? resolved.pinPath : []);
        const pinId = rawPinPath.length > 0
            ? rawPinPath[rawPinPath.length - 1]
            : (resolved?.pinId || firstNonEmptyString([
                trigger.pinId,
                trigger.poolEventId,
                trigger.event,
                trigger.target,
                trigger.eventId,
            ]));
        const pinPath = rawPinPath.length > 0 ? rawPinPath : (pinId ? [pinId] : []);
        const { story } = resolveHelpers(host).resolveHostApis(host);
        const explicitPassage = resolved?.poolPassage || firstNonEmptyString([trigger.poolPassage]);
        const rawExplicitWidget = firstRawNonEmptyString([trigger.poolWidget]);
        const explicitWidget = rawExplicitWidget || resolved?.poolWidget || "";
        const rawGenericPool = firstRawNonEmptyString([trigger.pool, trigger.poolName]);
        const genericPool = firstNonEmptyString([trigger.pool, trigger.poolName]);
        const entryPassage = resolved?.entryPassage || firstNonEmptyString([trigger.entryPassage, explicitPassage]);

        let poolPassage = explicitPassage;
        let poolWidget = explicitWidget;
        if (!poolPassage && !poolWidget) {
            if (genericPool) {
                if (typeof story?.has === "function" && story.has(genericPool)) {
                    poolPassage = genericPool;
                } else {
                    poolWidget = rawGenericPool || genericPool;
                }
            } else if (entryPassage) {
                poolPassage = entryPassage;
            }
        }

        const containerLabel = poolPassage || poolWidget || genericPool || entryPassage;
        return {
            pinId,
            pinPath,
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
        if (!isValidWidgetName(widgetName)) {
            throw new Error(`invalid pool widget name: ${widgetName}`);
        }
        if (!isValidWidgetArgs(widgetArgs)) {
            throw new Error(`unsafe widget args for ${widgetName}`);
        }
        if (Array.isArray(widgetArgs) && widgetArgs.length > 0) {
            const formatted = widgetArgs.map(arg => JSON.stringify(arg));
            return `<<${widgetName} ${formatted.join(" ")}>>`;
        }
        if (typeof widgetArgs === "string" && widgetArgs.length > 0) {
            if (/^(?:-?\d+(?:\.\d+)?|true|false)$/.test(widgetArgs)) {
                return `<<${widgetName} ${widgetArgs}>>`;
            }
            return `<<${widgetName} ${JSON.stringify(widgetArgs)}>>`;
        }
        return `<<${widgetName}>>`;
    }

    function collectWikifierRefs(host, primary) {
        const list = [];
        const add = ref => {
            if (!ref || (typeof ref !== "function" && typeof ref !== "object")) return;
            if (!list.includes(ref)) list.push(ref);
        };
        add(primary);
        add(host?.SugarCube?.Wikifier);
        add(host?.Wikifier);
        return list;
    }

    function withRestoredStopWikify(host, primaryWikifier, fn) {
        const refs = collectWikifierRefs(host, primaryWikifier);
        const saved = [];
        for (const ref of refs) {
            const prevStop = ref.stopWikify;
            saved.push({ ref, prevStop });
            try {
                ref.stopWikify = 0;
            } catch (_) { /* ignore non-writable mock */ }
        }
        try {
            return fn();
        } finally {
            for (const { ref, prevStop } of saved) {
                try {
                    ref.stopWikify = prevStop === undefined ? 0 : prevStop;
                } catch (_) { /* ignore non-writable mock */ }
            }
        }
    }

    function wikifyText(host, text, outputEl) {
        const wikifier = resolveWikifier(host);
        if (typeof wikifier === "function") {
            return withRestoredStopWikify(host, wikifier, () => {
                new wikifier(outputEl, text);
                return outputEl;
            });
        }
        if (typeof wikifier?.wikifyEval === "function") {
            return withRestoredStopWikify(host, wikifier, () => {
                const frag = wikifier.wikifyEval(text);
                if (outputEl && frag && typeof outputEl.appendChild === "function") {
                    outputEl.appendChild(frag);
                }
                return outputEl || frag;
            });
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

    function setByDotPathValue(host, rootObj, rawPath, value, cloneFn) {
        const setter = resolveHelpers(host)?.setByDotPath || canonicalSetByDotPath;
        return setter(rootObj, rawPath, value, cloneFn);
    }

    function assignWritable(target, key, value, helpers) {
        if (!target || typeof target !== "object") return false;
        if (typeof helpers?.assignWritableProperty === "function") {
            return helpers.assignWritableProperty(target, key, value);
        }
        let cursor = target;
        let desc = null;
        while (cursor && !desc) {
            desc = Object.getOwnPropertyDescriptor(cursor, key) || null;
            cursor = Object.getPrototypeOf(cursor);
        }
        if (desc && !desc.set && (!("value" in desc) || !desc.writable)) return false;
        try {
            target[key] = value;
            return true;
        } catch (_err) {
            return false;
        }
    }

    function bindPassageContext(apis, passageTitle, helpers) {
        if (!isNonEmptyString(passageTitle)) return;
        const title = passageTitle.trim();
        if (apis?.variables) apis.variables.passage = title;
        assignWritable(apis?.state?.active, "title", title, helpers);
        assignWritable(apis?.state, "passage", title, helpers);
    }

    function clearObjectKeys(obj) {
        if (!obj || typeof obj !== "object") return;
        for (const key of Object.keys(obj)) {
            delete obj[key];
        }
    }

    function resetTemporaryState(host, tempWrites = [], helpers = resolveHelpers(host)) {
        const apis = helpers.resolveHostApis(host);
        if (apis.temporary && typeof apis.temporary === "object") {
            clearObjectKeys(apis.temporary);
            for (const [tempPath, val] of tempWrites) {
                setByDotPathValue(host, apis.temporary, tempPath, val, helpers.cloneValue);
            }
        }
        if (host?.T && typeof host.T === "object" && host.T !== apis.temporary) {
            clearObjectKeys(host.T);
            for (const [tempPath, val] of tempWrites) {
                setByDotPathValue(host, host.T, tempPath, val, helpers.cloneValue);
            }
        }
    }

    function currentPassageTitle(apis) {
        return apis?.state?.active?.title ?? apis?.state?.passage ?? apis?.variables?.passage ?? null;
    }

    function trackSelfNavigation(host, apis) {
        const startTitle = currentPassageTitle(apis);
        let navigated = false;
        const restores = [];
        const engines = new Set([host?.Engine, host?.SugarCube?.Engine, apis?.engine].filter(Boolean));
        for (const engineObj of engines) {
            for (const method of ["play", "show", "goto"]) {
                if (typeof engineObj[method] !== "function") continue;
                const orig = engineObj[method];
                try {
                    engineObj[method] = function ceTrackedEngineNav(...args) {
                        navigated = true;
                        return orig.apply(this, args);
                    };
                    restores.push(() => { engineObj[method] = orig; });
                } catch (_err) {
                    // Skip non-writable engine method cleanly.
                }
            }
        }
        return {
            didNavigate() {
                return navigated || currentPassageTitle(apis) !== startTitle;
            },
            restore() {
                while (restores.length > 0) restores.pop()();
            },
        };
    }

    function wrapTargetMethod(wrappedMap, target, key, wrapperFactory, restores) {
        if (!target || (typeof target !== "object" && typeof target !== "function")) return;
        if (typeof target[key] !== "function") return;
        let seenKeys = wrappedMap.get(target);
        if (!seenKeys) {
            seenKeys = new Set();
            wrappedMap.set(target, seenKeys);
        }
        if (seenKeys.has(key)) return;
        const orig = target[key];
        const hadOwn = Object.prototype.hasOwnProperty.call(target, key);
        try {
            target[key] = wrapperFactory(orig);
            seenKeys.add(key);
            restores.push(() => {
                if (hadOwn) target[key] = orig;
                else delete target[key];
            });
        } catch (_err) {
            // Skip non-writable host properties safely.
        }
    }

    function installPreflightProbeGuards(host, apis, session) {
        const wrappedMap = new Map();
        const restores = [];

        const engines = [host?.Engine, host?.SugarCube?.Engine, apis?.engine];
        for (const engineObj of engines) {
            for (const method of ["play", "show", "goto"]) {
                wrapTargetMethod(wrappedMap, engineObj, method, () => function ceProbeRedirectBlock(target) {
                    if (session.probeOnly) {
                        session.probeRedirected = isNonEmptyString(target) ? target.trim() : true;
                        return false;
                    }
                    return undefined;
                }, restores);
            }
        }

        const timeObjs = [host?.Time, host?.SugarCube?.Time];
        for (const timeObj of timeObjs) {
            for (const method of ["pass", "set", "setDate", "setTime", "addMinutes", "addHours", "addDays"]) {
                wrapTargetMethod(wrappedMap, timeObj, method, orig => function ceProbeTimeBlock(...args) {
                    if (session.probeOnly) return undefined;
                    return orig.apply(this, args);
                }, restores);
            }
        }

        const featTargets = [host, host?.SugarCube, host?.setup];
        for (const target of featTargets) {
            for (const method of ["earnFeat", "displayFeat", "updateFeats", "earnHourlyFeats", "unlockAllFeats", "resetAllFeats", "toggleFeat"]) {
                wrapTargetMethod(wrappedMap, target, method, orig => function ceProbeFeatBlock(...args) {
                    if (session.probeOnly) return false;
                    return orig.apply(this, args);
                }, restores);
            }
        }

        if (typeof apis?.macro?.get === "function") {
            for (const macroName of ["pass", "advancetime", "earnFeat", "feat"]) {
                const def = apis.macro.get(macroName);
                wrapTargetMethod(wrappedMap, def, "handler", orig => function ceProbeMacroBlock(...args) {
                    if (session.probeOnly) return undefined;
                    return orig.apply(this, args);
                }, restores);
            }
            for (const navMacro of ["goto", "back", "return"]) {
                const def = apis.macro.get(navMacro);
                wrapTargetMethod(wrappedMap, def, "handler", orig => function ceProbeMacroRedirect(target, ...rest) {
                    if (session.probeOnly) {
                        session.probeRedirected = isNonEmptyString(target) ? target.trim() : true;
                        return undefined;
                    }
                    return orig.call(this, target, ...rest);
                }, restores);
            }
        }

        const storages = [...new Set([apis?.storage, host?.localStorage, host?.SugarCube?.localStorage].filter(Boolean))];
        for (const storage of storages) {
            let hadDolFeats = false;
            let savedDolFeats = null;
            try {
                if (typeof storage.getItem === "function") {
                    savedDolFeats = storage.getItem("dolFeats");
                    hadDolFeats = savedDolFeats !== null;
                }
            } catch (_err) {
                continue;
            }
            wrapTargetMethod(wrappedMap, storage, "setItem", orig => function ceProbeStorageSet(key, val, ...rest) {
                if (session.probeOnly && key === "dolFeats") return undefined;
                return orig.call(this, key, val, ...rest);
            }, restores);
            wrapTargetMethod(wrappedMap, storage, "removeItem", orig => function ceProbeStorageRemove(key, ...rest) {
                if (session.probeOnly && key === "dolFeats") return undefined;
                return orig.call(this, key, ...rest);
            }, restores);
            restores.push(() => {
                try {
                    if (typeof storage.getItem === "function" && storage.getItem("dolFeats") !== savedDolFeats) {
                        if (hadDolFeats && typeof storage.setItem === "function") storage.setItem("dolFeats", savedDolFeats);
                        else if (!hadDolFeats && typeof storage.removeItem === "function") storage.removeItem("dolFeats");
                    }
                } catch (_err) {
                    // Ignore inaccessible storage during cleanup.
                }
            });
        }

        return () => {
            while (restores.length > 0) restores.pop()();
        };
    }

    function installTempHook(host, targetPassage, tempWrites, helpers, namespace) {
        if (!tempWrites.length) return null;
        const hookInstaller = helpers?.installOneShotPassageInitHook || nodeSandbox?.installOneShotPassageInitHook;
        if (typeof hookInstaller !== "function") return null;
        return hookInstaller(host, targetPassage, currentApis => {
            if (!currentApis.temporary) return;
            for (const [tempPath, val] of tempWrites) {
                setByDotPathValue(host, currentApis.temporary, tempPath, val, helpers.cloneValue);
            }
        }, namespace);
    }

    function installPrngPullHook(host, targetPassage, prngPull, helpers, namespace) {
        if (!Number.isInteger(prngPull)) return null;
        const hookInstaller = helpers?.installOneShotPassageInitHook || nodeSandbox?.installOneShotPassageInitHook;
        if (typeof hookInstaller !== "function") return null;
        return hookInstaller(host, targetPassage, () => {
            setPrngPull(host, prngPull);
        }, namespace);
    }

    const RNG_PROBE_PROFILES = Object.freeze([null, 0.02, 0.15, 0.35, 0.55, 0.78, 0.96]);
    const PRNG_PEEK_BUCKETS = Object.freeze([
        [0, 0.04],
        [0.04, 0.085],
        [0.085, 0.18],
        [0.18, 0.24],
        [0.24, 0.40],
        [0.40, 0.60],
        [0.60, 0.76],
        [0.76, 0.91],
        [0.91, 0.96],
        [0.96, 1.0],
    ]);

    function resolveActivePrng(host) {
        const candidates = [host?.State?.prng, host?.SugarCube?.State?.prng];
        for (const prng of candidates) {
            if (!prng || typeof prng !== "object") continue;
            const enabled = typeof prng.isEnabled !== "function" || prng.isEnabled() === true;
            if (enabled && Number.isInteger(prng.pull)) return prng;
        }
        return null;
    }

    function setPrngPull(host, pullVal) {
        if (!Number.isInteger(pullVal)) return false;
        const prng = resolveActivePrng(host);
        if (!prng) return false;
        try {
            prng.pull = pullVal;
            return true;
        } catch (_err) {
            return false;
        }
    }

    function buildPrngPullProfiles(host, includeBasePull = false) {
        const prng = resolveActivePrng(host);
        if (!prng) return [];
        const basePull = prng.pull;
        const pulls = [];
        const seen = new Set();
        const addPull = value => {
            if (!Number.isInteger(value) || value < 0 || seen.has(value)) return;
            seen.add(value);
            pulls.push({ prngPull: value });
        };
        if (includeBasePull) addPull(basePull);
        if (typeof prng.peek === "function") {
            try {
                const ahead = prng.peek(120);
                if (Array.isArray(ahead)) {
                    for (const [lo, hi] of PRNG_PEEK_BUCKETS) {
                        const idx = ahead.findIndex(v => typeof v === "number" && v >= lo && v < hi);
                        if (idx >= 0) {
                            addPull(basePull + idx);
                            addPull(basePull + idx - 1);
                        }
                    }
                    // Include a few joint two-call threshold candidates (e.g. <0.25 followed by >=0.75 or <0.25).
                    const pairIdxHigh = ahead.findIndex((v, i) => i < ahead.length - 1 && v < 0.25 && ahead[i + 1] >= 0.75);
                    if (pairIdxHigh >= 0) {
                        addPull(basePull + pairIdxHigh);
                        addPull(basePull + pairIdxHigh - 1);
                    }
                    const pairIdxLow = ahead.findIndex((v, i) => i < ahead.length - 1 && v < 0.25 && ahead[i + 1] < 0.25);
                    if (pairIdxLow >= 0) {
                        addPull(basePull + pairIdxLow);
                        addPull(basePull + pairIdxLow - 1);
                    }
                }
            } catch (_err) {
                // Fall back to sequential pulls when peek() throws.
            }
        }
        for (let offset = 1; offset <= 32; offset += 1) {
            addPull(basePull + offset);
        }
        return pulls.slice(0, 48);
    }

    function patchPropertyTemporarily(target, key, replacement, restores) {
        if (!target || (typeof target !== "object" && typeof target !== "function")) return;
        const desc = Object.getOwnPropertyDescriptor(target, key);
        if (desc && (desc.get || desc.set)) return;
        if (desc && desc.writable === false && desc.configurable === false) return;
        if (typeof target[key] !== "function") return;
        const orig = target[key];
        const hadOwn = Boolean(desc);
        try {
            if (desc && desc.writable === false && desc.configurable) {
                Object.defineProperty(target, key, { value: replacement, writable: true, configurable: true, enumerable: desc.enumerable });
                restores.push(() => { Object.defineProperty(target, key, desc); });
            } else {
                target[key] = replacement;
                restores.push(() => {
                    if (hadOwn) target[key] = orig;
                    else delete target[key];
                });
            }
        } catch (_err) {
            // Skip non-writable host RNG handles cleanly.
        }
    }

    function wrapRngObserver(target, key, onCall, restores) {
        if (!target || (typeof target !== "object" && typeof target !== "function")) return;
        if (typeof target[key] !== "function") return;
        const orig = target[key];
        patchPropertyTemporarily(target, key, function ceObservedRng(...args) {
            onCall();
            return orig.apply(this, args);
        }, restores);
    }

    function collectRngHosts(host) {
        return {
            mathHolder: globalThis.Math,
            stateObjs: [...new Set([host?.State, host?.SugarCube?.State].filter(Boolean))],
            globalTargets: [...new Set([host, host?.SugarCube].filter(Boolean))],
            macroApis: [...new Set([host?.Macro, host?.SugarCube?.Macro].filter(Boolean))],
        };
    }

    function withDeterministicRng(host, fixedRoll, fn, onRngCall) {
        const isPullProfile = Boolean(fixedRoll && typeof fixedRoll === "object" && Number.isInteger(fixedRoll.prngPull));
        const useFixed = !isPullProfile && fixedRoll !== null && fixedRoll !== undefined;
        const activePrng = resolveActivePrng(host);
        if (!useFixed && !isPullProfile && typeof onRngCall !== "function") return fn();
        const notify = typeof onRngCall === "function" ? onRngCall : () => {};
        const clamped = useFixed ? Math.max(0, Math.min(0.9999999, Number(fixedRoll))) : 0;
        const restores = [];
        const fixedRandom = () => {
            notify();
            return clamped;
        };
        const fixedIntRandom = (min, max) => {
            notify();
            let lo = 0;
            let hi = Number(min);
            if (max !== undefined) {
                lo = Number(min);
                hi = Number(max);
            }
            if (!Number.isFinite(lo) || !Number.isFinite(hi)) return 0;
            if (lo > hi) [lo, hi] = [hi, lo];
            const val = lo + Math.floor(clamped * (hi - lo + 1));
            return Math.max(lo, Math.min(hi, val));
        };
        const fixedFloatRandom = (min, max) => {
            notify();
            if (max === undefined) return clamped * Number(min || 1);
            const lo = Number(min);
            const hi = Number(max);
            return lo + (clamped * (hi - lo));
        };

        const { mathHolder, stateObjs, globalTargets, macroApis } = collectRngHosts(host);
        if (useFixed) {
            if (mathHolder && typeof mathHolder.random === "function") {
                patchPropertyTemporarily(mathHolder, "random", fixedRandom, restores);
            }
            if (host?.Math && host.Math !== mathHolder && typeof host.Math.random === "function") {
                patchPropertyTemporarily(host.Math, "random", fixedRandom, restores);
            }
            for (const stateObj of stateObjs) {
                patchPropertyTemporarily(stateObj, "random", fixedRandom, restores);
                if (stateObj.prng) patchPropertyTemporarily(stateObj.prng, "random", fixedRandom, restores);
            }
            for (const targetObj of globalTargets) {
                patchPropertyTemporarily(targetObj, "random", fixedIntRandom, restores);
                patchPropertyTemporarily(targetObj, "randomFloat", fixedFloatRandom, restores);
            }
        } else {
            if (mathHolder && typeof mathHolder.random === "function") {
                wrapRngObserver(mathHolder, "random", notify, restores);
            }
            if (host?.Math && host.Math !== mathHolder && typeof host.Math.random === "function") {
                wrapRngObserver(host.Math, "random", notify, restores);
            }
            for (const stateObj of stateObjs) {
                wrapRngObserver(stateObj, "random", notify, restores);
                if (stateObj.prng) wrapRngObserver(stateObj.prng, "random", notify, restores);
            }
            for (const targetObj of globalTargets) {
                wrapRngObserver(targetObj, "random", notify, restores);
                wrapRngObserver(targetObj, "randomFloat", notify, restores);
            }
        }
        const seenRngDefs = new Set();
        for (const macroApi of macroApis) {
            const rngDef = typeof macroApi.get === "function" ? macroApi.get("rng") : null;
            if (!rngDef || typeof rngDef.handler !== "function" || seenRngDefs.has(rngDef)) continue;
            seenRngDefs.add(rngDef);
            if (useFixed) {
                const origHandler = rngDef.handler;
                patchPropertyTemporarily(rngDef, "handler", function ceFixedRngMacro(...args) {
                    const apis = resolveHelpers(host).resolveHostApis(host);
                    const vars = apis.variables || host?.V;
                    if (vars && typeof vars.rngOverride === "number" && vars.debug) {
                        notify();
                        vars.rng = vars.rngOverride;
                        return vars.rngOverride;
                    }
                    const macroArgs = Array.isArray(this?.args) ? this.args : args;
                    let min = 1;
                    let max = 100;
                    if (macroArgs.length === 2) {
                        [min, max] = macroArgs;
                    } else if (macroArgs.length === 1) {
                        max = macroArgs[0];
                    }
                    if (typeof min === "number" && typeof max === "number") {
                        const rolled = fixedIntRandom(min, max);
                        if (vars) vars.rng = rolled;
                        return rolled;
                    }
                    notify();
                    return origHandler.apply(this, args);
                }, restores);
            } else {
                wrapRngObserver(rngDef, "handler", notify, restores);
            }
        }

        const expectedStartPull = isPullProfile
            ? fixedRoll.prngPull
            : (activePrng ? activePrng.pull : null);
        if (isPullProfile) {
            setPrngPull(host, fixedRoll.prngPull);
        }

        try {
            return fn();
        } finally {
            const afterPrng = resolveActivePrng(host);
            if (expectedStartPull !== null && afterPrng && afterPrng.pull !== expectedStartPull) {
                notify();
            }
            while (restores.length > 0) restores.pop()();
        }
    }

    function installFailClosedGuards(host) {
        if (!host._cePoolPinState) {
            host._cePoolPinState = { activeSession: null };
        }
        const pinState = host._cePoolPinState;
        const { macro } = resolveHelpers(host).resolveHostApis(host);
        const runMacro = typeof macro?.get === "function" ? macro.get("runeventpool") : null;
        pinState.hasRuneventpoolMacro = Boolean(runMacro && typeof runMacro.handler === "function");
        if (runMacro && typeof runMacro.handler === "function" && !runMacro.handler._cePoolPinWrapped) {
            const originalHandler = runMacro.handler;
            const wrappedHandler = function cePoolPinRuneventpool(...args) {
                const session = pinState.activeSession;
                if (!session || !session.active) {
                    return originalHandler.apply(this, args);
                }
                session.inRuneventpoolDepth = (session.inRuneventpoolDepth || 0) + 1;
                try {
                    const apis = resolveHelpers(host).resolveHostApis(host);
                    const pool = Array.isArray(apis.temporary?.eventpool) ? apis.temporary.eventpool : [];
                    session.seenRuneventpool = true;
                    session.availablePoolIds = collectAvailablePoolIds(pool);
                    const pathList = Array.isArray(session.pinPath) && session.pinPath.length > 0
                        ? session.pinPath
                        : (session.pinId ? [session.pinId] : []);
                    const stepIndex = Number.isInteger(session.pinIndex) ? session.pinIndex : 0;
                    const expectedPin = pathList[stepIndex] || session.pinId;
                    const isFinalStep = stepIndex >= Math.max(0, pathList.length - 1);
                    const match = pool.find(entry => entry && entry.name === expectedPin);

                    if (!match) {
                        session.matched = false;
                        if (!session.probeOnly) session.aborted = true;
                        if (apis.variables) delete apis.variables.eventPoolOverride;
                        return undefined;
                    }

                    if (!isFinalStep) {
                        session.pinIndex = stepIndex + 1;
                        if (apis.variables) apis.variables.eventPoolOverride = expectedPin;
                        try {
                            return originalHandler.apply(this, args);
                        } finally {
                            if (apis.variables && apis.variables.eventPoolOverride === expectedPin) {
                                delete apis.variables.eventPoolOverride;
                            }
                        }
                    }

                    if (session.probeOnly) {
                        session.matched = true;
                        if (apis.variables) delete apis.variables.eventPoolOverride;
                        return undefined;
                    }

                    session.matched = true;
                    session.active = false;
                    if (pinState.activeSession === session) pinState.activeSession = null;
                    if (apis.variables) apis.variables.eventPoolOverride = expectedPin;
                    try {
                        return originalHandler.apply(this, args);
                    } finally {
                        if (apis.variables && apis.variables.eventPoolOverride === expectedPin) {
                            delete apis.variables.eventPoolOverride;
                        }
                    }
                } finally {
                    session.inRuneventpoolDepth = Math.max(0, (session.inRuneventpoolDepth || 1) - 1);
                }
            };
            wrappedHandler._cePoolPinWrapped = true;
            runMacro.handler = wrappedHandler;
        }

        if (typeof host.rollWeightedRandomFromArray === "function" && !host.rollWeightedRandomFromArray._cePoolPinWrapped) {
            const originalRoll = host.rollWeightedRandomFromArray;
            const wrappedRoll = function cePoolPinRollGuard(items, ...rest) {
                const session = pinState.activeSession;
                if (session && session.active && (session.probeOnly || !session.matched)) {
                    const apis = resolveHelpers(host).resolveHostApis(host);
                    const inPoolScope = session.hasRuneventpoolMacro
                        ? session.inRuneventpoolDepth > 0
                        : (!Array.isArray(apis.temporary?.eventpool) || items === apis.temporary.eventpool);
                    if (inPoolScope) {
                        session.aborted = true;
                        session.availablePoolIds = collectAvailablePoolIds(items);
                        if (apis.variables) delete apis.variables.eventPoolOverride;
                        return null;
                    }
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
                    if (typeof engine?.play !== "function") {
                        diagnostics.push({ code: "native-navigation-unavailable" });
                    }
                } else {
                    if (!isValidWidgetName(spec.poolWidget)) {
                        diagnostics.push({ code: "invalid-widget-name", widget: spec.poolWidget });
                    } else {
                        const widgetKnown = widgetExists(host, spec.poolWidget);
                        const passageKnown = typeof story?.has === "function" && story.has(spec.poolWidget);
                        if (widgetKnown === null) {
                            diagnostics.push({ code: "macro-api-unavailable", widget: spec.poolWidget });
                        } else if (widgetKnown === false && !passageKnown) {
                            diagnostics.push({ code: "pool-container-unavailable", pool: spec.poolWidget });
                        }
                    }
                    if (!isValidWidgetArgs(spec.widgetArgs)) {
                        diagnostics.push({ code: "invalid-widget-args", widget: spec.poolWidget });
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
                    hasRuneventpoolMacro: pinState.hasRuneventpoolMacro === true,
                    inRuneventpoolDepth: 0,
                    pinId: spec.pinId,
                    pinPath: spec.pinPath,
                    pinIndex: 0,
                    containerLabel: spec.containerLabel,
                    seenRuneventpool: false,
                    matched: false,
                    aborted: false,
                    availablePoolIds: [],
                };
                pinState.activeSession = session;

                const isPassageMode = Boolean(spec.poolPassage)
                    || (!spec.poolWidget && typeof apis.story?.has === "function" && apis.story.has(spec.containerLabel));

                function probeProfilesForPin(probeText, contextPassage, profiles) {
                    const textHasRunEventPool = /<<\s*runeventpool\b/i.test(String(probeText || ""));
                    let matchedProfile;
                    let found = false;
                    let nullFallback = false;
                    let anyRngUsed = false;
                    let bestAvailablePoolIds = [];
                    let lastRedirectedTo = null;
                    const runCandidateProbe = profile => {
                        const preflightSnap = helpers.captureStateSnapshot(host, { includeStorage: false });
                        let probePool = null;
                        let rngUsed = false;
                        const cleanupProbeGuards = installPreflightProbeGuards(host, apis, session);
                        try {
                            session.active = true;
                            session.probeOnly = true;
                            session.pinIndex = 0;
                            session.seenRuneventpool = false;
                            session.matched = false;
                            session.aborted = false;
                            session.availablePoolIds = [];
                            session.probeRedirected = null;
                            bindPassageContext(apis, contextPassage, helpers);
                            if (apis.variables) apis.variables.eventPoolOverride = session.pinPath[0] || spec.pinId;
                            resetTemporaryState(host, tempWrites, helpers);
                            const probeEl = host?.document?.createElement ? host.document.createElement("div") : null;
                            withDeterministicRng(host, profile, () => {
                                wikifyText(host, probeText, probeEl);
                            }, () => { rngUsed = true; });
                            const currentApis = helpers.resolveHostApis(host);
                            probePool = Array.isArray(currentApis.temporary?.eventpool)
                                ? helpers.cloneValue(currentApis.temporary.eventpool)
                                : null;
                        } finally {
                            session.probeOnly = false;
                            cleanupProbeGuards();
                            if (preflightSnap) {
                                helpers.restoreStateSnapshot(host, preflightSnap, { restoreStorage: false, navigate: false });
                            }
                        }

                        const matchedInProbe = !session.probeRedirected && (session.matched || (
                            !textHasRunEventPool
                            && !session.seenRuneventpool
                            && Array.isArray(probePool)
                            && probePool.some(entry => entry && entry.name === spec.pinId)
                        ));
                        const avail = session.seenRuneventpool
                            ? session.availablePoolIds
                            : collectAvailablePoolIds(probePool);
                        if (avail.length > bestAvailablePoolIds.length) {
                            bestAvailablePoolIds = avail;
                        }
                        if (session.probeRedirected) {
                            lastRedirectedTo = session.probeRedirected;
                        }
                        return { matchedInProbe, rngUsed };
                    };

                    for (const profile of profiles) {
                        const { matchedInProbe, rngUsed } = runCandidateProbe(profile);
                        if (rngUsed) anyRngUsed = true;
                        if (matchedInProbe) {
                            if (profile === null && rngUsed) {
                                nullFallback = true;
                            } else {
                                matchedProfile = profile;
                                found = true;
                                break;
                            }
                        }
                        if (profile === null && !rngUsed) {
                            break;
                        }
                    }

                    if (!found && anyRngUsed && resolveActivePrng(host)) {
                        const pullProfiles = buildPrngPullProfiles(host, nullFallback);
                        for (const pullProfile of pullProfiles) {
                            const { matchedInProbe } = runCandidateProbe(pullProfile);
                            if (matchedInProbe) {
                                matchedProfile = pullProfile;
                                found = true;
                                break;
                            }
                        }
                    }

                    if (!found && nullFallback) {
                        found = true;
                        matchedProfile = null;
                    }
                    return { found, matchedProfile, bestAvailablePoolIds, lastRedirectedTo };
                }

                function resetSessionForExecution() {
                    session.active = true;
                    session.probeOnly = false;
                    session.pinIndex = 0;
                    session.seenRuneventpool = false;
                    session.matched = false;
                    session.aborted = false;
                    session.availablePoolIds = [];
                    session.probeRedirected = null;
                    pinState.activeSession = session;
                }

                function appendContinueLinkIfMissing(renderEl) {
                    if (!renderEl || typeof apis.story?.has !== "function" || typeof renderEl.querySelectorAll !== "function") return;
                    const hasText = String(renderEl.textContent || "").trim().length > 0;
                    if (hasText && renderEl.querySelectorAll("a").length === 0) {
                        const continuePassage = (spec.entryPassage && apis.story.has(spec.entryPassage))
                            ? spec.entryPassage
                            : (apis.story.has("Bedroom") ? "Bedroom" : null);
                        if (continuePassage) {
                            wikifyText(host, `<br><br><<link "继续" ${JSON.stringify(continuePassage)}>><</link>>`, renderEl);
                        }
                    }
                }

                function buildAbsentDiagnostic(availablePoolIds, redirectedTo) {
                    const diagnostic = {
                        code: "pool-pin-target-absent",
                        pinId: spec.pinId,
                        poolPassage: spec.containerLabel,
                        availablePoolIds,
                    };
                    if (redirectedTo) diagnostic.redirectedTo = redirectedTo;
                    return {
                        ok: false,
                        reason: "pool-pin-target-absent",
                        diagnostic,
                        diagnostics: [diagnostic],
                    };
                }

                let cleanupTempHook = null;
                let cleanupPrngHook = null;
                let selectedRngProfile = null;
                try {
                    if (isPassageMode) {
                        const targetPassage = spec.poolPassage || spec.containerLabel;
                        const passageObj = typeof apis.story?.get === "function" ? apis.story.get(targetPassage) : null;
                        const probeText = isNonEmptyString(passageObj?.text) ? passageObj.text : "";
                        const canPreflightProbe = Boolean(
                            probeText
                            && hasWikifier(host)
                            && typeof helpers.captureStateSnapshot === "function"
                        );

                        if (canPreflightProbe) {
                            const probeRes = probeProfilesForPin(probeText, targetPassage, RNG_PROBE_PROFILES);
                            if (!probeRes.found) {
                                const finalApis = helpers.resolveHostApis(host);
                                if (finalApis.variables) delete finalApis.variables.eventPoolOverride;
                                return buildAbsentDiagnostic(probeRes.bestAvailablePoolIds, probeRes.lastRedirectedTo);
                            }
                            selectedRngProfile = probeRes.matchedProfile;
                            resetSessionForExecution();
                        }

                        cleanupTempHook = installTempHook(host, targetPassage, tempWrites, helpers, "CEStoryPoolPinTemp");
                        if (selectedRngProfile && typeof selectedRngProfile === "object" && Number.isInteger(selectedRngProfile.prngPull)) {
                            cleanupPrngHook = installPrngPullHook(
                                host,
                                targetPassage,
                                selectedRngProfile.prngPull,
                                helpers,
                                "CEStoryPoolPinPrng"
                            );
                        }
                        resetTemporaryState(host, tempWrites, helpers);

                        if (apis.variables) apis.variables.eventPoolOverride = session.pinPath[0] || spec.pinId;
                        const playRes = withDeterministicRng(host, selectedRngProfile, () => apis.engine.play(targetPassage));
                        if (playRes === false || (playRes && typeof playRes === "object" && playRes.ok === false)) {
                            return { ok: false, reason: "navigation-rejected", targetPassage };
                        }
                    } else {
                        const invocation = formatWidgetCall(spec.poolWidget, spec.widgetArgs);
                        const canRestoreWidgetSnap = typeof helpers.captureStateSnapshot === "function";
                        const widgetSnap = canRestoreWidgetSnap
                            ? helpers.captureStateSnapshot(host, { includeStorage: false })
                            : null;

                        const runWidgetOnce = rngProfile => {
                            resetSessionForExecution();
                            bindPassageContext(apis, spec.entryPassage, helpers);
                            resetTemporaryState(host, tempWrites, helpers);
                            if (apis.variables) apis.variables.eventPoolOverride = session.pinPath[0] || spec.pinId;
                            const renderEl = host?.document?.createElement ? host.document.createElement("div") : null;
                            const navTracker = trackSelfNavigation(host, apis);
                            let rngUsed = false;
                            try {
                                withDeterministicRng(host, rngProfile, () => {
                                    wikifyText(host, invocation, renderEl);
                                }, () => { rngUsed = true; });
                            } finally {
                                navTracker.restore();
                            }
                            const currentPool = apis.temporary?.eventpool;
                            const fallbackMatch = !session.seenRuneventpool
                                && Array.isArray(currentPool)
                                && currentPool.some(entry => entry && entry.name === spec.pinId);
                            const succeeded = !session.aborted && (session.matched || fallbackMatch);
                            const availablePoolIds = session.seenRuneventpool
                                ? session.availablePoolIds
                                : collectAvailablePoolIds(currentPool);
                            return { renderEl, navTracker, rngUsed, succeeded, availablePoolIds };
                        };

                        let attempt = runWidgetOnce(null);
                        if (!attempt.succeeded && widgetSnap) {
                            helpers.restoreStateSnapshot(host, widgetSnap, { restoreStorage: false, navigate: false });
                            if (attempt.rngUsed && hasWikifier(host)) {
                                const probeRes = probeProfilesForPin(
                                    invocation,
                                    spec.entryPassage,
                                    RNG_PROBE_PROFILES.filter(p => p !== null)
                                );
                                if (probeRes.found) {
                                    selectedRngProfile = probeRes.matchedProfile;
                                    attempt = runWidgetOnce(selectedRngProfile);
                                } else {
                                    const finalApis = helpers.resolveHostApis(host);
                                    if (finalApis.variables) delete finalApis.variables.eventPoolOverride;
                                    const bestIds = probeRes.bestAvailablePoolIds.length > attempt.availablePoolIds.length
                                        ? probeRes.bestAvailablePoolIds
                                        : attempt.availablePoolIds;
                                    return buildAbsentDiagnostic(bestIds, probeRes.lastRedirectedTo);
                                }
                            } else {
                                const finalApis = helpers.resolveHostApis(host);
                                if (finalApis.variables) delete finalApis.variables.eventPoolOverride;
                                return buildAbsentDiagnostic(attempt.availablePoolIds, null);
                            }
                        }

                        if (attempt.succeeded && !attempt.navTracker.didNavigate()) {
                            appendContinueLinkIfMissing(attempt.renderEl);
                            const mountTarget = options.container || findPassageMountNode(host?.document);
                            if (mountTarget && attempt.renderEl) mountRenderedChildren(mountTarget, attempt.renderEl);
                        }
                    }

                    const postExecApis = helpers.resolveHostApis(host);
                    const finalPool = postExecApis.temporary?.eventpool;
                    const fallbackMatch = !session.seenRuneventpool
                        && Array.isArray(finalPool)
                        && finalPool.some(entry => entry && entry.name === spec.pinId);

                    if (session.aborted || (!session.matched && !fallbackMatch)) {
                        const availablePoolIds = session.seenRuneventpool
                            ? session.availablePoolIds
                            : collectAvailablePoolIds(finalPool);
                        return buildAbsentDiagnostic(availablePoolIds, null);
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
                    if (cleanupPrngHook) cleanupPrngHook();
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
            firstRawNonEmptyString,
            isValidWidgetName,
            isValidWidgetArgs,
            resolveHelpers,
            resolveWikifier,
            hasWikifier,
            widgetExists,
            formatWidgetCall,
            wikifyText,
            findPassageMountNode,
            mountRenderedChildren,
            setByDotPath: canonicalSetByDotPath || fallbackSetByDotPath,
            bindPassageContext,
            resetTemporaryState,
            trackSelfNavigation,
            installTempHook,
            withDeterministicRng,
            resolveActivePrng,
            buildPrngPullProfiles,
            UNSAFE_WIDGET_CHARS,
            WIDGET_NAME_PATTERN,
            FORBIDDEN_WIDGET_MACROS,
        }),
    };
});
