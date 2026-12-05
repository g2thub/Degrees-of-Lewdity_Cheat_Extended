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
            if (installed) return true;
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStorySandbox = pluginApi.createSandbox(target);
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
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

    function cloneValue(value, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        if (value instanceof RegExp) return new RegExp(value.source, value.flags);
        if (value instanceof Set) {
            const copy = new Set();
            seen.set(value, copy);
            for (const item of value.values()) copy.add(cloneValue(item, seen));
            return copy;
        }
        if (value instanceof Map) {
            const copy = new Map();
            seen.set(value, copy);
            for (const [k, v] of value.entries()) copy.set(cloneValue(k, seen), cloneValue(v, seen));
            return copy;
        }
        const copy = Array.isArray(value) ? [] : {};
        seen.set(value, copy);
        for (const key of Object.keys(value)) {
            copy[key] = cloneValue(value[key], seen);
        }
        return copy;
    }

    function restoreObjectInPlace(target, snapshot) {
        if (!target || typeof target !== "object" || !snapshot || typeof snapshot !== "object") return;
        for (const key of Object.keys(target)) {
            if (!Object.prototype.hasOwnProperty.call(snapshot, key)) {
                delete target[key];
            }
        }
        for (const key of Object.keys(snapshot)) {
            target[key] = cloneValue(snapshot[key]);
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

    function resolveTimeSpec(timeSpec, ctx = {}) {
        if (timeSpec == null) return [];
        const { host, vars } = ctx;
        const timeApi = host?.Time || null;
        const writes = [];

        if (typeof timeSpec === "number" && Number.isFinite(timeSpec)) {
            if (vars) vars.timeStamp = timeSpec;
            if (typeof timeApi?.set === "function") timeApi.set(timeSpec);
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
        const resolvedHour = Number.isFinite(timeSpec.hour)
            ? timeSpec.hour
            : (dayStateKey && Object.prototype.hasOwnProperty.call(DAYSTATE_DEFAULT_HOURS, dayStateKey)
                ? DAYSTATE_DEFAULT_HOURS[dayStateKey]
                : (Number.isFinite(timeApi?.hour) ? timeApi.hour : 0));
        const resolvedMinute = Number.isFinite(timeSpec.minute)
            ? timeSpec.minute
            : (Number.isFinite(timeApi?.minute) ? timeApi.minute : 0);
        const resolvedSecond = Number.isFinite(timeSpec.second) ? timeSpec.second : 0;

        if (hasDateFields) {
            const baseDate = timeApi?.date || {};
            const year = Number.isFinite(timeSpec.year) ? timeSpec.year : (Number.isFinite(baseDate.year) ? baseDate.year : 2022);
            const month = Number.isFinite(timeSpec.month) ? timeSpec.month : (Number.isFinite(baseDate.month) ? baseDate.month : 9);
            const monthDay = Number.isFinite(timeSpec.monthDay)
                ? timeSpec.monthDay
                : (Number.isFinite(timeSpec.day) ? timeSpec.day : (Number.isFinite(baseDate.day) ? baseDate.day : 4));

            if (typeof host?.DateTime === "function" && typeof timeApi?.setDate === "function") {
                const dt = new host.DateTime(year, month, monthDay, resolvedHour, resolvedMinute, resolvedSecond);
                timeApi.setDate(dt);
            } else {
                const baseStart = Date.UTC(2022, 8, 4, 7, 0, 0);
                const targetTs = Math.floor((Date.UTC(year, month - 1, monthDay, resolvedHour, resolvedMinute, resolvedSecond) - baseStart) / 1000);
                if (vars) vars.timeStamp = targetTs;
                if (typeof timeApi?.set === "function") timeApi.set(targetTs);
            }
            writes.push({ path: "V.timeStamp", value: vars?.timeStamp });
        } else {
            if (Number.isFinite(timeSpec.weekDay)) {
                const currentWeekDay = Number.isFinite(timeApi?.weekDay) ? timeApi.weekDay : 1;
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
                    const baseDay = Math.floor(vars.timeStamp / 86400) * 86400;
                    const nextTs = baseDay + (resolvedHour * 3600) + (resolvedMinute * 60);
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

    function captureStateSnapshot(host, options = {}) {
        const apis = resolveHostApis(host);
        if (!apis.variables) return null;
        const returnPassage = apis.state?.active?.title ?? apis.state?.passage ?? apis.variables.passage ?? null;
        const dolFeatsRaw = options.includeStorage && apis.storage ? apis.storage.getItem(DOL_FEATS_KEY) : null;
        return {
            variables: cloneValue(apis.variables),
            temporary: apis.temporary ? cloneValue(apis.temporary) : null,
            returnPassage,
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
            if (apis.temporary) restoreObjectInPlace(apis.temporary, temporarySnapshot);
            if (host?.T && typeof host.T === "object" && host.T !== apis.temporary) {
                restoreObjectInPlace(host.T, temporarySnapshot);
            }
        }, namespace);
    }

    function restoreStateSnapshot(host, snap, options = {}) {
        if (!snap) return { ok: false, navigated: false };
        const apis = resolveHostApis(host);

        if (apis.variables && snap.variables) {
            restoreObjectInPlace(apis.variables, snap.variables);
        }
        if (host?.V && typeof host.V === "object" && host.V !== apis.variables && snap.variables) {
            restoreObjectInPlace(host.V, snap.variables);
        }
        if (apis.temporary && snap.temporary) {
            restoreObjectInPlace(apis.temporary, snap.temporary);
        }
        if (host?.T && typeof host.T === "object" && host.T !== apis.temporary && snap.temporary) {
            restoreObjectInPlace(host.T, snap.temporary);
        }

        if (options.restoreStorage && apis.storage) {
            if (snap.dolFeatsExists) apis.storage.setItem(DOL_FEATS_KEY, snap.dolFeatsRaw);
            else if (typeof apis.storage.removeItem === "function") apis.storage.removeItem(DOL_FEATS_KEY);
        }

        if (apis.state?.active && typeof apis.state.active === "object" && snap.returnPassage != null) {
            assignWritableProperty(apis.state.active, "title", snap.returnPassage);
        }
        if (apis.state && snap.returnPassage != null) {
            assignWritableProperty(apis.state, "passage", snap.returnPassage);
        }

        if (typeof host?.Time?.set === "function") {
            host.Time.set();
        }

        let navigated = false;
        const shouldNavigate = options.navigate === true
            && typeof snap.returnPassage === "string"
            && snap.returnPassage.length > 0
            && typeof apis.engine?.play === "function"
            && (!apis.story || typeof apis.story.has !== "function" || apis.story.has(snap.returnPassage));

        if (shouldNavigate) {
            const cleanup = scheduleTempRestoreOnPassageInit(
                host,
                snap.returnPassage,
                snap.temporary,
                "CEStorySandboxExitTemp"
            );
            try {
                apis.engine.play(snap.returnPassage);
                navigated = true;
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

        function wrapFunctionProp(holder, prop, wrapperFactory) {
            if (!holder || typeof holder[prop] !== "function") return;
            if (Object.isFrozen(holder)) return;
            const desc = Object.getOwnPropertyDescriptor(holder, prop);
            if (desc && (desc.writable === false || (desc.get && !desc.set))) return;
            const current = holder[prop];
            if (current._ceSandboxWrapped) return;
            const wrapped = wrapperFactory(current);
            wrapped._ceSandboxWrapped = true;
            wrapped._ceSandboxOriginal = current;
            try {
                holder[prop] = wrapped;
            } catch {
                // Ignore read-only or sealed host objects (e.g., SugarCube idb namespace).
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

            const { macro } = resolveHostApis(host);
            for (const name of ["earnFeat", "displayFeat", "updateFeats"]) {
                wrapMacro(macro, name, suppressNoop);
                wrapFunctionProp(host, name, suppressNoop);
            }
            wrapMacro(macro, "earnHourlyFeats", suppressHourly);
            wrapFunctionProp(host, "earnHourlyFeats", suppressHourly);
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
                const desc = Object.getOwnPropertyDescriptor(configSaves, "onSave");
                if (!desc?.get && !desc?.set) {
                    try {
                        if (typeof configSaves.onSave === "function") {
                            wrapFunctionProp(configSaves, "onSave", original => function ceSandboxConfigOnSave(save, details) {
                                if (active) validateSaveAttempt({ source: "Config.saves.onSave", save, details });
                                return original.apply(this, arguments);
                            });
                        } else if (configSaves.onSave === undefined) {
                            const installed = function ceSandboxConfigOnSave(save, details) {
                                if (active) validateSaveAttempt({ source: "Config.saves.onSave", save, details });
                            };
                            installed._ceSandboxWrapped = true;
                            configSaves.onSave = installed;
                        }
                    } catch {
                        // Ignore hosts whose Config.saves.onSave accessor throws.
                    }
                }
            }

            if (host?.idb && typeof host.idb.saveState === "function") {
                wrapFunctionProp(host.idb, "saveState", original => function ceSandboxIdbSaveState(slot) {
                    if (active) validateSaveAttempt({ source: slot === 0 ? "autosave" : "idb.saveState", slot });
                    return original.apply(this, arguments);
                });
            }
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

            active = false;
            snapshot = null;
            unmountBar();

            const restored = restoreStateSnapshot(host, currentSnapshot, {
                restoreStorage: true,
                navigate: options.navigate !== false,
            });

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
        createSandbox,
    };
});
