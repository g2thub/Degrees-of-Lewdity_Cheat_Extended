/** Independent CE Scene Sandbox with atomic snapshot/restore, feat suppression, save warning, and collapsible bar. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (!installed) {
                const setup = target.setup;
                if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
                if (!Object.isExtensible(setup)) return false;
                setup.CEStorySandbox = pluginApi.createSandbox(target);
                installed = true;
            }
            pluginApi.installHostWeatherGuards?.(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") {
            if (target.document && typeof target.jQuery === "function") {
                target.jQuery(target.document).one(":storyready.CEStorySandboxWeather", () => {
                    pluginApi.installHostWeatherGuards?.(target);
                });
            }
            return installed;
        }
        const namespace = ".CEStorySandboxRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const BAR_ID = "CE-story-sandbox-bar";
    const BAR_STYLE_ID = "CE-story-sandbox-style";
    const DOL_FEATS_KEY = "dolFeats";
    const FORBIDDEN_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);
    const DAYSTATE_DEFAULT_HOURS = Object.freeze({
        dawn: 7,
        day: 12,
        dusk: 19,
        night: 22,
    });
    const SAVE_WARNING_TEXT = "沙盒试玩中：当前处于隔离试玩状态，请勿直接覆盖正常存档；如需保留状态请先执行「解除沙盒并保留当前状态」，否则请点击「退出并还原原档」。";
    const BAR_CSS_TEXT = [
        ".CE-story-sandbox-bar { position: fixed; top: 8px; left: 50%; transform: translateX(-50%); z-index: 10050; min-width: 320px; max-width: min(92vw, 720px); padding: 8px 12px; border: 2px solid #d8b04a; border-radius: 8px; box-sizing: border-box; }",
        ".CE-story-sandbox-header { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; justify-content: space-between; }",
        ".CE-story-sandbox-actions { display: flex; align-items: center; gap: 6px; }",
        ".CE-story-sandbox-title { color: #e6eef8; font-weight: 600; font-size: 0.92em; }",
        ".CE-story-sandbox-body { margin-top: 8px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.1); }",
        ".CE-story-sandbox-commit-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 6px; }",
        ".CE-story-sandbox-commit:disabled { opacity: 0.45; cursor: not-allowed; }",
    ].join("\n");

    function resolveSugarCubeClone(host) {
        if (typeof host?.SugarCube?.clone === "function") return host.SugarCube.clone;
        if (typeof host?.clone === "function") return host.clone;
        if (typeof clone === "function") return clone;
        return null;
    }

    function isWindowLike(value, host = null) {
        if (!value || typeof value !== "object") return false;
        try {
            if (value === host) return true;
            if (typeof window !== "undefined" && value === window) return true;
            if (typeof globalThis !== "undefined" && value === globalThis) return true;
            return value.window === value && typeof value.document === "object";
        } catch {
            return false;
        }
    }

    function isDomNode(value) {
        if (!value || typeof value !== "object") return false;
        try {
            if (typeof Node !== "undefined" && value instanceof Node) return true;
            return typeof value.nodeType === "number"
                && typeof value.nodeName === "string"
                && typeof value.cloneNode === "function";
        } catch {
            return false;
        }
    }

    function isJQueryObject(value) {
        if (!value || typeof value !== "object") return false;
        try {
            return typeof value.jquery === "string"
                && typeof value.clone === "function"
                && typeof value.length === "number";
        } catch {
            return false;
        }
    }

    function isNonCloneableHostObject(value, host = null) {
        if (!value || typeof value !== "object") return false;
        try {
            if (isWindowLike(value, host)) return true;
            if ((typeof Document !== "undefined" && value instanceof Document) || (isDomNode(value) && value.nodeType === 9)) {
                return true;
            }
            if (typeof Event !== "undefined" && value instanceof Event) return true;
            if (value instanceof Error) return true;
            if (typeof Promise !== "undefined" && value instanceof Promise) return true;
            if (typeof WeakMap !== "undefined" && value instanceof WeakMap) return true;
            if (typeof WeakSet !== "undefined" && value instanceof WeakSet) return true;
            return false;
        } catch {
            return true;
        }
    }

    function isSafeForSugarCubeClone(value, visited = new Set(), host = null) {
        if (value === null || typeof value !== "object") return true;
        if (visited.has(value)) return false;
        if (isNonCloneableHostObject(value, host) || isDomNode(value) || isJQueryObject(value)) {
            return false;
        }
        if (typeof ArrayBuffer !== "undefined" && (value instanceof ArrayBuffer || ArrayBuffer.isView(value))) {
            return false;
        }
        if (Object.getPrototypeOf(value) === null) return false;
        if (value instanceof Date || value instanceof RegExp) return true;
        visited.add(value);
        try {
            if (value instanceof Set) {
                for (const item of value.values()) {
                    if (!isSafeForSugarCubeClone(item, visited, host)) return false;
                }
                return true;
            }
            if (value instanceof Map) {
                for (const [k, v] of value.entries()) {
                    if (!isSafeForSugarCubeClone(k, visited, host) || !isSafeForSugarCubeClone(v, visited, host)) return false;
                }
                return true;
            }
            for (const key of Object.keys(value)) {
                if (!isSafeForSugarCubeClone(value[key], visited, host)) return false;
            }
            return true;
        } catch {
            return false;
        }
    }

    function tryValidatedClone(cloneFn, target, value, proto) {
        try {
            const cloned = cloneFn.call(target, value);
            if (cloned !== null && typeof cloned === "object" && cloned !== value && Object.getPrototypeOf(cloned) === proto) {
                return cloned;
            }
        } catch {
            // Fall back to prototype-preserving deep clone.
        }
        return null;
    }

    function copyOwnKeys(source, target, seen, host, skipDigits = false) {
        for (const key of Object.keys(source)) {
            if (skipDigits && /^\d+$/.test(key)) continue;
            target[key] = cloneValue(source[key], seen, host);
        }
    }

    function cloneValue(value, seen = new Map(), host = null) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        if (isNonCloneableHostObject(value, host)) return value;
        if (isJQueryObject(value)) {
            for (let i = 0; i < value.length; i += 1) {
                if (isNonCloneableHostObject(value[i], host) || value[i]?.isConnected === true) return value;
            }
            try {
                const cloned = value.clone();
                if (cloned && typeof cloned === "object" && isJQueryObject(cloned) && cloned.length === value.length) {
                    seen.set(value, cloned);
                    return cloned;
                }
            } catch {
                // Keep original jQuery wrapper instead of creating a broken plain prototype copy.
            }
            return value;
        }
        if (isDomNode(value)) {
            if (value.isConnected === true) return value;
            try {
                const cloned = value.cloneNode(true);
                seen.set(value, cloned);
                return cloned;
            } catch {
                return value;
            }
        }
        if (value instanceof Date) {
            const copy = new Date(value.getTime());
            seen.set(value, copy);
            return copy;
        }
        if (value instanceof RegExp) {
            const copy = new RegExp(value.source, value.flags);
            copy.lastIndex = value.lastIndex;
            seen.set(value, copy);
            return copy;
        }
        if (typeof ArrayBuffer !== "undefined" && value instanceof ArrayBuffer) {
            const copy = value.slice(0);
            seen.set(value, copy);
            return copy;
        }
        if (typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView(value)) {
            const proto = Object.getPrototypeOf(value);
            let copy;
            if (typeof DataView !== "undefined" && value instanceof DataView) {
                copy = new DataView(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
                if (proto && proto !== DataView.prototype) Object.setPrototypeOf(copy, proto);
            } else {
                copy = typeof value.slice === "function" ? value.slice() : new value.constructor(value);
                if (proto && Object.getPrototypeOf(copy) !== proto) Object.setPrototypeOf(copy, proto);
            }
            seen.set(value, copy);
            copyOwnKeys(value, copy, seen, host, true);
            return copy;
        }
        if (value instanceof Set) {
            const copy = new Set();
            const proto = Object.getPrototypeOf(value);
            if (proto && proto !== Set.prototype) Object.setPrototypeOf(copy, proto);
            seen.set(value, copy);
            for (const item of value.values()) copy.add(cloneValue(item, seen, host));
            copyOwnKeys(value, copy, seen, host);
            return copy;
        }
        if (value instanceof Map) {
            const copy = new Map();
            const proto = Object.getPrototypeOf(value);
            if (proto && proto !== Map.prototype) Object.setPrototypeOf(copy, proto);
            seen.set(value, copy);
            for (const [k, v] of value.entries()) copy.set(cloneValue(k, seen, host), cloneValue(v, seen, host));
            copyOwnKeys(value, copy, seen, host);
            return copy;
        }
        if (Array.isArray(value)) {
            const copy = [];
            const proto = Object.getPrototypeOf(value);
            if (proto && proto !== Array.prototype) Object.setPrototypeOf(copy, proto);
            seen.set(value, copy);
            copyOwnKeys(value, copy, seen, host);
            return copy;
        }

        const proto = Object.getPrototypeOf(value);
        const safeForSc = isSafeForSugarCubeClone(value, new Set(), host);
        if (safeForSc && typeof value.clone === "function") {
            const cloned = tryValidatedClone(() => value.clone(), value, value, proto);
            if (cloned) {
                seen.set(value, cloned);
                return cloned;
            }
        }
        const scClone = safeForSc ? resolveSugarCubeClone(host) : null;
        if (typeof scClone === "function") {
            const cloned = tryValidatedClone(scClone, host, value, proto);
            if (cloned) {
                seen.set(value, cloned);
                return cloned;
            }
        }

        const copy = Object.create(proto);
        seen.set(value, copy);
        copyOwnKeys(value, copy, seen, host);
        return copy;
    }

    function restoreObjectInPlace(target, snapshot, host = null) {
        if (!target || typeof target !== "object" || !snapshot || typeof snapshot !== "object") return;
        for (const key of Object.keys(target)) {
            if (!Object.prototype.hasOwnProperty.call(snapshot, key)) {
                delete target[key];
            }
        }
        for (const key of Object.keys(snapshot)) {
            target[key] = cloneValue(snapshot[key], new Map(), host);
        }
    }

    function assignWritableProperty(target, key, value) {
        if (!target || typeof target !== "object") return;
        const descriptor = Object.getOwnPropertyDescriptor(target, key);
        if (descriptor && descriptor.get && !descriptor.set) return;
        if (descriptor && descriptor.writable === false) return;
        target[key] = value;
    }

    function setByDotPath(rootObj, rawPath, value, cloneFn = cloneValue) {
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
        const clone = typeof cloneFn === "function" ? cloneFn : cloneValue;
        cursor[segments[segments.length - 1]] = clone(value);
    }

    function deriveDayState(hour) {
        if (hour < 6) return "night";
        if (hour < 9) return "dawn";
        if (hour < 18) return "day";
        if (hour < 21) return "dusk";
        return "night";
    }

    const DOL_EPOCH_MS = Date.UTC(2022, 8, 4, 7, 0, 0);

    function deriveUtcClock(timeStamp) {
        if (!Number.isFinite(timeStamp)) return null;
        const d = new Date(DOL_EPOCH_MS + (timeStamp * 1000));
        return {
            year: d.getUTCFullYear(),
            month: d.getUTCMonth() + 1,
            monthDay: d.getUTCDate(),
            hour: d.getUTCHours(),
            minute: d.getUTCMinutes(),
            weekDay: d.getUTCDay() + 1,
        };
    }

    function wrapReflectiveEffectDraw(orig) {
        if (typeof orig !== "function" || orig._ceWeatherGuardWrapped) return orig;
        const wrapped = function ceGuardedLocationReflectiveDraw(...args) {
            if (!this?.reflectionCanvas || !this?.locationCanvas || !this?.distortionMask || !this?.distortionCanvas) {
                if (this?.location?.[this.key] !== undefined && !this._ceInitInFlight && typeof this.init === "function") {
                    try {
                        this._ceInitInFlight = Promise.resolve(this.init()).finally(() => {
                            this._ceInitInFlight = null;
                        });
                    } catch (_) {
                        this._ceInitInFlight = null;
                    }
                }
                return;
            }
            return orig.apply(this, args);
        };
        wrapped._ceWeatherGuardWrapped = true;
        return wrapped;
    }

    function wrapLocationAnimationDraw(orig, host) {
        if (typeof orig !== "function" || orig._ceWeatherGuardWrapped) return orig;
        const wrapped = function ceGuardedLocationAnimationDraw(...args) {
            const loc = this?.renderInstance ? (host?.V?.location ?? host?.State?.variables?.location) : null;
            if (loc === "avery_skyscraper") {
                const vars = host?.State?.variables || host?.V;
                if (vars && !vars.avery_tower) vars.avery_tower = { progress: 80 };
            }
            try {
                return orig.apply(this, args);
            } catch (err) {
                if (err instanceof TypeError) return;
                throw err;
            }
        };
        wrapped._ceWeatherGuardWrapped = true;
        return wrapped;
    }

    function guardWeatherEffectTree(effect, host, seen = new Set()) {
        if (!effect || typeof effect !== "object" || seen.has(effect)) return;
        seen.add(effect);
        if (effect.effectName === "locationReflective" && typeof effect.onDraw === "function") {
            effect.onDraw = wrapReflectiveEffectDraw(effect.onDraw);
        } else if (effect.effectName === "locationImageAnimation" && typeof effect.onDraw === "function") {
            effect.onDraw = wrapLocationAnimationDraw(effect.onDraw, host);
        }
        if (Array.isArray(effect.effects)) {
            for (const sub of effect.effects) guardWeatherEffectTree(sub, host, seen);
        }
    }

    function installHostWeatherGuards(host) {
        const renderer = host?.Weather?.Renderer;
        const effectsMap = renderer?.Effects?.effects;
        if (effectsMap) {
            const reflectiveDef = typeof effectsMap.get === "function"
                ? effectsMap.get("locationReflective")
                : effectsMap.locationReflective;
            if (reflectiveDef && typeof reflectiveDef.draw === "function") {
                reflectiveDef.draw = wrapReflectiveEffectDraw(reflectiveDef.draw);
            }
            const animDef = typeof effectsMap.get === "function"
                ? effectsMap.get("locationImageAnimation")
                : effectsMap.locationImageAnimation;
            if (animDef && typeof animDef.draw === "function") {
                animDef.draw = wrapLocationAnimationDraw(animDef.draw, host);
            }
        }

        const layers = host?.Weather?.activeRenderer?.layers;
        if (layers) {
            const layerIter = typeof layers.values === "function" ? layers.values() : Object.values(layers);
            for (const layer of layerIter) {
                if (Array.isArray(layer?.effects)) {
                    for (const eff of layer.effects) guardWeatherEffectTree(eff, host);
                }
            }
        }

        const animProto = renderer?.Animation?.prototype;
        if (animProto && typeof animProto.canUpdate === "function" && !animProto.canUpdate._ceWeatherGuardWrapped) {
            const origCanUpdate = animProto.canUpdate;
            const wrappedCanUpdate = function ceGuardedAnimCanUpdate(...args) {
                try {
                    return origCanUpdate.apply(this, args);
                } catch (err) {
                    if (err instanceof TypeError) return false;
                    throw err;
                }
            };
            wrappedCanUpdate._ceWeatherGuardWrapped = true;
            animProto.canUpdate = wrappedCanUpdate;
        }
    }

    function syncWeatherGeneration(host) {
        const timeDate = host?.Time?.date;
        if (!timeDate) return;
        const dt = typeof host?.DateTime === "function" ? new host.DateTime(timeDate) : timeDate;
        if (typeof host?.Weather?.WeatherGeneration?.updateWeather === "function") {
            try { host.Weather.WeatherGeneration.updateWeather(dt); } catch (_) {}
        }
        if (typeof host?.Weather?.Temperature?.updateTemperature === "function") {
            try { host.Weather.Temperature.updateTemperature(dt); } catch (_) {}
        }
    }

    function resolveTimeSpec(timeSpec, ctx = {}) {
        if (timeSpec == null) return [];
        const { host, vars } = ctx;
        const timeApi = host?.Time || null;
        const writes = [];
        installHostWeatherGuards(host);

        if (typeof timeSpec === "number" && Number.isFinite(timeSpec)) {
            if (vars) vars.timeStamp = timeSpec;
            if (typeof timeApi?.set === "function") timeApi.set(timeSpec);
            syncWeatherGeneration(host);
            writes.push({ path: "V.timeStamp", value: timeSpec });
            return writes;
        }
        if (!timeSpec || typeof timeSpec !== "object" || Array.isArray(timeSpec)) return writes;

        if (timeSpec.timeStamp != null) {
            if (vars) vars.timeStamp = timeSpec.timeStamp;
            if (typeof timeApi?.set === "function") timeApi.set(timeSpec.timeStamp);
            writes.push({ path: "V.timeStamp", value: timeSpec.timeStamp });
        }

        const requestedDayState = timeSpec.daystate ?? timeSpec.dayState;
        const dayStateKey = typeof requestedDayState === "string" ? requestedDayState.toLowerCase() : null;
        const hasDateFields = timeSpec.year != null || timeSpec.month != null
            || timeSpec.monthDay != null || timeSpec.day != null;
        const fallbackClock = deriveUtcClock(vars?.timeStamp);
        const resolvedHour = Number.isFinite(timeSpec.hour)
            ? timeSpec.hour
            : (dayStateKey && Object.prototype.hasOwnProperty.call(DAYSTATE_DEFAULT_HOURS, dayStateKey)
                ? DAYSTATE_DEFAULT_HOURS[dayStateKey]
                : (Number.isFinite(timeApi?.hour) ? timeApi.hour : (fallbackClock?.hour ?? 0)));
        const resolvedMinute = Number.isFinite(timeSpec.minute)
            ? timeSpec.minute
            : (Number.isFinite(timeApi?.minute) ? timeApi.minute : (fallbackClock?.minute ?? 0));
        const resolvedSecond = Number.isFinite(timeSpec.second) ? timeSpec.second : 0;

        if (hasDateFields) {
            const baseDate = timeApi?.date || {};
            const year = Number.isFinite(timeSpec.year) ? timeSpec.year : (Number.isFinite(baseDate.year) ? baseDate.year : (fallbackClock?.year ?? 2022));
            const month = Number.isFinite(timeSpec.month) ? timeSpec.month : (Number.isFinite(baseDate.month) ? baseDate.month : (fallbackClock?.month ?? 9));
            const monthDay = Number.isFinite(timeSpec.monthDay)
                ? timeSpec.monthDay
                : (Number.isFinite(timeSpec.day) ? timeSpec.day : (Number.isFinite(baseDate.day) ? baseDate.day : (fallbackClock?.monthDay ?? 4)));

            if (typeof host?.DateTime === "function" && typeof timeApi?.setDate === "function") {
                const dt = new host.DateTime(year, month, monthDay, resolvedHour, resolvedMinute, resolvedSecond);
                timeApi.setDate(dt);
            } else {
                const targetTs = Math.floor((Date.UTC(year, month - 1, monthDay, resolvedHour, resolvedMinute, resolvedSecond) - DOL_EPOCH_MS) / 1000);
                if (vars) vars.timeStamp = targetTs;
                if (typeof timeApi?.set === "function") timeApi.set(targetTs);
            }
            if (Number.isFinite(timeSpec.weekDay) && timeSpec.monthDay == null && timeSpec.day == null) {
                const currentWeekDay = Number.isFinite(timeApi?.weekDay)
                    ? timeApi.weekDay
                    : (deriveUtcClock(vars?.timeStamp)?.weekDay ?? 1);
                const deltaDays = (timeSpec.weekDay - currentWeekDay + 7) % 7;
                if (deltaDays > 0) {
                    const currentTs = Number.isFinite(vars?.timeStamp) ? vars.timeStamp : 0;
                    const shifted = currentTs + (deltaDays * 86400);
                    if (vars) vars.timeStamp = shifted;
                    if (typeof timeApi?.set === "function") timeApi.set(shifted);
                }
            }
            writes.push({ path: "V.timeStamp", value: vars?.timeStamp });
        } else {
            if (Number.isFinite(timeSpec.weekDay)) {
                const currentWeekDay = Number.isFinite(timeApi?.weekDay) ? timeApi.weekDay : (fallbackClock?.weekDay ?? 1);
                const deltaDays = (timeSpec.weekDay - currentWeekDay + 7) % 7;
                if (deltaDays > 0) {
                    const currentTs = Number.isFinite(vars?.timeStamp) ? vars.timeStamp : 0;
                    const shifted = currentTs + (deltaDays * 86400);
                    if (vars) vars.timeStamp = shifted;
                    if (typeof timeApi?.set === "function") timeApi.set(shifted);
                }
            }
            if (timeSpec.hour != null || timeSpec.minute != null || dayStateKey != null) {
                if (typeof timeApi?.setTime === "function") {
                    timeApi.setTime(resolvedHour, resolvedMinute);
                } else if (typeof timeApi?.set === "function" && Number.isFinite(vars?.timeStamp)) {
                    const clock = deriveUtcClock(vars.timeStamp);
                    const nextMs = Date.UTC(clock.year, clock.month - 1, clock.monthDay, resolvedHour, resolvedMinute, resolvedSecond);
                    const nextTs = Math.floor((nextMs - DOL_EPOCH_MS) / 1000);
                    vars.timeStamp = nextTs;
                    timeApi.set(nextTs);
                } else if (vars) {
                    assignWritableProperty(vars, "hour", resolvedHour);
                    assignWritableProperty(vars, "minute", resolvedMinute);
                }
                writes.push({ path: "V.timeStamp", value: vars?.timeStamp });
            }
        }

        if (vars && (requestedDayState !== undefined || Object.prototype.hasOwnProperty.call(vars, "daystate"))) {
            const finalDayState = requestedDayState ?? timeApi?.dayState ?? deriveDayState(resolvedHour);
            vars.daystate = finalDayState;
            writes.push({ path: "V.daystate", value: finalDayState });
        }

        syncWeatherGeneration(host);
        return writes;
    }

    function resolveHostApis(host) {
        const story = host?.SugarCube?.Story || host?.Story || null;
        const engine = host?.SugarCube?.Engine || host?.Engine || null;
        const state = host?.SugarCube?.State || host?.State || null;
        const macro = host?.SugarCube?.Macro || host?.Macro || null;
        const save = host?.SugarCube?.Save || host?.Save || null;
        const config = host?.SugarCube?.Config || host?.Config || null;
        const variables = (state?.variables && typeof state.variables === "object")
            ? state.variables
            : (host?.V && typeof host.V === "object" ? host.V : null);
        const temporary = (state?.temporary && typeof state.temporary === "object")
            ? state.temporary
            : (host?.T && typeof host.T === "object" ? host.T : null);
        let storage = null;
        try {
            if (host?.localStorage && typeof host.localStorage.getItem === "function") {
                storage = host.localStorage;
            } else if (typeof window !== "undefined" && window.localStorage && typeof window.localStorage.getItem === "function") {
                storage = window.localStorage;
            }
        } catch (_) {
            storage = null;
        }
        return { story, engine, state, macro, save, config, variables, temporary, storage };
    }

    function readStateActiveIndex(state) {
        if (!state || typeof state !== "object") return null;
        if (Number.isInteger(state.activeIdx)) return state.activeIdx;
        if (Number.isInteger(state.activeIndex)) return state.activeIndex;
        return null;
    }

    function captureStateSnapshot(host, options = {}) {
        const apis = resolveHostApis(host);
        if (!apis.variables) return null;
        const returnPassage = apis.state?.active?.title ?? apis.state?.passage ?? apis.variables.passage ?? null;
        const dolFeatsRaw = options.includeStorage && apis.storage ? apis.storage.getItem(DOL_FEATS_KEY) : null;
        const history = Array.isArray(apis.state?.history) ? cloneValue(apis.state.history, new Map(), host) : null;
        const engineHistory = (Array.isArray(apis.engine?.history) && apis.engine.history !== apis.state?.history)
            ? cloneValue(apis.engine.history, new Map(), host)
            : null;
        const expired = Array.isArray(apis.state?.expired) ? cloneValue(apis.state.expired, new Map(), host) : null;
        const activeIdx = readStateActiveIndex(apis.state);
        const turns = Number.isFinite(apis.state?.turns) ? apis.state.turns : null;
        const prng = apis.state?.prng;
        const prngPull = (prng && (typeof prng.isEnabled !== "function" || prng.isEnabled()) && Number.isInteger(prng.pull))
            ? prng.pull
            : null;
        let marshaledState = null;
        if (typeof apis.state?.marshalForSave === "function" && typeof apis.state?.unmarshalForSave === "function") {
            try {
                marshaledState = cloneValue(apis.state.marshalForSave(), new Map(), host);
            } catch {
                marshaledState = null;
            }
        }
        return {
            variables: cloneValue(apis.variables, new Map(), host),
            temporary: apis.temporary ? cloneValue(apis.temporary, new Map(), host) : null,
            returnPassage,
            history,
            engineHistory,
            expired,
            activeIdx,
            turns,
            prngPull,
            marshaledState,
            dolFeatsExists: dolFeatsRaw !== null && dolFeatsRaw !== undefined,
            dolFeatsRaw: dolFeatsRaw ?? null,
        };
    }

    function installOneShotPassageInitHook(host, targetPassage, callback, namespace = "CEStoryPassageInit") {
        if (!targetPassage || typeof callback !== "function" || !host?.document || typeof host?.jQuery !== "function") {
            return null;
        }
        const jq = host.jQuery(host.document);
        const eventName = `:passageinit.${namespace}`;
        let active = true;
        const onInit = payload => {
            if (!active) return;
            const apis = resolveHostApis(host);
            const title = payload?.passage?.title || payload?.passage?.name || payload?.title || apis.state?.passage;
            if (title !== targetPassage) return;
            active = false;
            jq.off(eventName, onInit);
            callback(apis, payload);
        };
        jq.off(eventName).on(eventName, onInit);
        return () => {
            if (!active) return;
            active = false;
            jq.off(eventName, onInit);
        };
    }

    function scheduleTempRestoreOnPassageInit(host, targetPassage, temporarySnapshot, namespace) {
        if (!temporarySnapshot) return null;
        return installOneShotPassageInitHook(host, targetPassage, apis => {
            if (apis.temporary) restoreObjectInPlace(apis.temporary, temporarySnapshot, host);
            if (host?.T && typeof host.T === "object" && host.T !== apis.temporary) {
                restoreObjectInPlace(host.T, temporarySnapshot, host);
            }
        }, namespace);
    }

    function readPreservedStoryEventsUI(host, apis) {
        const candidates = [apis?.variables, host?.V];
        for (const rootObj of candidates) {
            if (rootObj && typeof rootObj === "object"
                && Object.prototype.hasOwnProperty.call(rootObj, "CE_storyEventsUI")
                && rootObj.CE_storyEventsUI
                && typeof rootObj.CE_storyEventsUI === "object") {
                return cloneValue(rootObj.CE_storyEventsUI, new Map(), host);
            }
        }
        return undefined;
    }

    function writePreservedStoryEventsUI(host, apis, preserved) {
        if (preserved === undefined) return;
        const targets = [apis?.variables, host?.V, apis?.state?.active?.variables];
        const written = new Set();
        for (const target of targets) {
            if (target && typeof target === "object" && !written.has(target)) {
                written.add(target);
                target.CE_storyEventsUI = cloneValue(preserved, new Map(), host);
            }
        }
    }

    function restoreStateSnapshot(host, snap, options = {}) {
        if (!snap) return { ok: false, navigated: false };
        let apis = resolveHostApis(host);
        const preservedStoryEventsUI = options.preserveStoryEventsUI === true
            ? readPreservedStoryEventsUI(host, apis)
            : undefined;

        if (Array.isArray(apis.state?.history) && Array.isArray(snap.history)) {
            apis.state.history.splice(0, apis.state.history.length, ...cloneValue(snap.history, new Map(), host));
        }
        if (Array.isArray(apis.engine?.history) && Array.isArray(snap.engineHistory) && apis.engine.history !== apis.state?.history) {
            apis.engine.history.splice(0, apis.engine.history.length, ...cloneValue(snap.engineHistory, new Map(), host));
        }
        if (Array.isArray(apis.state?.expired) && Array.isArray(snap.expired)) {
            apis.state.expired.splice(0, apis.state.expired.length, ...cloneValue(snap.expired, new Map(), host));
        }
        if (snap.turns != null && apis.state) {
            assignWritableProperty(apis.state, "turns", snap.turns);
        }
        if (snap.activeIdx != null && apis.state) {
            if ("activeIdx" in apis.state) assignWritableProperty(apis.state, "activeIdx", snap.activeIdx);
            if ("activeIndex" in apis.state) assignWritableProperty(apis.state, "activeIndex", snap.activeIdx);
        }

        const restorePrngPull = () => {
            if (!Number.isInteger(snap.prngPull)) return;
            const prng = apis.state?.prng;
            if (prng && (typeof prng.isEnabled !== "function" || prng.isEnabled())) {
                try {
                    prng.pull = snap.prngPull;
                } catch (_) {
                    // Skip read-only PRNG pull implementations safely.
                }
            }
        };
        restorePrngPull();

        const needsStateSync = Boolean(
            apis.state && (
                (snap.activeIdx != null && readStateActiveIndex(apis.state) !== snap.activeIdx)
                || (Array.isArray(snap.history) && Array.isArray(apis.state.history) && apis.state.history.length !== snap.history.length)
                || (snap.turns != null && apis.state.turns !== snap.turns)
            )
        );
        if (needsStateSync) {
            if (snap.marshaledState && typeof apis.state.unmarshalForSave === "function") {
                apis.state.unmarshalForSave(cloneValue(snap.marshaledState, new Map(), host));
                apis = resolveHostApis(host);
                if (Array.isArray(apis.state?.history) && Array.isArray(snap.history)) {
                    apis.state.history.splice(0, apis.state.history.length, ...cloneValue(snap.history, new Map(), host));
                }
            } else if (snap.activeIdx != null) {
                const currentIdx = readStateActiveIndex(apis.state);
                if (typeof apis.state.play === "function") {
                    apis.state.play(snap.activeIdx);
                } else if (typeof apis.state.goTo === "function") {
                    apis.state.goTo(snap.activeIdx);
                } else if (typeof apis.state.go === "function" && Number.isInteger(currentIdx)) {
                    apis.state.go(snap.activeIdx - currentIdx);
                }
                apis = resolveHostApis(host);
            }
            restorePrngPull();
        }

        if (apis.variables && snap.variables) {
            restoreObjectInPlace(apis.variables, snap.variables, host);
        }
        if (host?.V && typeof host.V === "object" && host.V !== apis.variables && snap.variables) {
            restoreObjectInPlace(host.V, snap.variables, host);
        }
        if (apis.temporary && snap.temporary) {
            restoreObjectInPlace(apis.temporary, snap.temporary, host);
        }
        if (host?.T && typeof host.T === "object" && host.T !== apis.temporary && snap.temporary) {
            restoreObjectInPlace(host.T, snap.temporary, host);
        }
        writePreservedStoryEventsUI(host, apis, preservedStoryEventsUI);

        if (options.restoreStorage && apis.storage) {
            const rawSetItem = apis.storage.setItem?._ceSandboxOriginal || apis.storage.setItem;
            const rawRemoveItem = apis.storage.removeItem?._ceSandboxOriginal || apis.storage.removeItem;
            if (snap.dolFeatsExists) {
                if (typeof rawSetItem === "function") rawSetItem.call(apis.storage, DOL_FEATS_KEY, snap.dolFeatsRaw);
            } else if (typeof rawRemoveItem === "function") {
                rawRemoveItem.call(apis.storage, DOL_FEATS_KEY);
            }
        }

        if (apis.state?.active && typeof apis.state.active === "object" && snap.returnPassage != null) {
            assignWritableProperty(apis.state.active, "title", snap.returnPassage);
        }
        if (apis.state && snap.returnPassage != null) {
            assignWritableProperty(apis.state, "passage", snap.returnPassage);
        }
        restorePrngPull();

        installHostWeatherGuards(host);
        if (typeof host?.Time?.set === "function") {
            host.Time.set();
        }
        syncWeatherGeneration(host);

        let navigated = false;
        const canShow = typeof apis.engine?.show === "function";
        const canPlay = typeof apis.engine?.play === "function";
        const shouldNavigate = options.navigate === true
            && typeof snap.returnPassage === "string"
            && snap.returnPassage.length > 0
            && (canShow || canPlay)
            && (!apis.story || typeof apis.story.has !== "function" || apis.story.has(snap.returnPassage));

        if (shouldNavigate) {
            const cleanup = scheduleTempRestoreOnPassageInit(
                host,
                snap.returnPassage,
                snap.temporary,
                "CEStorySandboxExitTemp"
            );
            try {
                if (canShow) {
                    apis.engine.show();
                    navigated = true;
                } else if (!Array.isArray(snap.history)) {
                    apis.engine.play(snap.returnPassage);
                    navigated = true;
                }
                if (cleanup) cleanup();
            } catch (error) {
                if (cleanup) cleanup();
                throw error;
            }
        }
        return { ok: true, navigated };
    }

    function createDomNode(document, tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function createSandbox(host = {}) {
        let active = false;
        let snapshot = null;
        let collapsed = false;
        let featSuppressCount = 0;
        let saveWarningCount = 0;
        let lastSaveWarning = null;
        let barElement = null;
        let lifecycleSynced = false;
        const registeredSaveListeners = new WeakSet();
        const trackedSaveWrappers = [];
        const trackedFeatWrappers = [];
        const trackedMacroWrappers = [];
        const savedConfigProps = [];

        function restoreTrackedWrappers(list) {
            while (list.length > 0) {
                const item = list.pop();
                try {
                    if (item.holder && item.holder[item.prop] === item.wrapped) {
                        if (item.hadOwn) item.holder[item.prop] = item.original;
                        else delete item.holder[item.prop];
                    }
                } catch {
                    // Ignore read-only or non-configurable host targets during cleanup.
                }
            }
        }

        function saveAndSetConfigProp(target, prop, replacementFactory) {
            if (!target || typeof target !== "object") return false;
            const desc = Object.getOwnPropertyDescriptor(target, prop);
            const isWritableAccessor = Boolean(desc && typeof desc.set === "function");
            const isWritableData = Boolean(desc && !desc.get && !desc.set && desc.writable !== false);
            if (desc) {
                if (!isWritableAccessor && !isWritableData) return false;
            } else if (Object.isFrozen(target) || !Object.isExtensible(target)) {
                return false;
            }
            let current;
            try {
                current = target[prop];
            } catch {
                return false;
            }
            if (!savedConfigProps.some(entry => entry.target === target && entry.prop === prop)) {
                savedConfigProps.push({
                    target,
                    prop,
                    hadOwn: Boolean(desc),
                    isAccessor: isWritableAccessor,
                    descriptor: desc || null,
                    value: current,
                });
            }
            try {
                target[prop] = replacementFactory(current);
                return true;
            } catch {
                return false;
            }
        }

        function restoreConfigProps() {
            while (savedConfigProps.length > 0) {
                const entry = savedConfigProps.pop();
                try {
                    if (!entry.hadOwn) {
                        const curDesc = Object.getOwnPropertyDescriptor(entry.target, entry.prop);
                        if (!curDesc || curDesc.configurable !== false) {
                            delete entry.target[entry.prop];
                        } else {
                            assignWritableProperty(entry.target, entry.prop, undefined);
                        }
                    } else if (entry.isAccessor || !entry.descriptor?.configurable) {
                        entry.target[entry.prop] = entry.value;
                    } else if (entry.descriptor && entry.descriptor.configurable) {
                        Object.defineProperty(entry.target, entry.prop, entry.descriptor);
                    } else {
                        assignWritableProperty(entry.target, entry.prop, entry.value);
                    }
                } catch {
                    // Ignore host config restoration errors on sealed/accessor targets.
                }
            }
        }

        function wrapFunctionProp(holder, prop, wrapperFactory, trackedWrappers = null) {
            if (!holder || (typeof holder !== "object" && typeof holder !== "function")) return false;
            if (Object.isFrozen(holder)) return false;
            const desc = Object.getOwnPropertyDescriptor(holder, prop);
            if (desc && (desc.writable === false || desc.get || desc.set)) return false;
            let current;
            try {
                current = holder[prop];
            } catch {
                return false;
            }
            if (typeof current !== "function") return false;
            if (current._ceSandboxWrapped) return true;
            if (!desc && !Object.isExtensible(holder)) return false;
            const wrapped = wrapperFactory(current);
            wrapped._ceSandboxWrapped = true;
            wrapped._ceSandboxOriginal = current;
            try {
                holder[prop] = wrapped;
                if (holder[prop] === wrapped && Array.isArray(trackedWrappers)) {
                    trackedWrappers.push({
                        holder,
                        prop,
                        wrapped,
                        original: current,
                        hadOwn: Boolean(desc),
                    });
                }
                return holder[prop] === wrapped;
            } catch {
                return false;
            }
        }

        function wrapMacro(macroApi, name, wrapperFactory) {
            if (!macroApi || typeof macroApi.get !== "function") return;
            const macro = macroApi.get(name);
            if (!macro || typeof macro.handler !== "function" || macro.handler._ceSandboxWrapped) return;
            const original = macro.handler;
            const wrapped = wrapperFactory(original);
            wrapped._ceSandboxWrapped = true;
            wrapped._ceSandboxOriginal = original;
            macro.handler = wrapped;
            trackedMacroWrappers.push({ macro, wrapped, original });
        }

        function installFeatGuards() {
            const suppressNoop = original => function ceSandboxFeatSuppress(...args) {
                if (active) {
                    featSuppressCount += 1;
                    return undefined;
                }
                return original.apply(this, args);
            };
            const suppressHourly = original => function ceSandboxHourlyFeatSuppress(...args) {
                if (active) {
                    featSuppressCount += 1;
                    return false;
                }
                return original.apply(this, args);
            };

            const { macro, storage } = resolveHostApis(host);
            const hostTargets = host?.SugarCube && typeof host.SugarCube === "object" && host.SugarCube !== host
                ? [host, host.SugarCube]
                : [host];
            for (const name of ["earnFeat", "displayFeat", "updateFeats"]) {
                wrapMacro(macro, name, suppressNoop);
                for (const target of hostTargets) wrapFunctionProp(target, name, suppressNoop, trackedFeatWrappers);
            }
            wrapMacro(macro, "earnHourlyFeats", suppressHourly);
            for (const target of hostTargets) wrapFunctionProp(target, "earnHourlyFeats", suppressHourly, trackedFeatWrappers);
            for (const name of ["unlockAllFeats", "resetAllFeats", "toggleFeat"]) {
                wrapMacro(macro, name, suppressNoop);
                for (const target of hostTargets) wrapFunctionProp(target, name, suppressNoop, trackedFeatWrappers);
            }

            if (storage && typeof storage === "object") {
                const makeStorageGuard = (targetStorage, checkThis) => original => function ceSandboxDolFeatsStorageGuard(key) {
                    if (active && (!checkThis || this === targetStorage) && String(key) === DOL_FEATS_KEY) {
                        featSuppressCount += 1;
                        return undefined;
                    }
                    return original.apply(this, arguments);
                };
                const setOk = wrapFunctionProp(storage, "setItem", makeStorageGuard(storage, false), trackedFeatWrappers);
                const removeOk = wrapFunctionProp(storage, "removeItem", makeStorageGuard(storage, false), trackedFeatWrappers);
                const storageProto = host?.Storage?.prototype || (typeof Storage !== "undefined" ? Storage.prototype : null);
                if ((!setOk || !removeOk) && storageProto && storageProto !== storage) {
                    if (!setOk) wrapFunctionProp(storageProto, "setItem", makeStorageGuard(storage, true), trackedFeatWrappers);
                    if (!removeOk) wrapFunctionProp(storageProto, "removeItem", makeStorageGuard(storage, true), trackedFeatWrappers);
                }
            }
        }

        function restoreFeatGuards() {
            restoreTrackedWrappers(trackedFeatWrappers);
            while (trackedMacroWrappers.length > 0) {
                const item = trackedMacroWrappers.pop();
                try {
                    if (item.macro && item.macro.handler === item.wrapped) {
                        item.macro.handler = item.original;
                    }
                } catch {
                    // Ignore read-only macro objects during cleanup.
                }
            }
        }

        function installSaveGuards() {
            const { save: saveApi, config } = resolveHostApis(host);
            if (saveApi?.onSave && typeof saveApi.onSave.add === "function" && !registeredSaveListeners.has(saveApi.onSave)) {
                registeredSaveListeners.add(saveApi.onSave);
                saveApi.onSave.add((save, details) => {
                    if (!active) return;
                    const source = details?.type === "autosave" ? "autosave" : "Save.onSave";
                    validateSaveAttempt({ source, save, details });
                });
            }

            // SugarCube 2.36+ deprecates Config.saves.onSave with a throwing accessor in favor of Save.onSave.
            const configSaves = config?.saves || null;
            if (configSaves && typeof configSaves === "object") {
                saveAndSetConfigProp(configSaves, "isAllowed", originalIsAllowed => function ceSandboxIsAllowed() {
                    if (active) return false;
                    return typeof originalIsAllowed === "function" ? originalIsAllowed.apply(this, arguments) : true;
                });
                saveAndSetConfigProp(configSaves, "autosave", () => false);
                const maxAutoDesc = Object.getOwnPropertyDescriptor(configSaves, "maxAutoSaves");
                if (maxAutoDesc && (typeof maxAutoDesc.set === "function" || (!maxAutoDesc.get && !maxAutoDesc.set))) {
                    try {
                        if (typeof configSaves.maxAutoSaves === "number") {
                            saveAndSetConfigProp(configSaves, "maxAutoSaves", () => 0);
                        }
                    } catch {
                        // Ignore throwing accessors on SugarCube config objects.
                    }
                }

                const desc = Object.getOwnPropertyDescriptor(configSaves, "onSave");
                if (!desc?.get && !desc?.set) {
                    try {
                        if (typeof configSaves.onSave === "function") {
                            wrapFunctionProp(configSaves, "onSave", original => function ceSandboxConfigOnSave(save, details) {
                                if (active) {
                                    const source = details?.type === "autosave" ? "autosave" : "Config.saves.onSave";
                                    validateSaveAttempt({ source, save, details });
                                    return false;
                                }
                                return original.apply(this, arguments);
                            }, trackedSaveWrappers);
                        } else if (configSaves.onSave === undefined) {
                            saveAndSetConfigProp(configSaves, "onSave", () => {
                                const installed = function ceSandboxConfigOnSave(save, details) {
                                    if (active) {
                                        const source = details?.type === "autosave" ? "autosave" : "Config.saves.onSave";
                                        validateSaveAttempt({ source, save, details });
                                        return false;
                                    }
                                    return undefined;
                                };
                                installed._ceSandboxWrapped = true;
                                return installed;
                            });
                        }
                    } catch {
                        // Ignore hosts whose Config.saves.onSave accessor throws.
                    }
                }
            }

            if (saveApi && typeof saveApi === "object") {
                for (const [holder, prop] of [[saveApi, "ok"], [saveApi.slots, "ok"], [saveApi.autosave, "ok"]]) {
                    wrapFunctionProp(holder, prop, original => function ceSandboxSaveOk() {
                        if (active) return false;
                        return original.apply(this, arguments);
                    }, trackedSaveWrappers);
                }
                const blockedSaveMethods = [
                    [saveApi.slots, "save", (slot, title) => ({ source: "Save.slots.save", slot, details: { type: "slot", title } }), false],
                    [saveApi.autosave, "save", () => ({ source: "autosave", details: { type: "autosave" } }), false],
                    [saveApi, "serialize", () => ({ source: "Save.serialize", details: { type: "serialize" } }), null],
                    [saveApi, "export", () => ({ source: "Save.export", details: { type: "export" } }), false],
                    [saveApi.disk, "save", () => ({ source: "Save.disk.save", details: { type: "disk" } }), false],
                ];
                for (const [holder, prop, buildContext, blockedReturn] of blockedSaveMethods) {
                    wrapFunctionProp(holder, prop, original => function ceSandboxBlockedSave(...args) {
                        if (active) {
                            validateSaveAttempt(buildContext(...args));
                            return blockedReturn;
                        }
                        return original.apply(this, args);
                    }, trackedSaveWrappers);
                }
            }

            if (host?.idb) {
                wrapFunctionProp(host.idb, "saveState", original => function ceSandboxIdbSaveState(slot) {
                    if (active) {
                        validateSaveAttempt({ source: slot === 0 ? "autosave" : "idb.saveState", slot });
                        return false;
                    }
                    return original.apply(this, arguments);
                }, trackedSaveWrappers);
            }
        }

        function restoreSaveGuards() {
            restoreTrackedWrappers(trackedSaveWrappers);
            restoreConfigProps();
        }

        function ensureLifecycleBarSync() {
            if (lifecycleSynced) return;
            lifecycleSynced = true;
            if (host?.document && typeof host?.jQuery === "function") {
                const ns = ".CEStorySandboxBar";
                host.jQuery(host.document).off(":passagedisplay" + ns).on(":passagedisplay" + ns, () => {
                    if (active) renderBar();
                });
            }
        }

        function getState() {
            const entry = snapshot?.entry || null;
            return Object.freeze({
                active,
                eventId: entry?.eventId || null,
                title: entry?.titleZhCN || entry?.title || null,
                allowCommit: entry?.allowCommit === true,
                riskLevel: entry?.riskLevel || null,
                returnPassage: snapshot?.returnPassage || null,
                collapsed,
                startedAt: snapshot?.startedAt || null,
                featSuppressCount,
                saveWarningCount,
                lastSaveWarning,
            });
        }

        function ensureBarStyles(doc) {
            if (!doc?.head || typeof doc.head.appendChild !== "function" || typeof doc.getElementById !== "function") return;
            if (doc.getElementById(BAR_STYLE_ID)) return;
            const style = doc.createElement("style");
            style.id = BAR_STYLE_ID;
            style.textContent = BAR_CSS_TEXT;
            doc.head.appendChild(style);
        }

        function renderBar(container) {
            const doc = host?.document;
            if (!doc || typeof doc.createElement !== "function") return null;
            const targetContainer = container || host?.sandboxContainer || doc.body;
            if (!targetContainer || typeof targetContainer.appendChild !== "function") return null;
            ensureBarStyles(doc);

            const existing = typeof doc.getElementById === "function" ? doc.getElementById(BAR_ID) : barElement;
            if (existing && typeof existing.remove === "function") existing.remove();

            if (!active || !snapshot) {
                barElement = null;
                return null;
            }

            const state = getState();
            const bar = createDomNode(doc, "div", `dol-shadow CE-story-sandbox-bar${collapsed ? " collapsed" : ""}`);
            bar.id = BAR_ID;
            if (typeof bar.setAttribute === "function") {
                bar.setAttribute("data-sandbox-active", "true");
                bar.setAttribute("data-event-id", state.eventId || "");
            }

            const header = createDomNode(doc, "div", "CE-story-sandbox-header");
            header.appendChild(createDomNode(doc, "span", "dol-gold CE-story-sandbox-badge", "沙盒试玩中 · 退出并还原原档"));
            if (state.title) {
                header.appendChild(createDomNode(doc, "span", "CE-story-sandbox-title", state.title));
            }

            const actions = createDomNode(doc, "div", "CE-story-sandbox-actions");
            const toggleBtn = createDomNode(doc, "button", "dol-btn small CE-story-sandbox-toggle", collapsed ? "展开" : "收起");
            toggleBtn.type = "button";
            toggleBtn.onclick = () => toggleBarCollapsed();
            actions.appendChild(toggleBtn);

            const exitBtn = createDomNode(doc, "button", "dol-btn dol-gold-btn small CE-story-sandbox-exit", "退出并还原原档");
            exitBtn.type = "button";
            exitBtn.onclick = () => exit();
            actions.appendChild(exitBtn);

            header.appendChild(actions);
            bar.appendChild(header);

            if (!collapsed) {
                const body = createDomNode(doc, "div", "CE-story-sandbox-body");
                body.appendChild(createDomNode(doc, "div", "dol-desc CE-story-sandbox-notice",
                    "成就写入已屏蔽；请勿在沙盒试玩期间覆盖正常存档。"));
                if (lastSaveWarning) {
                    body.appendChild(createDomNode(doc, "div", "dol-red CE-story-sandbox-save-warning", lastSaveWarning));
                }

                const commitRow = createDomNode(doc, "div", "CE-story-sandbox-commit-row");
                const commitBtn = createDomNode(doc, "button", "dol-btn small CE-story-sandbox-commit", "解除沙盒并保留当前状态");
                commitBtn.type = "button";
                commitBtn.disabled = state.allowCommit !== true;
                commitBtn.onclick = () => commit();
                commitRow.appendChild(commitBtn);

                if (state.allowCommit !== true) {
                    commitRow.appendChild(createDomNode(doc, "span", "dol-desc CE-story-sandbox-commit-disabled",
                        "该事件入口已禁用状态保留（高风险或不可逆剧情）。"));
                }
                body.appendChild(commitRow);
                bar.appendChild(body);
            }

            targetContainer.appendChild(bar);
            barElement = bar;
            return bar;
        }

        function unmountBar() {
            const doc = host?.document;
            const existing = (doc && typeof doc.getElementById === "function" ? doc.getElementById(BAR_ID) : null) || barElement;
            if (existing && typeof existing.remove === "function") existing.remove();
            else if (existing?.parentNode && typeof existing.parentNode.removeChild === "function") {
                existing.parentNode.removeChild(existing);
            }
            barElement = null;
        }

        function toggleBarCollapsed(forceState) {
            if (!active) return false;
            collapsed = typeof forceState === "boolean" ? forceState : !collapsed;
            renderBar();
            return collapsed;
        }

        function begin(entry = {}) {
            if (active) {
                return Object.freeze({ ok: false, reason: "sandbox-already-active", state: getState() });
            }
            const captured = captureStateSnapshot(host, { includeStorage: true });
            if (!captured) {
                return Object.freeze({ ok: false, reason: "state-unavailable" });
            }

            snapshot = {
                ...captured,
                entry: Object.freeze({
                    eventId: entry?.eventId || null,
                    title: entry?.title || null,
                    titleZhCN: entry?.titleZhCN || null,
                    allowCommit: entry?.allowCommit === true,
                    riskLevel: entry?.riskLevel || null,
                }),
                startedAt: Date.now(),
            };

            active = true;
            collapsed = false;
            featSuppressCount = 0;
            saveWarningCount = 0;
            lastSaveWarning = null;

            installHostWeatherGuards(host);
            installFeatGuards();
            installSaveGuards();
            ensureLifecycleBarSync();
            renderBar();

            return Object.freeze({
                ok: true,
                status: "active",
                eventId: snapshot.entry.eventId,
                title: snapshot.entry.titleZhCN || snapshot.entry.title,
                allowCommit: snapshot.entry.allowCommit,
                returnPassage: snapshot.returnPassage,
            });
        }

        function exit(options = {}) {
            if (!active || !snapshot) {
                return Object.freeze({ ok: false, reason: "sandbox-not-active" });
            }
            const currentSnapshot = snapshot;

            // Cancel any pending CEStoryRuntime transaction before restoring snapshot
            // so stale lifecycle handlers cannot fire during return navigation.
            const storyRuntime = host?.setup?.CEStoryRuntime;
            if (typeof storyRuntime?.getPending === "function" && storyRuntime.getPending() && typeof storyRuntime.cancel === "function") {
                storyRuntime.cancel("sandbox-exited");
            }

            const restored = restoreStateSnapshot(host, currentSnapshot, {
                restoreStorage: true,
                navigate: options.navigate !== false,
                preserveStoryEventsUI: options.preserveStoryEventsUI !== false,
            });

            active = false;
            snapshot = null;
            restoreSaveGuards();
            restoreFeatGuards();
            unmountBar();

            return Object.freeze({
                ok: true,
                status: "restored",
                eventId: currentSnapshot.entry.eventId,
                returnPassage: currentSnapshot.returnPassage,
                navigated: restored.navigated,
            });
        }

        function commit(options = {}) {
            if (!active || !snapshot) {
                return Object.freeze({ ok: false, reason: "sandbox-not-active" });
            }
            const entry = snapshot.entry;
            if (entry.allowCommit !== true) {
                return Object.freeze({ ok: false, reason: "commit-not-allowed", eventId: entry.eventId });
            }

            const state = getState();
            const label = entry?.titleZhCN || entry?.title || entry?.eventId || "当前事件入口";
            const confirmMsg = `确认「解除沙盒并保留当前状态」？\n\n「${label}」试玩期间产生的所有状态修改将正式写入当前存档，无法再通过沙盒一键还原。`;
            let confirmed = false;
            if (options.confirmed === true) confirmed = true;
            else if (typeof options.confirm === "function") confirmed = options.confirm(state) === true;
            else if (typeof host?.confirmCommit === "function") confirmed = host.confirmCommit(state) === true;
            else if (typeof host?.confirm === "function") confirmed = host.confirm(confirmMsg) === true;

            if (!confirmed) {
                return Object.freeze({ ok: false, reason: "commit-confirmation-required", eventId: entry.eventId });
            }

            active = false;
            snapshot = null;
            restoreSaveGuards();
            restoreFeatGuards();
            unmountBar();

            return Object.freeze({ ok: true, status: "committed", eventId: entry.eventId });
        }

        function validateSaveAttempt(context = {}) {
            if (!active || !snapshot) {
                return Object.freeze({ ok: true, warned: false, inSandbox: false, warning: null });
            }
            saveWarningCount += 1;
            lastSaveWarning = SAVE_WARNING_TEXT;
            const payload = Object.freeze({
                warning: SAVE_WARNING_TEXT,
                eventId: snapshot.entry.eventId,
                title: snapshot.entry.titleZhCN || snapshot.entry.title,
                source: context.source || "manual",
                save: context.save,
                details: context.details,
                slot: context.slot,
            });

            renderBar();

            if (typeof host?.onSaveWarning === "function") {
                host.onSaveWarning(payload);
            } else if (context.source !== "autosave") {
                if (typeof host?.notifySaveWarning === "function") host.notifySaveWarning(payload);
                else if (typeof host?.modSweetAlert2Mod?.fire === "function") {
                    host.modSweetAlert2Mod.fire({ icon: "warning", title: "沙盒试玩存档警示", text: SAVE_WARNING_TEXT });
                } else if (typeof host?.console?.warn === "function") {
                    host.console.warn("[Cheat Extended][StorySandbox]", SAVE_WARNING_TEXT);
                }
            }

            return Object.freeze({
                ok: false,
                warned: true,
                inSandbox: true,
                reason: "sandbox-save-warning",
                warning: SAVE_WARNING_TEXT,
            });
        }

        return Object.freeze({
            BAR_ID,
            helpers: Object.freeze({
                cloneValue,
                restoreObjectInPlace,
                assignWritableProperty,
                setByDotPath,
                installOneShotPassageInitHook,
                resolveTimeSpec,
                resolveHostApis,
                captureStateSnapshot,
                restoreStateSnapshot,
                installHostWeatherGuards,
                syncWeatherGeneration,
            }),
            isActive: () => active,
            getState,
            begin,
            exit,
            commit,
            validateSaveAttempt,
            toggleBarCollapsed,
            renderBar,
        });
    }

    return {
        BAR_ID,
        SAVE_WARNING_TEXT,
        cloneValue,
        restoreObjectInPlace,
        assignWritableProperty,
        setByDotPath,
        installOneShotPassageInitHook,
        resolveTimeSpec,
        resolveHostApis,
        captureStateSnapshot,
        restoreStateSnapshot,
        installHostWeatherGuards,
        syncWeatherGeneration,
        createSandbox,
    };
});
