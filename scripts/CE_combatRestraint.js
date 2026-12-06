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
            setup.CECombatRestraint = pluginApi;
            installed = true;
            if (target.document && target.jQuery) pluginApi.installRuntime(pluginApi.browserEnvironment(target));
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CECombatRestraintRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {

    const TYPES = ["human", "animal", "tentacle", "other", "machine"];
    const CATEGORIES = ["toy", "face", "hands", "feet", "chastity"];
    const CANDIDATES = Object.freeze({
        toy: ["anal beads", "butt plug", "jeweled butt plug", "fox tail butt plug"],
        face: ["gag", "blindfold", "gag and blindfold"],
        hands: ["bind"],
        feet: ["ropes", "ankle cuffs", "ball and chain"],
        chastity: ["chastity belt", "gold chastity belt"]
    });

    function defaults() {
        return {
            schemaVersion: 1,
            enabled: false,
            baseChance: { human: 30, animal: 30, tentacle: 30, other: 30, machine: 100 },
            categoryEnabled: { toy: true, face: true, hands: true, feet: true, chastity: true },
            // Keep a per-enemy-type map even before the settings UI is opened.
            // This makes advanced category overrides safe for callers that only
            // initialize the saved variables (and avoids relying on UI render).
            overrides: {
                human: { toy: 30, face: 30, hands: 30, feet: 30, chastity: 30 },
                animal: { toy: 30, face: 30, hands: 30, feet: 30, chastity: 30 },
                tentacle: { toy: 30, face: 30, hands: 30, feet: 30, chastity: 30 },
                other: { toy: 30, face: 30, hands: 30, feet: 30, chastity: 30 },
                machine: { toy: 100, face: 100, hands: 100, feet: 100, chastity: 100 }
            },
            whitelist: {
                toy: { "anal beads": true, "butt plug": true, "jeweled butt plug": true, "fox tail butt plug": true },
                face: { gag: true, blindfold: true, "gag and blindfold": true },
                feet: { ropes: true, "ankle cuffs": true, "ball and chain": true },
                chastity: { "chastity belt": true, "gold chastity belt": true }
            },
            debug: false,
            locale: "zh-CN"
        };
    }

    function clampChance(value, fallback) {
        const number = Number(value);
        return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : fallback;
    }

    function ensureConfig(V) {
        const d = defaults();
        const existing = V.CE_combatRestraintConfig;
        if (!existing || typeof existing !== "object") {
            V.CE_combatRestraintConfig = d;
            return d;
        }
        const config = Object.assign({}, d, existing);
        config.schemaVersion = 1;
        config.enabled = existing.enabled === true;
        config.baseChance = Object.assign({}, d.baseChance, existing.baseChance || {});
        TYPES.forEach(type => { config.baseChance[type] = clampChance(config.baseChance[type], d.baseChance[type]); });
        config.categoryEnabled = Object.assign({}, d.categoryEnabled, existing.categoryEnabled || {});
        config.overrides = {};
        TYPES.forEach(type => {
            const source = existing.overrides?.[type] || {};
            config.overrides[type] = {};
            CATEGORIES.forEach(category => {
                config.overrides[type][category] = Object.prototype.hasOwnProperty.call(source, category)
                    ? clampChance(source[category], config.baseChance[type])
                    : d.overrides[type][category];
            });
        });
        config.whitelist = {};
        CATEGORIES.filter(c => c !== "hands").forEach(category => {
            config.whitelist[category] = Object.assign({}, d.whitelist[category], existing.whitelist?.[category] || {});
        });
        if (existing.whitelist?.face?.["cursed gag"] === false) config.whitelist.face.gag = false;
        if (existing.whitelist?.face?.["cursed blindfold"] === false) config.whitelist.face.blindfold = false;
        if (existing.whitelist?.chastity?.["cursed chastity belt"] === false) config.whitelist.chastity["chastity belt"] = false;
        delete config.whitelist.face["cursed gag"];
        delete config.whitelist.face["cursed blindfold"];
        delete config.whitelist.chastity["cursed chastity belt"];
        V.CE_combatRestraintConfig = config;
        return config;
    }

    function isActiveNpc(npc) {
        if (!npc || typeof npc !== "object") return false;
        if (npc.active === 0 || npc.active === false) return false;
        if (npc.stance === "defeated") return false;
        return npc.active === "active" || npc.health != null || Boolean(npc.type || npc.enemytype);
    }

    function classifyCombat(V) {
        const type = String(V.enemytype || "").toLowerCase();
        if (type === "machine") return "machine";
        if (Number(V.tentacles?.active) > 0) return "tentacle";
        if (["beast", "animal"].includes(type)) return "animal";
        if (type.includes("tentacle")) return "tentacle";
        if (["man", "human", "npc"].includes(type)) return "human";
        const activeTypes = Array.isArray(V.NPCList) ? V.NPCList.filter(isActiveNpc).map(npc => String(npc.type || npc.enemytype || "").toLowerCase()) : [];
        if (activeTypes.some(value => ["wolf", "dog", "beast", "animal", "boar", "horse", "dolphin", "bird"].some(kind => value.includes(kind)))) return "animal";
        if (activeTypes.some(value => ["man", "woman", "human", "boy", "girl", "npc"].some(kind => value.includes(kind)))) return "human";
        return "other";
    }

    function chanceFor(config, type, category) {
        const override = config.overrides?.[type]?.[category];
        return clampChance(override, config.baseChance[type]);
    }

    function rollPercent(rng) {
        return Math.floor(Math.max(0, Math.min(0.999999999, rng())) * 100);
    }

    function freshState(type) {
        return {
            active: true,
            decided: false,
            type,
            actorIndex: null,
            totalRoll: null,
            totalHit: false,
            categories: {},
            log: []
        };
    }

    function shuffle(values, rng = Math.random) {
        const result = values.slice();
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(Math.max(0, Math.min(0.999999999, rng())) * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function isNaked(item) {
        return !item || item.name === "naked";
    }

    function slotAvailable(V, category) {
        if (category === "hands") return true;
        if (category === "toy") return !V.worn?.butt_plug || V.worn.butt_plug.state === "removed";
        const slot = category === "chastity" ? "genitals" : category;
        const item = V.worn?.[slot];
        if (!isNaked(item)) return false;
        if (category === "face" && item?.type?.some(type => ["gag", "blindfold"].includes(type))) return false;
        if (category === "chastity" && item?.type?.includes("chastity")) return false;
        return true;
    }

    function enabledCandidates(config, category) {
        if (category === "hands") return CANDIDATES.hands.slice();
        return CANDIDATES[category].filter(item => config.whitelist?.[category]?.[item] !== false);
    }

    function applyDecision(V, state, config, adapter, rng = Math.random) {
        for (const category of CATEGORIES) {
            const decision = state.categories?.[category];
            if (!decision || !decision.hit) continue;
            decision.attempts = [];
            decision.deferred = false;
            if (!slotAvailable(V, category)) {
                decision.status = "occupied";
                continue;
            }
            const candidates = shuffle(enabledCandidates(config, category), rng);
            decision.status = "failed";
            for (const candidate of candidates) {
                decision.attempts.push(candidate);
                try {
                    if (adapter.apply(category, candidate, V)) {
                        decision.selected = candidate;
                        decision.status = "applied";
                        break;
                    }
                } catch (error) {
                    decision.error = String(error?.message || error);
                }
            }
        }
        return state;
    }

    function chooseActor(V, rng = Math.random) {
        const active = Array.isArray(V.NPCList)
            ? V.NPCList.map((npc, index) => ({ npc, index })).filter(entry => isActiveNpc(entry.npc))
            : [];
        if (!active.length) return null;
        return active[Math.floor(Math.max(0, Math.min(0.999999999, rng())) * active.length)].index;
    }

    function withToyWearDom(env, inventoryCategory, index, callback) {
        const document = env.document;
        if (!document?.createElement || !document.body?.appendChild) return callback();
        const categoryId = inventoryCategory.replace(/\s/g, "_");
        const alreadyOwnedId = `sti_already_owned_${categoryId}_${index}`;
        const ids = ["stiWearButton", "stiCarryButton", alreadyOwnedId, "carryCount", "stiCursedText"];
        const created = [];
        try {
            ids.forEach(id => {
                if (document.getElementById?.(id)) return;
                const node = document.createElement("div");
                node.id = id;
                node.hidden = true;
                if (!node.style) {
                    node.style = {};
                }
                if (typeof node.style === "object") {
                    node.style.display = "none";
                }
                if (id === alreadyOwnedId && typeof node.setAttribute === "function") {
                    node.setAttribute("data-category", inventoryCategory);
                    node.setAttribute("data-index", index);
                }
                document.body.appendChild(node);
                created.push(node);
            });
            return callback();
        } finally {
            created.forEach(node => node.parentNode?.removeChild(node) || document.body.removeChild?.(node));
        }
    }

    function createHostAdapter(env) {
        const slotMacro = { face: "facewear", feet: "feetwear", chastity: "genitalswear" };
        return {
            ready() { return !!(env.V?.worn && env.setup?.clothes && env.setup?.sextoys && env.V?.player?.inventory?.sextoys && env.wikify && env.buy && env.wear); },
            apply(category, candidate) {
                if (category === "hands") { env.wikify("<<bind>>"); return true; }
                if (category === "toy") {
                    const setupToy = Array.isArray(env.setup?.sextoys)
                        ? env.setup.sextoys.find(item => item && item.name === candidate && item.category === "butt_plug" && item.wearable === 1)
                        : null;
                    if (!setupToy) return false;
                    const sextoyInventory = env.V?.player?.inventory?.sextoys;
                    if (!sextoyInventory || typeof sextoyInventory !== "object") return false;
                    const list = Array.isArray(sextoyInventory[candidate]) ? sextoyInventory[candidate] : [];
                    let index = list.findIndex(item => item && !item.worn);
                    if (index < 0) {
                        env.buy(setupToy.index, false, undefined, false);
                        const afterList = env.V?.player?.inventory?.sextoys?.[candidate];
                        if (!Array.isArray(afterList) || afterList.length === 0) return false;
                        index = afterList.findIndex(item => item && !item.worn);
                        if (index < 0) return false;
                    }
                    try {
                        withToyWearDom(env, candidate, index, () => env.wear(index, candidate));
                    } catch (error) {
                        // The real host may throw after mutating inventory/worn state.
                        if (env.V.worn?.butt_plug?.name !== candidate && !env.V.player.inventory.sextoys[candidate]?.[index]?.worn) throw error;
                    }
                    return env.V.worn?.butt_plug?.name === candidate || env.V.player.inventory.sextoys[candidate]?.[index]?.worn === true;
                }
                const slot = category === "chastity" ? "genitals" : category;
                const macroName = slotMacro[category];
                if (!macroName || !Array.isArray(env.setup.clothes?.[slot]) || !env.setup.clothes[slot].some(item => item.name === candidate)) return false;
                if (macroName === "facewear") env.wikify(`<<facewear ${JSON.stringify(candidate)}>>`);
                else if (macroName === "feetwear") env.wikify(`<<feetwear ${JSON.stringify(candidate)}>>`);
                else if (macroName === "genitalswear") env.wikify(`<<genitalswear ${JSON.stringify(candidate)}>>`);
                else return false;
                return env.V.worn?.[slot]?.name === candidate;
            }
        };
    }

    function processCombat(V, adapter, rng = Math.random) {
        if (V.combat !== 1) return decideCombat(V, rng);
        let state = V.CE_combatRestraintState;
        if (!state?.active || !state.decided) {
            const decision = decideCombat(V, rng); state = decision.state;
            if (decision.status !== "decided") return decision;
        }
        if (!state.totalHit) return { status: "no-application", state };
        if (!adapter.ready()) { state.deferred = true; return { status: "deferred-uninitialized", state }; }
        if (state.applied) return { status: "already-applied", state };
        applyDecision(V, state, ensureConfig(V), adapter, rng); state.applied = true;
        return { status: "applied", state };
    }

    function cloneConfigForSimulation(rawConfig) {
        const src = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
        const copy = {
            enabled: true,
            debug: src.debug,
            locale: src.locale
        };
        if (src.baseChance && typeof src.baseChance === "object") {
            copy.baseChance = Object.assign({}, src.baseChance);
        }
        if (src.categoryEnabled && typeof src.categoryEnabled === "object") {
            copy.categoryEnabled = Object.assign({}, src.categoryEnabled);
        }
        if (src.overrides && typeof src.overrides === "object") {
            copy.overrides = {};
            TYPES.forEach(type => {
                if (src.overrides[type] && typeof src.overrides[type] === "object") {
                    copy.overrides[type] = Object.assign({}, src.overrides[type]);
                }
            });
        }
        if (src.whitelist && typeof src.whitelist === "object") {
            copy.whitelist = {};
            CATEGORIES.filter(c => c !== "hands").forEach(category => {
                if (src.whitelist[category] && typeof src.whitelist[category] === "object") {
                    copy.whitelist[category] = Object.assign({}, src.whitelist[category]);
                }
            });
        }
        return copy;
    }

    function simulate(V, rng = Math.random) {
        if (!V || typeof V !== "object") return decideCombat({}, rng);
        const copy = {
            combat: V.combat,
            enemytype: V.enemytype,
            tentacles: V.tentacles && typeof V.tentacles === "object"
                ? { active: V.tentacles.active }
                : undefined,
            NPCList: Array.isArray(V.NPCList)
                ? V.NPCList.map(npc => (npc && typeof npc === "object"
                    ? { active: npc.active, stance: npc.stance, health: npc.health, type: npc.type, enemytype: npc.enemytype }
                    : npc))
                : undefined,
            CE_combatRestraintConfig: cloneConfigForSimulation(V.CE_combatRestraintConfig)
        };
        return decideCombat(copy, rng);
    }

    function forceApply(V, adapter, confirmed) {
        if (confirmed !== true) throw new Error("confirmation required before real application");
        return processCombat(V, adapter, Math.random);
    }

    const I18N = Object.freeze({
        "zh-CN": { title: "战斗束缚", applied: "已完成本场判定" },
        "en-US": { title: "Combat restraint", applied: "combat decision completed" }
    });

    function summarize(state, locale) {
        const text = I18N[locale] || I18N["zh-CN"];
        const applied = CATEGORIES.filter(category => state.categories?.[category]?.status === "applied");
        return `${text.title}：${text.applied}${applied.length ? `（${applied.join(", ")}）` : ""}`;
    }

    function installRuntime(env) {
        if (!env || typeof env.on !== "function" || !env.V) return false;
        let pendingNotice = null;
        const passageInitHandler = () => {
            const V = env.V;
            if (!V || V.combat !== 1) {
                pendingNotice = null;
                if (V) decideCombat(V);
                return;
            }
            const beforeDecided = V.CE_combatRestraintState?.decided === true;
            const result = processCombat(V, env.adapter, env.rng || Math.random);
            if (!beforeDecided && result.state?.decided && ensureConfig(V).enabled) {
                pendingNotice = summarize(result.state, ensureConfig(V).locale);
            }
        };
        const passageDisplayHandler = () => {
            const V = env.V;
            const notice = pendingNotice;
            pendingNotice = null;
            if (!notice || !V || V.combat !== 1) return;
            if (typeof env.notify === "function") env.notify(notice);
        };
        env.on(":passageinit", passageInitHandler);
        env.on(":passagedisplay", passageDisplayHandler);
        return true;
    }

    function browserEnvironment(root) {
        const env = {
            get V() { return root.State?.variables; },
            get setup() { return root.setup; },
            get document() { return root.document; },
            wikify: source => root.Wikifier.wikifyEval(source),
            buy: (...args) => root.sexShopOnBuyClick(...args),
            wear: (...args) => root.sexToysInventoryOnWearClick(...args),
            on: (event, handler) => {
                const namespace = ".CECombatRestraint";
                root.jQuery(root.document).off(event + namespace).on(event + namespace, handler);
            },
            notify: text => {
                const passage =
                    root.document?.querySelector?.("#passages .passage:last-child") ||
                    root.document?.querySelector?.("#passage-content") ||
                    root.document?.getElementById?.("passage-content");
                if (passage) {
                    const notice = root.document.createElement("div");
                    notice.className = "CE-combat-restraint-notice";
                    notice.textContent = text;
                    passage.appendChild(notice);
                }
                if (typeof root.console?.info === "function") {
                    root.console.info(`[Cheat Extended] ${text}`);
                }
            }
        };
        Object.defineProperty(env, "adapter", { get: () => createHostAdapter(env) });
        return env;
    }

    function decideCombat(V, rng = Math.random) {
        const previous = V.CE_combatRestraintState;
        if (V.combat !== 1) {
            if (previous?.active) previous.active = false;
            return { status: "outside-combat" };
        }
        if (previous?.active && previous.decided) return { status: "already-decided", state: previous };

        const config = ensureConfig(V);
        const type = classifyCombat(V);
        const state = freshState(type);
        state.actorIndex = chooseActor(V, rng);
        V.CE_combatRestraintState = state;
        if (!config.enabled) {
            state.decided = true;
            state.log.push("disabled");
            return { status: "disabled", state };
        }
        state.totalRoll = rollPercent(rng);
        state.totalHit = state.totalRoll < config.baseChance[type];
        if (!state.totalHit) {
            state.decided = true;
            state.log.push("missed-total");
            return { status: "missed-total", state };
        }
        CATEGORIES.forEach(category => {
            const roll = rollPercent(rng);
            state.categories[category] = {
                enabled: config.categoryEnabled[category] === true,
                chance: chanceFor(config, type, category),
                roll,
                hit: config.categoryEnabled[category] === true && roll < chanceFor(config, type, category),
                status: "pending"
            };
        });
        state.decided = true;
        return { status: "decided", state };
    }

    return {
        TYPES, CATEGORIES, CANDIDATES, defaults, ensureConfig, classifyCombat, chanceFor,
        shuffle, slotAvailable, enabledCandidates, applyDecision, chooseActor,
        createHostAdapter, processCombat, simulate, forceApply, decideCombat,
        I18N, summarize, installRuntime, browserEnvironment
    };
});

