/**
 * Deep Gameplay Presets — Domain D05:
 * 遗迹、宝藏、博物馆 67 古董与双画作及冷门探索 (DoL 0.5.13.8 verified).
 *
 * Registers cleanly into setup.CEYanlingPresets.registerDomain("D05", presets)
 * without modifying any core Yanling module.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            const presetsApi = target?.setup?.CEYanlingPresets;
            if (!presetsApi || typeof presetsApi.registerDomain !== "function") return false;
            presetsApi.registerDomain(pluginApi.domainId, pluginApi.presets);
            return true;
        };
        const mounted = mount();
        if (mounted || !target?.document || typeof target?.jQuery !== "function") return mounted;
        const ns = ".CEYanlingPresets_D05";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D05";

    // Canonical DoL 0.5.13.8 museum antique groups (67 total, verified against loc-museum/museumAntiques.twee)
    const LAKE_RUIN_ANTIQUES = Object.freeze([
        "antiquebox",
        "antiquesilverring",
        "antiquegoldnecklace",
        "antiqueivorynecklace",
        "antiquegoldchastitybelt",
    ]);

    const OLD_SEWERS_ANTIQUES = Object.freeze([
        "antiquecrystal",
        "antiquehorn",
        "antiquewatch",
        "antiquedildo",
        "antiquecandlestick",
    ]);

    const FOREST_ANTIQUES = Object.freeze([
        "antiqueforestarrow",
        "antiqueforestdagger",
        "antiqueforestgem",
    ]);

    const LANDFILL_ANTIQUES = Object.freeze([
        "antiquetrashcup",
        "antiquetrashburner",
        "antiqueminesign",
    ]);

    const SEA_ROCKS_ANTIQUES = Object.freeze([
        "antiquecoppercompass",
        "antiquecoralring",
        "antiquediamond",
    ]);

    const BEACH_CAVE_ANTIQUES = Object.freeze([
        "antiquesilvercompass",
        "antiquesilverdagger",
        "antiquerustedcutlass",
        "antiquecutlass",
        "antiqueleathermap",
    ]);

    const MOOR_CASTLE_ANTIQUES = Object.freeze([
        "antiquebell",
        "antiquebullet",
        "antiqueshell",
        "antiquegoldring",
    ]);

    const CATACOMBS_ANTIQUES = Object.freeze([
        "antiquecoppercoin",
        "antiquesilvercoin",
        "antiquegoldcoin",
        "antiquesilverblade",
        "antiqueivorystatuette",
        "antiquestrangefetish",
        "antiquesilvergoblet",
        "antiquesilvercrown",
        "antiquewhitecrystal",
    ]);

    const MAZE_ANTIQUES = Object.freeze([
        "antiquebucket",
        "antiquesilvermanacle",
        "antiquesnuffer",
        "antiquewhip",
        "antiquehorn2",
    ]);

    const RARE_WORLD_ANTIQUES = Object.freeze([
        // Island (4)
        "antiqueobsidiandisc",
        "antiquewoodenmask",
        "antiquetrilobitefossil",
        "antiqueislandarrow",
        // Pirates (6)
        "antiquegoldcompass",
        "antiqueswordcane",
        "antiquechocolate",
        "antiqueteacaddy",
        "antiquewoodenfigurine",
        "antiquecopperring",
        // Mines (4)
        "antiqueshovelhandle",
        "antiquerustypickaxe",
        "antiquelantern",
        "antiquepurplediamond",
        // Avery Mansion (3)
        "antiquegolddagger",
        "antiquegoldamulet",
        "antiquegoldmask",
        // Town & Estate hidden spots (6)
        "antiquesilverbrooch",
        "antiquebrassstatuette",
        "antiquegrenade",
        "antiquegoldbrooch",
        "antiquehourglass",
        "antiquesilveramulet",
    ]);

    const ALL_67_ANTIQUES = Object.freeze([
        ...LAKE_RUIN_ANTIQUES,
        ...OLD_SEWERS_ANTIQUES,
        ...FOREST_ANTIQUES,
        ...LANDFILL_ANTIQUES,
        ...SEA_ROCKS_ANTIQUES,
        ...BEACH_CAVE_ANTIQUES,
        ...MOOR_CASTLE_ANTIQUES,
        ...CATACOMBS_ANTIQUES,
        ...MAZE_ANTIQUES,
        "antiquesilvermask",
        "antiquestonetalisman",
        ...RARE_WORLD_ANTIQUES,
    ]);

    const PRESETS = Object.freeze([
        // ============================================================
        // A. 湖底遗迹、金贞操带箱与水下圣器
        // ============================================================
        {
            id: "yl_d05_lake_ruin_gold_chastity_box",
            domainId: DOMAIN_ID,
            title: "湖底遗迹：金贞操带宝箱直达（池内点播）",
            description: "补满水下氧气并备妥开锁难度 0、圣殿负担 0 与保底计数，使用池内点播精准命中 Lake Ruin Box 的「gold chastity belt」（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["湖底遗迹", "金贞操带", "宝箱", "池内点播", "水下", "古董"],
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
                            { path: "V.lakeRuin.goldChastityAttempts", value: 198, label: "金贞操带保底计数" },
                        ],
                        summaryLabel: "备妥湖底遗迹开锁前置与金贞操带保底计数",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Lake Ruin Box",
                        label: "湖底遗迹宝箱（点播金贞操带）",
                        preSetup: {
                            location: { location: "lake_ruin", inwater: 1, outside: 0 },
                            eventPoolOverride: "gold chastity belt",
                        },
                        poolPin: {
                            targetId: "gold chastity belt",
                            passage: "Lake Ruin Box",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d05_lake_ruin_gold_chastity_wear",
            domainId: DOMAIN_ID,
            title: "湖底遗迹：试戴黄金贞操带（成就 Locked In Gold）",
            description: "补满水下氧气后联动触发湖底试戴黄金贞操带事件入口，解锁「Locked In Gold」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["湖底遗迹", "金贞操带", "成就", "Locked In Gold", "贞操带"],
            recommended: false,
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:chastity:passage:lake-gold-chastity-belt",
                        mode: "live",
                        label: "湖底遗迹试戴黄金贞操带",
                    },
                },
            ],
        },
        {
            id: "yl_d05_lake_ruin_relics_unlock",
            domainId: DOMAIN_ID,
            title: "湖底遗迹：全 5 件水下古董与青铜门钥匙整备",
            description: "解锁湖底遗迹深处青铜门钥匙、发光符文与破冰标记，并将象牙盒、银戒、金项链、无瑕象牙项链、金贞操带全部设为已发现（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["湖底遗迹", "古董", "象牙项链", "青铜钥匙", "圣器", "湖泊"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lakeRuin.key", value: 2, label: "湖底深处青铜门已开启" },
                            { path: "V.lakeRuin.rune", value: true, label: "水下发光符文已发现" },
                            { path: "V.lakeRuin.goldchastityfound", value: true, label: "金贞操带发现标记" },
                            { path: "V.mason_ice_lake", value: 1, label: "梅森冬湖互动标记" },
                            { path: "V.lake_ice_broken", value: 2, label: "冬日湖面已破冰" },
                        ],
                        summaryLabel: "备妥湖底遗迹青铜门钥匙、符文与破冰状态",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: LAKE_RUIN_ANTIQUES.slice(),
                        status: "found",
                        label: "湖底遗迹全部 5 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_lake_ruin_plinth_visit",
            domainId: DOMAIN_ID,
            title: "湖底遗迹：直达深处祭坛与象牙项链密室",
            description: "补满水下氧气并开启青铜门后直达湖底遗迹深处祭坛（Lake Ruin Plinth），可直接拾取象牙项链或触碰血月祭坛（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["湖底遗迹", "祭坛", "象牙项链", "水下", "湖泊"],
            recommended: false,
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lakeRuin.key", value: 2, label: "青铜门已开启" },
                            { path: "V.lakeRuin.rune", value: true, label: "水下符文已解锁" },
                            { path: "V.underwater", value: 1, label: "水下状态" },
                            { path: "V.underwatercheck", value: 1, label: "水下检定标记" },
                        ],
                        summaryLabel: "备妥湖底祭坛水下前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Lake Ruin Plinth",
                        label: "湖底遗迹深处祭坛",
                        preSetup: { location: { location: "lake_ruin", inwater: 1, outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_lake_ruin_schism_flashback",
            domainId: DOMAIN_ID,
            title: "湖底遗迹：《Schism》沉没历史闪回触发",
            description: "联动剧情事件启动器进入《Schism》象牙幽灵沉没往昔闪回剧情，通关可解锁「Schism」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["湖底遗迹", "Schism", "象牙幽灵", "成就", "闪回"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:schism",
                        mode: "live",
                        label: "《Schism》Ivory Wraith 往昔闪回",
                    },
                },
            ],
        },

        // ============================================================
        // B. 博物馆全 67 古董、BDSM 文物演示与双画作体系
        // ============================================================
        {
            id: "yl_d05_museum_all_67_antiques_collect",
            domainId: DOMAIN_ID,
            title: "博物馆：全部 67 件古董一键入藏（成就 It Belongs in a Museum!）",
            description: "开放博物馆、拉满馆内人气，并将 DoL 0.5.13.8 全部 67 件古董直接置为「已入藏博物馆（museum）」且同步馆藏数 67/67（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["博物馆", "古董", "全收集", "67古董", "成就", "温特", "图鉴"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已初访开放" },
                            { path: "V.museuminterest", value: 100, label: "博物馆人气度" },
                            { path: "V.museumAntiques.maxCount", value: 67, label: "古董总馆藏上限" },
                        ],
                        summaryLabel: "开放博物馆并拉满展厅人气",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: ALL_67_ANTIQUES.slice(),
                        status: "museum",
                        label: "全部 67 件博物馆古董直接入藏",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_all_67_antiques_found",
            domainId: DOMAIN_ID,
            title: "博物馆：全 67 件古董设为已发现（保留向温特捐赠对话）",
            description: "将全部 67 件博物馆古董设为「已发现（found）」并预置古董卖价，便于前往博物馆亲手向温特逐一捐赠与听取典故（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["博物馆", "古董", "67古董", "捐赠", "温特", "图鉴"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.antiquemoney", value: 50000, label: "待售古董估价" },
                        ],
                        summaryLabel: "备妥博物馆捐赠前置与估价",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: ALL_67_ANTIQUES.slice(),
                        status: "found",
                        label: "全部 67 件古董设为已发现（待向温特捐赠）",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_visit_hall",
            domainId: DOMAIN_ID,
            title: "博物馆：一键直达展厅与温特鉴宝",
            description: "确保博物馆初访标记就绪后直接进入博物馆大厅，可向温特出售古董、交付画作或巡览全部展台（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "温特", "鉴宝", "展厅", "传送"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.museumintro", value: 1, label: "博物馆已开放", valueLabel: "1" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:museum",
                        mode: "live",
                        label: "Winter 博物馆古董鉴赏",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_bdsm_demos_prep",
            domainId: DOMAIN_ID,
            title: "博物馆：解锁木马与浸水凳 BDSM 文物演示与河底银面具",
            description: "直接解锁木马演示、付费木马与浸水凳演示前置并重置本周冷却，同步解锁浸水凳河底专属古董「Silver Mask」（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["博物馆", "木马", "浸水凳", "BDSM", "Pain Rider", "Submerged", "银面具"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museumhorseintro", value: 1, label: "木马演示已解锁" },
                            { path: "V.museumhorse", value: 0, label: "木马本周冷却清零" },
                            { path: "V.museumfamoushorseintro", value: 1, label: "付费木马演示已解锁" },
                            { path: "V.museumduckintro", value: 1, label: "浸水凳演示已解锁" },
                            { path: "V.museumduck", value: 0, label: "浸水凳本周冷却清零" },
                            { path: "V.museuminterest", value: 80, label: "博物馆人气度" },
                        ],
                        summaryLabel: "解锁博物馆木马、付费木马与浸水凳 BDSM 演示",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "antiquesilvermask",
                        status: "found",
                        label: "解锁浸水凳河底银面具（Silver Mask）",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_bdsm_horse_trigger",
            domainId: DOMAIN_ID,
            title: "博物馆：一键开启木马公开演示（成就 Pain Rider）",
            description: "备妥木马演示前置后直接联动进入木马公开演示事件，完成全程可获得「Pain Rider」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "木马", "BDSM", "Pain Rider", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museumhorseintro", value: 1, label: "木马演示已解锁" },
                            { path: "V.museumhorse", value: 0, label: "清除木马冷却" },
                        ],
                        summaryLabel: "备妥博物馆木马演示前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:museum-horse",
                        mode: "live",
                        label: "博物馆木马文物演示",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_bdsm_duck_trigger",
            domainId: DOMAIN_ID,
            title: "博物馆：一键开启浸水凳河畔公开演示（成就 Submerged）",
            description: "备妥浸水凳演示前置后直接联动进入公园河畔浸水凳演示，完成极限潜泳可获「Submerged」成就与银面具（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "浸水凳", "BDSM", "Submerged", "成就", "银面具"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museumduckintro", value: 1, label: "浸水凳演示已解锁" },
                            { path: "V.museumduck", value: 0, label: "清除浸水凳冷却" },
                        ],
                        summaryLabel: "备妥博物馆浸水凳演示前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:museum-duck",
                        mode: "live",
                        label: "博物馆浸水凳公开演示",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_painting_bleeding_ward_unlock",
            domainId: DOMAIN_ID,
            title: "双画作 ①：解锁《Bleeding Ward（流血病房）》与孤儿院病房",
            description: "开启博物馆画作展区，将画作《Bleeding Ward（paintingward）》置为已入藏并解锁孤儿院幼童病房事件与温特听故事冷却（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["博物馆", "双画作", "Bleeding Ward", "流血病房", "温特", "Warmest Winter", "孤儿院病房"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museum_paintings_intro", value: true, label: "博物馆画作展区已开启" },
                            { path: "V.orphanageWardIntro", value: true, label: "孤儿院幼童病房已解锁" },
                            { path: "V.home_event_ward_timer", value: 0, label: "幼童病房事件计时归零" },
                            { path: "V.daily.winterStoryTime", value: false, label: "清除温特今日听故事冷却" },
                            { path: "V.bleedingWardCheckpoint", value: false, label: "重置流血病房中段断点" },
                        ],
                        summaryLabel: "解锁《Bleeding Ward》画作展区与孤儿院幼童病房",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "paintingward",
                        status: "museum",
                        label: "画作《Bleeding Ward》入藏博物馆",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_painting_bleeding_ward_story",
            domainId: DOMAIN_ID,
            title: "双画作 ①：直达温特讲述《Bleeding Ward》往事（Warmest Winter）",
            description: "确保《Bleeding Ward》入藏后直接进入温特个人往事剧情，完整听完即可获得「Warmest Winter」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "双画作", "Bleeding Ward", "流血病房", "Warmest Winter", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museum_paintings_intro", value: true, label: "画作展区已开启" },
                            { path: "V.daily.winterStoryTime", value: false, label: "清除今日听故事冷却" },
                        ],
                        summaryLabel: "备妥《Bleeding Ward》故事前置",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "paintingward",
                        status: "museum",
                        label: "确保《Bleeding Ward》已入藏",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Museum Bleeding Ward Story",
                        label: "温特讲述《Bleeding Ward》往事",
                        preSetup: { location: "museum" },
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_painting_hopeless_cycle_unlock",
            domainId: DOMAIN_ID,
            title: "双画作 ②：解锁《Hopeless Cycle（无望循环）》全 7 结局与挑战词条",
            description: "将《Hopeless Cycle（paintingsnake）》置为已入藏并写入全部 7 个结局（S/A/B/C/D/E/F），立即解锁 30 项高难挑战词条菜单与「Trials of Faith」前置（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["博物馆", "双画作", "Hopeless Cycle", "无望循环", "挑战词条", "Trials of Faith", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museum_paintings_intro", value: true, label: "画作展区已开启" },
                            { path: "V.daily.winterStoryTime", value: false, label: "清除今日听故事冷却" },
                            { path: "V.hcEndings", value: ["S", "A", "B", "C", "D", "E", "F"], label: "无望循环 7/7 全结局" },
                        ],
                        summaryLabel: "解锁《Hopeless Cycle》全 7 结局与挑战词条权限",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "paintingsnake",
                        status: "museum",
                        label: "画作《Hopeless Cycle》入藏博物馆",
                    },
                },
            ],
        },
        {
            id: "yl_d05_museum_painting_hopeless_cycle_challenge",
            domainId: DOMAIN_ID,
            title: "双画作 ②：直达《Hopeless Cycle》故事与 30 项挑战词条入口",
            description: "备妥全结局与画作入藏后直接进入温特讲述《无望循环》开场，界面立即可点选「Challenge options」配置 30 项挑战词条（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "双画作", "Hopeless Cycle", "无望循环", "挑战词条", "Trials of Faith"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.museumintro", value: 1, label: "博物馆已开放" },
                            { path: "V.museum_paintings_intro", value: true, label: "画作展区已开启" },
                            { path: "V.daily.winterStoryTime", value: false, label: "清除今日听故事冷却" },
                            { path: "V.hcEndings", value: ["S", "A", "B", "C", "D", "E", "F"], label: "无望循环全结局已解锁" },
                        ],
                        summaryLabel: "备妥《Hopeless Cycle》挑战词条前置",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "paintingsnake",
                        status: "museum",
                        label: "确保《Hopeless Cycle》已入藏",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Museum Hopeless Cycle Story",
                        label: "《Hopeless Cycle》故事与挑战词条菜单入口",
                        preSetup: { location: "museum" },
                    },
                },
            ],
        },

        // ============================================================
        // C. 教堂墓地、地下墓穴与白水晶探索
        // ============================================================
        {
            id: "yl_d05_catacombs_prep_and_antiques",
            domainId: DOMAIN_ID,
            title: "墓地地下墓穴：火把满燃 + 墓穴全 9 件古董（含白水晶）",
            description: "将地下墓穴火把补满至 100%，并将白水晶、银王冠、象牙雕像、奇异偶象、银杯、银刃与铜银金三币等全部 9 件墓穴古董设为已发现（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["墓地", "地下墓穴", "白水晶", "火把", "古董", "Dark Delvings"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.catacombs_torch", value: 100, label: "墓穴火把亮度" },
                            { path: "V.eventskip", value: 1, label: "跳过本次随机陷阱" },
                        ],
                        summaryLabel: "补满地下墓穴火把亮度至 100%",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: CATACOMBS_ANTIQUES.slice(),
                        status: "found",
                        label: "教堂墓地与地下墓穴全部 9 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_catacombs_white_crystal_scene",
            domainId: DOMAIN_ID,
            title: "墓地地下墓穴：直达深处白水晶机关室（成就 Dark Delvings）",
            description: "补满火把并跳过遭遇后直接传送至地下墓穴深处机关室（Catacombs Compound），可直接拔取白水晶解锁「Dark Delvings」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["墓地", "地下墓穴", "白水晶", "Dark Delvings", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.catacombs_torch", value: 100, label: "墓穴火把满燃" },
                            { path: "V.eventskip", value: 1, label: "跳过遭遇直达白水晶" },
                        ],
                        summaryLabel: "备妥地下墓穴白水晶室前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Catacombs Compound",
                        label: "地下墓穴深处白水晶机关室",
                        preSetup: { location: "catacombs" },
                    },
                },
            ],
        },
        {
            id: "yl_d05_churchyard_catacombs_entry",
            domainId: DOMAIN_ID,
            title: "教堂墓地：直达地下墓穴入口探索",
            description: "补满火把后联动进入教堂墓地地下墓穴入口事件，开启完整墓穴探险与古董搜刮（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["教堂墓地", "地下墓穴", "探索", "火把"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.catacombs_torch", value: 100, label: "墓穴火把亮度", valueLabel: "100" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:churchyard-catacombs-intro",
                        mode: "live",
                        label: "教堂墓地地下墓穴入口",
                    },
                },
            ],
        },

        // ============================================================
        // D. 石化迷宫（蛇之迷宫）、荒原流沙、废弃城堡与高塔镜子
        // ============================================================
        {
            id: "yl_d05_maze_petrified_prep_and_antiques",
            domainId: DOMAIN_ID,
            title: "石化迷宫（蛇之迷宫）：解锁入口、蓝雾防石化瓶与 5 件迷宫古董",
            description: "永久发现农田蛇之迷宫大门并配备钥匙与防石化蓝雾小瓶（$maze_protection），同时获取迷宫专属 5 件古董（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["石化迷宫", "蛇之迷宫", "迷宫", "防石化", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farmland_maze_found", value: true, label: "农田蛇之迷宫已发现" },
                            { path: "V.farmland_maze_key", value: 2, label: "迷宫钥匙状态" },
                            { path: "V.maze_protection", value: true, label: "蓝雾防石化小瓶" },
                        ],
                        summaryLabel: "解锁蛇之迷宫入口、钥匙与防石化护瓶",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: MAZE_ANTIQUES.slice(),
                        status: "found",
                        label: "蛇之迷宫全部 5 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_maze_painting_shortcut",
            domainId: DOMAIN_ID,
            title: "石化迷宫：直达迷宫终点画作神殿（获取《Hopeless Cycle》）",
            description: "备妥防石化保护后联动直达迷宫深处画作神殿（Maze Painting），直接拿取《Hopeless Cycle》画作并安全脱出（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["石化迷宫", "蛇之迷宫", "Hopeless Cycle", "双画作", "迷宫"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farmland_maze_found", value: true, label: "蛇之迷宫已发现" },
                            { path: "V.maze_protection", value: true, label: "防石化护瓶生效" },
                        ],
                        summaryLabel: "备妥迷宫终点画作神殿前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:maze-painting",
                        mode: "live",
                        label: "蛇之迷宫终点画作神殿",
                    },
                },
            ],
        },
        {
            id: "yl_d05_moor_castle_quicksand_prep",
            domainId: DOMAIN_ID,
            title: "荒原深处整备：流沙脱困知识 + 城堡藏宝图 + 荒原 4 古董",
            description: "清除荒原追猎、习得流沙脱困知识（$quicksand = 5，Not Like the Movies 前置）、激活城堡藏宝图（$treasure_map = 1）并获取荒原与城堡 4 件古董（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["荒原", "流沙", "废弃城堡", "藏宝图", "声响铃", "Not Like the Movies", "古董"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.moor", value: 100, label: "荒原深度（废弃城堡）" },
                            { path: "V.moor_hunt", value: 0, label: "清除荒原追猎" },
                            { path: "V.quicksand", value: 5, label: "流沙脱困知识（满级）" },
                            { path: "V.treasure_map", value: 1, label: "废弃城堡藏宝图标记" },
                        ],
                        summaryLabel: "备妥荒原深度、流沙知识与城堡藏宝图",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: MOOR_CASTLE_ANTIQUES.slice(),
                        status: "found",
                        label: "荒原与废弃城堡全部 4 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_moor_castle_treasure_dig",
            domainId: DOMAIN_ID,
            title: "荒原废弃城堡：直达城堡庭院掘宝（Wet and Ruined / Buried Treasure）",
            description: "设定荒原深度 100 与藏宝图生效后直接传送至废弃城堡庭院（Castle），立即可点击「Dig for treasure」挖掘黑色声响铃解锁「Buried Treasure」（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["荒原", "废弃城堡", "藏宝图", "Buried Treasure", "Wet and Ruined", "声响铃", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.moor", value: 100, label: "荒原深度 100" },
                            { path: "V.moor_hunt", value: 0, label: "清除荒原追猎" },
                            { path: "V.treasure_map", value: 1, label: "激活城堡藏宝图" },
                            { path: "V.eventskip", value: 1, label: "跳过途中遭遇" },
                        ],
                        summaryLabel: "备妥废弃城堡庭院掘宝前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Castle",
                        label: "荒原废弃城堡庭院（藏宝图掘宝）",
                        preSetup: { location: { location: "castle", outside: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_bird_tower_mirror_ruin",
            domainId: DOMAIN_ID,
            title: "废弃城堡鸟塔：完整初始化鸟塔与镜子家具（成就 High Reflection）",
            description: "通过已核验的巨鹰高塔事件入口安全初始化完整 $bird 结构与塔顶镜子设施，避免破坏鸟塔嵌套数据结构（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["鸟塔", "废弃城堡", "镜子", "High Reflection", "巨鹰", "成就"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.moor", value: 100, label: "荒原深度（城堡）", valueLabel: "100" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bird-tower",
                        mode: "live",
                        label: "巨鹰高塔巢穴日常（含镜子设施）",
                    },
                },
            ],
        },
        {
            id: "yl_d05_moor_youths_free_booze",
            domainId: DOMAIN_ID,
            title: "荒原冷门遭遇：恶少请酒与拒侵挑战（成就 Free Booze）",
            description: "拉满意志力后联动进入荒原恶少饮酒遭遇（Moor Youths），喝干酒水并凭借高意志力拒侵即可解锁「Free Booze」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["荒原", "冷门探索", "Free Booze", "成就", "恶少"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.willpower", value: 1000, label: "意志力拉满", valueLabel: "1000" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:moor-youths",
                        mode: "live",
                        label: "荒原恶少遭遇",
                    },
                },
            ],
        },

        // ============================================================
        // E. 垃圾场拾荒、压实机与粉色凝胶
        // ============================================================
        {
            id: "yl_d05_landfill_compactor_pink_gel",
            domainId: DOMAIN_ID,
            title: "垃圾场深处：解锁大门钥匙、粉色凝胶前置与 3 件垃圾场古董",
            description: "解锁麋鹿街垃圾场铁门钥匙与直达压实机深度 100，将妓院性爱机器维修推进至粉色凝胶拾取阶段（$brothel_machine_repair = 2），并解锁垃圾场 3 件古董（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["垃圾场", "粉色凝胶", "压实机", "拾荒", "贝利牌", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.trash", value: 100, label: "垃圾场深度（压实机）" },
                            { path: "V.trash_key", value: 1, label: "垃圾场铁门钥匙" },
                            { path: "V.trash_unlocked", value: 1, label: "垃圾场铁门已解锁" },
                            { path: "V.brothel_machine_repair", value: 2, label: "压实机粉色凝胶拾取阶段" },
                        ],
                        summaryLabel: "备妥垃圾场压实机粉色凝胶与铁门钥匙",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: LANDFILL_ANTIQUES.slice(),
                        status: "found",
                        label: "垃圾场全部 3 件古董（含贝利矿场牌）设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_landfill_compactor_search",
            domainId: DOMAIN_ID,
            title: "垃圾场压实机：直达深处拾取发光粉色凝胶罐",
            description: "设置垃圾场深度 100 且处于粉色凝胶任务阶段后直接执行 Trash Search，100% 拾取压实机底座发光粉色凝胶罐（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垃圾场", "粉色凝胶", "压实机", "拾荒", "冷门探索"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.trash", value: 100, label: "垃圾场深度 100" },
                            { path: "V.trash_key", value: 1, label: "垃圾场钥匙已拥有" },
                            { path: "V.trash_unlocked", value: 1, label: "垃圾场铁门已开" },
                            { path: "V.brothel_machine_repair", value: 2, label: "触发粉色凝胶判定" },
                            { path: "V.eventskip", value: 1, label: "跳过随机遭遇" },
                        ],
                        summaryLabel: "备妥垃圾场压实机粉色凝胶拾取前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Trash Search",
                        label: "垃圾场压实机搜寻粉色凝胶",
                        preSetup: { location: { location: "landfill", outside: 1 } },
                    },
                },
            ],
        },

        // ============================================================
        // F. 森林深处、野生蜂巢、血月柠檬、沼泽与草地狐狸
        // ============================================================
        {
            id: "yl_d05_forest_deep_treasure_prep",
            domainId: DOMAIN_ID,
            title: "森林深处整备：清空追猎 + 深林采集技能 + 森林 3 古董",
            description: "清除森林追猎、拉满照料技能并确保蜜蜂开关开启，同时将长苔箭矢、生锈匕首与脉动森林宝石 3 件古董设为已发现（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["森林", "深林", "野生蜂巢", "血柠檬", "脉动森林宝石", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest", value: 80, label: "森林深度" },
                            { path: "V.foresthunt", value: 0, label: "清除森林追猎" },
                            { path: "V.tending", value: 1000, label: "照料技能满级" },
                            { path: "V.settings.beesEnabled", value: true, label: "启用野生蜂巢事件" },
                            { path: "V.eventskip", value: 1, label: "跳过本次遭遇" },
                        ],
                        summaryLabel: "备妥森林深处探索与采摘前置",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: FOREST_ANTIQUES.slice(),
                        status: "found",
                        label: "森林全部 3 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_forest_deep_visit",
            domainId: DOMAIN_ID,
            title: "森林深处：一键传送至深度 80 密林（Deep forest）",
            description: "清空森林追猎后直达深度 80 密林区域（同调试入口 Deep forest），便于寻找教堂、野生蜂巢、血柠檬与密林宝藏（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["森林", "深林", "Deep forest", "探索", "传送"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest", value: 80, label: "森林深度 80" },
                            { path: "V.foresthunt", value: 0, label: "清除森林追猎" },
                            { path: "V.eventskip", value: 1, label: "安全落地" },
                        ],
                        summaryLabel: "备妥深度 80 森林传送前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Forest",
                        label: "森林深处（深度 80）",
                        preSetup: { location: { location: "forest", outside: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_forest_honeycomb_harvest",
            domainId: DOMAIN_ID,
            title: "森林野生蜂巢：一键采摘野生蜂巢（成就 Oh Bother）",
            description: "拉满照料技能与采摘成功标记后联动进入野生蜂巢采摘事件，安全收获野生蜂巢并解锁「Oh Bother」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["森林", "野生蜂巢", "Oh Bother", "成就", "采集"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest", value: 80, label: "森林深度 80" },
                            { path: "V.tending", value: 1000, label: "照料技能满级" },
                            { path: "V.tendingSuccess", value: 1, label: "采摘判定成功" },
                        ],
                        summaryLabel: "备妥森林野生蜂巢采摘前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:forest-honey-pick",
                        mode: "live",
                        label: "森林采摘野生蜂巢",
                    },
                },
            ],
        },
        {
            id: "yl_d05_forest_blood_lemon_harvest",
            domainId: DOMAIN_ID,
            title: "血月森林：一键采摘野生血柠檬（成就 In Red Light）",
            description: "切换至 22:00 血月并备妥照料成功判定，直接进入 Forest Blood Lemon Pick 收获血柠檬并解锁「In Red Light」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["森林", "血柠檬", "血月", "In Red Light", "成就", "采集"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 22, minute: 0, bloodmoon: true, moonstate: "evening", label: "切至 22:00 血月之夜" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest", value: 60, label: "森林深度 60" },
                            { path: "V.tending", value: 1000, label: "照料技能满级" },
                            { path: "V.tendingSuccess", value: 1, label: "采摘判定成功" },
                        ],
                        summaryLabel: "备妥血月血柠檬采摘前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Forest Blood Lemon Pick",
                        label: "血月采摘野生血柠檬",
                        preSetup: { location: { location: "forest", outside: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_bog_explore_direct",
            domainId: DOMAIN_ID,
            title: "森林沼泽：解锁栈道状态并直达冷门沼泽探索",
            description: "解锁沼泽区域进度并保持站立于木栈道上，联动进入森林沼泽入口探索沼泽采集与隐蔽遭遇（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["沼泽", "冷门探索", "森林", "木栈道"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.bogProgress", value: 1, label: "沼泽已探索" },
                            { path: "V.bogdepth", value: 2, label: "沼泽深度" },
                            { path: "V.bogwater", value: 0, label: "站立于木栈道" },
                            { path: "V.eventskip", value: 1, label: "跳过本次遭遇" },
                        ],
                        summaryLabel: "备妥沼泽木栈道探索状态",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bog-intro",
                        mode: "live",
                        label: "森林沼泽区域探索入口",
                    },
                },
            ],
        },
        {
            id: "yl_d05_meadow_fox_cornered_rogue",
            domainId: DOMAIN_ID,
            title: "农田草地狐狸：解锁石护符并直达孤橡草地（Cornered Rogue）",
            description: "同步将狐狸洞穴古董「Stone Talisman」设为已发现、补足历史特质以连通海岸小径，并直达农田草地（Meadow）触发狐狸偷衣成就线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["草地", "狐狸", "Cornered Rogue", "成就", "石护符", "古董"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.historytrait", value: 4, label: "历史特质 Lv.4", valueLabel: "4" } },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueId: "antiquestonetalisman",
                        status: "found",
                        label: "解锁草地狐狸洞穴石护符（Stone Talisman）",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Meadow",
                        label: "农田草地（狐狸偷衣与海岸小径入口）",
                        preSetup: { location: { location: "meadow", outside: 1 } },
                    },
                },
            ],
        },

        // ============================================================
        // G. 海滩、气球摊、海岸小径、开放海域、走私洞穴与巨蛞蝓
        // ============================================================
        {
            id: "yl_d05_beach_balloon_explore",
            domainId: DOMAIN_ID,
            title: "海滩气球摊：开启夏日气球摊与免费饮品并直达摊位",
            description: "开启海滩气球摊开业状态与免费饮品标记，联动直达海滩气球摊（Balloon Stand）推进罗宾与气球摊主支线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滩", "气球摊", "冷门探索", "罗宾"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.balloonStand.open", value: true, label: "海滩气球摊开业" },
                            { path: "V.balloonStand.freeDrink", value: true, label: "气球摊免费饮品" },
                        ],
                        summaryLabel: "开启海滩气球摊状态",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:balloon-stand",
                        mode: "live",
                        label: "海滩气球摊",
                    },
                },
            ],
        },
        {
            id: "yl_d05_coast_path_visit",
            domainId: DOMAIN_ID,
            title: "海岸小径：解锁白玫瑰/卷心菜并直达海崖小径探索",
            description: "解锁海岸小径白玫瑰与卷心菜种子并直接传送至冷门海岸小径（Coast Path），可沿崖采集或前往海崖秘境垂钓（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海岸小径", "海崖", "白玫瑰", "卷心菜", "冷门探索", "采集"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.eventskip", value: 1, label: "安全落地海岸小径", valueLabel: "1" } },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.plants_known",
                        items: ["white_rose", "cabbage"],
                        label: "解锁海岸小径白玫瑰与卷心菜种子",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Coast Path",
                        label: "海岸小径",
                        preSetup: { location: { location: "coastpath", outside: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_sea_endless_deep_and_antiques",
            domainId: DOMAIN_ID,
            title: "开放海域：无尽深海直达与沉海 3 古董（The Endless Deep / Spelunking）",
            description: "拉满游泳技能并将海域距离设为 100，同步将红铜指南针、珊瑚戒、礁石水池钻石设为已发现，直达无尽深海即刻解锁「The Endless Deep」（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["开放海域", "无尽深海", "The Endless Deep", "Spelunking", "钻石", "古董", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sea", value: 100, label: "海域距离 100（无尽深海）" },
                            { path: "V.swimmingskill", value: 1000, label: "游泳技能满级" },
                            { path: "V.eventskip", value: 1, label: "安全抵近无尽深海" },
                        ],
                        summaryLabel: "备妥无尽深海探索与游泳前置",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: SEA_ROCKS_ANTIQUES.slice(),
                        status: "found",
                        label: "开放海域与礁石池 3 件沉海古董设为已发现",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Sea",
                        label: "开放海域无尽深海（距离 100）",
                        preSetup: { location: { location: "sea", outside: 1, inwater: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_beach_cave_treasure_and_map",
            domainId: DOMAIN_ID,
            title: "海滩走私洞穴：直达洞底宝箱室（X Marks the Spot 与 5 古董）",
            description: "清除洞穴追兵、解锁走私酒馆密道、备妥开锁判定并获取海滩洞穴全部 5 件古董（含皮革藏宝图），直达洞底 100 宝箱室（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滩洞穴", "走私洞穴", "藏宝图", "X Marks the Spot", "古董", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cave", value: 100, label: "海滩洞穴深度 100（洞底宝箱）" },
                            { path: "V.pursuit", value: 0, label: "清除洞穴追兵" },
                            { path: "V.smuggler_pub_known", value: 1, label: "解锁走私酒馆密道" },
                            { path: "V.skulduggery", value: 1000, label: "诡术开锁满级" },
                            { path: "V.skulduggerydifficulty", value: 0, label: "暗格检定难度 0" },
                            { path: "V.temple_burden", value: 0, label: "圣殿负担清零" },
                            { path: "V.weekly.beachCaveCompass", value: false, label: "重置洞底宝箱刷新" },
                            { path: "V.eventskip", value: 1, label: "跳过洞内遭遇" },
                        ],
                        summaryLabel: "备妥海滩走私洞穴洞底宝箱前置",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: BEACH_CAVE_ANTIQUES.slice(),
                        status: "found",
                        label: "海滩走私洞穴全部 5 件古董（含藏宝图）设为已发现",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Beach Cave",
                        label: "海滩走私洞穴洞底宝箱室",
                        preSetup: { location: { location: "underground", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_beach_cave_giant_slug_escape",
            domainId: DOMAIN_ID,
            title: "海滩洞穴巨蛞蝓：直达四岔口逃亡挑战（成就 Abnormal Mollusc）",
            description: "直接进入海滩洞穴巨蛞蝓四岔口逃生场景（Beach Slug Start，自动执行 slug_init），成功逃出任意出口即可解锁「Abnormal Mollusc」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滩洞穴", "巨蛞蝓", "Abnormal Mollusc", "成就", "冷门探索"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cave", value: 50, label: "海滩洞穴中段" },
                            { path: "V.eventskip", value: 1, label: "跳过前置遭遇" },
                        ],
                        summaryLabel: "备妥巨蛞蝓洞穴逃亡前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Beach Slug Start",
                        label: "海滩洞穴巨蛞蝓四岔口逃亡",
                        preSetup: { location: { location: "underground", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d05_smuggler_pub_direct",
            domainId: DOMAIN_ID,
            title: "海滩地下走私酒吧：解锁密道并直达走私酒馆",
            description: "标记已发现走私密道并联动前往海滩洞穴深处的地下走私酒馆（Smuggler Pub），可触发泽菲尔与雷恩隐藏线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私酒吧", "海滩洞穴", "泽菲尔", "雷恩", "海盗", "隐藏探索"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.smuggler_pub_known", value: 1, label: "解锁走私酒馆密道", valueLabel: "已解锁" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:smuggler-pub",
                        mode: "live",
                        label: "地下走私酒馆",
                    },
                },
            ],
        },

        // ============================================================
        // H. 旧下水道、摩根、海盗船、孤岛与隐藏宝藏古董
        // ============================================================
        {
            id: "yl_d05_old_sewers_antiques_and_safe",
            domainId: DOMAIN_ID,
            title: "旧下水道探宝：摆脱摩根追逐 + 锁定怀表密码 + 下水道 5 古董",
            description: "清除旧下水道摩根追逐、固定保险箱数字密码为 7，并将粉色兴奋水晶、猎角、旧怀表、奇异医疗器具与贵族烛台 5 件下水道古董设为已发现（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["旧下水道", "下水道", "摩根", "怀表", "粉色水晶", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sewersintro", value: 1, label: "旧下水道已解锁" },
                            { path: "V.sewerschased", value: 0, label: "解除摩根追逐" },
                            { path: "V.sewersevent", value: 10, label: "推迟下水道遭遇" },
                            { path: "V.sewerswatchnumber", value: 7, label: "定时保险箱密码设为 7" },
                            { path: "V.eventskip", value: 1, label: "跳过本次遭遇" },
                        ],
                        summaryLabel: "解除旧下水道摩根追逐并锁定怀表密码",
                    },
                },
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: OLD_SEWERS_ANTIQUES.slice(),
                        status: "found",
                        label: "旧下水道全部 5 件古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_old_sewers_morgan_visit",
            domainId: DOMAIN_ID,
            title: "旧下水道：直达摩根巢穴互动与米奇 U 盘线",
            description: "解除下水道追逐后联动进入旧下水道摩根互动场景，可推进摩根支线与黑客米奇下水道 U 盘委托（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["旧下水道", "摩根", "U盘", "米奇", "隐藏探索"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sewersintro", value: 1, label: "旧下水道已解锁" },
                            { path: "V.sewerschased", value: 0, label: "解除追逐状态" },
                            { path: "V.sewersevent", value: 5, label: "稳定事件计数" },
                        ],
                        summaryLabel: "备妥旧下水道摩根互动前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sewers-morgan",
                        mode: "live",
                        label: "旧下水道摩根互动",
                    },
                },
            ],
        },
        {
            id: "yl_d05_pirate_island_mines_rare_treasures",
            domainId: DOMAIN_ID,
            title: "海盗、孤岛、矿井与全镇冷门宝藏：一键获取 23 件稀缺古董",
            description: "集中补齐孤岛（4 件）、海盗船（6 件）、矿井（4 件）、艾弗里宅邸（3 件）及孤儿院/圣殿/马术/舞蹈室/麋鹿大院/庄园（6 件）共计 23 件跨区稀缺古董（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["海盗", "孤岛", "矿井", "艾弗里宅邸", "隐藏宝藏", "稀缺古董", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "unlock_antique",
                    params: {
                        antiqueIds: RARE_WORLD_ANTIQUES.slice(),
                        status: "found",
                        label: "孤岛/海盗/矿井/艾弗里宅邸/隐藏冷门 23 件稀缺古董设为已发现",
                    },
                },
            ],
        },
        {
            id: "yl_d05_pirate_treasure_search",
            domainId: DOMAIN_ID,
            title: "海盗船底舱搜宝：联动直达海盗寻宝事件",
            description: "联动剧情事件启动器进入海盗船搜宝场景（Pirate Search），体验海盗船藏宝与 6 件海盗古董搜刮（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海盗", "海盗船", "宝藏", "探索", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pirate-search",
                        mode: "live",
                        label: "海盗船底舱搜宝",
                    },
                },
            ],
        },
        {
            id: "yl_d05_island_beach_expedition",
            domainId: DOMAIN_ID,
            title: "神秘孤岛海滩：联动直达孤岛冷门探索",
            description: "联动剧情事件启动器登陆神秘孤岛海滩（Island Beach），开展孤岛古迹与 4 件岛民古董探索（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["孤岛", "神秘孤岛", "冷门探索", "古董"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:island-beach",
                        mode: "live",
                        label: "神秘孤岛海滩登陆",
                    },
                },
            ],
        },

        // ============================================================
        // I. 状态监控 (State Watchers)
        // ============================================================
        {
            id: "yl_d05_watcher_museum_count",
            domainId: DOMAIN_ID,
            title: "博物馆古董入藏数监控",
            description: "实时只读监控 $museumAntiques.museumCount，随时掌握 67 件古董的收集进度与「It Belongs in a Museum!」达成距离。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "博物馆", "古董", "67古董", "图鉴"],
            recommended: true,
            metric: { metricId: "custom_path", params: { path: "V.museumAntiques.museumCount" } },
        },
        {
            id: "yl_d05_watcher_hopeless_cycle_endings",
            domainId: DOMAIN_ID,
            title: "《无望循环》已达成结局数监控",
            description: "实时只读监控 $hcEndings 列表长度（最高 7 项：S/A/B/C/D/E/F），追踪双画作《Hopeless Cycle》与「Trials of Faith」解锁进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "双画作", "Hopeless Cycle", "无望循环", "结局"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.hcEndings" } },
        },
        {
            id: "yl_d05_watcher_lake_gold_chastity_attempts",
            domainId: DOMAIN_ID,
            title: "湖底金贞操带宝箱保底计数监控",
            description: "实时只读监控 $lakeRuin.goldChastityAttempts，查看当前湖底遗迹开箱距离金贞操带保底的进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "湖底遗迹", "金贞操带", "保底"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.lakeRuin.goldChastityAttempts" } },
        },
        {
            id: "yl_d05_watcher_catacombs_torch",
            domainId: DOMAIN_ID,
            title: "地下墓穴火把亮度监控",
            description: "实时只读监控 $catacombs_torch（0–100），在教堂地下墓穴搜刮白水晶与古董时及时预警火把熄灭风险。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "地下墓穴", "火把", "白水晶"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.catacombs_torch" } },
        },
        {
            id: "yl_d05_watcher_moor_depth",
            domainId: DOMAIN_ID,
            title: "荒原探索深度监控",
            description: "实时只读监控 $moor（0–100，100 即抵达废弃城堡），便于把控流沙区（50+）与城堡遗迹距离。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "荒原", "废弃城堡", "深度"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.moor" } },
        },
        {
            id: "yl_d05_watcher_underwater_oxygen",
            domainId: DOMAIN_ID,
            title: "水下遗迹剩余氧气监控",
            description: "实时监控水下剩余氧气（$oxygen / $oxygenmax），适用于湖底遗迹潜泳寻宝与海滩礁石潜水。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "氧气", "湖底遗迹", "潜水"],
            recommended: false,
            metric: { metricId: "oxygen", params: {} },
        },

        // ============================================================
        // J. 自动守护 (Auto-Guards — 仅限即时生效声明式积木，沙盒试玩期间自动暂停)
        // ============================================================
        {
            id: "yl_d05_guard_underwater_oxygen_refill",
            domainId: DOMAIN_ID,
            title: "水下遗迹防溺水自动补氧守护",
            description: "每次过场检查：当水下氧气 <= 400 时自动补满至 1200，畅游湖底遗迹与海底礁石不怕窒息（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "湖底遗迹", "氧气", "潜水", "防溺水"],
            recommended: true,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "oxygen", params: {}, op: "<=", value: 400 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
            ],
        },
        {
            id: "yl_d05_guard_moor_forest_hunt_clear",
            domainId: DOMAIN_ID,
            title: "荒原与森林追猎防险自动守护",
            description: "每次过场检查：当荒原追猎 >= 1 或森林追猎 >= 7 时自动清除追猎计数并保持流沙脱困知识满级，安心探索荒原与密林（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "荒原", "森林", "追猎", "流沙"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.moor_hunt" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.foresthunt" }, op: ">=", value: 7 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.moor_hunt", value: 0, label: "清除荒原追猎" },
                            { path: "V.foresthunt", value: 0, label: "清除森林追猎" },
                            { path: "V.quicksand", value: 5, label: "保持流沙脱困知识" },
                        ],
                        summaryLabel: "清除荒原与森林追猎并保持流沙脱困知识",
                    },
                },
            ],
        },
        {
            id: "yl_d05_guard_catacombs_torch_keeper",
            domainId: DOMAIN_ID,
            title: "地下墓穴火把常亮自动守护",
            description: "每次过场检查：在地下墓穴探险期间，若火把亮度 <= 30 则自动重燃至 100，大幅降低陷阱与毒镖触发率（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "地下墓穴", "火把", "墓地"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.catacombs_torch" }, op: "<=", value: 30 },
            ],
            steps: [
                {
                    blockId: "set_var",
                    params: {
                        path: "V.catacombs_torch",
                        value: 100,
                        label: "地下墓穴火把亮度",
                        valueLabel: "100（全亮）",
                    },
                },
            ],
        },
    ]);

    return {
        domainId: DOMAIN_ID,
        presets: PRESETS.slice(),
    };
});
