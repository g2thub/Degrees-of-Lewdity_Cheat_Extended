/**
 * Deep Gameplay Presets — Domain D11:
 * 12 类囚禁循环、异境生存、角色监禁与终局路线
 *
 * Covers all 12 captivity & otherworld survival loops, named character captivities,
 * and major endgame routes verified verbatim against Degrees of Lewdity 0.5.13.8 official source:
 *   1. Town Prison (loc-prison)
 *   2. Forest Asylum & Hospital Transfer (loc-asylum, loc-hospital/abduction)
 *   3. Underground Auction Brothel & Robin Co-Imprisonment (loc-underground)
 *   4. Remy Livestock Farm & Moor Abduction (loc-livestock, loc-moor/abduction)
 *   5. Reworked 0.5.13 Underground Mines (loc-mines)
 *   6. Old Sewers & Morgan (overworld-underground / loc-sewers)
 *   7. Zephyr Pirate Ship (loc-pirates)
 *   8. Mysterious Island Survival (loc-island)
 *   9. Wolf Cave Pack (loc-wolfpack)
 *  10. Great Hawk Bird Tower (loc-bird)
 *  11. Dog Pound (loc-pound)
 *  12. Tentacle Plains / Tenyclus & Ivory Wraith Underwater Prison (loc-tentacle-world, loc-lake/ivory)
 *  13. Monster Tower & Named Character Captivities (Eden Cabin, Kylar Basement, Avery Dungeon)
 *  14. Endgame Routes (Avery Skyscraper Blood Moon Ceremony & Hopeless Cycle 7 Endings)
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
        const ns = ".CEYanlingPresets_D11";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D11";

    // Complete schema-safe baseline fields matching <<prison_init>> (overworld-town/loc-prison/widgets.twee)
    // Ensures Day-1 fresh saves where V.prison starts undefined never end up with a partial object.
    function prisonBaseAssignments() {
        return [
            { path: "V.prison.guards", value: 100, label: "狱警好感" },
            { path: "V.prison.inmates", value: 100, label: "囚犯声望" },
            { path: "V.prison.hope", value: 100, label: "监狱希望" },
            { path: "V.prison.reb", value: 100, label: "监狱反抗" },
            { path: "V.prison.cell_trouble", value: 0, label: "牢房违规度" },
            { path: "V.prison.prayer_trouble", value: 0, label: "祈祷违规度" },
            { path: "V.prison.punishments", value: ["free use", "nude", "blindfold", "topless", "leash", "underwear", "cuffs", "bottomless", "gag", "bindings", "rut"], label: "惩罚池完整初始化" },
            { path: "V.prison.active_punishments", value: [], label: "清空当前惩罚束缚" },
            { path: "V.prison.punishment_intro", value: 0, label: "惩罚开场标记" },
            { path: "V.prison.attention", value: 0, label: "监狱注目度" },
            { path: "V.prison.attention_level", value: 0, label: "监狱注目等级" },
            { path: "V.prison.scarred_level", value: 0, label: "疤面囚犯阶位" },
            { path: "V.prison.tattooed_level", value: 0, label: "纹身囚犯阶位" },
            { path: "V.prison.hours_worked", value: 9, label: "当日工时已达标" },
            { path: "V.prison.work_check", value: 1, label: "当日工时检查完成" },
            { path: "V.prison.medical_intro", value: 1, label: "医务室工种已开启" },
            { path: "V.prison.spire_intro", value: 1, label: "尖塔工种已开启" },
            { path: "V.prison.morning", value: 1, label: "晨间点名已完成" },
        ];
    }

    // Complete schema-safe baseline fields matching <<avery_mansion_init>> (overworld-town/special-avery/widgets mansion.twee)
    // Prevents TypeErrors in 03-JavaScript/named-npc.js when executed on a Day-1 fresh save.
    function averyMansionBaseAssignments() {
        return [
            { path: "V.avery_mansion.version", value: 5, label: "艾弗里庄园数据结构版本" },
            { path: "V.avery_mansion.pool", value: 0, label: "庄园泳池清洁度" },
            { path: "V.avery_mansion.kitchen", value: 0, label: "庄园厨房清洁度" },
            { path: "V.avery_mansion.lounge", value: 0, label: "庄园客厅清洁度" },
            { path: "V.avery_mansion.display", value: 0, label: "庄园陈列室清洁度" },
            { path: "V.avery_mansion.bedroom", value: 0, label: "庄园卧室清洁度" },
            { path: "V.avery_mansion.bathroom", value: 0, label: "庄园浴室清洁度" },
            { path: "V.avery_mansion.dining", value: 0, label: "庄园餐厅清洁度" },
            { path: "V.avery_mansion.garden", value: 0, label: "庄园花园清洁度" },
            { path: "V.avery_mansion.study", value: 0, label: "庄园书房清洁度" },
            { path: "V.avery_mansion.garage", value: 0, label: "庄园车库清洁度" },
            { path: "V.avery_mansion.jobs", value: [], label: "庄园任务列表" },
            { path: "V.avery_mansion.schedule", value: "home", label: "艾弗里日程设为在家" },
            { path: "V.avery_mansion.state", value: "normal", label: "庄园状态正常" },
            { path: "V.avery_mansion.days", value: 7, label: "庄园入住天数" },
            { path: "V.avery_mansion.days_absent", value: 0, label: "清零缺席天数" },
            { path: "V.avery_mansion.walk_cycle", value: 0, label: "巡逻周期" },
            { path: "V.avery_mansion.display_antiques", value: 0, label: "陈列古董计数" },
            { path: "V.avery_mansion.food", value: "hamburger", label: "餐食配置" },
            { path: "V.avery_mansion.food_last", value: "none", label: "上次餐食" },
            { path: "V.avery_mansion.date_ready", value: true, label: "庄园约会就绪" },
            { path: "V.avery_mansion.date_seen", value: false, label: "约会查看标记" },
            { path: "V.avery_mansion.party_state", value: "waiting", label: "晚宴状态" },
            { path: "V.avery_mansion.guest", value: "Bailey", label: "庄园访客" },
            { path: "V.avery_mansion.landry", value: 0, label: "兰德里线进度" },
            { path: "V.avery_mansion.rage.work", value: false, label: "清除家务怒火" },
            { path: "V.avery_mansion.rage.apologetic", value: false, label: "清除道歉惩罚" },
            { path: "V.avery_mansion.rage.dinner_missed", value: 0, label: "清零缺席晚餐" },
            { path: "V.avery_mansion.rage.dinner_done", value: 1, label: "晚餐完成计数" },
            { path: "V.avery_mansion.rage.dinner_wrong", value: false, label: "清除晚餐失误" },
            { path: "V.avery_mansion.rage.assess", value: 0, label: "考评怒火归零" },
            { path: "V.avery_mansion.rage.timer", value: 0, label: "怒火计时归零" },
            { path: "V.avery_mansion.fox.progress", value: 0, label: "庄园狐狸进度" },
            { path: "V.avery_mansion.fox.known", value: false, label: "庄园狐狸知晓标记" },
            { path: "V.avery_mansion.kitchen_made", value: 0, label: "烹饪计数" },
            { path: "V.avery_mansion.recipe", value: [], label: "食谱列表" },
            { path: "V.avery_mansion.attend", value: {}, label: "出席记录" },
            { path: "V.daily.avery.morning_bath", value: "done", label: "艾弗里晨浴标记" },
            { path: "V.wardrobes.avery_mansion.unlocked", value: true, label: "解锁庄园衣柜" },
        ];
    }

    const presets = [
        // =========================================================================
        // 1. 城镇监狱循环 (Town Prison — loc-prison)
        // =========================================================================
        {
            id: "yl_d11_prison_reputation_and_names",
            domainId: DOMAIN_ID,
            title: "监狱声望全满 + 6 名狱警/囚友真名与庇护（More than a Number）",
            description: "拉满狱警好感、囚犯声望、牢狱希望与反抗，同步 4 名狱警与 2 名囚友真名及满关系（$per_npc.*.name_known=1），获得疤面囚犯庇护并完成当日工时。",
            kind: "action",
            executionKind: "instant",
            tags: ["监狱", "声望", "狱警", "囚犯", "真名", "More than a Number"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...prisonBaseAssignments(),
                            { path: "V.prison_intro", value: 1, label: "监狱人物已初始化" },
                            { path: "V.prison_wren_intro", value: 1, label: "Wren 海滩交易开启" },
                            { path: "V.prison_wren_boat_intro", value: 1, label: "Wren 逃生船对话开启" },
                            { path: "V.prison.relaxed", value: 100, label: "悠闲狱警信任" },
                            { path: "V.prison.anxious", value: 100, label: "焦虑狱警信任" },
                            { path: "V.prison.veteran", value: 100, label: "资深狱警信任" },
                            { path: "V.prison.methodical", value: 100, label: "严谨狱警信任" },
                            { path: "V.prison.scarred", value: 100, label: "疤面囚犯好感" },
                            { path: "V.prison.tattooed", value: 100, label: "纹身囚犯兴趣" },
                            { path: "V.prison.protection", value: "scarred", label: "获得疤面囚犯庇护" },
                            { path: "V.prison.job", value: "spire", label: "当前工种设为尖塔" },
                            { path: "V.prison.shock", value: 0, label: "电击项圈已禁用" },
                            { path: "V.prison.teeth", value: 100, label: "鲨鱼牙数量" },
                            { path: "V.prison.pills", value: 5, label: "医务室药丸储备" },
                            { path: "V.prison.kylar", value: "active", label: "凯拉尔同狱活跃态" },
                        ],
                        summaryLabel: "拉满监狱全部声望、6 人关系与疤面囚犯庇护",
                    },
                },
                { blockId: "set_npc_flags", params: { npc: "relaxed_guard", persistent: true, stats: { name_known: 1 }, label: "知晓悠闲狱警真名" } },
                { blockId: "set_npc_flags", params: { npc: "anxious_guard", persistent: true, stats: { name_known: 1 }, label: "知晓焦虑狱警真名" } },
                { blockId: "set_npc_flags", params: { npc: "veteran_guard", persistent: true, stats: { name_known: 1 }, label: "知晓资深狱警真名" } },
                { blockId: "set_npc_flags", params: { npc: "methodical_guard", persistent: true, stats: { name_known: 1 }, label: "知晓严谨狱警真名" } },
                { blockId: "set_npc_flags", params: { npc: "scarred_inmate", persistent: true, stats: { name_known: 1 }, label: "知晓疤面囚犯真名" } },
                { blockId: "set_npc_flags", params: { npc: "tattooed_inmate", persistent: true, stats: { name_known: 1 }, label: "知晓纹身囚犯真名" } },
            ],
        },
        {
            id: "yl_d11_prison_breakout_and_sentence_prep",
            domainId: DOMAIN_ID,
            title: "监狱越狱全筹码备妥（断电项圈 / 地洞 120 / 鹰友 / 100 鲨鱼牙 / 刑期归 1）",
            description: "一次备齐全部越狱与刑满筹码：禁用电击项圈（Breaker）、海报与小锤及 120 进度穿墙隧道（Time and Pressure）、绳索与尖塔鹰群结盟（Friends in the Sky）、100 颗鲨鱼牙，并将剩余刑期缩至 1 天（Institutionalised）。",
            kind: "action",
            executionKind: "instant",
            tags: ["监狱", "越狱", "鲨鱼牙", "电击项圈", "Breaker", "Time and Pressure", "Friends in the Sky", "Institutionalised"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...prisonBaseAssignments(),
                            { path: "V.prison.relaxed", value: 80, label: "悠闲狱警信任" },
                            { path: "V.prison.anxious", value: 80, label: "焦虑狱警信任" },
                            { path: "V.prison.veteran", value: 80, label: "资深狱警信任" },
                            { path: "V.prison.methodical", value: 80, label: "严谨狱警信任" },
                            { path: "V.prison.scarred", value: 80, label: "疤面囚犯好感" },
                            { path: "V.prison.tattooed", value: 80, label: "纹身囚犯兴趣" },
                            { path: "V.prison.job", value: "spire", label: "调岗至尖塔工种" },
                            { path: "V.prison.shock", value: 0, label: "电击项圈已禁用 (Breaker)" },
                            { path: "V.prison.poster", value: "puppy", label: "牢房掩护海报" },
                            { path: "V.prison.hammer", value: 1, label: "持有挖墙小锤" },
                            { path: "V.prison.tunnel", value: 120, label: "地洞已挖通至海崖 (120)" },
                            { path: "V.prison.rope", value: 2, label: "尖塔绳索已固定" },
                            { path: "V.prison.watchers_friend", value: 2, label: "已与尖塔守望鹰群结盟" },
                            { path: "V.prison.teeth", value: 100, label: "持有 100 颗鲨鱼牙" },
                            { path: "V.prison.pills", value: 5, label: "持有医务室药丸" },
                            { path: "V.prison.time", value: 1, label: "剩余刑期缩至 1 天" },
                            { path: "V.prison.kylar", value: "active", label: "凯拉尔同狱可同行越狱" },
                        ],
                        summaryLabel: "备妥监狱全部越狱筹码（断电/挖通地洞/鹰友/鲨鱼牙/刑期1天）",
                    },
                },
            ],
        },
        {
            id: "yl_d11_prison_intro_scene",
            domainId: DOMAIN_ID,
            title: "城镇监狱：入狱开端直达（Prison Intro）",
            description: "联动剧情事件启动器直接体验城镇监狱入狱开端剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["监狱", "入狱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:prison-intro",
                        mode: "sandbox",
                        label: "城镇监狱入狱开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_prison_canteen_wren_scene",
            domainId: DOMAIN_ID,
            title: "城镇监狱：海滩放风与 Wren 鲨鱼牙交易直达",
            description: "联动剧情事件启动器直达监狱海滩放风与 Wren 交易/乘船越狱入口（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["监狱", "Wren", "海滩", "鲨鱼牙", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:prison-beach-wren",
                        mode: "sandbox",
                        label: "监狱海滩放风与 Wren 交易",
                    },
                },
            ],
        },
        {
            id: "yl_d11_prison_escape_scene",
            domainId: DOMAIN_ID,
            title: "城镇监狱：越狱脱逃直达（Not Meant to be Caged）",
            description: "联动剧情事件启动器直达监狱越狱脱逃场景（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["监狱", "越狱", "逃脱", "Not Meant to be Caged", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:prison-escape",
                        mode: "sandbox",
                        label: "城镇监狱越狱脱逃",
                    },
                },
            ],
        },

        // =========================================================================
        // 2. 森林精神病院循环与医院防转送 (Forest Asylum — loc-asylum, loc-hospital/abduction)
        // =========================================================================
        {
            id: "yl_d11_asylum_status_and_escape_prep",
            domainId: DOMAIN_ID,
            title: "精神病院全筹码备妥（评估满分 / 零怀疑 / 门禁卡 / 档案室 / 花园 / 隧道 / 镜疗）",
            description: "将患者评估拉满、同步清零怀疑度（$suspicion 与 $asylumsuspicion），取得哈珀门禁卡与声东击西状态，并推进废弃深层档案室（Record Keeper）、秘密花园（Bramble Tamer）、隧道拉杆（Eyes in the Night）与镜面疗法（Mirror Madness）。",
            kind: "action",
            executionKind: "instant",
            tags: ["精神病院", "疯人院", "哈珀", "怀疑度", "门禁卡", "Record Keeper", "Bramble Tamer", "Eyes in the Night", "Mirror Madness"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.asylumstatus", value: 100, label: "精神病院乖巧评估满分" },
                            { path: "V.suspicion", value: 0, label: "安保怀疑度清零 ($suspicion)" },
                            { path: "V.asylumsuspicion", value: 0, label: "同步作弊面板怀疑度 ($asylumsuspicion)" },
                            { path: "V.asylumkeycard", value: 1, label: "持有哈珀门禁卡" },
                            { path: "V.asylumbound", value: 0, label: "解除拘束衣限制" },
                            { path: "V.asylumdistracted", value: 1, label: "护工已分散注意" },
                            { path: "V.asylummedicated", value: 0, label: "清除镇静用药标记" },
                            { path: "V.asylum_office", value: 5, label: "禁忌档案室清理完成 (Record Keeper)" },
                            { path: "V.asylum_garden", value: 5, label: "秘密花园修缮完成 (Bramble Tamer)" },
                            { path: "V.asylum_tunnels", value: 5, label: "深层隧道生物拉杆就绪 (Eyes in the Night)" },
                            { path: "V.asylum_mirror", value: 4, label: "镜面疗法终阶就绪 (Mirror Madness)" },
                            { path: "V.asylum_mirror_small", value: 1, label: "小镜面解锁" },
                            { path: "V.asylum_mirror_medium", value: 1, label: "中镜面解锁" },
                            { path: "V.asylum_mirror_large", value: 1, label: "大镜面解锁" },
                        ],
                        summaryLabel: "备妥精神病院满分评估、门禁卡与深层四大探索筹码",
                    },
                },
            ],
        },
        {
            id: "yl_d11_asylum_intro_scene",
            domainId: DOMAIN_ID,
            title: "森林精神病院：收治开端直达（Asylum Intro）",
            description: "联动剧情事件启动器直接体验森林精神病院收治开端（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["精神病院", "疯人院", "哈珀", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:asylum-intro",
                        mode: "sandbox",
                        label: "森林精神病院收治开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_asylum_depths_scene",
            domainId: DOMAIN_ID,
            title: "森林精神病院：废弃禁忌深层直达（档案室 / 花园 / 隧道 / 镜疗）",
            description: "联动剧情事件启动器直接进入精神病院废弃深层走廊探索四条隐藏线（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["精神病院", "废弃深层", "镜面疗法", "档案室", "花园", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:asylum-depths",
                        mode: "sandbox",
                        label: "精神病院废弃深层",
                    },
                },
            ],
        },
        {
            id: "yl_d11_asylum_escape_scene",
            domainId: DOMAIN_ID,
            title: "森林精神病院：越狱逃生直达（Asylum Escape）",
            description: "联动剧情事件启动器直达精神病院越狱逃脱场景（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["精神病院", "越狱", "逃脱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:asylum-escape",
                        mode: "sandbox",
                        label: "精神病院越狱逃生",
                    },
                },
            ],
        },

        // =========================================================================
        // 3. 地下拍卖妓院与 Robin 同囚分支 (Underground Brothel — loc-underground)
        // =========================================================================
        {
            id: "yl_d11_underground_dig_and_robin_prep",
            domainId: DOMAIN_ID,
            title: "地下拍卖妓院逃脱筹码 + Robin 同囚分支就绪（地洞 19 / 饮水充足）",
            description: "将牢房墙洞挖掘进度拉满至 19（任意体型立即可逃脱），补足饮水并开启 Robin 同囚对话与共同脱逃分支（$undergroundbrothel.robin=true）。",
            kind: "action",
            executionKind: "instant",
            tags: ["地下拍卖妓院", "地下室", "Robin", "罗宾", "挖洞", "逃脱"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.undergroundbrothel.active", value: true, label: "地下妓院囚禁状态激活" },
                            { path: "V.undergroundbrothel.time", value: 1, label: "囚禁天数计数" },
                            { path: "V.undergroundbrothel.timepass", value: true, label: "时间流逝标记" },
                            { path: "V.undergroundbrothel.water", value: 1, label: "饮水充足（无脱水）" },
                            { path: "V.undergroundbrothel.escape", value: 19, label: "逃生洞已挖通 (19/19)" },
                            { path: "V.undergroundbrothel.robin", value: true, label: "开启 Robin 同囚分支" },
                            { path: "V.undergroundbrothel.robinSpoke", value: false, label: "允许与 Robin 交谈" },
                            { path: "V.undergroundbrothel.robinTalk", value: 0, label: "Robin 交谈进度初始化" },
                            {
                                path: "V.undergroundbrothel.robinTopics",
                                value: { cold: "undiscussed", lonely: "undiscussed", dark: "undiscussed", scared: "undiscussed", touch: "undiscussed" },
                                label: "初始化 Robin 牢房话题",
                            },
                        ],
                        summaryLabel: "备妥地下拍卖妓院满进度逃生洞与 Robin 同囚分支",
                    },
                },
            ],
        },
        {
            id: "yl_d11_underground_intro_scene",
            domainId: DOMAIN_ID,
            title: "地下拍卖妓院：囚禁开端直达（Underground Intro）",
            description: "联动剧情事件启动器直接体验地下拍卖妓院囚禁开端（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下拍卖妓院", "囚禁", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:underground-intro",
                        mode: "sandbox",
                        label: "地下拍卖妓院囚禁开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_underground_robin_rescue_scene",
            domainId: DOMAIN_ID,
            title: "地下拍卖妓院：携 Robin 逃入森林营救直达",
            description: "联动剧情事件启动器直达地下拍卖妓院携 Robin 越狱逃入森林联动剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下拍卖妓院", "Robin", "罗宾", "营救", "逃脱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:crossover:robin-bailey-underground-escape",
                        mode: "sandbox",
                        label: "地下场所携 Robin 逃入森林",
                    },
                },
            ],
        },

        // =========================================================================
        // 4. Remy 荒原畜牧场与荒原防劫持 (Remy Livestock — loc-livestock, loc-moor/abduction)
        // =========================================================================
        {
            id: "yl_d11_livestock_escape_and_horse_prep",
            domainId: DOMAIN_ID,
            title: "Remy 畜牧场逃脱与马匹救援全筹码（服从 100 / 钥匙解锁 / 挖通 25 / 马匹满敬意）",
            description: "拉满畜牧场服从度并卸除口枷、备齐牢门钥匙与解锁状态、挖通围栏与谷仓逃生洞至 25、拉满马匹敬意以触发马群救援（Equine Rescue），并清空荒原追捕。",
            kind: "action",
            executionKind: "instant",
            tags: ["畜牧场", "Remy", "雷米", "逃脱", "钥匙", "马匹救援", "Runaway Cattle", "Equine Rescue"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.livestock.intro", value: true, label: "畜牧场状态初始化" },
                            { path: "V.livestock.obey", value: 100, label: "畜牧场服从度拉满 (100)" },
                            { path: "V.livestock.muzzle", value: false, label: "解除畜牧场口枷标记" },
                            { path: "V.livestock.noise", value: false, label: "重置噪音告警" },
                            { path: "V.livestock.pride", value: 1, label: "农场之傲标记" },
                            { path: "V.livestock.seen", value: ["corner", "door", "trough", "grass", "fence", "river"], label: "已勘察全逃脱地形" },
                            { path: "V.livestock.lock.intro", value: true, label: "已检视门锁" },
                            { path: "V.livestock.lock.keys", value: true, label: "持有偷来的钥匙串" },
                            { path: "V.livestock.lock.unlocked", value: true, label: "畜棚门锁已解开" },
                            { path: "V.livestock.lock.cooldown", value: 0, label: "清零门锁冷却" },
                            { path: "V.livestock.dig.fence", value: 25, label: "围栏地洞已挖通 (25)" },
                            { path: "V.livestock.dig.barn", value: 25, label: "谷仓角落已挖通 (25)" },
                            { path: "V.farm.beasts.horses", value: 30, label: "马群敬意拉满 (Equine Rescue)" },
                            { path: "V.moor_hunt", value: 0, label: "清空荒原追捕风险" },
                        ],
                        summaryLabel: "备妥 Remy 畜牧场钥匙、25 进度逃生洞与马匹满敬意救援",
                    },
                },
            ],
        },
        {
            id: "yl_d11_livestock_intro_scene",
            domainId: DOMAIN_ID,
            title: "Remy 畜牧场：囚禁开端直达（Livestock Intro）",
            description: "联动剧情事件启动器直接进入 Remy 荒原畜牧场囚禁开端（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["畜牧场", "Remy", "雷米", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:livestock-intro",
                        mode: "sandbox",
                        label: "Remy 畜牧场囚禁开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_livestock_escape_scene",
            domainId: DOMAIN_ID,
            title: "Remy 畜牧场：逃出生天直达（Runaway Cattle）",
            description: "联动剧情事件启动器直达 Remy 畜牧场逃脱剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["畜牧场", "Remy", "逃脱", "Runaway Cattle", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:livestock-escape",
                        mode: "sandbox",
                        label: "Remy 畜牧场逃脱",
                    },
                },
            ],
        },

        // =========================================================================
        // 5. DoL 0.5.13.8 重构地下矿井 (Reworked Underground Mines — loc-mines)
        // =========================================================================
        {
            id: "yl_d11_mines_revolt_and_deep_prep",
            domainId: DOMAIN_ID,
            title: "0.5.13 重构地下矿井全筹码（炸药成型 / 矿洞希望 50 / 迷宫道具 / 紫钻最深处）",
            description: "依据 DoL 0.5.13.8 新版矿井源码完整备妥：炸药 10/10 完工、希望 50、3 路牵制当日就绪、起义武器/地图/灯笼/矿尘、脚镣濒断（shackle=1）、满级镐技，并打通塌方隧道直达水淹紫钻祭坛（Rock Bottom）。",
            kind: "action",
            executionKind: "instant",
            tags: ["矿井", "地下矿洞", "炸药", "起义", "迷宫", "紫钻", "Down Below", "The Time is Now", "Rock Bottom"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.prof.pickaxe", value: 1000, label: "采矿镐熟练度满级 (1000)" },
                            { path: "V.mine.hope", value: 50, label: "矿洞奴工希望拉满 (50)" },
                            { path: "V.mine.bomb.parts", value: 10, label: "炸药零件储备 (10)" },
                            { path: "V.mine.bomb.progress", value: 10, label: "炸药组装完成 (10/10)" },
                            { path: "V.mine.job.list", value: ["mining", "minecarts", "cleaning"], label: "矿井三工种轮换列表" },
                            { path: "V.mine.job.mining.shackle", value: 1, label: "脚镣已松动濒断 (1)" },
                            { path: "V.mine.job.cleaning", value: {}, label: "清理工种状态对象" },
                            { path: "V.mine.favor.job", value: {}, label: "矿井人情任务对象" },
                            { path: "V.mine.favor.night", value: 1, label: "夜间营火人情就绪" },
                            { path: "V.mine.distraction.minecarts", value: 0, label: "矿车线牵制当日触发" },
                            { path: "V.mine.distraction.mining", value: 0, label: "采矿线牵制当日触发" },
                            { path: "V.mine.distraction.night", value: 0, label: "夜间线牵制当日触发" },
                            { path: "V.mine.setup.map", value: 1, label: "持有矿井完整地图" },
                            { path: "V.mine.setup.weapons", value: 1, label: "已藏匿起义武器" },
                            { path: "V.mine.setup.lantern", value: 1, label: "持有迷宫探路灯笼" },
                            { path: "V.mine.setup.dust", value: 5, label: "持有迷眼矿尘 (5 份)" },
                            { path: "V.mine.song", value: 1, label: "矿工起义战歌士气" },
                            { path: "V.mine.gemPool", value: [], label: "宝石矿池初始化" },
                            { path: "V.mine.tunnel.intro", value: 1, label: "已发现深处塌方支洞" },
                            { path: "V.mine.tunnel.collapse", value: 11, label: "塌方已彻底清通 (直通水淹隧道)" },
                            { path: "V.mine.tunnel.diamond", value: 0, label: "紫钻待拾取状态" },
                        ],
                        summaryLabel: "备妥 0.5.13 重构地下矿井炸药起义、迷宫逃生与最深处紫钻前置",
                    },
                },
            ],
        },
        {
            id: "yl_d11_mines_revolt_bomb_scene",
            domainId: DOMAIN_ID,
            title: "0.5.13 重构地下矿井：炸药爆破起义胜利直达（The Time is Now / Down Below）",
            description: "联动剧情事件启动器直接体验炸药爆破矿洞闸门终结奴役起义结局（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["矿井", "炸药", "起义", "The Time is Now", "Down Below", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:mine-revolt-bomb",
                        mode: "sandbox",
                        label: "矿井爆破闸门起义胜利",
                    },
                },
            ],
        },
        {
            id: "yl_d11_mines_escape_maze_scene",
            domainId: DOMAIN_ID,
            title: "0.5.13 重构地下矿井：矿洞迷宫潜行逃脱直达（Mine Escape Maze）",
            description: "联动剧情事件启动器直接进入新版矿洞网格迷宫逃脱玩法（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["矿井", "迷宫", "逃脱", "MineMaze", "Down Below", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:mine-escape-maze",
                        mode: "sandbox",
                        label: "矿洞迷宫逃脱",
                    },
                },
            ],
        },
        {
            id: "yl_d11_mines_rock_bottom_scene",
            domainId: DOMAIN_ID,
            title: "0.5.13 重构地下矿井：最深处紫钻祭坛直达（Rock Bottom）",
            description: "备妥矿井深层水淹通道标记并直接进入最深处紫钻洞穴（Mine Diamond，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["矿井", "最深处", "紫钻", "Rock Bottom", "古董", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Mine Diamond",
                        label: "矿井最深处紫钻洞穴",
                        preSetup: {
                            endCombat: true,
                            location: "mine",
                            vars: {
                                "V.mine.tunnel.intro": 1,
                                "V.mine.tunnel.collapse": 11,
                                "V.mine.tunnel.diamond": 0,
                            },
                        },
                    },
                },
            ],
        },

        // =========================================================================
        // 6. 旧下水道与 Morgan (Old Sewers & Morgan — overworld-underground)
        // =========================================================================
        {
            id: "yl_d11_sewers_morgan_escape_prep",
            domainId: DOMAIN_ID,
            title: "旧下水道解除 Morgan 追捕并放回逃生爬梯",
            description: "立即终止 Morgan 的追捕状态（$sewerschased=0）使排水道逃生梯重新可用、提升 Morgan 好感，并解锁走私酒吧捷径。",
            kind: "action",
            executionKind: "instant",
            tags: ["旧下水道", "下水道", "Morgan", "摩根", "追捕", "逃脱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sewersintro", value: 1, label: "已初见旧下水道 Morgan" },
                            { path: "V.sewerschased", value: 0, label: "解除 Morgan 追捕状态" },
                            { path: "V.sewerschasedstep", value: 0, label: "清零追捕步数" },
                            { path: "V.sewersevent", value: 12, label: "延缓下水道随机事件" },
                            { path: "V.smuggler_pub_known", value: 1, label: "解锁走私酒馆捷径" },
                        ],
                        summaryLabel: "解除旧下水道 Morgan 追捕并恢复爬梯逃生通道",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Morgan", persistent: false, stats: { init: 1, love: 60 }, label: "提升 Morgan 好感至 60" },
                },
            ],
        },
        {
            id: "yl_d11_sewers_morgan_scene",
            domainId: DOMAIN_ID,
            title: "旧下水道：Morgan 巢穴互动直达（Sewers Morgan）",
            description: "联动剧情事件启动器直接体验旧下水道 Morgan 互动场景（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["旧下水道", "Morgan", "摩根", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sewers-morgan",
                        mode: "sandbox",
                        label: "旧下水道 Morgan 互动",
                    },
                },
            ],
        },

        // =========================================================================
        // 7. Zephyr 海盗船 (Zephyr Pirate Ship — loc-pirates)
        // =========================================================================
        {
            id: "yl_d11_pirates_mate_and_compass_prep",
            domainId: DOMAIN_ID,
            title: "海盗船大副阶位满声望 + 返航就绪 + 黄金罗盘（Lost Heirloom）",
            description: "晋升海盗船大副阶位（$pirate_rank=1）并拉满船员声望（$pirate_status=100）、清零监视、缩短航程至 1 天返港，同步将黄金罗盘古董（antiquegoldcompass）记为已发现。",
            kind: "action",
            executionKind: "instant",
            tags: ["海盗船", "Zephyr", "泽菲尔", "声望", "黄金罗盘", "Lost Heirloom"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pirate_intro", value: 1, label: "海盗船剧情已开启" },
                            { path: "V.pirate_rank", value: 1, label: "晋升大副阶位 (Mate)" },
                            { path: "V.pirate_status", value: 100, label: "船员声望拉满 (100)" },
                            { path: "V.pirate_watch", value: 0, label: "清零海盗船监视度" },
                            { path: "V.pirate_journey", value: 1, label: "剩余航程缩至 1 天靠岸" },
                        ],
                        summaryLabel: "晋升海盗船大副满声望并准备靠岸返航",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Zephyr", persistent: false, stats: { init: 1, love: 60 }, label: "提升泽菲尔船长好感" },
                },
                {
                    blockId: "unlock_antique",
                    params: { antiqueId: "antiquegoldcompass", status: "found", label: "发现黄金罗盘古董 (Lost Heirloom)" },
                },
            ],
        },
        {
            id: "yl_d11_pirates_intro_scene",
            domainId: DOMAIN_ID,
            title: "Zephyr 海盗船：登船俘虏开端直达（Pirate Intro）",
            description: "联动剧情事件启动器直接体验 Zephyr 海盗船俘虏登船开端（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海盗船", "Zephyr", "泽菲尔", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pirate-intro",
                        mode: "sandbox",
                        label: "Zephyr 海盗船俘虏开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_pirates_end_return_scene",
            domainId: DOMAIN_ID,
            title: "Zephyr 海盗船：靠岸脱身返港直达（Pirate End）",
            description: "联动剧情事件启动器直接体验海盗船靠岸脱身返港场景（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海盗船", "Zephyr", "逃脱", "返港", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pirate-end",
                        mode: "sandbox",
                        label: "海盗船靠岸返港",
                    },
                },
            ],
        },

        // =========================================================================
        // 8. 神秘孤岛荒野求生 (Mysterious Island — loc-island)
        // =========================================================================
        {
            id: "yl_d11_island_full_survival_and_escape_prep",
            domainId: DOMAIN_ID,
            title: "神秘孤岛全探索与逃脱毕业（全 6 区 / 王座 / 面具 100 / 镀金长矛 / 木筏 100）",
            description: "一键解锁孤岛全部 6 大探索区域（Prehistoric Landscape）、谷地顶配营地与王者木座（Wild Monarch）、满分岛民面具（Face of a Guardian）与精通岛民语（Naturalised）、持有镀金长矛（Gilded Spear）、50 木材/40 核桃，以及 100% 可启航逃生木筏。",
            kind: "action",
            executionKind: "instant",
            tags: ["神秘孤岛", "孤岛", "王座", "面具", "镀金长矛", "木筏", "Lost World", "Prehistoric Landscape", "Face of a Guardian", "Wild Monarch", "Naturalised", "Gilded Spear"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.island.home", value: "gulch", label: "主营地设为最大峡谷 (gulch)" },
                            { path: "V.island.rocky_hillock.space", value: 1, label: "岩石小丘空间" },
                            { path: "V.island.rocky_hillock.space_used", value: 0, label: "岩石小丘已用空间" },
                            { path: "V.island.waterfall.space", value: 3, label: "瀑布营地空间" },
                            { path: "V.island.waterfall.space_used", value: 0, label: "瀑布营地已用空间" },
                            { path: "V.island.gulch.space", value: 5, label: "峡谷营地总空间" },
                            { path: "V.island.gulch.space_used", value: 5, label: "峡谷营地已建满设施" },
                            { path: "V.island.gulch.trap", value: "advanced", label: "高级防御陷阱" },
                            { path: "V.island.gulch.curtains", value: "advanced", label: "高级营地帷幕" },
                            { path: "V.island.gulch.bird_feeder", value: "advanced", label: "高级喂鸟器" },
                            { path: "V.island.gulch.camouflage", value: "advanced", label: "高级营地伪装" },
                            { path: "V.island.gulch.decor", value: "advanced", label: "高级营地装饰" },
                            { path: "V.island.gulch.decoration", value: "figurines", label: "木雕摆件" },
                            { path: "V.island.gulch.chair", value: "advanced", label: "已建成荒野王座 (Wild Monarch)" },
                            { path: "V.island.explore_locations", value: ["shore", "wood", "battleground", "castle", "bay", "plain"], label: "解锁孤岛全部 6 大区域" },
                            { path: "V.island.explore_count", value: 30, label: "孤岛探索计数" },
                            { path: "V.island.explore", value: "none", label: "重置当前探索态" },
                            { path: "V.island.wood", value: 50, label: "木材储备 (50)" },
                            { path: "V.island.walnut", value: 20, label: "鲜核桃储备 (20)" },
                            { path: "V.island.walnut_dried", value: 20, label: "干核桃储备 (20)" },
                            { path: "V.island.tide", value: 0, label: "潮汐退潮安全态 (0)" },
                            { path: "V.island.tide_distance", value: 0, label: "海滩距林缘距离重置" },
                            { path: "V.island.hide", value: 10, label: "营地隐蔽度拉满" },
                            { path: "V.island.raft", value: 100, label: "逃生木筏 100% 完工" },
                            { path: "V.islander_mask", value: 100, label: "岛民面具工艺满级 (100)" },
                            { path: "V.islander_language", value: 100, label: "完全精通岛民古语 (100)" },
                            { path: "V.spear_vessel", value: "held", label: "已取得圣殿镀金长矛" },
                            { path: "V.hunger", value: 0, label: "饱腹无饥饿 (0)" },
                        ],
                        summaryLabel: "神秘孤岛全 6 区域、王座、满级面具/语言、镀金长矛与木筏就绪",
                    },
                },
            ],
        },
        {
            id: "yl_d11_island_explore_scene",
            domainId: DOMAIN_ID,
            title: "神秘孤岛：营地与荒野探索直达（Island）",
            description: "联动剧情事件启动器直接进入神秘孤岛营地主界面（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["神秘孤岛", "探索", "Lost World", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:island",
                        mode: "sandbox",
                        label: "神秘孤岛营地探索",
                    },
                },
            ],
        },
        {
            id: "yl_d11_island_castle_infiltrate_scene",
            domainId: DOMAIN_ID,
            title: "神秘孤岛：伪装潜入岛民城堡直达（Naturalised / Gilded Spear）",
            description: "联动剧情事件启动器直达岛民城堡门口潜入事件（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["神秘孤岛", "城堡", "潜入", "镀金长矛", "Naturalised", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:island-castle-approach",
                        mode: "sandbox",
                        label: "潜入神秘孤岛城堡",
                    },
                },
            ],
        },
        {
            id: "yl_d11_island_sail_escape_scene",
            domainId: DOMAIN_ID,
            title: "神秘孤岛：驾驶木筏返航逃脱直达（Island Sail）",
            description: "联动剧情事件启动器直达驾驶木筏启航返回城镇剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["神秘孤岛", "木筏", "逃脱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:island-sail",
                        mode: "sandbox",
                        label: "乘木筏逃离神秘孤岛",
                    },
                },
            ],
        },

        // =========================================================================
        // 9. 狼洞群体囚禁 (Wolf Cave — loc-wolfpack)
        // =========================================================================
        {
            id: "yl_d11_wolfpack_alpha_leader_prep",
            domainId: DOMAIN_ID,
            title: "狼洞头狼身份与狼群满声望（Head of the Pack / Top of the Food Chain）",
            description: "拉满狼群信任（30）、畏惧（30）、和谐（20）与凶猛（20），确立头狼地位（$wolfpackleader=1）并开启自由进出狼洞（$syndromewolves=1），同步提升黑狼好感。",
            kind: "action",
            executionKind: "instant",
            tags: ["狼洞", "狼群", "黑狼", "头狼", "声望", "Head of the Pack", "Top of the Food Chain"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.wolfpacktrust", value: 30, label: "狼群信任拉满 (30)" },
                            { path: "V.wolfpackfear", value: 30, label: "狼群畏惧拉满 (30)" },
                            { path: "V.wolfpackharmony", value: 20, label: "狼群和谐度拉满 (20)" },
                            { path: "V.wolfpackferocity", value: 20, label: "狼群凶猛度拉满 (20)" },
                            { path: "V.wolfpackleader", value: 1, label: "确立狼群头狼地位" },
                            { path: "V.syndromewolves", value: 1, label: "解锁狼洞自由往返" },
                            { path: "V.wolfpackpoisoned", value: 0, label: "清除黑狼中毒标记" },
                        ],
                        summaryLabel: "确立狼群头狼身份并拉满和谐/凶猛/信任/畏惧",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Black Wolf", persistent: false, stats: { init: 1, love: 60 }, label: "提升黑狼好感" },
                },
            ],
        },
        {
            id: "yl_d11_wolfpack_cave_scene",
            domainId: DOMAIN_ID,
            title: "狼洞：领地日常与狼群互动直达（Wolf Cave）",
            description: "联动剧情事件启动器直接前往森林狼洞领地（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["狼洞", "狼群", "黑狼", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wolf-cave",
                        mode: "live",
                        label: "狼洞日常与领地",
                    },
                },
            ],
        },

        // =========================================================================
        // 10. 巨鹰高塔囚禁 (Great Hawk Bird Tower — loc-bird)
        // =========================================================================
        {
            id: "yl_d11_bird_tower_full_nest_and_escape_prep",
            domainId: DOMAIN_ID,
            title: "巨鹰高塔全设施升级 + 战利品 + 解锁自由逃离（Terror's Equal / Birds of a Feather）",
            description: "解锁巨鹰高塔自由往返（$syndromebird=1）、开锁并挂好逃生绳、拉满全套鸟巢/避雨棚/火塘/银条战利品升级（decor=5）、解锁庄园在内的全部狩猎线并备足筑巢材料与飞行能力。",
            kind: "action",
            executionKind: "instant",
            tags: ["鹰塔", "巨鹰", "鸟巢", "羽毛", "飞行", "Terror's Equal", "Birds of a Feather"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.syndromebird", value: 1, label: "巨鹰伴侣自由往返解锁" },
                            { path: "V.birdFly", value: 1, label: "解锁羽翼飞行逃离" },
                            { path: "V.bird.lock", value: 0, label: "解除高塔门锁" },
                            { path: "V.bird.rope", value: 1, label: "备好高塔逃生绳" },
                            { path: "V.bird.clean", value: 0, label: "塔内保持洁净" },
                            { path: "V.bird.lurkersEaten", value: 5, label: "潜伏者食用记录" },
                            { path: "V.bird.loot", value: { lurker: 20, trash: 20, valuables: 20, food: 20, clothes: 20 }, label: "平衡巨鹰带回战利品权重" },
                            { path: "V.bird.state", value: "home", label: "巨鹰在巢状态" },
                            { path: "V.bird.timer", value: 120, label: "巨鹰日程计时" },
                            { path: "V.bird.syndrome", value: 100, label: "高塔适应度满值" },
                            { path: "V.bird.injured", value: 0, label: "巨鹰羽翼健康无伤" },
                            { path: "V.bird.hunts.unlocked", value: true, label: "解锁双飞狩猎" },
                            { path: "V.bird.hunts.lurkers", value: true, label: "解锁潜伏者狩猎" },
                            { path: "V.bird.hunts.materials", value: true, label: "解锁材料狩猎" },
                            { path: "V.bird.hunts.valuables", value: true, label: "解锁财宝狩猎" },
                            { path: "V.bird.hunts.estate", value: "unlocked", label: "解锁庄园银条劫掠线" },
                            { path: "V.bird.materials.wood", value: 20, label: "高塔木材 (20)" },
                            { path: "V.bird.materials.fabric", value: 20, label: "高塔布料 (20)" },
                            { path: "V.bird.materials.sticks", value: 20, label: "高塔树枝 (20)" },
                            { path: "V.bird.materials.leaves", value: 20, label: "高塔树叶 (20)" },
                            { path: "V.bird.materials.lurkers", value: 10, label: "潜伏者储备 (10)" },
                            { path: "V.bird.materials.leather", value: 10, label: "皮革储备 (10)" },
                            { path: "V.bird.materials.feathers", value: 20, label: "羽毛储备 (20)" },
                            { path: "V.bird.upgrades.mirror", value: 1, label: "高塔镜子已建" },
                            { path: "V.bird.upgrades.tools", value: 1, label: "高塔工具已建" },
                            { path: "V.bird.upgrades.tarp", value: 1, label: "防水篷布已建" },
                            { path: "V.bird.upgrades.telescope", value: 1, label: "荒原望远镜已建" },
                            { path: "V.bird.upgrades.shelter", value: 2, label: "坚固避雨棚已建" },
                            { path: "V.bird.upgrades.nest", value: 3, label: "豪华鸟巢满级 (3)" },
                            { path: "V.bird.upgrades.firepit", value: 1, label: "篝火塘已建" },
                            { path: "V.bird.upgrades.pot", value: 1, label: "烹饪铁锅已建" },
                            { path: "V.bird.upgrades.rack", value: 2, label: "高级晾肉架已建" },
                            { path: "V.bird.firepit.lastsUntil", value: 0, label: "高塔火塘燃烧截止时间戳" },
                            { path: "V.bird.firepit.updatedAt", value: 0, label: "高塔火塘状态更新时间戳" },
                            { path: "V.bird.firepit.items", value: [], label: "高塔火塘烹饪队列" },
                            { path: "V.bird.firepit.maxBurnTime", value: 21600, label: "高塔火塘最大燃烧时长 (6h)" },
                            { path: "V.bird.firepit.maxItems", value: 4, label: "高塔火塘烹饪槽位 (4)" },
                            { path: "V.bird.firepit.cookMult", value: 2, label: "高塔火塘烹饪倍率 (2×)" },
                            { path: "V.bird.firepit.cookTime.lurker", value: 86400, label: "潜伏者基准烹饪时长 (24h)" },
                            { path: "V.bird.upgrades.snare", value: 1, label: "潜伏者陷阱已建" },
                            { path: "V.bird.upgrades.decor", value: 5, label: "狩猎战利品与银条满阶 (5)" },
                            { path: "V.bird.upgrades.wardrobe", value: 1, label: "高塔衣柜已建" },
                            { path: "V.hunger", value: 0, label: "清空饥饿值" },
                        ],
                        summaryLabel: "巨鹰高塔满级设施、全狩猎线与自由逃离筹码就绪",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Great Hawk", persistent: false, stats: { init: 1, love: 60 }, label: "提升巨鹰好感" },
                },
            ],
        },
        {
            id: "yl_d11_bird_tower_scene",
            domainId: DOMAIN_ID,
            title: "巨鹰高塔：巢穴日常直达（Bird Tower）",
            description: "联动剧情事件启动器直接前往巨鹰高塔巢穴（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["鹰塔", "巨鹰", "鸟巢", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bird-tower",
                        mode: "live",
                        label: "巨鹰高塔巢穴日常",
                    },
                },
            ],
        },

        // =========================================================================
        // 11. 流浪狗收容所 (Dog Pound — loc-pound)
        // =========================================================================
        {
            id: "yl_d11_pound_alpha_and_liberator_prep",
            domainId: DOMAIN_ID,
            title: "收容所头犬满声望 + 黑狗营救与破笼筹码（Pound Alpha / Liberator / Pounded Pound）",
            description: "拉满收容所犬群地位（100 → Pound Alpha）与全镇流浪狗满足度（100），将进度推进至 4 以解锁放生黑狗（Pound Liberator），同时撬松笼门（door=120000）便于脱逃并向贝利举报。",
            kind: "action",
            executionKind: "instant",
            tags: ["收容所", "流浪狗", "黑狗", "声望", "Pound Alpha", "Pound Liberator", "Pounded Pound"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pound.status", value: 100, label: "收容所头犬声望拉满 (100)" },
                            { path: "V.pound.progress", value: 4, label: "解锁放生黑狗分支 (progress=4)" },
                            { path: "V.pound.sneak", value: 1, label: "潜入调查标记" },
                            { path: "V.pound.door", value: 120000, label: "铁笼门撞击就绪 (120000)" },
                            { path: "V.pound.tasks", value: ["sweep", "feed", "brush", "wash", "walk"], label: "收容所 5 项打工全记录" },
                            { path: "V.stray_happiness", value: 100, label: "流浪狗满足度拉满 (100)" },
                        ],
                        summaryLabel: "备妥流浪狗收容所头犬声望、黑狗营救与破笼越狱筹码",
                    },
                },
            ],
        },
        {
            id: "yl_d11_pound_runt_prep",
            domainId: DOMAIN_ID,
            title: "收容所最弱犬位预设（Pound Runt 成就前置）",
            description: "将收容所犬群地位降至 0（$pound.status=0）以在收容所检定中触发「Pound Runt」成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["收容所", "流浪狗", "Pound Runt", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pound.status", value: 0, label: "犬群地位设为 0 (Pound Runt)" },
                            { path: "V.pound.sneak", value: 0, label: "潜入标记初始化" },
                            { path: "V.pound.progress", value: 1, label: "收容所进度初始化" },
                            { path: "V.pound.tasks", value: [], label: "收容所任务列表初始化" },
                        ],
                        summaryLabel: "将收容所犬群地位设为 0 以备触发 Pound Runt",
                    },
                },
            ],
        },
        {
            id: "yl_d11_pound_escape_scene",
            domainId: DOMAIN_ID,
            title: "流浪狗收容所：破笼越狱与举报黑幕直达（Pound Escape）",
            description: "联动剧情事件启动器直接体验流浪狗收容所越狱逃生（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["收容所", "流浪狗", "越狱", "Pounded Pound", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pound-escape",
                        mode: "sandbox",
                        label: "流浪狗收容所越狱",
                    },
                },
            ],
        },

        // =========================================================================
        // 12. 触手平原 / Tenyclus & 象牙怨灵水下牢狱 (Tentacle World & Ivory Prison)
        // =========================================================================
        {
            id: "yl_d11_tentacle_world_portal_and_lurker_prep",
            domainId: DOMAIN_ID,
            title: "触手平原传送门归零定位 + 异界森林潜伏者击破（Lurker Beyond）",
            description: "将角色坐标与触手平原出口传送门对齐至 (0,0) 便于一步脱出，重置异界森林停留时间，并标记触手森林潜伏者已击破（Lurker Beyond）。",
            kind: "action",
            executionKind: "instant",
            tags: ["触手平原", "触手世界", "Tenyclus", "传送门", "Lurker Beyond"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.tentnorth", value: 0, label: "当前北向坐标归 0" },
                            { path: "V.tenteast", value: 0, label: "当前东向坐标归 0" },
                            { path: "V.tentportalnorth", value: 0, label: "出口传送门对齐北 0" },
                            { path: "V.tentportaleast", value: 0, label: "出口传送门对齐东 0" },
                            { path: "V.tentacle_forest_time", value: 0, label: "重置触手森林剩余时间" },
                            { path: "V.tentacle_forest_lurker", value: ["hide", "run", "scare", "defeated"], label: "标记潜伏者已击破 (Lurker Beyond)" },
                        ],
                        summaryLabel: "对齐触手平原传送门坐标并标记触手森林潜伏者已击破",
                    },
                },
                { blockId: "core_set_stat", params: { stat: "arousal", mode: "set", value: 0 } },
            ],
        },
        {
            id: "yl_d11_tentacle_escape_scene",
            domainId: DOMAIN_ID,
            title: "触手平原：传送门脱出返回现世直达（Tentacle Escape）",
            description: "联动剧情事件启动器直接体验触手平原穿越传送门逃离（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["触手平原", "触手世界", "逃脱", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:tentacle-escape",
                        mode: "sandbox",
                        label: "触手平原传送门逃脱",
                    },
                },
            ],
        },
        {
            id: "yl_d11_tenyclus_arcade_scene",
            domainId: DOMAIN_ID,
            title: "Tenyclus 游戏厅异界入口直达（Arcade Tenyclus Intro）",
            description: "联动剧情事件启动器直接体验游戏厅街机坠入 Tenyclus 触手异界事件（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["Tenyclus", "触手世界", "游戏厅", "异境", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:arcade-tenyclus-intro",
                        mode: "sandbox",
                        label: "Tenyclus 游戏厅异界入口",
                    },
                },
            ],
        },
        {
            id: "yl_d11_ivory_prison_escape_prep",
            domainId: DOMAIN_ID,
            title: "象牙怨灵水下牢狱脱身与附身解除筹码（Ivory Underwater Prison）",
            description: "将水下牢狱怨灵态置为退散、拉满搜寻次数与水下氧气、解除附身并补满自控力，助你安然脱离湖底象牙牢狱。",
            kind: "action",
            executionKind: "instant",
            tags: ["象牙怨灵", "水下牢狱", "湖底遗迹", "Ivory Wraith", "逃脱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.wraithPrison.timer", value: 0, label: "牢狱计时归零" },
                            { path: "V.wraithPrison.timePassed", value: 0, label: "牢狱已过时间归零" },
                            { path: "V.wraithPrison.search", value: 3, label: "水下牢狱搜寻进度满" },
                            { path: "V.wraithPrison.state", value: "gone", label: "怨灵离场退散" },
                            { path: "V.wraithPrison.possession", value: false, label: "关闭牢狱附身" },
                            { path: "V.wraithPrison.masturbation", value: false, label: "关闭牢狱失控" },
                            { path: "V.wraithPrison.vision", value: true, label: "解锁往昔幻象标记" },
                            { path: "V.possessed", value: false, label: "解除角色附身" },
                            { path: "V.wraith.state", value: "", label: "平息象牙怨灵追猎" },
                            { path: "V.wraith.hunt", value: 0, label: "清零怨灵追猎计数" },
                            { path: "V.wraith.timer", value: 0, label: "清零怨灵计时" },
                        ],
                        summaryLabel: "象牙怨灵水下牢狱退散并补满氧气与自控",
                    },
                },
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                { blockId: "core_set_stat", params: { stat: "control", mode: "set", value: 1000 } },
            ],
        },
        {
            id: "yl_d11_ivory_prison_scene",
            domainId: DOMAIN_ID,
            title: "象牙怨灵：湖底水下牢狱开端直达（Lake Ruin Prison Intro）",
            description: "联动剧情事件启动器直接体验象牙怨灵湖底水下牢狱开端（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["象牙怨灵", "水下牢狱", "湖底遗迹", "Ivory Wraith", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:lake-ruin-prison-intro",
                        mode: "sandbox",
                        label: "湖底水下牢狱开端",
                    },
                },
            ],
        },

        // =========================================================================
        // 13. 怪物塔与具名角色监禁 (Monster Tower, Eden Cabin, Kylar Basement, Avery Dungeon)
        // =========================================================================
        {
            id: "yl_d11_monster_tower_escape_prep",
            domainId: DOMAIN_ID,
            title: "怪物塔床单绳 12 节完工 + 梦魇深眠脱逃筹码",
            description: "将梦魇沉睡值拉至最高 110、完成墙洞勘察并将床单绳编满 12 节，立即解锁「Escape (1:00)」垂降逃脱（同时支持哈比飞离）。",
            kind: "action",
            executionKind: "instant",
            tags: ["怪物塔", "梦魇", "Night Monster", "床单绳", "逃脱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.monsterTowerSleep", value: 110, label: "梦魇深度沉睡 (110)" },
                            { path: "V.monsterTowerView", value: 1, label: "已勘察塔墙破洞" },
                            { path: "V.monsterTowerSheet", value: 12, label: "逃生床单绳完工 (12/12)" },
                            { path: "V.birdFly", value: 1, label: "允许哈比羽翼飞离" },
                        ],
                        summaryLabel: "怪物塔床单绳 12/12 完工且梦魇陷入深眠",
                    },
                },
            ],
        },
        {
            id: "yl_d11_monster_tower_scene",
            domainId: DOMAIN_ID,
            title: "怪物塔：梦魇高塔囚禁直达（Monster Tower）",
            description: "联动剧情事件启动器直接进入麋鹿街怪物塔囚禁场景（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["怪物塔", "梦魇", "Night Monster", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:monster-tower",
                        mode: "sandbox",
                        label: "怪物塔囚禁",
                    },
                },
            ],
        },
        {
            id: "yl_d11_eden_cabin_freedom_and_cage_prep",
            domainId: DOMAIN_ID,
            title: "伊甸森林小屋自由往返 + 铁笼脱身 + 满设施（Eden Cabin / Foxbane）",
            description: "开启伊甸小屋 2 级完全自由进出（$edenfreedom=2）、清零欠归天数与铁笼抓捕追逃标记、推进铁笼逃生与信任释放条件，并补满菜园/蘑菇桶/清泉/屋顶设施与小屋衣柜。",
            kind: "action",
            executionKind: "instant",
            tags: ["伊甸", "Eden", "森林小屋", "铁笼", "自由度", "Foxbane"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.syndromeeden", value: 1, label: "伊甸小屋线开启" },
                            { path: "V.edenfreedom", value: 2, label: "伊甸完全自由往返 (2)" },
                            { path: "V.edendays", value: 0, label: "清零未归天数" },
                            { path: "V.edenCagedEscape", value: false, label: "清除铁笼逃犯追捕标记" },
                            { path: "V.edenPreyEscaped", value: false, label: "清除猎物逃逸标记" },
                            { path: "V.edengarden", value: 4, label: "小屋菜园除草满级 (4)" },
                            { path: "V.edenshrooms", value: 4, label: "蘑菇桶满载 (4)" },
                            { path: "V.edenspring", value: 4, label: "山泉清理满级 (4)" },
                            { path: "V.edenroof", value: 5, label: "小屋屋顶修缮完成 (5)" },
                            { path: "V.edencollarremove", value: 1, label: "允许摘除伊甸项圈" },
                            { path: "V.wardrobes.edensCabin.unlocked", value: true, label: "解锁伊甸小屋衣柜" },
                        ],
                        summaryLabel: "伊甸小屋完全自由往返、解除铁笼追捕并修满设施",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Eden", persistent: false, stats: { init: 1, love: 100, trust: 100, lust: 0, rage: 0 }, label: "伊甸好感信任拉满并平息怒火" },
                },
            ],
        },
        {
            id: "yl_d11_eden_cabin_scene",
            domainId: DOMAIN_ID,
            title: "伊甸森林小屋：小屋日常直达（Eden Cabin）",
            description: "联动剧情事件启动器直接体验伊甸森林小屋日常场景（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["伊甸", "Eden", "森林小屋", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:eden-cabin",
                        mode: "sandbox",
                        label: "伊甸森林小屋日常",
                    },
                },
            ],
        },
        {
            id: "yl_d11_kylar_abduction_escape_prep",
            domainId: DOMAIN_ID,
            title: "凯拉尔地下室/绑椅监禁挣脱筹码（绳结归零 / 定位 / Longing）",
            description: "将凯拉尔绑椅绳结耐久降至 0（立即可挣脱触发 Longing）、补齐户外割草定位线索并平息凯拉尔的嫉妒与狂怒。",
            kind: "action",
            executionKind: "instant",
            tags: ["凯拉尔", "Kylar", "地下室", "监禁", "逃脱", "Longing"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.kylar_abduction_binds", value: 0, label: "绑椅绳结耐久归零 (立即可挣脱)" },
                            { path: "V.kylar_abduction_grass", value: 2, label: "已定位监禁宅邸位置" },
                            { path: "V.kylar_abduction_knife", value: 0, label: "重置小刀危机计数" },
                        ],
                        summaryLabel: "凯拉尔监禁绳结归零、定位完成并平息嫉妒怒火",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Kylar", persistent: false, stats: { init: 1, love: 60, rage: 0, jealousy: 0 }, label: "平息凯拉尔嫉妒与愤怒" },
                },
            ],
        },
        {
            id: "yl_d11_kylar_abduction_scene",
            domainId: DOMAIN_ID,
            title: "凯拉尔监禁：绑椅监禁开端直达（Kylar Abduction Intro）",
            description: "联动剧情事件启动器直接体验凯拉尔极高嫉妒掳回绑椅监禁开端（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["凯拉尔", "Kylar", "绑架", "监禁", "Longing", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:kylar-abduction-intro",
                        mode: "sandbox",
                        label: "凯拉尔绑椅监禁开端",
                    },
                },
            ],
        },
        {
            id: "yl_d11_kylar_basement_scene",
            domainId: DOMAIN_ID,
            title: "凯拉尔监禁：学校地下室对峙直达（Kylar Basement）",
            description: "联动剧情事件启动器直接体验凯拉尔学校地下室嫉妒监禁对峙（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["凯拉尔", "Kylar", "地下室", "监禁", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:kylar-basement",
                        mode: "sandbox",
                        label: "凯拉尔学校地下室对峙",
                    },
                },
            ],
        },
        {
            id: "yl_d11_avery_dungeon_and_vault_prep",
            domainId: DOMAIN_ID,
            title: "艾弗里豪宅地牢密室与金库解锁筹码（Avery Dungeon & Vault）",
            description: "完整初始化艾弗里庄园结构、解锁书房密室入口（study_secret=1）与地下金库 100% 破解进度，平息艾弗里怒火并初始化地牢刑具计时。",
            kind: "action",
            executionKind: "instant",
            tags: ["艾弗里", "Avery", "地牢", "庄园", "金库", "监禁"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...averyMansionBaseAssignments(),
                            { path: "V.avery_mansion.study_secret", value: 1, label: "发现书房地牢密室机关" },
                            { path: "V.avery_mansion.vault_progress", value: 100, label: "地牢金库破解进度 100%" },
                            { path: "V.avery_dungeon.tool", value: "tickler", label: "地牢刑具设为温和羽毛刷" },
                            { path: "V.avery_dungeon.timer", value: 120, label: "地牢计时初始化" },
                        ],
                        summaryLabel: "解锁艾弗里豪宅地牢密室与 100% 金库破解进度",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Avery", persistent: false, stats: { init: 1, love: 60, rage: 0 }, label: "平息艾弗里怒火并提升好感" },
                },
            ],
        },

        // =========================================================================
        // 14. 终局路线 (Endgame Routes: Avery Skyscraper & Hopeless Cycle)
        // =========================================================================
        {
            id: "yl_d11_endgame_avery_skyscraper_prep",
            domainId: DOMAIN_ID,
            title: "终局线：艾弗里摩天大楼 100% 落成与血月仪典前置",
            description: "将艾弗里摩天大楼工程推进至 100% 与最终落成阶段（$avery_tower.stage=3），完整备妥庄园结构，并将世界切至 21:00 血月之夜以迎接摩天塔仪典。",
            kind: "action",
            executionKind: "instant",
            tags: ["终局", "艾弗里", "摩天大楼", "Avery", "血月", "Skyscraper"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...averyMansionBaseAssignments(),
                            { path: "V.avery_tower.progress", value: 100, label: "摩天大楼施工进度 100%" },
                            { path: "V.avery_tower.stage", value: 3, label: "摩天大楼进入落成仪典阶段 (3)" },
                            { path: "V.avery_tower.intro", value: 1, label: "已解锁摩天大楼站点" },
                            { path: "V.avery_tower.effects", value: ["mayor", "Remy", "Harper"], label: "摩天大楼派系协作状态" },
                        ],
                        summaryLabel: "艾弗里摩天大楼 100% 落成并进入血月仪典终局阶段",
                    },
                },
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 21, minute: 0, bloodmoon: true, moonstate: "evening", label: "切至 21:00 血月之夜" },
                },
            ],
        },
        {
            id: "yl_d11_endgame_avery_skyscraper_scene",
            domainId: DOMAIN_ID,
            title: "终局线：艾弗里摩天大楼地基核心决战直达（Skyscraper Foundation Avery）",
            description: "联动剧情事件启动器直接体验艾弗里摩天大楼地基终局决战（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["终局", "艾弗里", "摩天大楼", "决战", "Skyscraper", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:skyscraper-foundation-avery",
                        mode: "sandbox",
                        label: "艾弗里摩天大楼地基核心决战",
                    },
                },
            ],
        },
        {
            id: "yl_d11_endgame_hopeless_cycle_all_endings_prep",
            domainId: DOMAIN_ID,
            title: "终局线：《Hopeless Cycle》蛇女画作入藏 + 全 7 结局解锁（S/A/B/C/D/E/F）",
            description: "将《Hopeless Cycle》对应画作（paintingsnake）设为博物馆入藏，并在当前存档中补全全部 7 条画中结局记录（$hcEndings: S/A/B/C/D/E/F）以解锁日志全收集与特殊服饰条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["终局", "Hopeless Cycle", "绝望循环", "画作", "全结局", "paintingsnake"],
            recommended: true,
            steps: [
                {
                    blockId: "unlock_antique",
                    params: { antiqueId: "paintingsnake", status: "museum", label: "《Hopeless Cycle》画作 (paintingsnake) 设为博物馆入藏" },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.hcEndings",
                        items: ["S", "A", "B", "C", "D", "E", "F"],
                        label: "解锁《Hopeless Cycle》全部 7 条结局 (S/A/B/C/D/E/F)",
                    },
                },
                {
                    blockId: "set_var",
                    params: { path: "V.museum_paintings_intro", value: true, label: "开启温特博物馆画作收藏线" },
                },
            ],
        },
        {
            id: "yl_d11_endgame_hopeless_cycle_s_scene",
            domainId: DOMAIN_ID,
            title: "终局线：《Hopeless Cycle》真结局 S 直达",
            description: "联动剧情事件启动器直接体验《Hopeless Cycle》真结局 S 剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["终局", "Hopeless Cycle", "绝望循环", "结局 S", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:ending:hopeless-cycle-ending-s",
                        mode: "sandbox",
                        label: "《Hopeless Cycle》真结局 S",
                    },
                },
            ],
        },
        {
            id: "yl_d11_endgame_hopeless_cycle_a_scene",
            domainId: DOMAIN_ID,
            title: "终局线：《Hopeless Cycle》结局 A 直达",
            description: "联动剧情事件启动器直接体验《Hopeless Cycle》结局 A 剧情（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["终局", "Hopeless Cycle", "绝望循环", "结局 A", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:ending:hopeless-cycle-ending-a",
                        mode: "sandbox",
                        label: "《Hopeless Cycle》结局 A",
                    },
                },
            ],
        },

        // =========================================================================
        // 15. 状态监控 (State Watchers — 9 presets covering key captivity/endgame metrics)
        // =========================================================================
        {
            id: "yl_d11_watcher_prison_guards",
            domainId: DOMAIN_ID,
            title: "监狱狱警好感监控",
            description: "实时查看城镇监狱狱警好感（$prison.guards，0–100）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "监狱", "狱警", "声望"],
            recommended: true,
            metric: { metricId: "rep_prison", params: { stat: "guards" } },
        },
        {
            id: "yl_d11_watcher_prison_sentence",
            domainId: DOMAIN_ID,
            title: "监狱剩余刑期天数监控",
            description: "实时查看城镇监狱距离刑满释放还剩多少天（$prison.time）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "监狱", "刑期"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.prison.time" } },
        },
        {
            id: "yl_d11_watcher_asylum_status",
            domainId: DOMAIN_ID,
            title: "精神病院乖巧评估监控",
            description: "实时查看森林精神病院患者乖巧评估（$asylumstatus，0–100）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "精神病院", "疯人院", "声望"],
            recommended: false,
            metric: { metricId: "rep_asylum", params: { stat: "status" } },
        },
        {
            id: "yl_d11_watcher_wolfpack_harmony",
            domainId: DOMAIN_ID,
            title: "狼群和谐度监控",
            description: "实时查看狼洞狼群和谐度（$wolfpackharmony，0–20）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "狼洞", "狼群", "声望"],
            recommended: false,
            metric: { metricId: "rep_wolfpack", params: { stat: "harmony" } },
        },
        {
            id: "yl_d11_watcher_pirates_status",
            domainId: DOMAIN_ID,
            title: "海盗船船员声望监控",
            description: "实时查看 Zephyr 海盗船船员声望（$pirate_status，0–100）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "海盗船", "Zephyr", "声望"],
            recommended: false,
            metric: { metricId: "rep_pirates", params: { stat: "status" } },
        },
        {
            id: "yl_d11_watcher_pound_status",
            domainId: DOMAIN_ID,
            title: "流浪狗收容所犬群地位监控",
            description: "实时查看流浪狗收容所犬群地位（$pound.status，0–100）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "收容所", "流浪狗", "声望"],
            recommended: false,
            metric: { metricId: "rep_pound", params: { stat: "status" } },
        },
        {
            id: "yl_d11_watcher_mines_bomb_progress",
            domainId: DOMAIN_ID,
            title: "重构地下矿井炸药组装进度监控",
            description: "实时观察 0.5.13 新版矿井炸药组装进度（$mine.bomb.progress，满 10 可爆破闸门起义）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "矿井", "炸药", "起义"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.mine.bomb.progress" } },
        },
        {
            id: "yl_d11_watcher_island_raft",
            domainId: DOMAIN_ID,
            title: "神秘孤岛木筏建造进度监控",
            description: "实时观察神秘孤岛海湾逃生木筏进度（$island.raft，满 100 即可扬帆返镇）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "神秘孤岛", "木筏", "逃脱"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.island.raft" } },
        },
        {
            id: "yl_d11_watcher_avery_tower_progress",
            domainId: DOMAIN_ID,
            title: "艾弗里摩天大楼施工进度监控",
            description: "实时观察艾弗里摩天大楼工程完成百分比（$avery_tower.progress，100% 触发终局落成仪典）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "终局", "艾弗里", "摩天大楼"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.avery_tower.progress" } },
        },

        // =========================================================================
        // 16. 自动守护 (Auto-Guards — 5 presets, instant declarative steps only!)
        // =========================================================================
        {
            id: "yl_d11_guard_prevent_hospital_asylum_transfer",
            domainId: DOMAIN_ID,
            title: "医院防转送精神病院与低怀疑守护",
            description: "每次过场检查：当创伤 >= 4000（逼近医院强制转送精神病院 4500 阈值）或精神病院怀疑度 >= 60 时，自动清创并清零怀疑度（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "医院", "精神病院", "防转送", "创伤"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "trauma", params: {}, op: ">=", value: 4000 },
                { metricId: "custom_path", params: { path: "V.suspicion" }, op: ">=", value: 60 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "trauma", mode: "set", value: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.suspicion", value: 0, label: "清零精神病院怀疑度" },
                            { path: "V.asylumsuspicion", value: 0, label: "同步清零作弊面板怀疑度" },
                        ],
                        summaryLabel: "自动防转送精神病院并清零怀疑度",
                    },
                },
            ],
        },
        {
            id: "yl_d11_guard_prison_attention_and_shock_shield",
            domainId: DOMAIN_ID,
            title: "监狱低注目与防电击项圈自动守护",
            description: "每次过场检查：在监狱中注目度 >= 60 或电击项圈仍激活时，自动清零注目度、禁用电击并清除束缚惩罚（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "监狱", "注目度", "电击项圈"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "rep_prison", params: { stat: "attention" }, op: ">=", value: 60 },
                { metricId: "custom_path", params: { path: "V.prison.shock" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.prison.attention", value: 0, label: "清零监狱注目度" },
                            { path: "V.prison.attention_level", value: 0, label: "清零注目等级" },
                            { path: "V.prison.shock", value: 0, label: "自动禁用电击项圈" },
                            { path: "V.prison.cell_trouble", value: 0, label: "清零牢房违规度" },
                            { path: "V.prison.active_punishments", value: [], label: "清空惩罚束缚" },
                        ],
                        summaryLabel: "自动压低监狱注目度并禁用电击项圈",
                    },
                },
            ],
        },
        {
            id: "yl_d11_guard_abduction_and_chase_shield",
            domainId: DOMAIN_ID,
            title: "荒原防劫持 / 下水道防追捕 / 生存防饥饿自动守护",
            description: "每次过场检查：检测到荒原追猎（$moor_hunt>=1）、旧下水道 Morgan 追捕（$sewerschased>=1）或异境饥饿度 >= 1200 时自动清除危机（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "荒原", "下水道", "Morgan", "饥饿", "防劫持"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.moor_hunt" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.sewerschased" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.hunger" }, op: ">=", value: 1200 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.moor_hunt", value: 0, label: "解除荒原追捕" },
                            { path: "V.sewerschased", value: 0, label: "解除旧下水道追捕" },
                            { path: "V.sewerschasedstep", value: 0, label: "清零追捕步数" },
                            { path: "V.hunger", value: 0, label: "自动清零饥饿度" },
                        ],
                        summaryLabel: "自动解除荒原/下水道追捕并清空异境饥饿度",
                    },
                },
            ],
        },
        {
            id: "yl_d11_guard_island_tide_safety",
            domainId: DOMAIN_ID,
            title: "神秘孤岛海滩防涨潮吞没守护",
            description: "每次过场检查：当神秘孤岛海滩潮汐升至 >= 3（漫过脚踝）时自动退潮至 0，防止被海浪吞没（仅在孤岛已初始化时触发，沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "神秘孤岛", "潮汐", "海滩"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.island.tide" }, op: ">=", value: 3 },
            ],
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.island.tide", value: 0, label: "孤岛潮汐自动回落至 0" },
                },
            ],
        },
        {
            id: "yl_d11_guard_monster_tower_and_eden_calm",
            domainId: DOMAIN_ID,
            title: "伊甸欠归防铁笼与怪物塔梦魇安眠每日守护",
            description: "每日检查：当伊甸未归天数 >= 5（逼近 7 天铁笼惩罚）或怪物塔梦魇睡眠度 <= 40 时，自动清零欠归天数并让梦魇重归深眠（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "伊甸", "铁笼", "怪物塔", "梦魇"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.edendays" }, op: ">=", value: 5 },
                { metricId: "custom_path", params: { path: "V.monsterTowerSleep" }, op: "<=", value: 40 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.edendays", value: 0, label: "清零伊甸未归天数" },
                            { path: "V.monsterTowerSleep", value: 110, label: "维持梦魇深度沉睡" },
                        ],
                        summaryLabel: "自动清零伊甸欠归天数并安抚怪物塔梦魇深眠",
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
