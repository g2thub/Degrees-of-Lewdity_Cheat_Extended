/** Chastity Override catalog helpers, auto-equip in sandbox, and live confirmation guards. */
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
            setup.CEStoryChastityOverride = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEStoryChastityOverrideRegister";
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

    function freezeDeep(value) {
        if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
        for (const child of Object.values(value)) freezeDeep(child);
        return Object.freeze(value);
    }

    const GENITAL_CHASTITY_ITEMS = freezeDeep([
        {
            index: 0,
            slot: "genitals",
            name: "naked",
            name_cap: "Naked",
            variable: "naked",
            integrity: 0,
            integrity_max: 0,
            reveal: 1,
            state: 0,
            state_base: 0,
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 1,
            vagina_exposed_base: 1,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["naked"],
            gender: "n",
            cost: 0,
            cursed: 0,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            origin: 0,
        },
        {
            index: 1,
            slot: "genitals",
            name: "chastity belt",
            name_cap: "Chastity belt",
            variable: "chastitybelt",
            integrity: 2000,
            integrity_max: 2000,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 0,
            exposed_base: 0,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "hidden", "constricting"],
            anal_shield: 0,
            gender: "f",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "metal",
            origin: 0,
        },
        {
            index: 2,
            slot: "genitals",
            name: "chastity cage",
            name_cap: "Chastity cage",
            variable: "chastitycage",
            integrity: 2000,
            integrity_max: 2000,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "cage"],
            anal_shield: null,
            gender: "m",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "metal",
            origin: 0,
        },
        {
            index: 3,
            slot: "genitals",
            name: "gold chastity belt",
            name_cap: "Gold chastity belt",
            variable: "goldchastitybelt",
            integrity: 6000,
            integrity_max: 6000,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 0,
            exposed_base: 0,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "hidden", "constricting"],
            anal_shield: 0,
            gender: "f",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "metal",
            origin: 0,
        },
        {
            index: 4,
            slot: "genitals",
            name: "fetish chastity belt",
            name_cap: "Fetish Chastity belt",
            variable: "chastitybeltfetish",
            integrity: 1500,
            integrity_max: 1500,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 0,
            exposed_base: 0,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "hidden", "constricting"],
            anal_shield: 0,
            gender: "f",
            cost: 10000,
            cursed: 0,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "plastic",
            origin: 0,
        },
        {
            index: 5,
            slot: "genitals",
            name: "fetish chastity cage",
            name_cap: "Fetish Chastity cage",
            variable: "chastitycagefetish",
            integrity: 1500,
            integrity_max: 1500,
            reveal: 10000,
            state: "waist",
            state_base: "waist",
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "cage"],
            anal_shield: null,
            gender: "m",
            cost: 10000,
            cursed: 0,
            colour: 0,
            accessory: 1,
            accessory_colour: 0,
            altDamage: "plastic",
            origin: 0,
        },
        {
            index: 6,
            slot: "genitals",
            name: "small chastity cage",
            name_cap: "Small Chastity cage",
            variable: "smallchastitycage",
            integrity: 4000,
            integrity_max: 4000,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "cage", "shrinking"],
            anal_shield: null,
            gender: "m",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "metal",
            origin: 0,
        },
        {
            index: 7,
            slot: "genitals",
            name: "flat chastity cage",
            name_cap: "Flat Chastity cage",
            variable: "flatchastitycage",
            integrity: 6000,
            integrity_max: 6000,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "cage", "shrinking"],
            anal_shield: null,
            gender: "m",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "metal",
            origin: 0,
        },
        {
            index: 8,
            slot: "genitals",
            name: "chastity parasite",
            name_cap: "Chastity parasite",
            variable: "slimechastitycage",
            integrity: 500,
            integrity_max: 500,
            reveal: 1000,
            state: "waist",
            state_base: "waist",
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 0,
            vagina_exposed_base: 0,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["chastity", "cage", "shrinking"],
            anal_shield: null,
            gender: "f",
            cost: 0,
            cursed: 1,
            colour: 0,
            accessory: 0,
            accessory_colour: 0,
            altDamage: "parasite",
            penisSize: true,
            origin: 0,
        },
    ]);

    const UPPER_CHASTITY_ITEM = freezeDeep({
        index: 16,
        slot: "under_upper",
        name: "chastity bra",
        name_cap: "Chastity bra",
        variable: "chastitybra",
        integrity: 2000,
        integrity_max: 2000,
        reveal: 1000,
        bustresize: 0,
        state: "midriff",
        state_base: "midriff",
        exposed: 0,
        exposed_base: 0,
        type: ["chastity", "constricting"],
        gender: "f",
        cost: 0,
        cursed: 1,
        colour: 0,
        accessory: 0,
        accessory_colour: 0,
        altDamage: "metal",
        origin: 0,
    });

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    function cloneValue(value, host) {
        const helperClone = host?.setup?.CEStorySandbox?.helpers?.cloneValue || nodeSandbox?.cloneValue;
        if (typeof helperClone === "function") return helperClone(value);
        if (value === null || typeof value !== "object") return value;
        return JSON.parse(JSON.stringify(value));
    }

    function resolveHostApis(host) {
        const helperResolve = host?.setup?.CEStorySandbox?.helpers?.resolveHostApis || nodeSandbox?.resolveHostApis;
        if (typeof helperResolve === "function") return helperResolve(host);
        const state = host?.SugarCube?.State || host?.State || null;
        return {
            state,
            variables: state?.variables || host?.V || null,
            temporary: state?.temporary || host?.T || null,
        };
    }

    function writeByDotPath(rootObj, rawPath, value, host) {
        if (!rootObj || typeof rootObj !== "object" || !isNonEmptyString(rawPath)) return;
        const setter = host?.setup?.CEStorySandbox?.helpers?.setByDotPath || nodeSandbox?.setByDotPath;
        setter(rootObj, rawPath, value, val => cloneValue(val, host));
    }

    function isChastityEntry(entry) {
        if (!isPlainObject(entry)) return false;
        const tags = Array.isArray(entry.tags) ? entry.tags : [];
        if (tags.some(tag => {
            const lower = String(tag || "").trim().toLocaleLowerCase();
            return lower === "chastity" || tag === "贞操带";
        })) {
            return true;
        }
        if (entry.chastityOverride === true) return true;
        const chastity = entry.setup?.chastity;
        if (chastity === true) return true;
        if (isPlainObject(chastity)) {
            if (chastity.required === true) return true;
            if (chastity.required !== false && Boolean(
                chastity.variant || chastity.item || chastity.name || chastity.index !== undefined || chastity.upperChastity
            )) {
                return true;
            }
        }
        return false;
    }

    function matchesChastityFilter(entry, filter) {
        if (filter === false || filter === "all") return true;
        if (isPlainObject(filter)) {
            const tag = typeof filter.tag === "string" ? filter.tag.trim() : "all";
            const active = filter.chastityOnly === true
                || filter.chastity === true
                || tag === "贞操带"
                || tag.toLocaleLowerCase() === "chastity";
            return active ? isChastityEntry(entry) : true;
        }
        return isChastityEntry(entry);
    }

    function inferVariantFromRecipe(recipe) {
        const text = `${recipe.title || ""} ${recipe.titleZhCN || ""} ${recipe.trigger?.passage || ""} ${recipe.trigger?.poolEventId || ""}`.toLowerCase();
        if (text.includes("gold chastity") || text.includes("golden chastity") || text.includes("黄金贞操带")) {
            return "gold chastity belt";
        }
        if (text.includes("parasite") || text.includes("寄生虫")) {
            return "chastity parasite";
        }
        if (text.includes("cage") || text.includes("贞操笼")) {
            return "chastity cage";
        }
        return undefined;
    }

    function detectRequiredChastity(recipe) {
        if (!isPlainObject(recipe)) return null;
        const spec = recipe.setup?.chastity;
        if (spec === false) return null;
        if (isPlainObject(spec)) {
            if (spec.required === false && !spec.variant && !spec.item && !spec.name && spec.index === undefined && !spec.upperChastity) {
                return null;
            }
            return { required: spec.required !== false, ...spec };
        }
        if (spec === true) {
            const inferred = inferVariantFromRecipe(recipe);
            return inferred ? { required: true, variant: inferred } : { required: true };
        }
        if (isChastityEntry(recipe)) {
            const inferred = inferVariantFromRecipe(recipe);
            return inferred ? { required: true, variant: inferred } : { required: true };
        }
        return null;
    }

    function itemTypes(item) {
        if (Array.isArray(item?.type)) return item.type;
        return typeof item?.type === "string" ? [item.type] : [];
    }

    function requestedVariantName(requirement) {
        return requirement.variant || requirement.item || requirement.name || null;
    }

    function resolveTargetDefinition(host, vars, requirement, pendingPlayer) {
        const pool = Array.isArray(host?.setup?.clothes?.genitals) && host.setup.clothes.genitals.length
            ? host.setup.clothes.genitals
            : GENITAL_CHASTITY_ITEMS;

        let match = null;
        if (Number.isInteger(requirement.index) && pool[requirement.index]) {
            match = pool[requirement.index];
        } else {
            const wanted = requestedVariantName(requirement);
            if (isNonEmptyString(wanted)) {
                const lower = wanted.trim().toLowerCase();
                match = pool.find(item => item && (
                    String(item.name || "").toLowerCase() === lower
                    || String(item.variable || "").toLowerCase() === lower
                )) || GENITAL_CHASTITY_ITEMS.find(item =>
                    item.name.toLowerCase() === lower || item.variable.toLowerCase() === lower
                );
            } else if (isNonEmptyString(requirement.type)) {
                const reqType = requirement.type.trim().toLowerCase();
                match = pool.find(item => item && item.index > 0 && itemTypes(item).includes(reqType));
            }
        }

        if (!match) {
            const player = { ...(vars?.player || {}), ...(pendingPlayer || {}) };
            const preferCage = Boolean(player.penisExist) && !player.vaginaExist;
            const targetName = preferCage ? "chastity cage" : "chastity belt";
            match = pool.find(item => item && item.name === targetName)
                || GENITAL_CHASTITY_ITEMS[preferCage ? 2 : 1];
        }

        return cloneValue(match, host);
    }

    function resolveChastityItem(host, vars, requirement = {}, pendingPlayer = null) {
        const item = resolveTargetDefinition(host, vars, requirement, pendingPlayer);
        if (requirement.origin !== undefined) item.origin = requirement.origin;
        if (requirement.cursed !== undefined) item.cursed = requirement.cursed;
        const analShield = requirement.analShield !== undefined ? requirement.analShield : requirement.anal_shield;
        if (analShield !== undefined) {
            item.anal_shield = analShield;
            if (analShield === 1) {
                item.anus_exposed = 0;
                item.anus_exposed_base = 0;
            } else if (analShield === 0) {
                item.anus_exposed = 1;
                item.anus_exposed_base = 1;
            }
        }
        if (requirement.integrity === "damaged") {
            const max = Number(item.integrity_max || item.integrity || 2000);
            item.integrity = Math.max(1, Math.floor(max * 0.5));
        } else if (typeof requirement.integrity === "number" && Number.isFinite(requirement.integrity)) {
            item.integrity = requirement.integrity;
        }
        return item;
    }

    function resolveUpperChastityItem(host, requirement = {}) {
        const pool = Array.isArray(host?.setup?.clothes?.under_upper) && host.setup.clothes.under_upper.length
            ? host.setup.clothes.under_upper
            : null;
        let match = null;
        if (pool) {
            match = pool.find(item => item && String(item.name || "").toLowerCase() === "chastity bra" && itemTypes(item).includes("chastity"))
                || pool.find(item => item && itemTypes(item).includes("chastity"))
                || null;
        }
        const item = cloneValue(match || UPPER_CHASTITY_ITEM, host);
        if (requirement.cursed !== undefined) item.cursed = requirement.cursed;
        return item;
    }

    function hasMatchingIntegrity(worn, expectedIntegrity) {
        if (expectedIntegrity === undefined || expectedIntegrity === null) return true;
        const current = Number(worn?.integrity);
        if (!Number.isFinite(current)) return false;
        if (expectedIntegrity === "damaged") {
            const max = Number(worn?.integrity_max);
            return current > 0 && Number.isFinite(max) && max > 0 && current < max;
        }
        if (typeof expectedIntegrity === "number" && Number.isFinite(expectedIntegrity)) {
            return current <= expectedIntegrity;
        }
        return true;
    }

    function hasMatchingGenitalChastityEquipped(vars, requirement) {
        if (!requirement || requirement.required === false) return true;
        const worn = vars?.worn?.genitals;
        const types = itemTypes(worn);
        if (!worn || !types.includes("chastity") || types.includes("broken") || types.includes("split")) {
            return false;
        }
        if (requirement.notParasite && worn.name === "chastity parasite") return false;
        const wanted = requestedVariantName(requirement);
        if (isNonEmptyString(wanted)) {
            const lower = wanted.trim().toLowerCase();
            if (String(worn.name || "").toLowerCase() !== lower && String(worn.variable || "").toLowerCase() !== lower) {
                return false;
            }
        }
        if (Number.isInteger(requirement.index) && worn.index !== requirement.index) return false;
        if (isNonEmptyString(requirement.type) && !types.includes(requirement.type.trim().toLowerCase())) return false;
        if (requirement.origin !== undefined && worn.origin !== requirement.origin) return false;
        const analShield = requirement.analShield !== undefined ? requirement.analShield : requirement.anal_shield;
        if (analShield !== undefined && worn.anal_shield !== analShield) return false;
        if (!hasMatchingIntegrity(worn, requirement.integrity)) return false;
        return true;
    }

    function hasMatchingUpperChastityEquipped(vars) {
        const worn = vars?.worn?.under_upper;
        const types = itemTypes(worn);
        return Boolean(worn && types.includes("chastity") && !types.includes("broken") && !types.includes("split"));
    }

    function hasMatchingChastityEquipped(vars, requirement) {
        if (!requirement) return true;
        if (!hasMatchingGenitalChastityEquipped(vars, requirement)) return false;
        if (requirement.upperChastity && !hasMatchingUpperChastityEquipped(vars)) return false;
        return true;
    }

    function extractPendingPlayer(recipe) {
        const pending = {};
        const varsSpec = recipe?.setup?.variables;
        if (isPlainObject(varsSpec)) {
            if (isPlainObject(varsSpec.player)) Object.assign(pending, varsSpec.player);
            if (varsSpec["player.penisExist"] !== undefined) pending.penisExist = varsSpec["player.penisExist"];
            if (varsSpec["player.vaginaExist"] !== undefined) pending.vaginaExist = varsSpec["player.vaginaExist"];
        }
        const flagsSpec = recipe?.setup?.flags;
        if (isPlainObject(flagsSpec)) {
            if (isPlainObject(flagsSpec.player)) Object.assign(pending, flagsSpec.player);
            if (flagsSpec["player.penisExist"] !== undefined) pending.penisExist = flagsSpec["player.penisExist"];
            if (flagsSpec["player.vaginaExist"] !== undefined) pending.vaginaExist = flagsSpec["player.vaginaExist"];
        }
        return pending;
    }

    function backupExistingSlot(vars, slotName, currentWorn, host, writes) {
        const types = itemTypes(currentWorn);
        if (!currentWorn || currentWorn.name === "naked" || types.includes("naked") || types.includes("broken")) {
            return;
        }
        if (!isPlainObject(vars.wardrobe)) vars.wardrobe = {};
        if (!Array.isArray(vars.wardrobe[slotName])) vars.wardrobe[slotName] = [];
        const duplicate = vars.wardrobe[slotName].some(existing =>
            existing && existing.name === currentWorn.name && existing.origin === currentWorn.origin
        );
        if (!duplicate) {
            vars.wardrobe[slotName].push(cloneValue(currentWorn, host));
            writes.push({ path: `V.wardrobe.${slotName}`, value: vars.wardrobe[slotName] });
        }
    }

    function applyCombatAndParasiteFlags(vars, requirement, equipped, writes) {
        const types = itemTypes(equipped);
        const isHidden = types.includes("hidden");
        const isCage = types.includes("cage");
        if (requirement.combat === true) {
            if (isHidden) {
                vars.vaginalchastity = 1;
                writes.push({ path: "V.vaginalchastity", value: 1 });
            }
            if (isHidden || isCage) {
                vars.penilechastity = 1;
                writes.push({ path: "V.penilechastity", value: 1 });
            }
            if (equipped.anal_shield === 1) {
                vars.analchastity = 1;
                writes.push({ path: "V.analchastity", value: 1 });
            }
        }
        for (const flag of ["vaginalchastity", "penilechastity", "analchastity"]) {
            if (requirement[flag] !== undefined) {
                vars[flag] = requirement[flag];
                writes.push({ path: `V.${flag}`, value: requirement[flag] });
            }
        }
        if (requirement.parasite) {
            const targets = Array.isArray(requirement.parasite) ? requirement.parasite : [requirement.parasite];
            for (const part of targets) {
                if (part === "penis") {
                    vars.penilechastityparasite = "slime";
                    writes.push({ path: "V.penilechastityparasite", value: "slime" });
                } else if (part === "vagina") {
                    vars.vaginalchastityparasite = "slime";
                    writes.push({ path: "V.vaginalchastityparasite", value: "slime" });
                } else if (part === "anus") {
                    vars.analchastityparasite = "slime";
                    writes.push({ path: "V.analchastityparasite", value: "slime" });
                }
            }
        }
    }

    function applyNpcKeyWrite(host, vars, keyPath, value, writes) {
        if (host?.C?.npc) {
            writeByDotPath(host, keyPath, value, host);
            writes.push({ path: keyPath, value });
            return;
        }
        const suffix = keyPath.slice("C.npc.".length);
        const dotIdx = suffix.indexOf(".");
        if (dotIdx <= 0 || !Array.isArray(vars?.NPCName)) return;
        const npcName = suffix.slice(0, dotIdx);
        const propPath = suffix.slice(dotIdx + 1);
        const npcIdx = vars.NPCName.findIndex(row => row && (row.nam === npcName || row.description === npcName));
        if (npcIdx === -1 || !propPath) return;
        writeByDotPath(vars.NPCName[npcIdx], propPath, value, host);
        writes.push({ path: `V.NPCName.${npcIdx}.${propPath}`, value });
    }

    function applyChastitySetup(chastitySpec, ctx = {}) {
        const { host, recipe } = ctx;
        const apis = resolveHostApis(host);
        const vars = ctx.vars || apis.variables;
        const writes = [];
        if (!vars) return writes;

        const requirement = detectRequiredChastity({
            ...(recipe || {}),
            setup: { ...((recipe && recipe.setup) || {}), chastity: chastitySpec },
        });
        if (!requirement) return writes;

        if (requirement.required !== false && !hasMatchingGenitalChastityEquipped(vars, requirement)) {
            if (!isPlainObject(vars.worn)) vars.worn = {};
            const currentWorn = vars.worn.genitals;
            if (requirement.backupExisting !== false) {
                backupExistingSlot(vars, "genitals", currentWorn, host, writes);
            }
            const equipped = resolveChastityItem(host, vars, requirement);
            vars.worn.genitals = equipped;
            writes.push({ path: "V.worn.genitals", value: equipped });
        }

        if (requirement.upperChastity && !hasMatchingUpperChastityEquipped(vars)) {
            if (!isPlainObject(vars.worn)) vars.worn = {};
            const currentUpper = vars.worn.under_upper;
            if (requirement.backupExisting !== false) {
                backupExistingSlot(vars, "under_upper", currentUpper, host, writes);
            }
            const equippedUpper = resolveUpperChastityItem(host, requirement);
            vars.worn.under_upper = equippedUpper;
            writes.push({ path: "V.worn.under_upper", value: equippedUpper });
        }

        const activeGear = vars.worn?.genitals;
        if (activeGear) {
            applyCombatAndParasiteFlags(vars, requirement, activeGear, writes);
        }

        if (isPlainObject(requirement.keys)) {
            for (const [keyPath, value] of Object.entries(requirement.keys)) {
                if (keyPath.startsWith("C.npc.")) {
                    applyNpcKeyWrite(host, vars, keyPath, value, writes);
                    continue;
                }
                writeByDotPath(vars, keyPath, value, host);
                writes.push({ path: `V.${keyPath.replace(/^V\./, "")}`, value });
            }
        }

        return writes;
    }

    function formatChastityConfirmMessage(info = {}) {
        const label = info?.title || info?.eventId || "当前事件入口";
        const itemName = info?.itemName || "贞操带";
        const originSuffix = info?.origin ? `，来源：${info.origin}` : "";
        return `事件入口「${label}」受贞操带优先覆盖规则约束，在就地触发前需为当前存档临时佩戴匹配贞操装备（${itemName}${originSuffix}），这会改动当前穿戴与衣柜中的对应装备。确认继续？`;
    }

    function requestLiveConfirmation(recipe, targetItem, context = {}) {
        const { host, options, runnerOptions } = context;
        const title = recipe.titleZhCN || recipe.title || recipe.eventId;
        const payload = Object.freeze({
            eventId: recipe.eventId,
            title,
            itemName: targetItem.name,
            origin: targetItem.origin || null,
            recipe,
        });
        if (typeof options?.confirmChastityEquip === "function") {
            return options.confirmChastityEquip(payload) === true;
        }
        if (typeof runnerOptions?.confirmChastityEquip === "function") {
            return runnerOptions.confirmChastityEquip(payload) === true;
        }
        if (typeof host?.confirmChastityEquip === "function") {
            return host.confirmChastityEquip(payload) === true;
        }
        const message = formatChastityConfirmMessage(payload);
        if (typeof options?.confirm === "function") return options.confirm(message) === true;
        if (typeof host?.confirm === "function") return host.confirm(message) === true;
        return false;
    }

    function createPreLaunchHook(hookDefaults = {}) {
        const hook = (recipe, context = {}) => {
            const mode = context.mode || recipe.defaultMode;
            if (mode !== "live") return { ok: true };
            const requirement = detectRequiredChastity(recipe);
            if (!requirement) return { ok: true };
            const host = context.host || hookDefaults.host || {};
            const vars = resolveHostApis(host).variables;
            const needsGenitals = requirement.required !== false && !hasMatchingGenitalChastityEquipped(vars, requirement);
            const needsUpper = Boolean(requirement.upperChastity) && !hasMatchingUpperChastityEquipped(vars);
            if (!needsGenitals && !needsUpper) {
                return { ok: true };
            }
            const targetItem = needsGenitals
                ? resolveChastityItem(host, vars, requirement, extractPendingPlayer(recipe))
                : resolveUpperChastityItem(host, requirement);
            const confirmed = requestLiveConfirmation(recipe, targetItem, {
                host,
                options: context.options,
                runnerOptions: hookDefaults.runnerOptions,
            });
            if (!confirmed) {
                return { ok: false, reason: "chastity-confirmation-required" };
            }
            return { ok: true };
        };
        hook.inspect = () => ({ diagnostics: [] });
        return hook;
    }

    function installOnRunner(runner, options = {}) {
        if (!runner || typeof runner.registerPreLaunchHook !== "function" || typeof runner.registerSetupApplier !== "function") {
            return false;
        }
        runner.registerPreLaunchHook("chastity-override", createPreLaunchHook(options));
        runner.registerSetupApplier("chastity", applyChastitySetup);
        return true;
    }

    return {
        GENITAL_CHASTITY_ITEMS,
        UPPER_CHASTITY_ITEM,
        isChastityEntry,
        matchesChastityFilter,
        detectRequiredChastity,
        hasMatchingGenitalChastityEquipped,
        hasMatchingUpperChastityEquipped,
        hasMatchingChastityEquipped,
        resolveUpperChastityItem,
        resolveChastityItem,
        applyChastitySetup,
        formatChastityConfirmMessage,
        createPreLaunchHook,
        installOnRunner,
    };
});
