/** Audited reversible wardrobe transaction primitives for story launch adapters. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryClothingAdapter = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const UPPER_SLOTS = Object.freeze(["over_upper", "upper", "under_upper"]);
    const LOWER_SLOTS = Object.freeze(["over_lower", "lower", "under_lower"]);
    const WET_FIELDS = Object.freeze([
        "overupperwet", "overupperwetstage", "upperwet", "upperwetstage",
        "underupperwet", "underupperwetstage", "overlowerwet", "overlowerwetstage",
        "lowerwet", "lowerwetstage", "underlowerwet", "underlowerwetstage",
    ]);

    function cloneValue(value, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        const copy = Array.isArray(value) ? [] : {};
        seen.set(value, copy);
        Object.keys(value).forEach(key => { copy[key] = cloneValue(value[key], seen); });
        return copy;
    }

    function equalValue(left, right, seen = new Map()) {
        if (Object.is(left, right)) return true;
        if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
        if (Array.isArray(left) !== Array.isArray(right)) return false;
        let rights = seen.get(left);
        if (rights?.has(right)) return true;
        if (!rights) { rights = new Set(); seen.set(left, rights); }
        rights.add(right);
        const leftKeys = Object.keys(left);
        const rightKeys = Object.keys(right);
        return leftKeys.length === rightKeys.length && leftKeys.every(key =>
            Object.prototype.hasOwnProperty.call(right, key) && equalValue(left[key], right[key], seen));
    }

    function diagnostic(code, message, detail) {
        return { ok: false, diagnostics: [{ code, message, ...(detail || {}) }] };
    }

    function itemTypes(item) {
        if (Array.isArray(item?.type)) return item.type;
        return typeof item?.type === "string" ? [item.type] : [];
    }

    function reversibleItem(item) {
        const types = itemTypes(item);
        return !!item && typeof item === "object" && item.cursed !== 1
            && item.name !== "naked" && !types.includes("naked")
            && !types.includes("broken") && !types.includes("split");
    }

    function conservativeItem(item) {
        return reversibleItem(item) && Number(item.exposed) === 0;
    }

    function coverageFor(slot, item) {
        const covered = new Set();
        if (UPPER_SLOTS.includes(slot) && conservativeItem(item)) covered.add("upper");
        if (LOWER_SLOTS.includes(slot) && conservativeItem(item)) covered.add("lower");
        if (item?.outfitPrimary && typeof item.outfitPrimary === "object") {
            for (const [pieceSlot, pieceName] of Object.entries(item.outfitPrimary)) {
                if (["broken", "split"].includes(pieceName)) continue;
                if (UPPER_SLOTS.includes(pieceSlot)) covered.add("upper");
                if (LOWER_SLOTS.includes(pieceSlot)) covered.add("lower");
            }
        }
        return covered;
    }

    function currentCoverage(worn) {
        const covered = new Set();
        for (const slot of [...UPPER_SLOTS, ...LOWER_SLOTS]) {
            for (const part of coverageFor(slot, worn?.[slot])) covered.add(part);
        }
        return covered;
    }

    function affectedSlots(slot, item) {
        const slots = new Set([slot]);
        if (item?.outfitPrimary && typeof item.outfitPrimary === "object") {
            Object.keys(item.outfitPrimary).forEach(value => slots.add(value));
        }
        return slots;
    }

    function cursedConflict(worn, slot, item) {
        for (const affected of affectedSlots(slot, item)) {
            if (worn?.[affected]?.cursed === 1) return affected;
        }
        const current = worn?.[slot];
        if (current?.outfitPrimary && typeof current.outfitPrimary === "object") {
            for (const affected of Object.keys(current.outfitPrimary)) {
                if (worn?.[affected]?.cursed === 1) return affected;
            }
        }
        return null;
    }

    function normalizeRequirements(requirements) {
        if (requirements == null) return [];
        if (!Array.isArray(requirements)) throw new Error("requiredItems must be an array");
        return requirements.map((requirement, index) => {
            if (!requirement || typeof requirement.slot !== "string"
                || typeof requirement.test !== "function") {
                throw new Error(`invalid required item at index ${index}`);
            }
            return { id: String(requirement.id || `item-${index}`), slot: requirement.slot, test: requirement.test };
        });
    }

    function findPlan(snapshot, host, options) {
        const worn = snapshot?.worn;
        if (!worn || typeof worn !== "object") return diagnostic("invalid-clothing-state", "Host worn state is unavailable.");
        const requirements = normalizeRequirements(options.requiredItems);
        const missingRequirements = requirements.filter(requirement => !requirement.test(worn[requirement.slot]));
        const neededCoverage = options.ensureCovered === false ? new Set() : new Set(["upper", "lower"]);
        for (const covered of currentCoverage(worn)) neededCoverage.delete(covered);
        if (!missingRequirements.length && !neededCoverage.size) return { ok: true, changed: false, selections: [] };

        const candidateSlots = new Set([...UPPER_SLOTS, ...LOWER_SLOTS, ...missingRequirements.map(item => item.slot)]);
        const candidates = [];
        for (const slot of candidateSlots) {
            const items = host.listWardrobe(slot);
            if (!Array.isArray(items)) return diagnostic("invalid-wardrobe-state", "Host wardrobe state is unavailable.", { slot });
            items.forEach((item, index) => {
                if (!reversibleItem(item)) return;
                const covers = coverageFor(slot, item);
                const satisfies = missingRequirements.filter(req => req.slot === slot && req.test(item)).map(req => req.id);
                if ((covers.size || satisfies.length) && !cursedConflict(worn, slot, item)) {
                    candidates.push({ slot, index, item: cloneValue(item), covers, satisfies });
                }
            });
        }

        const uncovered = new Set(neededCoverage);
        const unsatisfied = new Set(missingRequirements.map(item => item.id));
        const selections = [];
        while (uncovered.size || unsatisfied.size) {
            let best = null;
            let bestScore = 0;
            for (const candidate of candidates) {
                if (selections.some(selected => selected.slot === candidate.slot)) continue;
                const score = [...candidate.covers].filter(value => uncovered.has(value)).length
                    + candidate.satisfies.filter(value => unsatisfied.has(value)).length;
                if (score > bestScore) { best = candidate; bestScore = score; }
            }
            if (!best) break;
            selections.push(best);
            best.covers.forEach(value => uncovered.delete(value));
            best.satisfies.forEach(value => unsatisfied.delete(value));
        }
        if (uncovered.size || unsatisfied.size) {
            const cursedSlots = [...candidateSlots].filter(slot => worn[slot]?.cursed === 1);
            if (cursedSlots.length) {
                return diagnostic("cursed-clothing-conflict", "Cursed clothing prevents a reversible native wear operation.", { slots: cursedSlots });
            }
            return diagnostic("no-reversible-conservative-outfit",
                "No reversible conservative outfit is already present in the selected wardrobe.",
                { missingCoverage: [...uncovered], missingRequirements: [...unsatisfied] });
        }
        return { ok: true, changed: true, selections };
    }

    function assertSync(value, operation) {
        if (value && typeof value.then === "function") throw new Error(`${operation} must be synchronous`);
        return value;
    }

    function transactionError(code, message) {
        const error = new Error(message);
        error.code = code;
        return error;
    }

    function createTransaction(host, options = {}) {
        const api = host || {};
        for (const method of ["readSnapshot", "restoreSnapshot", "listWardrobe", "wearFromWardrobe",
            "recalculateExposure", "readExposure", "readWorn"]) {
            if (typeof api[method] !== "function") {
                const code = method === "recalculateExposure"
                    ? "native-exposure-api-unavailable"
                    : "native-clothing-api-unavailable";
                return diagnostic(code, `Host clothing bridge requires ${method}().`, { operation: method });
            }
        }
        const snapshot = assertSync(api.readSnapshot(), "readSnapshot");
        const initialExposure = api.readExposure();
        if ((!Array.isArray(options.requiredItems) || options.requiredItems.length === 0)
            && initialExposure && Number(initialExposure.exposed) < 1
            && Number(initialExposure.exposedRaw) < 1) {
            return { ok: true, changed: false, snapshot, selections: [], writes: [] };
        }
        const planned = findPlan(snapshot, api, options);
        if (!planned.ok) return planned;
        if (!planned.changed) return { ok: true, changed: false, snapshot, selections: [], writes: [] };

        let applied = false;
        const compensate = () => {
            if (!applied) return true;
            assertSync(api.restoreSnapshot(cloneValue(snapshot)), "restoreSnapshot");
            applied = false;
            return true;
        };
        const apply = () => {
            if (applied) throw transactionError("clothing-transaction-already-applied", "Clothing transaction was already applied.");
            applied = true;
            try {
                for (const selection of planned.selections) {
                    const current = api.listWardrobe(selection.slot);
                    const index = current.findIndex(item => equalValue(item, selection.item));
                    if (index < 0) throw transactionError("wardrobe-item-changed", `Wardrobe item changed before applying ${selection.slot}.`);
                    const wornBefore = cloneValue(api.readWorn()?.[selection.slot]);
                    assertSync(api.wearFromWardrobe(selection.slot, index), "wearFromWardrobe");
                    const worn = api.readWorn();
                    if (equalValue(wornBefore, worn?.[selection.slot])
                        || worn?.[selection.slot]?.name !== selection.item.name) {
                        throw transactionError("native-clothing-rejected", `Host rejected clothing for ${selection.slot}.`);
                    }
                }
                assertSync(api.recalculateExposure(), "recalculateExposure");
                const exposure = api.readExposure();
                if (!exposure || !(Number(exposure.exposed) < 1) || !(Number(exposure.exposedRaw) < 1)) {
                    throw transactionError("exposure-recheck-failed", "Native exposure recheck did not produce a conservative outfit.");
                }
                return true;
            } catch (error) {
                try { compensate(); } catch (restoreError) { error.restoreError = restoreError; }
                throw error;
            }
        };
        return {
            ok: true, changed: true, snapshot, selections: planned.selections.map(selection => ({
                slot: selection.slot, index: selection.index, item: cloneValue(selection.item),
            })), writes: [], apply, compensate,
        };
    }

    function browserHost(root) {
        const getV = () => root.State?.variables || root.V;
        const topLevelKeys = ["worn", "wardrobe", "wardrobes", "store", "outfit", "wear_outfit",
            "wardrobe_location", ...WET_FIELDS];
        const readSnapshot = () => {
            const V = getV();
            if (!V) return null;
            const values = {};
            const exists = {};
            topLevelKeys.forEach(key => {
                exists[key] = Object.prototype.hasOwnProperty.call(V, key);
                if (exists[key]) values[key] = cloneValue(V[key]);
            });
            return { worn: cloneValue(V.worn), values, exists };
        };
        const restoreSnapshot = snapshot => {
            const V = getV();
            topLevelKeys.forEach(key => {
                if (snapshot.exists[key]) V[key] = cloneValue(snapshot.values[key]);
                else delete V[key];
            });
            // Derived exposure fields are intentionally never restored by direct writes.
            if (typeof root?.exposure === "function") root.exposure();
            else if (typeof recalculateExposure === "function") recalculateExposure();
            return true;
        };
        const selectedWardrobe = () => {
            const V = getV();
            if (typeof root.selectWardrobe === "function") return root.selectWardrobe();
            return !V.wardrobe_location || V.wardrobe_location === "wardrobe" || !V.wardrobes?.[V.wardrobe_location]
                ? V.wardrobe : V.wardrobes[V.wardrobe_location];
        };
        const wikifier = root?.Wikifier || root?.SugarCube?.Wikifier;
        const wearFromWardrobe = wikifier && typeof wikifier.wikifyEval === "function"
            ? (slot, index) => {
                const allSlots = root?.setup?.clothingLayer?.all || Object.keys(getV()?.worn || {});
                if (!allSlots.includes(slot) || !Number.isInteger(index) || index < 0) {
                    throw transactionError("invalid-native-wear-request", "Invalid native wardrobe wear request.");
                }
                return wikifier.wikifyEval(`<<generalWearFromWardrobe ${JSON.stringify(slot)} ${Number(index)}>>`);
            }
            : null;
        const hasExposureMacro = Boolean(
            wikifier
            && typeof wikifier.wikifyEval === "function"
            && (root?.Macro?.has?.("exposure") || root?.SugarCube?.Macro?.has?.("exposure")),
        );
        const recalculateExposure = typeof root?.exposure === "function"
            ? () => root.exposure()
            : (hasExposureMacro ? () => wikifier.wikifyEval("<<exposure>>") : null);
        return {
            readSnapshot,
            restoreSnapshot,
            listWardrobe: slot => cloneValue(selectedWardrobe()?.[slot] || []),
            readWorn: () => getV()?.worn,
            readExposure: () => ({ exposed: getV()?.exposed, exposedRaw: getV()?.exposedRaw }),
            wearFromWardrobe,
            recalculateExposure,
        };
    }

    return {
        UPPER_SLOTS, LOWER_SLOTS, WET_FIELDS, cloneValue, equalValue, reversibleItem,
        conservativeItem, coverageFor, currentCoverage, affectedSlots, cursedConflict,
        findPlan, createTransaction, browserHost,
    };
});
