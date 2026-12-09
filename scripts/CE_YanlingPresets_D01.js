/**
 * Deep Gameplay Presets — Domain D01:
 * 核心状态、生理、卧室药丸与日常急救
 *
 * All variable paths, numeric boundaries, pill keys, body-liquid slots,
 * passages, and Story Catalog eventIds are verified verbatim against
 * Degrees of Lewdity 0.5.13.8 source.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    }
    if (typeof window !== "undefined") {
        mountToHost(root, api);
    }

    function mountToHost(target, mod) {
        const tryMount = () => {
            const presetsApi = target?.setup?.CEYanlingPresets;
            if (!presetsApi || typeof presetsApi.registerDomain !== "function") return false;
            presetsApi.registerDomain(mod.domainId, mod.presets);
            return true;
        };
        if (tryMount()) return true;
        if (target?.document && typeof target?.jQuery === "function") {
            const ns = ".CEYanlingPresets_D01";
            const retry = () => {
                if (!tryMount()) return;
                target.jQuery(target.document).off(":storyready" + ns, retry);
            };
            target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        }
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D01";

    // Canonical 15 DoL 0.5.13.8 body liquid slots (04-Variables/variables-static.twee setup.bodyliquid.bodyparts)
    const BODY_LIQUID_PARTS = Object.freeze([
        "neck",
        "rightarm",
        "leftarm",
        "thigh",
        "bottom",
        "tummy",
        "chest",
        "face",
        "hair",
        "feet",
        "vaginaoutside",
        "vagina",
        "penis",
        "anus",
        "mouth",
    ]);

    // Canonical 15 DoL 0.5.13.8 bedroom pills (03-JavaScript/bedroom-pills.js setup.pills + physicalAdjustments.twee)
    const ALL_PILL_NAMES = Object.freeze([
        "bottom reduction",
        "bottom growth",
        "bottom blocker",
        "breast reduction",
        "breast growth",
        "breast blocker",
        "penis reduction",
        "penis growth",
        "penis blocker",
        "fertility booster",
        "contraceptive",
        "Anti-Parasite Cream",
        "asylum's prescription",
        "Dr Harper's prescription",
        "Hair Growth Formula",
    ]);

    function buildBodyLiquidAssignments(levelGoo, levelSemen, levelNectar, hygieneVal) {
        const assignments = BODY_LIQUID_PARTS.map(part => ({
            path: `V.player.bodyliquid.${part}`,
            value: { goo: levelGoo, semen: levelSemen, nectar: levelNectar },
            label: `体液(${part})`,
        }));
        const outerCount = 12; // setup.bodyliquid.outerbodyparts.length
        const innerWeight = 3 * 3; // 3 inner parts * 3 weight in goocount()
        const gooOut = levelGoo * outerCount;
        const semenOut = levelSemen * outerCount;
        const nectarOut = levelNectar * outerCount;
        const liquidOut = gooOut + semenOut + nectarOut;
        const gooIn = levelGoo * innerWeight;
        const semenIn = levelSemen * innerWeight;
        const nectarIn = levelNectar * innerWeight;
        const liquidIn = gooIn + semenIn + nectarIn;

        assignments.push(
            { path: "V.hygiene", value: hygieneVal, label: "清洁度" },
            { path: "V.goooutsidecount", value: gooOut, label: "体表粘液计数" },
            { path: "V.semenoutsidecount", value: semenOut, label: "体表精液计数" },
            { path: "V.nectaroutsidecount", value: nectarOut, label: "体表花蜜计数" },
            { path: "V.liquidoutsidecount", value: liquidOut, label: "体表体液总量" },
            { path: "V.goocount", value: gooOut + gooIn, label: "全身粘液总量" },
            { path: "V.semencount", value: semenOut + semenIn, label: "全身精液总量" },
            { path: "V.nectarcount", value: nectarOut + nectarIn, label: "全身花蜜总量" },
            { path: "V.liquidcount", value: liquidOut + liquidIn, label: "全身体液总量" },
        );
        return assignments;
    }

    function buildPillsMap(defaultOwned, overrides) {
        const map = {};
        for (const name of ALL_PILL_NAMES) {
            map[name] = Object.assign(
                { autoTake: false, doseTaken: 0, owned: defaultOwned, overdose: 0 },
                overrides && overrides[name] ? overrides[name] : null,
            );
        }
        return map;
    }

    const presets = [
        // ============================================================
        // 1. 核心生理与心理急救 (Core Physiology & Emergency Relief)
        // ============================================================
        {
            id: "yl_d01_full_emergency_recovery",
            domainId: DOMAIN_ID,
            title: "核心状态一键急救（全恢复 + 体温 37°C + 防昏厥）",
            description: "清零疼痛、压力、创伤、疲劳、兴奋、醉酒、药物、致幻与全身淤青，补满自控与氧气，并将体温复常至 37°C 且解除昏迷标记。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "急救", "恢复", "体温", "核心状态"],
            steps: [
                { blockId: "core_full_recovery", params: { clearBruises: true } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "体温", valueLabel: "37°C" },
                            { path: "V.passout", value: false, label: "温控昏迷标记", valueLabel: "解除" },
                            { path: "V.orgasmdown", value: 0, label: "高潮失神回合", valueLabel: "0" },
                        ],
                        summaryLabel: "体温复常 37°C 并解除昏迷与高潮失神",
                    },
                },
            ],
        },
        {
            id: "yl_d01_full_prep_combo",
            domainId: DOMAIN_ID,
            title: "日常全套整备（恢复 + 清洗 15 部位体液 + 全干 + 修衣）",
            description: "一站式清负回满、清洗体表与体内 15 部位所有精液/粘液/花蜜、彻底烘干含外套在内的全部衣物并修复全身穿戴耐久。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "整备", "恢复", "清洗", "烘干", "修衣"],
            steps: [
                { blockId: "core_full_recovery", params: { clearBruises: true } },
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 0, label: "外套上装湿度" },
                            { path: "V.overupperwetstage", value: 0, label: "外套上装湿透阶段" },
                            { path: "V.overlowerwet", value: 0, label: "外套下装湿度" },
                            { path: "V.overlowerwetstage", value: 0, label: "外套下装湿透阶段" },
                            { path: "V.player.bodyTemperature", value: 37, label: "体温" },
                            { path: "V.passout", value: false, label: "温控昏迷标记" },
                            ...buildBodyLiquidAssignments(0, 0, 0, 0),
                        ],
                        summaryLabel: "烘干外套、复常体温 37°C 并彻底清洗全身 15 部位体液",
                    },
                },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "yl_d01_detox_sober_clear",
            domainId: DOMAIN_ID,
            title: "一键解酒、解春药与去致幻（恢复清醒）",
            description: "立即清零醉酒（$drunk）、催情药物（$drugged）与致幻剂（$hallucinogen），恢复清醒神志。",
            kind: "action",
            executionKind: "instant",
            tags: ["解酒", "解毒", "致幻", "催情", "清醒"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "drunk", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "drugged", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "hallucinogen", mode: "set", value: 0 } },
            ],
        },
        {
            id: "yl_d01_debug_status_spike",
            domainId: DOMAIN_ID,
            title: "调试状态加压（疼痛 +50 / 压力 +5000 / 创伤 +2000 / 醉酒药物致幻）",
            description: "复刻官方调试面板的疼痛/压力/创伤提升与醉酒、催情、致幻施加，便于测试急救与医院触发剧情，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["调试", "压力", "创伤", "疼痛", "醉酒", "致幻"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "pain", mode: "delta", value: 50 } },
                { blockId: "core_set_stat", params: { stat: "stress", mode: "delta", value: 5000 } },
                { blockId: "core_set_stat", params: { stat: "trauma", mode: "delta", value: 2000 } },
                { blockId: "core_set_stat", params: { stat: "drunk", mode: "delta", value: 60 } },
                { blockId: "core_set_stat", params: { stat: "drugged", mode: "delta", value: 600 } },
                { blockId: "core_set_stat", params: { stat: "hallucinogen", mode: "delta", value: 600 } },
            ],
        },
        {
            id: "yl_d01_arousal_orgasm_clear",
            domainId: DOMAIN_ID,
            title: "情欲清零与高潮疲态重置",
            description: "将兴奋度（$arousal）、累计高潮计数（$orgasmcount）与高潮失神回合（$orgasmdown）全部归零。",
            kind: "action",
            executionKind: "instant",
            tags: ["情欲", "兴奋", "高潮", "重置"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "arousal", mode: "set", value: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.orgasmcount", value: 0, label: "累计高潮计数" },
                            { path: "V.orgasmdown", value: 0, label: "高潮失神回合" },
                        ],
                        summaryLabel: "重置高潮计数与高潮失神状态",
                    },
                },
            ],
        },
        {
            id: "yl_d01_arousal_peak_setup",
            domainId: DOMAIN_ID,
            title: "情欲瞬间拉满至高潮临界（Arousal Max）",
            description: "将兴奋度（$arousal）拉满至上限 10000，便于触发各类高潮相关分支或调试测试。",
            kind: "action",
            executionKind: "instant",
            tags: ["情欲", "兴奋", "高潮", "调试"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "arousal", mode: "set", value: 10000 } },
            ],
        },
        {
            id: "yl_d01_temperature_passout_rescue",
            domainId: DOMAIN_ID,
            title: "失温 / 中暑与压力昏迷急救（37°C + 清零昏厥记录）",
            description: "将体温重置为安全 37°C，解除冷/热昏迷标记（$passout），清空压力与疲劳并归零累计昏厥次数（$passoutstat，保护 50/150 天无昏厥成就）。",
            kind: "action",
            executionKind: "instant",
            tags: ["体温", "失温", "中暑", "昏厥", "无昏厥挑战", "急救"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "stress", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "tiredness", mode: "set", value: 0 } },
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "体温", valueLabel: "37°C" },
                            { path: "V.passout", value: false, label: "温控昏迷标记", valueLabel: "解除" },
                            { path: "V.passoutstat", value: 0, label: "累计昏厥次数", valueLabel: "0 次" },
                            { path: "V.sleephour", value: 0, label: "剩余睡眠计时", valueLabel: "0" },
                        ],
                        summaryLabel: "体温复常 37°C、解除昏迷并清零昏厥统计",
                    },
                },
            ],
        },

        // ============================================================
        // 2. 核心基础特性、意识、纯洁与贞洁 (Core Characteristics & Virginity)
        // ============================================================
        {
            id: "yl_d01_core_characteristics_max",
            domainId: DOMAIN_ID,
            title: "核心基础属性拉满（纯洁 / 美貌 / 体格 / 意志）",
            description: "将纯洁设为 1000、美貌设为 10000、体格设为 15000、意志力设为 1000，符合 DoL 0.5.13.8 clamp 边界。",
            kind: "action",
            executionKind: "instant",
            tags: ["核心特性", "纯洁", "美貌", "体格", "意志"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "purity", mode: "set", value: 1000 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.beauty", value: 10000, label: "容貌 / 美貌" },
                            { path: "V.physique", value: 15000, label: "体格" },
                            { path: "V.willpower", value: 1000, label: "意志力" },
                        ],
                        summaryLabel: "美貌 10000 / 体格 15000 / 意志 1000",
                    },
                },
            ],
        },
        {
            id: "yl_d01_awareness_most_aware",
            domainId: DOMAIN_ID,
            title: "意识拉升至「洞悉真相」（意识 600 / 等级 4 · Most Aware）",
            description: "将意识值（$awareness）设为 600 并同步意识等级（$awarelevel = 4），满足 Most Aware 成就条件并解锁高意识选项。",
            kind: "action",
            executionKind: "instant",
            tags: ["意识", "成就", "洞悉真相", "Most Aware"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "awareness", mode: "set", value: 600 } },
                { blockId: "set_var", params: { path: "V.awarelevel", value: 4, label: "意识等级", valueLabel: "Lv.4" } },
            ],
        },
        {
            id: "yl_d01_awareness_most_innocent",
            domainId: DOMAIN_ID,
            title: "意识降至「纯真无邪」（意识 -200 / 等级 -1 · Most Innocent）",
            description: "将意识值（$awareness）设为 -200、意识等级设为 -1 并恢复满纯洁，满足 Most Innocent 成就条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["意识", "纯真", "纯洁", "成就", "Most Innocent"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "awareness", mode: "set", value: -200 } },
                { blockId: "core_set_stat", params: { stat: "purity", mode: "set", value: 1000 } },
                { blockId: "set_var", params: { path: "V.awarelevel", value: -1, label: "意识等级", valueLabel: "Lv.-1（纯真）" } },
            ],
        },
        {
            id: "yl_d01_purity_fallen_debug",
            domainId: DOMAIN_ID,
            title: "纯洁度下调调试（-500 · 堕落分支测试）",
            description: "对应调试面板 Purity Down，将纯洁度降低 500（安全钳制在 0–1000），便于测试低纯洁或堕落事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["纯洁", "调试", "堕落"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "purity", mode: "delta", value: -500 } },
            ],
        },
        {
            id: "yl_d01_virginity_restore_all",
            domainId: DOMAIN_ID,
            title: "全维度 7 项贞洁记录一键恢复（+ 满纯洁）",
            description: "完整恢复阴道、阴茎、肛门、口腔、初吻、牵手与圣殿誓言全部 7 项贞洁记录（$player.virginity），并将纯洁恢复至 1000。",
            kind: "action",
            executionKind: "instant",
            tags: ["贞洁", "纯洁", "初吻", "圣殿誓言"],
            steps: [
                { blockId: "trait_restore_virginity", params: { target: "all" } },
                { blockId: "core_set_stat", params: { stat: "purity", mode: "set", value: 1000 } },
            ],
        },

        // ============================================================
        // 3. 体液清洗、涂覆与泌乳/精液分泌 (Body Liquids & Secretions)
        // ============================================================
        {
            id: "yl_d01_wash_body_liquids_all",
            domainId: DOMAIN_ID,
            title: "全身 15 部位体液一键清洗（精液 / 粘液 / 花蜜归零）",
            description: "完整清除 DoL 0.5.13.8 全身 15 个部位的精液、粘液与花蜜残留，归零污秽度（$hygiene）及全部体液计数缓存。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "清洗", "体液", "精液", "粘液", "花蜜", "Wash"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildBodyLiquidAssignments(0, 0, 0, 0),
                        summaryLabel: "清洗全身 15 部位体液并归零污秽度与计数",
                    },
                },
            ],
        },
        {
            id: "yl_d01_drench_body_liquids_max",
            domainId: DOMAIN_ID,
            title: "全身满额体液涂覆（精液+粘液 Lv.5 · 满足 Fully Covered）",
            description: "复刻调试入口 Goo Me：将全身 15 部位精液与粘液拉满至 5 级并同步体表计数（120 ≥ 100），可直接满足「Fully Covered」成就条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["体液", "涂覆", "成就", "Fully Covered", "Goo Me"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildBodyLiquidAssignments(5, 5, 0, 2000),
                        summaryLabel: "全身 15 部位涂覆 Lv.5 精液与粘液（体表总量 120）",
                    },
                },
            ],
        },
        {
            id: "yl_d01_drench_body_liquids_light",
            domainId: DOMAIN_ID,
            title: "全身轻度体液涂覆（精液+粘液 Lv.1 · Goo Me Small）",
            description: "复刻调试入口 Goo Me Small：为全身 15 部位轻度涂覆 Lv.1 精液与粘液并同步体液计数。",
            kind: "action",
            executionKind: "instant",
            tags: ["体液", "涂覆", "轻度", "Goo Me Small"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildBodyLiquidAssignments(1, 1, 0, 2000),
                        summaryLabel: "全身 15 部位轻度涂覆 Lv.1 精液与粘液",
                    },
                },
            ],
        },
        {
            id: "yl_d01_fluids_lactation_full",
            domainId: DOMAIN_ID,
            title: "开启泌乳并注满乳汁与精液容量（3000ml · Feeling Full）",
            description: "开启泌乳（$lactating = 1，压力 100），将乳汁与精液容量及当前储量同时注满至 3000ml，满足「Feeling Full」并助力高产体液成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["泌乳", "乳汁", "精液", "体液", "成就", "Feeling Full"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lactating", value: 1, label: "泌乳开关", valueLabel: "开启" },
                            { path: "V.lactation_pressure", value: 100, label: "泌乳压力", valueLabel: "100" },
                            { path: "V.milk_volume", value: 3000, label: "乳汁容量", valueLabel: "3000ml" },
                            { path: "V.milk_amount", value: 3000, label: "当前乳汁", valueLabel: "3000ml" },
                            { path: "V.semen_volume", value: 3000, label: "精液容量", valueLabel: "3000ml" },
                            { path: "V.semen_amount", value: 3000, label: "当前精液", valueLabel: "3000ml" },
                        ],
                        summaryLabel: "开启泌乳并注满乳汁/精液 3000ml",
                    },
                },
            ],
        },
        {
            id: "yl_d01_fluids_empty_and_stop_lactation",
            domainId: DOMAIN_ID,
            title: "排空乳汁精液并关闭泌乳状态",
            description: "关闭泌乳开关（$lactating = 0）、清空泌乳压力并将当前乳汁与精液量归零。",
            kind: "action",
            executionKind: "instant",
            tags: ["泌乳", "乳汁", "精液", "排空"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lactating", value: 0, label: "泌乳开关", valueLabel: "关闭" },
                            { path: "V.lactation_pressure", value: 0, label: "泌乳压力", valueLabel: "0" },
                            { path: "V.milk_amount", value: 0, label: "当前乳汁", valueLabel: "0ml" },
                            { path: "V.semen_amount", value: 0, label: "当前精液", valueLabel: "0ml" },
                        ],
                        summaryLabel: "关闭泌乳并排空乳汁与精液",
                    },
                },
            ],
        },

        // ============================================================
        // 4. 衣物全干湿与全槽位耐久修复 (Clothing Dry/Soak & Repair)
        // ============================================================
        {
            id: "yl_d01_dry_and_repair_all_clothes",
            domainId: DOMAIN_ID,
            title: "全身衣物全干与全槽位耐久修复（含外套/内衣）",
            description: "烘干外套、上下外衣与上下内衣全部 6 组湿度及湿透阶段，并将身上所有穿戴衣物耐久修复至完好上限。",
            kind: "action",
            executionKind: "instant",
            tags: ["衣物", "烘干", "修衣", "耐久", "全槽位"],
            steps: [
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 0, label: "外套上装湿度" },
                            { path: "V.overupperwetstage", value: 0, label: "外套上装湿透阶段" },
                            { path: "V.overlowerwet", value: 0, label: "外套下装湿度" },
                            { path: "V.overlowerwetstage", value: 0, label: "外套下装湿透阶段" },
                        ],
                        summaryLabel: "清空外套上/下装湿度",
                    },
                },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "yl_d01_soak_all_clothes",
            domainId: DOMAIN_ID,
            title: "全身衣物完全湿透（6 槽位湿度 200 · 透衣测试）",
            description: "将外套、上下外衣与上下内衣全部 6 组湿度设为 200（湿透阶段 3），便于测试湿身与透衣事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["衣物", "湿身", "湿透", "测试"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 200, label: "外套上装湿度" },
                            { path: "V.overupperwetstage", value: 3, label: "外套上装阶段" },
                            { path: "V.overlowerwet", value: 200, label: "外套下装湿度" },
                            { path: "V.overlowerwetstage", value: 3, label: "外套下装阶段" },
                            { path: "V.upperwet", value: 200, label: "上衣湿度" },
                            { path: "V.upperwetstage", value: 3, label: "上衣阶段" },
                            { path: "V.lowerwet", value: 200, label: "下装湿度" },
                            { path: "V.lowerwetstage", value: 3, label: "下装阶段" },
                            { path: "V.underupperwet", value: 200, label: "上身内衣湿度" },
                            { path: "V.underupperwetstage", value: 3, label: "上身内衣阶段" },
                            { path: "V.underlowerwet", value: 200, label: "内裤湿度" },
                            { path: "V.underlowerwetstage", value: 3, label: "内裤阶段" },
                        ],
                        summaryLabel: "全身 6 槽位衣物设为完全湿透 (200 / Lv.3)",
                    },
                },
            ],
        },

        // ============================================================
        // 5. 金钱、喷雾、日常道具、成就防锁与模式 (Economy, Spray, Inventory, Feats & Modes)
        // ============================================================
        {
            id: "yl_d01_money_and_supplies_pack",
            domainId: DOMAIN_ID,
            title: "日常资金与随身补给包（+£5,000 + 避孕套/润滑剂/验孕棒）",
            description: "增加 £5,000 现金，补充 10 个避孕套、2 瓶随身润滑剂、4 支验孕棒以及随身奶昔与爆米花。",
            kind: "action",
            executionKind: "instant",
            tags: ["金钱", "补给", "避孕套", "润滑剂", "随身物品"],
            steps: [
                { blockId: "economy_money", params: { mode: "add", pounds: 5000 } },
                { blockId: "item_condoms", params: { mode: "add", amount: 10 } },
                { blockId: "item_lube", params: { bottles: 2 } },
                { blockId: "adjust_var", params: { path: "V.pregnancyTest", delta: 4, min: 0, max: 99, label: "验孕棒" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.milkshake", value: 2, label: "奶昔" },
                            { path: "V.popcorn", value: 2, label: "爆米花" },
                        ],
                        summaryLabel: "补充随身奶昔与爆米花",
                    },
                },
            ],
        },
        {
            id: "yl_d01_money_millionaire_fund",
            domainId: DOMAIN_ID,
            title: "百万富翁资金与谈判小费倍率（£1,000,000 + tipmod×10）",
            description: "将现金设为 £1,000,000（一次性满足 Pocket Change / Money Maker / Tycoon / Millionaire 全部金钱成就），并提升小费倍率 $tipmod = 10 助力 Negotiator 成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["金钱", "百万富翁", "小费", "成就", "Millionaire", "Negotiator"],
            steps: [
                { blockId: "economy_money", params: { mode: "set", pounds: 1000000 } },
                { blockId: "set_var", params: { path: "V.tipmod", value: 10, label: "小费倍率 ($tipmod)", valueLabel: "10×" } },
            ],
        },
        {
            id: "yl_d01_spray_max_and_infinite",
            domainId: DOMAIN_ID,
            title: "防狼喷雾补满 8 管并开启无限喷雾（满足 Max Those Shots）",
            description: "将防狼喷雾上限与当前次数补满至 8 管（触发 Max Those Shots 成就阈值）并开启原版无限喷雾标记（$infinitespray = 1）。",
            kind: "action",
            executionKind: "instant",
            tags: ["喷雾", "防狼喷雾", "无限喷雾", "成就", "Max Those Shots"],
            steps: [
                { blockId: "item_refill_spray", params: { mode: "refill", amount: 8 } },
                { blockId: "set_var", params: { path: "V.infinitespray", value: 1, label: "无限防狼喷雾", valueLabel: "开启" } },
            ],
        },
        {
            id: "yl_d01_timer_and_pheromones_debug",
            domainId: DOMAIN_ID,
            title: "场景倒计时立减 60 与开启调试信息素（$alluretest）",
            description: "将通用场景计时器 $timer 立减 60（最低 0，对应调试 Timer Down），并开启原版作弊面板中的调试信息素标记 $alluretest = 1。",
            kind: "action",
            executionKind: "instant",
            tags: ["倒计时", "信息素", "调试", "Timer Down"],
            steps: [
                { blockId: "adjust_var", params: { path: "V.timer", delta: -60, min: 0, label: "场景倒计时 ($timer)" } },
                { blockId: "set_var", params: { path: "V.alluretest", value: 1, label: "调试信息素 ($alluretest)", valueLabel: "开启" } },
            ],
        },
        {
            id: "yl_d01_feats_bypass_and_normal_mode",
            domainId: DOMAIN_ID,
            title: "成就防锁保护、开局加成与恢复标准模式",
            description: "启用 CE 成就防锁绕过（$CE_featBypass）、清除原版成就锁定与软锁标志、标记新周目加成已用（助力 A New Life）并恢复标准游戏模式（normal）。",
            kind: "action",
            executionKind: "instant",
            tags: ["成就", "游戏模式", "防锁", "开局", "铁人"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.CE_featBypass", value: true, label: "CE 成就防锁绕过", valueLabel: "开启" },
                            { path: "V.feats.locked", value: false, label: "成就锁定标记", valueLabel: "未锁定" },
                            { path: "V.feats.soft", value: false, label: "温柔模式成就软锁", valueLabel: "解除" },
                            { path: "V.gamemode", value: "normal", label: "游戏模式", valueLabel: "标准模式 (normal)" },
                            { path: "V.featsBoosts.pointsUsed", value: 1, label: "新周目加成点数记录", valueLabel: "1" },
                        ],
                        summaryLabel: "开启成就防锁保护、解除软锁并恢复标准模式",
                    },
                },
            ],
        },
        {
            id: "yl_d01_gamemode_soft_relief",
            domainId: DOMAIN_ID,
            title: "切换温柔模式（疼痛归零 + 满自控 · Soft Mode）",
            description: "将游戏模式切换为温柔模式（$gamemode = \"soft\"），即时清零疼痛并补满自控力，可随时用标准模式预设或单步撤销还原。",
            kind: "action",
            executionKind: "instant",
            tags: ["游戏模式", "温柔模式", "Soft Mode", "止痛", "自控"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.gamemode", value: "soft", label: "游戏模式", valueLabel: "温柔模式 (soft)" },
                            { path: "V.pain", value: 0, label: "疼痛", valueLabel: "0" },
                            { path: "V.control", value: 1000, label: "自控", valueLabel: "1000" },
                        ],
                        summaryLabel: "切换为温柔模式并清痛满自控",
                    },
                },
            ],
        },
        {
            id: "yl_d01_prep_hospital_keycard_quest",
            domainId: DOMAIN_ID,
            title: "备妥医院门禁卡窃取任务（黑客米奇医院委托前置）",
            description: "激活黑客米奇的医院门禁卡窃取委托（$pubfame.task = \"hospital\" / status = \"accepted\"），进入医院大厅即可向前台触发窃卡事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["医院", "门禁卡", "米奇", "委托", "前置"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pubfame.task", value: "hospital", label: "米奇委托目标", valueLabel: "医院门禁卡 (hospital)" },
                            { path: "V.pubfame.status", value: "accepted", label: "米奇委托状态", valueLabel: "已接取 (accepted)" },
                        ],
                        summaryLabel: "激活医院门禁卡窃取任务前置",
                    },
                },
            ],
        },

        // ============================================================
        // 6. 卧室药丸完整系统 (Complete Bedroom Pills System — All 15 Pills)
        // ============================================================
        {
            id: "yl_d01_pills_unlock_all_15",
            domainId: DOMAIN_ID,
            title: "解锁全部 15 种卧室药丸（全种类补满 14 份库存）",
            description: "解锁并补满卧室抽屉全部 15 种药丸与外用药（丰胸/缩胸/丰臀/缩臀/尺寸增长缩小/三类抑制剂/促排卵/避孕药/抗寄生虫软膏/哈珀与精神病院处方/生发喷雾各 14 份）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "卧室药丸", "解锁", "丰胸", "避孕", "生发", "处方"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁标记", valueLabel: "已解锁" },
                            { path: "V.sexStats.pills.pills", value: buildPillsMap(14), label: "全部 15 种卧室药丸库存", valueLabel: "各 14 份" },
                        ],
                        summaryLabel: "解锁卧室药柜并补满全部 15 种药丸各 14 份",
                    },
                },
            ],
        },
        {
            id: "yl_d01_pills_growth_hair_regime",
            domainId: DOMAIN_ID,
            title: "卧室药丸：丰胸 / 丰臀 / 尺寸增长 + 生发自动方案",
            description: "备齐全部药丸库存，启用丰胸、丰臀、阴茎增长与生发喷雾（3 天药效）每日自动服用，并将成长计时器推进至临界值。",
            kind: "action",
            executionKind: "instant",
            tags: ["卧室药丸", "丰胸", "丰臀", "尺寸增长", "生发", "成长"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" },
                            {
                                path: "V.sexStats.pills.pills",
                                value: buildPillsMap(14, {
                                    "breast growth": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "bottom growth": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "penis growth": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "Hair Growth Formula": { autoTake: true, doseTaken: 3, owned: 14, overdose: 0 },
                                }),
                                label: "成长与生发药丸状态",
                            },
                            { path: "V.sexStats.pills.lastTaken.breast", value: "growth", label: "胸部最近服药" },
                            { path: "V.sexStats.pills.mostTaken.breast", value: "growth", label: "胸部主导药效" },
                            { path: "V.sexStats.pills.lastTaken.bottom", value: "growth", label: "臀部最近服药" },
                            { path: "V.sexStats.pills.mostTaken.bottom", value: "growth", label: "臀部主导药效" },
                            { path: "V.sexStats.pills.lastTaken.penis", value: "growth", label: "阴茎最近服药" },
                            { path: "V.sexStats.pills.mostTaken.penis", value: "growth", label: "阴茎主导药效" },
                            { path: "V.breastgrowthtimer", value: 50, label: "胸部成长计时器" },
                            { path: "V.bottomgrowthtimer", value: 50, label: "臀部成长计时器" },
                            { path: "V.penisgrowthtimer", value: 50, label: "阴茎成长计时器" },
                        ],
                        summaryLabel: "激活丰胸/丰臀/尺寸增长与生发喷雾（3 天）自动方案",
                    },
                },
            ],
        },
        {
            id: "yl_d01_pills_reduction_blocker_regime",
            domainId: DOMAIN_ID,
            title: "卧室药丸：缩胸 / 缩臀 / 抑制发育阻断方案",
            description: "补满缩减与阻断类药丸库存，启用胸部、臀部与阴茎发育阻断剂每日自动服用，锁定当前体型不再自然增长。",
            kind: "action",
            executionKind: "instant",
            tags: ["卧室药丸", "缩胸", "缩臀", "抑制发育", "阻断剂"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" },
                            {
                                path: "V.sexStats.pills.pills",
                                value: buildPillsMap(14, {
                                    "breast blocker": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "bottom blocker": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "penis blocker": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                }),
                                label: "阻断发育药丸状态",
                            },
                            { path: "V.sexStats.pills.lastTaken.breast", value: "blocker", label: "胸部最近服药" },
                            { path: "V.sexStats.pills.mostTaken.breast", value: "blocker", label: "胸部主导药效" },
                            { path: "V.sexStats.pills.lastTaken.bottom", value: "blocker", label: "臀部最近服药" },
                            { path: "V.sexStats.pills.mostTaken.bottom", value: "blocker", label: "臀部主导药效" },
                            { path: "V.sexStats.pills.lastTaken.penis", value: "blocker", label: "阴茎最近服药" },
                            { path: "V.sexStats.pills.mostTaken.penis", value: "blocker", label: "阴茎主导药效" },
                        ],
                        summaryLabel: "启用胸/臀/尺寸发育阻断剂自动服用并补齐缩减药库存",
                    },
                },
            ],
        },
        {
            id: "yl_d01_pills_contraceptive_parasite_shield",
            domainId: DOMAIN_ID,
            title: "卧室药丸：避孕药 + 14 天抗寄生虫软膏双重防护",
            description: "激活避孕药自动服用与当日药效，并涂抹满额 14 天抗寄生虫软膏（Anti-Parasite Cream），同步清除互斥的促排卵状态。",
            kind: "action",
            executionKind: "instant",
            tags: ["卧室药丸", "避孕药", "抗寄生虫", "防护"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" },
                            {
                                path: "V.sexStats.pills.pills",
                                value: buildPillsMap(14, {
                                    contraceptive: { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    "Anti-Parasite Cream": { autoTake: false, doseTaken: 14, owned: 14, overdose: 0 },
                                }),
                                label: "避孕与抗寄生虫药效",
                            },
                            { path: "V.sexStats.pills.lastTaken.pregnancy", value: "contraceptive", label: "生殖类最近服药" },
                            { path: "V.sexStats.pills.mostTaken.pregnancy", value: "contraceptive", label: "生殖类主导药效" },
                        ],
                        summaryLabel: "激活避孕药自动服用并施加 14 天抗寄生虫软膏防护",
                    },
                },
            ],
        },
        {
            id: "yl_d01_pills_fertility_booster_active",
            domainId: DOMAIN_ID,
            title: "卧室药丸：促排卵 / 助孕激素方案（fertility booster）",
            description: "开启促排卵助孕药自动服用与当日药效，关闭互斥的避孕药效，便于测试受孕与妊娠系统。",
            kind: "action",
            executionKind: "instant",
            tags: ["卧室药丸", "促排卵", "助孕", "激素", "fertility booster"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" },
                            {
                                path: "V.sexStats.pills.pills",
                                value: buildPillsMap(14, {
                                    "fertility booster": { autoTake: true, doseTaken: 1, owned: 14, overdose: 0 },
                                    contraceptive: { autoTake: false, doseTaken: 0, owned: 14, overdose: 0 },
                                }),
                                label: "促排卵药丸状态",
                            },
                            { path: "V.sexStats.pills.lastTaken.pregnancy", value: "fertility booster", label: "生殖类最近服药" },
                            { path: "V.sexStats.pills.mostTaken.pregnancy", value: "fertility booster", label: "生殖类主导药效" },
                        ],
                        summaryLabel: "激活促排卵药丸自动服用并关闭避孕药效",
                    },
                },
            ],
        },
        {
            id: "yl_d01_pills_harper_asylum_rx_reset",
            domainId: DOMAIN_ID,
            title: "卧室药丸：补满哈珀/精神病院处方并清零过量计数",
            description: "补满哈珀医生处方与精神病院强效处方各 14 份，重置全部药丸今日过量计数及 $medicated / $asylummedicated 状态，便于安全服药。",
            kind: "action",
            executionKind: "instant",
            tags: ["卧室药丸", "哈珀", "处方药", "精神病院", "清过量"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" },
                            { path: "V.sexStats.pills.pills", value: buildPillsMap(14), label: "处方与全药丸清零过量" },
                            { path: "V.medicated", value: 0, label: "哈珀处方今日服药标记" },
                            { path: "V.asylummedicated", value: 0, label: "精神病院处方今日服药标记" },
                        ],
                        summaryLabel: "补满哈珀与精神病院处方药并清零全部过量与每日限制",
                    },
                },
            ],
        },

        // ============================================================
        // 7. 场景直达预设 (Scene-Jump Presets — Verified Verbatim!)
        // ============================================================
        {
            id: "yl_d01_scene_bedroom_home",
            domainId: DOMAIN_ID,
            title: "安全返回孤儿院卧室（脱战回家）",
            description: "安全传送回孤儿院卧室（Bedroom），对应调试入口 Home（触发场景跳转，不可单步撤销）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["传送", "卧室", "回家", "Bedroom", "场景跳转"],
            steps: [
                { blockId: "teleport_safe_location", params: { passage: "Bedroom" } },
            ],
        },
        {
            id: "yl_d01_scene_medicine_drawer",
            domainId: DOMAIN_ID,
            title: "直达卧室药丸抽屉（PillCollection）",
            description: "备妥返回卧室出口后直接打开卧室药丸抽屉界面，随时查阅与手动吞服已拥有药丸（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["卧室药丸", "药柜", "抽屉", "PillCollection", "场景跳转"],
            steps: [
                { blockId: "set_var", params: { path: "V.sexStats.pills.boughtOnce", value: true, label: "卧室药柜解锁" } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "PillCollection",
                        label: "卧室药丸抽屉",
                        preSetup: {
                            endCombat: true,
                            location: "home",
                            vars: {
                                "V.pillsExitPassage": "Bedroom",
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d01_scene_hospital_foyer",
            domainId: DOMAIN_ID,
            title: "直达医院大厅（药房 / 寄生虫移除 / 整形 / 预约）",
            description: "通过剧情事件启动器直接进入医院大厅（Hospital Foyer），可访问药房、寄生虫移除、整形手术、纹身清除与门禁卡任务。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["医院", "大厅", "寄生虫移除", "整形", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:hospital-foyer",
                        mode: "live",
                        label: "医院大厅",
                    },
                },
            ],
        },
        {
            id: "yl_d01_scene_hospital_pharmacy",
            domainId: DOMAIN_ID,
            title: "直达医院药房（购买药丸 / 避孕套 / 事后药 / 美瞳）",
            description: "确保药房处于营业状态并直接进入医院药房（Pharmacy），可购买各类发育药丸、避孕药、事后药、抗寄生虫软膏与美瞳。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["医院", "药房", "药丸", "事后药", "美瞳", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Pharmacy",
                        label: "医院药房",
                        preSetup: {
                            endCombat: true,
                            location: "hospital",
                            vars: {
                                "V.daily.pharm.closed": 0,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d01_scene_harper_friday_appointment",
            domainId: DOMAIN_ID,
            title: "直达哈珀医生周五心理诊室（激活预约 + 进场）",
            description: "开启哈珀医生周五预约标记（$harper_appointments.enabled = true）并清除今日已就诊标记，通过启动器直接进入诊室。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["医院", "哈珀", "周五预约", "催眠", "处方", "场景跳转"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.harper_appointments.enabled", value: true, label: "哈珀周五预约开关" },
                            { path: "V.daily.harperVisit", value: 0, label: "今日就诊标记" },
                        ],
                        summaryLabel: "开启哈珀周五预约并重置今日就诊状态",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:doctor-harper-s-office",
                        mode: "live",
                        label: "哈珀医生周五心理诊室",
                    },
                },
            ],
        },
        {
            id: "yl_d01_scene_ambulance_hospital_rescue",
            domainId: DOMAIN_ID,
            title: "触发救护车昏迷急救（Ambulance Rescue → 医院病床）",
            description: "复刻调试入口 Ambulance Rescue Wakeup，直接进入救护车抬上担架急救段落并衔接到医院病床检查流程（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["医院", "救护车", "急救", "病床", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Ambulance rescue",
                        label: "救护车急救苏醒",
                        preSetup: {
                            endCombat: true,
                            location: "hospital",
                        },
                    },
                },
            ],
        },

        // ============================================================
        // 8. 状态监控预设 (State Watchers)
        // ============================================================
        {
            id: "yl_d01_watch_core_trauma",
            domainId: DOMAIN_ID,
            title: "核心创伤值实时监控",
            description: "在左侧状态栏持续观察创伤值（$trauma / $traumamax），临近 90% 时提前预警精神病院干预与医院检查风险。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "创伤", "预警", "医院"],
            metric: { metricId: "trauma", params: {} },
        },
        {
            id: "yl_d01_watch_core_awareness",
            domainId: DOMAIN_ID,
            title: "角色意识值实时监控",
            description: "实时观察意识值（$awareness，-200 至 1000），直观追踪「洞悉真相 (≥500)」与「纯真无邪 (≤-199)」成就线。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "意识", "成就"],
            metric: { metricId: "awareness", params: {} },
        },
        {
            id: "yl_d01_watch_body_temperature",
            domainId: DOMAIN_ID,
            title: "角色实时体温监控（°C）",
            description: "监控 $player.bodyTemperature（正常 37°C，低于 33°C 失温昏迷，高于 41°C 中暑昏迷）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "体温", "失温", "中暑"],
            metric: { metricId: "custom_path", params: { path: "V.player.bodyTemperature" } },
        },
        {
            id: "yl_d01_watch_body_liquid_total",
            domainId: DOMAIN_ID,
            title: "体表体液涂覆总量监控",
            description: "实时读取体表体液累计值（$liquidoutsidecount），0 为洁净，达到 100 即可达成 Fully Covered 成就。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "体液", "清洗", "Fully Covered"],
            metric: { metricId: "custom_path", params: { path: "V.liquidoutsidecount" } },
        },
        {
            id: "yl_d01_watch_clothing_wetness_max",
            domainId: DOMAIN_ID,
            title: "衣物最高湿度监控",
            description: "汇总上衣、下装与上下内衣最高湿度（0–200），及时发现透衣与失温隐患。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "衣物", "湿度", "湿身"],
            metric: { metricId: "clothing_wetness_max", params: {} },
        },
        {
            id: "yl_d01_watch_spray_charges",
            domainId: DOMAIN_ID,
            title: "防狼喷雾余量与上限监控",
            description: "实时显示当前防狼喷雾次数与上限（$spray / $spraymax），便于掌握防身次数与 8 管成就进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "喷雾", "防狼喷雾", "随身道具"],
            metric: { metricId: "spray", params: {} },
        },
        {
            id: "yl_d01_watch_money_balance",
            domainId: DOMAIN_ID,
            title: "当前持有现金监控 (£)",
            description: "实时以英镑显示当前现金余额（$money），方便追踪 £1k / £10k / £100k / £1M 四档金钱成就。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "金钱", "经济", "成就"],
            metric: { metricId: "money", params: {} },
        },
        {
            id: "yl_d01_watch_pills_contraceptive",
            domainId: DOMAIN_ID,
            title: "卧室避孕药当前生效剂次监控",
            description: "监控避孕药今日剩余有效剂次（$sexStats.pills.pills.contraceptive.doseTaken），防止漏服。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "卧室药丸", "避孕药"],
            metric: { metricId: "custom_path", params: { path: "V.sexStats.pills.pills.contraceptive.doseTaken" } },
        },
        {
            id: "yl_d01_watch_ironman_mode",
            domainId: DOMAIN_ID,
            title: "硬核铁人模式状态监控",
            description: "只读检测当前存档是否开启硬核铁人模式（$ironmanmode），提醒存档签名与模式限制。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "铁人模式", "硬核", "ironman"],
            metric: { metricId: "custom_path", params: { path: "V.ironmanmode" } },
        },
        {
            id: "yl_d01_watch_gamemode_status",
            domainId: DOMAIN_ID,
            title: "当前游戏难度模式监控",
            description: "实时显示当前游戏模式（$gamemode：normal / hard / soft），一目了然掌握难度与成就规则。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "游戏模式", "难度", "gamemode"],
            metric: { metricId: "custom_path", params: { path: "V.gamemode" } },
        },
        {
            id: "yl_d01_watch_survival_days",
            domainId: DOMAIN_ID,
            title: "累计存活天数与日期监控",
            description: "实时展示游戏天数、月日与星期，追踪 50 天与 150 天长期生存成就进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "天数", "日期", "生存成就"],
            metric: { metricId: "game_date", params: {} },
        },
        {
            id: "yl_d01_watch_passout_count",
            domainId: DOMAIN_ID,
            title: "累计昏厥次数监控（无昏厥挑战）",
            description: "实时监控 $passoutstat，保持为 0 即可在第 50/150 天顺利解锁 Stressful Challenge 系列成就。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "昏厥", "无昏厥挑战", "成就"],
            metric: { metricId: "custom_path", params: { path: "V.passoutstat" } },
        },
        {
            id: "yl_d01_watch_harper_appointment",
            domainId: DOMAIN_ID,
            title: "哈珀医生周五预约开关监控",
            description: "查看 $harper_appointments.enabled 状态，配合限时日志掌握周五医院心理预约是否激活。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "医院", "哈珀", "周五预约"],
            metric: { metricId: "custom_path", params: { path: "V.harper_appointments.enabled" } },
        },
        {
            id: "yl_d01_watch_rent_countdown",
            domainId: DOMAIN_ID,
            title: "限时日志：贝利交租倒计时监控",
            description: "盯紧限时日志核心节点——贝利收租剩余天数（$rentTime），避免逾期触发打手追捕。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "限时日志", "房租", "倒计时"],
            metric: { metricId: "rent_time", params: {} },
        },

        // ============================================================
        // 9. 自动守护预设 (Auto-Guards — Strictly Instant, No Code/Scene-Jump)
        // ============================================================
        {
            id: "yl_d01_guard_stress_trauma_passout",
            domainId: DOMAIN_ID,
            title: "防压力与创伤昏厥自动急救守护",
            description: "每次过场检查：当压力 ≥ 8500 或创伤 ≥ 4000 时自动清零压力与创伤并补满自控，严防昏厥与疯人院送医（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "自动守护", "防昏厥", "压力", "创伤", "急救"],
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "stress", params: {}, op: ">=", value: 8500 },
                { metricId: "trauma", params: {}, op: ">=", value: 4000 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "stress", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "trauma", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "control", mode: "set", value: 1000 } },
            ],
        },
        {
            id: "yl_d01_guard_body_temperature",
            domainId: DOMAIN_ID,
            title: "失温与中暑自动恒温 37°C 守护",
            description: "每次过场检查：当体温 ≤ 34.5°C 或 ≥ 39.5°C 时自动复常至 37°C、解除昏迷标记并烘干衣物。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "体温", "失温", "中暑", "恒温"],
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.player.bodyTemperature" }, op: "<=", value: 34.5 },
                { metricId: "custom_path", params: { path: "V.player.bodyTemperature" }, op: ">=", value: 39.5 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "体温", valueLabel: "37°C" },
                            { path: "V.passout", value: false, label: "温控昏迷标记", valueLabel: "解除" },
                        ],
                        summaryLabel: "体温自动复常至 37°C 并解除昏迷预警",
                    },
                },
                { blockId: "clothing_dry_all", params: {} },
            ],
        },
        {
            id: "yl_d01_guard_clothing_dry_repair",
            domainId: DOMAIN_ID,
            title: "衣物湿身或破损自动烘干修复守护",
            description: "每次过场检查：当衣物最高湿度 ≥ 100 或最低耐久 ≤ 40 时，自动烘干含外套在内的全部衣物并修复全身耐久。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "衣物", "烘干", "修衣", "耐久"],
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "clothing_wetness_max", params: {}, op: ">=", value: 100 },
                { metricId: "clothing_integrity_min", params: {}, op: "<=", value: 40 },
            ],
            steps: [
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 0, label: "外套上装湿度" },
                            { path: "V.overupperwetstage", value: 0, label: "外套上装阶段" },
                            { path: "V.overlowerwet", value: 0, label: "外套下装湿度" },
                            { path: "V.overlowerwetstage", value: 0, label: "外套下装阶段" },
                        ],
                        summaryLabel: "清空外套上/下装湿度",
                    },
                },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "yl_d01_guard_body_liquids_clean",
            domainId: DOMAIN_ID,
            title: "体表体液沾染自动清洗守护",
            description: "每次过场检查：当体表体液总量 ≥ 1 时自动清洗全身 15 部位精液/粘液/花蜜并归零污秽度。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "体液", "清洗", "洁癖"],
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.liquidoutsidecount" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildBodyLiquidAssignments(0, 0, 0, 0),
                        summaryLabel: "自动清洗全身 15 部位体液与污秽度",
                    },
                },
            ],
        },
        {
            id: "yl_d01_guard_daily_pills_and_supplies",
            domainId: DOMAIN_ID,
            title: "每日避孕药续效、喷雾补给与去疲劳守护（按日）",
            description: "每日节点检查：当避孕药当日生效剂次 ≤ 0、防狼喷雾 ≤ 1 或疲劳 ≥ 1200 时，自动续效避孕药、补满 5 管喷雾并清零疲劳与药酒负面状态。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "按日", "卧室药丸", "避孕药", "喷雾", "疲劳"],
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.sexStats.pills.pills.contraceptive.doseTaken" }, op: "<=", value: 0 },
                { metricId: "spray", params: {}, op: "<=", value: 1 },
                { metricId: "tiredness", params: {}, op: ">=", value: 1200 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.pills.contraceptive.doseTaken", value: 1, label: "避孕药当日剂次", valueLabel: "1" },
                            { path: "V.sexStats.pills.lastTaken.pregnancy", value: "contraceptive", label: "生殖类最近服药" },
                            { path: "V.sexStats.pills.mostTaken.pregnancy", value: "contraceptive", label: "生殖类主导药效" },
                        ],
                        summaryLabel: "避孕药自动续效",
                    },
                },
                { blockId: "item_refill_spray", params: { mode: "refill", amount: 5 } },
                { blockId: "core_set_stat", params: { stat: "tiredness", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "drunk", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "drugged", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "hallucinogen", mode: "set", value: 0 } },
            ],
        },
    ];

    return {
        domainId: DOMAIN_ID,
        presets,
    };
});
