/**
 * Cross-save global persistence store for the Yanling (言灵) system.
 * Uses localStorage["CE_Yanling_v1"] with corrupted JSON recovery and
 * QuotaExceeded / SecurityError in-memory fallback, independent of save-scoped clearCEVars().
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        let instance = null;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            instance ||= pluginApi.createStore({ host: target });
            target.setup.CEYanlingStore = Object.assign(instance, {
                STORAGE_KEY: pluginApi.STORAGE_KEY,
                createStore: pluginApi.createStore,
            });
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingStoreRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const STORAGE_KEY = "CE_Yanling_v1";
    const DEFAULT_PREFS = Object.freeze({
        activeView: "mine",
        globalGuardPaused: false,
        builderCategory: "all",
        presetDomainId: "all",
        presetKind: "all",
        presetExecutionKind: "all",
        presetTag: "all",
    });

    const ALLOWED_PRESET_KINDS = new Set(["all", "action", "watcher", "guard"]);
    const ALLOWED_PRESET_EXECUTION_KINDS = new Set(["all", "instant", "scene-jump"]);

    function normalizePrefString(value, fallback, maxLen = 64) {
        if (typeof value !== "string") return fallback;
        const trimmed = value.trim();
        return trimmed ? trimmed.slice(0, maxLen) : fallback;
    }

    function normalizePrefs(rawPrefs) {
        const src = rawPrefs && typeof rawPrefs === "object" ? rawPrefs : {};
        const presetKind = normalizePrefString(src.presetKind, DEFAULT_PREFS.presetKind, 24);
        const presetExecutionKind = normalizePrefString(src.presetExecutionKind, DEFAULT_PREFS.presetExecutionKind, 24);
        return {
            activeView: normalizePrefString(src.activeView, DEFAULT_PREFS.activeView, 32),
            globalGuardPaused: Boolean(src.globalGuardPaused),
            builderCategory: normalizePrefString(src.builderCategory, DEFAULT_PREFS.builderCategory, 64),
            presetDomainId: normalizePrefString(src.presetDomainId, DEFAULT_PREFS.presetDomainId, 32),
            presetKind: ALLOWED_PRESET_KINDS.has(presetKind) ? presetKind : DEFAULT_PREFS.presetKind,
            presetExecutionKind: ALLOWED_PRESET_EXECUTION_KINDS.has(presetExecutionKind)
                ? presetExecutionKind
                : DEFAULT_PREFS.presetExecutionKind,
            presetTag: normalizePrefString(src.presetTag, DEFAULT_PREFS.presetTag, 64),
        };
    }

    function isForbiddenCodeStep(step) {
        if (!step || typeof step !== "object") return false;
        if (step.kind === "code" || step.codeMode !== undefined || step.source !== undefined || step.highRisk === true) return true;
        const blockId = typeof step.blockId === "string" ? step.blockId.trim().toLowerCase() : "";
        if (!blockId) return false;
        return blockId === "code"
            || blockId.startsWith("code_")
            || blockId.startsWith("code:")
            || blockId.includes("eval")
            || blockId.startsWith("sugarcube")
            || blockId.startsWith("script_")
            || blockId === "script"
            || blockId === "run_code";
    }

    function hasForbiddenGuardCode(item, schema, registry) {
        if (!item || typeof item !== "object" || item.kind !== "guard") return false;
        if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) return true;
        if (Array.isArray(item.steps) && item.steps.some(isForbiddenCodeStep)) return true;
        if (schema && typeof schema.canUseInAutoGuard === "function" && !schema.canUseInAutoGuard(item, registry)) {
            return true;
        }
        return false;
    }

    function clonePlain(value) {
        if (value === null || value === undefined || typeof value !== "object") return value;
        try {
            return JSON.parse(JSON.stringify(value));
        } catch (_) {
            return Array.isArray(value) ? value.slice() : Object.assign({}, value);
        }
    }

    function createStore(options = {}) {
        const host = options.host || (typeof window !== "undefined" ? window : globalThis);
        const storageKey = typeof options.storageKey === "string" && options.storageKey ? options.storageKey : STORAGE_KEY;
        const listeners = new Set();

        let items = [];
        let prefs = Object.assign({}, DEFAULT_PREFS);
        let storageMode = "localStorage";
        let recoveredFromCorruption = false;
        let lastError = null;
        let memoryRaw = null;

        function resolveSchema() {
            return options.schema || host?.setup?.CEYanlingSchema || null;
        }

        function resolveRegistry() {
            return options.registry || host?.setup?.CEYanlingRegistry || null;
        }

        function resolveStorage() {
            if (options.storage !== undefined) return options.storage;
            try {
                return host?.localStorage || null;
            } catch (err) {
                storageMode = "memory-fallback";
                lastError = String(err?.message || err || "localStorage unavailable");
                return null;
            }
        }

        function notify(changeType, payload) {
            for (const fn of Array.from(listeners)) {
                try {
                    fn({ type: changeType, payload });
                } catch (_) { /* ignore listener error */ }
            }
        }

        function subscribe(fn) {
            if (typeof fn !== "function") return () => {};
            listeners.add(fn);
            return () => listeners.delete(fn);
        }

        function reindex() {
            for (let i = 0; i < items.length; i++) {
                items[i].order = i;
            }
        }

        function serializeEnvelope() {
            return JSON.stringify({
                schemaVersion: 1,
                items,
                prefs,
                updatedAt: Date.now(),
            });
        }

        function persist() {
            const raw = serializeEnvelope();
            memoryRaw = raw;
            const storage = resolveStorage();
            if (!storage || typeof storage.setItem !== "function") {
                storageMode = "memory-fallback";
                return false;
            }
            try {
                storage.setItem(storageKey, raw);
                storageMode = "localStorage";
                return true;
            } catch (err) {
                storageMode = "memory-fallback";
                lastError = String(err?.message || err || "Storage write failed");
                return false;
            }
        }

        function loadFromStorage() {
            const schema = resolveSchema();
            const storage = resolveStorage();
            let raw = null;
            if (!storage || typeof storage.getItem !== "function") {
                storageMode = "memory-fallback";
                raw = memoryRaw;
            } else {
                try {
                    raw = storage.getItem(storageKey);
                    storageMode = "localStorage";
                } catch (err) {
                    storageMode = "memory-fallback";
                    lastError = String(err?.message || err || "Storage read failed");
                    raw = memoryRaw;
                }
            }

            if (raw === null || raw === undefined || raw === "") {
                items = [];
                prefs = Object.assign({}, DEFAULT_PREFS);
                return list();
            }

            let parsed = null;
            try {
                parsed = JSON.parse(raw);
            } catch (err) {
                recoveredFromCorruption = true;
                lastError = `言灵本地存储 JSON 损坏，已自动恢复为空库（${String(err?.message || err)}）`;
                items = [];
                prefs = Object.assign({}, DEFAULT_PREFS);
                persist();
                return list();
            }

            if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) {
                recoveredFromCorruption = true;
                lastError = "言灵本地存储结构异常，已自动重置恢复";
                items = [];
                prefs = Object.assign({}, DEFAULT_PREFS);
                persist();
                return list();
            }

            const seenIds = new Set();
            const recoveredItems = [];
            let droppedAny = false;
            for (const rawItem of parsed.items) {
                if (!rawItem || typeof rawItem !== "object") {
                    droppedAny = true;
                    continue;
                }
                const norm = schema && typeof schema.normalizeYanling === "function"
                    ? schema.normalizeYanling(rawItem)
                    : clonePlain(rawItem);
                if (!norm.name) {
                    droppedAny = true;
                    continue;
                }
                if (norm.kind === "guard") {
                    const registry = resolveRegistry();
                    const hasForbiddenCode = hasForbiddenGuardCode(rawItem, schema, registry)
                        || hasForbiddenGuardCode(norm, schema, registry);
                    if (hasForbiddenCode) {
                        droppedAny = true;
                        continue;
                    }
                }
                if (seenIds.has(norm.id)) {
                    norm.id = schema?.generateId ? schema.generateId("yl") : `${norm.id}_${recoveredItems.length}`;
                }
                seenIds.add(norm.id);
                recoveredItems.push(norm);
            }
            if (droppedAny) {
                recoveredFromCorruption = true;
                lastError = "言灵本地存储包含部分损坏条目，已自动忽略并保留有效条目";
            }

            recoveredItems.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            items = recoveredItems;
            reindex();

            prefs = normalizePrefs(parsed.prefs);
            return list();
        }

        function getStatus() {
            return {
                storageKey,
                storageMode,
                recoveredFromCorruption,
                lastError,
                count: items.length,
            };
        }

        function list(filter = {}) {
            let result = items.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
            if (filter && typeof filter === "object") {
                if (typeof filter.kind === "string" && filter.kind && filter.kind !== "all") {
                    result = result.filter(item => item.kind === filter.kind);
                }
                if (typeof filter.pinned === "boolean") {
                    result = result.filter(item => Boolean(item.pinned) === filter.pinned);
                }
                if (typeof filter.enabled === "boolean") {
                    result = result.filter(item => Boolean(item.enabled) === filter.enabled);
                }
            }
            return result.map(clonePlain);
        }

        function get(id) {
            const found = items.find(item => item.id === id);
            return found ? clonePlain(found) : null;
        }

        function generateCopyName(baseName) {
            const existingNames = new Set(items.map(i => i.name));
            let candidate = `${baseName} (副本)`;
            let counter = 2;
            while (existingNames.has(candidate)) {
                candidate = `${baseName} (副本 ${counter})`;
                counter += 1;
            }
            return candidate.slice(0, 80);
        }

        function create(rawItem) {
            const schema = resolveSchema();
            const registry = resolveRegistry();
            if (hasForbiddenGuardCode(rawItem, schema, registry)) {
                return { ok: false, errors: ["自动守护禁止挂载高级代码言灵或脚本源码"], item: null };
            }
            const candidate = Object.assign({}, rawItem, {
                order: items.length,
                createdAt: Date.now(),
                updatedAt: Date.now(),
            });
            let nextItem = candidate;
            if (schema && typeof schema.validateYanling === "function") {
                const check = schema.validateYanling(candidate, registry);
                if (!check.ok) {
                    return { ok: false, errors: check.errors, item: null };
                }
                nextItem = check.item;
            }
            while (items.some(existing => existing.id === nextItem.id)) {
                nextItem.id = schema?.generateId ? schema.generateId("yl") : `yl_${Date.now()}_${items.length}`;
            }
            nextItem.order = items.length;
            items.push(nextItem);
            reindex();
            persist();
            const saved = clonePlain(nextItem);
            notify("create", saved);
            return { ok: true, item: saved, errors: [] };
        }

        function update(id, patch) {
            const idx = items.findIndex(item => item.id === id);
            if (idx < 0) {
                return { ok: false, errors: ["未找到指定的言灵条目"], item: null };
            }
            const existing = items[idx];
            if (existing.kind === "code" && patch && patch.kind === "guard") {
                return { ok: false, errors: ["高级代码言灵严格禁止转为自动守护规则"], item: null };
            }
            const schema = resolveSchema();
            const registry = resolveRegistry();
            const merged = Object.assign({}, clonePlain(existing), clonePlain(patch || {}), {
                id: existing.id,
                createdAt: existing.createdAt,
                updatedAt: Date.now(),
            });
            if (hasForbiddenGuardCode(merged, schema, registry)) {
                return { ok: false, errors: ["自动守护禁止挂载高级代码言灵或脚本源码"], item: null };
            }
            let nextItem = merged;
            if (schema && typeof schema.validateYanling === "function") {
                const check = schema.validateYanling(merged, registry);
                if (!check.ok) {
                    return { ok: false, errors: check.errors, item: null };
                }
                nextItem = check.item;
            }
            nextItem.order = existing.order;
            items[idx] = nextItem;
            reindex();
            persist();
            const saved = clonePlain(nextItem);
            notify("update", saved);
            return { ok: true, item: saved, errors: [] };
        }

        function remove(id) {
            const idx = items.findIndex(item => item.id === id);
            if (idx < 0) return { ok: false, removed: null };
            const [removed] = items.splice(idx, 1);
            reindex();
            persist();
            const out = clonePlain(removed);
            notify("remove", out);
            return { ok: true, removed: out };
        }

        function duplicate(id) {
            const idx = items.findIndex(item => item.id === id);
            if (idx < 0) return { ok: false, errors: ["未找到要复制的言灵条目"], item: null };
            const schema = resolveSchema();
            const source = clonePlain(items[idx]);
            const copy = Object.assign({}, source, {
                id: schema?.generateId ? schema.generateId("yl") : `yl_copy_${Date.now()}`,
                name: generateCopyName(source.name),
                pinned: false,
                createdAt: Date.now(),
                updatedAt: Date.now(),
            });
            items.splice(idx + 1, 0, copy);
            reindex();
            persist();
            const saved = clonePlain(copy);
            notify("duplicate", saved);
            return { ok: true, item: saved, errors: [] };
        }

        function moveByOffset(id, delta) {
            reindex();
            const idx = items.findIndex(item => item.id === id);
            if (idx < 0) return { ok: false, moved: false, items: list() };
            const nextIdx = idx + delta;
            if (nextIdx < 0 || nextIdx >= items.length) {
                return { ok: true, moved: false, items: list() };
            }
            const tmp = items[idx];
            items[idx] = items[nextIdx];
            items[nextIdx] = tmp;
            reindex();
            persist();
            const nextList = list();
            notify("reorder", nextList);
            return { ok: true, moved: true, items: nextList };
        }

        function moveUp(id) {
            return moveByOffset(id, -1);
        }

        function moveDown(id) {
            return moveByOffset(id, 1);
        }

        function togglePin(id, forceState) {
            const found = items.find(item => item.id === id);
            if (!found) return { ok: false, item: null };
            const nextPinned = typeof forceState === "boolean" ? forceState : !found.pinned;
            found.pinned = nextPinned;
            found.updatedAt = Date.now();
            persist();
            const saved = clonePlain(found);
            notify("pin", saved);
            return { ok: true, item: saved };
        }

        function toggleEnabled(id, forceState) {
            const found = items.find(item => item.id === id);
            if (!found) return { ok: false, item: null };
            const nextEnabled = typeof forceState === "boolean" ? forceState : !found.enabled;
            found.enabled = nextEnabled;
            found.updatedAt = Date.now();
            persist();
            const saved = clonePlain(found);
            notify("enable", saved);
            return { ok: true, item: saved };
        }

        function getPrefs() {
            return Object.assign({}, prefs);
        }

        function setPrefs(patch) {
            if (!patch || typeof patch !== "object") return getPrefs();
            prefs = normalizePrefs(Object.assign({}, prefs, clonePlain(patch)));
            persist();
            const out = getPrefs();
            notify("prefs", out);
            return out;
        }

        function isGlobalGuardPaused() {
            return Boolean(prefs.globalGuardPaused);
        }

        function setGlobalGuardPaused(paused) {
            return setPrefs({ globalGuardPaused: Boolean(paused) }).globalGuardPaused;
        }

        function resetAll() {
            items = [];
            prefs = Object.assign({}, DEFAULT_PREFS);
            recoveredFromCorruption = false;
            persist();
            notify("reset", null);
            return { ok: true };
        }

        loadFromStorage();

        return {
            STORAGE_KEY: storageKey,
            getStatus,
            reload: loadFromStorage,
            list,
            get,
            create,
            update,
            remove,
            duplicate,
            moveUp,
            moveDown,
            togglePin,
            toggleEnabled,
            getPrefs,
            setPrefs,
            isGlobalGuardPaused,
            setGlobalGuardPaused,
            resetAll,
            subscribe,
        };
    }

    return {
        STORAGE_KEY,
        DEFAULT_PREFS,
        createStore,
    };
});
