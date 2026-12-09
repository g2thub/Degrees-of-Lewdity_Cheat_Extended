/**
 * Deep Gameplay Presets — Domain D10:
 * 犯罪、通缉、Mickey 13 项名声操控与黑道/走私/打手
 *
 * All variable paths, structures, and passage / catalog event references are verified verbatim
 * against Degrees of Lewdity 0.5.13.8 official source code.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") register(root, api);

    function register(target, mod) {
        const mount = () => {
            if (!target.setup || !target.setup.CEYanlingPresets || typeof target.setup.CEYanlingPresets.registerDomain !== "function") {
                return false;
            }
            target.setup.CEYanlingPresets.registerDomain(mod.domainId, mod.presets);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const ns = ".CEYanlingPresets_D10";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D10";

    // All 10 canonical DoL 0.5.13.8 crime categories (verified from 04-Variables/variables-static.twee setup.crimeNames)
    const ALL_10_CRIME_TYPES = [
        ["thievery", "盗窃"],
        ["petty", "小偷小摸"],
        ["assault", "袭击"],
        ["prostitution", "卖淫"],
        ["exposure", "猥亵暴露"],
        ["resisting", "拒捕"],
        ["trespassing", "非法入侵"],
        ["destruction", "破坏财产"],
        ["coercion", "胁迫"],
        ["obstruction", "妨碍司法"],
    ];

    function buildClearAllCrimesAssignments() {
        const list = [];
        for (const [key, zh] of ALL_10_CRIME_TYPES) {
            list.push({ path: `V.crime.${key}.current`, value: 0, label: `${zh}当前证据` });
            list.push({ path: `V.crime.${key}.daily`, value: 0, label: `${zh}今日增量` });
            list.push({ path: `V.crime.${key}.count`, value: 0, label: `${zh}当前次数` });
        }
        list.push({ path: "V.crime.events", value: {}, label: "通缉事件记录清空" });
        return list;
    }

    // All 15 verified DoL 0.5.13.8 shop cash-register weekly theft flags (overworld-town/skul-shops/main.twee)
    const ALL_15_SHOP_REGISTER_FLAGS = [
        ["danceStudio", "舞蹈室收银机"],
        ["oceanBreeze", "海风咖啡馆收银机"],
        ["stripClub", "脱衣舞俱乐部收银机"],
        ["clothingShop", "服装店收银机"],
        ["furnitureShop", "家具店收银机"],
        ["cosmeticsShop", "化妆品店收银机"],
        ["hairDressers", "理发店收银机"],
        ["tailor", "裁缝店收银机"],
        ["petShop", "宠物店收银机"],
        ["toyShop", "成人玩具店收银机"],
        ["tattooParlour", "纹身店收银机"],
        ["ridingSchool", "骑术学校收银机"],
        ["spa", "水疗中心收银机"],
        ["schoolLibraryMoney", "学校图书馆收银机"],
        ["supermarket", "超市收银机"],
    ];

    // All 9 verified DoL 0.5.13.8 night-docks container sectors (overworld-town/loc-docks/widgets.twee skul_dock_init)
    const ALL_9_DOCK_SECTORS = ["NW", "N", "NE", "W", "M", "E", "SW", "S", "SE"];

    // All 12 active DoL 0.5.13.8 Mickey pubfame favor tasks (overworld-town/loc-pub/fame.twee)
    const ALL_12_MICKEY_FAVOR_TASKS = [
        "river",
        "gwylan",
        "temple",
        "office",
        "wren",
        "hospital",
        "morgan",
        "niki",
        "bailey",
        "briar",
        "remy",
        "compound",
    ];

    const presets = [
        // =========================================================================
        // 1. 犯罪度、通缉、警局黑客、社区劳动与服装店封禁 (8 presets)
        // =========================================================================
        {
            id: "yl_d10_crime_clear_all",
            domainId: DOMAIN_ID,
            title: "清零全 10 类犯罪证据、通缉与服装店封禁（Crime Down）",
            description: "清空全部 10 项官方罪名（盗窃/小偷小摸/袭击/卖淫/暴露/拒捕/入侵/破坏/胁迫/妨碍司法）当前证据与通缉事件，清除警局栽赃计数并解除服装店盗窃封禁，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "犯罪", "通缉", "消案", "洗白", "服装店封禁", "Crime Down"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...buildClearAllCrimesAssignments(),
                            { path: "V.framed", value: 0, label: "清除栽赃标记" },
                            { path: "V.police_delete", value: 0, label: "警局删档警戒计数归零" },
                            { path: "V.clothingShop.ban", value: 0, label: "解除服装店封禁天数" },
                            { path: "V.clothingShop.banExtension", value: false, label: "解除服装店延期封禁" },
                            { path: "V.clothingShop.spotted", value: false, label: "清除服装店夜巡警觉" },
                        ],
                        summaryLabel: "清零全 10 类犯罪证据、通缉记录与服装店盗窃封禁",
                    },
                },
            ],
        },
        {
            id: "yl_d10_crime_raise_wanted",
            domainId: DOMAIN_ID,
            title: "拉高犯罪度至重度通缉线（Crime Up · 6500 证据）",
            description: "将盗窃证据设为 6000、卖淫证据设为 500（总计 >= 6000），直接解锁警局通缉令、电脑栽赃选项（>=6000）与街头警方重度/极端盘查事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["犯罪", "通缉", "逮捕", "栽赃前置", "Crime Up"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.crime.thievery.current", value: 6000, label: "盗窃当前证据" },
                            { path: "V.crime.thievery.count", value: 1, label: "盗窃次数" },
                            { path: "V.crime.prostitution.current", value: 500, label: "卖淫当前证据" },
                            { path: "V.crime.prostitution.count", value: 1, label: "卖淫次数" },
                        ],
                        summaryLabel: "提升犯罪证据至 6500（满足通缉令与警局栽赃门槛）",
                    },
                },
            ],
        },
        {
            id: "yl_d10_police_computer_hack_prep",
            domainId: DOMAIN_ID,
            title: "警局电脑黑客完全就绪（密码 + 门禁卡 + 栽赃权限）",
            description: "设定警局电脑最新主密码与清除蠕虫（$police_hack=5）、警局门禁卡（$police_access_card=1），备妥莱顿 U 盘举报与惠特尼在案记录，夜间潜入即可一键消案或栽赃（Laughingstock）。",
            kind: "action",
            executionKind: "instant",
            tags: ["警局", "黑客", "消案", "栽赃", "莱顿", "惠特尼", "Laughingstock"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.police_hack", value: 5, label: "警局电脑主密码与病毒就绪" },
                            { path: "V.police_access_card", value: 1, label: "持有警局外部访问门禁卡" },
                            { path: "V.police_intro", value: 1, label: "已熟悉警局后台办公室" },
                            { path: "V.police_delete", value: 0, label: "重置警局删档抓捕计数" },
                            { path: "V.headdrive", value: 1, label: "持有莱顿罪证 U 盘" },
                            { path: "V.headpolice", value: 1, label: "警方已录入莱顿案底" },
                            { path: "V.framed", value: 0, label: "解除栽赃冷却" },
                        ],
                        summaryLabel: "解锁警局后台电脑最高黑客权限与惠特尼/莱顿栽赃前置",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Whitney",
                        stats: { init: 1, state: "active" },
                        label: "确保惠特尼已出场且未入地牢",
                    },
                },
            ],
        },
        {
            id: "yl_d10_police_back_office_scene",
            domainId: DOMAIN_ID,
            title: "警局后台电脑：夜间直达消案 / 栽赃（Police Back Office）",
            description: "将时间调至夜间 22:00 并补全警局主密码，直达警局后台办公室登录警方电脑进行消案、植入擦除蠕虫或栽赃惠特尼/莱顿（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["警局", "后台电脑", "黑客", "栽赃", "触发场景", "Laughingstock"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 22, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.police_hack", value: 5, label: "警局电脑主密码就绪" },
                            { path: "V.police_access_card", value: 1, label: "警局门禁卡" },
                            { path: "V.police_delete", value: 0, label: "删档被抓风险归零" },
                            { path: "V.framed", value: 0, label: "清除栽赃冷却" },
                        ],
                        summaryLabel: "备妥夜间潜入警局后台电脑权限",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Police Back Office",
                        label: "警局后台办公室",
                        preSetup: { location: "police_station" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_police_community_clear",
            domainId: DOMAIN_ID,
            title: "免除剩余社区劳动并解除警用项圈标记",
            description: "将剩余社区劳动天数清零（$community_service=0）、标记今日已完成并解除警局项圈锁定，免去每日 6:00-20:00 强制报到与违约增罪。",
            kind: "action",
            executionKind: "instant",
            tags: ["警局", "社区劳动", "项圈", "清零", "Social Contract"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.community_service", value: 0, label: "剩余社区劳动天数" },
                            { path: "V.community_service_done", value: 1, label: "今日社区劳动已完成" },
                            { path: "V.worn.neck.collaredpolice", value: 0, label: "解除警用项圈锁定" },
                        ],
                        summaryLabel: "清零剩余社区劳动并解除警用项圈限制",
                    },
                },
            ],
        },
        {
            id: "yl_d10_police_community_bent_copper_prep",
            domainId: DOMAIN_ID,
            title: "社区劳动 1 日收官 & 检举腐败警察前置（Social Contract / Bent Copper）",
            description: "将社区劳动设为仅剩 1 天、时刻调至 09:00，同时备妥刷墙腐败线阶段（$police_graffiti=3）、诡术 500 与意识 250，前往警局完成当日劳动即可解锁双成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["警局", "社区劳动", "腐败警察", "成就前置", "Social Contract", "Bent Copper"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 9, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.community_service", value: 1, label: "剩余社区劳动 1 天" },
                            { path: "V.community_service_done", value: 0, label: "今日可报到劳动" },
                            { path: "V.police_graffiti", value: 3, label: "涂鸦受贿事件就绪" },
                            { path: "V.fame.rape", value: 120, label: "满足受贿剧情名声门槛" },
                            { path: "V.skulduggery", value: 500, label: "诡术检定就绪 (>=400)" },
                            { path: "V.awareness", value: 250, label: "意识检定就绪 (>=200)" },
                        ],
                        summaryLabel: "备妥社区劳动最后 1 日收官与揭发黑警受贿前置",
                    },
                },
            ],
        },
        {
            id: "yl_d10_police_station_scene",
            domainId: DOMAIN_ID,
            title: "警局大厅直达（社区劳动 / 自首 / 交出莱顿罪证）",
            description: "联动剧情事件启动器沙盒进入巴布街警察局前台大厅（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["警局", "社区劳动", "自首", "莱顿", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:police-station",
                        mode: "sandbox",
                        label: "警察局大厅",
                    },
                },
            ],
        },
        {
            id: "yl_d10_street_police_extreme_scene",
            domainId: DOMAIN_ID,
            title: "街头警察极端盘查与逮捕事件直达（Street Police Extreme）",
            description: "联动剧情事件启动器沙盒体验高通缉街头警方极端盘查与电击检查场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["警局", "通缉", "街头警察", "逮捕", "Street Police Extreme", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:chastity:passage:street-police-extreme-chastity",
                        mode: "sandbox",
                        label: "街头警察极端盘查",
                    },
                },
            ],
        },

        // =========================================================================
        // 2. 颈手枷示众调控（惠特尼 / 莱顿 / 清空 / 玩家 / 罗宾 / 历史课 / 随机 NPC）(7 presets)
        // =========================================================================
        {
            id: "yl_d10_pillory_frame_whitney",
            domainId: DOMAIN_ID,
            title: "颈手枷：栽赃锁定惠特尼入枷（Put Whitney in the Pillory）",
            description: "设置警方栽赃目标为惠特尼（$framed='whitney'）并确保惠特尼在籍，周五下午前往学校前院即可触发警方当众铐走惠特尼押入悬崖街颈手枷。",
            kind: "action",
            executionKind: "instant",
            tags: ["颈手枷", "惠特尼", "栽赃", "示众", "Put Whitney in the Pillory", "Laughingstock"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.framed", value: "whitney", label: "警方栽赃目标设为惠特尼" },
                            { path: "V.pillory.tenant.special.name", value: "", label: "清空旧具名在枷占位" },
                        ],
                        summaryLabel: "锁定惠特尼为栽赃入枷目标（周五下午校门触发逮捕）",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Whitney",
                        stats: { init: 1, state: "active" },
                        label: "确保惠特尼处于活跃可逮捕状态",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_frame_leighton",
            domainId: DOMAIN_ID,
            title: "颈手枷：栽赃锁定校长莱顿入枷（Put Leighton in the Pillory）",
            description: "录入莱顿 U 盘警方案底并将栽赃目标设为莱顿（$framed='leighton'），周五下午前往学校前院即可触发警方带走莱顿押入悬崖街颈手枷。",
            kind: "action",
            executionKind: "instant",
            tags: ["颈手枷", "莱顿", "校长", "栽赃", "示众", "Put Leighton in the Pillory", "Laughingstock"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.headdrive", value: 1, label: "持有莱顿罪证 U 盘" },
                            { path: "V.headpolice", value: 1, label: "警方已录入莱顿案底" },
                            { path: "V.framed", value: "leighton", label: "警方栽赃目标设为莱顿" },
                            { path: "V.pillory.tenant.special.name", value: "", label: "清空旧具名在枷占位" },
                        ],
                        summaryLabel: "锁定莱顿为栽赃入枷目标（周五下午校门触发逮捕）",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_clear_all",
            domainId: DOMAIN_ID,
            title: "清空悬崖街颈手枷并释放全部被押角色（Clear the Pillory）",
            description: "立即释放悬崖街颈手枷上的具名/随机 NPC（含恢复惠特尼 active 状态与解除罗宾失踪示众状态）并重置栽赃标记，不破坏角色底层结构。",
            kind: "action",
            executionKind: "instant",
            tags: ["颈手枷", "释放", "清空", "惠特尼", "莱顿", "罗宾", "Clear the Pillory"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pillory.tenant.exists", value: 0, label: "颈手枷占用清零" },
                            { path: "V.pillory.tenant.endTime", value: 0, label: "颈手枷倒计时清零" },
                            { path: "V.pillory.tenant.special.name", value: "", label: "清除具名在枷标识" },
                            { path: "V.pillory.tenant.special.desc", value: "", label: "清除在枷称谓" },
                            { path: "V.framed", value: 0, label: "重置栽赃标记" },
                            { path: "V.robinmissing", value: 0, label: "解除罗宾失踪状态" },
                            { path: "V.robindebtevent", value: 0, label: "清除罗宾讨债惩罚天数" },
                        ],
                        summaryLabel: "清空悬崖街颈手枷并释放惠特尼/莱顿/罗宾与随机 NPC",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Whitney",
                        stats: { state: "active" },
                        label: "恢复惠特尼正常活动状态",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_player_start_scene",
            domainId: DOMAIN_ID,
            title: "玩家被押送颈手枷示众直达（Police Pillory Start / You're the Laughingstock）",
            description: "联动剧情事件启动器沙盒进入警方押送主角上悬崖街颈手枷的完整起始剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["颈手枷", "示众", "警局惩罚", "Police Pillory Start", "You're the Laughingstock", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:police-pillory-start",
                        mode: "sandbox",
                        label: "玩家被押送颈手枷",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_robin_watch_scene",
            domainId: DOMAIN_ID,
            title: "罗宾颈手枷围观与营救直达（Robin Pillory Watch）",
            description: "联动剧情事件启动器沙盒直达罗宾因欠款被锁在悬崖街颈手枷的围观营救场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["颈手枷", "罗宾", "营救", "贝利讨债", "Robin Pillory Watch", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:robin-pillory-watch",
                        mode: "sandbox",
                        label: "罗宾颈手枷营救",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_random_npc_scene",
            domainId: DOMAIN_ID,
            title: "悬崖街随机 NPC 颈手枷示众互动直达（Put Random NPC in the Pillory）",
            description: "联动剧情事件启动器沙盒点播悬崖街随机受刑者颈手枷示众事件（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["颈手枷", "随机NPC", "示众", "悬崖街", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:npc-pillory-abuse:day-fruit",
                        mode: "sandbox",
                        label: "城镇颈手枷随机示众",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pillory_history_class_scene",
            domainId: DOMAIN_ID,
            title: "历史课颈手枷体验事件直达（History Class Pillory）",
            description: "联动剧情事件启动器沙盒点播温特历史课颈手枷教具体验剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["颈手枷", "历史课", "温特", "校园", "History Class Pillory", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventshistory:historypillory",
                        mode: "sandbox",
                        label: "历史课颈手枷事件",
                    },
                },
            ],
        },

        // =========================================================================
        // 3. 酒吧兰德里、黑客 Mickey 全 13 项名声操控与全部 12 项名声委托 + 镇长秘密 (11 presets)
        // =========================================================================
        {
            id: "yl_d10_pub_landry_blackbox_fence_prep",
            domainId: DOMAIN_ID,
            title: "兰德里黑道线就绪：黑匣子交付 + 销赃黑钱 + 庄园 U 盘 + 许愿石",
            description: "解锁酒吧兰德里（$pubintro=1），备妥可直接交付的黑匣子（消 10,000 犯罪度）、£500 待销赃黑钱、农田庄园敏感 U 盘（£500）与艾弗里许愿石掉包回报，同时清零酒吧妓院追捕值。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "酒吧", "兰德里", "黑匣子", "销赃", "黑钱", "农田庄园U盘", "许愿石"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pubintro", value: 1, label: "已结识酒吧兰德里" },
                            { path: "V.pubtask", value: "forest", label: "兰德里黑匣子任务激活" },
                            { path: "V.pubtask2", value: 1, label: "已拾取黑匣子可交付消案" },
                            { path: "V.blackmoney", value: 500, label: "待销赃黑钱 (£500)" },
                            { path: "V.farm_manors_usb", value: 1, label: "持有农田庄园敏感 U 盘" },
                            { path: "V.fake_artefact", value: "Avery", label: "艾弗里许愿石掉包完成标记" },
                            { path: "V.pubwhore", value: 0, label: "清零酒吧私娼抓捕风险" },
                            { path: "V.pubattack", value: 0, label: "重置酒吧黑帮拦截状态" },
                        ],
                        summaryLabel: "备妥兰德里黑匣子消案、£500 销赃、庄园 U 盘与许愿石掉包回报",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_unlock_and_ready",
            domainId: DOMAIN_ID,
            title: "解锁黑客 Mickey 入驻酒吧后屋 & 清除名声操控冷却",
            description: "完成孤儿院黑客前置（贝利电脑 + 莱顿 SD 卡），让 Mickey 正式入驻酒吧后屋（$mickeyPub=2、$pubfame.status='ready'），清除冷却与临时衰减计时，随时可接全部名声操控委托。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "米奇", "Mickey", "黑客", "酒吧后屋", "名声操控", "冷却清零"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pubintro", value: 1, label: "已结识兰德里" },
                            { path: "V.mickeyPub", value: 2, label: "Mickey 已入驻酒吧后屋" },
                            { path: "V.pub_hack_job", value: 4, label: "孤儿院黑客线完成" },
                            { path: "V.police_hack", value: 5, label: "已获警方主密码与病毒" },
                            { path: "V.hacker_tasks", value: ["bailey", "leighton"], label: "黑客双前置任务完成" },
                            { path: "V.pubfame.status", value: "ready", label: "Mickey 可立即接单" },
                            { path: "V.pubfame.timer", value: 0, label: "名声操控冷却清零" },
                            { path: "V.pubfame.detail", value: 0, label: "清除躲藏/特殊状态" },
                            { path: "V.pubfame.declined", value: false, label: "重置拒单标记" },
                            { path: "V.fameDecay", value: {}, label: "清空临时名声衰减率" },
                            { path: "V.fameDecayTimer", value: {}, label: "清空 14 天临时名声冷却" },
                        ],
                        summaryLabel: "解锁酒吧后屋黑客 Mickey 并清空名声委托冷却",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.seen",
                        item: "oldman",
                        label: "初始化 Mickey 已见对话集合",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.tasksDone",
                        item: "river",
                        label: "初始化 Mickey 已完成委托列表",
                    },
                },
            ],
        },
        {
            id: "yl_d10_fame_all_13_cleanse_negative",
            domainId: DOMAIN_ID,
            title: "全 13 项名声操控：清零 7 项负面 / 情色 / 照片视频名声",
            description: "一键抹除全镇 7 项负面与情色名声（性爱/卖淫/受侵/兽交/暴露/怀孕/致孕 $fame.*=0）并清空临时名声反弹衰减，相当于 Mickey 终极全网删帖洗白。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "名声", "13项名声", "洗白", "暴露", "视频照片", "Mickey", "fame"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fame.sex", value: 0, label: "性爱名声清零" },
                            { path: "V.fame.prostitution", value: 0, label: "卖淫名声清零" },
                            { path: "V.fame.rape", value: 0, label: "受侵名声清零" },
                            { path: "V.fame.bestiality", value: 0, label: "兽交名声清零" },
                            { path: "V.fame.exhibitionism", value: 0, label: "暴露名声清零" },
                            { path: "V.fame.pregnancy", value: 0, label: "怀孕名声清零" },
                            { path: "V.fame.impreg", value: 0, label: "致孕名声清零" },
                            { path: "V.fameDecay", value: {}, label: "清空名声反弹衰减" },
                            { path: "V.fameDecayTimer", value: {}, label: "清空名声冷却计时" },
                        ],
                        summaryLabel: "清零 7 项负面/情色/暴露名声并抹除反弹计时",
                    },
                },
            ],
        },
        {
            id: "yl_d10_fame_all_13_boost_positive",
            domainId: DOMAIN_ID,
            title: "全 13 项名声操控：拉满 6 项正面与声望名声（2000）",
            description: "将善良（good）、格斗（scrap）、商业（business）、社交（social）、模特（model）与皮条（pimp）6 项声望名声全部拉满至 2000，并解锁尼基模特名声选项（$photo_known=2）。",
            kind: "action",
            executionKind: "instant",
            tags: ["名声", "13项名声", "格斗", "善良", "商业", "社交", "模特", "Mickey", "fame"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fame.good", value: 2000, label: "善良名声拉满 (2000)" },
                            { path: "V.fame.scrap", value: 2000, label: "格斗名声拉满 (2000)" },
                            { path: "V.fame.business", value: 2000, label: "商业名声拉满 (2000)" },
                            { path: "V.fame.social", value: 2000, label: "社交名声拉满 (2000)" },
                            { path: "V.fame.model", value: 2000, label: "模特名声拉满 (2000)" },
                            { path: "V.fame.pimp", value: 2000, label: "皮条名声拉满 (2000)" },
                            { path: "V.photo_known", value: 2, label: "解锁模特名声操控选项" },
                            { path: "V.fameDecay", value: {}, label: "清空名声衰减率" },
                            { path: "V.fameDecayTimer", value: {}, label: "清空名声衰减计时" },
                        ],
                        summaryLabel: "将善良/格斗/商业/社交/模特/皮条 6 项名声拉满至 2000",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_all_favors_complete_ready",
            domainId: DOMAIN_ID,
            title: "Mickey 全套名声委托达成：可交付状态 + 12 项委托全记录",
            description: "标记当前 Mickey 麋鹿基地 4 摄像头委托已完成待交付（$pubfame.status='done'），并将全部 12 项正式名声委托（river/gwylan/temple/office/wren/hospital/morgan/niki/bailey/briar/remy/compound）写入完成清单。",
            kind: "action",
            executionKind: "instant",
            tags: ["Mickey", "米奇", "名声委托", "全收集", "交付", "pubfame"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pubintro", value: 1, label: "已结识兰德里" },
                            { path: "V.mickeyPub", value: 2, label: "Mickey 入驻酒吧后屋" },
                            { path: "V.pubfame.status", value: "done", label: "当前委托已完成可交付" },
                            { path: "V.pubfame.task", value: "compound", label: "当前委托设为麋鹿基地监控" },
                            { path: "V.pubfame.goal", value: "permLower", label: "永久降低名声档位" },
                            { path: "V.pubfame.target", value: "exhibitionism", label: "目标名声：暴露名声" },
                            {
                                path: "V.pubfame.compound.cameras",
                                value: [
                                    "the courtyard",
                                    "the building with storage tanks",
                                    "the building with smoke stacks",
                                    "the central building",
                                ],
                                label: "麋鹿基地 4 枚隐藏摄像头全部布设完成",
                            },
                            { path: "V.fameDecay", value: {}, label: "初始化名声衰减表" },
                            { path: "V.fameDecayTimer", value: {}, label: "初始化名声冷却表" },
                        ],
                        summaryLabel: "将 Mickey 全部 12 项名声委托记为达成并置为立即交付状态",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.seen",
                        items: ["oldman", "questionBriar", "questionRemy"],
                        label: "补全 Mickey 关键线索对话记录",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.tasksDone",
                        items: ALL_12_MICKEY_FAVOR_TASKS,
                        label: "写入 Mickey 全部 12 项名声委托完成记录",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_fame_hospital_niki_compound_prep",
            domainId: DOMAIN_ID,
            title: "Mickey 潜行委托三连前置（医院门禁卡 / 尼基照片 / 麋鹿基地 / 雷米暗号）",
            description: "激活医院门禁卡任务并附赠疯人院高级门禁卡彩蛋（$asylumkeycard=1），同步初始化尼基目标模特、麋鹿基地门禁卡、雷米血月暗号、下水道与妓院入口，复制后可自由切换任意 $pubfame.task。",
            kind: "action",
            executionKind: "instant",
            tags: ["Mickey", "医院门禁卡", "尼基照片", "麋鹿基地", "下水道摩根", "布莱尔", "雷米暗号", "pubfame"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.mickeyPub", value: 2, label: "Mickey 在酒吧后屋" },
                            { path: "V.pubfame.status", value: "accepted", label: "委托状态：进行中" },
                            { path: "V.pubfame.task", value: "hospital", label: "当前委托：医院门禁卡" },
                            { path: "V.pubfame.goal", value: "permLower", label: "永久降低名声" },
                            { path: "V.pubfame.target", value: "sex", label: "目标名声：性爱名声" },
                            { path: "V.pubfame.hospital.active", value: 0, label: "初始化医院前台状态" },
                            { path: "V.pubfame.niki.hair", value: "black", label: "尼基目标照片发色" },
                            { path: "V.pubfame.compound.cameras", value: [], label: "麋鹿基地 4 摄像头待布设" },
                            { path: "V.pubfame.remy.password", value: ["moor", "under", "the blood moon"], label: "雷米马场接头暗号" },
                            { path: "V.pubfame.remy.attempts", value: 0, label: "雷米接头尝试次数清零" },
                            { path: "V.fameDecay", value: {}, label: "初始化名声衰减表" },
                            { path: "V.fameDecayTimer", value: {}, label: "初始化名声冷却表" },
                            { path: "V.asylumkeycard", value: 1, label: "持有疯人院高阶门禁卡" },
                            { path: "V.compound.card", value: true, label: "持有麋鹿街基地门禁卡" },
                            { path: "V.photo_known", value: 2, label: "解锁尼基摄影工作室" },
                            { path: "V.brothelknown", value: 1, label: "解锁妓院布莱尔电脑线" },
                            { path: "V.sewersintro", value: 1, label: "解锁旧下水道摩根 U 盘线" },
                            { path: "V.soup_kitchen_known", value: 1, label: "解锁施粥所里弗慰问点" },
                        ],
                        summaryLabel: "备妥 Mickey 医院/尼基/麋鹿基地/布莱尔/摩根/雷米全套潜行委托前置",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.seen",
                        item: "oldman",
                        label: "记录老头代号线索",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.tasksDone",
                        item: "river",
                        label: "初始化委托完成数组",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "pubfame_model",
                        persistent: true,
                        stats: { fullDescription: "model", pronoun: "m", name: "model" },
                        label: "初始化尼基工作室目标模特档案",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_bailey_backdoor_prep",
            domainId: DOMAIN_ID,
            title: "Mickey 贝利电脑黑客 & 清空名单反击前置（Slip Through the Backdoor）",
            description: "将时间调至 08:00（贝利在办公室时段），备妥 Mickey 贝利名单清除后门状态（$pubfame.bailey.fight='ready'）与诡术 700，前往收获街击退贝利雇佣打手即可解锁成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["Mickey", "贝利电脑", "后门", "清空名单", "Slip Through the Backdoor"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 8, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.mickeyPub", value: 2, label: "Mickey 已入驻酒吧" },
                            { path: "V.pubfame.status", value: "done", label: "贝利黑客委托已完成" },
                            { path: "V.pubfame.task", value: "bailey", label: "当前委托：贝利电脑" },
                            { path: "V.pubfame.goal", value: "permLower", label: "永久降低名声" },
                            { path: "V.pubfame.target", value: "exhibitionism", label: "目标名声：暴露名声" },
                            { path: "V.pubfame.detail", value: "baileyWiped", label: "已彻底清空失踪孤儿名单" },
                            { path: "V.pubfame.bailey.fight", value: "ready", label: "收获街贝利雇佣打手伏击就绪" },
                            { path: "V.fameDecay", value: {}, label: "初始化名声衰减表" },
                            { path: "V.fameDecayTimer", value: {}, label: "初始化名声冷却表" },
                            { path: "V.skulduggery", value: 700, label: "诡术技能提升至 700" },
                        ],
                        summaryLabel: "备妥 Mickey 贝利电脑清空名单与收获街脱身反击前置",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.seen",
                        item: "oldman",
                        label: "初始化 Mickey 已见对话集合",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.tasksDone",
                        item: "river",
                        label: "初始化委托完成数组",
                    },
                },
            ],
        },
        {
            id: "yl_d10_pub_landry_scene",
            domainId: DOMAIN_ID,
            title: "酒吧后座直达：会见兰德里与黑客 Mickey（Pub Landry）",
            description: "联动剧情事件启动器就地进入酒吧后座与兰德里接头，直接销赃、交付黑匣子/庄园 U 盘或敲门对接 Mickey（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["酒吧", "兰德里", "Mickey", "销赃", "黑匣子", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pub-landry",
                        mode: "live",
                        label: "兰德里酒吧后座接头",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_orphanage_intro_scene",
            domainId: DOMAIN_ID,
            title: "黑客 Mickey 孤儿院初次联络直达（Orphanage Hacker）",
            description: "联动剧情事件启动器就地进入孤儿院初次找寻黑客 Mickey 的隐藏支线开端（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["Mickey", "米奇", "孤儿院", "黑客", "初次联络", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:orphanage-hacker",
                        mode: "live",
                        label: "黑客 Mickey 孤儿院初次联络",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mickey_niki_photo_scene",
            domainId: DOMAIN_ID,
            title: "Mickey 名声任务直达：潜入尼基工作室取回私密照片（Photo Examine）",
            description: "联动剧情事件启动器沙盒直达尼基摄影工作室照片墙窃取/买回/置换委托场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["Mickey", "尼基", "摄影工作室", "照片", "名声任务", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:photo-examine",
                        mode: "sandbox",
                        label: "尼基工作室取照任务",
                    },
                },
            ],
        },
        {
            id: "yl_d10_mayor_secret_computer_scene",
            domainId: DOMAIN_ID,
            title: "镇长奎因办公室电脑直达：揭秘黑麋鹿与贝利往来（Sins of the Past）",
            description: "直达市政厅镇长奎因办公室电脑入侵剧情，读取奎因与贝利的秘密往来邮件并解锁「Sins of the Past」成就（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["镇长", "奎因", "贝利", "电脑黑客", "秘密", "Sins of the Past", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.hookah_plot", value: 3, label: "推进镇长电脑调查阶段" },
                        ],
                        summaryLabel: "备妥市政厅镇长电脑剧情阶段",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Town Hall Computer",
                        label: "市政厅镇长办公室电脑",
                        preSetup: { location: "town" },
                    },
                },
            ],
        },

        // =========================================================================
        // 4. 雷米庄园牌局（Blackjack / 5 连胜 / 纵火破坏）与伦恩多瑙河街豪宅劫案 (7 presets)
        // =========================================================================
        {
            id: "yl_d10_estate_blackjack_master_prep",
            domainId: DOMAIN_ID,
            title: "荒原庄园黑市扑克必胜整备：怀疑清零 + 开放加注 + 4 连胜听牌（Five in a Row）",
            description: "打通兰德里庄园围栏破口（$estate_fence='landry'），将扑克出千怀疑度清零、直接开启现金加注模式并将当前连胜设为 4（再赢 1 局即解锁 Five in a Row），同时提升伦恩好感。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "荒原庄园", "扑克", "黑杰克", "21点", "伦恩", "Five in a Row", "Trading Dignity"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.estate_fence", value: "landry", label: "兰德里已安排庄园围栏破口" },
                            { path: "V.wren_intro", value: 1, label: "已结识伦恩 (Wren)" },
                            { path: "V.estatePersistent.suspicion", value: 0, label: "出千怀疑度清零" },
                            { path: "V.estatePersistent.newDeckTimer", value: 3, label: "牌组换新计时安全值" },
                            { path: "V.estatePersistent.stakesRaised", value: true, label: "开启现金筹码对赌" },
                            { path: "V.estatePersistent.suggestedRaisingStakes", value: true, label: "已提议加注" },
                            { path: "V.estatePersistent.playerRejectedRaisingStakes", value: false, label: "清除拒赌标记" },
                            { path: "V.estatePersistent.winStreak", value: 4, label: "Blackjack 当前 4 连胜听牌" },
                            { path: "V.estatePersistent.lossStreak", value: 0, label: "连败清零" },
                        ],
                        summaryLabel: "备妥庄园黑市扑克 4 连胜听牌、0 怀疑度与现金加注权限",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Wren",
                        stats: { init: 1, love: 50 },
                        label: "提升伦恩 (Wren) 好感至 50",
                    },
                },
            ],
        },
        {
            id: "yl_d10_estate_chaos_sabotage_prep",
            domainId: DOMAIN_ID,
            title: "雷米庄园混乱度拉满 + 伦恩纵火/放牛破坏完成（直入石屋与庄园）",
            description: "将雷米庄园混乱度拉满至 100、开启纵火与放牛破坏状态并完整初始化庄园上下文，同步备齐骑术反击属性（体格/手艺/照料），护卫尽数撤离石屋大门。",
            kind: "action",
            executionKind: "instant",
            tags: ["荒原庄园", "雷米", "纵火", "破坏", "混乱度", "围栏", "Slippery", "Into the Sunset"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.estate_fence", value: "landry", label: "庄园秘密围栏入口开启" },
                            { path: "V.estate.chaos", value: 100, label: "庄园混乱度拉满 (100)" },
                            { path: "V.estate.security", value: 0, label: "庄园警戒归零" },
                            { path: "V.estate.entrance", value: "secret", label: "秘密破口入场" },
                            { path: "V.estate.cards_done", value: false, label: "允许进入牌局小屋" },
                            { path: "V.estate.cards.lust", value: 0, label: "牌局情欲度初始化" },
                            { path: "V.estate.cards.daring", value: 0, label: "牌局大胆度初始化" },
                            { path: "V.estate.cards.wren_top", value: 1, label: "伦恩上衣状态" },
                            { path: "V.estate.cards.wren_bottoms", value: 1, label: "伦恩下装状态" },
                            { path: "V.estate.cards.wren_under_top", value: 1, label: "伦恩内衣状态" },
                            { path: "V.estate.cards.wren_under_bottoms", value: 1, label: "伦恩内裤状态" },
                            { path: "V.estate.cards.wren_exposed_text", value: 0, label: "伦恩暴露文本标记" },
                            { path: "V.estate.cards.pc_exposed_text", value: 0, label: "主角暴露文本标记" },
                            { path: "V.estate.cards.pc_exposed_walk", value: 0, label: "主角暴露行走标记" },
                            { path: "V.estate.cards.cheatPeeking", value: false, label: "重置偷牌标记" },
                            { path: "V.estate.cards.suggestedRaisingStakesToday", value: false, label: "今日可提议加注" },
                            { path: "V.estate.cards.gameResults", value: [], label: "初始化牌局记录" },
                            { path: "V.estate.cards.confiscatedClothes", value: [], label: "初始化暂扣衣物列表" },
                            { path: "V.estate.cards.fire", value: 1, label: "伦恩纵火破坏已激活" },
                            { path: "V.estate.cards.cattle", value: 1, label: "牧群出逃混乱已激活" },
                            { path: "V.physique", value: 15000, label: "骑马击退雷米打手体格满值" },
                            { path: "V.handskill", value: 800, label: "夺套索手艺检定就绪" },
                            { path: "V.tending", value: 800, label: "安抚坐骑照料检定就绪" },
                        ],
                        summaryLabel: "拉满雷米庄园混乱度至 100（纵火+放牛）并备妥马背脱逃属性",
                    },
                },
            ],
        },
        {
            id: "yl_d10_estate_cards_scene",
            domainId: DOMAIN_ID,
            title: "荒原庄园小屋直达：Wren 黑市扑克牌局（Estate Cards Intro）",
            description: "联动剧情事件启动器沙盒直达雷米庄园小屋与伦恩及其手下开局黑杰克牌局（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["荒原庄园", "黑杰克", "扑克", "伦恩", "Five in a Row", "Trading Dignity", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:estate-cards-intro",
                        mode: "sandbox",
                        label: "雷米庄园扑克牌局开场",
                    },
                },
            ],
        },
        {
            id: "yl_d10_estate_grounds_scene",
            domainId: DOMAIN_ID,
            title: "雷米庄园大院直达（Estate · 石屋 / 庄园主宅 / 小屋）",
            description: "联动剧情事件启动器就地直达雷米荒原庄园大院（建议先配合「庄园混乱度拉满」使用，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["荒原庄园", "雷米", "Estate", "石屋", "主宅", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:estate",
                        mode: "live",
                        label: "雷米庄园大院",
                    },
                },
            ],
        },
        {
            id: "yl_d10_moor_remy_goons_scene",
            domainId: DOMAIN_ID,
            title: "荒原雷米打手围追与脱逃直达（Moor Abduction / Slippery）",
            description: "联动剧情事件启动器沙盒进入荒原雷米打手围堵逃脱剧情，用于体验「Slippery」逃脱路线（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["荒原", "雷米打手", "围追", "逃脱", "Slippery", "Into the Sunset", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:moor-abduction",
                        mode: "sandbox",
                        label: "荒原雷米打手围堵",
                    },
                },
            ],
        },
        {
            id: "yl_d10_wren_danube_heist_prep",
            domainId: DOMAIN_ID,
            title: "伦恩多瑙河街豪宅劫案今晚 19:00 就绪（Wren Heist / 50-50 分成 / 签名板球）",
            description: "设定时钟至 19:00、开启今晚多瑙河街伦恩劫案（$wrenHeist=true、最高 50/50 分成）、备齐舞蹈 700 与诡术 700，前往多瑙河街即可赴约并顺走签名板球（Player of the Match）。",
            kind: "action",
            executionKind: "instant",
            tags: ["伦恩", "Wren", "多瑙河街", "豪宅劫案", "定时任务", "板球", "Player of the Match"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 19, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.wren_intro", value: 1, label: "已结识伦恩" },
                            { path: "V.wrenHeist", value: true, label: "激活今晚多瑙河街劫案" },
                            { path: "V.wrenHeistMissed", value: false, label: "清除爽约标记" },
                            { path: "V.wrenHeistMonthly", value: 0, label: "清除月度冷却" },
                            { path: "V.wrenHeistCricketBall", value: false, label: "重置签名板球窃取标记" },
                            { path: "V.wrenHeistDance.attended", value: false, label: "等待 19:00-21:00 赴约" },
                            { path: "V.wrenHeistDance.profits", value: "50/50", label: "最高五五分成协议" },
                            { path: "V.skulduggery", value: 700, label: "诡术检定就绪 (700)" },
                            { path: "V.danceskill", value: 700, label: "舞台掩护舞蹈就绪 (700)" },
                        ],
                        summaryLabel: "备妥今晚 19:00 伦恩多瑙河街豪宅劫案（50/50 分成 + 舞蹈/诡术 700）",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Wren",
                        stats: { init: 1, love: 60 },
                        label: "设定伦恩好感 60",
                    },
                },
            ],
        },
        {
            id: "yl_d10_wren_danube_heist_scene",
            domainId: DOMAIN_ID,
            title: "伦恩多瑙河街豪宅劫案接单直达（Wren Heist Intro）",
            description: "联动剧情事件启动器沙盒直达酒吧内伦恩掏出豪宅蓝图邀约劫案开场（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["伦恩", "Wren", "多瑙河街", "豪宅劫案", "Wren Heist", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wren-heist-intro",
                        mode: "sandbox",
                        label: "伦恩豪宅劫案接单",
                    },
                },
            ],
        },

        // =========================================================================
        // 5. 麋鹿街秘密基地 & 全地图 4 路走私者截胡（森林 / 海滩 / 公交 / 下水道）(8 presets)
        // =========================================================================
        {
            id: "yl_d10_compound_infiltration_prep",
            domainId: DOMAIN_ID,
            title: "麋鹿街秘密基地通行整备（门禁卡 + 警戒清零 + 2 瓶催情药剂）",
            description: "解锁麋鹿街秘密基地发现与门禁权限、清零保安警戒度与三栋建筑搜刮冷却，同时备妥 2 瓶催情药剂可直接在中央建筑售出 £2,000，兼容审讯与药池线（Illicit Science / Mouth Sealed Shut / Neck Deep）。",
            kind: "action",
            executionKind: "instant",
            tags: ["麋鹿街", "秘密基地", "催情药剂", "门禁卡", "审讯", "Illicit Science", "Mouth Sealed Shut", "Neck Deep"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.compound.discovered", value: true, label: "已发现麋鹿街秘密基地" },
                            { path: "V.compound.card", value: true, label: "持有基地门禁卡" },
                            { path: "V.compound.allowed", value: true, label: "获准从大门安全通行" },
                            { path: "V.compound.alarm", value: 0, label: "基地保安警戒清零" },
                            { path: "V.compound.bluff", value: false, label: "重置虚张声势机会" },
                            { path: "V.compound.theft.centre", value: false, label: "中央建筑可再次探索" },
                            { path: "V.compound.theft.smoke", value: false, label: "烟雾建筑可再次探索" },
                            { path: "V.compound.theft.pipes", value: false, label: "粉色药池建筑可再次探索" },
                            { path: "V.phials_held", value: 2, label: "持有 2 瓶待售催情药剂" },
                            { path: "V.skulduggery", value: 600, label: "中央建筑撬锁诡术就绪 (600)" },
                        ],
                        summaryLabel: "解锁麋鹿街秘密基地通行、清零警戒并备妥 2 瓶待售催情药剂",
                    },
                },
            ],
        },
        {
            id: "yl_d10_compound_scene",
            domainId: DOMAIN_ID,
            title: "麋鹿街秘密基地大院直达（Elk Compound · 药池 / 放摄像头 / 售药）",
            description: "清零警戒并直达麋鹿街秘密基地大院，一键探索三栋实验建筑、放置 Mickey 隐藏摄像头或触发审讯线（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["麋鹿街", "秘密基地", "Elk Compound", "Illicit Science", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.compound.card", value: true, label: "基地门禁卡就绪" },
                            { path: "V.compound.alarm", value: 0, label: "保安警戒清零" },
                            { path: "V.compound.bluff", value: false, label: "重置唬骗机会" },
                            { path: "V.compound.theft.centre", value: false, label: "开放中央建筑" },
                            { path: "V.compound.theft.smoke", value: false, label: "开放烟雾建筑" },
                            { path: "V.compound.theft.pipes", value: false, label: "开放储罐药池建筑" },
                        ],
                        summaryLabel: "备妥麋鹿街秘密基地低警戒潜入状态",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Elk Compound",
                        label: "麋鹿街秘密基地大院",
                        preSetup: { location: "compound" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_4routes_window_prep",
            domainId: DOMAIN_ID,
            title: "全地图 4 路走私截胡今夜 21:30 就绪（情报已知 + 最低难度）",
            description: "将走私者倒计时归零（$smuggler_timer=0）、激活今夜定时提醒（$smuggler_known=1）、重置单人最低潜窃难度并将时钟调至 21:30，复制自定义可自由切换 forest/sewer/beach/bus 路线。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "走私者", "4路走私", "森林", "下水道", "海滩", "公交", "黑钱", "smugglers"],
            recommended: true,
            steps: [
                { blockId: "time_set_clock", params: { hour: 21, minute: 30 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.smuggler_timer", value: 0, label: "走私货运今夜发车 (0)" },
                            { path: "V.smuggler_known", value: 1, label: "已获知走私情报提醒" },
                            { path: "V.smuggler_location", value: "forest", label: "走私路线设为森林 (forest)" },
                            { path: "V.smuggler_stolen_stat", value: 0, label: "走私护卫重置为单人最低难度" },
                            { path: "V.skulduggery", value: 600, label: "诡术检定就绪 (600)" },
                        ],
                        summaryLabel: "激活今夜 21:30 走私者截胡窗口（单人最低难度 + 森林路线）",
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_forest_steal_scene",
            domainId: DOMAIN_ID,
            title: "走私者截胡 ①：森林路线篝火直达（Smuggler Forest）",
            description: "联动剧情事件启动器沙盒直达森林深处走私者篝火现场窃取 £2,000 发光金属管（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私者", "森林路线", "Smuggler Forest", "截胡", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:smuggler-forest",
                        mode: "sandbox",
                        label: "森林走私者截胡现场",
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_beach_rocks_scene",
            domainId: DOMAIN_ID,
            title: "走私者截胡 ②：海滩礁石路线夜间直达（Rocks）",
            description: "设定时钟至 21:30、锁定海滩礁石走私窗口（$smuggler_location='beach'）并直达海滩礁石，即刻窃取发光走私管（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私者", "海滩路线", "礁石", "截胡", "触发场景"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 21, minute: 30 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.smuggler_location", value: "beach", label: "走私路线设为海滩礁石" },
                            { path: "V.smuggler_timer", value: 0, label: "今夜走私窗口激活" },
                            { path: "V.smuggler_known", value: 1, label: "走私情报已知" },
                            { path: "V.smuggler_stolen_stat", value: 0, label: "单人最低窃取难度" },
                            { path: "V.skulduggery", value: 600, label: "诡术检定就绪" },
                        ],
                        summaryLabel: "锁定今夜 21:30 海滩礁石走私窗口",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Rocks",
                        label: "海滩礁石走私点",
                        preSetup: { location: "sea" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_bus_station_scene",
            domainId: DOMAIN_ID,
            title: "走私者截胡 ③：公交总站路线夜间直达（Bus Station）",
            description: "设定时钟至 21:30、锁定公交总站走私窗口（$smuggler_location='bus'）并跳过夜间杂乱随机事件，直达公交总站截胡（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私者", "公交路线", "公交总站", "截胡", "触发场景"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 21, minute: 30 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.smuggler_location", value: "bus", label: "走私路线设为公交总站" },
                            { path: "V.smuggler_timer", value: 0, label: "今夜走私窗口激活" },
                            { path: "V.smuggler_known", value: 1, label: "走私情报已知" },
                            { path: "V.smuggler_stolen_stat", value: 0, label: "单人最低窃取难度" },
                            { path: "V.eventskip", value: 1, label: "跳过路人随机干扰" },
                            { path: "V.skulduggery", value: 600, label: "诡术检定就绪" },
                        ],
                        summaryLabel: "锁定今夜 21:30 公交总站走私窗口",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Bus Station",
                        label: "公交总站走私点",
                        preSetup: { location: "town" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_sewers_algae_scene",
            domainId: DOMAIN_ID,
            title: "走私者截胡 ④：旧下水道藻区路线夜间直达（Sewers Algae）",
            description: "设定时钟至 21:30、锁定旧下水道走私窗口（$smuggler_location='sewer'）并解除摩根追逐，直达旧下水道藻区截胡走私者（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私者", "下水道路线", "旧下水道", "截胡", "触发场景"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 21, minute: 30 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.smuggler_location", value: "sewer", label: "走私路线设为旧下水道" },
                            { path: "V.smuggler_timer", value: 0, label: "今夜走私窗口激活" },
                            { path: "V.smuggler_known", value: 1, label: "走私情报已知" },
                            { path: "V.smuggler_stolen_stat", value: 0, label: "单人最低窃取难度" },
                            { path: "V.sewersintro", value: 1, label: "已熟悉旧下水道" },
                            { path: "V.sewerschased", value: 0, label: "暂停摩根追逐以免惊走走私者" },
                            { path: "V.sewersevent", value: 10, label: "推迟下水道随机事件" },
                            { path: "V.eventskip", value: 1, label: "跳过进门干扰事件" },
                            { path: "V.skulduggery", value: 600, label: "诡术检定就绪" },
                        ],
                        summaryLabel: "锁定今夜 21:30 旧下水道藻区走私窗口",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Sewers Algae",
                        label: "旧下水道藻区走私点",
                        preSetup: { location: "sewers" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_smuggler_den_scene",
            domainId: DOMAIN_ID,
            title: "地下走私者巢穴酒馆直达（Smuggler Pub / Leverage）",
            description: "联动剧情事件启动器沙盒直达走私者地下岩洞酒馆初入剧情，可体验持刀威慑脱身解锁「Leverage」成就（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["走私者", "地下酒馆", "岩洞", "Leverage", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:smuggler-pub-intro",
                        mode: "sandbox",
                        label: "走私者地下酒馆初入",
                    },
                },
            ],
        },

        // =========================================================================
        // 6. 全城 15 处商铺收银机潜撬、码头金条、康努达图斯扒窃与四片区入室盗窃 (10 presets)
        // =========================================================================
        {
            id: "yl_d10_skul_shops_reset_all_registers",
            domainId: DOMAIN_ID,
            title: "重置全城 15 处商铺收银机本周冷却 + 深夜撬锁神技（11 商铺全覆盖）",
            description: "清空全部 15 个可撬收银机商铺的本周已窃标记（$weekly.theft.* 覆盖购物中心/高街/海风/舞蹈室/脱衣舞厅/骑术/水疗/超市等）、解除服装店封禁、诡术拉满至 1000 并将时间调至 22:00。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "商铺", "收银机", "撬锁", "购物中心", "诡术", "盗窃"],
            recommended: true,
            steps: [
                { blockId: "time_set_clock", params: { hour: 22, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...ALL_15_SHOP_REGISTER_FLAGS.map(([key, label]) => ({
                                path: `V.weekly.theft.${key}`,
                                value: false,
                                label: `重置${label}冷却`,
                            })),
                            { path: "V.clothingShop.ban", value: 0, label: "解除服装店封禁" },
                            { path: "V.clothingShop.banExtension", value: false, label: "清除延期封禁" },
                            { path: "V.clothingShop.spotted", value: false, label: "清除保安警觉" },
                            { path: "V.skulduggery", value: 1000, label: "诡术拉满 (1000)" },
                        ],
                        summaryLabel: "重置全部 15 处商铺收银机本周撬锁冷却并将诡术拉满至 1000",
                    },
                },
            ],
        },
        {
            id: "yl_d10_docks_gold_shipment_prep",
            domainId: DOMAIN_ID,
            title: "码头夜间金条走私全 9 区标明（Employee Benefits · £3,000 金条）",
            description: "将时间调至 22:00、清零码头安保警戒并将全 9 个集装箱扇区（NW–SE）标明为已知金条货柜（$skul_dock[区]={contents:'gold',state:'known'}），潜入开启任意货柜即得金条与成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["码头", "金条", "夜间潜行", "集装箱", "黑钱", "Employee Benefits"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 22, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skul_dock_init", value: 1, label: "码头货柜布局已初始化" },
                            { path: "V.dock_security", value: 0, label: "码头夜间警戒清零" },
                            { path: "V.skulduggery", value: 800, label: "诡术撬锁就绪 (800)" },
                            ...ALL_9_DOCK_SECTORS.flatMap(sec => [
                                { path: `V.skul_dock.${sec}.contents`, value: "gold", label: `码头 ${sec} 区货柜设为金条` },
                                { path: `V.skul_dock.${sec}.state`, value: "known", label: `码头 ${sec} 区白天已探明` },
                            ]),
                        ],
                        summaryLabel: "将码头全 9 个集装箱扇区标明为已知金条并清零安保警戒",
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_docks_sneak_scene",
            domainId: DOMAIN_ID,
            title: "码头夜间潜入窃金入口直达（Docks Sneak Start）",
            description: "将时间调至 22:00 并补足诡术 800，直达码头侧门铁锁入口开展夜间集装箱盗金行动（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["码头", "夜间潜行", "金条", "Docks Sneak Start", "Employee Benefits", "触发场景"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 22, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 800, label: "诡术撬锁就绪 (800)" },
                        ],
                        summaryLabel: "备妥码头夜间撬锁诡术",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Docks Sneak Start",
                        label: "码头夜间潜入侧门",
                        preSetup: { location: "docks", vars: { "V.bus": "mer" } },
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_connudatus_pickpocket_scene",
            domainId: DOMAIN_ID,
            title: "康努达图斯街扒窃与夜间偷窃直达（Connudatus Street Thievery）",
            description: "将诡术提升至 800 并直达康努达图斯街扫描路人钱包、游客相机与醉汉行窃场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["康努达图斯街", "扒窃", "偷钱包", "盗窃", "诡术", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 800, label: "扒窃诡术就绪 (800)" },
                        ],
                        summaryLabel: "备妥街头扒窃诡术",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Connudatus Street Thievery",
                        label: "康努达图斯街街头扒窃",
                        preSetup: { location: "town" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_flats_panic_room_prep",
            domainId: DOMAIN_ID,
            title: "巴布街公寓入室安保陷阱与逃脱前置（Panic Room）",
            description: "将盗窃犯罪度设为 600（满足公寓铁闸警报陷阱 >=500 触发门槛），同步备齐诡术 800、运动 800 与布绳进度，便于轻松触发并逃出巴布街安保密室。",
            kind: "action",
            executionKind: "instant",
            tags: ["巴布街公寓", "入室盗窃", "安保警报", "Panic Room", "逃脱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.crime.thievery.current", value: 600, label: "盗窃犯罪度满足公寓警报门槛 (>=500)" },
                            { path: "V.skulduggery", value: 800, label: "撬锁诡术就绪 (800)" },
                            { path: "V.athletics", value: 800, label: "窗台绳降运动就绪 (800)" },
                            { path: "V.flats_alarm_fabric", value: 3, label: "逃生布绳进度预设" },
                            { path: "V.flats_alarm_time", value: 5, label: "警方抵达倒计时 5 分钟" },
                        ],
                        summaryLabel: "备妥巴布街公寓安保密室（Panic Room）触发与逃脱属性",
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_flats_lock_scene",
            domainId: DOMAIN_ID,
            title: "巴布街公寓入室撬锁直达（Flats Lock / Panic Room）",
            description: "补足诡术 600 并直达巴布街公寓房门撬锁入口（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "入室盗窃", "撬锁", "Panic Room", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 600, label: "公寓撬锁诡术就绪 (600)" },
                        ],
                        summaryLabel: "备妥巴布街公寓撬锁诡术",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Flats Lock",
                        label: "巴布街公寓撬锁入口",
                        preSetup: { location: "flats" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_domus_lock_scene",
            domainId: DOMAIN_ID,
            title: "宅邸街（Domus）民宅夜间撬锁直达（Domus House Lock）",
            description: "补足诡术 600 并直达宅邸街住宅门锁潜入场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["宅邸街", "多姆斯街", "入室盗窃", "撬锁", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 600, label: "民宅撬锁诡术就绪 (600)" },
                        ],
                        summaryLabel: "备妥宅邸街民宅撬锁诡术",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Domus House Lock",
                        label: "宅邸街民宅撬锁入口",
                        preSetup: { location: "town" },
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_danube_manor_scene",
            domainId: DOMAIN_ID,
            title: "多瑙河街豪宅潜行窃盗直达（Danube House Sneak）",
            description: "联动剧情事件启动器沙盒直达多瑙河街富人区豪宅室内窃盗事件池（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多瑙河街", "豪宅", "入室盗窃", "酒窖", "保险箱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:danube-house-sneak",
                        mode: "sandbox",
                        label: "多瑙河街豪宅入室潜行",
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_farmland_manor_usb_scene",
            domainId: DOMAIN_ID,
            title: "农田庄园地下室窃取敏感 U 盘直达（Farmland Manors 4）",
            description: "联动剧情事件启动器点播农田庄园潜入第 4 号事件（地下室甲虫机器与含兰德里敏感 U 盘的笔记本电脑，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["农田庄园", "入室盗窃", "敏感U盘", "笔记本", "兰德里", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:farmland-manors-sneak:farmland-manors-4",
                        mode: "live",
                        label: "农田庄园地下室敏感 U 盘",
                    },
                },
            ],
        },
        {
            id: "yl_d10_skul_shop_register_scene",
            domainId: DOMAIN_ID,
            title: "商铺深夜撬收银机直达（Riding School Register）",
            description: "联动剧情事件启动器沙盒直达商铺收银机撬锁实景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商铺", "收银机", "撬锁", "盗窃", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:riding-school-register",
                        mode: "sandbox",
                        label: "商铺收银机撬锁",
                    },
                },
            ],
        },

        // =========================================================================
        // 7. 0.5.13 贝利房租、欠款、卖罗宾、帮派营救与打手怒火 / 区域陷阱调控 (7 presets)
        // =========================================================================
        {
            id: "yl_d10_bailey_thug_calm_and_clear_traps",
            domainId: DOMAIN_ID,
            title: "平息贝利打手怒火 + 清空全城区域陷阱 & 欠租清零",
            description: "将 0.5.13 贝利打手怒火等级归零（$rentThug.anger=0）、清空全城街道封锁陷阱（$rentThug.traps=[]）、清除拒付追讨欠款并将交租期限延至 7 天，街头与公交恢复安宁。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "贝利", "打手", "怒火清零", "区域陷阱", "房租", "rentThug"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentThug.anger", value: 0, label: "打手怒火等级清零 (0)" },
                            { path: "V.rentThug.angerCountdown", value: 0, label: "怒火倒计时清零" },
                            { path: "V.rentThug.traps", value: [], label: "清空全城打手埋伏陷阱" },
                            { path: "V.baileyRefusedToPay", value: 0, label: "清除拒付追讨状态" },
                            { path: "V.baileyRefusedToPayTotal", value: 0, label: "清零累计拒付欠款" },
                            { path: "V.rentMoney", value: 0, label: "本期房租清零 (£0)" },
                            { path: "V.rentTime", value: 7, label: "交租剩余天数设为 7 天" },
                            { path: "V.baileydefeatedchain", value: 0, label: "重置击退贝利连胜" },
                            { path: "V.temple_bailey_known", value: 0, label: "重置圣殿贝利追债认知" },
                        ],
                        summaryLabel: "平息 0.5.13 贝利打手怒火、清空全城陷阱并清零本期房租欠款",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_make_rent_due_and_max_thug",
            domainId: DOMAIN_ID,
            title: "立即触发贝利房租逾期 + 打手怒火满级 Lv.5（Make Rent Due / Max Thug Anger）",
            description: "精确复刻官方调试指令：将房租置为逾期（$rentTime=-1）且贝利打手怒火拉满至最高头号目标 Lv.5（$rentThug.anger=5），在街道与公交高概率触发多小队围堵与「Thugged It Out」决战。",
            kind: "action",
            executionKind: "instant",
            tags: ["贝利", "房租逾期", "打手怒火", "头号目标", "Make Rent Due", "Max Thug Anger", "Thugged It Out"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentTime", value: -1, label: "房租立即逾期 (-1 天)" },
                            { path: "V.rentMoney", value: 30000, label: "设定欠缴房租 £300" },
                            { path: "V.baileyRefusedToPay", value: 1, label: "激活贝利追讨状态" },
                            { path: "V.rentThug.anger", value: 5, label: "打手怒火拉满至 Lv.5" },
                            { path: "V.rentThug.angerCountdown", value: 0, label: "怒火倒计时清零" },
                            { path: "V.rentThug.traps", value: [], label: "初始化全城区域陷阱表" },
                        ],
                        summaryLabel: "触发贝利房租逾期并将打手怒火等级拉满至 Lv.5",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_selling_robin_prep",
            domainId: DOMAIN_ID,
            title: "贝利卖罗宾危机 & 帮派毒贩营救线前置（Bailey Selling Robin / Sour Dealing）",
            description: "精确复刻官方调试条件（$rentTime=0、$baileydefeatedchain=3、$robinpaid=1、$robinromance=1）以在孤儿院触发贝利以罗宾相胁剧情，并开启兴奋剂帮派线索（$stimdealerknown=1）备妥「Sour Dealing」。",
            kind: "action",
            executionKind: "instant",
            tags: ["贝利", "罗宾", "卖罗宾", "讨债", "帮派", "Bailey selling Robin", "Sour Dealing"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentTime", value: 0, label: "今日交租到期 (0)" },
                            { path: "V.baileydefeatedchain", value: 3, label: "连续击退贝利次数设为 3" },
                            { path: "V.robinpaid", value: 1, label: "罗宾代付房租标记" },
                            { path: "V.robinromance", value: 1, label: "罗宾恋人标记" },
                            { path: "V.robinfirstrentfight", value: 0, label: "允许触发罗宾押走冲突" },
                            { path: "V.robindebtknown", value: 1, label: "知晓罗宾欠债" },
                            { path: "V.mathsproject", value: "ongoing", label: "数学竞赛进行中" },
                            { path: "V.stimdealerknown", value: 1, label: "解锁牛津街小巷毒贩帮派线" },
                            { path: "V.mathsstim", value: 3, label: "备妥 3 份兴奋剂样本" },
                        ],
                        summaryLabel: "备妥贝利威胁卖罗宾剧情与毒贩帮派营救线前置",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Robin",
                        stats: { init: 1, love: 80 },
                        label: "确保罗宾已出场且高好感",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_thug_confront_scene",
            domainId: DOMAIN_ID,
            title: "贝利满怒打手街头多队围堵直达（Thugged It Out）",
            description: "联动剧情事件启动器沙盒点播 0.5.13 贝利满怒打手街头当面围堵决战，击败或榨干全部小队即可解锁「Thugged It Out」（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["贝利", "打手", "街头围堵", "0.5.13", "Thugged It Out", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventsstreet:thugconfront",
                        mode: "sandbox",
                        label: "贝利打手满怒当面围堵",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_bus_thug_scene",
            domainId: DOMAIN_ID,
            title: "公交车贝利打手拦截搜查直达（Bus Thug Inspection）",
            description: "联动剧情事件启动器沙盒直达 0.5.13 公交车厢贝利打手盘查与逃脱拦截剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["贝利", "打手", "公交", "拦截", "0.5.13", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bus-thug-inspection-leave",
                        mode: "sandbox",
                        label: "公交车贝利打手拦截",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_rent_intro_scene",
            domainId: DOMAIN_ID,
            title: "贝利孤儿院每周讨租直达（Bailey Test / Rent Intro）",
            description: "联动剧情事件启动器沙盒直达贝利上门讨租核心事件入口（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["贝利", "讨租", "房租", "Bailey Test", "Rent Intro", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:rent-intro",
                        mode: "sandbox",
                        label: "贝利每周讨租",
                    },
                },
            ],
        },
        {
            id: "yl_d10_bailey_temple_conflict_scene",
            domainId: DOMAIN_ID,
            title: "圣殿贝利讨债对峙直达（Temple Bailey）",
            description: "联动剧情事件启动器就地直达圣殿内贝利与约旦、主教之手的讨债冲突剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["贝利", "圣殿", "约旦", "讨债", "Temple Bailey", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:temple-bailey-intro-nod",
                        mode: "live",
                        label: "圣殿贝利讨债冲突",
                    },
                },
            ],
        },

        // =========================================================================
        // 8. 状态监控 Watchers (8 presets)
        // =========================================================================
        {
            id: "yl_d10_watcher_crime_current",
            domainId: DOMAIN_ID,
            title: "当前总犯罪证据监控（满 1000 触发通缉）",
            description: "实时汇总全部 10 类罪名的当前警方证据值（crimeSumCurrent），提前预警 1000 逮捕线与 5000 通缉令线。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["高频", "状态监控", "犯罪", "通缉", "证据"],
            recommended: true,
            metric: { metricId: "crime_total_current", params: {} },
        },
        {
            id: "yl_d10_watcher_bailey_thug_anger",
            domainId: DOMAIN_ID,
            title: "贝利打手怒火等级监控（0–5 级）",
            description: "实时观察 0.5.13 贝利打手搜捕怒火等级（$rentThug.anger），随时掌握街头与公交遭遇埋伏的风险。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["高频", "状态监控", "贝利", "打手", "怒火", "rentThug"],
            recommended: true,
            metric: { metricId: "bailey_thug_anger", params: {} },
        },
        {
            id: "yl_d10_watcher_mickey_progress",
            domainId: DOMAIN_ID,
            title: "黑客 Mickey 名声委托进度监控",
            description: "实时显示已完成 Mickey 名声操控委托项数与当前接单状态（可接委托 / 进行中 / 可交付 / 冷却中 / 躲藏中）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "Mickey", "米奇", "名声委托", "黑客"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "hacker", stat: "love" } },
        },
        {
            id: "yl_d10_watcher_blackmoney",
            domainId: DOMAIN_ID,
            title: "随身未销赃黑钱监控（$blackmoney）",
            description: "实时显示随身携带的待销赃黑市赃物估值（£），提醒及时找兰德里变现以免被警方搜身没收。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "黑钱", "销赃", "兰德里", "blackmoney"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.blackmoney" } },
        },
        {
            id: "yl_d10_watcher_community_service",
            domainId: DOMAIN_ID,
            title: "警局剩余社区劳动天数监控（$community_service）",
            description: "钉选侧边栏追踪剩余警局社区劳动天数，防止漏签触发妨碍司法加罪。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "警局", "社区劳动", "community_service"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.community_service" } },
        },
        {
            id: "yl_d10_watcher_smuggler_route",
            domainId: DOMAIN_ID,
            title: "走私者本轮出没路线监控（$smuggler_location）",
            description: "实时查看本轮走私者货运路线（forest / sewer / beach / bus），免去酒吧打听盲找。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "走私者", "4路走私", "smuggler_location"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.smuggler_location" } },
        },
        {
            id: "yl_d10_watcher_estate_win_streak",
            domainId: DOMAIN_ID,
            title: "雷米庄园扑克连胜场次监控（$estatePersistent.winStreak）",
            description: "实时查看荒原庄园 Blackjack 当前连胜计数，精准把握 5 连胜（Five in a Row）成就进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "荒原庄园", "黑杰克", "连胜", "Five in a Row"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.estatePersistent.winStreak" } },
        },
        {
            id: "yl_d10_watcher_compound_alarm",
            domainId: DOMAIN_ID,
            title: "麋鹿街秘密基地警戒等级监控（$compound.alarm）",
            description: "潜入麋鹿街基地布设摄像头或偷窃时实时观察保安警戒等级（0=松懈，3=高度戒备）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "麋鹿街", "秘密基地", "警戒度", "compound"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.compound.alarm" } },
        },

        // =========================================================================
        // 9. 自动守护 Auto-Guards (5 presets)
        // =========================================================================
        {
            id: "yl_d10_guard_auto_clear_wanted_crime",
            domainId: DOMAIN_ID,
            title: "通缉红线自动洗白犯罪证据守护（过场检查）",
            description: "每次过场检查：当当前总犯罪证据 >= 900（逼近 1000 通缉逮捕线）时自动清零全部 10 类犯罪证据与通缉事件（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["高频", "自动守护", "犯罪", "防通缉", "防逮捕"],
            recommended: true,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "crime_total_current", params: {}, op: ">=", value: 900 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildClearAllCrimesAssignments(),
                        summaryLabel: "自动清零全部 10 类犯罪证据避免触发警方通缉",
                    },
                },
            ],
        },
        {
            id: "yl_d10_guard_auto_calm_bailey_thugs",
            domainId: DOMAIN_ID,
            title: "贝利打手怒火自动归零与清陷阱守护（过场检查）",
            description: "每次过场检查：当 0.5.13 贝利打手怒火 >= 1 时自动平息怒火至 0、清空全城区域埋伏陷阱并清除拒付追讨标记。",
            kind: "guard",
            executionKind: "instant",
            tags: ["高频", "自动守护", "贝利", "打手", "区域陷阱", "rentThug"],
            recommended: true,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "bailey_thug_anger", params: {}, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentThug.anger", value: 0, label: "打手怒火清零" },
                            { path: "V.rentThug.angerCountdown", value: 0, label: "怒火倒计时清零" },
                            { path: "V.rentThug.traps", value: [], label: "清空打手区域陷阱" },
                            { path: "V.baileyRefusedToPay", value: 0, label: "清除拒付追讨标记" },
                        ],
                        summaryLabel: "自动平息贝利打手怒火并清空全城区域埋伏陷阱",
                    },
                },
            ],
        },
        {
            id: "yl_d10_guard_auto_suppress_compound_alarm",
            domainId: DOMAIN_ID,
            title: "麋鹿街基地潜行自动消警守护（过场检查）",
            description: "每次过场检查：当麋鹿街基地保安警戒度 >= 1 时自动归零并重置唬骗次数，保障放置 4 枚摄像头与盗取晶体零风险。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "麋鹿街", "秘密基地", "消警", "潜行"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.compound.alarm" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.compound.alarm", value: 0, label: "基地警戒归零" },
                            { path: "V.compound.bluff", value: false, label: "恢复唬骗机会" },
                        ],
                        summaryLabel: "自动消除麋鹿街基地警戒等级",
                    },
                },
            ],
        },
        {
            id: "yl_d10_guard_auto_clear_blackjack_suspicion",
            domainId: DOMAIN_ID,
            title: "荒原庄园扑克出千怀疑度自动归零守护（过场检查）",
            description: "每次过场检查：当庄园扑克怀疑度 >= 40 时自动归零并保持安全牌组计数，避免伦恩翻脸扣衣或抓捕。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "荒原庄园", "扑克", "防怀疑", "伦恩"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.estatePersistent.suspicion" }, op: ">=", value: 40 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.estatePersistent.suspicion", value: 0, label: "扑克怀疑度归零" },
                            { path: "V.estatePersistent.newDeckTimer", value: 3, label: "牌组换新计时保持 3" },
                        ],
                        summaryLabel: "自动清除荒原庄园扑克出千怀疑度",
                    },
                },
            ],
        },
        {
            id: "yl_d10_guard_auto_clear_community_service",
            domainId: DOMAIN_ID,
            title: "每日自动豁免社区劳动 & 压制负面受侵名声守护（按日检查）",
            description: "每日结算检查：若仍有待执行社区劳动（>= 1 天）或受侵名声 >= 400（触发酒吧/街头恶徒纠缠线），自动豁免劳动并压制受侵名声。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "社区劳动", "名声压制", "每日检查"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.community_service" }, op: ">=", value: 1 },
                { metricId: "fame_stat", params: { fameType: "rape" }, op: ">=", value: 400 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.community_service", value: 0, label: "豁免剩余社区劳动" },
                            { path: "V.community_service_done", value: 1, label: "标记今日已完成" },
                            { path: "V.fame.rape", value: 0, label: "受侵名声清零" },
                        ],
                        summaryLabel: "自动豁免剩余社区劳动并清零高危受侵名声",
                    },
                },
            ],
        },
    ];

    return {
        domainId: DOMAIN_ID,
        presets,
    };
});
