/**
 * Deep Gameplay Presets — Domain D02:
 * 技能、特质、态度与全战斗/尾随/机器/吞噬/虫群
 *
 * All variable paths, values, passages, and Story Catalog eventIds are verified
 * verbatim against Degrees of Lewdity 0.5.13.8 source and scripts/CE_StoryCatalog.js.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            const presetApi = target?.setup?.CEYanlingPresets;
            if (!presetApi || typeof presetApi.registerDomain !== "function") return false;
            presetApi.registerDomain(pluginApi.domainId, pluginApi.presets);
            return true;
        };
        if (mount()) return true;
        if (!target?.document || typeof target.jQuery !== "function") return false;
        const ns = ".CEYanlingPresets_D02";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D02";

    // Canonical 14 DoL 0.5.13.8 beastSettingTypes (from game/01-config/constants.js)
    const BEAST_SETTING_TYPES = Object.freeze([
        "dog",
        "cat",
        "pig",
        "wolf",
        "dolphin",
        "lizard",
        "bear",
        "boar",
        "horse",
        "fox",
        "hawk",
        "cow",
        "spider",
        "snake",
    ]);

    const NAMED_BEAST_TYPES = Object.freeze([
        "blackwolf",
        "greathawk",
        "nightmonster",
    ]);

    function buildBeastMaleChanceAssignments(maleChance) {
        const assignments = [];
        for (const type of BEAST_SETTING_TYPES) {
            assignments.push(
                { path: `V.settings.beastSettings.${type}.maleChance`, value: maleChance, label: `${type} 雄性概率` },
                { path: `V.settings.beastSettings.${type}.maleChanceMale`, value: maleChance, label: `${type} 对男外观雄性概率` },
                { path: `V.settings.beastSettings.${type}.maleChanceFemale`, value: maleChance, label: `${type} 对女外观雄性概率` },
            );
        }
        assignments.push(
            { path: "V.genericBeastSettings.beastMaleChance", value: maleChance, label: "通用野兽雄性概率" },
            { path: "V.genericBeastSettings.beastMaleChanceMale", value: maleChance, label: "通用对男外观雄性概率" },
            { path: "V.genericBeastSettings.beastMaleChanceFemale", value: maleChance, label: "通用对女外观雄性概率" },
        );
        return assignments;
    }

    function buildAllMonsterPeopleAssignments() {
        const assignments = [];
        for (const type of BEAST_SETTING_TYPES) {
            assignments.push(
                { path: `V.settings.beastSettings.${type}.monsterChance`, value: 100, label: `${type} 魔物人概率` },
                { path: `V.settings.beastSettings.${type}.hallucinationsOnly`, value: false, label: `${type} 免致幻出现` },
            );
        }
        for (const named of NAMED_BEAST_TYPES) {
            assignments.push(
                { path: `V.settings.namedBeasts.${named}.monsterChance`, value: 100, label: `${named} 魔物人概率` },
                { path: `V.settings.namedBeasts.${named}.hallucinationsOnly`, value: false, label: `${named} 免致幻出现` },
            );
        }
        assignments.push(
            { path: "V.genericBeastSettings.monsterChance", value: 100, label: "通用魔物人概率" },
            { path: "V.genericBeastSettings.monsterHallucinationsOnly", value: false, label: "通用免致幻出现" },
        );
        return assignments;
    }

    const presets = Object.freeze([
        // =====================================================================
        // 1. 全技能调控（学业 / 生活核心 / 性技 / 战斗体格与防狼喷雾 / 全能成型）
        // =====================================================================
        {
            id: "yl_d02_academic_skills_max",
            domainId: DOMAIN_ID,
            title: "学业四科与校园特质满级",
            description: "将科学、数学、英语、历史四科成绩与对应校园特质（减痛/加小费/话术增效/密道）全部升至满级，即时生效且支持撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["技能", "学业", "科学", "数学", "英语", "历史", "校园特质"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.science", value: 1000, label: "科学" },
                            { path: "V.maths", value: 1000, label: "数学" },
                            { path: "V.english", value: 1000, label: "英语" },
                            { path: "V.history", value: 1000, label: "历史" },
                            { path: "V.school", value: 4000, label: "学业总分" },
                            { path: "V.sciencetrait", value: 4, label: "科学特质" },
                            { path: "V.mathstrait", value: 4, label: "数学特质" },
                            { path: "V.englishtrait", value: 4, label: "英语特质" },
                            { path: "V.historytrait", value: 4, label: "历史特质" },
                            { path: "V.schooltrait", value: 4, label: "校园综合特质" },
                        ],
                        summaryLabel: "学业四科与 5 项校园特质全部升至满级",
                    },
                },
            ],
        },
        {
            id: "yl_d02_core_life_skills_max",
            domainId: DOMAIN_ID,
            title: "六大核心生活技能满级",
            description: "将诡术（开锁/扒窃）、舞蹈、游泳、运动、园艺与家政六大核心生活技能升至满级 1000（涵盖盗贼/舞者/潜水员/疾风/园艺师/管家成就门槛）。",
            kind: "action",
            executionKind: "instant",
            tags: ["技能", "生活技能", "诡术", "舞蹈", "游泳", "运动", "园艺", "家政"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 1000, label: "诡术" },
                            { path: "V.skulduggeryday", value: 1000, label: "当日诡术" },
                            { path: "V.danceskill", value: 1000, label: "舞蹈" },
                            { path: "V.swimmingskill", value: 1000, label: "游泳" },
                            { path: "V.athletics", value: 1000, label: "运动" },
                            { path: "V.tending", value: 1000, label: "园艺" },
                            { path: "V.housekeeping", value: 1000, label: "家政" },
                        ],
                        summaryLabel: "诡术、舞蹈、游泳、运动、园艺与家政全部设为 1000",
                    },
                },
            ],
        },
        {
            id: "yl_d02_all_sex_skills_max",
            domainId: DOMAIN_ID,
            title: "诱惑与全 9 项身体性技满级",
            description: "将诱惑技巧及口腔、阴道、阴茎、肛门、手部、足部、臀部、大腿、胸部全部 9 项身体部位性技升至满级 1000（满足魅惑者与性技专家成就条件）。",
            kind: "action",
            executionKind: "instant",
            tags: ["技能", "性技", "诱惑", "口腔", "手部", "足部", "身体部位"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.seductionskill", value: 1000, label: "诱惑" },
                            { path: "V.oralskill", value: 1000, label: "口腔技巧" },
                            { path: "V.vaginalskill", value: 1000, label: "阴道技巧" },
                            { path: "V.penileskill", value: 1000, label: "阴茎技巧" },
                            { path: "V.analskill", value: 1000, label: "肛门技巧" },
                            { path: "V.handskill", value: 1000, label: "手部技巧" },
                            { path: "V.feetskill", value: 1000, label: "足部技巧" },
                            { path: "V.bottomskill", value: 1000, label: "臀部技巧" },
                            { path: "V.thighskill", value: 1000, label: "大腿技巧" },
                            { path: "V.chestskill", value: 1000, label: "胸部技巧" },
                        ],
                        summaryLabel: "诱惑与全 9 项身体部位性技设为 1000",
                    },
                },
            ],
        },
        {
            id: "yl_d02_combat_physique_arsenal_max",
            domainId: DOMAIN_ID,
            title: "战斗体格、意志与无限防狼喷雾",
            description: "将体格与意志力拉满、启用无限防狼喷雾并补足 8 次上限、充能天使放逐触手次数与格斗名声，强化各类战斗反击与防卫检定。",
            kind: "action",
            executionKind: "instant",
            tags: ["战斗", "武器", "体格", "意志力", "防狼喷雾", "放逐", "防卫"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.physique", value: 20000, label: "体格" },
                            { path: "V.willpower", value: 1000, label: "意志力" },
                            { path: "V.infinitespray", value: 1, label: "无限防狼喷雾" },
                            { path: "V.angelBanish", value: 10, label: "天使放逐触手次数" },
                            { path: "V.angelBanishMax", value: 10, label: "天使放逐上限" },
                            { path: "V.fame.scrap", value: 1000, label: "格斗名声" },
                        ],
                        summaryLabel: "强化体格/意志、开启无限喷雾并充能放逐次数",
                    },
                },
                {
                    blockId: "item_refill_spray",
                    params: { mode: "refill", amount: 8 },
                },
            ],
        },
        {
            id: "yl_d02_super_debug_all_skills",
            domainId: DOMAIN_ID,
            title: "全能满级一键成型（全技能 + 淫欲 + 特质）",
            description: "对应原版 Super Debug Character 方案：一次性拉满全部学业/生活/性技、体格意志意识、淫乱/露出/异种三维及全部 9 项特殊特质。",
            kind: "action",
            executionKind: "instant",
            tags: ["技能", "全满级", "特质", "超级角色", "调试"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.school", value: 4000, label: "学业总分" },
                            { path: "V.science", value: 1000, label: "科学" },
                            { path: "V.maths", value: 1000, label: "数学" },
                            { path: "V.english", value: 1000, label: "英语" },
                            { path: "V.history", value: 1000, label: "历史" },
                            { path: "V.sciencetrait", value: 4, label: "科学特质" },
                            { path: "V.mathstrait", value: 4, label: "数学特质" },
                            { path: "V.englishtrait", value: 4, label: "英语特质" },
                            { path: "V.historytrait", value: 4, label: "历史特质" },
                            { path: "V.schooltrait", value: 4, label: "校园特质" },
                            { path: "V.skulduggery", value: 1000, label: "诡术" },
                            { path: "V.danceskill", value: 1000, label: "舞蹈" },
                            { path: "V.swimmingskill", value: 1000, label: "游泳" },
                            { path: "V.athletics", value: 1000, label: "运动" },
                            { path: "V.tending", value: 1000, label: "园艺" },
                            { path: "V.housekeeping", value: 1000, label: "家政" },
                            { path: "V.seductionskill", value: 1000, label: "诱惑" },
                            { path: "V.oralskill", value: 1000, label: "口腔" },
                            { path: "V.vaginalskill", value: 1000, label: "阴道" },
                            { path: "V.penileskill", value: 1000, label: "阴茎" },
                            { path: "V.analskill", value: 1000, label: "肛门" },
                            { path: "V.handskill", value: 1000, label: "手部" },
                            { path: "V.feetskill", value: 1000, label: "足部" },
                            { path: "V.bottomskill", value: 1000, label: "臀部" },
                            { path: "V.thighskill", value: 1000, label: "大腿" },
                            { path: "V.chestskill", value: 1000, label: "胸部" },
                            { path: "V.promiscuity", value: 100, label: "淫乱度" },
                            { path: "V.exhibitionism", value: 100, label: "露出癖" },
                            { path: "V.deviancy", value: 100, label: "异种癖" },
                            { path: "V.awareness", value: 1000, label: "意识" },
                            { path: "V.willpower", value: 1000, label: "意志力" },
                            { path: "V.physique", value: 12000, label: "体格" },
                            { path: "V.orgasmtrait", value: 1, label: "高潮成瘾" },
                            { path: "V.ejactrait", value: 1, label: "精液容器" },
                            { path: "V.molesttrait", value: 1, label: "玩物" },
                            { path: "V.rapetrait", value: 1, label: "承受者" },
                            { path: "V.bestialitytrait", value: 1, label: "驯兽者" },
                            { path: "V.tentacletrait", value: 1, label: "触手猎物" },
                            { path: "V.voretrait", value: 1, label: "美味猎物" },
                            { path: "V.milkdranktrait", value: 1, label: "母乳成瘾" },
                            { path: "V.choketrait", value: 1, label: "窒息癖" },
                        ],
                        summaryLabel: "全技能、三维淫欲与 9 项特殊特质全部拉满",
                    },
                },
            ],
        },
        {
            id: "yl_d02_sex_stats_boost",
            domainId: DOMAIN_ID,
            title: "性爱与遭遇统计计数快速提升",
            description: "批量增加高潮、射精、骚扰、受侵、野兽、触手、吞噬与卖淫历史计数，满足各类特殊特质与默认战斗动作解锁前置。",
            kind: "action",
            executionKind: "instant",
            tags: ["统计", "特质前置", "战斗动作", "计数"],
            recommended: false,
            steps: [
                { blockId: "adjust_var", params: { path: "V.orgasmstat", delta: 2000, min: 0, label: "高潮次数" } },
                { blockId: "adjust_var", params: { path: "V.ejacstat", delta: 2000, min: 0, label: "射精承受次数" } },
                { blockId: "adjust_var", params: { path: "V.moleststat", delta: 2000, min: 0, label: "遭遇骚扰次数" } },
                { blockId: "adjust_var", params: { path: "V.rapestat", delta: 1000, min: 0, label: "遭遇强迫次数" } },
                { blockId: "adjust_var", params: { path: "V.beastrapestat", delta: 500, min: 0, label: "野兽遭遇次数" } },
                { blockId: "adjust_var", params: { path: "V.tentaclerapestat", delta: 200, min: 0, label: "触手遭遇次数" } },
                { blockId: "adjust_var", params: { path: "V.swallowedstat", delta: 100, min: 0, label: "被吞噬次数" } },
                { blockId: "adjust_var", params: { path: "V.prostitutionstat", delta: 10, min: 0, label: "卖淫次数" } },
            ],
        },

        // =====================================================================
        // 2. 淫欲三维、特质、态度与魅惑度控制
        // =====================================================================
        {
            id: "yl_d02_lewd_trinity_max",
            domainId: DOMAIN_ID,
            title: "淫乱/露出/异种拉满并解锁态度开关",
            description: "将淫乱度、露出癖、异种癖全部设为 100，解锁内衣/裸露/防衰减态度开关并取消不适感限制（满足无节制成就条件）。",
            kind: "action",
            executionKind: "instant",
            tags: ["淫乱", "露出癖", "异种癖", "态度", "特质", "解锁"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.promiscuity", value: 100, label: "淫乱度" },
                            { path: "V.exhibitionism", value: 100, label: "露出癖" },
                            { path: "V.deviancy", value: 100, label: "异种癖" },
                            { path: "V.attitudesControl.unlockExhibitionismUnderwear", value: true, label: "解锁内衣露出态度" },
                            { path: "V.attitudesControl.unlockExhibitionismNude", value: true, label: "解锁全裸露出态度" },
                            { path: "V.attitudesControl.unlockLewd", value: true, label: "解锁淫欲防衰减开关" },
                            { path: "V.attitudesControl.unlockDefaultActions", value: true, label: "解锁默认战斗动作配置" },
                            { path: "V.uncomfortable.underwear", value: false, label: "不介意内衣外露" },
                            { path: "V.uncomfortable.nude", value: false, label: "不介意赤身裸露" },
                            { path: "V.uncomfortable.lewd", value: false, label: "关闭淫欲日常衰减" },
                        ],
                        summaryLabel: "淫乱/露出/异种设为 100 并解锁全部相关态度开关",
                    },
                },
            ],
        },
        {
            id: "yl_d02_all_special_traits_unlock",
            domainId: DOMAIN_ID,
            title: "全 9 项特殊特质与背景特质解锁",
            description: "开启高潮成瘾、精液容器、玩物、承受者、驯兽者、触手猎物、美味猎物、母乳成瘾、窒息癖全部 9 项特殊特质及好色/异装/绿手指/爱植物背景特质。",
            kind: "action",
            executionKind: "instant",
            tags: ["特质", "特殊特质", "背景特质", "窒息癖", "好色", "收藏家"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.orgasmtrait", value: 1, label: "高潮成瘾" },
                            { path: "V.ejactrait", value: 1, label: "精液容器" },
                            { path: "V.molesttrait", value: 1, label: "玩物" },
                            { path: "V.rapetrait", value: 1, label: "承受者" },
                            { path: "V.bestialitytrait", value: 1, label: "驯兽者" },
                            { path: "V.tentacletrait", value: 1, label: "触手猎物" },
                            { path: "V.voretrait", value: 1, label: "美味猎物" },
                            { path: "V.milkdranktrait", value: 1, label: "母乳成瘾" },
                            { path: "V.choketrait", value: 1, label: "窒息癖" },
                            { path: "V.specialClothesEffects.bimbo.total", value: 1200, label: "好色特质累计值" },
                            { path: "V.crossdressingTrait", value: 100, label: "异装特质累计值" },
                            { path: "V.nectar_addiction", value: 200, label: "花蜜成瘾值" },
                            { path: "V.nectar_timer", value: 21, label: "花蜜需求计时" },
                        ],
                        summaryLabel: "开启全部 9 项特殊特质并同步背景特质辅助数值",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.backgroundTraits",
                        items: ["lustful", "crossdresser", "greenthumb", "plantlover"],
                        label: "添加好色/异装/绿手指/爱植物背景特质",
                    },
                },
            ],
        },
        {
            id: "yl_d02_attitude_submissive_meek",
            domainId: DOMAIN_ID,
            title: "态度配置：极致顺从温顺（含圣殿恩典）",
            description: "将顺从度拉满至 2000、言谈切换为温顺（meek）、合意战后收益设为提升顺从并补满圣殿恩典，解锁战斗呻吟与完美顺从成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["态度", "顺从", "温顺", "圣殿恩典", "言行"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.submissive", value: 2000, label: "顺从度" },
                            { path: "V.speech_attitude", value: "meek", label: "言谈态度", valueLabel: "温顺 (meek)" },
                            { path: "V.assertiveaction", value: "submissive", label: "合意战后倾向", valueLabel: "提升顺从" },
                            { path: "V.grace", value: 100, label: "圣殿恩典" },
                        ],
                        summaryLabel: "切换为极致顺从温顺态度并补满圣殿恩典",
                    },
                },
            ],
        },
        {
            id: "yl_d02_attitude_defiant_bratty",
            domainId: DOMAIN_ID,
            title: "态度配置：极致反抗桀骜",
            description: "将顺从度降至 0（极致反抗）、言谈切换为桀骜（bratty）、合意战后收益设为提升反抗，解锁战斗命令动作与逆境反抗成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["态度", "反抗", "桀骜", "言行", "命令"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.submissive", value: 0, label: "顺从度（0=极致反抗）" },
                            { path: "V.speech_attitude", value: "bratty", label: "言谈态度", valueLabel: "桀骜 (bratty)" },
                            { path: "V.assertiveaction", value: "defiant", label: "合意战后倾向", valueLabel: "提升反抗" },
                        ],
                        summaryLabel: "切换为极致反抗桀骜态度",
                    },
                },
            ],
        },
        {
            id: "yl_d02_sadomasochism_max",
            domainId: DOMAIN_ID,
            title: "受虐与施虐双满级（4 级双特质）",
            description: "将受虐度与施虐度均设为 1000 且等级升至 4 级（痛苦转化兴奋 + 反击高伤），同时将合意战后倾向设为减压，覆盖三大施受虐成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["特质", "受虐", "施虐", "战斗增益", "态度"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.masochism", value: 1000, label: "受虐度" },
                            { path: "V.masochism_level", value: 4, label: "受虐等级" },
                            { path: "V.sadism", value: 1000, label: "施虐度" },
                            { path: "V.sadism_level", value: 4, label: "施虐等级" },
                            { path: "V.assertiveaction", value: "stress", label: "合意战后倾向", valueLabel: "降低压力" },
                        ],
                        summaryLabel: "受虐与施虐等级全部升至 4 级满级",
                    },
                },
            ],
        },
        {
            id: "yl_d02_allure_stealth_control",
            domainId: DOMAIN_ID,
            title: "魅惑度隐匿模式（降低街头遇袭）",
            description: "开启低吸引力调试压制（$alluretest = 2）并恢复尴尬遮蔽姿态（$dontHide = false），显著减少逛街遇袭频率。",
            kind: "action",
            executionKind: "instant",
            tags: ["魅惑", "隐匿", "防遇袭", "遮蔽", "街头"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.alluretest", value: 2, label: "魅惑调试模式", valueLabel: "降低吸引力 (2)" },
                            { path: "V.dontHide", value: false, label: "允许主动遮蔽裸露" },
                        ],
                        summaryLabel: "开启魅惑隐匿模式并恢复自动遮蔽",
                    },
                },
            ],
        },
        {
            id: "yl_d02_allure_boost_flaunt",
            domainId: DOMAIN_ID,
            title: "魅惑度拉满并开放裸露姿态（迷人成就前置）",
            description: "开启高吸引力模式（$alluretest = 1）、取消主动遮蔽（$dontHide = true）并将基础魅惑提至 7500，满足户外「Alluring」成就条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["魅惑", "吸引力", "不遮蔽", "成就", "露出"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.alluretest", value: 1, label: "魅惑调试模式", valueLabel: "高吸引力 (1)" },
                            { path: "V.dontHide", value: true, label: "不主动遮蔽身体" },
                            { path: "V.baseAllure", value: 7500, label: "基础魅惑值" },
                            { path: "V.allure", value: 7500, label: "当前魅惑值" },
                        ],
                        summaryLabel: "魅惑度拉满至 7500 并开启开放展示姿态",
                    },
                },
            ],
        },

        // =====================================================================
        // 3. 暴露狂挑战、校服风纪合规与自慰系统
        // =====================================================================
        {
            id: "yl_d02_school_uniform_compliance",
            domainId: DOMAIN_ID,
            title: "校服风纪一键合规（衣装获校服标签 + 清零违纪）",
            description: "为当前上下装安全追加 school 校服类型标签以通过 wearingSchoolOutfit() 风纪检定，同时清零违纪度、留堂值与悉尼着装警告。",
            kind: "action",
            executionKind: "instant",
            tags: ["校服", "风纪", "合规", "违纪", "留堂", "校园"],
            recommended: true,
            steps: [
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.worn.upper.type",
                        item: "school",
                        label: "上衣追加校服合规标签",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.worn.lower.type",
                        item: "school",
                        label: "下装追加校服合规标签",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.delinquency", value: 0, label: "校园违纪度" },
                            { path: "V.detention", value: 0, label: "校园留堂值" },
                            { path: "V.daily.sydney.clothesWarn", value: 0, label: "悉尼着装警告" },
                        ],
                        summaryLabel: "校服风纪合规并清零违纪与留堂",
                    },
                },
            ],
        },
        {
            id: "yl_d02_exhibition_challenge_ready",
            domainId: DOMAIN_ID,
            title: "暴露狂全镇裸奔挑战进度与心态备妥",
            description: "拉满露出癖并关闭裸露不适感，标记公路/冰淇淋车/高架桥/货车四大裸奔节点完成（满足 A Lewd Adventure 成就）并开启多瑙河街裸奔任务。",
            kind: "action",
            executionKind: "instant",
            tags: ["暴露狂", "裸奔", "露出挑战", "街头", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.exhibitionism", value: 100, label: "露出癖" },
                            { path: "V.uncomfortable.underwear", value: false, label: "不介意内衣外露" },
                            { path: "V.uncomfortable.nude", value: false, label: "不介意赤身裸露" },
                            { path: "V.dontHide", value: true, label: "不主动遮蔽" },
                            { path: "V.daily.ex.road", value: 1, label: "公路裸奔挑战完成" },
                            { path: "V.daily.ex.cream", value: 1, label: "冰淇淋车裸奔完成" },
                            { path: "V.daily.ex.flyover", value: 1, label: "高架桥裸奔完成" },
                            { path: "V.daily.ex.lorries", value: 1, label: "货车裸奔完成" },
                            { path: "V.exhibitionismrun", value: "danube", label: "裸奔挑战路线", valueLabel: "多瑙河街 (danube)" },
                            { path: "V.exhibitionismrunon", value: 0, label: "裸奔挑战阶段" },
                        ],
                        summaryLabel: "备妥暴露狂心态、四大裸奔节点与多瑙河街挑战",
                    },
                },
            ],
        },
        {
            id: "yl_d02_masturbation_slime_release",
            domainId: DOMAIN_ID,
            title: "解除耳史莱姆自慰强制封锁",
            description: "清除自慰场景中的耳史莱姆强制锁定（$corruptionMasturbation = false / $corruptionMasturbationCount = 0）、清空耳史莱姆任务与冷却并归零倒计时，随时安全结束自慰。",
            kind: "action",
            executionKind: "instant",
            tags: ["自慰", "耳史莱姆", "解锁", "脱困", "观众"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.corruptionMasturbation", value: false, label: "耳史莱姆自慰锁定" },
                            { path: "V.corruptionMasturbationCount", value: 0, label: "耳史莱姆强制自慰次数" },
                            { path: "V.earSlime.event", value: "", label: "耳史莱姆强制任务", valueLabel: "已清空" },
                            { path: "V.earSlime.defyCooldown", value: 0, label: "耳史莱姆违抗冷却" },
                            { path: "V.timer", value: 0, label: "场景计时器" },
                            { path: "V.finish", value: 1, label: "结束互动标记" },
                        ],
                        summaryLabel: "解除耳史莱姆自慰封锁并允许立即结束",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_street_exhibition_show",
            domainId: DOMAIN_ID,
            title: "触发场景：街头高露出度展示挑战",
            description: "备妥高露出度心态并通过剧情事件启动器池内点播进入街头露出展示事件（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["暴露狂", "露出挑战", "街头", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.exhibitionism", value: 100, label: "露出癖" },
                            { path: "V.uncomfortable.nude", value: false, label: "不介意裸露" },
                        ],
                        summaryLabel: "备妥街头露出展示前置条件",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventsstreet:streetexhibitionismshow",
                        mode: "live",
                        label: "街头露出展示事件",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_masturbation_slime_wake",
            domainId: DOMAIN_ID,
            title: "触发场景：耳史莱姆催情自慰醒来",
            description: "联动剧情事件启动器直接进入耳史莱姆强制自慰互动容器（L2 已核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["自慰", "耳史莱姆", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:widget:slimewakemasturbation",
                        mode: "live",
                        label: "耳史莱姆催情自慰醒来",
                    },
                },
            ],
        },

        // =====================================================================
        // 4. 普通与群体战斗脱困、敌意/姿态调控与战例触发
        // =====================================================================
        {
            id: "yl_d02_combat_instant_win_escape",
            domainId: DOMAIN_ID,
            title: "战斗一键击倒脱困（敌血归零 + 解缚呼救）",
            description: "将敌方生命归零（Super Punch）、设定结束与呼救标记、解除双臂与首位敌手钳制并补满窒息氧气，下一回合立即安全脱战。",
            kind: "action",
            executionKind: "instant",
            tags: ["战斗", "脱困", "秒杀", "解缚", "呼救", "窒息"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.enemyhealth", value: 0, label: "敌方生命" },
                            { path: "V.finish", value: 1, label: "战斗结束标记" },
                            { path: "V.alarm", value: 1, label: "呼救警报" },
                            { path: "V.rescue", value: 1, label: "允许救援" },
                            { path: "V.leftarm", value: 0, label: "左手自由" },
                            { path: "V.rightarm", value: 0, label: "右手自由" },
                            { path: "V.NPCList.0.lefthand", value: 0, label: "敌方左手重置" },
                            { path: "V.NPCList.0.righthand", value: 0, label: "敌方右手重置" },
                            { path: "V.suffocating", value: 0, label: "解除窒息状态" },
                        ],
                        summaryLabel: "敌方生命归零、解除钳制并标记安全脱战",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "oxygen", mode: "set", value: 1200 },
                },
            ],
        },
        {
            id: "yl_d02_combat_instant_enemy_climax",
            domainId: DOMAIN_ID,
            title: "战斗一键令敌方即刻高潮结算",
            description: "对应 Super Stroke：将敌方兴奋度推至高潮阈值 10000 并置结束标记，下一回合立即进入高潮/射精结算分支。",
            kind: "action",
            executionKind: "instant",
            tags: ["战斗", "高潮", "射精", "速通", "结算"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.enemyarousal", value: 10000, label: "敌方兴奋度" },
                            { path: "V.finish", value: 1, label: "战斗结束标记" },
                        ],
                        summaryLabel: "敌方兴奋度拉满以触发高潮结算",
                    },
                },
            ],
        },
        {
            id: "yl_d02_combat_pacify_consensual",
            domainId: DOMAIN_ID,
            title: "战斗安抚转合意（满信任 + 清愤怒 + 正面姿态）",
            description: "将当前遭遇转为合意模式（$consensual = 1），拉满敌方信任、清零愤怒与兴奋度、切换为正面传教士姿态并重置首位敌方双手。",
            kind: "action",
            executionKind: "instant",
            tags: ["战斗", "合意", "信任", "冷静", "姿态", "传教士"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.consensual", value: 1, label: "合意模式" },
                            { path: "V.enemytrust", value: 2000, label: "敌方信任" },
                            { path: "V.enemyanger", value: 0, label: "敌方愤怒" },
                            { path: "V.enemyarousal", value: 0, label: "敌方兴奋" },
                            { path: "V.position", value: "missionary", label: "战斗姿态", valueLabel: "正面 (missionary)" },
                            { path: "V.NPCList.0.lefthand", value: 0, label: "敌方左手重置" },
                            { path: "V.NPCList.0.righthand", value: 0, label: "敌方右手重置" },
                        ],
                        summaryLabel: "转为合意模式、安抚敌方情绪并切为正面姿态",
                    },
                },
            ],
        },
        {
            id: "yl_d02_combat_escalate_doggy",
            domainId: DOMAIN_ID,
            title: "战斗转为非合意并切后入姿态",
            description: "将当前遭遇切为非合意模式（$consensual = 0）、拉低敌方信任并激怒敌方，同时将战斗姿态切换为后入式（doggy）。",
            kind: "action",
            executionKind: "instant",
            tags: ["战斗", "非合意", "激怒", "姿态", "后入"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.consensual", value: 0, label: "非合意模式" },
                            { path: "V.enemytrust", value: -2000, label: "敌方信任" },
                            { path: "V.enemyanger", value: 1000, label: "敌方愤怒" },
                            { path: "V.position", value: "doggy", label: "战斗姿态", valueLabel: "后入 (doggy)" },
                        ],
                        summaryLabel: "切换为非合意高敌意状态与后入姿态",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_combat_group_audience",
            domainId: DOMAIN_ID,
            title: "触发场景：群体观众围观战斗（数学课群体战）",
            description: "通过剧情事件启动器进入带观众系统的多人互动战场景，可测试群体动作、观众围观与多目标结算（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["战斗", "群体战", "观众", "多人", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:maths-lesson-gang-bang",
                        mode: "live",
                        label: "群体观众围观战斗",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_named_npc_gangbang_menu",
            domainId: DOMAIN_ID,
            title: "触发场景：具名 NPC 多人战斗编组选单",
            description: "直达原版 Named NPC Gangbang Select 选单，自由编组最多 6 位具名 NPC 进行多人台词与高潮互动测试（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["战斗", "具名NPC", "多人编组", "台词", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Named NPC Gangbang Select",
                        label: "具名 NPC 多人战斗编组",
                        preSetup: { endCombat: true },
                    },
                },
            ],
        },

        // =====================================================================
        // 5. 尾随追逐、性爱机器、软吞噬、触手、虫群与潜伏挣扎
        // =====================================================================
        {
            id: "yl_d02_stalk_instant_escape",
            domainId: DOMAIN_ID,
            title: "尾随追逐一键甩脱",
            description: "将尾随结算标记设为成功逃脱（$stalk_end = 'escaped'）并拉开追踪者距离，下回合直接安全甩脱追踪。",
            kind: "action",
            executionKind: "instant",
            tags: ["尾随", "追逐", "脱困", "潜行", "战斗"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.stalk_end", value: "escaped", label: "尾随结算", valueLabel: "成功甩脱 (escaped)" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                            { path: "V.NPCList.0.distance", value: 10, label: "追踪者距离" },
                        ],
                        summaryLabel: "标记成功甩脱尾随追踪者",
                    },
                },
            ],
        },
        {
            id: "yl_d02_machine_shutdown_escape",
            domainId: DOMAIN_ID,
            title: "性爱机器一键断电停机脱困",
            description: "将运转中机械数与转速归零（$machine.number = 0, $machine.speed = 0）、解除双臂束缚并置结束标记，下一回合立即脱离机械战。",
            kind: "action",
            executionKind: "instant",
            tags: ["性爱机器", "机械战", "停机", "脱困", "战斗"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.machine.number", value: 0, label: "活跃机器数" },
                            { path: "V.machine.speed", value: 0, label: "机器转速" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                            { path: "V.leftarm", value: 0, label: "左手自由" },
                            { path: "V.rightarm", value: 0, label: "右手自由" },
                        ],
                        summaryLabel: "性爱机器全部停机并标记脱困",
                    },
                },
            ],
        },
        {
            id: "yl_d02_vore_instant_escape",
            domainId: DOMAIN_ID,
            title: "软吞噬一键脱困",
            description: "对应 Escape Vore：将吞噬深度阶段与胃部滞留计数清零（$vorestage = 0, $vorestomach = 0）并释放双臂，立即脱出巨兽口腹。",
            kind: "action",
            executionKind: "instant",
            tags: ["软吞噬", "吞噬", "Vore", "脱困", "战斗"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.vorestage", value: 0, label: "吞噬阶段" },
                            { path: "V.vorestomach", value: 0, label: "胃部滞留计数" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                            { path: "V.leftarm", value: 0, label: "左手自由" },
                            { path: "V.rightarm", value: 0, label: "右手自由" },
                        ],
                        summaryLabel: "清零软吞噬阶段与胃部计数并脱困",
                    },
                },
            ],
        },
        {
            id: "yl_d02_tentacle_swarm_struggle_escape",
            domainId: DOMAIN_ID,
            title: "触手、虫群与潜伏挣扎通用脱困",
            description: "将活跃触手数、虫群游离距离/倒计时全部归零，完成潜伏生物挣扎计数并恢复满氧气，通用脱离触手、虫群与潜伏者战斗。",
            kind: "action",
            executionKind: "instant",
            tags: ["触手", "虫群", "挣扎", "潜伏者", "异形", "脱困"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.tentacles.active", value: 0, label: "活跃触手数" },
                            { path: "V.swimdistance", value: 0, label: "水下虫群逃离距离" },
                            { path: "V.timer", value: 0, label: "陆地虫群倒计时" },
                            { path: "V.struggle.done", value: 20, label: "挣扎击退计数" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                            { path: "V.leftarm", value: 0, label: "左手自由" },
                            { path: "V.rightarm", value: 0, label: "右手自由" },
                        ],
                        summaryLabel: "清空触手/虫群/挣扎阻滞状态并补满氧气",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "oxygen", mode: "set", value: 1200 },
                },
            ],
        },
        {
            id: "yl_d02_trigger_stalk_solo",
            domainId: DOMAIN_ID,
            title: "触发场景：街头单人尾随追逐",
            description: "通过剧情事件启动器池内点播直接触发街头尾随追逐事件（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["尾随", "追逐", "街头", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventsstreet:streetsolostalk",
                        mode: "live",
                        label: "街头单人尾随追逐",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_stalk_named_select",
            domainId: DOMAIN_ID,
            title: "触发场景：指定具名 NPC 尾随追逐选单",
            description: "直达 Named NPC Stalk Select 选单，自由选择任意具名角色（含象牙幽灵）及随行人数发起尾随追逐（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["尾随", "具名NPC", "追逐", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Named NPC Stalk Select",
                        label: "具名 NPC 尾随选单",
                        preSetup: {
                            endCombat: true,
                            vars: { "V.phase": 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_machine_combat",
            domainId: DOMAIN_ID,
            title: "触发场景：性爱机器战斗遭遇",
            description: "通过剧情事件启动器直接进入精神病院性爱机器遭遇（L2 已核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["性爱机器", "机械战", "战斗", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:asylum-machine",
                        mode: "live",
                        label: "性爱机器战斗遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_sea_whale_vore",
            domainId: DOMAIN_ID,
            title: "触发场景：深海巨鲸软吞噬遭遇",
            description: "补满氧气并备妥海域上下文与巨鲸吞噬初始化变量，直达 Sea Vore 软吞噬场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["软吞噬", "Vore", "巨鲸", "深海", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "core_set_stat",
                    params: { stat: "oxygen", mode: "set", value: 1200 },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Sea Vore",
                        label: "深海巨鲸软吞噬",
                        preSetup: {
                            endCombat: true,
                            location: {
                                location: "sea",
                                bus: "seabeach",
                                outside: 1,
                                inwater: 1,
                            },
                            vars: {
                                "V.molestationstart": 1,
                                "V.vorecreature": "whale",
                                "V.vorestruggle": 0,
                                "V.vorestomach": 0,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_tentacles_encounter",
            domainId: DOMAIN_ID,
            title: "触发场景：荒原沼泽触手遭遇",
            description: "通过剧情事件启动器进入沼泽触手战斗遭遇，可体验触手缠绕、放逐与脱困机制（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["触手", "异形", "沼泽", "战斗", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bog-tentacles",
                        mode: "live",
                        label: "荒原沼泽触手遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_swarm_eels_lake",
            domainId: DOMAIN_ID,
            title: "触发场景：湖泊虫群/水下史莱姆遭遇",
            description: "补满水下氧气并通过剧情事件启动器触发湖泊虫群/史莱姆群袭击场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["虫群", "鳗鱼", "史莱姆", "湖泊", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "core_set_stat",
                    params: { stat: "oxygen", mode: "set", value: 1200 },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:lake-swarm",
                        mode: "live",
                        label: "湖泊虫群遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_struggle_lurkers",
            domainId: DOMAIN_ID,
            title: "触发场景：排水道潜伏生物挣扎遭遇",
            description: "通过剧情事件启动器池内点播触发排水道潜伏者（Lurker）挣扎系统遭遇（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["挣扎", "潜伏者", "排水道", "战斗", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventsdrain:events-drains-struggle",
                        mode: "live",
                        label: "排水道潜伏生物挣扎遭遇",
                    },
                },
            ],
        },

        // =====================================================================
        // 6. 野兽性别与魔物娘比例规则调控 & 特色遭遇
        // =====================================================================
        {
            id: "yl_d02_beasts_all_monster_people",
            domainId: DOMAIN_ID,
            title: "野兽规则：全部野兽与具名野兽 100% 魔物人化",
            description: "将全部 14 种野兽（犬/猫/猪/狼/海豚/蜥蜴/熊/野猪/马/狐/鹰/牛/蜘蛛/蛇）与 3 位具名野兽（黑狼/巨鹰/梦魇）的魔物人比例设为 100% 且免致幻出现。",
            kind: "action",
            executionKind: "instant",
            tags: ["野兽规则", "魔物娘", "魔物人", "比例", "设置"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildAllMonsterPeopleAssignments(),
                        summaryLabel: "全部 14 种野兽与 3 位具名野兽设为 100% 魔物人（免致幻）",
                    },
                },
            ],
        },
        {
            id: "yl_d02_beasts_all_male",
            domainId: DOMAIN_ID,
            title: "野兽规则：全部 14 种野兽设为 100% 雄性",
            description: "将全部 14 种野兽及通用野兽配置的雄性概率均设为 100%（同步满足犬群成结等雄性野兽互动前置）。",
            kind: "action",
            executionKind: "instant",
            tags: ["野兽规则", "野兽性别", "雄性", "犬群", "成结"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...buildBeastMaleChanceAssignments(100),
                            { path: "V.settings.beastSettings.dog.bestiality", value: "on", label: "开启犬类野兽互动" },
                        ],
                        summaryLabel: "全部 14 种野兽性别概率设为 100% 雄性",
                    },
                },
            ],
        },
        {
            id: "yl_d02_beasts_all_female",
            domainId: DOMAIN_ID,
            title: "野兽规则：全部 14 种野兽设为 100% 雌性",
            description: "将全部 14 种野兽及通用野兽配置的雄性概率全部归零（100% 雌性野兽/魔物娘）。",
            kind: "action",
            executionKind: "instant",
            tags: ["野兽规则", "野兽性别", "雌性", "魔物娘"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildBeastMaleChanceAssignments(0),
                        summaryLabel: "全部 14 种野兽性别概率设为 100% 雌性",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_beast_street_dogs",
            domainId: DOMAIN_ID,
            title: "触发场景：街头流浪犬群野兽遭遇",
            description: "通过剧情事件启动器直接触发街头犬群野兽战遭遇，可直观检验当前野兽性别与魔物人规则效果（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["野兽", "犬群", "街头", "战斗", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:street-dogs",
                        mode: "live",
                        label: "街头流浪犬群遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d02_trigger_farm_hitchhike_pair",
            domainId: DOMAIN_ID,
            title: "触发场景：农场公路双人搭便车（后座乘客成就入口）",
            description: "备妥淫乱度与肛门开关前置后，池内点播进入农场公路双人搭便车事件（对应 Rear Passenger 成就路线，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["搭便车", "农场公路", "后座乘客", "成就", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.promiscuity", value: 100, label: "淫乱度" },
                            { path: "V.settings.analEnabled", value: true, label: "开启肛门内容开关" },
                        ],
                        summaryLabel: "备妥后座乘客路线前置条件",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:hitchhike:hitchike-4",
                        mode: "live",
                        label: "农场公路双人搭便车",
                    },
                },
            ],
        },

        // =====================================================================
        // 7. 状态监控 (State Watchers)
        // =====================================================================
        {
            id: "yl_d02_watcher_combat_enemy_health",
            domainId: DOMAIN_ID,
            title: "战斗敌方生命值监控",
            description: "钉选在左侧状态栏实时读取当前敌方生命值（$enemyhealth），便于精准掌控击倒脱战节奏。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "战斗", "敌方生命", "战况"],
            recommended: true,
            metric: { metricId: "custom_path", params: { path: "V.enemyhealth" } },
        },
        {
            id: "yl_d02_watcher_combat_enemy_arousal",
            domainId: DOMAIN_ID,
            title: "战斗敌方兴奋度监控",
            description: "实时读取当前敌方兴奋度（$enemyarousal），预判高潮/射精结算临界点。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "战斗", "敌方兴奋", "高潮"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.enemyarousal" } },
        },
        {
            id: "yl_d02_watcher_exhibitionism",
            domainId: DOMAIN_ID,
            title: "露出癖等级数值监控",
            description: "实时观察角色露出癖数值（$exhibitionism，0–100），方便规划裸奔挑战与态度解锁。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "露出癖", "暴露狂", "淫欲"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.exhibitionism" } },
        },
        {
            id: "yl_d02_watcher_submissive",
            domainId: DOMAIN_ID,
            title: "顺从/反抗倾向监控",
            description: "实时读取顺从度数值（$submissive，0=极致反抗，1000=中立，2000=极致顺从），掌控言谈与战斗动作解锁。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "顺从", "反抗", "态度"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.submissive" } },
        },
        {
            id: "yl_d02_watcher_allure",
            domainId: DOMAIN_ID,
            title: "当前魅惑 / 吸引力监控",
            description: "实时显示当前角色魅惑/吸引力数值（$allure），便于评估街头遇袭风险或冲刺迷人成就。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "魅惑", "吸引力", "遇袭"],
            recommended: false,
            metric: { metricId: "allure", params: {} },
        },

        // =====================================================================
        // 8. 自动守护 (Auto-Guards — 仅允许即时声明式动作，沙盒试玩期间自动暂停)
        // =====================================================================
        {
            id: "yl_d02_guard_combat_choke_pain_rescue",
            domainId: DOMAIN_ID,
            title: "窒息与剧痛自动战斗急救守护",
            description: "每次过场检查：当氧气 <= 300 或疼痛 >= 100 时自动补满氧气、清零疼痛并解除窒息状态，避免战斗中失能或昏迷。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "战斗", "窒息", "氧气", "止痛"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "oxygen", params: {}, op: "<=", value: 300 },
                { metricId: "pain", params: {}, op: ">=", value: 100 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                { blockId: "core_set_stat", params: { stat: "pain", mode: "set", value: 0 } },
                { blockId: "set_var", params: { path: "V.suffocating", value: 0, label: "窒息状态" } },
            ],
        },
        {
            id: "yl_d02_guard_vore_auto_escape",
            domainId: DOMAIN_ID,
            title: "软吞噬深陷自动脱困守护",
            description: "每次过场检查：当软吞噬深度阶段 $vorestage >= 4（肩部以上被吞入）时自动重置吞噬阶段与胃部计数，防止被完全吞咽昏厥。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "软吞噬", "Vore", "防昏厥"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.vorestage" }, op: ">=", value: 4 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.vorestage", value: 0, label: "吞噬阶段" },
                            { path: "V.vorestomach", value: 0, label: "胃部滞留计数" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                        ],
                        summaryLabel: "自动脱离深层软吞噬",
                    },
                },
            ],
        },
        {
            id: "yl_d02_guard_machine_auto_shutdown",
            domainId: DOMAIN_ID,
            title: "性爱机器高压过载自动停机守护",
            description: "每次过场检查：当处于性爱机器战（$machine.number >= 1）且压力 >= 7000 时，自动令机器停机并清零压力。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "性爱机器", "停机", "减压"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.machine.number" }, op: ">=", value: 1 },
                { metricId: "stress", params: {}, op: ">=", value: 7000 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.machine.number", value: 0, label: "活跃机器数" },
                            { path: "V.machine.speed", value: 0, label: "机器转速" },
                            { path: "V.finish", value: 1, label: "结束标记" },
                        ],
                        summaryLabel: "高压触发性爱机器自动停机",
                    },
                },
                { blockId: "core_set_stat", params: { stat: "stress", mode: "set", value: 0 } },
            ],
        },
        {
            id: "yl_d02_guard_school_delinquency_clear",
            domainId: DOMAIN_ID,
            title: "每日校园违纪与留堂自动清零守护",
            description: "每日检查：当校园违纪度 >= 100 或留堂值 >= 1 时自动清零违纪与留堂，避免因校服/风纪问题触发校方惩罚。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "校园", "校服风纪", "违纪", "留堂"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "rep_school", params: { stat: "delinquency" }, op: ">=", value: 100 },
                { metricId: "rep_school", params: { stat: "detention" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.delinquency", value: 0, label: "校园违纪度" },
                            { path: "V.detention", value: 0, label: "校园留堂值" },
                        ],
                        summaryLabel: "自动清零校园违纪与留堂记录",
                    },
                },
            ],
        },
    ]);

    return {
        domainId: DOMAIN_ID,
        presets,
    };
});
