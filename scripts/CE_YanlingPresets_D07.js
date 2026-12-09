/**
 * Deep Gameplay Presets — Domain D07:
 * 城镇基建、孤儿院、社区设施、巴布街公寓与 9 大声望
 *
 * All variable paths, numeric boundaries, project stages, regional reputation
 * keys, 13 global fame keys, passages, and Story Catalog eventIds are verified
 * verbatim against Degrees of Lewdity 0.5.13.8 source.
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
            const ns = ".CEYanlingPresets_D07";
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

    const DOMAIN_ID = "D07";

    // Canonical 5 Quinn Town Hall public works project keys (loc-town-hall/main.twee)
    const TOWN_PROJECT_DEFS = Object.freeze([
        { key: "bridge", label: "巴布街运河桥" },
        { key: "road", label: "森林湖畔公路与公交线" },
        { key: "diving", label: "湖畔考古外勤站" },
        { key: "thicket", label: "住宅区整修树林" },
        { key: "green", label: "校园后方学生绿地" },
    ]);

    // Canonical 7 negative + 5 positive + pimp = 13 global $fame keys (base-system/fame.twee & cheats.twee)
    const NEGATIVE_FAME_KEYS = Object.freeze([
        { key: "sex", label: "性爱名声" },
        { key: "prostitution", label: "卖淫名声" },
        { key: "rape", label: "受侵名声" },
        { key: "bestiality", label: "兽交名声" },
        { key: "exhibitionism", label: "暴露名声" },
        { key: "pregnancy", label: "怀孕名声" },
        { key: "impreg", label: "致孕名声" },
    ]);

    const POSITIVE_FAME_KEYS = Object.freeze([
        { key: "scrap", label: "格斗名声" },
        { key: "good", label: "善良名声" },
        { key: "business", label: "商业名声" },
        { key: "social", label: "社交名声" },
        { key: "model", label: "模特名声" },
    ]);

    const ALL_13_FAME_KEYS = Object.freeze([
        ...NEGATIVE_FAME_KEYS,
        ...POSITIVE_FAME_KEYS,
        { key: "pimp", label: "皮条名声" },
    ]);

    function buildTownProjectAssignments(stage, stageText) {
        return TOWN_PROJECT_DEFS.map(p => ({
            path: `V.town_projects.${p.key}`,
            value: stage,
            label: p.label,
            valueLabel: stageText,
        }));
    }

    function buildNegativeFameClearAssignments() {
        return [
            ...NEGATIVE_FAME_KEYS.map(f => ({
                path: `V.fame.${f.key}`,
                value: 0,
                label: f.label,
                valueLabel: "0",
            })),
            { path: "V.fame.pimp", value: 0, label: "皮条名声", valueLabel: "0" },
            { path: "V.internet.photos", value: [], label: "网络流传照片记录", valueLabel: "清空" },
            { path: "V.internet.videos", value: [], label: "网络流传视频记录", valueLabel: "清空" },
        ];
    }

    function buildPositiveFameMaxAssignments(targetVal) {
        return POSITIVE_FAME_KEYS.map(f => ({
            path: `V.fame.${f.key}`,
            value: targetVal,
            label: f.label,
            valueLabel: String(targetVal),
        }));
    }

    // Safe dot-path assignments for Farm reputation (initializes milking/build_finished to keep time.js:821 crash-free!)
    function buildFarmRepSafeAssignments() {
        return [
            { path: "V.farm.beasts.horses", value: 30, label: "农场马匹敬意", valueLabel: "30" },
            { path: "V.farm.beasts.pigs", value: 30, label: "农场猪群敬意", valueLabel: "30" },
            { path: "V.farm.beasts.cattle", value: 30, label: "农场牛群敬意", valueLabel: "30" },
            { path: "V.farm.beasts.dogs", value: 30, label: "农场猎犬敬意", valueLabel: "30" },
            { path: "V.farm.aggro", value: 0, label: "雷米农场侵扰度", valueLabel: "0" },
            { path: "V.farm.milking.caught", value: false, label: "农场挤奶抓包标记" },
            { path: "V.farm.milking.alexNightEvent", value: false, label: "农场夜访标记" },
            { path: "V.farm.milking.catchChance", value: 0, label: "农场挤奶暴露率" },
            { path: "V.farm.milking.dayMilking", value: false, label: "农场日间挤奶标记" },
            { path: "V.farm.build_finished", value: [], label: "农场完工队列" },
        ];
    }

    const presets = [
        // ============================================================
        // 1. 市政厅 Quinn 5 大公共工程与镇长秘密 (Town Hall & Quinn's 5 Projects)
        // ============================================================
        {
            id: "yl_d07_town_projects_complete_all",
            domainId: DOMAIN_ID,
            title: "市政厅 5 大公共工程一键竣工激活（桥/林道/考古站/树林/绿地）",
            description: "将 Quinn 5 大市政工程（运河桥、森林公路与湖畔公交、湖畔考古外勤站、住宅区树林、校园学生绿地）全部设为阶段 4（已竣工生效）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "市政厅", "公共工程", "运河桥", "湖畔公路", "校园绿地"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildTownProjectAssignments(4, "阶段 4（已竣工）"),
                        summaryLabel: "全部 5 大市政厅公共工程设为阶段 4 竣工激活",
                    },
                },
            ],
        },
        {
            id: "yl_d07_town_projects_ready_for_feats",
            domainId: DOMAIN_ID,
            title: "市政厅 5 大工程备妥验收（阶段 3 · 访问即领全部 5 项工程成就）",
            description: "将 5 大工程设为阶段 3（已拨款待验收）：依次访问巴布街、森林、湖畔、住宅小巷与学校前院即可播放竣工剧情并解锁全部 5 项成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["市政厅", "成就", "Bridging the Past", "Safe Trail", "Field Work", "Concrete Woodland", "School Green"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildTownProjectAssignments(3, "阶段 3（待验收领成就）"),
                        summaryLabel: "全部 5 大市政工程设为阶段 3 待验收（访问即触发竣工成就）",
                    },
                },
            ],
        },
        {
            id: "yl_d07_town_projects_propose_fund",
            domainId: DOMAIN_ID,
            title: "市政厅 5 大工程提案解锁 + £80,000 全额工程经费备齐",
            description: "将 5 大市政工程全部设为阶段 2（市政厅前台可见洽谈选项），同时补充全部 5 项工程所需资金总和 £80,000（£10k+£15k+£30k+£5k+£20k）。",
            kind: "action",
            executionKind: "instant",
            tags: ["市政厅", "提案", "资金", "奎因", "公共工程"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildTownProjectAssignments(2, "阶段 2（可洽谈立项）"),
                        summaryLabel: "解锁市政厅全部 5 项公共工程立项对话",
                    },
                },
                { blockId: "economy_money", params: { mode: "add", pounds: 80000 } },
            ],
        },

        // ============================================================
        // 2. 孤儿院希望/反叛、阁楼/病房/温泉温室与贝利房租周期 (Orphanage & Bailey Rent)
        // ============================================================
        {
            id: "yl_d07_orphanage_hope_reb_max",
            domainId: DOMAIN_ID,
            title: "孤儿院希望与反抗拉满（50 / 50 · 清零离家失踪计时）",
            description: "将孤儿院区域声望希望度（$orphan_hope）与反抗度（$orphan_reb）双双拉满至上限 50，并清零离家失踪小时数（$hoursGoneFromHome，旧版 $home_gone）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "孤儿院", "区域声望", "希望", "反抗", "home_gone"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.orphan_hope", value: 50, label: "孤儿院希望度", valueLabel: "50 / 50" },
                            { path: "V.orphan_reb", value: 50, label: "孤儿院反抗度", valueLabel: "50 / 50" },
                            { path: "V.hoursGoneFromHome", value: 0, label: "离家失踪小时数", valueLabel: "0 小时" },
                        ],
                        summaryLabel: "孤儿院希望/反抗拉满 50 并清零离家失踪计时",
                    },
                },
            ],
        },
        {
            id: "yl_d07_orphanage_facilities_unlock_all",
            domainId: DOMAIN_ID,
            title: "孤儿院全设施竣工（阁楼 6 升级 + 病房 + 梅森温泉 + 温室）",
            description: "一键解锁秘密阁楼及全部 6 项升级（化学喷雾室/秘密厨房含土豆食材/读书角/满配飘窗/咖啡壶/花园古井）、幼儿病房、梅森花园温泉与艾利克斯四季温室。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "孤儿院", "阁楼", "幼儿病房", "梅森温泉", "温室", "花园"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.loft_known", value: 1, label: "秘密阁楼入口", valueLabel: "已解锁" },
                            { path: "V.loft_upgrade", value: 6, label: "阁楼已升级项目数", valueLabel: "6 项" },
                            { path: "V.loft_kylar", value: 1, label: "阁楼化学喷雾实验室", valueLabel: "已建" },
                            { path: "V.loft_river", value: 1, label: "阁楼秘密厨房", valueLabel: "已建" },
                            { path: "V.loftIngredients.potato", value: 5, label: "秘密厨房土豆库存", valueLabel: "5 份" },
                            { path: "V.loft_doren", value: 1, label: "阁楼读书角", valueLabel: "已建" },
                            { path: "V.loft_gh", value: 3, label: "阁楼飘窗（含靠垫风铃）", valueLabel: "Lv.3" },
                            { path: "V.loft_sam", value: 1, label: "阁楼咖啡壶", valueLabel: "已建" },
                            { path: "V.loft_wren", value: 2, label: "花园古井秘道", valueLabel: "已发现" },
                            { path: "V.loft_spray", value: 0, label: "阁楼今日喷雾补给", valueLabel: "可领取" },
                            { path: "V.ward_unlocked", value: 1, label: "孤儿院幼儿病房", valueLabel: "已解锁" },
                            { path: "V.mason_pond", value: 5, label: "梅森花园温泉池", valueLabel: "已竣工 (5)" },
                            { path: "V.mason_pond_timer", value: 0, label: "温泉剩余工期", valueLabel: "0 天" },
                            { path: "V.alex_greenhouse", value: 3, label: "艾利克斯花园温室", valueLabel: "已竣工 (3)" },
                            { path: "V.alex_greenhouse_timer", value: 0, label: "温室剩余工期", valueLabel: "0 天" },
                        ],
                        summaryLabel: "竣工孤儿院阁楼全 6 设施、幼儿病房、梅森温泉与四季温室",
                    },
                },
            ],
        },
        {
            id: "yl_d07_bailey_rent_peace",
            domainId: DOMAIN_ID,
            title: "贝利房租周期免忧（清零本期房租 + 延长 7 天 + 平息打手）",
            description: "清零本期贝利房租、将交租期限重置为 7 天，并清除拒付次数、连胜记恨、没收丢失提醒与打手怒火，防止公交与街头遭贝利打手埋伏。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "贝利", "房租", "打手", "孤儿院", "免追讨"],
            steps: [
                { blockId: "economy_bailey_rent", params: { mode: "clear_rent" } },
                { blockId: "economy_bailey_rent", params: { mode: "set_days", amount: 7 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.baileyRefusedToPay", value: 0, label: "贝利拒付次数", valueLabel: "0" },
                            { path: "V.baileydefeatedchain", value: 0, label: "贝利连败计数", valueLabel: "0" },
                            { path: "V.rentThug.anger", value: 0, label: "打手怒火等级", valueLabel: "0" },
                            { path: "V.rentThug.angerCountdown", value: 0, label: "打手怒火倒计时", valueLabel: "0" },
                            { path: "V.rentThug.traps", value: [], label: "清空全城打手埋伏陷阱", valueLabel: "清空" },
                            { path: "V.bailey_confiscation_lost", value: 0, label: "没收典当提示", valueLabel: "清除" },
                            { path: "V.hoursGoneFromHome", value: 0, label: "离家小时数", valueLabel: "0" },
                        ],
                        summaryLabel: "平息贝利打手怒火并重置拒付与离家记录",
                    },
                },
            ],
        },

        // ============================================================
        // 3. 巴布街公寓与隐藏模块准备 (Barb Street Flats, Canal, Hookah & Landlords)
        // ============================================================
        {
            id: "yl_d07_flats_unlock_work_and_hookah",
            domainId: DOMAIN_ID,
            title: "巴布街公寓全解锁（入户打工/擦窗/管理员 + 继承水烟馆满仓）",
            description: "解锁巴布街公寓清洁工与擦窗工、房东管理员办公室、通风管道秘密，归零干涸运河打手敌意，并直接继承翻新完成的水烟馆（50 烟液 + 冰箱 5 只潜伏者）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "巴布街公寓", "水烟馆", "运河", "入户打工", "管理员"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.flats_progress", value: 2, label: "公寓入户清洁进度", valueLabel: "Lv.2" },
                            { path: "V.flats_window_init", value: 2, label: "公寓擦窗工解锁", valueLabel: "已解锁" },
                            { path: "V.flats_superintendent", value: 1, label: "房东管理员办公室", valueLabel: "已开启" },
                            { path: "V.flats_vents_init", value: 1, label: "公寓通风管道探索", valueLabel: "已解锁" },
                            { path: "V.flats_canal", value: 0, label: "运河打手不耐烦度", valueLabel: "0（安全）" },
                            { path: "V.hookah_state", value: 3, label: "水烟馆继承阶段", valueLabel: "阶段 3（归属经营）" },
                            { path: "V.hookah.juice", value: 50, label: "水烟馆烟液储量", valueLabel: "50 次" },
                            { path: "V.hookah.lurkers", value: 5, label: "冰箱潜伏者数量", valueLabel: "5 只（满）" },
                            { path: "V.daily.hookah", value: 0, label: "今日水烟限制", valueLabel: "已重置" },
                        ],
                        summaryLabel: "全解锁巴布街公寓打工/通风管与继承水烟馆满库存",
                    },
                },
            ],
        },
        {
            id: "yl_d07_flats_hookah_ready_clean",
            domainId: DOMAIN_ID,
            title: "水烟馆继承清理与镇长秘密前置（阶段 2 + 意识 500 · Hookah Master）",
            description: "将水烟馆设为阶段 2（刚继承待清理状态）、镇长秘密线推进至阶段 2、意识拉至 500 并备满水烟原料，可完整体验水烟馆清理与市政厅秘密剧情。",
            kind: "action",
            executionKind: "instant",
            tags: ["巴布街公寓", "水烟馆", "Hookah Master", "镇长秘密", "触手异界"],
            steps: [
                { blockId: "core_set_stat", params: { stat: "awareness", mode: "set", value: 500 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.hookah_state", value: 2, label: "水烟馆继承阶段", valueLabel: "阶段 2（待清理）" },
                            { path: "V.hookah_plot", value: 2, label: "镇长秘密线索进度", valueLabel: "阶段 2（可触发）" },
                            { path: "V.hookah.juice", value: 50, label: "水烟馆烟液储量", valueLabel: "50 次" },
                            { path: "V.hookah.lurkers", value: 5, label: "冰箱潜伏者数量", valueLabel: "5 只" },
                        ],
                        summaryLabel: "备妥水烟馆继承清理与镇长秘密电脑线索",
                    },
                },
            ],
        },

        // ============================================================
        // 4. 社区设施、公园、市场咖啡馆与高街斗殴前置 (Community Facilities & Street Prep)
        // ============================================================
        {
            id: "yl_d07_community_prep_all",
            domainId: DOMAIN_ID,
            title: "社区设施、公园、海滩热气球与咖啡馆扩建整备",
            description: "解锁狼街施粥所、开启海滩热气球摊、备妥公园科学地衣调查、清零公园裸奔追踪恶名、解除高街警方严打并清零海风咖啡馆扩建剩余工期。",
            kind: "action",
            executionKind: "instant",
            tags: ["社区设施", "施粥所", "公园", "热气球", "咖啡馆", "科学地衣"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.soup_kitchen_known", value: 1, label: "狼街施粥所知晓标记", valueLabel: "已解锁" },
                            { path: "V.park_fame", value: 0, label: "公园夜跑追踪恶名", valueLabel: "0" },
                            { path: "V.park_run_seen_by", value: [], label: "公园夜跑目击者列表", valueLabel: "清空" },
                            { path: "V.sciencelichenknown", value: 1, label: "科学地衣任务线索", valueLabel: "已知" },
                            { path: "V.sciencelichenpark", value: 0, label: "公园地衣采集标记", valueLabel: "待采集" },
                            { path: "V.balloonStand.open", value: true, label: "海滩热气球摊营业状态", valueLabel: "开放" },
                            { path: "V.weekly.policeHigh", value: false, label: "高街斗殴警方严打", valueLabel: "解除" },
                            { path: "V.chef_rework", value: 0, label: "海风咖啡馆扩建工期", valueLabel: "0 天（完工）" },
                        ],
                        summaryLabel: "整备施粥所、热气球摊、公园地衣与海风咖啡馆完工状态",
                    },
                },
            ],
        },
        {
            id: "yl_d07_high_street_brawl_prep",
            domainId: DOMAIN_ID,
            title: "高街街头斗殴成就备妥（满体格 15000 + 重置警力 · A Thunderous Response）",
            description: "清除本周高街警方严打冷却并拉满体格至 15000，确保在高街裸奔奶油事件中轻松加入斗殴获胜并解锁「A Thunderous Response」成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["高街", "街头斗殴", "成就", "A Thunderous Response", "街道"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weekly.policeHigh", value: false, label: "本周高街严打标记", valueLabel: "解除" },
                            { path: "V.physique", value: 15000, label: "体格（斗殴检定）", valueLabel: "15000" },
                            { path: "V.daily.ex.high", value: 0, label: "高街露出每日限制", valueLabel: "重置" },
                        ],
                        summaryLabel: "备妥高街街头斗殴成就体格与警力状态",
                    },
                },
            ],
        },
        {
            id: "yl_d07_hospital_friday_rx_prep",
            domainId: DOMAIN_ID,
            title: "医院社区医疗整备（开启哈珀周五预约 + 开放药房配药/寄生摘除）",
            description: "激活医院周五哈珀心理预约（$harper_appointments.enabled = true），清除今日就诊与药房打烊限制，随时可进医院配药或预约寄生摘除。",
            kind: "action",
            executionKind: "instant",
            tags: ["医院", "周五预约", "药房", "寄生摘除", "社区设施"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.harper_appointments.enabled", value: true, label: "哈珀周五预约", valueLabel: "开启" },
                            { path: "V.daily.harperVisit", value: 0, label: "今日就诊限制", valueLabel: "重置" },
                            { path: "V.daily.pharm.closed", value: 0, label: "医院药房营业状态", valueLabel: "营业中" },
                        ],
                        summaryLabel: "开启医院周五预约并保持医院药房开放",
                    },
                },
            ],
        },

        // ============================================================
        // 5. 全镇 13 项名声、网络舆论与全部 9 大区域声望调控 (13 Fames, Internet & All 9 Regional Reputations)
        // ============================================================
        {
            id: "yl_d07_fame_shining_reputation",
            domainId: DOMAIN_ID,
            title: "「闪耀声誉」黄金配比（5 项正面名声 2000 + 7 项负面名声与网络清零）",
            description: "按 feats.js 精确条件将格斗/善良/商业/社交/模特 5 项正面名声拉满 2000，清零全部 7 项负面名声与皮条名声并删除网络照片视频，直接达成 Shining Reputation。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "声望", "名声", "闪耀声誉", "Shining Reputation", "洗白", "网络"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...buildPositiveFameMaxAssignments(2000),
                            ...buildNegativeFameClearAssignments(),
                        ],
                        summaryLabel: "5 项正面名声拉满 2000，7 项负面名声与网络黑料全部清零",
                    },
                },
            ],
        },
        {
            id: "yl_d07_fame_clear_negative_and_internet",
            domainId: DOMAIN_ID,
            title: "一键洗白全部 7 项负面名声与网络流传照/视频",
            description: "清零性爱、卖淫、受侵、兽交、暴露、怀孕、致孕与皮条名声（$fame.*），并清空 $internet.photos 与 $internet.videos 记录，保留正面名声不变。",
            kind: "action",
            executionKind: "instant",
            tags: ["名声", "洗白", "负面名声", "网络", "舆论"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildNegativeFameClearAssignments(),
                        summaryLabel: "清零 7 项负面名声、皮条名声与全部网络照片/视频",
                    },
                },
            ],
        },
        {
            id: "yl_d07_fame_all_boost_debug",
            domainId: DOMAIN_ID,
            title: "全镇 13 项名声集体拉升（+1000 · 对应调试 All Fame Up）",
            description: "复刻调试菜单 All Fame Up，将全部 13 项全局名声（7 项负面 + 5 项正面 + 皮条）统一增加 1000（安全钳制 0–2000），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["名声", "调试", "All Fame Up", "13项名声"],
            steps: ALL_13_FAME_KEYS.map(f => ({
                blockId: "adjust_var",
                params: {
                    path: `V.fame.${f.key}`,
                    delta: 1000,
                    min: 0,
                    max: 2000,
                    label: f.label,
                },
            })),
        },
        {
            id: "yl_d07_fame_sex_max_debug",
            domainId: DOMAIN_ID,
            title: "性爱名声瞬间拉满至 2000（对应调试 Fame Sex Up）",
            description: "复刻调试菜单 Fame Sex Up，将 $fame.sex 直接设为上限 2000，便于触发高知名度特殊对话与测试，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["名声", "性爱名声", "调试", "Fame Sex Up"],
            steps: [
                { blockId: "set_var", params: { path: "V.fame.sex", value: 2000, label: "性爱名声 ($fame.sex)", valueLabel: "2000 / 2000" } },
            ],
        },
        {
            id: "yl_d07_rep_all_9_regions_max",
            domainId: DOMAIN_ID,
            title: "全部 9 大区域声望一键友好拉满（农场/狼群/校园/疯人院/监狱/码头/海盗/收容所/孤儿院）",
            description: "安全拉满 DoL 0.5.13.8 全部 9 大区域声望：农场牲畜30/雷米0、狼群满信任和谐、校园人气400/零违纪传闻、疯人院乖巧100/怀疑0、监狱满好感、码头100、海盗大副100、收容所100、孤儿院50/50。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "9大区域声望", "农场", "狼群", "校园", "疯人院", "监狱", "码头", "海盗", "收容所", "孤儿院"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            // ① 农场 (Farm) — safely initializes milking & build_finished for time.js compatibility
                            ...buildFarmRepSafeAssignments(),
                            // ② 狼群 (Wolf Pack)
                            { path: "V.wolfpacktrust", value: 30, label: "狼群信任", valueLabel: "30 / 30" },
                            { path: "V.wolfpackfear", value: 30, label: "狼群畏惧", valueLabel: "30 / 30" },
                            { path: "V.wolfpackharmony", value: 20, label: "狼群和谐度", valueLabel: "20 / 20" },
                            { path: "V.wolfpackferocity", value: 20, label: "狼群凶猛度", valueLabel: "20 / 20" },
                            // ③ 校园 (School)
                            { path: "V.cool", value: 400, label: "校园人气", valueLabel: "400" },
                            { path: "V.delinquency", value: 0, label: "校园违纪度", valueLabel: "0" },
                            { path: "V.detention", value: 0, label: "校园留堂值", valueLabel: "0" },
                            { path: "V.schoolrep.crossdress", value: 0, label: "校园异装传闻", valueLabel: "0 / 5" },
                            { path: "V.schoolrep.herm", value: 0, label: "校园双性传闻", valueLabel: "0 / 5" },
                            // ④ 疯人院 (Asylum)
                            { path: "V.asylumstatus", value: 100, label: "疯人院乖巧评估", valueLabel: "100" },
                            { path: "V.asylumsuspicion", value: 0, label: "疯人院怀疑度", valueLabel: "0" },
                            // ⑤ 监狱 (Prison)
                            { path: "V.prison.guards", value: 100, label: "监狱狱警好感", valueLabel: "100" },
                            { path: "V.prison.inmates", value: 100, label: "监狱囚犯声望", valueLabel: "100" },
                            { path: "V.prison.hope", value: 100, label: "监狱希望", valueLabel: "100" },
                            { path: "V.prison.reb", value: 0, label: "监狱反抗", valueLabel: "0" },
                            { path: "V.prison.attention", value: 0, label: "监狱注目度", valueLabel: "0" },
                            // ⑥ 码头 (Docks)
                            { path: "V.docks.status", value: 100, label: "码头工友声望", valueLabel: "100" },
                            // ⑦ 海盗船 (Pirates)
                            { path: "V.pirate_status", value: 100, label: "海盗船员声望", valueLabel: "100" },
                            { path: "V.pirate_rank", value: 1, label: "海盗阶位", valueLabel: "1（大副 Mate）" },
                            // ⑧ 流浪狗收容所 (Pound)
                            { path: "V.pound.status", value: 100, label: "收容所犬群地位", valueLabel: "100" },
                            { path: "V.pound.sneak", value: 0, label: "收容所潜入计数", valueLabel: "0" },
                            { path: "V.pound.tasks", value: [], label: "收容所今日任务", valueLabel: "初始化" },
                            { path: "V.stray_happiness", value: 100, label: "流浪狗满足度", valueLabel: "100" },
                            // ⑨ 孤儿院 (Orphanage)
                            { path: "V.orphan_hope", value: 50, label: "孤儿院希望度", valueLabel: "50 / 50" },
                            { path: "V.orphan_reb", value: 50, label: "孤儿院反抗度", valueLabel: "50 / 50" },
                        ],
                        summaryLabel: "一键拉满 DoL 全部 9 大区域声望并清零负面怀疑/违纪/侵扰",
                    },
                },
            ],
        },
        {
            id: "yl_d07_rep_town_civic_max",
            domainId: DOMAIN_ID,
            title: "城镇 4 大社区声望友好拉满（校园/码头/收容所/孤儿院）",
            description: "定向拉满城镇日常高频区域声望：校园满人气零违纪零流言、码头工友 100、收容所犬群与满足度 100、孤儿院希望/反抗 50。",
            kind: "action",
            executionKind: "instant",
            tags: ["9大区域声望", "校园", "码头", "收容所", "孤儿院", "城镇声望"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cool", value: 400, label: "校园人气", valueLabel: "400" },
                            { path: "V.delinquency", value: 0, label: "校园违纪度", valueLabel: "0" },
                            { path: "V.detention", value: 0, label: "校园留堂值", valueLabel: "0" },
                            { path: "V.schoolrep.crossdress", value: 0, label: "校园异装传闻", valueLabel: "0" },
                            { path: "V.schoolrep.herm", value: 0, label: "校园双性传闻", valueLabel: "0" },
                            { path: "V.docks.status", value: 100, label: "码头工友声望", valueLabel: "100" },
                            { path: "V.pound.status", value: 100, label: "收容所犬群地位", valueLabel: "100" },
                            { path: "V.pound.sneak", value: 0, label: "收容所潜入计数", valueLabel: "0" },
                            { path: "V.pound.tasks", value: [], label: "收容所任务列表", valueLabel: "初始化" },
                            { path: "V.stray_happiness", value: 100, label: "流浪狗满足度", valueLabel: "100" },
                            { path: "V.orphan_hope", value: 50, label: "孤儿院希望度", valueLabel: "50 / 50" },
                            { path: "V.orphan_reb", value: 50, label: "孤儿院反抗度", valueLabel: "50 / 50" },
                        ],
                        summaryLabel: "拉满校园、码头、收容所与孤儿院 4 大城镇区域声望",
                    },
                },
            ],
        },
        {
            id: "yl_d07_rep_outskirts_captivity_max",
            domainId: DOMAIN_ID,
            title: "郊外与囚禁 5 大区域声望拉满（农场/狼群/疯人院/监狱/海盗船）",
            description: "定向拉满农场四牲畜敬意与清零雷米侵扰、狼群满信任和谐、疯人院高乖巧零怀疑、监狱满好感低注目、海盗船大副阶位与满声望。",
            kind: "action",
            executionKind: "instant",
            tags: ["9大区域声望", "农场", "狼群", "疯人院", "监狱", "海盗船"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...buildFarmRepSafeAssignments(),
                            { path: "V.wolfpacktrust", value: 30, label: "狼群信任", valueLabel: "30" },
                            { path: "V.wolfpackfear", value: 30, label: "狼群畏惧", valueLabel: "30" },
                            { path: "V.wolfpackharmony", value: 20, label: "狼群和谐度", valueLabel: "20" },
                            { path: "V.wolfpackferocity", value: 20, label: "狼群凶猛度", valueLabel: "20" },
                            { path: "V.asylumstatus", value: 100, label: "疯人院乖巧评估", valueLabel: "100" },
                            { path: "V.asylumsuspicion", value: 0, label: "疯人院怀疑度", valueLabel: "0" },
                            { path: "V.prison.guards", value: 100, label: "监狱狱警好感", valueLabel: "100" },
                            { path: "V.prison.inmates", value: 100, label: "监狱囚犯声望", valueLabel: "100" },
                            { path: "V.prison.hope", value: 100, label: "监狱希望", valueLabel: "100" },
                            { path: "V.prison.reb", value: 0, label: "监狱反抗", valueLabel: "0" },
                            { path: "V.prison.attention", value: 0, label: "监狱注目度", valueLabel: "0" },
                            { path: "V.pirate_status", value: 100, label: "海盗船员声望", valueLabel: "100" },
                            { path: "V.pirate_rank", value: 1, label: "海盗阶位", valueLabel: "1（大副 Mate）" },
                        ],
                        summaryLabel: "拉满农场、狼群、疯人院、监狱与海盗船 5 大区域声望",
                    },
                },
            ],
        },

        // ============================================================
        // 6. 场景直达预设 (Scene-Jump Presets — Verified Verbatim!)
        // ============================================================
        {
            id: "yl_d07_scene_town_hall",
            domainId: DOMAIN_ID,
            title: "直达市政厅大厅（Quinn 镇长线 / 公共工程洽谈）",
            description: "通过剧情事件启动器直接进入市政厅大厅（Town Hall），可排队与奎因洽谈全部 5 项城镇公共工程（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["市政厅", "奎因", "公共工程", "Town Hall", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:town-hall",
                        mode: "live",
                        label: "市政厅大厅",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_town_hall_mayor_secret",
            domainId: DOMAIN_ID,
            title: "触发镇长 Quinn 办公室电脑秘密剧情（Sins of the Past）",
            description: "设置水烟馆梦境镇长线索（$hookah_plot = 3）后直接进入镇长办公室电脑调查流程，完整揭露 Quinn 与 Bailey 密信并解锁 Sins of the Past 成就。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["市政厅", "镇长秘密", "奎因", "电脑", "Sins of the Past", "场景跳转"],
            steps: [
                { blockId: "set_var", params: { path: "V.hookah_plot", value: 3, label: "镇长秘密线索", valueLabel: "阶段 3" } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Town Hall Computer",
                        label: "镇长办公室秘密电脑",
                        preSetup: {
                            endCombat: true,
                            location: "townhall",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_orphanage_loft",
            domainId: DOMAIN_ID,
            title: "直达孤儿院秘密阁楼（喷雾室 / 厨房 / 读书角 / 飘窗 / 咖啡壶）",
            description: "确保秘密阁楼已解锁并直接进入 Orphanage Loft，可免费补充防狼喷雾、烹饪、阅读、观林唱歌与冲咖啡（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["孤儿院", "阁楼", "秘密厨房", "读书角", "飘窗", "场景跳转"],
            steps: [
                { blockId: "set_var", params: { path: "V.loft_known", value: 1, label: "秘密阁楼入口", valueLabel: "已解锁" } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Orphanage Loft",
                        label: "孤儿院秘密阁楼",
                        preSetup: {
                            endCombat: true,
                            location: "home",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_orphanage_ward",
            domainId: DOMAIN_ID,
            title: "直达孤儿院幼儿病房（Orphanage Ward · 免打手拦门）",
            description: "解锁幼儿病房并暂时清除贝利拦门标记，直接进入 Orphanage Ward 探望育儿室与儿童病房（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["孤儿院", "幼儿病房", "育儿", "Orphanage Ward", "场景跳转"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.ward_unlocked", value: 1, label: "幼儿病房解锁", valueLabel: "已解锁" },
                            { path: "V.baileyRefusedToPay", value: 0, label: "贝利拒付次数", valueLabel: "0" },
                            { path: "V.baileydefeatedchain", value: 0, label: "贝利连败计数", valueLabel: "0" },
                        ],
                        summaryLabel: "解锁幼儿病房并解除打手拦门",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Orphanage Ward",
                        label: "孤儿院幼儿病房",
                        preSetup: {
                            endCombat: true,
                            location: "home",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_orphanage_garden",
            domainId: DOMAIN_ID,
            title: "直达孤儿院后花园（温泉 / 温室 / 花坛 / 古井）",
            description: "通过剧情事件启动器直接进入孤儿院后花园（Garden），可访问梅森温泉、艾利克斯四季温室、花坛种植与古井（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["孤儿院", "后花园", "温泉", "温室", "古井", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:garden",
                        mode: "live",
                        label: "孤儿院后花园",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_bailey_reclaim_confiscated",
            domainId: DOMAIN_ID,
            title: "零元赎回贝利没收品并清账（Bailey Rent Reclaim）",
            description: "先将本期房租与育儿附加费清零，再直接执行官方 Bailey Rent Reclaim 流程，触发 baileyConfiscationRestore 免费取回全部被没收衣物与家具。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["孤儿院", "贝利", "没收品赎回", "房租", "场景跳转"],
            steps: [
                { blockId: "economy_bailey_rent", params: { mode: "clear_rent" } },
                { blockId: "set_var", params: { path: "V.babyRent", value: 0, label: "育儿附加房租", valueLabel: "£0" } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Bailey Rent Reclaim",
                        label: "贝利没收品赎回",
                        preSetup: {
                            endCombat: true,
                            location: "home",
                            vars: {
                                "V.bailey_confiscation_lost": 0,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_flats_hub",
            domainId: DOMAIN_ID,
            title: "直达巴布街公寓大厅（入户打工 / 房东管理员 / 夜间潜入 / 水烟馆）",
            description: "安全直达巴布街公寓一楼大厅（Flats），跳过街头随机拦截，直接承接入户清洁/擦窗工、拜访管理员或潜入公寓（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "入户打工", "房东管理员", "Flats", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Flats",
                        label: "巴布街公寓大厅",
                        preSetup: {
                            endCombat: true,
                            location: { location: "flats", outside: 0 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_flats_hookah",
            domainId: DOMAIN_ID,
            title: "直达巴布街水烟馆（继承经营 / 触手异界入口）",
            description: "确保水烟馆处于归属经营状态（阶段 3，满烟液与潜伏者）后通过启动器直达 Flats Hookah（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "水烟馆", "Hookah", "触手异界", "场景跳转"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.hookah_state", value: 3, label: "水烟馆继承阶段", valueLabel: "阶段 3" },
                            { path: "V.hookah.juice", value: 50, label: "水烟液储量", valueLabel: "50" },
                            { path: "V.hookah.lurkers", value: 5, label: "冰箱潜伏者", valueLabel: "5" },
                        ],
                        summaryLabel: "备妥自有水烟馆经营状态",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:flats-hookah",
                        mode: "live",
                        label: "巴布街水烟馆",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_flats_canal",
            domainId: DOMAIN_ID,
            title: "直达巴布街干涸运河通道（Flats Canal）",
            description: "通过剧情事件启动器直接进入巴布街干涸运河通道（Flats Canal），可体验运河过路费与打手剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "运河", "Flats Canal", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:flats-canal",
                        mode: "live",
                        label: "巴布街干涸运河",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_flats_auction",
            domainId: DOMAIN_ID,
            title: "触发巴布街公寓地下拍卖会隐藏剧情（Flats Auction）",
            description: "通过剧情事件启动器直接进入巴布街公寓昏迷后触发的地下蒙面拍卖会隐藏分支（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "拍卖会", "隐藏模块", "Flats Auction", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:flats-auction",
                        mode: "live",
                        label: "巴布街地下拍卖会",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_flats_security_escape",
            domainId: DOMAIN_ID,
            title: "触发巴布街高安保警报室逃脱事件（Flats Sneak · 池内点播）",
            description: "补足非法入侵犯罪证据阈值（≥500）并以池内点播精准命中 Flats Sneak 中的高安保卷闸门警报室 5 分钟倒计时逃脱事件。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "高安保逃脱", "警报室", "池内点播", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Flats Sneak",
                        label: "巴布街高安保警报室逃脱",
                        preSetup: {
                            endCombat: true,
                            location: { location: "flats", outside: 0 },
                            vars: {
                                "V.crime.trespassing.current": 500,
                            },
                        },
                        poolPin: {
                            targetId: "flats_sneak_5",
                            passage: "Flats Sneak",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_park_hub",
            domainId: DOMAIN_ID,
            title: "直达城镇公园（晨跑 / 郁金香 / 罗宾热可可摊 / 科学地衣）",
            description: "安全传送至城镇公园（Park），可晨跑锻炼、采摘郁金香、检查科学地衣或拜访罗宾与山姆（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["公园", "晨跑", "科学地衣", "社区设施", "传送", "场景跳转"],
            steps: [
                { blockId: "teleport_safe_location", params: { passage: "Park" } },
            ],
        },
        {
            id: "yl_d07_scene_soup_kitchen",
            domainId: DOMAIN_ID,
            title: "直达狼街施粥所（River 义工 / 善良名声 / 数学辅导）",
            description: "解锁狼街施粥所入口并直达 Soup Kitchen，可协助里弗分发浓汤赚取善良名声与家政技能（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["施粥所", "社区设施", "狼街", "里弗", "善良名声", "场景跳转"],
            steps: [
                { blockId: "set_var", params: { path: "V.soup_kitchen_known", value: 1, label: "狼街施粥所", valueLabel: "已解锁" } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Soup Kitchen",
                        label: "狼街施粥所",
                        preSetup: {
                            endCombat: true,
                            location: "temple",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_bus_transit",
            domainId: DOMAIN_ID,
            title: "直达全镇公交车乘车点（一键通达 13 街区与森林湖畔）",
            description: "补充 £5 车费并直接登上城镇公交车（Bus），可购票前往全镇 13 条主干道及竣工后的森林湖畔巴士站（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["公交车", "13街区", "交通", "湖畔公交", "场景跳转"],
            steps: [
                { blockId: "economy_money", params: { mode: "add", pounds: 5 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Bus",
                        label: "城镇公交乘车界面",
                        preSetup: {
                            endCombat: true,
                            location: { location: "town", bus: "domus", outside: 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_bus_station",
            domainId: DOMAIN_ID,
            title: "直达公交车站中转枢纽（Bus Station）",
            description: "安全直达收获街旁的公交车站中转枢纽（Bus Station），可接驳工业区小巷、收获街及夜间走私点位（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["公交站", "社区设施", "收获街", "Bus Station", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Bus Station",
                        label: "公交车站枢纽",
                        preSetup: {
                            endCombat: true,
                            location: { location: "town", bus: "harvest", outside: 0 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_beach_balloon_tan",
            domainId: DOMAIN_ID,
            title: "直达海滩热气球摊与日光浴区（Balloon Stand）",
            description: "开放海滩热气球摊并通过剧情事件启动器直接前往 Balloon Stand，体验热气球摊互动与周边海滩晒黑活动（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滩", "热气球", "日光浴", "晒黑", "社区设施", "场景跳转"],
            steps: [
                { blockId: "set_var", params: { path: "V.balloonStand.open", value: true, label: "海滩热气球摊", valueLabel: "开放" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:balloon-stand",
                        mode: "live",
                        label: "海滩热气球摊",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_beach_tanning",
            domainId: DOMAIN_ID,
            title: "直达海滩日光浴晒黑（Tanning）",
            description: "通过剧情事件启动器直接进入海滩日光浴晒黑场景（Tanning），享受海滨减压与肤色晒黑（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滩", "日光浴", "晒黑", "Tanning", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:tanning",
                        mode: "live",
                        label: "海滩日光浴晒黑",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_arcade",
            domainId: DOMAIN_ID,
            title: "直达星鱼街街机厅（Arcade · 社区娱乐与社交）",
            description: "直接进入星鱼街电玩街机厅（Arcade），可体验街机小游戏、社交与凯拉尔约会（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["街机厅", "星鱼街", "社区设施", "Arcade", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Arcade",
                        label: "星鱼街街机厅",
                        preSetup: {
                            endCombat: true,
                            location: "arcade",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_spa",
            domainId: DOMAIN_ID,
            title: "直达多瑙河街水疗温泉馆（Spa · 社区疗养设施）",
            description: "直接进入多瑙河街水疗温泉馆（Spa），可泡温泉大幅减压并承接社区水疗打工（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["水疗馆", "温泉", "多瑙河街", "社区设施", "Spa", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Spa",
                        label: "多瑙河街水疗温泉馆",
                        preSetup: {
                            endCombat: true,
                            location: "spa",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_library_and_museum",
            domainId: DOMAIN_ID,
            title: "直达校园图书馆（School Library · 自习阅读设施）",
            description: "安全直达校园图书馆（School Library），可查阅各科资料、完成科学/数学项目并与悉尼/凯拉尔互动（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["图书馆", "社区设施", "校园", "School Library", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "School Library",
                        label: "校园图书馆",
                        preSetup: {
                            endCombat: true,
                            location: { location: "school", bus: "schoollibrary", outside: 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_museum_and_hospital",
            domainId: DOMAIN_ID,
            title: "直达城镇博物馆（Museum · 温特与社区展览馆）",
            description: "通过剧情事件启动器直接进入牛津街博物馆（Museum），向温特上交古董并查看湖畔考古外勤站进度（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["博物馆", "社区设施", "温特", "Museum", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:museum",
                        mode: "live",
                        label: "城镇博物馆",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_hospital_community",
            domainId: DOMAIN_ID,
            title: "直达医院大厅（药房配药 / 周五预约 / 寄生摘除）",
            description: "通过剧情事件启动器直接进入南丁格尔街医院大厅（Hospital Foyer），一站式办理药房配药、哈珀周五预约与寄生虫摘除。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["医院", "药房", "周五预约", "寄生摘除", "社区设施", "场景跳转"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:hospital-foyer",
                        mode: "live",
                        label: "城镇医院大厅",
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_high_street_hub",
            domainId: DOMAIN_ID,
            title: "直达高街商业中心与 13 条街道枢纽（High Street）",
            description: "安全传送至全镇商业中心高街（High Street），快速通达购物中心、写字楼、公园与全部 13 条主干道（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["高街", "13街区", "商业中心", "传送", "场景跳转"],
            steps: [
                { blockId: "teleport_safe_location", params: { passage: "High Street" } },
            ],
        },
        {
            id: "yl_d07_scene_connudatus_markets",
            domainId: DOMAIN_ID,
            title: "直达康努达图斯街集市与夜生活区（Connudatus Street）",
            description: "安全直达康努达图斯街（Connudatus Street），白天可摆摊与逛农贸集市，夜晚可前往俱乐部与酒吧（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["集市", "市场", "康努达图斯街", "13街区", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Connudatus Street",
                        label: "康努达图斯街集市",
                        preSetup: {
                            endCombat: true,
                            location: { location: "town", bus: "connudatus", outside: 1 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_barb_street_bridge",
            domainId: DOMAIN_ID,
            title: "直达巴布街（跨运河新桥验收 · 警局 · 舞蹈室 · 公寓入口）",
            description: "安全直达巴布街（Barb Street）：若运河桥工程为阶段 3 将立即验收并解锁 Bridging the Past 成就（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街", "运河桥", "3街区民宅", "Bridging the Past", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Barb Street",
                        label: "巴布街",
                        preSetup: {
                            endCombat: true,
                            location: { location: "town", bus: "barb", outside: 1 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_residential_districts",
            domainId: DOMAIN_ID,
            title: "直达宅邸街与住宅区民宅（Domus Street · 3 街区民宅枢纽）",
            description: "安全传送至宅邸街（Domus Street），可敲门承接民宅家务打工、夜间潜入或快速前往多瑙河街与巴布街（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["宅邸街", "3街区民宅", "孤儿院门前", "传送", "场景跳转"],
            steps: [
                { blockId: "teleport_safe_location", params: { passage: "Domus Street" } },
            ],
        },
        {
            id: "yl_d07_scene_danube_mansions",
            domainId: DOMAIN_ID,
            title: "直达多瑙河街富人区豪宅与水疗馆（Danube Street）",
            description: "安全直达多瑙河街（Danube Street），可前往豪宅区敲门打工、拜访水疗馆或探索庄园线（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多瑙河街", "3街区民宅", "豪宅", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Danube Street",
                        label: "多瑙河街豪宅区",
                        preSetup: {
                            endCombat: true,
                            location: { location: "town", bus: "danube", outside: 1 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d07_scene_residential_alleys_thicket",
            domainId: DOMAIN_ID,
            title: "直达住宅区小巷与整修树林（Residential Alleyways · 树林成就验收）",
            description: "安全直达住宅区小巷（Residential Alleyways）：若树林工程为阶段 3 将立即验收并解锁 Concrete Woodland 成就，联通商业/工业/公园四区小巷。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["小巷", "住宅区树林", "Concrete Woodland", "4区小巷", "场景跳转"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Residential Alleyways",
                        label: "住宅区小巷与树林",
                        preSetup: {
                            endCombat: true,
                            location: { location: "alley", bus: "residential", outside: 1 },
                            vars: {
                                "V.eventskip": 1,
                            },
                        },
                    },
                },
            ],
        },

        // ============================================================
        // 7. 状态监控预设 (State Watchers — ALL 9 Regional Reputations + Town/Rent/Fame/Reminders)
        // ============================================================
        {
            id: "yl_d07_watch_rep_farm",
            domainId: DOMAIN_ID,
            title: "区域声望 ①：农场雷米侵扰度监控",
            description: "实时观察农场雷米侵扰度（$farm.aggro，0–100），及时防范农场突袭事件。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "农场", "雷米"],
            metric: { metricId: "rep_farm", params: { stat: "aggro" } },
        },
        {
            id: "yl_d07_watch_rep_wolfpack",
            domainId: DOMAIN_ID,
            title: "区域声望 ②：狼群信任度监控",
            description: "实时观察森林狼群信任度（$wolfpacktrust，0–30），掌握狼穴地位与头狼路线进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "狼群", "信任"],
            metric: { metricId: "rep_wolfpack", params: { stat: "trust" } },
        },
        {
            id: "yl_d07_watch_rep_school",
            domainId: DOMAIN_ID,
            title: "区域声望 ③：校园人气监控",
            description: "实时观察校园人气值（$cool / $coolmax），直观掌握学生群体声誉与社交加成。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "校园", "人气"],
            metric: { metricId: "rep_school", params: { stat: "cool" } },
        },
        {
            id: "yl_d07_watch_rep_asylum",
            domainId: DOMAIN_ID,
            title: "区域声望 ④：疯人院乖巧评估监控",
            description: "实时观察精神病院乖巧评估（$asylumstatus，0–100），判断是否达到安全出院阈值。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "疯人院", "精神病院"],
            metric: { metricId: "rep_asylum", params: { stat: "status" } },
        },
        {
            id: "yl_d07_watch_rep_prison",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑤：监狱狱警好感监控",
            description: "实时观察监狱狱警好感（$prison.guards，0–100），掌握牢狱监视松紧程度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "监狱", "狱警"],
            metric: { metricId: "rep_prison", params: { stat: "guards" } },
        },
        {
            id: "yl_d07_watch_rep_docks",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑥：码头工友声望监控",
            description: "实时观察码头工友声望（$docks.status，0–100），追踪码头打工评价与晋升空间。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "码头", "工友"],
            metric: { metricId: "rep_docks", params: { stat: "status" } },
        },
        {
            id: "yl_d07_watch_rep_pirates",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑦：海盗船员声望监控",
            description: "实时观察海盗船员声望（$pirate_status，0–100），追踪泽菲尔海盗船地位变化。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "海盗船", "泽菲尔"],
            metric: { metricId: "rep_pirates", params: { stat: "status" } },
        },
        {
            id: "yl_d07_watch_rep_pound",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑧：流浪狗收容所地位监控",
            description: "实时观察收容所犬群地位（$pound.status，0–100），掌握收容所互动主动权。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "收容所", "流浪狗"],
            metric: { metricId: "rep_pound", params: { stat: "status" } },
        },
        {
            id: "yl_d07_watch_rep_orphanage_hope",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑨：孤儿院希望度监控",
            description: "实时观察孤儿院希望度（$orphan_hope，上限 50），掌握孤儿院氛围与日常正负面事件倾向。",
            kind: "watcher",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "状态监控", "9大区域声望", "孤儿院", "希望"],
            metric: { metricId: "rep_orphanage", params: { stat: "hope" } },
        },
        {
            id: "yl_d07_watch_rep_orphanage_reb",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑨：孤儿院反抗度监控",
            description: "实时观察孤儿院反抗度（$orphan_reb，上限 50），追踪孤儿院集体抵抗贝利的势头。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "9大区域声望", "孤儿院", "反抗"],
            metric: { metricId: "rep_orphanage", params: { stat: "reb" } },
        },
        {
            id: "yl_d07_watch_bailey_rent_days",
            domainId: DOMAIN_ID,
            title: "贝利交租剩余天数监控",
            description: "钉选在左侧状态栏，实时盯紧距离贝利下次收租还剩几天（$rentTime）。",
            kind: "watcher",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "状态监控", "贝利", "房租", "孤儿院"],
            metric: { metricId: "rent_time", params: {} },
        },
        {
            id: "yl_d07_watch_bailey_thug_anger",
            domainId: DOMAIN_ID,
            title: "贝利打手怒火等级监控（公交/街头拦截预警）",
            description: "实时监控 $rentThug.anger，数值 > 0 时乘公交或外出易遭贝利打手盘查埋伏。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "贝利", "打手", "公交", "预警"],
            metric: { metricId: "bailey_thug_anger", params: {} },
        },
        {
            id: "yl_d07_watch_fame_good",
            domainId: DOMAIN_ID,
            title: "正面名声：善良名声实时监控",
            description: "实时读取善良名声（$fame.good，0–2000），追踪「闪耀声誉」成就所需的 ≥1000 阈值。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "名声", "正面名声", "善良", "Shining Reputation"],
            metric: { metricId: "fame_stat", params: { fameType: "good" } },
        },
        {
            id: "yl_d07_watch_fame_exhibitionism",
            domainId: DOMAIN_ID,
            title: "负面名声：暴露名声实时监控",
            description: "实时读取暴露名声（$fame.exhibitionism，0–2000），超过 29 将影响「闪耀声誉」成就并增加街头围观。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "名声", "负面名声", "暴露", "Shining Reputation"],
            metric: { metricId: "fame_stat", params: { fameType: "exhibitionism" } },
        },
        {
            id: "yl_d07_watch_town_projects_bridge",
            domainId: DOMAIN_ID,
            title: "市政厅工程进度监控（巴布街运河桥阶段）",
            description: "实时读取 $town_projects.bridge 阶段（1=梦境 2=可立项 3=待验收 4=已竣工通桥）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "市政厅", "公共工程", "运河桥"],
            metric: { metricId: "custom_path", params: { path: "V.town_projects.bridge" } },
        },
        {
            id: "yl_d07_watch_hookah_juice",
            domainId: DOMAIN_ID,
            title: "巴布街水烟馆烟液余量监控",
            description: "实时查看自有水烟馆当前剩余烟液次数（$hookah.juice），及时补充潜伏者原料。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "巴布街公寓", "水烟馆", "烟液"],
            metric: { metricId: "custom_path", params: { path: "V.hookah.juice" } },
        },
        {
            id: "yl_d07_watch_current_location",
            domainId: DOMAIN_ID,
            title: "当前城镇位置与场景名监控",
            description: "实时展示当前所处街道、社区设施或建筑段落名（自动映射中文地名）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "城镇地图", "街道", "位置"],
            metric: { metricId: "scene_passage", params: {} },
        },
        {
            id: "yl_d07_watch_journal_reminders_task",
            domainId: DOMAIN_ID,
            title: "日志待办提醒：Mickey 当前名声委托监控",
            description: "只读追踪日志 Reminders 核心待办——黑客米奇当前指派的名声操控目标（$pubfame.task）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "日志待办", "Reminders", "米奇", "名声任务"],
            metric: { metricId: "custom_path", params: { path: "V.pubfame.task" } },
        },

        // ============================================================
        // 8. 自动守护预设 (Auto-Guards — Strictly Instant, No Code/Scene-Jump)
        // ============================================================
        {
            id: "yl_d07_guard_bailey_rent_auto_extend",
            domainId: DOMAIN_ID,
            title: "贝利房租防逾期与防没收自动守护（按日）",
            description: "每日节点检查：当交租剩余 ≤ 1 天、打手怒火 ≥ 1 或存在拒付标记时，自动清零房租、顺延 7 天并平息打手，彻底杜绝逾期没收与追捕。",
            kind: "guard",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "自动守护", "按日", "贝利", "房租", "防没收"],
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "rent_time", params: {}, op: "<=", value: 1 },
                { metricId: "bailey_thug_anger", params: {}, op: ">=", value: 1 },
                { metricId: "bailey_refused_to_pay", params: {}, op: ">=", value: 1 },
            ],
            steps: [
                { blockId: "economy_bailey_rent", params: { mode: "clear_rent" } },
                { blockId: "economy_bailey_rent", params: { mode: "set_days", amount: 7 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentThug.anger", value: 0, label: "打手怒火等级", valueLabel: "0" },
                            { path: "V.rentThug.angerCountdown", value: 0, label: "打手怒火倒计时", valueLabel: "0" },
                            { path: "V.rentThug.traps", value: [], label: "清空全城打手埋伏陷阱", valueLabel: "清空" },
                            { path: "V.baileyRefusedToPay", value: 0, label: "贝利拒付标记", valueLabel: "0" },
                            { path: "V.hoursGoneFromHome", value: 0, label: "离家失踪小时", valueLabel: "0" },
                        ],
                        summaryLabel: "自动平息贝利打手怒火并重置拒付/离家记录",
                    },
                },
            ],
        },
        {
            id: "yl_d07_guard_orphanage_hope_shield",
            domainId: DOMAIN_ID,
            title: "孤儿院希望度低谷自动维稳守护（按日）",
            description: "每日节点检查：当孤儿院希望度 ≤ 10 时自动恢复至满值 50，避免触发孤儿院消沉与后花园偷菜等负面事件。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "按日", "孤儿院", "希望", "区域声望"],
            trigger: "day",
            logic: "and",
            conditions: [
                { metricId: "rep_orphanage", params: { stat: "hope" }, op: "<=", value: 10 },
            ],
            steps: [
                { blockId: "set_var", params: { path: "V.orphan_hope", value: 50, label: "孤儿院希望度", valueLabel: "50 / 50" } },
            ],
        },
        {
            id: "yl_d07_guard_negative_fame_clean",
            domainId: DOMAIN_ID,
            title: "全镇 7 项负面名声自动洗白守护（保「闪耀声誉」· 过场）",
            description: "每次过场检查：当暴露、性爱、卖淫、受侵或兽交任一负面名声 ≥ 30 时，自动清零全部 7 项负面名声与网络照片/视频，守护「闪耀声誉」成就。",
            kind: "guard",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "自动守护", "名声", "洗白", "闪耀声誉", "Shining Reputation"],
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "fame_stat", params: { fameType: "exhibitionism" }, op: ">=", value: 30 },
                { metricId: "fame_stat", params: { fameType: "sex" }, op: ">=", value: 30 },
                { metricId: "fame_stat", params: { fameType: "prostitution" }, op: ">=", value: 30 },
                { metricId: "fame_stat", params: { fameType: "rape" }, op: ">=", value: 30 },
                { metricId: "fame_stat", params: { fameType: "bestiality" }, op: ">=", value: 30 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildNegativeFameClearAssignments(),
                        summaryLabel: "自动清零全部 7 项负面名声与网络流传照/视频",
                    },
                },
            ],
        },
        {
            id: "yl_d07_guard_street_travel_safety",
            domainId: DOMAIN_ID,
            title: "城镇街头出行防昏厥与运河敌意清零守护（过场）",
            description: "每次过场检查：当压力 ≥ 8000 或兴奋 ≥ 9000 时，自动清零压力与兴奋并归零巴布街运河打手敌意，防止街头/小巷/公交晕倒遭劫。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "街头安全", "小巷", "公交", "运河", "防昏厥"],
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "stress", params: {}, op: ">=", value: 8000 },
                { metricId: "arousal", params: {}, op: ">=", value: 9000 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "stress", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "arousal", mode: "set", value: 0 } },
                { blockId: "set_var", params: { path: "V.flats_canal", value: 0, label: "运河打手不耐烦度", valueLabel: "0" } },
            ],
        },
    ];

    return {
        domainId: DOMAIN_ID,
        presets,
    };
});
