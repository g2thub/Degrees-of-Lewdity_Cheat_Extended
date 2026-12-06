/** Declarative Schema v2 Launch Recipe contract and v1->v2 normalization. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEStoryRecipeSchema = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryRecipeSchemaRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const SCHEMA_VERSION = 2;

    const INTERACTION_FORMS = Object.freeze([
        Object.freeze({ id: "named-npc", titleZhCN: "具名 NPC", title: "Named NPC", order: 1 }),
        Object.freeze({ id: "random-encounter", titleZhCN: "随机与异种遭遇", title: "Random Encounter", order: 2 }),
        Object.freeze({ id: "storyline", titleZhCN: "故事线", title: "Storyline", order: 3 }),
        Object.freeze({ id: "occupation-activity", titleZhCN: "职业活动", title: "Occupation & Activity", order: 4 }),
        Object.freeze({ id: "physiology-supernatural", titleZhCN: "生理心理与超自然", title: "Physiology & Supernatural", order: 5 }),
        Object.freeze({ id: "time-weather-festival", titleZhCN: "时间天气与节日", title: "Time, Weather & Festival", order: 6 }),
        Object.freeze({ id: "captivity-ending", titleZhCN: "囚禁与结局", title: "Captivity & Ending", order: 7 }),
    ]);

    const INTERACTION_FORM_IDS = Object.freeze(INTERACTION_FORMS.map(item => item.id));
    const INTERACTION_FORM_MAP = Object.freeze(
        Object.fromEntries(INTERACTION_FORMS.map(item => [item.id, item]))
    );

    const PLAYABILITY_TIERS = Object.freeze(["L1", "L2"]);
    const VERIFICATION_MODES = Object.freeze(["simulated-host", "browser-smoke"]);
    const LAUNCH_MODES = Object.freeze(["sandbox", "live"]);
    const TRIGGER_TYPES = Object.freeze(["passage", "pool-pin", "widget", "chain"]);
    const RISK_LEVELS = Object.freeze(["R0", "R1", "R2", "R3"]);
    const ALLOWED_SETUP_KEYS = Object.freeze([
        "location", "bus", "weather", "outside", "inwater", "time",
        "npcs", "items", "inventory", "clothing", "wardrobe",
        "flags", "stage", "variables", "temporary", "chastity",
    ]);

    const INTERACTION_FORM_SET = new Set(INTERACTION_FORM_IDS);
    const PLAYABILITY_TIER_SET = new Set(PLAYABILITY_TIERS);
    const VERIFICATION_MODE_SET = new Set(VERIFICATION_MODES);
    const LAUNCH_MODE_SET = new Set(LAUNCH_MODES);
    const TRIGGER_TYPE_SET = new Set(TRIGGER_TYPES);
    const RISK_LEVEL_SET = new Set(RISK_LEVELS);
    const ALLOWED_SETUP_KEY_SET = new Set(ALLOWED_SETUP_KEYS);

    const LEGACY_L2_LIST = [
        { eventId: "dol-0.5.10.12:dance-studio:dancing-lesson", adapterKey: "CEStoryB1DancingLesson", entryPassage: "Dance Studio", storyStart: "Dancing Lesson" },
        { eventId: "dol-0.5.10.12:dance-studio:heel-lesson", adapterKey: "CEStoryD1HeelLesson", entryPassage: "Dance Studio", storyStart: "Heel Lesson" },
        { eventId: "dol-0.5.10.12:dance-studio:yoga-class", adapterKey: "CEStoryB2YogaClass", entryPassage: "Dance Studio", storyStart: "Yoga Classes Change Room" },
        { eventId: "dol-0.5.10.12:soup-kitchen:maths-help", adapterKey: "CEStoryC1SoupKitchenMaths", entryPassage: "Soup Kitchen", storyStart: "Soup Kitchen Maths" },
        { eventId: "dol-0.5.10.12:market:stall-rent", adapterKey: "CEStoryD2StallRent", entryPassage: "Connudatus Street", storyStart: "Stall Rent" },
        { eventId: "dol-0.5.10.12:school-project:maths", adapterKey: "CEStoryW2MathsProject", entryPassage: "School Library", storyStart: "Maths Project" },
        { eventId: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro", adapterKey: "CEStoryMineAdapter", entryPassage: "Mine Intro", storyStart: "Mine Intro" },
        { eventId: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines", adapterKey: "CEStoryMineAdapter", entryPassage: "Mine Return", storyStart: "Mine" },
        { eventId: "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape", adapterKey: "CEStoryMineAdapter", entryPassage: "Mine Escape", storyStart: "Mine Escape" },
    ];
    const LEGACY_L2_ADAPTERS = Object.freeze(
        Object.fromEntries(LEGACY_L2_LIST.map(item => [
            item.eventId,
            Object.freeze({ ...item, playabilityTier: "L2", triggerKind: "chain" }),
        ]))
    );
    const LEGACY_L2_ADAPTER_KEYS = new Set(LEGACY_L2_LIST.map(item => item.adapterKey));

    const V1_SERIES_PREFIX_FORMS = [
        ["seasonal-", "time-weather-festival"],
        ["asylum-", "captivity-ending"],
        ["prison-", "captivity-ending"],
        ["hopeless-cycle", "captivity-ending"],
        ["monster-tower", "captivity-ending"],
        ["pirate-punishments", "captivity-ending"],
        ["pirate-return-escape", "captivity-ending"],
        ["islander-contact-captivity", "captivity-ending"],
        ["underground-", "captivity-ending"],
        ["exhibition-", "physiology-supernatural"],
        ["masturbation-", "physiology-supernatural"],
        ["nightmare-", "physiology-supernatural"],
        ["pregnancy-", "physiology-supernatural"],
        ["tentacle-world-", "physiology-supernatural"],
        ["adult-shop-", "occupation-activity"],
        ["brothel-", "occupation-activity"],
        ["cafe-", "occupation-activity"],
        ["clothing-shop-", "occupation-activity"],
        ["dance-studio-", "occupation-activity"],
        ["docks-", "occupation-activity"],
        ["farm-house-", "occupation-activity"],
        ["farmers-centre-", "occupation-activity"],
        ["livestock-jobs-", "occupation-activity"],
        ["market-stall-", "occupation-activity"],
        ["photography-", "occupation-activity"],
        ["pound-", "occupation-activity"],
        ["riding-", "occupation-activity"],
        ["strip-club-", "occupation-activity"],
        ["school-", "storyline"],
        ["smuggler-", "storyline"],
        ["rent-home-", "storyline"],
        ["orphanage-", "storyline"],
        ["hospital-", "storyline"],
        ["museum-", "storyline"],
        ["police-", "storyline"],
        ["island-arrival-", "storyline"],
        ["island-construction-", "storyline"],
        ["pirate-arrival-", "storyline"],
        ["forest-shop-", "storyline"],
    ];

    function cloneJsonValue(value) {
        if (Array.isArray(value)) return value.map(cloneJsonValue);
        if (isPlainObject(value)) {
            const out = {};
            for (const [key, item] of Object.entries(value)) out[key] = cloneJsonValue(item);
            return out;
        }
        return value;
    }

    function inferInteractionForm(entry) {
        if (entry.interactionForm !== undefined) return entry.interactionForm;
        const seriesSlug = String(entry.seriesId || "").replace(/^dol-[^:]+:/, "");
        for (const [prefix, form] of V1_SERIES_PREFIX_FORMS) {
            if (seriesSlug.startsWith(prefix)) return form;
        }
        if (entry.seriesCategory === "Character and Relationship Series") return "named-npc";
        return "random-encounter";
    }

    function normalizeTags(rawTags) {
        if (rawTags === undefined) return [];
        if (!Array.isArray(rawTags)) return rawTags;
        if (rawTags.some(tag => typeof tag !== "string")) return [...rawTags];
        const seen = new Set();
        const result = [];
        for (const tag of rawTags) {
            const trimmed = tag.trim();
            if (!trimmed) return [...rawTags];
            if (!seen.has(trimmed)) {
                seen.add(trimmed);
                result.push(trimmed);
            }
        }
        return result;
    }

    function normalizeTrigger(entry, legacy, resolvedAdapterKey) {
        if (entry.trigger !== undefined) {
            if (!isPlainObject(entry.trigger)) return entry.trigger;
            const cloned = cloneJsonValue(entry.trigger);
            if (!cloned.kind && isNonEmptyString(cloned.type)) {
                cloned.kind = cloned.type;
                delete cloned.type;
            }
            return cloned;
        }
        const entryPassage = firstNonEmptyString([entry.entryPassage, legacy?.entryPassage, entry.storyStart]);
        const storyStart = firstNonEmptyString([entry.storyStart, legacy?.storyStart, entryPassage]);
        if (legacy || LEGACY_L2_ADAPTER_KEYS.has(resolvedAdapterKey)) {
            return {
                kind: "chain",
                adapterKey: resolvedAdapterKey || legacy.adapterKey,
                entryPassage,
                storyStart,
                target: storyStart || entryPassage,
            };
        }
        return {
            kind: "passage",
            passage: storyStart || entryPassage,
            entryPassage,
            storyStart,
            target: storyStart || entryPassage,
        };
    }

    function normalizeRecipe(entry) {
        if (!isPlainObject(entry)) {
            throw new TypeError("normalizeRecipe requires a plain object entry");
        }
        const legacy = isNonEmptyString(entry.eventId) ? LEGACY_L2_ADAPTERS[entry.eventId] : null;
        const resolvedAdapterKey = firstNonEmptyString([entry.adapterKey, legacy?.adapterKey, "CEStoryDirectEntry"]);
        const isLegacyL2 = Boolean(legacy) || LEGACY_L2_ADAPTER_KEYS.has(resolvedAdapterKey);
        const interactionForm = inferInteractionForm(entry);
        const groupId = entry.groupId !== undefined ? entry.groupId : firstNonEmptyString([entry.seriesId]);
        const groupTitle = entry.groupTitle !== undefined
            ? entry.groupTitle
            : firstNonEmptyString([entry.seriesTitle, groupId]);
        const groupTitleZhCN = entry.groupTitleZhCN !== undefined
            ? entry.groupTitleZhCN
            : firstNonEmptyString([entry.seriesTitleZhCN, groupTitle, groupId]);
        const playabilityTier = entry.playabilityTier !== undefined
            ? entry.playabilityTier
            : (isLegacyL2 ? "L2" : "L1");
        const defaultMode = entry.defaultMode !== undefined
            ? entry.defaultMode
            : ((["R2", "R3"].includes(entry.riskLevel) || interactionForm === "captivity-ending") ? "sandbox" : "live");
        const isCommitForbidden = entry.riskLevel === "R3" || interactionForm === "captivity-ending";
        const allowCommit = isCommitForbidden
            ? false
            : (entry.allowCommit !== undefined ? entry.allowCommit : false);
        const setup = entry.setup !== undefined
            ? (isPlainObject(entry.setup) ? cloneJsonValue(entry.setup) : entry.setup)
            : {};

        const normalized = cloneJsonValue(entry);
        normalized.schemaVersion = SCHEMA_VERSION;
        if (resolvedAdapterKey && !normalized.adapterKey) normalized.adapterKey = resolvedAdapterKey;
        normalized.interactionForm = interactionForm;
        normalized.groupId = groupId;
        if (groupTitle) normalized.groupTitle = groupTitle;
        if (groupTitleZhCN) normalized.groupTitleZhCN = groupTitleZhCN;
        normalized.tags = normalizeTags(entry.tags);
        normalized.playabilityTier = playabilityTier;
        if (entry.verificationMode !== undefined) {
            normalized.verificationMode = entry.verificationMode;
        } else if (playabilityTier === "L2") {
            normalized.verificationMode = "simulated-host";
        }
        normalized.defaultMode = defaultMode;
        normalized.trigger = normalizeTrigger(entry, legacy, resolvedAdapterKey);
        normalized.setup = setup;
        normalized.allowCommit = allowCommit;
        if (!Array.isArray(normalized.requirements)) normalized.requirements = [];
        return normalized;
    }

    function resolveTriggerTarget(entry) {
        const trigger = isPlainObject(entry?.trigger) ? entry.trigger : {};
        const kind = firstNonEmptyString([trigger.kind, trigger.type]);
        if (kind === "pool-pin") {
            const poolPassage = firstNonEmptyString([trigger.poolPassage]);
            const poolWidget = firstNonEmptyString([trigger.poolWidget]);
            const pool = firstNonEmptyString([
                trigger.pool,
                trigger.poolName,
                poolPassage,
                poolWidget,
                trigger.entryPassage,
                entry?.entryPassage,
            ]);
            const entryPassage = firstNonEmptyString([trigger.entryPassage, entry?.entryPassage, poolPassage]);
            const pinId = firstNonEmptyString([
                trigger.pinId,
                trigger.poolEventId,
                trigger.event,
                trigger.target,
                trigger.eventId,
            ]);
            return {
                kind: "pool-pin",
                pool,
                pinId,
                poolPassage,
                poolWidget,
                entryPassage,
                target: pinId,
            };
        }
        if (kind === "widget") {
            const widget = firstNonEmptyString([trigger.widgetName, trigger.widget, trigger.target]);
            const containerPassage = firstNonEmptyString([
                trigger.containerPassage,
                trigger.entryPassage,
                trigger.passage,
            ]);
            const followPassage = firstNonEmptyString([
                trigger.followPassage,
                trigger.nextPassage,
                trigger.redirectTarget,
            ]);
            return {
                kind: "widget",
                widget,
                containerPassage,
                followPassage,
                target: followPassage || containerPassage || widget,
            };
        }
        if (kind === "chain") {
            const adapterKey = firstNonEmptyString([trigger.adapterKey, entry?.adapterKey]);
            const entryPassage = firstNonEmptyString([
                trigger.entryPassage,
                entry?.entryPassage,
                trigger.storyStart,
                entry?.storyStart,
                trigger.target,
            ]);
            const storyStart = firstNonEmptyString([
                trigger.storyStart,
                entry?.storyStart,
                trigger.passage,
                trigger.target,
                entryPassage,
            ]);
            return {
                kind: "chain",
                adapterKey,
                entryPassage,
                storyStart,
                target: storyStart || entryPassage || adapterKey,
            };
        }
        const passage = firstNonEmptyString([
            trigger.passage,
            trigger.target,
            trigger.storyStart,
            entry?.storyStart,
            trigger.entryPassage,
            entry?.entryPassage,
        ]);
        const entryPassage = firstNonEmptyString([trigger.entryPassage, entry?.entryPassage, passage]);
        const storyStart = firstNonEmptyString([trigger.storyStart, entry?.storyStart, passage]);
        return {
            kind: kind || "passage",
            passage,
            entryPassage,
            storyStart,
            target: passage,
        };
    }

    function formatWriteEntry(write) {
        if (!write || typeof write.path !== "string") return "";
        let value;
        try { value = JSON.stringify(write.value); } catch { value = String(write.value); }
        return `${write.path} -> ${value}`;
    }

    function formatWriteSummary(writes, limit = 8) {
        if (!Array.isArray(writes) || writes.length === 0) return "";
        const lines = writes.slice(0, limit).map(write => `- ${formatWriteEntry(write)}`).filter(Boolean);
        if (writes.length > limit) {
            const extraPaths = writes.slice(limit).map(w => w?.path).filter(Boolean).join(", ");
            lines.push(`- ...其余 ${writes.length - limit} 项：${extraPaths}`);
        }
        return lines.join("\n");
    }

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    function firstNonEmptyString(candidates) {
        for (const value of candidates) {
            if (isNonEmptyString(value)) return value.trim();
        }
        return "";
    }

    function validateTrigger(trigger, entry, label, errors) {
        if (!isPlainObject(trigger)) {
            errors.push(`${label} requires trigger object`);
            return;
        }
        if (!TRIGGER_TYPE_SET.has(trigger.kind)) {
            errors.push(`${label} has invalid trigger.kind: ${trigger.kind}`);
            return;
        }
        const resolved = resolveTriggerTarget({ ...entry, trigger });
        if (trigger.kind === "passage") {
            if (!resolved.passage) {
                errors.push(`${label} passage trigger requires passage or target`);
            }
            return;
        }
        if (trigger.kind === "pool-pin") {
            if (!resolved.pool) {
                errors.push(`${label} pool-pin trigger requires pool`);
            }
            if (!resolved.pinId) {
                errors.push(`${label} pool-pin trigger requires poolEventId or event`);
            }
            return;
        }
        if (trigger.kind === "widget") {
            if (!resolved.widget) {
                errors.push(`${label} widget trigger requires widget`);
            }
            return;
        }
        if (trigger.kind === "chain") {
            const hasTarget = Boolean(firstNonEmptyString([
                trigger.adapterKey, entry.adapterKey, trigger.target, trigger.storyStart, trigger.entryPassage,
            ]));
            const hasSteps = Array.isArray(trigger.steps) && trigger.steps.length > 0;
            if (!hasTarget && !hasSteps) {
                errors.push(`${label} chain trigger requires adapterKey, target, or steps`);
            }
        }
    }

    function validateSetup(setup, label, errors, options = {}) {
        if (!isPlainObject(setup)) {
            errors.push(`${label} requires setup object`);
            return;
        }
        const rawAllowed = options?.allowedSetupKeys;
        const extraAllowed = rawAllowed instanceof Set
            ? rawAllowed
            : (rawAllowed && typeof rawAllowed[Symbol.iterator] === "function" ? new Set(rawAllowed) : null);
        for (const key of Object.keys(setup)) {
            if (!ALLOWED_SETUP_KEY_SET.has(key) && (!extraAllowed || !extraAllowed.has(key))) {
                errors.push(`${label} has unknown setup key: ${key}`);
            }
        }
        if (setup.npcs !== undefined && !Array.isArray(setup.npcs) && !isPlainObject(setup.npcs)) {
            errors.push(`${label} setup.npcs must be an array or object`);
        }
        if (setup.variables !== undefined && !isPlainObject(setup.variables)) {
            errors.push(`${label} setup.variables must be an object`);
        }
        if (setup.chastity !== undefined && typeof setup.chastity !== "boolean" && !isPlainObject(setup.chastity)) {
            errors.push(`${label} setup.chastity must be a boolean or object`);
        }
    }

    function collectRecipeErrors(entry, options = {}) {
        const errors = [];
        if (!isPlainObject(entry)) {
            errors.push("recipe must be a plain object");
            return errors;
        }
        const label = isNonEmptyString(entry.eventId) ? entry.eventId : "<unknown>";
        if (!isNonEmptyString(entry.eventId)) errors.push(`${label} requires eventId`);
        if (entry.schemaVersion !== undefined && entry.schemaVersion !== SCHEMA_VERSION) {
            errors.push(`${label} has invalid schemaVersion: ${entry.schemaVersion}`);
        }
        if (!firstNonEmptyString([entry.title, entry.titleZhCN])) {
            errors.push(`${label} requires title or titleZhCN`);
        }
        if (!INTERACTION_FORM_SET.has(entry.interactionForm)) {
            errors.push(`${label} has invalid interactionForm: ${entry.interactionForm}`);
        }
        if (!isNonEmptyString(entry.groupId)) errors.push(`${label} requires groupId`);
        if (entry.groupTitleZhCN !== undefined && !isNonEmptyString(entry.groupTitleZhCN)) {
            errors.push(`${label} groupTitleZhCN must be a non-empty string`);
        }
        if (!Array.isArray(entry.tags) || entry.tags.some(tag => !isNonEmptyString(tag))) {
            errors.push(`${label} requires tags[] of non-empty strings`);
        }
        if (!PLAYABILITY_TIER_SET.has(entry.playabilityTier)) {
            errors.push(`${label} has invalid playabilityTier: ${entry.playabilityTier}`);
        }
        if (entry.verificationMode !== undefined && !VERIFICATION_MODE_SET.has(entry.verificationMode)) {
            errors.push(`${label} has invalid verificationMode: ${entry.verificationMode}`);
        }
        if (!LAUNCH_MODE_SET.has(entry.defaultMode)) {
            errors.push(`${label} has invalid defaultMode: ${entry.defaultMode}`);
        }
        if (!RISK_LEVEL_SET.has(entry.riskLevel)) {
            errors.push(`${label} has invalid riskLevel: ${entry.riskLevel}`);
        }
        if (entry.gameVersion !== undefined && !isNonEmptyString(entry.gameVersion)) {
            errors.push(`${label} gameVersion must be a non-empty string`);
        }
        if (typeof entry.allowCommit !== "boolean") {
            errors.push(`${label} requires boolean allowCommit`);
        } else if ((entry.riskLevel === "R3" || entry.interactionForm === "captivity-ending") && entry.allowCommit === true) {
            errors.push(`${label} forbids allowCommit=true for ${entry.riskLevel}/${entry.interactionForm}`);
        }
        validateTrigger(entry.trigger, entry, label, errors);
        validateSetup(entry.setup, label, errors, options);
        return errors;
    }

    function validateRecipe(entry, options = {}) {
        const errors = collectRecipeErrors(entry, options);
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    function validateCatalog(entries, options = {}) {
        const errors = [];
        if (!Array.isArray(entries)) {
            errors.push("catalog entries must be an array");
            return Object.freeze({ valid: false, errors: Object.freeze(errors) });
        }
        const ids = new Set();
        for (const entry of entries) {
            errors.push(...collectRecipeErrors(entry, options));
            if (isPlainObject(entry) && isNonEmptyString(entry.eventId)) {
                if (ids.has(entry.eventId)) errors.push(`duplicate eventId: ${entry.eventId}`);
                ids.add(entry.eventId);
            }
        }
        return Object.freeze({ valid: errors.length === 0, errors: Object.freeze(errors) });
    }

    return {
        SCHEMA_VERSION,
        INTERACTION_FORMS,
        INTERACTION_FORM_IDS,
        INTERACTION_FORM_MAP,
        PLAYABILITY_TIERS,
        VERIFICATION_MODES,
        LAUNCH_MODES,
        TRIGGER_TYPES,
        RISK_LEVELS,
        ALLOWED_SETUP_KEYS,
        LEGACY_L2_ADAPTERS,
        resolveTriggerTarget,
        formatWriteEntry,
        formatWriteSummary,
        normalizeRecipe,
        validateRecipe,
        validateCatalog,
    };
});
