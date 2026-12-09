/**
 * Preset Library (预设言灵库) framework, 13-domain registry (covering ADR-0003's 12 gameplay domains),
 * starter recommended presets, empty-state 10-second onboarding hero, and pure-DOM Preset Library UI.
 *
 * Downstream domain preset files (scripts/CE_YanlingPresets_D01.js .. D12B.js) register into
 * setup.CEYanlingPresets.registerDomain(domainId, presets) without ever modifying core Yanling modules.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        let uiInstalled = false;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            target.setup.CEYanlingPresets = pluginApi;
            installed = true;
            if (!uiInstalled && target.setup.CEYanlingUI) {
                uiInstalled = pluginApi.installUI(target.setup.CEYanlingUI);
            }
            return installed && uiInstalled;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingPresetsRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return installed;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const FORBIDDEN_KEYS = new Set([
        "__proto__",
        "constructor",
        "prototype",
        "__defineGetter__",
        "__defineSetter__",
        "__lookupGetter__",
        "__lookupSetter__",
    ]);

    const ALLOWED_PRESET_KINDS = Object.freeze(["action", "watcher", "guard"]);
    const KNOWN_SCENE_JUMP_BLOCKS = new Set([
        "teleport_safe_location",
        "trigger_event_entry",
        "play_scene_passage",
    ]);

    const KIND_LABELS = Object.freeze({
        action: "动作言灵",
        watcher: "状态监控",
        guard: "自动守护",
    });

    // Canonical 13 domain buckets covering ADR-0003's 12 gameplay domains (exact sync with audit-5source-ledger.json)
    const DOMAINS = Object.freeze([
        Object.freeze({
            id: "D01",
            domainNumber: 1,
            shortTitle: "1. 核心状态与急救",
            title: "领域 1：核心状态、生理、卧室药丸与日常急救",
            description: "疼痛压力创伤恢复、卧室药丸、防狼喷雾与日常急救状态",
        }),
        Object.freeze({
            id: "D02",
            domainNumber: 2,
            shortTitle: "2. 技能特质与战斗",
            title: "领域 2：技能、特质、态度与全战斗/尾随/机器/吞噬/虫群",
            description: "全学科与性技技能、心理特质态度、脱战/机器/吞噬/虫群机制",
        }),
        Object.freeze({
            id: "D03",
            domainNumber: 3,
            shortTitle: "3. 外观服装与商店",
            title: "领域 3：外观、服装、全商店、传送内裤、家具与限制装备",
            description: "外观体格发色、全商店服装、传送内裤、卧室家具与限制装备",
        }),
        Object.freeze({
            id: "D04",
            domainNumber: 4,
            shortTitle: "4. 转化妊娠与超自然",
            title: "领域 4：8 条转化、妊娠育儿、耳史莱姆、催眠、10 大噩梦与超自然",
            description: "八大转化形态、妊娠与育儿、耳史莱姆、催眠控制与十大噩梦",
        }),
        Object.freeze({
            id: "D05",
            domainNumber: 5,
            shortTitle: "5. 遗迹宝藏与古董",
            title: "领域 5：遗迹、宝藏、博物馆 67 古董与双画作及冷门探索",
            description: "湖底遗迹金贞操带箱、全部 67 件古董与 2 幅画作及冷门探索",
        }),
        Object.freeze({
            id: "D06",
            domainNumber: 6,
            shortTitle: "6. 种植烹饪与农牧",
            title: "领域 6：种植、厨房与篝火烹饪、垂钓图鉴与农牧经营",
            description: "种子解锁与种植、厨房/篝火烹饪、全鱼类垂钓与艾利克斯农牧",
        }),
        Object.freeze({
            id: "D07",
            domainNumber: 7,
            shortTitle: "7. 城镇基建与声望",
            title: "领域 7：城镇基建、孤儿院、社区设施、巴布街公寓与 9 大声望",
            description: "市政基建、孤儿院希望叛逆、巴布街公寓与九大区域声望",
        }),
        Object.freeze({
            id: "D08",
            domainNumber: 8,
            shortTitle: "8. 校园圣殿与邪教",
            title: "领域 8：校园体系、圣殿体系与多瑙河街邪教调查",
            description: "课程考试与校内声誉、圣殿纯洁试炼与多瑙河街邪教调查线",
        }),
        Object.freeze({
            id: "D09",
            domainNumber: 9,
            shortTitle: "9. 职业打工与任务",
            title: "领域 9：全 12 类职业打工、娱乐场所与隐藏任务线",
            description: "咖啡馆/酒吧/舞蹈室/妓院/写字楼/码头等 12 类职业与隐藏任务",
        }),
        Object.freeze({
            id: "D10",
            domainNumber: 10,
            shortTitle: "10. 犯罪通缉与黑道",
            title: "领域 10：犯罪、通缉、Mickey 13 项名声操控与黑道/走私/打手",
            description: "10 类犯罪度清零与通缉、Mickey 13 项名声操控、黑道走私与打手",
        }),
        Object.freeze({
            id: "D11",
            domainNumber: 11,
            shortTitle: "11. 囚禁生存与终局",
            title: "领域 11：12 类囚禁循环、异境生存、角色监禁与终局路线",
            description: "监狱/疯人院/地下室/孤岛/触手异境等 12 类囚禁循环与终局",
        }),
        Object.freeze({
            id: "D12A",
            domainNumber: 12,
            shortTitle: "12A. 季节天气节日",
            title: "领域 12A：季节天气、血月、三大节日与湖面滑冰",
            description: "四季气温天气、血月月相、万圣节/圣诞节/情人节与湖面滑冰",
        }),
        Object.freeze({
            id: "D12B",
            domainNumber: 12,
            shortTitle: "12B. 全 40 位 NPC 线",
            title: "领域 12B：全 40 位具名及持久化 NPC 关系与专属支线前置",
            description: "32 位具名 NPC 与 8 位持久化角色的好感、解锁与专属支线前置",
        }),
    ]);

    const CANONICAL_DOMAIN_IDS = Object.freeze(DOMAINS.map(d => d.id));
    const DOMAIN_ORDER_MAP = new Map(DOMAINS.map((d, idx) => [d.id, idx]));
    const DOMAIN_BY_ID = new Map(DOMAINS.map(d => [d.id, d]));

    // Curated DoL 0.5.13.8-verified starter presets (covering Action [instant + scene-jump], Watcher, Guard)
    const RAW_STARTER_PRESETS = Object.freeze([
        {
            id: "starter_d01_full_emergency_prep",
            domainId: "D01",
            title: "战前一键整备（状态回满 + 烘干 + 修衣）",
            description: "清零疼痛、压力、创伤、疲劳、兴奋与淤青，烘干全身衣物并修复耐久，即时生效且支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "急救", "恢复", "烘干"],
            recommended: true,
            steps: [
                { blockId: "core_full_recovery", params: { clearBruises: true } },
                { blockId: "clothing_dry_all", params: {} },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "starter_d05_lake_ruin_gold_chastity_box",
            domainId: "D05",
            title: "湖底遗迹：金贞操带宝箱直达",
            description: "补满水下氧气并备妥开锁难度 0、圣殿负担 0、水下状态与保底计数，直接进入湖底遗迹宝箱场景并点播金贞操带（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["深层玩法", "湖底遗迹", "贞操带", "宝箱"],
            recommended: true,
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggerydifficulty", value: 0, label: "宝箱开锁难度" },
                            { path: "V.temple_burden", value: 0, label: "圣殿负担清零" },
                            { path: "V.underwater", value: 1, label: "水下状态" },
                            { path: "V.underwatercheck", value: 1, label: "水下检定标记" },
                            { path: "V.skulduggerysuccess", value: 1, label: "开锁判定成功" },
                            { path: "V.lakeRuin.goldChastityAttempts", value: 198, label: "金贞操带保底计数" },
                        ],
                        summaryLabel: "备妥湖底遗迹宝箱开锁与金贞操带保底",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Lake Ruin Box",
                        label: "湖底遗迹宝箱",
                        preSetup: {
                            location: { location: "lake_ruin", inwater: 1, outside: 0 },
                            eventPoolOverride: "gold chastity belt",
                        },
                        poolPin: { targetId: "gold chastity belt", passage: "Lake Ruin Box" },
                    },
                },
            ],
        },
        {
            id: "starter_d01_watcher_core_stress",
            domainId: "D01",
            title: "核心压力值监控",
            description: "钉选在左侧状态栏实时观察当前压力值，游玩中一眼掌握昏厥风险。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["高频", "状态监控", "压力", "核心状态"],
            recommended: true,
            metric: { metricId: "stress", params: {} },
        },
        {
            id: "starter_d01_guard_pain_wet_rescue",
            domainId: "D01",
            title: "高痛或湿身自动急救守护",
            description: "每次过场检查：当疼痛 >= 80 或上衣湿度 >= 100 时自动清痛并烘干衣物（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["高频", "自动守护", "止痛", "烘干"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "pain", params: {}, op: ">=", value: 80 },
                { metricId: "upperwet", params: {}, op: ">=", value: 100 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "pain", mode: "set", value: 0 } },
                { blockId: "clothing_dry_all", params: {} },
            ],
        },
        {
            id: "starter_d07_watcher_bailey_rent",
            domainId: "D07",
            title: "贝利交租剩余天数监控",
            description: "钉选在左侧状态栏，随时留意距离贝利下次收租还剩几天。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "贝利", "房租", "孤儿院"],
            recommended: false,
            metric: { metricId: "rent_time", params: {} },
        },
        {
            id: "starter_d12a_blood_moon_preview",
            domainId: "D12A",
            title: "今夜激活血月月相",
            description: "将当日时刻调至 21:00 并激活血月状态，即时生效且支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["深层玩法", "血月", "月相", "天气"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 21, minute: 0, bloodmoon: true, moonstate: "evening", label: "切至 21:00 血月之夜" },
                },
            ],
        },
    ]);

    function cloneSafe(value, seen) {
        if (value === null || value === undefined || typeof value !== "object") return value;
        const map = seen instanceof WeakMap ? seen : new WeakMap();
        if (map.has(value)) return map.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        if (Array.isArray(value)) {
            const arr = [];
            map.set(value, arr);
            for (let i = 0; i < value.length; i++) {
                arr[i] = cloneSafe(value[i], map);
            }
            return arr;
        }
        const out = {};
        map.set(value, out);
        for (const key of Object.keys(value)) {
            if (FORBIDDEN_KEYS.has(key)) continue;
            out[key] = cloneSafe(value[key], map);
        }
        return out;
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

    function resolveGlobalRegistry(overrideRegistry) {
        if (overrideRegistry && typeof overrideRegistry === "object") return overrideRegistry;
        if (typeof window !== "undefined" && window.setup?.CEYanlingRegistry) return window.setup.CEYanlingRegistry;
        if (typeof globalThis !== "undefined" && globalThis.setup?.CEYanlingRegistry) return globalThis.setup.CEYanlingRegistry;
        return null;
    }

    function resolveGlobalSchema(overrideSchema) {
        if (overrideSchema && typeof overrideSchema === "object") return overrideSchema;
        if (typeof window !== "undefined" && window.setup?.CEYanlingSchema) return window.setup.CEYanlingSchema;
        if (typeof globalThis !== "undefined" && globalThis.setup?.CEYanlingSchema) return globalThis.setup.CEYanlingSchema;
        return null;
    }

    function detectStepSceneJump(step, registry) {
        if (!step || typeof step !== "object") return false;
        const blockId = String(step.blockId || "").trim();
        if (!blockId) return false;
        if (KNOWN_SCENE_JUMP_BLOCKS.has(blockId)) return true;
        const reg = resolveGlobalRegistry(registry);
        const block = reg?.getActionBlock?.(blockId);
        if (block) {
            if (typeof block.isSceneJump === "function") return Boolean(block.isSceneJump(step));
            if (block.executionKind === "scene-jump") return true;
        }
        return false;
    }

    function normalizePreset(rawPreset, fallbackDomainId, opts = {}) {
        if (!rawPreset || typeof rawPreset !== "object" || Array.isArray(rawPreset)) {
            return { ok: false, error: "预设条目必须是有效对象" };
        }
        const id = typeof rawPreset.id === "string" ? rawPreset.id.trim() : "";
        if (!id) return { ok: false, error: "预设缺少非空 id" };

        const domainId = String(rawPreset.domainId || fallbackDomainId || "").trim();
        if (!DOMAIN_BY_ID.has(domainId)) {
            return { ok: false, error: `预设 "${id}" 的领域标识无效：${domainId}` };
        }

        const kind = typeof rawPreset.kind === "string" ? rawPreset.kind.trim() : "";
        if (!ALLOWED_PRESET_KINDS.includes(kind)) {
            return { ok: false, error: `预设 "${id}" 的形态无效（仅允许 action / watcher / guard，禁止 code）：${kind}` };
        }
        if (rawPreset.source !== undefined || rawPreset.codeMode !== undefined || rawPreset.highRisk === true) {
            return { ok: false, error: `预设 "${id}" 禁止包含高级代码源码` };
        }

        const title = String(rawPreset.title || rawPreset.name || "").trim();
        if (!title) return { ok: false, error: `预设 "${id}" 缺少中文名称 (title)` };

        const description = typeof rawPreset.description === "string" ? rawPreset.description.trim() : "";
        const tags = Array.isArray(rawPreset.tags)
            ? Array.from(new Set(rawPreset.tags.map(t => String(t || "").trim()).filter(Boolean)))
            : [];
        const recommended = Boolean(rawPreset.recommended);
        const registry = resolveGlobalRegistry(opts.registry);

        const base = {
            id,
            domainId,
            title,
            name: title,
            description,
            kind,
            executionKind: "instant",
            tags,
            recommended,
            isStarter: Boolean(opts.isStarter),
        };

        if (kind === "action") {
            const rawSteps = Array.isArray(rawPreset.steps) ? rawPreset.steps : [];
            if (rawSteps.length === 0) {
                return { ok: false, error: `动作预设 "${id}" 至少需要 1 个声明式步骤` };
            }
            const steps = [];
            let hasSceneJump = rawPreset.executionKind === "scene-jump";
            for (const s of rawSteps) {
                if (!s || typeof s !== "object" || typeof s.blockId !== "string" || !s.blockId.trim()) {
                    return { ok: false, error: `动作预设 "${id}" 包含无效步骤` };
                }
                if (isForbiddenCodeStep(s)) {
                    return { ok: false, error: `动作预设 "${id}" 禁止包含高级代码步骤` };
                }
                const cleanStep = {
                    blockId: s.blockId.trim(),
                    params: s.params && typeof s.params === "object" && !Array.isArray(s.params) ? cloneSafe(s.params) : {},
                };
                if (detectStepSceneJump(cleanStep, registry)) hasSceneJump = true;
                steps.push(cleanStep);
            }
            base.steps = steps;
            base.executionKind = hasSceneJump ? "scene-jump" : "instant";
        } else if (kind === "watcher") {
            const rawMetric = rawPreset.metric;
            const metricId = typeof rawMetric === "string"
                ? rawMetric.trim()
                : (typeof rawMetric?.metricId === "string" ? rawMetric.metricId.trim() : "");
            if (!metricId) {
                return { ok: false, error: `状态监控预设 "${id}" 缺少 metric.metricId` };
            }
            base.metric = {
                metricId,
                params: rawMetric && typeof rawMetric === "object" && rawMetric.params && typeof rawMetric.params === "object"
                    ? cloneSafe(rawMetric.params)
                    : {},
            };
            base.executionKind = "instant";
        } else if (kind === "guard") {
            const rawConds = Array.isArray(rawPreset.conditions) ? rawPreset.conditions : [];
            const rawSteps = Array.isArray(rawPreset.steps) ? rawPreset.steps : [];
            if (rawConds.length === 0) {
                return { ok: false, error: `自动守护预设 "${id}" 至少需要 1 条触发条件` };
            }
            if (rawSteps.length === 0) {
                return { ok: false, error: `自动守护预设 "${id}" 至少需要 1 个声明式动作步骤` };
            }
            const conditions = [];
            for (const c of rawConds) {
                if (!c || typeof c !== "object") {
                    return { ok: false, error: `自动守护预设 "${id}" 包含无效条件` };
                }
                const metricId = typeof c.metric?.metricId === "string"
                    ? c.metric.metricId.trim()
                    : (typeof c.metricId === "string" ? c.metricId.trim() : "");
                if (!metricId) {
                    return { ok: false, error: `自动守护预设 "${id}" 条件缺少 metricId` };
                }
                conditions.push({
                    metricId,
                    params: c.metric?.params && typeof c.metric.params === "object"
                        ? cloneSafe(c.metric.params)
                        : (c.params && typeof c.params === "object" ? cloneSafe(c.params) : {}),
                    op: String(c.op || ">=").trim() || ">=",
                    value: c.value !== undefined && c.value !== null ? c.value : 0,
                });
            }
            const steps = [];
            for (const s of rawSteps) {
                if (!s || typeof s !== "object" || typeof s.blockId !== "string" || !s.blockId.trim()) {
                    return { ok: false, error: `自动守护预设 "${id}" 包含无效步骤` };
                }
                if (isForbiddenCodeStep(s)) {
                    return { ok: false, error: `自动守护预设 "${id}" 禁止包含高级代码步骤` };
                }
                const cleanStep = {
                    blockId: s.blockId.trim(),
                    params: s.params && typeof s.params === "object" && !Array.isArray(s.params) ? cloneSafe(s.params) : {},
                };
                if (detectStepSceneJump(cleanStep, registry)) {
                    return { ok: false, error: `自动守护预设 "${id}" 禁止包含触发场景跳转步骤` };
                }
                steps.push(cleanStep);
            }
            base.trigger = rawPreset.trigger === "day" ? "day" : "passage";
            base.logic = rawPreset.logic === "or" ? "or" : "and";
            base.conditions = conditions;
            base.steps = steps;
            base.executionKind = "instant";
        }

        return { ok: true, preset: base };
    }

    // Internal storage: built-in starter layer + dynamically registered domain layers (D01..D12B)
    const starterPresets = [];
    for (const raw of RAW_STARTER_PRESETS) {
        const res = normalizePreset(raw, raw.domainId, { isStarter: true });
        if (res.ok) starterPresets.push(res.preset);
    }

    const domainPresetsMap = new Map(); // domainId -> NormalizedPreset[]
    const domainPresetOwner = new Map(); // presetId -> domainId

    function registerDomain(domainId, presets, opts = {}) {
        const domId = String(domainId || "").trim();
        if (!DOMAIN_BY_ID.has(domId)) {
            return {
                ok: false,
                domainId: domId,
                registeredCount: 0,
                skippedDuplicates: [],
                rejected: [{ id: "", error: `无效的领域标识：${domId}` }],
            };
        }
        if (!Array.isArray(presets)) {
            return {
                ok: false,
                domainId: domId,
                registeredCount: 0,
                skippedDuplicates: [],
                rejected: [{ id: "", error: "presets 必须是数组" }],
            };
        }

        // Remove previous registrations for THIS same domainId first (idempotent re-register!)
        const prevList = domainPresetsMap.get(domId) || [];
        for (const prev of prevList) {
            if (domainPresetOwner.get(prev.id) === domId) {
                domainPresetOwner.delete(prev.id);
            }
        }

        const accepted = [];
        const skippedDuplicates = [];
        const rejected = [];
        const seenInBatch = new Set();

        for (const raw of presets) {
            const normRes = normalizePreset(raw, domId, { registry: opts.registry, isStarter: false });
            if (!normRes.ok) {
                rejected.push({ id: String(raw?.id || ""), error: normRes.error });
                continue;
            }
            const preset = normRes.preset;
            if (seenInBatch.has(preset.id)) {
                skippedDuplicates.push(preset.id);
                continue;
            }
            const existingOwner = domainPresetOwner.get(preset.id);
            if (existingOwner && existingOwner !== domId) {
                skippedDuplicates.push(preset.id);
                continue;
            }
            seenInBatch.add(preset.id);
            domainPresetOwner.set(preset.id, domId);
            accepted.push(preset);
        }

        domainPresetsMap.set(domId, accepted);
        return {
            ok: skippedDuplicates.length === 0 && rejected.length === 0,
            domainId: domId,
            registeredCount: accepted.length,
            skippedDuplicates,
            rejected,
        };
    }

    function unregisterDomain(domainId) {
        const domId = String(domainId || "").trim();
        const prev = domainPresetsMap.get(domId);
        if (!prev) return false;
        for (const p of prev) {
            if (domainPresetOwner.get(p.id) === domId) domainPresetOwner.delete(p.id);
        }
        domainPresetsMap.delete(domId);
        return true;
    }

    function resetToStarters() {
        domainPresetsMap.clear();
        domainPresetOwner.clear();
    }

    function collectActivePresets() {
        const list = [];
        const domainOwnedIds = new Set(domainPresetOwner.keys());

        // Merge starter presets (skipping any ID superseded by a real domain module)
        for (const s of starterPresets) {
            if (!domainOwnedIds.has(s.id)) {
                list.push(s);
            }
        }
        for (const domId of CANONICAL_DOMAIN_IDS) {
            const domList = domainPresetsMap.get(domId);
            if (Array.isArray(domList)) {
                for (const p of domList) list.push(p);
            }
        }

        list.sort((a, b) => {
            const da = DOMAIN_ORDER_MAP.get(a.domainId) ?? 99;
            const db = DOMAIN_ORDER_MAP.get(b.domainId) ?? 99;
            if (da !== db) return da - db;
            if (Boolean(a.recommended) !== Boolean(b.recommended)) return a.recommended ? -1 : 1;
            return 0;
        });
        return list;
    }

    function getDomainMeta(domainId) {
        return DOMAIN_BY_ID.get(String(domainId || "").trim()) || null;
    }

    function getAll() {
        return collectActivePresets().map(cloneSafe);
    }

    function byDomain(domainId) {
        const key = String(domainId || "all").trim();
        const all = collectActivePresets();
        if (!key || key === "all") return all.map(cloneSafe);
        if (key === "D12" || key === "12") {
            return all.filter(p => p.domainId === "D12A" || p.domainId === "D12B").map(cloneSafe);
        }
        return all.filter(p => p.domainId === key).map(cloneSafe);
    }

    function getById(id) {
        const needle = String(id || "").trim();
        if (!needle) return null;
        const found = collectActivePresets().find(p => p.id === needle);
        return found ? cloneSafe(found) : null;
    }

    function getDomains() {
        const counts = new Map(CANONICAL_DOMAIN_IDS.map(id => [id, 0]));
        for (const p of collectActivePresets()) {
            counts.set(p.domainId, (counts.get(p.domainId) || 0) + 1);
        }
        return DOMAINS.map(d => Object.assign({}, d, { count: counts.get(d.id) || 0 }));
    }

    function getRecommendedStarterPresets(limit = 6) {
        const maxCount = typeof limit === "number" && Number.isFinite(limit) && limit > 0
            ? Math.trunc(limit)
            : 6;
        const active = collectActivePresets();
        const activeById = new Map(active.map(p => [p.id, p]));
        const picked = [];
        const pickedIds = new Set();

        const addPreset = preset => {
            if (!preset || pickedIds.has(preset.id) || picked.length >= maxCount) return;
            pickedIds.add(preset.id);
            picked.push(preset);
        };

        // 1. Prefer canonical curated starter presets flagged recommended (covers Action instant, Action scene-jump, Watcher, Guard)
        for (const starter of starterPresets) {
            if (!starter.recommended) continue;
            addPreset(activeById.get(starter.id) || starter);
        }

        // 2. If fewer than 4 canonical recommended starters are present, top up from active recommended presets
        //    ensuring coverage across Action instant, Action scene-jump, Watcher, and Guard
        const targetFloor = Math.min(4, maxCount);
        if (picked.length < targetFloor) {
            const domainRecommended = active.filter(p => p.recommended && !pickedIds.has(p.id));
            const shapePredicates = [
                p => p.kind === "action" && p.executionKind !== "scene-jump",
                p => p.kind === "action" && p.executionKind === "scene-jump",
                p => p.kind === "watcher",
                p => p.kind === "guard",
            ];
            for (const pred of shapePredicates) {
                if (picked.length >= maxCount) break;
                if (!picked.some(pred)) {
                    const match = domainRecommended.find(p => !pickedIds.has(p.id) && pred(p));
                    if (match) addPreset(match);
                }
            }
            for (const p of domainRecommended) {
                if (picked.length >= targetFloor) break;
                addPreset(p);
            }
        }

        if (picked.length > 0) return picked.slice(0, maxCount).map(cloneSafe);
        return starterPresets.slice(0, maxCount).map(cloneSafe);
    }

    function summarizePreset(preset, opts = {}) {
        const schema = resolveGlobalSchema(opts.schema);
        const registry = resolveGlobalRegistry(opts.registry);
        if (schema && typeof schema.summarizeYanling === "function") {
            return schema.summarizeYanling(preset, registry);
        }
        if (preset.kind === "action" && Array.isArray(preset.steps)) {
            return preset.steps.map(s => registry?.summarizeStep?.(s) || s.blockId).join(" → ");
        }
        if (preset.kind === "watcher") {
            return `实时监控：${registry?.summarizeMetric?.(preset.metric) || preset.metric?.metricId || ""}`;
        }
        return preset.description || preset.title || "";
    }

    function search(filter = {}) {
        const domainId = filter?.domainId || "all";
        let list = byDomain(domainId);

        if (filter?.recommendedOnly === true) {
            list = list.filter(p => p.recommended);
        }
        if (typeof filter?.kind === "string" && filter.kind && filter.kind !== "all") {
            list = list.filter(p => p.kind === filter.kind);
        }
        if (typeof filter?.executionKind === "string" && filter.executionKind && filter.executionKind !== "all") {
            list = list.filter(p => p.executionKind === filter.executionKind);
        }
        if (typeof filter?.tag === "string" && filter.tag && filter.tag !== "all") {
            const wantTag = filter.tag.trim();
            list = list.filter(p => Array.isArray(p.tags) && p.tags.includes(wantTag));
        }

        const q = String(filter?.query || "").trim().toLowerCase();
        if (q) {
            const tokens = q.split(/\s+/).filter(Boolean);
            list = list.filter(p => {
                const domMeta = DOMAIN_BY_ID.get(p.domainId);
                const summary = summarizePreset(p, filter);
                const hay = [
                    p.id,
                    p.title,
                    p.description,
                    p.domainId,
                    domMeta?.title || "",
                    domMeta?.shortTitle || "",
                    KIND_LABELS[p.kind] || p.kind,
                    p.executionKind === "scene-jump" ? "触发场景 scene-jump" : "即时生效 instant",
                    summary,
                    ...(Array.isArray(p.tags) ? p.tags : []),
                ].join(" ").toLowerCase();
                return tokens.every(tok => hay.includes(tok));
            });
        }
        return list;
    }

    function getAllTags(domainId = "all") {
        const list = byDomain(domainId);
        const counts = new Map();
        for (const p of list) {
            if (!Array.isArray(p.tags)) continue;
            for (const tag of p.tags) {
                counts.set(tag, (counts.get(tag) || 0) + 1);
            }
        }
        return Array.from(counts.entries())
            .sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0], "zh-CN"))
            .map(([tag, count]) => ({ tag, count }));
    }

    function resolvePresetArg(presetOrId) {
        if (typeof presetOrId === "string") return getById(presetOrId);
        if (presetOrId && typeof presetOrId === "object") {
            if (typeof presetOrId.id === "string") {
                const registered = getById(presetOrId.id);
                if (registered) return registered;
            }
            const res = normalizePreset(presetOrId, presetOrId.domainId || "D01");
            return res.ok ? res.preset : null;
        }
        return null;
    }

    function toYanlingPayload(presetOrId, opts = {}) {
        const preset = resolvePresetArg(presetOrId);
        if (!preset) return null;
        const base = {
            name: String(opts.name || preset.title || "").trim(),
            description: opts.description !== undefined ? String(opts.description) : (preset.description || ""),
            kind: preset.kind,
            tags: Array.isArray(preset.tags) ? preset.tags.slice() : [],
            sourcePresetId: preset.id,
            pinned: opts.pinned !== undefined ? Boolean(opts.pinned) : (preset.kind === "watcher"),
            enabled: opts.enabled !== undefined ? Boolean(opts.enabled) : true,
        };
        if (preset.kind === "action") {
            base.steps = cloneSafe(preset.steps || []);
        } else if (preset.kind === "watcher") {
            base.metric = cloneSafe(preset.metric || { metricId: "pain", params: {} });
        } else if (preset.kind === "guard") {
            base.pinned = false;
            base.trigger = preset.trigger === "day" ? "day" : "passage";
            base.logic = preset.logic === "or" ? "or" : "and";
            base.conditions = cloneSafe(preset.conditions || []);
            base.steps = cloneSafe(preset.steps || []);
        }
        return base;
    }

    function pickUniqueCustomName(store, baseName) {
        const existing = new Set((store?.list?.() || []).map(i => i.name));
        if (!existing.has(baseName)) return baseName.slice(0, 80);
        let candidate = `${baseName} (自定义)`;
        let n = 2;
        while (existing.has(candidate)) {
            candidate = `${baseName} (自定义 ${n})`;
            n += 1;
        }
        return candidate.slice(0, 80);
    }

    function cloneToCustomYanling(presetOrId, opts = {}) {
        const preset = resolvePresetArg(presetOrId);
        if (!preset) {
            return { ok: false, errors: ["未找到指定的预设言灵"], item: null };
        }
        const host = opts.host || (typeof window !== "undefined" ? window : globalThis);
        const store = opts.store || host?.setup?.CEYanlingStore || null;
        if (!store || typeof store.create !== "function") {
            return { ok: false, errors: ["言灵存储模块未就绪"], item: null };
        }
        const desiredName = opts.name ? String(opts.name).trim() : pickUniqueCustomName(store, preset.title);
        const payload = toYanlingPayload(preset, {
            name: desiredName,
            pinned: opts.pinned !== undefined ? opts.pinned : false,
            enabled: opts.enabled !== undefined ? opts.enabled : true,
        });
        const res = store.create(payload);
        if (!res.ok) return res;
        return {
            ok: true,
            item: res.item,
            preset,
            summary: `已复制「${preset.title}」为自定义言灵，可自由调整步骤与连招`,
        };
    }

    function executeOrEnablePreset(presetOrId, opts = {}) {
        const preset = resolvePresetArg(presetOrId);
        if (!preset) {
            return { ok: false, error: "未找到指定的预设言灵", summary: "执行失败：未找到指定的预设言灵" };
        }
        const host = opts.host || (typeof window !== "undefined" ? window : globalThis);
        const store = opts.store || host?.setup?.CEYanlingStore || null;
        const runtime = opts.runtime || host?.setup?.CEYanlingRuntime || null;

        if (preset.kind === "action") {
            if (!runtime || typeof runtime.executeAction !== "function") {
                return { ok: false, error: "言灵执行器未就绪", summary: "执行失败：言灵执行器未就绪" };
            }
            const payload = toYanlingPayload(preset, { pinned: false });
            payload.id = preset.id;
            return runtime.executeAction(payload, {
                host,
                confirmed: opts.confirmed === true,
                confirmSceneJump: opts.confirmSceneJump,
            });
        }

        if (!store || typeof store.create !== "function") {
            return { ok: false, error: "言灵存储模块未就绪", summary: "启用失败：言灵存储模块未就绪" };
        }

        const existing = (store.list?.() || []).find(i => i.sourcePresetId === preset.id && i.kind === preset.kind);
        if (preset.kind === "watcher") {
            if (existing) {
                const updated = store.togglePin(existing.id, true);
                return {
                    ok: true,
                    kind: "watcher",
                    created: false,
                    item: updated.item || existing,
                    executionKind: "instant",
                    summary: `已启用并钉选状态监控：「${preset.title}」`,
                };
            }
            const created = store.create(toYanlingPayload(preset, { pinned: true, enabled: true }));
            if (!created.ok) {
                return { ok: false, error: (created.errors || []).join("；"), summary: `启用失败：${(created.errors || []).join("；")}` };
            }
            return {
                ok: true,
                kind: "watcher",
                created: true,
                item: created.item,
                executionKind: "instant",
                summary: `已添加并钉选状态监控：「${created.item.name}」`,
            };
        }

        if (preset.kind === "guard") {
            if (existing) {
                const updated = store.toggleEnabled(existing.id, true);
                return {
                    ok: true,
                    kind: "guard",
                    created: false,
                    item: updated.item || existing,
                    executionKind: "instant",
                    summary: `已启用自动守护：「${preset.title}」`,
                };
            }
            const created = store.create(toYanlingPayload(preset, { pinned: false, enabled: true }));
            if (!created.ok) {
                return { ok: false, error: (created.errors || []).join("；"), summary: `启用失败：${(created.errors || []).join("；")}` };
            }
            return {
                ok: true,
                kind: "guard",
                created: true,
                item: created.item,
                executionKind: "instant",
                summary: `已添加并启用自动守护：「${created.item.name}」`,
            };
        }

        return { ok: false, error: "不支持的预设形态", summary: "操作失败：不支持的预设形态" };
    }

    function pinPresetToSidebar(presetOrId, opts = {}) {
        const preset = resolvePresetArg(presetOrId);
        if (!preset) {
            return { ok: false, error: "未找到指定的预设言灵", summary: "钉选失败：未找到指定的预设言灵" };
        }
        const host = opts.host || (typeof window !== "undefined" ? window : globalThis);
        const store = opts.store || host?.setup?.CEYanlingStore || null;
        if (!store || typeof store.create !== "function") {
            return { ok: false, error: "言灵存储模块未就绪", summary: "钉选失败：言灵存储模块未就绪" };
        }

        const existing = (store.list?.() || []).find(i => i.sourcePresetId === preset.id && i.kind === preset.kind);
        if (preset.kind === "guard") {
            if (existing) {
                const res = store.toggleEnabled(existing.id, true);
                return {
                    ok: true,
                    created: false,
                    item: res.item || existing,
                    executionKind: "instant",
                    summary: `已启用自动守护「${preset.title}」（将在左侧状态栏守护胶囊显示）`,
                };
            }
            const created = store.create(toYanlingPayload(preset, { pinned: false, enabled: true }));
            if (!created.ok) {
                return { ok: false, error: (created.errors || []).join("；"), summary: `启用失败：${(created.errors || []).join("；")}` };
            }
            return {
                ok: true,
                created: true,
                item: created.item,
                executionKind: "instant",
                summary: `已添加并启用自动守护「${created.item.name}」（将在左侧状态栏守护胶囊显示）`,
            };
        }

        if (existing) {
            const res = store.togglePin(existing.id, true);
            return {
                ok: true,
                created: false,
                item: res.item || existing,
                executionKind: preset.executionKind,
                summary: `已将「${preset.title}」钉选至左侧状态栏`,
            };
        }
        const created = store.create(toYanlingPayload(preset, { pinned: true, enabled: true }));
        if (!created.ok) {
            return { ok: false, error: (created.errors || []).join("；"), summary: `钉选失败：${(created.errors || []).join("；")}` };
        }
        return {
            ok: true,
            created: true,
            item: created.item,
            executionKind: preset.executionKind,
            summary: `已添加并钉选「${created.item.name}」至左侧状态栏`,
        };
    }

    function loadRegisteredDomainsFromDisk(options = {}) {
        if (typeof require !== "function") return [];
        let fsMod;
        let pathMod;
        try {
            fsMod = require("node:fs");
            pathMod = require("node:path");
        } catch (_) {
            return [];
        }
        const scriptsDir = options.scriptsDir || (typeof __dirname === "string" ? __dirname : "");
        if (!scriptsDir || !fsMod.existsSync(scriptsDir)) return [];

        const files = fsMod.readdirSync(scriptsDir)
            .filter(name => /^CE_YanlingPresets_D\d{2}[AB]?\.js$/.test(name))
            .sort();

        const results = [];
        for (const file of files) {
            const fullPath = pathMod.join(scriptsDir, file);
            if (options.fresh !== false) {
                try {
                    delete require.cache[require.resolve(fullPath)];
                } catch (_) { /* ignore */ }
            }
            const mod = require(fullPath);
            if (mod && typeof mod.domainId === "string" && Array.isArray(mod.presets)) {
                const reg = registerDomain(mod.domainId, mod.presets, { registry: options.registry });
                results.push(Object.assign({ file }, reg));
            }
        }
        return results;
    }

    // =========================================================================
    // Pure-DOM UI Helpers (strictly textContent, zero innerHTML, zero Wikifier)
    // =========================================================================
    const presetsViewStates = new WeakMap();

    function clearChildren(el) {
        if (!el) return;
        while (el.firstChild) el.removeChild(el.firstChild);
        if (Array.isArray(el.children) && el.children.length > 0) {
            while (el.children.length > 0) el.removeChild(el.children[el.children.length - 1]);
        }
        el.textContent = "";
    }

    function bindEvent(el, type, handler) {
        if (!el || typeof handler !== "function") return;
        if (typeof el.addEventListener === "function") el.addEventListener(type, handler);
        else el[`on${type}`] = handler;
    }

    function makeEl(doc, tag, className, text) {
        const el = doc.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function makeButton(doc, text, className, attrs, onClick) {
        const btn = makeEl(doc, "button", className || "CE-yanling-btn dol-btn", text);
        btn.type = "button";
        if (attrs && typeof attrs === "object") {
            for (const [k, v] of Object.entries(attrs)) {
                if (v !== undefined && v !== null) btn.setAttribute(k, String(v));
            }
        }
        if (typeof onClick === "function") bindEvent(btn, "click", onClick);
        return btn;
    }

    function appendExecutionBadge(doc, badgesContainer, preset) {
        const isJump = preset.executionKind === "scene-jump";
        const badge = makeEl(
            doc,
            "span",
            isJump ? "CE-yanling-badge CE-yanling-badge-scene-jump" : "CE-yanling-badge CE-yanling-badge-instant",
            isJump ? "触发场景" : "即时生效",
        );
        badge.setAttribute("data-badge", isJump ? "scene-jump" : "instant");
        badgesContainer.appendChild(badge);
    }

    function runPresetWithUI(preset, ctx, confirmed) {
        const res = executeOrEnablePreset(preset, {
            host: ctx.host,
            store: ctx.store,
            runtime: ctx.runtime,
            confirmed: confirmed === true,
        });
        if (res && res.needsConfirmation === true && confirmed !== true && typeof ctx.requestSceneJumpConfirm === "function") {
            ctx.requestSceneJumpConfirm({
                itemName: preset.title,
                confirmReason: res.confirmReason || "combat",
                confirmMessage: res.confirmMessage,
                onConfirm: () => runPresetWithUI(preset, ctx, true),
            });
            return res;
        }
        ctx.showFeedback?.(res);
        ctx.refreshAll?.();
        return res;
    }

    function readPresetFilterPrefs(store) {
        const raw = store && typeof store.getPrefs === "function" ? (store.getPrefs() || {}) : {};
        const rawDomain = typeof raw.presetDomainId === "string" ? raw.presetDomainId.trim() : "all";
        const domainId = (rawDomain === "all" || rawDomain === "D12" || DOMAIN_BY_ID.has(rawDomain)) ? rawDomain : "all";
        const rawKind = typeof raw.presetKind === "string" ? raw.presetKind.trim() : "all";
        const kind = (rawKind === "all" || ALLOWED_PRESET_KINDS.includes(rawKind)) ? rawKind : "all";
        const rawExec = typeof raw.presetExecutionKind === "string" ? raw.presetExecutionKind.trim() : "all";
        const executionKind = (rawExec === "all" || rawExec === "instant" || rawExec === "scene-jump") ? rawExec : "all";
        const rawTag = typeof raw.presetTag === "string" ? raw.presetTag.trim() : "all";
        const tag = rawTag || "all";
        return { domainId, kind, executionKind, tag };
    }

    function persistPresetFilterPrefs(vState) {
        vState?.ctx?.store?.setPrefs?.({
            presetDomainId: vState.domainId || "all",
            presetKind: vState.kind || "all",
            presetExecutionKind: vState.executionKind || "all",
            presetTag: vState.tag || "all",
        });
    }

    // =========================================================================
    // Preset Library View Renderer (mounted into CE_YanlingUI "presets" view)
    // =========================================================================
    function createPresetsViewState(container, ctx) {
        const { doc } = ctx;
        const savedFilters = readPresetFilterPrefs(ctx?.store);
        const vState = {
            ctx,
            domainId: savedFilters.domainId,
            query: "",
            composing: false,
            kind: savedFilters.kind,
            executionKind: savedFilters.executionKind,
            tag: savedFilters.tag,
            rootEl: makeEl(doc, "div", "CE-yanling-presets-view"),
            domainBarEl: makeEl(doc, "div", "CE-yanling-preset-domains"),
            filterBarEl: makeEl(doc, "div", "CE-yanling-preset-filters"),
            searchInput: makeEl(doc, "input", "CE-yanling-search CE-yanling-preset-search"),
            kindSelect: makeEl(doc, "select", "CE-yanling-select"),
            execSelect: makeEl(doc, "select", "CE-yanling-select"),
            tagsBarEl: makeEl(doc, "div", "CE-yanling-preset-tags"),
            metaBarEl: makeEl(doc, "div", "CE-yanling-preset-meta"),
            cardsEl: makeEl(doc, "div", "CE-yanling-preset-cards"),
        };

        vState.searchInput.type = "text";
        vState.searchInput.placeholder = "中文搜索预设名称、标签、领域或步骤摘要（如：金贞操带、烘干、压力、血月）";
        vState.searchInput.setAttribute("data-role", "preset-search");
        bindEvent(vState.searchInput, "compositionstart", () => { vState.composing = true; });
        bindEvent(vState.searchInput, "compositionend", e => {
            vState.composing = false;
            vState.query = String(e?.target?.value ?? vState.searchInput.value ?? "");
            renderPresetCards(vState);
        });
        bindEvent(vState.searchInput, "input", e => {
            vState.query = String(e?.target?.value ?? vState.searchInput.value ?? "");
            if (!vState.composing) renderPresetCards(vState);
        });

        vState.kindSelect.setAttribute("data-role", "preset-kind-filter");
        for (const [val, label] of [
            ["all", "全部形态"],
            ["action", "动作言灵"],
            ["watcher", "状态监控"],
            ["guard", "自动守护"],
        ]) {
            const opt = makeEl(doc, "option", "", label);
            opt.value = val;
            vState.kindSelect.appendChild(opt);
        }
        vState.kindSelect.value = vState.kind;
        bindEvent(vState.kindSelect, "change", e => {
            vState.kind = String(e?.target?.value ?? vState.kindSelect.value ?? "all");
            persistPresetFilterPrefs(vState);
            renderPresetCards(vState);
        });

        vState.execSelect.setAttribute("data-role", "preset-exec-filter");
        for (const [val, label] of [
            ["all", "全部触发性质"],
            ["instant", "即时生效（可单步撤销）"],
            ["scene-jump", "触发场景（含场景跳转）"],
        ]) {
            const opt = makeEl(doc, "option", "", label);
            opt.value = val;
            vState.execSelect.appendChild(opt);
        }
        vState.execSelect.value = vState.executionKind;
        bindEvent(vState.execSelect, "change", e => {
            vState.executionKind = String(e?.target?.value ?? vState.execSelect.value ?? "all");
            persistPresetFilterPrefs(vState);
            renderPresetCards(vState);
        });

        vState.filterBarEl.appendChild(vState.searchInput);
        vState.filterBarEl.appendChild(vState.kindSelect);
        vState.filterBarEl.appendChild(vState.execSelect);

        vState.rootEl.appendChild(vState.domainBarEl);
        vState.rootEl.appendChild(vState.filterBarEl);
        vState.rootEl.appendChild(vState.tagsBarEl);
        vState.rootEl.appendChild(vState.metaBarEl);
        vState.rootEl.appendChild(vState.cardsEl);

        clearChildren(container);
        container.appendChild(vState.rootEl);
        return vState;
    }

    function renderDomainNav(vState) {
        const { doc } = vState.ctx;
        clearChildren(vState.domainBarEl);
        const domains = getDomains();
        const totalCount = domains.reduce((acc, d) => acc + d.count, 0);

        const allBtn = makeButton(
            doc,
            `全部领域 (${totalCount})`,
            vState.domainId === "all"
                ? "CE-yanling-preset-domain-btn active dol-btn tiny"
                : "CE-yanling-preset-domain-btn dol-btn tiny",
            { "data-domain-id": "all" },
            () => {
                vState.domainId = "all";
                vState.tag = "all";
                persistPresetFilterPrefs(vState);
                renderDomainNav(vState);
                renderTagChips(vState);
                renderPresetCards(vState);
            },
        );
        vState.domainBarEl.appendChild(allBtn);

        for (const dom of domains) {
            const isActive = vState.domainId === dom.id;
            const btn = makeButton(
                doc,
                `${dom.shortTitle} (${dom.count})`,
                isActive
                    ? "CE-yanling-preset-domain-btn active dol-btn tiny"
                    : "CE-yanling-preset-domain-btn dol-btn tiny",
                { "data-domain-id": dom.id, title: dom.title },
                () => {
                    vState.domainId = dom.id;
                    vState.tag = "all";
                    persistPresetFilterPrefs(vState);
                    renderDomainNav(vState);
                    renderTagChips(vState);
                    renderPresetCards(vState);
                },
            );
            vState.domainBarEl.appendChild(btn);
        }
    }

    function renderTagChips(vState) {
        const { doc } = vState.ctx;
        clearChildren(vState.tagsBarEl);
        const tags = getAllTags(vState.domainId);
        if (tags.length === 0) return;

        const allChip = makeButton(
            doc,
            "全部标签",
            vState.tag === "all"
                ? "CE-yanling-preset-tag-chip active"
                : "CE-yanling-preset-tag-chip",
            { "data-tag": "all" },
            () => {
                vState.tag = "all";
                persistPresetFilterPrefs(vState);
                renderTagChips(vState);
                renderPresetCards(vState);
            },
        );
        vState.tagsBarEl.appendChild(allChip);

        for (const entry of tags.slice(0, 24)) {
            const isActive = vState.tag === entry.tag;
            const chip = makeButton(
                doc,
                `#${entry.tag} (${entry.count})`,
                isActive
                    ? "CE-yanling-preset-tag-chip active"
                    : "CE-yanling-preset-tag-chip",
                { "data-tag": entry.tag },
                () => {
                    vState.tag = vState.tag === entry.tag ? "all" : entry.tag;
                    persistPresetFilterPrefs(vState);
                    renderTagChips(vState);
                    renderPresetCards(vState);
                },
            );
            vState.tagsBarEl.appendChild(chip);
        }
    }

    function renderPresetCards(vState) {
        const ctx = vState.ctx;
        const { doc, store, schema, registry } = ctx;
        clearChildren(vState.metaBarEl);
        clearChildren(vState.cardsEl);

        const totalInDomain = byDomain(vState.domainId).length;
        const matches = search({
            domainId: vState.domainId,
            query: vState.query,
            kind: vState.kind,
            executionKind: vState.executionKind,
            tag: vState.tag,
            schema,
            registry,
        });

        const activeDomainMeta = vState.domainId !== "all" ? getDomainMeta(vState.domainId) : null;
        if (activeDomainMeta) {
            vState.metaBarEl.appendChild(makeEl(doc, "div", "CE-yanling-preset-domain-heading", activeDomainMeta.title));
            vState.metaBarEl.appendChild(makeEl(doc, "div", "CE-yanling-preset-domain-sub", activeDomainMeta.description));
        }
        vState.metaBarEl.appendChild(
            makeEl(doc, "div", "CE-yanling-preset-count", `当前显示 ${matches.length} / ${totalInDomain} 条预设`),
        );

        if (matches.length === 0) {
            vState.cardsEl.appendChild(
                makeEl(doc, "div", "CE-yanling-empty", "当前筛选条件下暂无匹配的预设言灵，可尝试清空关键词或切换其他玩法领域。"),
            );
            return;
        }

        for (const preset of matches) {
            const card = makeEl(doc, "div", "CE-yanling-card CE-yanling-preset-card");
            card.setAttribute("data-preset-id", preset.id);
            card.setAttribute("data-domain-id", preset.domainId);
            card.setAttribute("data-preset-kind", preset.kind);
            card.setAttribute("data-execution-kind", preset.executionKind);

            const head = makeEl(doc, "div", "CE-yanling-card-head");
            head.appendChild(makeEl(doc, "span", "CE-yanling-card-title", preset.title));

            const badges = makeEl(doc, "div", "CE-yanling-badges");
            badges.appendChild(
                makeEl(doc, "span", `CE-yanling-badge CE-yanling-badge-kind-${preset.kind}`, KIND_LABELS[preset.kind] || preset.kind),
            );
            appendExecutionBadge(doc, badges, preset);
            const domMeta = getDomainMeta(preset.domainId);
            if (domMeta) {
                badges.appendChild(makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-cat", domMeta.shortTitle));
            }
            head.appendChild(badges);
            card.appendChild(head);

            if (preset.description) {
                card.appendChild(makeEl(doc, "div", "CE-yanling-card-desc", preset.description));
            }

            const summaryText = summarizePreset(preset, { schema, registry });
            card.appendChild(makeEl(doc, "div", "CE-yanling-card-summary", summaryText));

            if (Array.isArray(preset.tags) && preset.tags.length > 0) {
                const tagsRow = makeEl(doc, "div", "CE-yanling-preset-card-tags");
                for (const tag of preset.tags) {
                    const tagBtn = makeButton(
                        doc,
                        `#${tag}`,
                        "CE-yanling-preset-tag-pill",
                        { "data-tag-pill": tag },
                        () => {
                            vState.tag = vState.tag === tag ? "all" : tag;
                            persistPresetFilterPrefs(vState);
                            renderTagChips(vState);
                            renderPresetCards(vState);
                        },
                    );
                    tagsRow.appendChild(tagBtn);
                }
                card.appendChild(tagsRow);
            }

            const actions = makeEl(doc, "div", "CE-yanling-card-actions");
            const execLabel = preset.kind === "action" ? "立即执行" : "立即启用";
            actions.appendChild(
                makeButton(
                    doc,
                    execLabel,
                    preset.kind === "action"
                        ? "CE-yanling-btn CE-yanling-btn-primary dol-btn small"
                        : (preset.kind === "watcher"
                            ? "CE-yanling-btn CE-yanling-btn-watcher dol-btn small"
                            : "CE-yanling-btn CE-yanling-btn-guard dol-btn small"),
                    { "data-action": "preset-execute", "data-preset-id": preset.id },
                    () => runPresetWithUI(preset, ctx, false),
                ),
            );
            actions.appendChild(
                makeButton(
                    doc,
                    "钉选侧边栏",
                    "CE-yanling-btn dol-btn small",
                    { "data-action": "preset-pin", "data-preset-id": preset.id },
                    () => {
                        const res = pinPresetToSidebar(preset, { store, host: ctx.host });
                        ctx.showFeedback?.(res);
                        ctx.refreshAll?.();
                    },
                ),
            );
            actions.appendChild(
                makeButton(
                    doc,
                    "复制为自定义言灵",
                    "CE-yanling-btn dol-btn small",
                    { "data-action": "preset-clone", "data-preset-id": preset.id },
                    () => {
                        const res = cloneToCustomYanling(preset, { store, host: ctx.host });
                        ctx.showFeedback?.(res);
                        if (res.ok && res.item && typeof ctx.openItemEditor === "function") {
                            ctx.openItemEditor(res.item);
                        } else {
                            ctx.refreshAll?.();
                        }
                    },
                ),
            );
            card.appendChild(actions);
            vState.cardsEl.appendChild(card);
        }
    }

    function renderPresetsView(ctx) {
        if (!ctx || !ctx.container || !ctx.doc) return false;
        let vState = presetsViewStates.get(ctx.container);
        if (!vState || vState.rootEl.parentNode !== ctx.container) {
            vState = createPresetsViewState(ctx.container, ctx);
            presetsViewStates.set(ctx.container, vState);
        } else {
            vState.ctx = ctx;
            if (ctx.store && typeof ctx.store.getPrefs === "function") {
                const synced = readPresetFilterPrefs(ctx.store);
                vState.domainId = synced.domainId;
                vState.kind = synced.kind;
                vState.executionKind = synced.executionKind;
                vState.tag = synced.tag;
                vState.kindSelect.value = vState.kind;
                vState.execSelect.value = vState.executionKind;
            }
        }
        renderDomainNav(vState);
        renderTagChips(vState);
        renderPresetCards(vState);
        return true;
    }

    // =========================================================================
    // Empty-State 10-Second Onboarding Hero Renderer
    // =========================================================================
    function renderOnboardingHero(ctx) {
        if (!ctx || !ctx.container || !ctx.doc) return false;
        const { container, doc, store, schema, registry } = ctx;

        const hero = makeEl(doc, "div", "CE-yanling-empty-onboarding CE-yanling-onboarding-hero");
        hero.setAttribute("data-role", "onboarding-hero");

        hero.appendChild(makeEl(doc, "div", "CE-yanling-onboarding-title", "10 秒上手言灵系统"));
        hero.appendChild(
            makeEl(
                doc,
                "div",
                "CE-yanling-onboarding-intro",
                "言灵是跨存档保存的零代码工具栏：支持「动作言灵」一键连招、「状态监控」侧边栏实时盯盘与「自动守护」条件触发，先试一下下方高频推荐预设吧！",
            ),
        );

        const starters = getRecommendedStarterPresets(6);
        const grid = makeEl(doc, "div", "CE-yanling-onboarding-grid");

        for (const preset of starters) {
            const card = makeEl(doc, "div", "CE-yanling-onboarding-card");
            card.setAttribute("data-starter-id", preset.id);
            card.setAttribute("data-preset-kind", preset.kind);
            card.setAttribute("data-execution-kind", preset.executionKind);

            const head = makeEl(doc, "div", "CE-yanling-card-head");
            head.appendChild(makeEl(doc, "span", "CE-yanling-card-title", preset.title));
            const badges = makeEl(doc, "div", "CE-yanling-badges");
            badges.appendChild(
                makeEl(doc, "span", `CE-yanling-badge CE-yanling-badge-kind-${preset.kind}`, KIND_LABELS[preset.kind] || preset.kind),
            );
            appendExecutionBadge(doc, badges, preset);
            head.appendChild(badges);
            card.appendChild(head);

            if (preset.description) {
                card.appendChild(makeEl(doc, "div", "CE-yanling-card-desc", preset.description));
            }
            card.appendChild(makeEl(doc, "div", "CE-yanling-card-summary", summarizePreset(preset, { schema, registry })));

            const actions = makeEl(doc, "div", "CE-yanling-card-actions");
            actions.appendChild(
                makeButton(
                    doc,
                    preset.kind === "action" ? "立即试用" : "立即启用",
                    "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
                    { "data-action": "onboarding-try", "data-preset-id": preset.id },
                    () => runPresetWithUI(preset, ctx, false),
                ),
            );
            actions.appendChild(
                makeButton(
                    doc,
                    "钉选到侧边栏",
                    "CE-yanling-btn dol-btn small",
                    { "data-action": "onboarding-pin", "data-preset-id": preset.id },
                    () => {
                        const res = pinPresetToSidebar(preset, { store, host: ctx.host });
                        ctx.showFeedback?.(res);
                        ctx.refreshAll?.();
                    },
                ),
            );
            card.appendChild(actions);
            grid.appendChild(card);
        }
        hero.appendChild(grid);

        const footer = makeEl(doc, "div", "CE-yanling-onboarding-footer CE-yanling-card-actions");
        footer.appendChild(
            makeButton(
                doc,
                "浏览全部预设言灵库（12 大领域）",
                "CE-yanling-btn CE-yanling-btn-primary dol-btn",
                { "data-action": "open-presets-library" },
                () => ctx.switchView?.("presets"),
            ),
        );
        if (typeof ctx.openNewAction === "function") {
            footer.appendChild(
                makeButton(
                    doc,
                    "+ 自建动作言灵",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "new-action-empty" },
                    () => ctx.openNewAction(),
                ),
            );
        }
        if (typeof ctx.openNewWatcher === "function") {
            footer.appendChild(
                makeButton(
                    doc,
                    "+ 自建状态监控",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "new-watcher-empty" },
                    () => ctx.openNewWatcher(),
                ),
            );
        }
        if (typeof ctx.openNewGuard === "function") {
            footer.appendChild(
                makeButton(
                    doc,
                    "+ 自建自动守护",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "new-guard-empty" },
                    () => ctx.openNewGuard(),
                ),
            );
        }
        hero.appendChild(footer);
        container.appendChild(hero);
        return true;
    }

    function installUI(uiApi) {
        if (!uiApi || typeof uiApi.registerView !== "function") return false;
        uiApi.registerView("presets", renderPresetsView);
        return true;
    }

    return {
        DOMAINS,
        CANONICAL_DOMAIN_IDS,
        ALLOWED_PRESET_KINDS,
        registerDomain,
        unregisterDomain,
        resetToStarters,
        getDomains,
        getDomainMeta,
        getAll,
        byDomain,
        getById,
        search,
        getAllTags,
        getRecommendedStarterPresets,
        summarizePreset,
        toYanlingPayload,
        cloneToCustomYanling,
        executeOrEnablePreset,
        pinPresetToSidebar,
        loadRegisteredDomainsFromDisk,
        renderPresetsView,
        renderOnboardingHero,
        installUI,
    };
});
