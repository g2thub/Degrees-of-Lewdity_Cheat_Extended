/**
 * Deep Gameplay Presets — Domain D12B:
 * 全 40 位具名及持久化 NPC 关系与专属支线前置 (DoL 0.5.13.8 verified).
 *
 * Covers 100% of all 32 Named NPCs (10 Love Interests + 22 town/school/antagonist/supernatural NPCs)
 * and all 8 Persistent Semi-Named NPCs (anxious_guard, methodical_guard, relaxed_guard, veteran_guard,
 * scarred_inmate, tattooed_inmate, hacker [Mickey], manager [Office Manager]), including love interest
 * slots, love locket, banishment recovery, hidden character questlines, multi-NPC crossovers, watchers,
 * and auto-guards.
 *
 * Registers cleanly into setup.CEYanlingPresets.registerDomain("D12B", presets)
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
        const ns = ".CEYanlingPresets_D12B";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D12B";

    const AVERY_KITCHEN_NORMAL_STOCK = Object.freeze([
        "salt",
        "vegetable_oil",
        "bottle_of_milk",
        "flour",
        "chicken_egg",
        "beef",
        "pork",
        "truffle",
        "cream",
        "tomato",
        "red_wine",
        "white_wine",
        "rice",
        "chilli_pepper",
        "banana",
    ]);

    const PRISON_DEFAULT_PUNISHMENTS = Object.freeze([
        "free use",
        "nude",
        "blindfold",
        "topless",
        "leash",
        "underwear",
        "cuffs",
        "bottomless",
        "gag",
        "bindings",
        "rut",
    ]);

    const PRESETS = Object.freeze([
        // ============================================================
        // A. 恋爱总控、全 10 攻略位解锁、恋爱吊坠与驱逐挽回
        // ============================================================
        {
            id: "yl_d12b_unlock_all_10_love_interests",
            domainId: DOMAIN_ID,
            title: "全 10 位核心可攻略角色：一键解锁恋爱位与满好感",
            description: "同步满足 Robin、Whitney、Kylar、Sydney、Eden、Avery、Black Wolf、Great Hawk、Alex、Gwylan 全部 10 位核心角色的恋爱判定条件并开启全部 3 个恋爱槽位（支持 Love Triangles / Love Trapezoids，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["恋爱总控", "全攻略", "10攻略位", "Love Triangles", "Love Trapezoids", "好感"],
            recommended: true,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Robin", stats: { love: 100, lust: 80, dom: 80, trauma: 0, state: "active" }, label: "罗宾满好感与活跃状态" } },
                { blockId: "set_npc_flags", params: { npc: "Whitney", stats: { love: 30, lust: 100, dom: 20, state: "active" }, label: "惠特尼满好感与活跃状态" } },
                { blockId: "set_npc_flags", params: { npc: "Kylar", stats: { love: 100, lust: 100, rage: 0, state: "active" }, label: "凯拉尔满好感与零嫉妒" } },
                { blockId: "set_npc_flags", params: { npc: "Sydney", stats: { love: 150, lust: 50, state: "active" }, label: "悉尼满好感与活跃状态" } },
                { blockId: "set_npc_flags", params: { npc: "Eden", stats: { love: 200, lust: 100, dom: 50, state: "active" }, label: "伊甸满好感与活跃状态" } },
                { blockId: "set_npc_flags", params: { npc: "Avery", stats: { love: 100, rage: 0, dom: 50, state: "active" }, label: "艾弗里满好感与平息怒火" } },
                { blockId: "set_npc_flags", params: { npc: "Black Wolf", stats: { love: 150, state: "active" }, label: "黑狼满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Great Hawk", stats: { love: 100, dom: 60, state: "active" }, label: "巨鹰满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Alex", stats: { love: 100, lust: 100, dom: 50, state: "active" }, label: "艾利克斯满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Gwylan", stats: { lust: 80, dom: 100, state: "active" }, label: "格威兰高思慕与活跃状态" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.awarelevel", value: 3, label: "解锁全部 3 个恋爱槽位" },
                            { path: "V.loveInterest.primary", value: "Robin", label: "主恋爱对象" },
                            { path: "V.loveInterest.secondary", value: "Sydney", label: "第二恋爱对象" },
                            { path: "V.loveInterest.tertiary", value: "Kylar", label: "第三恋爱对象" },
                            { path: "V.attitudesControl.unlockLoveInterest1", value: true, label: "恋爱槽位 1 解锁标记" },
                            { path: "V.attitudesControl.unlockLoveInterest2", value: true, label: "恋爱槽位 2 解锁标记" },
                            { path: "V.attitudesControl.unlockLoveInterest3", value: true, label: "恋爱槽位 3 解锁标记" },
                            { path: "V.robinromance", value: 1, label: "罗宾恋爱旗标" },
                            { path: "V.whitneyromance", value: 1, label: "惠特尼恋爱旗标" },
                            { path: "V.kylarenglish", value: 1, label: "凯拉尔校园相识旗标" },
                            { path: "V.sydneyromance", value: 1, label: "悉尼恋爱旗标" },
                            { path: "V.syndromeeden", value: 1, label: "伊甸依恋旗标" },
                            { path: "V.auriga_artefact", value: "Avery", label: "艾弗里御夫石旗标" },
                            { path: "V.syndromewolves", value: 1, label: "狼群依恋旗标" },
                            { path: "V.deviancy", value: 35, label: "异种癖达到 3 级门槛" },
                            { path: "V.syndromebird", value: 1, label: "巨鹰依恋旗标" },
                            { path: "V.farm_stage", value: 7, label: "艾利克斯农场恋爱阶段" },
                            { path: "V.farm.aggro", value: 0, label: "雷米侵扰度归零" },
                            { path: "V.farm.clearing", value: 100, label: "农田开垦进度" },
                            { path: "V.farm.milking.catchChance", value: 0, label: "农场挤奶警觉基底" },
                            { path: "V.farm.milking.caught", value: false, label: "农场挤奶捕获标记" },
                            { path: "V.farm.beasts.horses", value: 15, label: "马匹敬意" },
                            { path: "V.farm.beasts.pigs", value: 15, label: "猪群敬意" },
                            { path: "V.farm.beasts.cattle", value: 15, label: "牛群敬意" },
                            { path: "V.farm.beasts.dogs", value: 15, label: "猎犬敬意" },
                            { path: "V.gwylan.stage", value: 5, label: "格威兰关系阶段" },
                            { path: "V.gwylan.progress", value: 100, label: "格威兰进度" },
                            { path: "V.gwylan.sea", value: 10, label: "格威兰观海次数" },
                            { path: "V.gwylan.wary", value: 0, label: "格威兰戒备归零" },
                            { path: "V.gwylan.robin", value: 5, label: "格威兰罗宾互动度" },
                            { path: "V.gwylan.purged", value: 1, label: "森林净化次数" },
                            { path: "V.gwylan.requestCount", value: 5, label: "格威兰委托完成数" },
                            { path: "V.gwylan.requestDone", value: true, label: "格威兰委托就绪" },
                            { path: "V.gwylan.request", value: {}, label: "格威兰委托槽初始化" },
                            { path: "V.gwylan.timer", value: {}, label: "格威兰计时器初始化" },
                        ],
                        summaryLabel: "同步全部 10 位核心角色的恋爱判定条件与 3 恋爱槽位",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.gwylanSeen",
                        items: ["talk_intro", "yearning", "partners", "romance"],
                        label: "加入格威兰伴侣与思慕见证标记",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.gwylanTalked",
                        items: ["shop"],
                        label: "初始化格威兰对话记录",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_banish_recovery_all_npcs",
            domainId: DOMAIN_ID,
            title: "全具名 NPC 驱逐 / 囚禁 / 失联一键挽回",
            description: "将可能被驱逐、关入地牢、送入监狱、遭冷落或失踪的具名 NPC（Whitney / Kylar / Avery / Gwylan / Wren / Robin）统一恢复为活跃状态并清除怒气与伤势（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["挽回", "驱逐恢复", "活跃状态", "惠特尼", "凯拉尔", "艾弗里", "格威兰", "罗宾"],
            recommended: true,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Whitney", stats: { state: "active" }, label: "惠特尼恢复活跃（解除地牢/枷台）" } },
                { blockId: "set_npc_flags", params: { npc: "Kylar", stats: { state: "active", rage: 0 }, label: "凯拉尔恢复活跃（解除监狱并清零嫉妒）" } },
                { blockId: "set_npc_flags", params: { npc: "Avery", stats: { state: "active", rage: 0 }, label: "艾弗里恢复活跃（解除决裂驱逐）" } },
                { blockId: "set_npc_flags", params: { npc: "Gwylan", stats: { state: "active" }, label: "格威兰恢复活跃（解除冷战）" } },
                { blockId: "set_npc_flags", params: { npc: "Wren", stats: { state: "active" }, label: "雷恩恢复活跃" } },
                { blockId: "set_npc_flags", params: { npc: "Robin", stats: { state: "active", trauma: 0 }, label: "罗宾恢复活跃并清零创伤" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.robinmissing", value: 0, label: "清除罗宾失踪状态" },
                            { path: "V.robindebtevent", value: 0, label: "重置罗宾欠款危机" },
                            { path: "V.avery_injury", value: 0, label: "清除艾弗里伤势限制" },
                            { path: "V.averyragerevealed", value: 0, label: "重置艾弗里暴怒标记" },
                            { path: "V.whitney_home_timer", value: 0, label: "重置惠特尼家访冷却" },
                            { path: "V.daily.gwylan.locked", value: 0, label: "解除格威兰店铺当日闭门" },
                        ],
                        summaryLabel: "全面解除具名 NPC 的失踪、冷却与驱逐标记",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_love_locket_and_virginity_prep",
            domainId: DOMAIN_ID,
            title: "恋爱吊坠互动 + 全员贞洁与 10 大最爱美食礼包",
            description: "恢复主角全部贞洁（便于刷取各角色初夜与 First Kiss 成就）、重置悉尼与凯拉尔的恋爱吊坠触发冷却，并向背包食物库存补充全 10 位攻略角色的最爱手作料理各 5 份（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["恋爱吊坠", "初吻", "贞洁", "最爱美食", "送礼", "成就", "locket"],
            recommended: false,
            steps: [
                { blockId: "trait_restore_virginity", params: { target: "all" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.daily.sydney.lovelocket", value: 0, label: "重置悉尼恋爱吊坠今日冷却" },
                            { path: "V.weekly.kylarLocketBreakIn", value: 0, label: "重置凯拉尔吊坠夜潜冷却" },
                            { path: "V.foodstuff.sticky_toffee_pudding.amount", value: 5, label: "粘太妃布丁（罗宾/伊甸最爱）" },
                            { path: "V.foodstuff.pizza.amount", value: 5, label: "披萨（惠特尼最爱）" },
                            { path: "V.foodstuff.chicken_vindaloo.amount", value: 5, label: "咖喱鸡（惠特尼最爱）" },
                            { path: "V.foodstuff.chilli_con_carne.amount", value: 5, label: "辣肉酱（凯拉尔最爱）" },
                            { path: "V.foodstuff.bakewell_tart.amount", value: 5, label: "贝克韦尔塔（凯拉尔最爱）" },
                            { path: "V.foodstuff.apple_crumble.amount", value: 5, label: "苹果酥（悉尼/艾利克斯最爱）" },
                            { path: "V.foodstuff.souffle.amount", value: 5, label: "舒芙蕾（艾弗里最爱）" },
                            { path: "V.foodstuff.linguine.amount", value: 5, label: "意面（艾弗里最爱）" },
                            { path: "V.foodstuff.steak.amount", value: 5, label: "牛排（艾弗里/伊甸/艾利克斯/黑狼/巨鹰最爱）" },
                            { path: "V.foodstuff.full_english_breakfast.amount", value: 5, label: "英式早餐（艾利克斯最爱）" },
                            { path: "V.foodstuff.plum_pudding.amount", value: 5, label: "梅子布丁（格威兰最爱）" },
                            { path: "V.foodstuff.valentines_chocolate.amount", value: 5, label: "情人节巧克力" },
                        ],
                        summaryLabel: "重置恋爱吊坠冷却并补齐全部 10 位攻略角色最爱食物",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_all_named_npcs_max_bond",
            domainId: DOMAIN_ID,
            title: "全 22 位城镇 / 校园 / 反派 / 超自然具名 NPC 好感拉满",
            description: "一键同步提升除 10 位核心攻略角色外的全部 22 位具名 NPC 好感与关键关系，确保全部 32 位具名 NPC 关系均处于高互动就绪状态（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["全NPC", "32具名NPC", "好感", "信任", "教职员", "城镇要员", "超自然"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Bailey", stats: { love: 50 }, label: "贝利好感" } },
                { blockId: "set_npc_flags", params: { npc: "Briar", stats: { love: 100 }, label: "布莱尔好感" } },
                { blockId: "set_npc_flags", params: { npc: "Charlie", stats: { love: 50 }, label: "查理好感" } },
                { blockId: "set_npc_flags", params: { npc: "Darryl", stats: { love: 50 }, label: "达里尔好感" } },
                { blockId: "set_npc_flags", params: { npc: "Doren", stats: { love: 100 }, label: "多伦好感" } },
                { blockId: "set_npc_flags", params: { npc: "Harper", stats: { love: 100 }, label: "哈珀好感" } },
                { blockId: "set_npc_flags", params: { npc: "Jordan", stats: { love: 100 }, label: "约旦好感" } },
                { blockId: "set_npc_flags", params: { npc: "Landry", stats: { love: 100 }, label: "兰德里好感" } },
                { blockId: "set_npc_flags", params: { npc: "Leighton", stats: { love: 100 }, label: "莱顿好感" } },
                { blockId: "set_npc_flags", params: { npc: "Mason", stats: { love: 50, lust: 80 }, label: "梅森好感与性欲" } },
                { blockId: "set_npc_flags", params: { npc: "Morgan", stats: { love: 100 }, label: "摩根好感" } },
                { blockId: "set_npc_flags", params: { npc: "Niki", stats: { love: 100 }, label: "尼基好感" } },
                { blockId: "set_npc_flags", params: { npc: "Quinn", stats: { love: 100 }, label: "奎因好感" } },
                { blockId: "set_npc_flags", params: { npc: "Remy", stats: { love: 100 }, label: "雷米好感" } },
                { blockId: "set_npc_flags", params: { npc: "River", stats: { love: 50 }, label: "里弗好感" } },
                { blockId: "set_npc_flags", params: { npc: "Sam", stats: { love: 50 }, label: "萨姆好感" } },
                { blockId: "set_npc_flags", params: { npc: "Sirris", stats: { love: 100 }, label: "西里斯好感" } },
                { blockId: "set_npc_flags", params: { npc: "Winter", stats: { love: 100 }, label: "温特好感" } },
                { blockId: "set_npc_flags", params: { npc: "Wren", stats: { love: 50, state: "active" }, label: "雷恩好感" } },
                { blockId: "set_npc_flags", params: { npc: "Ivory Wraith", stats: { love: 50, lust: 20 }, label: "象牙幽灵关系" } },
                { blockId: "set_npc_flags", params: { npc: "Zephyr", stats: { love: 100, lust: 80 }, label: "泽菲尔好感与性欲" } },
                { blockId: "set_npc_flags", params: { npc: "Night Monster", stats: { love: 50 }, label: "梦魇关系" } },
            ],
        },

        // ============================================================
        // B. 10 位核心可攻略角色专属支线前置与一键直达
        // ============================================================

        // --- ① Robin (罗宾) ---
        {
            id: "yl_d12b_robin_romance_stall_cd_prep",
            domainId: DOMAIN_ID,
            title: "罗宾：满好感恋爱 + 游戏机 + 女装与摊位欠款全免",
            description: "拉满罗宾好感、性欲与自信并清零创伤，开启恋爱与留条、解锁游戏机与女装支线（Robin's Song）、代付贝利欠款并备齐摊位资金与粘太妃布丁（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["罗宾", "Robin", "女装", "游戏机", "摆摊", "欠款", "Robin's Song", "Hungry Orphan"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Robin",
                        stats: { love: 100, lust: 100, dom: 100, trauma: 0, state: "active", cdquest: 1, crossdressing: 5 },
                        label: "罗宾满好感/信心/女装进度",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.robinromance", value: 1, label: "罗宾恋爱路线开启" },
                            { path: "V.robinnote", value: 1, label: "罗宾卧室留条已读" },
                            { path: "V.robinconsoleintro", value: 1, label: "罗宾游戏机初遇" },
                            { path: "V.robinconsole", value: 1, label: "罗宾游戏机在位" },
                            { path: "V.robinpaid", value: 1, label: "已为罗宾代付贝利房租" },
                            { path: "V.robindebt", value: 0, label: "罗宾欠款归零" },
                            { path: "V.robinmissing", value: 0, label: "罗宾安全在院" },
                            { path: "V.robinmoney", value: 500, label: "罗宾摊位盈余资金" },
                            { path: "V.robinlemonadeintro", value: 1, label: "柠檬水摊位已初访" },
                            { path: "V.foodstuff.sticky_toffee_pudding.amount", value: 5, label: "粘太妃布丁 x5" },
                        ],
                        summaryLabel: "备齐罗宾恋爱、游戏机、女装、摆摊与免欠款全前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_robin_pillory_crowd_distract",
            domainId: DOMAIN_ID,
            title: "罗宾：失踪枷台营救前置（知晓位置 + 驱散围观）",
            description: "同步标记已知晓罗宾被锁枷台并提前驱散围观人群（$robinPillory.known / distracted = 1），显著降低营救难度（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["罗宾", "Robin", "枷台", "失踪营救", "驱散人群"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.robindebt", value: 9, label: "罗宾欠债触发阈值" },
                            { path: "V.robinPillory.known", value: 1, label: "已知晓罗宾枷台位置" },
                            { path: "V.robinPillory.distracted", value: 1, label: "已驱散枷台围观人群" },
                        ],
                        summaryLabel: "备妥罗宾失踪枷台追查与围观驱散前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_robin_missing_rescue_pillory",
            domainId: DOMAIN_ID,
            title: "罗宾：欠款被带走与枷台营救直达（沙盒试玩）",
            description: "联动剧情事件启动器在隔离沙盒中直接体验罗宾欠款被带走与枷台追查营救剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["罗宾", "Robin", "失踪救援", "枷台", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:robin-pillory-intro",
                        mode: "sandbox",
                        label: "罗宾：欠款被带走与枷台追查",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_robin_lemonade_stall_scene",
            domainId: DOMAIN_ID,
            title: "罗宾：海滩柠檬水摊位一键直达",
            description: "联动剧情事件启动器直接前往罗宾的海滩柠檬水摊位帮忙营业与增进感情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["罗宾", "Robin", "柠檬水", "摊位", "海滩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:robin-s-lemonade",
                        mode: "live",
                        label: "罗宾：海滩柠檬水摊位",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_robin_bed_romance_scene",
            domainId: DOMAIN_ID,
            title: "罗宾：卧室亲密依恋直达（Robin the Lover）",
            description: "联动剧情事件启动器进入罗宾卧室亲密依恋事件（沙盒试玩模式安全体验，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["罗宾", "Robin", "卧室", "Robin the Lover", "First Kiss"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bed-robin-sex",
                        mode: "sandbox",
                        label: "罗宾：卧室亲密依恋",
                    },
                },
            ],
        },

        // --- ② Whitney (惠特尼) ---
        {
            id: "yl_d12b_whitney_romance_dom_control",
            domainId: DOMAIN_ID,
            title: "惠特尼：满好感恋爱 + 支配度与周末家访解锁",
            description: "拉满惠特尼好感（30）与性欲（100）、设定支配度（20，复制自定义可改低触发反客为主/Giddy Up）、解除家访冷却并备齐披萨与咖喱鸡礼物（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["惠特尼", "Whitney", "支配度", "霸凌", "家访", "The Bully's Tithe", "Giddy Up"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Whitney",
                        stats: { love: 30, lust: 100, dom: 20, state: "active" },
                        label: "惠特尼满好感/性欲/高支配",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.whitneyromance", value: 1, label: "惠特尼恋爱路线开启" },
                            { path: "V.whitney_home_timer", value: 0, label: "惠特尼家访冷却归零" },
                            { path: "V.whitney_home_invite", value: 6, label: "惠特尼家访邀请次数" },
                            { path: "V.whitneypantiescheck", value: 1, label: "惠特尼内衣检查标记" },
                            { path: "V.foodstuff.pizza.amount", value: 5, label: "披萨 x5（最爱食物）" },
                            { path: "V.foodstuff.chicken_vindaloo.amount", value: 5, label: "咖喱鸡 x5（最爱食物）" },
                        ],
                        summaryLabel: "备妥惠特尼恋爱、周末家访与最爱食物",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_whitney_docks_fishing_bet",
            domainId: DOMAIN_ID,
            title: "惠特尼：码头钓鱼打赌一键直达（0.5.13 隐藏支线）",
            description: "确保惠特尼处于活跃状态后，联动剧情事件启动器直接触发 0.5.13 码头钓鱼打赌专属剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["惠特尼", "Whitney", "码头钓鱼", "打赌", "0.5.13"],
            recommended: true,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Whitney", stats: { state: "active" }, label: "确保惠特尼活跃" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-whitney-pier-bet",
                        mode: "live",
                        label: "Whitney 码头钓鱼打赌",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_whitney_home_secret_scene",
            domainId: DOMAIN_ID,
            title: "惠特尼：家访翻找房间秘密玩偶直达（Whitney's Secret）",
            description: "解锁惠特尼恋爱与家访状态后，通过池内点播直接触发翻找惠特尼房间秘密收藏剧情以解锁「Whitney's Secret」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["惠特尼", "Whitney", "Whitney's Secret", "家访", "池内点播"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Whitney", stats: { love: 30, state: "active" }, label: "惠特尼高好感活跃" } },
                { blockId: "set_var", params: { path: "V.whitneyromance", value: 1, label: "惠特尼恋爱旗标", valueLabel: "1" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:whitney-home-events:whitney-flat-search",
                        mode: "live",
                        label: "惠特尼：翻找房间秘密玩偶（池内点播）",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_whitney_maths_class_antics",
            domainId: DOMAIN_ID,
            title: "惠特尼 × 里弗：数学考试课桌下挑衅（Delinquent Antics）",
            description: "联动触发数学考试课桌下惠特尼骚扰联动场景，便于冲击「Delinquent Antics」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["惠特尼", "里弗", "Delinquent Antics", "数学课", "多NPC联动"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:whitney-maths-exam",
                        mode: "live",
                        label: "惠特尼 × 里弗：数学考试课桌下骚扰联动",
                    },
                },
            ],
        },

        // --- ③ Kylar (凯拉尔) ---
        {
            id: "yl_d12b_kylar_parents_tape_prep",
            domainId: DOMAIN_ID,
            title: "凯拉尔：满好感零嫉妒 + 0.5.13 父母录像带调查全前置",
            description: "拉满凯拉尔好感与性欲、清零嫉妒值（rage=0），解锁庄园与父母信任度 100，并补齐学校图书馆调查 100% 与圣殿残页线索，直接就绪播放录像带（成就 Pagan Rite / Not for Rats，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["凯拉尔", "Kylar", "父母录像带", "森林祭坛", "Pagan Rite", "嫉妒清零", "0.5.13"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Kylar",
                        stats: { love: 100, lust: 100, rage: 0, state: "active" },
                        label: "凯拉尔满好感/满性欲/零嫉妒",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.kylarenglish", value: 1, label: "凯拉尔校园相识" },
                            { path: "V.kylar_parents_trust", value: 100, label: "凯拉尔父母信任度 100" },
                            { path: "V.kylar_manor_secret", value: 1, label: "凯拉尔庄园秘史标记" },
                            { path: "V.kylar_sleep_abduction", value: 1, label: "森林祭坛调查链开启" },
                            { path: "V.kylar_altar_library", value: 100, label: "学校图书馆调查 100%" },
                            { path: "V.foodstuff.chilli_con_carne.amount", value: 5, label: "辣肉酱 x5（凯拉尔最爱）" },
                            { path: "V.foodstuff.bakewell_tart.amount", value: 5, label: "贝克韦尔塔 x5（凯拉尔最爱）" },
                        ],
                        summaryLabel: "备妥凯拉尔庄园、父母信任与森林祭坛图书馆进度",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.kylar_altar_research",
                        items: ["library", "temple"],
                        label: "补齐图书馆与圣殿残页线索（待播录像带）",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.kylarSeen",
                        items: ["home", "chatIntro", "saidLove"],
                        label: "解锁凯拉尔庄园造访与告白标记",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_kylar_parents_tape_scene",
            domainId: DOMAIN_ID,
            title: "凯拉尔：播放 0.5.13 父母秘密录像带直达（Pagan Rite）",
            description: "联动剧情事件启动器在沙盒中直达凯拉尔庄园电脑播放父母秘密录像带核心演出（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["凯拉尔", "Kylar", "父母录像带", "Manor Tape", "Pagan Rite", "0.5.13"],
            recommended: true,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:manor-tape",
                        mode: "sandbox",
                        label: "播放 Kylar 父母秘密录像带",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_kylar_abduction_stockholm_scene",
            domainId: DOMAIN_ID,
            title: "凯拉尔：高嫉妒劫持绑椅与斯德哥尔摩线直达",
            description: "联动剧情事件启动器在沙盒中体验凯拉尔极高嫉妒掳回监禁开端剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["凯拉尔", "Kylar", "嫉妒", "劫持", "斯德哥尔摩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:kylar-abduction-intro",
                        mode: "sandbox",
                        label: "凯拉尔：极高妒意掳回绑椅监禁开端",
                    },
                },
            ],
        },

        // --- ④ Sydney (悉尼) ---
        {
            id: "yl_d12b_sydney_pure_path_locket_prep",
            domainId: DOMAIN_ID,
            title: "悉尼：圣殿纯洁路线 + 满好感与恋爱吊坠整备",
            description: "将悉尼置为满好感（150）与满纯洁（purity=100, corruption=0），开启恋人路线、圣殿见习生状态与恋爱吊坠对话前置，并备齐苹果酥（成就 Sydney the Pure-Hearted / Communion，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["悉尼", "Sydney", "圣殿纯洁", "恋爱吊坠", "Sydney the Pure-Hearted", "Communion"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Sydney",
                        stats: { love: 150, lust: 20, purity: 100, corruption: 0, state: "active" },
                        label: "悉尼满好感与圣殿纯洁 100",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sydneyromance", value: 1, label: "悉尼恋爱路线开启" },
                            { path: "V.sydney.rank", value: "initiate", label: "悉尼圣殿阶位" },
                            { path: "V.sydney.glasses", value: "glasses", label: "悉尼眼镜状态" },
                            { path: "V.sydney.hair", value: "ponytail", label: "悉尼发型" },
                            { path: "V.sydney.swim", value: "school", label: "悉尼泳装" },
                            { path: "V.sydney.sexTotal", value: 0, label: "悉尼亲密次数" },
                            { path: "V.sydneyChastityKnown", value: 1, label: "已知悉尼贞操带" },
                            { path: "V.daily.sydney.lovelocket", value: 0, label: "重置恋爱吊坠对话冷却" },
                            { path: "V.foodstuff.apple_crumble.amount", value: 5, label: "苹果酥 x5（悉尼最爱）" },
                        ],
                        summaryLabel: "备妥悉尼圣殿纯洁路线与恋爱吊坠前置",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.sydneySeen",
                        items: ["mass", "initiate", "parent"],
                        label: "加入悉尼圣殿与家世见证标记",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_sydney_corrupt_path_prep",
            domainId: DOMAIN_ID,
            title: "悉尼：圣殿堕落路线 + 情趣店值班双轨切换",
            description: "将悉尼切换至堕落轨道（purity=0, corruption=50, lust=100），解锁成人用品店与堕落破誓房间前置（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["悉尼", "Sydney", "堕落路线", "情趣店", "圣殿破誓"],
            recommended: false,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Sydney",
                        stats: { love: 150, lust: 100, purity: 0, corruption: 50, state: "active" },
                        label: "悉尼满堕落与满性欲",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sydneyromance", value: 1, label: "悉尼恋爱路线开启" },
                            { path: "V.sydney.rank", value: "initiate", label: "悉尼圣殿阶位" },
                            { path: "V.sydney.glasses", value: "glasses", label: "悉尼眼镜状态" },
                            { path: "V.sydney.hair", value: "ponytail", label: "悉尼发型" },
                            { path: "V.sydney.swim", value: "school", label: "悉尼泳装" },
                            { path: "V.sydney.sexTotal", value: 1, label: "悉尼亲密次数" },
                            { path: "V.sydneyChastityKnown", value: 1, label: "已知悉尼贞操带" },
                            { path: "V.sydneyChastityRemoveCorrupt", value: 1, label: "悉尼堕落解除贞操标记" },
                            { path: "V.adultshopunlocked", value: true, label: "成人用品店已营业" },
                            { path: "V.adultshophelped", value: 0, label: "允许悉尼在店值班" },
                        ],
                        summaryLabel: "切换悉尼至圣殿堕落与成人用品店值班轨道",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.sydneySeen",
                        items: ["mass", "initiate", "parent", "shop", "corruptroom"],
                        label: "加入悉尼堕落与情趣店见证标记",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_sydney_temple_pure_scene",
            domainId: DOMAIN_ID,
            title: "悉尼：圣殿纯洁誓约与订婚评估直达",
            description: "确保悉尼纯洁轨道就绪后联动进入圣殿纯洁誓约场景（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["悉尼", "Sydney", "圣殿纯洁", "誓约"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sydney-temple-pure",
                        mode: "live",
                        label: "悉尼：神殿纯洁路线订婚与守誓评估",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_sydney_temple_corrupt_scene",
            domainId: DOMAIN_ID,
            title: "悉尼：圣殿堕落夜潜破誓直达（沙盒试玩）",
            description: "联动剧情事件启动器在隔离沙盒中直接体验悉尼圣殿堕落夜潜破誓剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["悉尼", "Sydney", "堕落路线", "圣殿破誓"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sydney-temple-corrupt",
                        mode: "sandbox",
                        label: "悉尼：神殿堕落路线夜潜破誓",
                    },
                },
            ],
        },

        // --- ⑤ Avery (艾弗里) ---
        {
            id: "yl_d12b_avery_mansion_dinner_skyscraper_prep",
            domainId: DOMAIN_ID,
            title: "艾弗里：豪宅晚餐、棕狐线与摩天大楼血月终章全前置",
            description: "拉满艾弗里好感并平息怒气，安全初始化完整 $avery_mansion（零脏乱、零错过晚餐、周日派对就绪、棕狐进度 12、豪宅衣柜解锁）与 $avery_tower（100% 阶段 3 血月典礼待启），补齐汉堡/舒芙蕾/牛排与御夫石（覆盖 Kept / Haute Cuisine / Pride Cometh / Avery's Demands，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["艾弗里", "Avery", "豪宅晚宴", "摩天大楼", "棕狐", "Avery's Demands", "Kept", "Pride Cometh"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Avery",
                        stats: { love: 100, rage: 0, dom: 50, state: "active" },
                        label: "艾弗里满好感与零怒气",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.averydate", value: 1, label: "周六 20:00 约会预约" },
                            { path: "V.averydatedone", value: 0, label: "本周约会待进行" },
                            { path: "V.averyragerevealed", value: 0, label: "艾弗里怒火未爆发" },
                            { path: "V.avery_injury", value: 0, label: "艾弗里健康无伤" },
                            { path: "V.endear", value: 100, label: "艾弗里讨喜度拉满" },
                            { path: "V.auriga_artefact", value: "Avery", label: "御夫石归属艾弗里" },
                            { path: "V.avery_mansion.version", value: 5, label: "豪宅数据结构版本" },
                            { path: "V.avery_mansion.pool", value: 0, label: "泳池清洁" },
                            { path: "V.avery_mansion.kitchen", value: 0, label: "厨房清洁" },
                            { path: "V.avery_mansion.lounge", value: 0, label: "客厅清洁" },
                            { path: "V.avery_mansion.display", value: 0, label: "展厅清洁" },
                            { path: "V.avery_mansion.bedroom", value: 0, label: "卧室清洁" },
                            { path: "V.avery_mansion.bathroom", value: 0, label: "浴室清洁" },
                            { path: "V.avery_mansion.dining", value: 0, label: "餐厅清洁" },
                            { path: "V.avery_mansion.garden", value: 0, label: "花园清洁" },
                            { path: "V.avery_mansion.study", value: 0, label: "书房清洁" },
                            { path: "V.avery_mansion.garage", value: 0, label: "车库清洁" },
                            { path: "V.avery_mansion.jobs", value: [], label: "豪宅家务清单" },
                            { path: "V.avery_mansion.schedule", value: "home", label: "艾弗里豪宅日程" },
                            { path: "V.avery_mansion.state", value: "normal", label: "豪宅状态正常" },
                            { path: "V.avery_mansion.days", value: 7, label: "入住天数" },
                            { path: "V.avery_mansion.days_absent", value: 0, label: "缺席天数归零" },
                            { path: "V.avery_mansion.walk_cycle", value: 0, label: "巡视周期" },
                            { path: "V.avery_mansion.display_antiques", value: 0, label: "展厅古董状态" },
                            { path: "V.avery_mansion.food", value: "hamburger", label: "今日要求晚餐：汉堡" },
                            { path: "V.avery_mansion.food_last", value: "none", label: "上顿菜品记录" },
                            { path: "V.avery_mansion.date_ready", value: true, label: "周六豪宅约会就绪" },
                            { path: "V.avery_mansion.date_seen", value: false, label: "约会提醒待查看" },
                            { path: "V.avery_mansion.party_state", value: "waiting", label: "周日 18:00 派对就绪" },
                            { path: "V.avery_mansion.guest", value: "Bailey", label: "派对主宾：贝利" },
                            { path: "V.avery_mansion.landry", value: 1, label: "兰德里卡牌暗线开启" },
                            { path: "V.avery_mansion.vault_progress", value: 100, label: "金库探索进度" },
                            { path: "V.avery_mansion.kitchen_made", value: 0, label: "厨房今日烹调次数" },
                            { path: "V.avery_mansion.recipe", value: ["hamburger", "bread"], label: "豪宅已解锁菜谱" },
                            { path: "V.avery_mansion.kitchen_stock.normal", value: AVERY_KITCHEN_NORMAL_STOCK.slice(), label: "豪宅厨房常备食材" },
                            { path: "V.avery_mansion.kitchen_stock.requested", value: [], label: "豪宅厨房加购清单" },
                            { path: "V.avery_mansion.attend", value: {}, label: "派对出席记录" },
                            { path: "V.avery_mansion.rage.work", value: false, label: "无工作积怨" },
                            { path: "V.avery_mansion.rage.apologetic", value: false, label: "非致歉状态" },
                            { path: "V.avery_mansion.rage.dinner_missed", value: 0, label: "错过晚餐次数归零" },
                            { path: "V.avery_mansion.rage.dinner_done", value: 0, label: "今日晚餐待上菜" },
                            { path: "V.avery_mansion.rage.dinner_wrong", value: false, label: "菜品符合要求" },
                            { path: "V.avery_mansion.rage.assess", value: 0, label: "家务考评零扣分" },
                            { path: "V.avery_mansion.rage.timer", value: 0, label: "豪宅怒气计时归零" },
                            { path: "V.avery_mansion.fox.progress", value: 12, label: "棕狐秘密任务进度 12" },
                            { path: "V.avery_mansion.fox.known", value: true, label: "棕狐身份已知" },
                            { path: "V.avery_tower.progress", value: 100, label: "摩天大楼施工 100%" },
                            { path: "V.avery_tower.stage", value: 3, label: "血月落成典礼待启" },
                            { path: "V.avery_tower.intro", value: 1, label: "摩天大楼初访完成" },
                            { path: "V.avery_tower.effects", value: ["theft"], label: "施工现场效果数组" },
                            { path: "V.wardrobes.avery_mansion.unlocked", value: true, label: "豪宅专属衣柜解锁" },
                            { path: "V.foodstuff.hamburger.amount", value: 5, label: "晚餐汉堡 x5" },
                            { path: "V.foodstuff.souffle.amount", value: 5, label: "舒芙蕾 x5（最爱）" },
                            { path: "V.foodstuff.steak.amount", value: 5, label: "牛排 x5（最爱）" },
                        ],
                        summaryLabel: "完整初始化艾弗里豪宅晚餐、派对、棕狐线与摩天大楼终章",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.averySeen",
                        items: ["office", "mansion"],
                        label: "解锁艾弗里写字楼助理与豪宅见证",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_avery_calm_or_enrage_control",
            domainId: DOMAIN_ID,
            title: "艾弗里：一键平息怒火（复制改 100 可切换激怒）",
            description: "将艾弗里怒气值设为 0 并隐藏暴怒状态（复制为自定义言灵后改为 rage=100、averyragerevealed=1 即可复现调试项「Enrage Avery」触发车内/地牢失控线，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["艾弗里", "Avery", "平息怒火", "激怒", "Enrage Avery", "Calm Avery", "What Goes Around"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Avery", stats: { rage: 0, state: "active" }, label: "艾弗里怒气清零" } },
                { blockId: "set_var", params: { path: "V.averyragerevealed", value: 0, label: "艾弗里暴怒标记", valueLabel: "0（平静）" } },
            ],
        },
        {
            id: "yl_d12b_avery_date_dinner_scene",
            domainId: DOMAIN_ID,
            title: "艾弗里：上流晚宴约会出发直达（Ballroom Show-off）",
            description: "联动剧情事件启动器在隔离沙盒中直接体验艾弗里上流晚宴约会与舞会竞赛线（覆盖 Avery Date / 情人节与豪宅晚宴，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["艾弗里", "Avery", "约会", "晚宴", "Ballroom Show-off", "Avery the Moneybags"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:avery-date",
                        mode: "sandbox",
                        label: "艾弗里：上流晚宴约会出发",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_avery_skyscraper_climax_scene",
            domainId: DOMAIN_ID,
            title: "艾弗里：摩天大楼地基血月决战直达（Pride Cometh）",
            description: "联动剧情事件启动器直接体验艾弗里摩天大楼地基核心终局决战（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["艾弗里", "Avery", "摩天大楼", "Pride Cometh", "血月"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:skyscraper-foundation-avery",
                        mode: "sandbox",
                        label: "艾弗里：摩天大楼地基核心决战",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_avery_card_recovery_scene",
            domainId: DOMAIN_ID,
            title: "艾弗里 × 兰德里：典藏卡牌递交挽回与暗箱交易（Backroom Deals）",
            description: "联动剧情事件启动器进入酒馆卡牌挽回事件，直击艾弗里、贝利、莱顿与奎因的高阶牌局（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["艾弗里", "兰德里", "卡牌", "Backroom Deals", "挽回", "多NPC联动"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:avery-card",
                        mode: "sandbox",
                        label: "艾弗里 × 兰德里：典藏卡牌递交挽回",
                    },
                },
            ],
        },

        // --- ⑥ Gwylan (格威兰) ---
        {
            id: "yl_d12b_gwylan_quests_rituals_hypnosis_prep",
            domainId: DOMAIN_ID,
            title: "格威兰：全委托 + 森林双仪式与催眠疗法全前置",
            description: "拉满格威兰思慕度（dom=120）与性欲、完整初始化 $gwylan 阶段 5 与零戒备、启用游戏催眠开关并重置当日催眠冷却，同时补齐梅子布丁（覆盖 First Verse / Wildsong / Coven Comforts / Gwylan the Bewitching，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["格威兰", "Gwylan", "森林仪式", "催眠疗法", "委托", "First Verse", "Wildsong", "Coven Comforts"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Gwylan",
                        stats: { lust: 80, dom: 120, state: "active" },
                        label: "格威兰高思慕与活跃状态",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest_shop_intro", value: 1, label: "森林杂货铺初访完成" },
                            { path: "V.gwylan.stage", value: 5, label: "格威兰最高阶段 5" },
                            { path: "V.gwylan.progress", value: 100, label: "格威兰关系进度" },
                            { path: "V.gwylan.sea", value: 20, label: "格威兰海景互动计数" },
                            { path: "V.gwylan.wary", value: 0, label: "格威兰戒备度归零" },
                            { path: "V.gwylan.robin", value: 20, label: "格威兰与罗宾熟识度" },
                            { path: "V.gwylan.purged", value: 5, label: "森林净化完成计数" },
                            { path: "V.gwylan.requestCount", value: 12, label: "委托累计完成 12 次" },
                            { path: "V.gwylan.requestDone", value: true, label: "可随时接取新委托" },
                            { path: "V.gwylan.request", value: {}, label: "清空当前委托占用" },
                            { path: "V.gwylan.timer", value: {}, label: "重置全部仪式与委托计时" },
                            { path: "V.settings.hypnosisEnabled", value: true, label: "启用催眠机制开关" },
                            { path: "V.daily.gwylan.hypnosis", value: 0, label: "重置今日催眠疗法冷却" },
                            { path: "V.daily.gwylan.locked", value: 0, label: "杂货铺保持开放" },
                            { path: "V.foodstuff.plum_pudding.amount", value: 5, label: "梅子布丁 x5（格威兰最爱）" },
                        ],
                        summaryLabel: "备妥格威兰委托、森林双仪式与催眠疗法全前置",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.gwylanSeen",
                        items: ["talk_intro", "yearning", "partners", "romance", "caught", "hypnosis_peace", "ritual_beast", "ritual_sex"],
                        label: "解锁格威兰思慕、伴侣、催眠与双仪式见证",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.gwylanTalked",
                        items: ["shop", "bird", "forest", "cafe", "clothes"],
                        label: "解锁格威兰全话题前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_gwylan_hypnosis_therapy_scene",
            domainId: DOMAIN_ID,
            title: "格威兰：森林安神与催眠辅导一键直达",
            description: "启用催眠开关后联动剧情事件启动器进入格威兰森林安神与催眠辅导场景（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["格威兰", "Gwylan", "催眠疗法", "安神"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.settings.hypnosisEnabled", value: true, label: "启用催眠开关", valueLabel: "开启" } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:gwylan-hypnosis-start",
                        mode: "live",
                        label: "格温兰：森林安神与催眠辅导",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_gwylan_forest_ritual_scene",
            domainId: DOMAIN_ID,
            title: "格威兰：森林双净化仪式抉择直达（First Verse / Wildsong）",
            description: "联动剧情事件启动器在隔离沙盒中直接进入格威兰森林净化仪式路线抉择（野兽净化 / 亲密容器，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["格威兰", "Gwylan", "森林仪式", "First Verse", "Wildsong"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:gwylan-ritual-select",
                        mode: "sandbox",
                        label: "格温兰：森林净化仪式路线抉择",
                    },
                },
            ],
        },

        // --- ⑦ Eden (伊甸) ---
        {
            id: "yl_d12b_eden_cabin_freedom_and_gifts_prep",
            domainId: DOMAIN_ID,
            title: "伊甸：满好感森林小屋、自由进出与设施全升级",
            description: "拉满伊甸好感（200）与性欲（100），开启斯德哥尔摩依恋、自由离屋与进城采购权限、解锁收音机/木筏/温泉/窗帘/软枕并备齐牛排与太妃布丁（成就 Eden the Lonely / Sweet and Tender，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["伊甸", "Eden", "森林小屋", "温泉", "Eden the Lonely", "Sweet and Tender"],
            recommended: false,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Eden",
                        stats: { love: 200, lust: 100, dom: 50, name_known: 1, state: "active" },
                        label: "伊甸满好感与已知姓名",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.syndromeeden", value: 1, label: "伊甸依恋恋爱旗标" },
                            { path: "V.edenfreedom", value: 2, label: "允许自由出入森林小屋" },
                            { path: "V.edenshopping", value: 2, label: "解锁进城采购权限" },
                            { path: "V.edendays", value: 0, label: "未探望天数归零" },
                            { path: "V.edenradio", value: 2, label: "小屋收音机已装好" },
                            { path: "V.edenraft", value: 1, label: "湖畔木筏已解锁" },
                            { path: "V.edenspring", value: 4, label: "森林温泉修建完成" },
                            { path: "V.edencurtains", value: 1, label: "小屋窗帘已挂好" },
                            { path: "V.edenpillow", value: 2, label: "双人软枕已配齐" },
                            { path: "V.foodstuff.steak.amount", value: 5, label: "牛排 x5（伊甸最爱）" },
                            { path: "V.foodstuff.sticky_toffee_pudding.amount", value: 5, label: "粘太妃布丁 x5（伊甸最爱）" },
                        ],
                        summaryLabel: "备妥伊甸森林小屋自由外出与全部升级设施",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_eden_asylum_rescue_scene",
            domainId: DOMAIN_ID,
            title: "伊甸：精神病院破窗营救一键直达",
            description: "联动剧情事件启动器在沙盒中直接体验高好感专属的伊甸破窗闯入疯人院营救剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["伊甸", "Eden", "精神病院营救", "疯人院"],
            recommended: true,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:eden-asylum-rescue",
                        mode: "sandbox",
                        label: "Eden 精神病院破窗营救（L2）",
                    },
                },
            ],
        },

        // --- ⑧ Alex (艾利克斯) ---
        {
            id: "yl_d12b_alex_farm_cohabitation_prep",
            domainId: DOMAIN_ID,
            title: "艾利克斯：农庄阶段 12 同居 + 温室与零雷米侵扰",
            description: "拉满艾利克斯好感与性欲、设为农庄满阶段 12 同居（安全初始化 $farm 畜群与挤奶结构）、解锁温室与农场衣柜并备齐英式早餐（成就 Alex the Robust / Alex's Partner / Home Cooking / I Spy，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["艾利克斯", "Alex", "农庄同居", "温室", "Home Cooking", "I Spy", "Alex's Partner"],
            recommended: true,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Alex",
                        stats: { love: 100, lust: 100, dom: 50, state: "active" },
                        label: "艾利克斯满好感与满性欲",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_stage", value: 12, label: "农庄全垦荒同居阶段 12" },
                            { path: "V.alex_greenhouse", value: 3, label: "农庄温室已竣工" },
                            { path: "V.farm.aggro", value: 0, label: "雷米侵扰度归零" },
                            { path: "V.farm.clearing", value: 100, label: "农田清理度 100%" },
                            { path: "V.farm.milking.catchChance", value: 0, label: "农场挤奶警觉度" },
                            { path: "V.farm.milking.caught", value: false, label: "挤奶捕获状态" },
                            { path: "V.farm.beasts.horses", value: 30, label: "马匹满敬意" },
                            { path: "V.farm.beasts.pigs", value: 30, label: "猪群满敬意" },
                            { path: "V.farm.beasts.cattle", value: 30, label: "牛群满敬意" },
                            { path: "V.farm.beasts.dogs", value: 30, label: "猎犬满敬意" },
                            { path: "V.wardrobes.alexFarm.unlocked", value: true, label: "农庄小屋衣柜解锁" },
                            { path: "V.foodstuff.full_english_breakfast.amount", value: 5, label: "英式早餐 x5（艾利克斯最爱）" },
                        ],
                        summaryLabel: "备妥艾利克斯农庄阶段 12 同居、温室与畜群敬意",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_alex_farm_work_scene",
            domainId: DOMAIN_ID,
            title: "艾利克斯：农庄日常与同居互动直达（I Spy）",
            description: "联动剧情事件启动器进入艾利克斯农庄经营、防卫与小屋淋浴互动场景（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["艾利克斯", "Alex", "农庄", "I Spy"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:farm-work",
                        mode: "sandbox",
                        label: "Alex 农庄经营与防卫（L2）",
                    },
                },
            ],
        },

        // --- ⑨ Black Wolf (黑狼) & ⑩ Great Hawk (巨鹰) ---
        {
            id: "yl_d12b_black_wolf_alpha_pack_prep",
            domainId: DOMAIN_ID,
            title: "黑狼：满好感狼群首领路线与肉食礼物整备",
            description: "拉满黑狼好感（150）、开启狼群依恋与狼群首领身份（wolfpackleader=1）、拉满狼群信任/和谐/凶猛并清零畏惧，备齐牛排肉食礼物（成就 Black Wolf the Alpha / Encroaching Civilisation，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["黑狼", "Black Wolf", "狼群", "狼穴", "Encroaching Civilisation"],
            recommended: false,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Black Wolf",
                        stats: { love: 150, state: "active" },
                        label: "黑狼满好感 150",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.syndromewolves", value: 1, label: "狼群依恋恋爱旗标" },
                            { path: "V.wolfpackleader", value: 1, label: "狼群首领地位" },
                            { path: "V.wolfpacktrust", value: 30, label: "狼群信任满值 30" },
                            { path: "V.wolfpackfear", value: 0, label: "狼群畏惧清零" },
                            { path: "V.wolfpackharmony", value: 20, label: "狼群和谐满值 20" },
                            { path: "V.wolfpackferocity", value: 20, label: "狼群凶猛满值 20" },
                            { path: "V.deviancy", value: 35, label: "异种癖满足恋爱门槛" },
                            { path: "V.foodstuff.steak.amount", value: 5, label: "牛排 x5（黑狼最爱）" },
                        ],
                        summaryLabel: "备妥黑狼狼群首领路线与满狼群声望",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_black_wolf_cave_scene",
            domainId: DOMAIN_ID,
            title: "黑狼：狼洞日常与领地互动一键直达",
            description: "联动剧情事件启动器直接进入森林狼穴与黑狼及狼群互动（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["黑狼", "Black Wolf", "狼洞", "狼群"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wolf-cave",
                        mode: "live",
                        label: "狼洞日常与领地（L2）",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_great_hawk_spouse_hunt_prep",
            domainId: DOMAIN_ID,
            title: "巨鹰：满好感配偶路线 + 高塔巢穴与空中狩猎整备",
            description: "拉满巨鹰好感与支配度、开启巨鹰配偶依恋与双飞许可、安全设置高塔遮雨棚与巢穴整洁度并备齐肉食牛排（成就 Great Hawk the Terror / Return the Favour / Feather Trick，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["巨鹰", "Great Hawk", "鸟塔", "空中狩猎", "Feather Trick", "Return the Favour"],
            recommended: false,
            steps: [
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Great Hawk",
                        stats: { love: 100, dom: 80, state: "active" },
                        label: "巨鹰满好感与支配度",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.syndromebird", value: 1, label: "巨鹰配偶恋爱旗标" },
                            { path: "V.birdFly", value: 1, label: "已解锁共同展翅飞行" },
                            { path: "V.bird.state", value: "home", label: "巨鹰在巢守候" },
                            { path: "V.bird.lock", value: 0, label: "高塔逃生通道解锁" },
                            { path: "V.bird.rope", value: 1, label: "高塔绳索就绪" },
                            { path: "V.bird.clean", value: 100, label: "鸟巢整洁度 100" },
                            { path: "V.bird.syndrome", value: 100, label: "巨鹰依恋度满值" },
                            { path: "V.bird.injured", value: 0, label: "巨鹰无伤" },
                            { path: "V.bird.upgrades.shelter", value: 1, label: "高塔遮雨棚已建成" },
                            { path: "V.bird.upgrades.nest", value: 3, label: "豪华舒适大巢" },
                            { path: "V.bird.upgrades.firepit", value: 0, label: "保持安全火塘未建状态" },
                            { path: "V.foodstuff.steak.amount", value: 5, label: "牛排 x5（巨鹰最爱）" },
                        ],
                        summaryLabel: "备妥巨鹰配偶路线、高塔巢穴与肉食礼物",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_great_hawk_hunt_scene",
            domainId: DOMAIN_ID,
            title: "巨鹰：共同空中狩猎起飞直达（Feather Trick）",
            description: "联动剧情事件启动器直接与巨鹰振翅升空狩猎潜伏者，冲刺「Feather Trick」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巨鹰", "Great Hawk", "空中狩猎", "Feather Trick"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bird-hunt-start",
                        mode: "live",
                        label: "巨鹰共同狩猎起飞（L2）",
                    },
                },
            ],
        },

        // ============================================================
        // C. 22 位城镇 / 校园 / 反派 / 超自然具名 NPC 专属支线
        // ============================================================
        {
            id: "yl_d12b_school_faculty_quests_prep",
            domainId: DOMAIN_ID,
            title: "校园 6 教职员（莱顿 / 梅森 / 多伦 / 里弗 / 西里斯 / 温特）支线全前置",
            description: "同步拉满全校 6 位教职员好感，解锁梅森湖畔泉水与贞操带钥匙线索（Mason's Secret / Mason's Shame）、多伦公寓拜访、西里斯成人店开业、温特博物馆与解除莱顿勒索压力（Leighton's Nightmare，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["教职员", "莱顿", "梅森", "多伦", "里弗", "西里斯", "温特", "Mason's Secret", "Leighton's Nightmare"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Leighton", stats: { love: 100, state: "active" }, label: "莱顿校长满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Mason", stats: { love: 50, lust: 90, chastityKeyCarried: 2, state: "active" }, label: "梅森满好感/高性欲与已知钥匙" } },
                { blockId: "set_npc_flags", params: { npc: "Doren", stats: { love: 100, state: "active" }, label: "多伦满好感" } },
                { blockId: "set_npc_flags", params: { npc: "River", stats: { love: 50, state: "active" }, label: "里弗满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Sirris", stats: { love: 100, state: "active" }, label: "西里斯满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Winter", stats: { love: 100, state: "active" }, label: "温特满好感" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.mason_count", value: 3, label: "梅森湖畔互动进度 3" },
                            { path: "V.mason_pond", value: 1, label: "梅森泉水支线已解锁" },
                            { path: "V.mason_ice_lake", value: 2, label: "梅森冬湖互动进度" },
                            { path: "V.dorenintro", value: 1, label: "多伦公寓初访解锁" },
                            { path: "V.headblackmailed", value: 0, label: "清除莱顿勒索把柄" },
                            { path: "V.adultshopunlocked", value: true, label: "西里斯成人用品店已开业" },
                            { path: "V.museumintro", value: 1, label: "温特博物馆已开放" },
                        ],
                        summaryLabel: "备妥校园 6 位教职员全部专属支线前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_doren_apartment_scene",
            domainId: DOMAIN_ID,
            title: "多伦：课后公寓拜访直达",
            description: "联动剧情事件启动器直接前往英语老师多伦的公寓拜访互动（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多伦", "Doren", "公寓", "教师"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:doren-intro",
                        mode: "live",
                        label: "Doren 课后拜访",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_town_bosses_quests_prep",
            domainId: DOMAIN_ID,
            title: "城镇 7 要员（萨姆 / 查理 / 达里尔 / 尼基 / 奎因 / 约旦 / 贝利）支线全前置",
            description: "同步拉满萨姆、查理、达里尔、尼基、奎因、约旦与贝利的关系，推进海风咖啡馆大厨线至最终阶段、解锁孤儿院阁楼与市政公共工程前置，并免除本期贝利房租（覆盖 Bailey's Trouble Maker，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["萨姆", "查理", "达里尔", "尼基", "奎因", "约旦", "贝利", "Bailey's Trouble Maker"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Sam", stats: { love: 50, state: "active" }, label: "萨姆满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Charlie", stats: { love: 50, state: "active" }, label: "查理满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Darryl", stats: { love: 50, state: "active" }, label: "达里尔满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Niki", stats: { love: 100, state: "active" }, label: "尼基满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Quinn", stats: { love: 100, state: "active" }, label: "奎因镇长满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Jordan", stats: { love: 100, state: "active" }, label: "约旦祭司满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Bailey", stats: { love: 50, state: "active" }, label: "贝利关系提升" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.chef_state", value: 9, label: "萨姆咖啡馆主厨线满阶段" },
                            { path: "V.loft_known", value: 1, label: "孤儿院阁楼已知晓" },
                            { path: "V.rentMoney", value: 0, label: "本期贝利房租清零" },
                            { path: "V.rentTime", value: 7, label: "交租宽限 7 天" },
                        ],
                        summaryLabel: "备妥城镇 7 位要员与老板全部核心支线前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_sam_park_ducks_scene",
            domainId: DOMAIN_ID,
            title: "萨姆：公园散步喂鸭子专属互动直达",
            description: "联动剧情事件启动器直接与海风咖啡馆老板萨姆在公园散步喂鸭子（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["萨姆", "Sam", "咖啡馆", "公园"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sam-park-talk-2",
                        mode: "live",
                        label: "Sam 公园散步喂鸭子",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_underworld_antagonists_quests_prep",
            domainId: DOMAIN_ID,
            title: "地下与反派 6 角色（雷恩 / 布莱尔 / 哈珀 / 兰德里 / 摩根 / 雷米）支线前置",
            description: "同步提升 6 位地下/反派角色关系，开启哈珀周五心理诊室预约（Harper's Bane / Harper the Hypnotist）、雷恩地下劫案与走私交易（Wren the Sly / Firestarter / Playing with Fire）、摩根旧下水道（Morgan the Lost）与码头满声望（Under the Table，即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["雷恩", "布莱尔", "哈珀", "兰德里", "摩根", "雷米", "Firestarter", "Harper's Bane", "Under the Table"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Wren", stats: { love: 50, state: "active" }, label: "雷恩满好感与活跃" } },
                { blockId: "set_npc_flags", params: { npc: "Briar", stats: { love: 100, state: "active" }, label: "布莱尔满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Harper", stats: { love: 100, state: "active" }, label: "哈珀满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Landry", stats: { love: 100, state: "active" }, label: "兰德里满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Morgan", stats: { love: 100, state: "active" }, label: "摩根满好感" } },
                { blockId: "set_npc_flags", params: { npc: "Remy", stats: { love: 100, state: "active" }, label: "雷米满好感" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.harper_appointments.enabled", value: true, label: "启用哈珀医生周五预约" },
                            { path: "V.daily.harperVisit", value: 0, label: "重置今日哈珀就诊冷却" },
                            { path: "V.wrenHeist", value: true, label: "雷恩庄园劫案标记" },
                            { path: "V.wrenHeistMissed", value: false, label: "清除雷恩劫案爽约标记" },
                            { path: "V.wrenHeistMonthly", value: 0, label: "重置雷恩劫案月度冷却" },
                            { path: "V.wrenHeistDance.attended", value: false, label: "初始化雷恩劫案赴约状态" },
                            { path: "V.wrenHeistDance.profits", value: "50/50", label: "设定雷恩劫案最高五五分成" },
                            { path: "V.prison_wren_intro", value: 1, label: "雷恩监狱海滩交易初遇" },
                            { path: "V.sewersintro", value: 1, label: "旧下水道摩根初遇" },
                            { path: "V.docks.status", value: 100, label: "码头工友满声望（拼酒前置）" },
                        ],
                        summaryLabel: "备妥地下与反派 6 位具名角色全部支线前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_harper_friday_appointment_scene",
            domainId: DOMAIN_ID,
            title: "哈珀医生：周五 16:00 心理诊室预约直达",
            description: "启用预约并调至 16:00 后联动进入哈珀医生心理诊室（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["哈珀", "Harper", "心理诊室", "Harper's Bane", "Harper the Hypnotist"],
            recommended: false,
            steps: [
                { blockId: "set_var", params: { path: "V.harper_appointments.enabled", value: true, label: "启用哈珀预约", valueLabel: "已启用" } },
                { blockId: "time_set_clock", params: { hour: 16, minute: 0 } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:doctor-harper-s-office",
                        mode: "live",
                        label: "Harper 医生周五心理诊室",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_wren_heist_smuggler_scene",
            domainId: DOMAIN_ID,
            title: "雷恩：地下劫案与走私交易直达（Firestarter / Playing with Fire）",
            description: "联动剧情事件启动器在隔离沙盒中直达雷恩地下劫案与走私线开端（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["雷恩", "Wren", "走私", "劫案", "Firestarter", "Playing with Fire"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wren-heist-intro",
                        mode: "sandbox",
                        label: "Wren Heist Intro",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_supernatural_pirate_npcs_prep",
            domainId: DOMAIN_ID,
            title: "超自然与海域 3 角色（象牙幽灵 / 泽菲尔 / 梦魇）全关系整备",
            description: "同步调整象牙幽灵（Ivory Wraith）、海盗船长泽菲尔（Zephyr）与梦魇（Night Monster）的关系与海盗声望阶位（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["象牙幽灵", "泽菲尔", "梦魇", "超自然", "海盗船"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Ivory Wraith", stats: { love: 50, lust: 20 }, label: "象牙幽灵关系同步" } },
                { blockId: "set_npc_flags", params: { npc: "Zephyr", stats: { love: 100, lust: 80 }, label: "泽菲尔船长满好感与性欲" } },
                { blockId: "set_npc_flags", params: { npc: "Night Monster", stats: { love: 50 }, label: "梦魇关系同步" } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.wraith.init", value: 1, label: "象牙幽灵初遇标记" },
                            { path: "V.pirate_status", value: 100, label: "海盗船员满声望" },
                            { path: "V.pirate_rank", value: 1, label: "海盗船大副阶位" },
                        ],
                        summaryLabel: "同步超自然与海域 3 位具名 NPC 关系前置",
                    },
                },
            ],
        },

        // ============================================================
        // D. 全部 8 位持久化半具名 NPC（4 狱警 + 2 狱友 + 黑客 Mickey + 职场主管）
        //    注意：遵循 DoL 0.5.13.8 persistent-npcs.twee 机制，仅写已核验的关系/任务变量，
        //    绝不向未生成的 V.per_npc[key] 写入残缺对象破坏 <<loadNPC>>！
        // ============================================================
        {
            id: "yl_d12b_persistent_prison_six_npcs_max",
            domainId: DOMAIN_ID,
            title: "监狱 6 位持久化 NPC（4 狱警 + 2 狱友）信任与好感全拉满",
            description: "安全初始化监狱关系结构，将焦虑狱警（anxious_guard）、严谨狱警（methodical_guard）、悠闲狱警（relaxed_guard）、资深狱警（veteran_guard）、疤面囚犯（scarred_inmate）与纹身囚犯（tattooed_inmate）的信任/好感/兴趣全拉满至 100，且不污染未生成的 $per_npc 槽位（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["持久化NPC", "监狱", "狱警", "狱友", "anxious_guard", "methodical_guard", "relaxed_guard", "veteran_guard", "scarred_inmate", "tattooed_inmate"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.prison.guards", value: 100, label: "监狱狱警总体好感" },
                            { path: "V.prison.inmates", value: 100, label: "监狱囚犯总体声望" },
                            { path: "V.prison.hope", value: 100, label: "监狱希望度" },
                            { path: "V.prison.reb", value: 0, label: "监狱反抗度归零" },
                            { path: "V.prison.anxious", value: 100, label: "焦虑狱警（anxious_guard）满信任" },
                            { path: "V.prison.methodical", value: 100, label: "严谨狱警（methodical_guard）满信任" },
                            { path: "V.prison.relaxed", value: 100, label: "悠闲狱警（relaxed_guard）满信任" },
                            { path: "V.prison.veteran", value: 100, label: "资深狱警（veteran_guard）满信任" },
                            { path: "V.prison.scarred", value: 100, label: "疤面囚犯（scarred_inmate）满好感" },
                            { path: "V.prison.tattooed", value: 100, label: "纹身囚犯（tattooed_inmate）满兴趣" },
                            { path: "V.prison.scarred_level", value: 3, label: "疤面囚犯关系阶位" },
                            { path: "V.prison.tattooed_level", value: 3, label: "纹身囚犯关系阶位" },
                            { path: "V.prison.attention", value: 0, label: "监狱注目度归零" },
                            { path: "V.prison.attention_level", value: 0, label: "注目等级归零" },
                            { path: "V.prison.active_punishments", value: [], label: "清空当前监狱惩罚" },
                            { path: "V.prison.punishments", value: PRISON_DEFAULT_PUNISHMENTS.slice(), label: "监狱惩罚池完整保留" },
                        ],
                        summaryLabel: "拉满全部 4 位狱警与 2 位狱友的持久化关系值",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_persistent_mickey_and_manager_prep",
            domainId: DOMAIN_ID,
            title: "黑客米奇（Mickey）与写字楼职场主管（Manager）关系与零冷却整备",
            description: "拉满职场主管好感（$managerLove=100）并清零办公投诉，将黑客米奇的名声操控委托重置为立即可接状态（$pubfame.status='ready'、冷却归零），安全不破坏 $per_npc（即时生效可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["持久化NPC", "黑客米奇", "Mickey", "hacker", "职场主管", "manager", "写字楼"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.managerLove", value: 100, label: "职场主管（manager）满好感 100" },
                            { path: "V.officejobintro", value: 1, label: "写字楼打工已入职" },
                            { path: "V.officecomplaints", value: 0, label: "写字楼投诉清零" },
                            { path: "V.pub_hack_job", value: 3, label: "黑客米奇（hacker）任务链已解锁" },
                            { path: "V.pubfame.status", value: "ready", label: "米奇名声委托立即可接" },
                            { path: "V.pubfame.timer", value: 0, label: "米奇委托冷却归零" },
                        ],
                        summaryLabel: "拉满职场主管好感并使黑客米奇名声操控委托立即可接",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.seen",
                        items: ["intro"],
                        label: "初始化米奇已见事件列表",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pubfame.tasksDone",
                        items: ["gwylan"],
                        label: "初始化米奇已完成委托记录",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_persistent_mickey_intro_scene",
            domainId: DOMAIN_ID,
            title: "黑客米奇：兰德里引荐与名声操控开端直达",
            description: "联动剧情事件启动器直接进入酒吧兰德里引荐持久化 NPC 黑客米奇（Mickey）的初遇剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["持久化NPC", "黑客米奇", "Mickey", "兰德里", "名声操控"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pub-fame-intro",
                        mode: "live",
                        label: "Landry 引荐黑客 Mickey",
                    },
                },
            ],
        },

        // ============================================================
        // E. 高频多 NPC 交叉冲突 / 联动剧情触发
        // ============================================================
        {
            id: "yl_d12b_crossover_robin_whitney_canteen",
            domainId: DOMAIN_ID,
            title: "多 NPC 冲突：罗宾 × 惠特尼食堂霸凌对峙直达",
            description: "联动剧情事件启动器在隔离沙盒中直接触发校园食堂罗宾与惠特尼正面冲突的经典交叉事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "交叉冲突", "罗宾", "惠特尼", "食堂"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:crossover:canteen-robin-whitney",
                        mode: "sandbox",
                        label: "罗宾 × 惠特尼：食堂霸凌挑衅联动",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_crossover_whitney_sydney_adultshop",
            domainId: DOMAIN_ID,
            title: "多 NPC 冲突：惠特尼 × 悉尼成人用品店偷窃追逐直达",
            description: "联动剧情事件启动器在隔离沙盒中触发惠特尼大闹成人用品店与悉尼追逐的交叉剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "交叉冲突", "惠特尼", "悉尼", "情趣店"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:crossover:whitney-sydney-dildo-thief",
                        mode: "sandbox",
                        label: "惠特尼 × 悉尼：成人用品店偷窃追逐联动",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_crossover_kylar_whitney_halloween",
            domainId: DOMAIN_ID,
            title: "多 NPC 冲突：凯拉尔 × 惠特尼万圣节庄园逃脱联动",
            description: "联动剧情事件启动器直达万圣节凯拉尔庄园与惠特尼交锋逃脱的交叉演出（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "交叉冲突", "凯拉尔", "惠特尼", "万圣节"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:kylar-halloween",
                        mode: "live",
                        label: "凯拉尔 × 惠特尼：万圣节庄园逃脱联动",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_crossover_gwylan_robin_cafe",
            domainId: DOMAIN_ID,
            title: "多 NPC 联动：格威兰 × 罗宾海风咖啡厅阳台聚餐",
            description: "联动剧情事件启动器直达格威兰与罗宾在海风咖啡厅阳台相聚的温馨多角色交叉剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "格威兰", "罗宾", "萨姆", "咖啡馆"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:gwylan-ocean-breeze",
                        mode: "live",
                        label: "格温兰 × 罗宾：海风咖啡厅阳台聚餐联动",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_crossover_avery_bailey_mansion",
            domainId: DOMAIN_ID,
            title: "多 NPC 冲突：艾弗里 × 贝利孤儿院代偿赎身搬入庄园",
            description: "联动剧情事件启动器在隔离沙盒中体验艾弗里与贝利正面交锋、代偿赎身搬入多瑙河街庄园的高能冲突（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "交叉冲突", "艾弗里", "贝利", "豪宅", "Kept"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:mansion-intro-orphanage-avery",
                        mode: "sandbox",
                        label: "艾弗里 × 贝利：孤儿院代偿赎身搬入庄园",
                    },
                },
            ],
        },
        {
            id: "yl_d12b_crossover_sydney_leighton_sirris",
            domainId: DOMAIN_ID,
            title: "多 NPC 冲突：悉尼 × 莱顿 × 西里斯图书馆对峙",
            description: "联动剧情事件启动器在隔离沙盒中体验悉尼、莱顿校长与西里斯在学校图书馆的三方对峙剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多NPC联动", "交叉冲突", "悉尼", "莱顿", "西里斯", "图书馆"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sydney-leighton-intervene",
                        mode: "sandbox",
                        label: "悉尼 × 礼顿 × 西里斯：图书馆失窃对峙",
                    },
                },
            ],
        },

        // ============================================================
        // F. 状态监控预设 (Watchers — 覆盖核心具名与持久化角色实时状态)
        // ============================================================
        {
            id: "yl_d12b_watcher_kylar_jealousy",
            domainId: DOMAIN_ID,
            title: "监控：凯拉尔嫉妒值（Kylar.rage）",
            description: "钉选在左侧状态栏实时监控凯拉尔嫉妒值（接近 96 将触发街头与地下室强制劫持）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "凯拉尔", "嫉妒", "rage"],
            recommended: true,
            metric: { metricId: "npc_stat", params: { npc: "Kylar", stat: "rage" } },
        },
        {
            id: "yl_d12b_watcher_avery_rage",
            domainId: DOMAIN_ID,
            title: "监控：艾弗里怒气值（Avery.rage）",
            description: "实时监控艾弗里怒气值，避免豪宅晚餐考评与约会途中怒气爆表引发决裂或地牢事件。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "艾弗里", "怒气", "豪宅"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Avery", stat: "rage" } },
        },
        {
            id: "yl_d12b_watcher_robin_trauma",
            domainId: DOMAIN_ID,
            title: "监控：罗宾心理创伤（Robin.trauma）",
            description: "实时留意罗宾心理创伤值，及时安抚与保护以维持罗宾支线温暖走向。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "罗宾", "创伤", "Robin"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Robin", stat: "trauma" } },
        },
        {
            id: "yl_d12b_watcher_sydney_purity",
            domainId: DOMAIN_ID,
            title: "监控：悉尼圣殿纯洁度（Sydney.purity）",
            description: "实时观察悉尼纯洁度变化，精准把控纯洁守誓与堕落破誓双线分界点。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "悉尼", "纯洁", "圣殿"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Sydney", stat: "purity" } },
        },
        {
            id: "yl_d12b_watcher_gwylan_yearning",
            domainId: DOMAIN_ID,
            title: "监控：格威兰思慕值（Gwylan.dom）",
            description: "实时查看格威兰思慕值（Yearning，上限 150），追踪森林仪式与伴侣阶段进展。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "格威兰", "思慕", "Yearning"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Gwylan", stat: "dom" } },
        },
        {
            id: "yl_d12b_watcher_whitney_dom",
            domainId: DOMAIN_ID,
            title: "监控：惠特尼支配度（Whitney.dom）",
            description: "实时追踪惠特尼支配度变化，便于切换强势霸凌路线或反客为主路线。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "惠特尼", "支配度", "Whitney"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Whitney", stat: "dom" } },
        },
        {
            id: "yl_d12b_watcher_mickey_tasks",
            domainId: DOMAIN_ID,
            title: "监控：黑客米奇委托进度（持久化 NPC）",
            description: "实时监控持久化角色黑客米奇（hacker）的已完成委托数与当前接单状态。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "持久化NPC", "黑客米奇", "Mickey", "hacker"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "hacker", stat: "love" } },
        },
        {
            id: "yl_d12b_watcher_manager_love",
            domainId: DOMAIN_ID,
            title: "监控：写字楼职场主管好感（持久化 NPC）",
            description: "实时查看持久化角色职场主管（manager / $managerLove）的好感度，辅助解锁艾弗里高街写字楼支线。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "持久化NPC", "职场主管", "manager"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "manager", stat: "love" } },
        },
        {
            id: "yl_d12b_watcher_prison_anxious_guard",
            domainId: DOMAIN_ID,
            title: "监控：监狱焦虑狱警信任度（持久化 NPC）",
            description: "实时监控监狱持久化角色焦虑狱警（anxious_guard / $prison.anxious）的信任度，复制可快速改选其余 5 位狱警/狱友。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "持久化NPC", "监狱", "狱警", "anxious_guard"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "anxious_guard", stat: "love" } },
        },
        {
            id: "yl_d12b_watcher_kylar_altar_progress",
            domainId: DOMAIN_ID,
            title: "监控：凯拉尔森林祭坛图书馆调查进度",
            description: "实时读取 0.5.13 凯拉尔父母录像带调查链的学校图书馆进度（$kylar_altar_library，满 100 即可前往柜台与圣殿继续）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "凯拉尔", "森林祭坛", "父母录像带", "0.5.13"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.kylar_altar_library" } },
        },

        // ============================================================
        // G. 自动守护预设 (Auto-Guards — 仅使用即时生效声明式动作，沙盒试玩期间自动暂停)
        // ============================================================
        {
            id: "yl_d12b_guard_kylar_jealousy_calm",
            domainId: DOMAIN_ID,
            title: "守护：凯拉尔嫉妒自动安抚（防止劫持囚禁）",
            description: "每次过场检查：当凯拉尔嫉妒值 >= 75 时自动降至 0，防止与其他角色互动时触发凯拉尔极端嫉妒劫持。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "凯拉尔", "嫉妒", "防劫持"],
            recommended: true,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "npc_stat", params: { npc: "Kylar", stat: "rage" }, op: ">=", value: 75 },
            ],
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Kylar", stats: { rage: 0 }, label: "自动安抚凯拉尔嫉妒归零" } },
            ],
        },
        {
            id: "yl_d12b_guard_avery_rage_calm",
            domainId: DOMAIN_ID,
            title: "守护：艾弗里怒气自动平息（豪宅防决裂）",
            description: "每次过场检查：当艾弗里怒气值 >= 60 时自动清零怒气并重置暴怒标记，避免约会或豪宅晚宴决裂。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "艾弗里", "怒气", "豪宅"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "npc_stat", params: { npc: "Avery", stat: "rage" }, op: ">=", value: 60 },
            ],
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Avery", stats: { rage: 0 }, label: "自动平息艾弗里怒气" } },
                { blockId: "set_var", params: { path: "V.averyragerevealed", value: 0, label: "重置暴怒标记", valueLabel: "0" } },
            ],
        },
        {
            id: "yl_d12b_guard_robin_trauma_shield",
            domainId: DOMAIN_ID,
            title: "守护：罗宾心理创伤自动清零与信心维护",
            description: "每日检查：当罗宾创伤值 >= 25 时自动清零创伤并回补自信度，守护罗宾支线不受重创。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "罗宾", "创伤", "护盾"],
            recommended: false,
            trigger: "day",
            logic: "and",
            conditions: [
                { metricId: "npc_stat", params: { npc: "Robin", stat: "trauma" }, op: ">=", value: 25 },
            ],
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Robin", stats: { trauma: 0, dom: 80 }, label: "清零罗宾创伤并恢复信心" } },
            ],
        },
        {
            id: "yl_d12b_guard_gwylan_wary_clear",
            domainId: DOMAIN_ID,
            title: "守护：格威兰戒备度自动清零（防闭门拒客）",
            description: "每次过场检查：当格威兰戒备值（$gwylan.wary）>= 1 时自动归零，防止森林杂货铺触发冷战或闭门。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "格威兰", "戒备度", "森林店铺"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.gwylan.wary" }, op: ">=", value: 1 },
            ],
            steps: [
                { blockId: "set_var", params: { path: "V.gwylan.wary", value: 0, label: "格威兰戒备度归零", valueLabel: "0" } },
            ],
        },
        {
            id: "yl_d12b_guard_whitney_eden_love_keeper",
            domainId: DOMAIN_ID,
            title: "守护：惠特尼与伊甸好感防衰减维护",
            description: "每日检查：当惠特尼好感 < 20 或伊甸好感 < 100 时自动回补，确保持续满足高阶攻略与救援事件门槛。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "惠特尼", "伊甸", "好感维护"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "npc_stat", params: { npc: "Whitney", stat: "love" }, op: "<", value: 20 },
                { metricId: "npc_stat", params: { npc: "Eden", stat: "love" }, op: "<", value: 100 },
            ],
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Whitney", stats: { love: 30 }, label: "回补惠特尼好感至 30" } },
                { blockId: "set_npc_flags", params: { npc: "Eden", stats: { love: 150 }, label: "回补伊甸好感至 150" } },
            ],
        },
    ]);

    return {
        domainId: DOMAIN_ID,
        presets: PRESETS,
    };
});
