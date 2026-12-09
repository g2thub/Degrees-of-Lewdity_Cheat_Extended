/**
 * Deep Gameplay Presets — Domain D09:
 * 全 12 类职业打工、娱乐场所与隐藏任务线 (DoL 0.5.13.8 verified).
 *
 * Registers cleanly into setup.CEYanlingPresets.registerDomain("D09", presets)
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
        const ns = ".CEYanlingPresets_D09";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D09";

    const PRESETS = Object.freeze([
        // ============================================================
        // A. 海风咖啡厅侍应与 Sam 主厨奶油面包翻新重开线 (loc-cafe)
        // ============================================================
        {
            id: "yl_d09_cafe_waiter_and_chef_unlock",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅：入职侍应与 Sam 主厨翻新重开全线整备",
            description: "解锁海风咖啡厅侍应与奶油面包主厨资格，推进主厨线至翻新完工阶段（$chef_state=8、$bun_value=10000、$bun_cut=0.3、$bunstat=450）并压零怀疑度（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["海风咖啡厅", "主厨", "奶油面包", "Sam", "翻新重开", "Head Chef", "职业打工"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.oceanbreezejoboffer", value: 1, label: "咖啡厅入职邀请" },
                            { path: "V.oceanbreezejob", value: 1, label: "海风咖啡厅侍应已入职" },
                            { path: "V.chef_state", value: 8, label: "主厨线翻新开业就绪阶段" },
                            { path: "V.chef_rework", value: 0, label: "翻新倒计时清零" },
                            { path: "V.chef_picture", value: "normal", label: "主厨宣传照已拍完" },
                            { path: "V.bunstat", value: 450, label: "奶油面包累计销量" },
                            { path: "V.bun_value", value: 10000, label: "奶油面包单价 (£100)" },
                            { path: "V.bun_cut", value: 0.3, label: "主厨分成比例 (30%)" },
                            { path: "V.chef_sus", value: 0, label: "配料怀疑度清零" },
                            { path: "V.daily.chef_sus", value: false, label: "重置今日怀疑标记" },
                        ],
                        summaryLabel: "解锁海风咖啡厅侍应与 Sam 主厨翻新重开全进度",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Sam",
                        persistent: false,
                        stats: { init: 1, love: 35 },
                        label: "同步 Sam 结识状态与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_cafe_chef_work_direct",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅：直达主厨奶油面包工作台（Chef Work）",
            description: "联动剧情事件启动器直接进入海风咖啡厅后厨制作奶油面包班次（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海风咖啡厅", "主厨", "奶油面包", "后厨", "Chef Work"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:chef-work",
                        mode: "live",
                        label: "海风咖啡厅主厨班次 (Chef Work)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_cafe_chef_opening_head_chef",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅：主厨翻新盛大开业典礼（成就 Head Chef）",
            description: "联动剧情事件启动器沙盒试玩海风咖啡厅翻新盛大开业典礼（Chef Opening），体验剪彩演讲与「Head Chef」成就线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海风咖啡厅", "翻新重开", "Head Chef", "成就", "Sam"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:chef-opening",
                        mode: "sandbox",
                        label: "海风咖啡厅翻新盛大开业典礼",
                    },
                },
            ],
        },
        {
            id: "yl_d09_cafe_ocean_breeze_visit",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅：营业时段直达大厅（Ocean Breeze）",
            description: "将时间调至上午 10:00 营业时段并清零主厨怀疑度，直接进入海风咖啡厅大厅开展侍应或主厨打工（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海风咖啡厅", "侍应", "Ocean Breeze", "打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 10, minute: 0, label: "调整至上午 10:00 咖啡厅营业时段" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.oceanbreezejob", value: 1, label: "已入职海风咖啡厅" },
                            { path: "V.chef_sus", value: 0, label: "清零主厨怀疑度" },
                        ],
                        summaryLabel: "备妥海风咖啡厅入职与营业前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Ocean Breeze",
                        label: "海风咖啡厅营业大厅",
                        preSetup: { location: { location: "cafe", outside: 0 } },
                    },
                },
            ],
        },

        // ============================================================
        // B. 地下妓院、周五秀场、伴游、Briar 机器修缮、贩卖机与寻欢洞 (loc-brothel)
        // ============================================================
        {
            id: "yl_d09_brothel_career_and_shows_unlock",
            domainId: DOMAIN_ID,
            title: "地下妓院：全职入职、周五秀场与伴游资格一键整备",
            description: "解锁地下妓院入职与更衣柜、开启全类型周五舞台秀场（挑逗/虫群/性爱机器/触手/群交/颜射）与伴游预约前置，清零 Briar 惩戒与漏演罚金（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["地下妓院", "Briar", "周五秀场", "伴游", "入职", "职业打工"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brothelknown", value: 1, label: "知晓地下妓院入口" },
                            { path: "V.brothelintro", value: 1, label: "完成 Briar 初见" },
                            { path: "V.brotheljob", value: 1, label: "地下妓院已入职" },
                            { path: "V.wardrobes.brothel.unlocked", value: true, label: "解锁妓院更衣柜" },
                            { path: "V.brothelshowdata.intro", value: 2, label: "解锁秀场与伴游权限" },
                            { path: "V.brothelshowdata.type", value: "flirt", label: "预约本周挑逗舞台秀" },
                            { path: "V.brothelshowdata.done", value: false, label: "本周秀场待演出" },
                            { path: "V.brothelshowdata.missed", value: false, label: "清除漏演标记" },
                            { path: "V.brothel_show_flirt", value: 1, label: "挑逗秀经验" },
                            { path: "V.brothel_show_security", value: 1, label: "安保秀经验" },
                            { path: "V.brothel_show_bukkake", value: 1, label: "颜射秀经验" },
                            { path: "V.brothel_show_crazed", value: 1, label: "狂热观众秀经验" },
                            { path: "V.brothelHorse", value: 1, label: "马秀解锁" },
                            { path: "V.brothelBukkake", value: 1, label: "颜射秀解锁" },
                            { path: "V.briarPunishment", value: 0, label: "清零 Briar 惩戒" },
                            { path: "V.weekly.escortjob", value: 0, label: "刷新本周伴游预约次数" },
                            { path: "V.fame.prostitution", value: 300, label: "卖春名声满足伴游门槛" },
                        ],
                        summaryLabel: "备妥地下妓院全职、周五秀场与伴游资格",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Briar",
                        persistent: false,
                        stats: { init: 1, love: 30 },
                        label: "同步 Briar 结识与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_machine_and_vending_max",
            domainId: DOMAIN_ID,
            title: "地下妓院：性爱机器粉色凝胶修缮 & 自动贩卖机满仓运营",
            description: "将 Briar 性爱机器修缮线推进至持有粉色凝胶可交付阶段（$brothel_machine_repair=3，解锁 Stolen Technology + £2000），并配置满仓 200 套/200 瓶润滑剂的自动贩卖机与待领利润（解锁 Brothel Provider）（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["地下妓院", "性爱机器", "粉色凝胶", "自动贩卖机", "Stolen Technology", "Brothel Provider", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brotheljob", value: 1, label: "地下妓院已入职" },
                            { path: "V.brothel_machine_repair", value: 3, label: "已取回粉色凝胶待交付 Briar" },
                            { path: "V.brothel_machine_science", value: 1, label: "记录性爱机器检修线索" },
                            { path: "V.brothelVending.status", value: "set", label: "贩卖机已安装投运" },
                            { path: "V.brothelVending.products", value: 3, label: "同时上架避孕套与润滑剂" },
                            { path: "V.brothelVending.condoms", value: 200, label: "贩卖机避孕套满仓 (200)" },
                            { path: "V.brothelVending.lube", value: 200, label: "贩卖机润滑剂满仓 (200)" },
                            { path: "V.brothelVending.condomsSold", value: 12, label: "本周已售避孕套 (12)" },
                            { path: "V.brothelVending.lubeSold", value: 12, label: "本周已售润滑剂 (12)" },
                            { path: "V.brothelVending.condomsToRefill", value: 0, label: "避孕套待补货量为 0" },
                            { path: "V.brothelVending.lubeToRefill", value: 0, label: "润滑剂待补货量为 0" },
                            { path: "V.brothelVending.weeksRent", value: 1, label: "累计待结租期 (1 周)" },
                            { path: "V.brothelVending.weeksEmpty", value: 0, label: "空仓周数清零防没收" },
                            { path: "V.weekly.brothelVMCollect", value: false, label: "可立即找 Briar 领取收益" },
                        ],
                        summaryLabel: "备妥妓院性爱机器粉色凝胶交付与满仓自动贩卖机",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Briar",
                        persistent: false,
                        stats: { init: 1, love: 30 },
                        label: "同步 Briar 结识与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_basement_gloryhole_boost",
            domainId: DOMAIN_ID,
            title: "地下妓院地下室：解锁寻欢洞与高价档位（£30）",
            description: "完成地下室引导并将当日寻欢洞报酬拉满至原版最高档位 £30（$brothel_basement_price=3000），同时补足淫乱度以无门槛接客（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["地下妓院", "地下室", "寻欢洞", "Gloryhole", "赚钱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brotheljob", value: 1, label: "地下妓院已入职" },
                            { path: "V.brothel_basement_intro", value: 1, label: "完成地下室初次引导" },
                            { path: "V.brothel_basement_price", value: 3000, label: "地下室寻欢洞高价档 (£30)" },
                            { path: "V.promiscuity", value: 75, label: "淫乱度达寻欢洞接客要求" },
                            { path: "V.briarPunishment", value: 0, label: "清零 Briar 惩戒" },
                        ],
                        summaryLabel: "解锁妓院地下室寻欢洞并设为 £30 高价档",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_dance_stage_direct",
            domainId: DOMAIN_ID,
            title: "地下妓院：直接上台跳舞打工（Work as a dancer）",
            description: "对应原版调试入口「Work as a dancer」：以满级舞技直接登上地下妓院舞台开展热舞打工（Brothel Dance）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "跳舞打工", "Brothel Dance", "Work as a dancer", "舞台"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brotheljob", value: 1, label: "地下妓院已入职" },
                            { path: "V.danceskill", value: 800, label: "舞蹈技能备妥" },
                        ],
                        summaryLabel: "备妥地下妓院舞台热舞前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Brothel Dance",
                        label: "地下妓院舞台热舞 (Brothel Dance)",
                        preSetup: {
                            vars: { dancestart: 1 },
                            location: { location: "brothel", outside: 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_friday_show_and_swarm",
            domainId: DOMAIN_ID,
            title: "地下妓院：周五舞台秀场直达（支持虫群秀 / Brothel Show）",
            description: "预设周五秀场类型为虫群秀（$brothelshowdata.type='swarm'）并联动剧情事件启动器沙盒试玩「Brothel Show」，覆盖「Brothel Show Swarm」演出线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "周五秀场", "虫群秀", "Brothel Show", "Swarm"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brothelshowdata.intro", value: 2, label: "周五秀场已解锁" },
                            { path: "V.brothelshowdata.type", value: "swarm", label: "指定演出类型为虫群秀 (swarm)" },
                            { path: "V.brothelshowdata.done", value: false, label: "本周秀场待演出" },
                        ],
                        summaryLabel: "设定周五妓院虫群秀场参数",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:brothel-show",
                        mode: "sandbox",
                        label: "地下妓院周五舞台秀场 (Brothel Show)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_briar_office_and_machine",
            domainId: DOMAIN_ID,
            title: "地下妓院：直达 Briar 办公室（接秀场/伴游/交凝胶/领贩卖机收益）",
            description: "联动剧情事件启动器直达 Briar 办公室，可一站办理接周五秀场、接伴游单、交付粉色凝胶领 £2000 与提取自动贩卖机收益（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "Briar", "办公室", "粉色凝胶", "自动贩卖机", "伴游"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:briar-s-office",
                        mode: "live",
                        label: "Briar 办公室 (Briar's Office)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_escort_job_direct",
            domainId: DOMAIN_ID,
            title: "地下妓院：预约伴游护送任务直达（Escort Job）",
            description: "联动剧情事件启动器沙盒试玩地下妓院高端伴游预约任务（Brothel Escort Job Intro）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "伴游", "护送任务", "Escort Job", "Briar"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:brothel-escort-job-intro",
                        mode: "sandbox",
                        label: "地下妓院伴游预约任务 (Brothel Escort Job)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_gloryhole_direct",
            domainId: DOMAIN_ID,
            title: "地下妓院：地下室寻欢洞实景直达（Brothel Gloryhole）",
            description: "对应原版调试入口「Brothel Gloryhole」：补足地下室引导与 £30 档报酬后直接进入隔间接待寻欢洞客人（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "寻欢洞", "地下室", "Brothel Gloryhole"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brothel_basement_intro", value: 1, label: "地下室引导完成" },
                            { path: "V.brothel_basement_price", value: 3000, label: "高额基础报酬 (£30)" },
                        ],
                        summaryLabel: "备妥地下室寻欢洞前置状态",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Brothel Gloryhole",
                        label: "地下妓院寻欢洞 (Brothel Gloryhole)",
                        preSetup: {
                            vars: { phase: 1 },
                            location: { location: "brothel", outside: 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_punishment_direct",
            domainId: DOMAIN_ID,
            title: "地下妓院：Briar 劫持惩戒事件直达（Brothel Punishment）",
            description: "对应原版调试入口「Brothel Punishment」：完整初始化 Briar 与两名打手，直接触发酒馆抢生意后的地下室惩戒剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "Briar", "惩戒", "Brothel Punishment", "酒馆卖春"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Brothel Punishment",
                        label: "Briar 惩戒事件 (Brothel Punishment)",
                        preSetup: { location: { location: "brothel", outside: 1 } },
                    },
                },
            ],
        },
        {
            id: "yl_d09_brothel_briar_pay_refuse_prompt",
            domainId: DOMAIN_ID,
            title: "地下妓院：漏演索赔与拒付对峙事件触发（Briar Pay Refuse）",
            description: "对应原版调试入口「Briar Pay Refuse」：标记漏演并进入妓院大厅，由原版逻辑自动生成 Briar 与打手索要 £1000 违约金并呈现拒付分支（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["地下妓院", "Briar", "拒付", "Briar Pay Refuse", "漏演索赔"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brotheljob", value: 1, label: "地下妓院已入职" },
                            { path: "V.briarPunishment", value: 0, label: "优先触发漏演索赔分支" },
                            { path: "V.brothelshowdata.missed", value: true, label: "标记周五秀场缺席" },
                        ],
                        summaryLabel: "备妥 Briar 漏演索赔对峙前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Brothel",
                        label: "妓院大厅·Briar 漏演索赔对峙",
                        preSetup: { location: { location: "brothel", outside: 0 } },
                    },
                },
            ],
        },

        // ============================================================
        // C. 脱衣舞俱乐部舞者、Darryl 管理室与 VIP 吧台 (loc-strip club)
        // ============================================================
        {
            id: "yl_d09_strip_club_jobs_and_id_unlock",
            domainId: DOMAIN_ID,
            title: "脱衣舞俱乐部：假身份证、舞者/VIP 调酒全岗位与更衣柜解锁",
            description: "解锁假身份证（$id=1）、脱衣舞俱乐部更衣柜（$wardrobes.stripClub.unlocked）、舞者与吧台调酒双职及 Darryl 情报线（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["脱衣舞俱乐部", "Darryl", "假身份证", "舞者", "VIP 吧台", "职业打工"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.id", value: 1, label: "持有假身份证" },
                            { path: "V.stripclubintro", value: 1, label: "通过俱乐部入场核验" },
                            { path: "V.stripclubmanagementintro", value: 1, label: "完成 Darryl 面试" },
                            { path: "V.stripclubdancingintro", value: 1, label: "解锁脱衣舞者岗位" },
                            { path: "V.stripclubbartendingintro", value: 1, label: "解锁吧台调酒岗位" },
                            { path: "V.stripclubfailed", value: 0, label: "清除被拒入场记录" },
                            { path: "V.wardrobes.stripClub.unlocked", value: true, label: "解锁脱衣舞俱乐部更衣柜" },
                            { path: "V.bartend_info", value: 1, label: "解锁 VIP 吧台情报进度" },
                            { path: "V.bartend_info_other", value: 1, label: "解锁吧台偷听情报进度" },
                        ],
                        summaryLabel: "解锁脱衣舞俱乐部假身份证、双职岗位与更衣柜",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Darryl",
                        persistent: false,
                        stats: { init: 1, love: 35 },
                        label: "同步 Darryl 结识与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_strip_club_dancing_direct",
            domainId: DOMAIN_ID,
            title: "脱衣舞俱乐部：夜场舞台热舞打工直达（Strip Club Dancing）",
            description: "联动剧情事件启动器直接登上脱衣舞俱乐部舞台打工赚取小费（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["脱衣舞俱乐部", "热舞", "舞台", "Strip Club"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:strip-club-dancing",
                        mode: "live",
                        label: "脱衣舞俱乐部舞台热舞",
                    },
                },
            ],
        },
        {
            id: "yl_d09_strip_club_vip_bartending_direct",
            domainId: DOMAIN_ID,
            title: "脱衣舞俱乐部：VIP 吧台调酒与贵宾事件直达（Bartending VIP）",
            description: "联动剧情事件启动器直接进入脱衣舞俱乐部 VIP 吧台调酒班次，体验贵宾互动与竞赛（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["脱衣舞俱乐部", "VIP 吧台", "调酒", "Darryl"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bartending-vip-work",
                        mode: "live",
                        label: "脱衣舞俱乐部 VIP 吧台调酒",
                    },
                },
            ],
        },
        {
            id: "yl_d09_strip_club_darryl_management",
            domainId: DOMAIN_ID,
            title: "脱衣舞俱乐部：拜访 Darryl 管理室（Strip Club Management）",
            description: "联动剧情事件启动器直达 Darryl 办公室应聘或汇报俱乐部事务（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["脱衣舞俱乐部", "Darryl", "管理室", "入职"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:strip-club-management",
                        mode: "live",
                        label: "Darryl 管理室 (Strip Club Management)",
                    },
                },
            ],
        },

        // ============================================================
        // D. 查理舞蹈工作室、商业/贵族派对与舞台小费机制 (loc-dance-studio + special-dance)
        // ============================================================
        {
            id: "yl_d09_dance_studio_master_and_stage_boost",
            domainId: DOMAIN_ID,
            title: "舞蹈工作室：查理商演解锁、满级舞技与舞台高额小费加成",
            description: "拉满舞蹈技能（1000）、解锁查理舞蹈工作室商业演出邀约（$danceStudio.jobOffered=true）、刷新每周商演冷却、清零查理怒气并提升舞台小费倍率与观众热情（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["舞蹈工作室", "Charlie", "商演", "贵族派对", "小费", "舞蹈", "Life of the Party", "Belle of the Ball"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.danceskill", value: 1000, label: "舞蹈技能拉满 (1000)" },
                            { path: "V.danceStudio.intro", value: true, label: "完成舞蹈工作室初见" },
                            { path: "V.danceStudio.jobOffered", value: true, label: "解锁查理商业演出委托" },
                            { path: "V.danceStudio.anger", value: 0, label: "清零查理不满度" },
                            { path: "V.weekly.danceJob", value: 0, label: "刷新本周商演委托冷却" },
                            { path: "V.tipmod", value: 3, label: "舞台小费倍率强化 (x3)" },
                            { path: "V.audiencemod", value: 5, label: "观众反应加成强化" },
                            { path: "V.audienceexcitement", value: 100, label: "观众热情度拉满" },
                            { path: "V.dance_stage_cum", value: 0, label: "清理舞台污渍标记" },
                        ],
                        summaryLabel: "拉满舞蹈技能、解锁查理商演并强化舞台小费倍率",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Charlie",
                        persistent: false,
                        stats: { init: 1, love: 40 },
                        label: "同步查理结识与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_dance_job_party_direct",
            domainId: DOMAIN_ID,
            title: "查理商业演出：私人派对热舞委托（成就 Life of the Party）",
            description: "拉满舞蹈技能后联动剧情事件启动器直接进入私人派对商演委托（Dance Job Party），观众兴致达 100 可获 £500 并解锁「Life of the Party」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["舞蹈工作室", "查理", "派对商演", "Life of the Party", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.danceskill", value: 1000, label: "满级舞蹈技能备妥" },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:dance-job-party",
                        mode: "live",
                        label: "查理私人派对商演 (Dance Job Party)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_dance_job_aristocrat_stage_direct",
            domainId: DOMAIN_ID,
            title: "查理商业演出：多瑙河贵族晚宴舞台（成就 Belle of the Ball）",
            description: "拉满舞蹈技能后联动剧情事件启动器进入多瑙河贵族晚宴舞台委托（Dance Job Stage），观众兴致达 100 可解锁「Belle of the Ball」成就并探索庄园暗道（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["舞蹈工作室", "查理", "贵族派对", "Belle of the Ball", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.danceskill", value: 1000, label: "满级舞蹈技能备妥" },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:dance-job-stage",
                        mode: "live",
                        label: "多瑙河贵族晚宴舞台商演 (Dance Job Stage)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_dance_studio_lessons_direct",
            domainId: DOMAIN_ID,
            title: "舞蹈工作室：查理舞蹈课程直达（Dancing Lesson）",
            description: "联动剧情事件启动器直接参加查理舞蹈课程提升舞技与形体（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["舞蹈工作室", "舞蹈课", "Charlie", "舞技"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.10.12:dance-studio:dancing-lesson",
                        mode: "live",
                        label: "查理舞蹈课程 (Dancing Lesson)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_dance_studio_yoga_class_direct",
            domainId: DOMAIN_ID,
            title: "舞蹈工作室：瑜伽课与高跟鞋训练入口（Yoga Class）",
            description: "联动剧情事件启动器直接进入舞蹈工作室瑜伽课程更衣室，减压并提升意志力（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["舞蹈工作室", "瑜伽课", "减压", "意志力"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.10.12:dance-studio:yoga-class",
                        mode: "live",
                        label: "舞蹈工作室瑜伽课 (Yoga Class)",
                    },
                },
            ],
        },

        // ============================================================
        // E. 尼基摄影棚模特、名声照片与 0.5.11 高街扮装发传单 (loc-photography)
        // ============================================================
        {
            id: "yl_d09_photo_studio_and_flyers_prep",
            domainId: DOMAIN_ID,
            title: "尼基摄影棚：模特入职、250 传单双成就阈值与名声整备",
            description: "完整初始化尼基摄影工作室（$photo_known=2、$photo 对象字段完备）、拉升模特名声至 450、清零黑料威胁，并将高街怪兽装传单计数设为 250（满足 Stomping Down The Street 与 Hear Me Roar 双成就条件）（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["摄影棚", "Niki", "模特", "高街传单", "怪兽装", "Stomping Down The Street", "Hear Me Roar", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.photo_known", value: 2, label: "已结识尼基摄影工作室" },
                            { path: "V.photo.refused", value: 0, label: "拍摄拒绝次数清零" },
                            { path: "V.photo.audienceSize", value: 1, label: "棚拍观众规模初始值" },
                            { path: "V.photo.timesWithThisAudienceSize", value: 0, label: "当前规模拍摄次数" },
                            { path: "V.photo.shoot", value: 0, label: "刷新今日模特棚拍资格" },
                            { path: "V.photo.blackmail", value: 0, label: "清除棚拍勒索标记" },
                            { path: "V.daily.photo", value: false, label: "刷新每日摄影棚事件" },
                            { path: "V.fame.model", value: 450, label: "模特名声提升至 450" },
                            { path: "V.photo_flyers", value: 250, label: "高街发传单计数达 250 (双成就门槛)" },
                            { path: "V.photo_interest", value: 50, label: "高街围观兴致度" },
                            { path: "V.photo_heat", value: 0, label: "怪兽装闷热值清零" },
                        ],
                        summaryLabel: "备妥尼基摄影棚模特入职与 250 传单双成就进度",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.nikiSeen",
                        item: "photo",
                        label: "登记在摄影棚见过尼基",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Niki",
                        persistent: false,
                        stats: { init: 1, love: 35 },
                        label: "同步 Niki 结识与好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_photo_high_street_flyers_direct",
            domainId: DOMAIN_ID,
            title: "摄影棚兼职：0.5.11 高街怪兽装发传单直达（Photo High Start）",
            description: "联动剧情事件启动器沙盒试玩 0.5.11 高街怪兽玩偶服发传单兼职（Photo High Start），体验派发传单与街头互动（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["摄影棚", "高街传单", "怪兽装", "Niki", "0.5.11"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:photo-high-start",
                        mode: "sandbox",
                        label: "高街怪兽装发传单兼职 (Photo High Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_photo_studio_model_direct",
            domainId: DOMAIN_ID,
            title: "摄影棚：进入尼基工作室拍摄模特（Photo）",
            description: "联动剧情事件启动器进入尼基摄影棚主厅开展棚拍模特工作或接取宣传委托（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["摄影棚", "模特", "Niki", "Photo"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:photo",
                        mode: "sandbox",
                        label: "尼基摄影工作室主厅 (Photo)",
                    },
                },
            ],
        },

        // ============================================================
        // F. 写字楼文秘中介全岗位与经理室 (loc-office — 全部 15 个源码文件)
        // ============================================================
        {
            id: "yl_d09_office_temp_agency_master_prep",
            domainId: DOMAIN_ID,
            title: "写字楼中介：正式入职、零投诉记录、高经理好感与更衣柜解锁",
            description: "完成写字楼临时工中介注册（$officejobintro=1）、解锁中介更衣柜、清零投诉记录（$officecomplaints=0）并将经理好感拉升至 120 以开启 Avery 与经理专属互动（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["写字楼", "临时工中介", "经理好感", "零投诉", "文秘", "职业打工"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.officejobintro", value: 1, label: "写字楼中介已注册入职" },
                            { path: "V.officecomplaints", value: 0, label: "写字楼投诉清零" },
                            { path: "V.officelastcomplaintday", value: 0, label: "重置投诉日计数" },
                            { path: "V.managerLove", value: 120, label: "人事经理好感拉升至 120" },
                            { path: "V.managerGift", value: 1, label: "保留经理赠礼机会" },
                            { path: "V.officeFloor", value: 10, label: "当前所在楼层 (10F)" },
                            { path: "V.daily.officeHoursWorked", value: 0, label: "刷新今日写字楼工时" },
                            { path: "V.wardrobes.officeBuilding.unlocked", value: true, label: "解锁写字楼中介更衣柜" },
                        ],
                        summaryLabel: "备妥写字楼中介入职、零投诉、高经理好感与更衣柜",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_job_start_direct",
            domainId: DOMAIN_ID,
            title: "写字楼中介：首次应聘与人事经理初始化直达（Office Job Start）",
            description: "联动剧情事件启动器进入写字楼中介首次报到流程，完整生成持久化人事经理 NPC 并开启休息室/经理室（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "人事经理", "入职", "Office Job Start"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-job-start",
                        mode: "sandbox",
                        label: "写字楼中介首次报到 (Office Job Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_assignment_hub_direct",
            domainId: DOMAIN_ID,
            title: "写字楼全岗位：随机委派任务直达（Office Assignment Start）",
            description: "联动剧情事件启动器直接从写字楼中介接单分配楼层岗位（电梯/楼梯/保安/楼层委派全流程）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "接单", "电梯", "楼梯", "委派任务"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-assignment-start",
                        mode: "live",
                        label: "写字楼委派任务派单 (Office Assignment Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_filing_direct",
            domainId: DOMAIN_ID,
            title: "写字楼岗位：档案室归档与窃贼事件直达（Office Filing Start）",
            description: "联动剧情事件启动器直接进入写字楼档案室归档岗位，体验整理文件、档案窃贼与同僚互动（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "归档", "档案室", "Filing"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-filing-start",
                        mode: "live",
                        label: "写字楼档案归档岗位 (Office Filing Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_coffee_direct",
            domainId: DOMAIN_ID,
            title: "写字楼岗位：跑腿买咖啡与电梯险情直达（Office Coffee Start）",
            description: "联动剧情事件启动器沙盒试玩写字楼送咖啡岗位（Office Coffee Start）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "送咖啡", "Coffee", "电梯"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-coffee-start",
                        mode: "sandbox",
                        label: "写字楼送咖啡岗位 (Office Coffee Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_meeting_direct",
            domainId: DOMAIN_ID,
            title: "写字楼岗位：高管会议室纪要委托直达（Office Meeting Start）",
            description: "联动剧情事件启动器沙盒试玩写字楼会议室记录员岗位（Office Meeting Start）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "会议室", "Meeting"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-meeting-start",
                        mode: "sandbox",
                        label: "写字楼会议室岗位 (Office Meeting Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_secretary_direct",
            domainId: DOMAIN_ID,
            title: "写字楼岗位：前台文秘接电与派对线直达（Office Secretary Start）",
            description: "联动剧情事件启动器沙盒试玩写字楼文秘接听电话与职场派对事件（Office Secretary Start）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "文秘", "Secretary", "派对"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-secretary-start",
                        mode: "sandbox",
                        label: "写字楼文秘岗位 (Office Secretary Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_shredder_direct",
            domainId: DOMAIN_ID,
            title: "写字楼岗位：碎纸机卡衣危机直达（Office Shredder Start）",
            description: "联动剧情事件启动器沙盒试玩写字楼碎纸机销毁文件突发事件（Office Shredder Start）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "碎纸机", "Shredder"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-shredder-start",
                        mode: "sandbox",
                        label: "写字楼碎纸机岗位 (Office Shredder Start)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_office_executive_suite_direct",
            domainId: DOMAIN_ID,
            title: "写字楼高管室：顶层高管专属委托直达（Office Executive Start）",
            description: "联动剧情事件启动器直接进入写字楼顶层高管室专属任务（Office Executive Start）（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["写字楼", "高管室", "Executive"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:office-executive-start",
                        mode: "live",
                        label: "写字楼高管室委托 (Office Executive Start)",
                    },
                },
            ],
        },

        // ============================================================
        // G. 码头搬运工、区域声望⑥、酒吧猜谜与夜盗集装箱金条 (loc-docks)
        // ============================================================
        {
            id: "yl_d09_docks_career_rep_and_heist_prep",
            domainId: DOMAIN_ID,
            title: "码头职业：正式雇佣、假身份证通行、区域声望⑥满级与夜盗整备",
            description: "仅更新 $docks 子字段而不破坏结构体：正式入职码头、出示假身份证打破工作日学生限制、将码头工友声望拉满至 100（区域声望⑥）、时薪升至 £25、清零摸鱼怀疑并补足夜盗撬锁技能（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["码头", "区域声望", "码头声望", "假身份证", "搬运工", "夜盗黄金", "Pub Crawl Victors", "职业打工"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.docks.askedForWork", value: true, label: "已询问码头招工" },
                            { path: "V.docks.hired", value: true, label: "正式受雇为码头搬运工" },
                            { path: "V.docks.status", value: 100, label: "区域声望⑥：码头工友声望满级 (100)" },
                            { path: "V.docks.wage", value: 2500, label: "码头高薪时薪 (£25/h)" },
                            { path: "V.docks.suspicion", value: 0, label: "摸鱼怀疑度清零" },
                            { path: "V.docks.fakeID", value: "shown", label: "已出示假身份证通行" },
                            { path: "V.docks.firstDay", value: false, label: "完成首日入职引导" },
                            { path: "V.docks.pub.cooldown", value: 0, label: "刷新工友酒吧聚会冷却" },
                            { path: "V.docks.quiz.bet", value: "money", label: "酒吧竞猜筹码设为金钱" },
                            { path: "V.docks.quiz.home", value: 5, label: "码头队竞猜领先得分" },
                            { path: "V.docks.quiz.away", value: 1, label: "水手队竞猜得分" },
                            { path: "V.id", value: 1, label: "持有假身份证" },
                            { path: "V.dock_security", value: 1, label: "夜间码头警戒降至最低" },
                            { path: "V.skulduggery", value: 600, label: "撬锁潜行达码头夜盗门槛" },
                        ],
                        summaryLabel: "解锁码头全职、区域声望⑥满级 (100) 与夜盗撬锁前置",
                    },
                },
            ],
        },
        {
            id: "yl_d09_docks_work_shift_direct",
            domainId: DOMAIN_ID,
            title: "码头搬运：直接开工装卸班次（Docks Work）",
            description: "联动剧情事件启动器直接进入码头搬运工装卸班次，体验货柜巡检、叉车与港口事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["码头", "搬运工", "Docks Work", "打工"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:docks-work",
                        mode: "live",
                        label: "码头搬运班次 (Docks Work)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_docks_pub_crawl_quiz_direct",
            domainId: DOMAIN_ID,
            title: "码头工友聚会：酒吧知识竞赛直达（成就 Pub Crawl Victors）",
            description: "将时间调至 20:00 晚间并精准切入码头工友与水手对赌的酒吧知识竞赛（Docks Pub Crawl），胜出可获 £60 并解锁「Pub Crawl Victors」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["码头", "酒吧竞赛", "Pub Crawl Victors", "成就", "工友聚会"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 20, minute: 0, label: "调整至晚间 20:00 酒吧聚会时段" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.docks.hired", value: true, label: "码头员工身份" },
                            { path: "V.docks.status", value: 100, label: "码头工友声望满级" },
                            { path: "V.docks.pub.count", value: 0, label: "初始化酒吧聚会计数" },
                            { path: "V.docks.quiz.home", value: 5, label: "预置码头队得分优势" },
                            { path: "V.docks.quiz.away", value: 1, label: "预置水手队得分" },
                        ],
                        summaryLabel: "备妥码头酒吧知识竞赛前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Docks Pub Crawl",
                        label: "码头工友酒吧知识竞赛 (Docks Pub Crawl)",
                        preSetup: {
                            vars: { rng: 95 },
                            location: { location: "pub", outside: 0 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d09_docks_night_gold_heist_direct",
            domainId: DOMAIN_ID,
            title: "码头夜盗：潜行撬锁盗取集装箱黄金入口（Docks Sneak Start）",
            description: "调至 23:00 深夜并补足撬锁技能与低警戒等级，直达码头侧门潜行撬锁盗窃集装箱金条与紧身衣（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["码头", "夜窃黄金", "潜行", "金条", "Docks Sneak"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 23, minute: 0, label: "调整至深夜 23:00 码头闭关时段" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.skulduggery", value: 600, label: "撬锁技能达标 (600)" },
                            { path: "V.dock_security", value: 1, label: "码头夜间警戒最低" },
                        ],
                        summaryLabel: "备妥码头夜间潜行撬锁前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Docks Sneak Start",
                        label: "码头夜间潜行盗窃入口 (Docks Sneak Start)",
                        preSetup: { location: { location: "docks", outside: 1 }, vars: { "V.bus": "S" } },
                    },
                },
            ],
        },

        // ============================================================
        // H. 水疗中心按摩师、偷钱包成就与美黑体验 (loc-spa)
        // ============================================================
        {
            id: "yl_d09_spa_masseur_and_steal_prep",
            domainId: DOMAIN_ID,
            title: "水疗中心：按摩师入职、巧手顺手牵羊满级与派对事件整备",
            description: "解锁水疗中心按摩师职位（$spa_job=1），拉高巧手技能（700）并压低检定难度以稳稳偷取困倦客人手表/项链（成就 Idle Hands），同时解除 Avery 水疗禁令（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["水疗中心", "按摩师", "偷钱包", "Idle Hands", "美黑", "成就", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.spa_job", value: 1, label: "水疗中心按摩师已入职" },
                            { path: "V.skulduggery", value: 700, label: "巧手偷窃技能强化 (700)" },
                            { path: "V.skulduggerydifficulty", value: 0, label: "偷窃检定难度压零" },
                            { path: "V.daily.spaEvent", value: "party", label: "激活今日水疗泳池派对" },
                            { path: "V.averySpaBanWeeks", value: 0, label: "解除 Avery 水疗禁令" },
                            { path: "V.weekly.theft.spa", value: 0, label: "刷新本周水疗夜窃冷却" },
                            { path: "V.tipmod", value: 2, label: "按摩小费倍率强化" },
                        ],
                        summaryLabel: "解锁水疗按摩师职位并备妥顺手牵羊前置",
                    },
                },
            ],
        },
        {
            id: "yl_d09_spa_work_tired_client_direct",
            domainId: DOMAIN_ID,
            title: "水疗中心：按摩值班直达·点播困倦客人（成就 Idle Hands）",
            description: "调至上午 11:00 营业时段并通过池内点播精准命中困倦入睡的按摩客人（spa_tired），可在服务中偷取钱包/名表解锁「Idle Hands」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["水疗中心", "按摩师", "池内点播", "偷钱包", "Idle Hands", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 11, minute: 0, label: "调整至上午 11:00 水疗中心营业时段" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.spa_job", value: 1, label: "按摩师已入职" },
                            { path: "V.skulduggery", value: 700, label: "巧手技能备妥" },
                            { path: "V.skulduggerydifficulty", value: 0, label: "偷窃难度归零" },
                        ],
                        summaryLabel: "备妥水疗按摩与巧手偷窃前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Spa Work Start",
                        label: "水疗按摩值班（点播困倦客人）",
                        preSetup: {
                            location: { location: "spa", outside: 0 },
                            eventPoolOverride: "spa_tired",
                        },
                        poolPin: {
                            targetId: "spa_tired",
                            passage: "Spa Work Start",
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d09_spa_salon_visit_direct",
            domainId: DOMAIN_ID,
            title: "水疗中心：直达大厅（按摩值班与美黑沙龙）",
            description: "调至白天营业时段并直达多瑙河街水疗中心大厅（Spa），可直接开始按摩值班或体验日光浴美黑沙龙（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["水疗中心", "美黑", "按摩", "Spa"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 11, minute: 0, label: "调整至上午 11:00 营业时段" },
                },
                {
                    blockId: "set_var",
                    params: { path: "V.spa_job", value: 1, label: "解锁按摩师入口" },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Spa",
                        label: "水疗中心大厅 (Spa)",
                        preSetup: { location: { location: "spa", outside: 0 } },
                    },
                },
            ],
        },

        // ============================================================
        // I. 海滨木屋度假村、街机厅与居民区家政兼职 (loc-chalets, loc-arcade, domus/danube/flats)
        // ============================================================
        {
            id: "yl_d09_chalets_work_and_bags_prep",
            domainId: DOMAIN_ID,
            title: "海滨木屋度假村：保洁入职、10 袋清理进度与高家政整备",
            description: "解锁海滨度假木屋区兼职引导（$chaletsintro=1）、预置 10 袋已清理垃圾计数以直接领取丰厚结算报酬，并拉高家政熟练度（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["海滨木屋", "度假村", "保洁", "家政", "Chalets", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.chaletsintro", value: 1, label: "完成度假木屋区入职引导" },
                            { path: "V.chalets_bags", value: 10, label: "木屋保洁垃圾袋计数 (10 袋)" },
                            { path: "V.housekeeping", value: 700, label: "家政熟练度强化 (700)" },
                            { path: "V.skulduggery", value: 500, label: "巧手技能备妥" },
                        ],
                        summaryLabel: "解锁海滨度假木屋保洁并预置 10 袋清理进度",
                    },
                },
            ],
        },
        {
            id: "yl_d09_chalets_island_direct",
            domainId: DOMAIN_ID,
            title: "海滨木屋度假村：直达木屋岛清理兼职区（Chalets）",
            description: "调至上午 11:00 并初始化垃圾袋计数，直达海滨木屋度假村作业区（Chalets）逐户敲门保洁或随时收工结算（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["海滨木屋", "度假村", "Chalets", "保洁"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 11, minute: 0, label: "调整至上午 11:00 木屋保洁时段" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.chaletsintro", value: 1, label: "木屋引导已完成" },
                            { path: "V.chalets_bags", value: 0, label: "初始化垃圾袋计数" },
                        ],
                        summaryLabel: "备妥度假木屋岛作业状态",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Chalets",
                        label: "海滨度假木屋岛 (Chalets)",
                        preSetup: { location: { location: "chalets", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d09_arcade_tenyclus_and_games_prep",
            domainId: DOMAIN_ID,
            title: "街机厅娱乐：Tenyclus 隐藏机台进度解锁与街机挑战整备",
            description: "推进街机厅隐藏触手游戏机 Tenyclus 进度（$tenyclusPlayCount=5）、刷新每日游玩冷却、补足致幻值与校园声望以解锁同学互动与热舞对决（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["街机厅", "娱乐场所", "Tenyclus", "热舞对决", "Arcade"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.tenyclusPlayCount", value: 5, label: "Tenyclus 隐藏机台阶段 (5/7)" },
                            { path: "V.daily.tenyclusPlayed", value: 0, label: "刷新今日 Tenyclus 游玩冷却" },
                            { path: "V.cool", value: 250, label: "校园声望达街机同学互动门槛" },
                            { path: "V.danceskill", value: 800, label: "街机热舞机高分舞技备妥" },
                        ],
                        summaryLabel: "解锁街机厅 Tenyclus 隐藏进度与全机台挑战前置",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "hallucinogen", mode: "set", value: 120 },
                },
            ],
        },
        {
            id: "yl_d09_arcade_play_direct",
            domainId: DOMAIN_ID,
            title: "街机厅娱乐：电玩游玩与格斗/热舞对决直达（Arcade Play）",
            description: "联动剧情事件启动器直接进入星鱼街街机厅游玩街机、挑战格斗机台与热舞对决（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["街机厅", "电玩", "娱乐场所", "Arcade Play"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:arcade-play",
                        mode: "live",
                        label: "街机厅电玩游玩 (Arcade Play)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_arcade_tenyclus_hidden_direct",
            domainId: DOMAIN_ID,
            title: "街机厅隐藏线：Tenyclus 诡异触手游戏机剧情直达",
            description: "联动剧情事件启动器沙盒试玩街机厅角落隐藏机台 Tenyclus 神秘剧情线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["街机厅", "Tenyclus", "隐藏任务线", "触手"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:arcade-tenyclus-intro",
                        mode: "sandbox",
                        label: "Tenyclus 隐藏街机线 (Arcade Tenyclus Intro)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_residential_housekeeping_all_prep",
            domainId: DOMAIN_ID,
            title: "三大居民区家政兼职：多姆斯/多瑙河/巴布公寓全线解锁与家政满级",
            description: "将家政技能拉满至 1000，解锁多瑙河豪宅家政/茶会/园艺、拉满豪宅猫人愉悦度、推进巴布公寓兼职进度、刷新多姆斯阁楼冷却，并提升酒馆卖春计数以衔接地下支线（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["多姆斯街", "多瑙河街", "巴布公寓", "家政兼职", "酒馆卖春", "Pub Whore", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.housekeeping", value: 1000, label: "家政技能拉满 (1000)" },
                            { path: "V.danube_housekeeping", value: 1, label: "解锁多瑙河豪宅家政" },
                            { path: "V.danubecathappiness", value: 100, label: "多瑙河猫人愉悦度满值" },
                            { path: "V.flats_progress", value: 10, label: "巴布公寓家政进度推进" },
                            { path: "V.daily.domusLoft", value: 0, label: "刷新多姆斯阁楼每日冷却" },
                            { path: "V.weekly.domusLoft", value: 0, label: "刷新多姆斯阁楼每周冷却" },
                            { path: "V.pubwhore", value: 10, label: "酒馆卖春计数推进 (Pub Whore)" },
                        ],
                        summaryLabel: "备妥多姆斯/多瑙河/巴布公寓家政全线与酒馆卖春计数",
                    },
                },
            ],
        },
        {
            id: "yl_d09_domus_house_work_direct",
            domainId: DOMAIN_ID,
            title: "多姆斯街家政：入户敲门兼职与阁楼事件直达（Domus House Wait）",
            description: "联动剧情事件启动器直接触发多姆斯街居民入户家政、辅导作业、维修电脑与裸身求衣等兼职事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多姆斯街", "家政兼职", "入户打工", "Domus"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:domus-house-wait",
                        mode: "live",
                        label: "多姆斯街入户家政 (Domus House Wait)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_danube_mansion_work_direct",
            domainId: DOMAIN_ID,
            title: "多瑙河豪宅兼职：豪宅庭院/家教/茶会兼职直达（Danube House Intro）",
            description: "联动剧情事件启动器直接触发多瑙河富人区豪宅高薪兼职入口（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多瑙河街", "豪宅兼职", "庭院", "家教", "Danube"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:danube-house-intro",
                        mode: "live",
                        label: "多瑙河豪宅兼职 (Danube House Intro)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_flats_housekeeping_direct",
            domainId: DOMAIN_ID,
            title: "巴布街公寓兼职：公寓入户家政与水烟兼职直达（Flats Knock Intro）",
            description: "联动剧情事件启动器沙盒试玩巴布街公寓入户家政敲门兼职入口（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["巴布街公寓", "公寓兼职", "家政", "Flats"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:flats-knock-intro",
                        mode: "sandbox",
                        label: "巴布公寓家政敲门 (Flats Knock Intro)",
                    },
                },
            ],
        },

        // ============================================================
        // J. 情趣店、康努达图斯市场摆摊、狗场与酒馆 Landry 联动职业捷径
        // ============================================================
        {
            id: "yl_d09_adult_shop_rebuild_and_clerk_prep",
            domainId: DOMAIN_ID,
            title: "情趣店职业线：重建开业完工与 Sirris 店员岗位解锁",
            description: "推进情趣店重建进度至 22 完工并永久开业（$adultshopunlocked=true），解锁 Sirris 情趣店值班店员资格并解除店面禁令（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["情趣店", "Sirris", "重建开业", "店员值班", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.adultshopintro", value: 1, label: "完成情趣店重建引导" },
                            { path: "V.adultshopprogress", value: 22, label: "情趣店重建进度拉满 (22/22)" },
                            { path: "V.adultshopunlocked", value: true, label: "情趣店正式开业解锁" },
                            { path: "V.adultshopclerk", value: 1, label: "解锁情趣店店员岗位" },
                            { path: "V.adultShop.ban", value: 0, label: "解除情趣店禁入惩罚" },
                        ],
                        summaryLabel: "完成情趣店重建开业并解锁店员值班岗位",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Sirris",
                        persistent: false,
                        stats: { init: 1, love: 60 },
                        label: "同步 Sirris 结识与高好感",
                    },
                },
            ],
        },
        {
            id: "yl_d09_adult_shop_clerk_shift_direct",
            domainId: DOMAIN_ID,
            title: "情趣店值班：直接进入柜台店员班次（Adult Shop Clerk Job）",
            description: "联动剧情事件启动器直接开始情趣店柜台店员值班并体验顾客与 Sydney 互动事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情趣店", "店员", "值班", "Sirris", "Sydney"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:adult-shop-clerk-job",
                        mode: "live",
                        label: "情趣店店员值班 (Adult Shop Clerk Job)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_market_stall_manage_direct",
            domainId: DOMAIN_ID,
            title: "康努达图斯市场摆摊：直接经营果蔬摊位（Stall Manage）",
            description: "联动剧情事件启动器直接进入康努达图斯街集市摊位售卖农产赚取收益（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["康努达图斯市场", "摆摊", "集市", "Stall Manage", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:stall-manage",
                        mode: "live",
                        label: "康努达图斯市场摆摊经营 (Stall Manage)",
                    },
                },
            ],
        },
        {
            id: "yl_d09_pound_alpha_and_liberation_prep",
            domainId: DOMAIN_ID,
            title: "狗场职业线：满级 Alpha 地位、全工种解锁与解放黑犬前置",
            description: "完整初始化 $pound 对象：将流浪犬尊重度拉满至 100（Alpha 地位）、解锁扫地/喂食/梳毛/遛狗全部工种，并推进至黑犬解放触发节点（$pound.progress=4）（即时生效，可撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["狗场", "Alpha", "Runt", "解放狗场", "黑犬", "职业打工"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.pound.status", value: 100, label: "狗场地位拉满至 Alpha (100)" },
                            { path: "V.pound.progress", value: 4, label: "狗场推进至解放黑犬前置节点" },
                            { path: "V.pound.sneak", value: 0, label: "重置潜行警戒" },
                            { path: "V.pound.tasks", value: ["sweep", "feed", "brush", "walk"], label: "登记全部四项狗场工种" },
                            { path: "V.pound.money", value: 15, label: "设定遛狗最高单次薪资 (£15)" },
                        ],
                        summaryLabel: "拉满狗场 Alpha 地位、解锁全工种并就绪黑犬解放线",
                    },
                },
            ],
        },
        {
            id: "yl_d09_pub_whore_and_landry_direct",
            domainId: DOMAIN_ID,
            title: "酒馆地下线：推进酒馆卖春计数（Pub Whore +10）并拜访 Landry",
            description: "对应原版调试入口「Pub Whore」：增加 $pubwhore 计数 (+10) 并联动剧情事件启动器拜访收获街酒馆 Landry（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["酒馆", "Landry", "Pub Whore", "卖春", "地下任务"],
            recommended: false,
            steps: [
                {
                    blockId: "adjust_var",
                    params: {
                        path: "V.pubwhore",
                        delta: 10,
                        min: 0,
                        max: 20,
                        label: "酒馆卖春计数 +10 ($pubwhore)",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pub-landry",
                        mode: "live",
                        label: "拜访酒馆 Landry (Pub Landry)",
                    },
                },
            ],
        },

        // ============================================================
        // K. 状态监控 (State Watchers — 7 项核心职业与收益进度看板)
        // ============================================================
        {
            id: "yl_d09_watcher_docks_rep",
            domainId: DOMAIN_ID,
            title: "区域声望 ⑥：码头工友声望监控",
            description: "钉选在左侧状态栏实时观察码头工友声望（$docks.status，满值 100，影响加薪与酒吧聚会）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "码头", "区域声望", "工友声望"],
            recommended: true,
            metric: {
                metricId: "rep_docks",
                params: { stat: "status" },
            },
        },
        {
            id: "yl_d09_watcher_cafe_suspicion",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅主厨怀疑度监控",
            description: "实时监测海风咖啡厅秘密配料怀疑度（$chef_sus，0–100，过高将引发调查风险）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "海风咖啡厅", "主厨", "怀疑度"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.chef_sus" },
            },
        },
        {
            id: "yl_d09_watcher_brothel_show_type",
            domainId: DOMAIN_ID,
            title: "地下妓院周五秀场预约状态监控",
            description: "实时显示当前已预约的周五妓院舞台秀场类型（$brothelshowdata.type，如 flirt / swarm / machine / none）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "地下妓院", "周五秀场", "预约提醒"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.brothelshowdata.type" },
            },
        },
        {
            id: "yl_d09_watcher_brothel_vending_stock",
            domainId: DOMAIN_ID,
            title: "妓院自动贩卖机避孕套库存监控",
            description: "实时观察地下妓院更衣室自动贩卖机避孕套存货数量（$brothelVending.condoms，空仓满 3 周会被 Briar 卖掉）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "地下妓院", "自动贩卖机", "库存"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.brothelVending.condoms" },
            },
        },
        {
            id: "yl_d09_watcher_office_complaints",
            domainId: DOMAIN_ID,
            title: "写字楼中介投诉次数监控",
            description: "实时监测写字楼累计投诉次数（$officecomplaints，达 10 次将被安保驱离且拉低经理好感）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "写字楼", "投诉", "经理好感"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.officecomplaints" },
            },
        },
        {
            id: "yl_d09_watcher_photo_flyers",
            domainId: DOMAIN_ID,
            title: "高街怪兽装发传单总数监控",
            description: "实时统计摄影棚高街发传单累计份数（$photo_flyers，100/250 分别解锁两项传单成就）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "摄影棚", "高街传单", "成就"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.photo_flyers" },
            },
        },
        {
            id: "yl_d09_watcher_dance_skill",
            domainId: DOMAIN_ID,
            title: "舞蹈技能等级监控",
            description: "实时观察当前舞蹈技能等级（$danceskill，满级 1000，满 800 解锁查理商业派对与贵族舞台演出）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "舞蹈工作室", "舞技", "商演"],
            recommended: false,
            metric: {
                metricId: "custom_path",
                params: { path: "V.danceskill" },
            },
        },

        // ============================================================
        // L. 自动守护 (Auto-Guards — 4 项职场防雷与收益保底守护)
        // ============================================================
        {
            id: "yl_d09_guard_briar_punishment_clear",
            domainId: DOMAIN_ID,
            title: "地下妓院：Briar 惩戒与漏演追责自动免罚守护",
            description: "每次过场检查：当触发 Briar 惩戒标记（$briarPunishment>=1）或周五秀场缺席标记（$brothelshowdata.missed=true）时，自动清零免受惩罚与 £1000 违约索赔（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "地下妓院", "Briar", "免罚", "周五秀场"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                {
                    metricId: "custom_path",
                    params: { path: "V.briarPunishment" },
                    op: ">=",
                    value: 1,
                },
                {
                    metricId: "custom_path",
                    params: { path: "V.brothelshowdata.missed" },
                    op: "=",
                    value: true,
                },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.briarPunishment", value: 0, label: "清零 Briar 惩戒标记" },
                            { path: "V.brothelshowdata.missed", value: false, label: "清除周五秀场漏演标记" },
                        ],
                        summaryLabel: "自动清除 Briar 惩戒与漏演追责标记",
                    },
                },
            ],
        },
        {
            id: "yl_d09_guard_office_complaints_and_docks_suspicion_clear",
            domainId: DOMAIN_ID,
            title: "职场防雷：写字楼投诉与码头摸鱼怀疑自动清零守护",
            description: "每次过场检查：当写字楼投诉（$officecomplaints>=1）或码头摸鱼怀疑（$docks.suspicion>=1）出现时，自动清零投诉与怀疑并降低码头夜巡警戒（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "写字楼", "码头", "投诉清零", "职场防雷"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                {
                    metricId: "custom_path",
                    params: { path: "V.officecomplaints" },
                    op: ">=",
                    value: 1,
                },
                {
                    metricId: "custom_path",
                    params: { path: "V.docks.suspicion" },
                    op: ">=",
                    value: 1,
                },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.officecomplaints", value: 0, label: "写字楼投诉自动清零" },
                            { path: "V.docks.suspicion", value: 0, label: "码头摸鱼怀疑自动清零" },
                            { path: "V.dock_security", value: 1, label: "码头夜巡警戒重置为最低" },
                        ],
                        summaryLabel: "自动清除写字楼投诉与码头摸鱼怀疑",
                    },
                },
            ],
        },
        {
            id: "yl_d09_guard_cafe_chef_suspicion_clear",
            domainId: DOMAIN_ID,
            title: "海风咖啡厅：主厨秘密配料怀疑度自动压零守护",
            description: "每次过场检查：当海风咖啡厅主厨怀疑度达到 10 及以上时自动清零，安心制作特调奶油面包与咖啡（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "海风咖啡厅", "主厨", "怀疑度"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                {
                    metricId: "custom_path",
                    params: { path: "V.chef_sus" },
                    op: ">=",
                    value: 10,
                },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.chef_sus", value: 0, label: "主厨怀疑度清零" },
                            { path: "V.daily.chef_sus", value: false, label: "重置今日怀疑标记" },
                        ],
                        summaryLabel: "自动压零海风咖啡厅主厨怀疑度",
                    },
                },
            ],
        },
        {
            id: "yl_d09_guard_brothel_vending_auto_restock",
            domainId: DOMAIN_ID,
            title: "妓院自动贩卖机：每日库存自动补满防没收守护",
            description: "每日检查：若已安装的妓院自动贩卖机出现缺货或空仓周数计数，自动补满 200 避孕套与 200 润滑剂并清零空仓周数，防止 Briar 没收变卖（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "地下妓院", "自动贩卖机", "自动补货", "防没收"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                {
                    metricId: "custom_path",
                    params: { path: "V.brothelVending.weeksEmpty" },
                    op: ">=",
                    value: 1,
                },
                {
                    metricId: "custom_path",
                    params: { path: "V.brothelVending.condoms" },
                    op: "<",
                    value: 50,
                },
                {
                    metricId: "custom_path",
                    params: { path: "V.brothelVending.lube" },
                    op: "<",
                    value: 50,
                },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.brothelVending.condoms", value: 200, label: "避孕套自动补满至 200" },
                            { path: "V.brothelVending.lube", value: 200, label: "润滑剂自动补满至 200" },
                            { path: "V.brothelVending.condomsToRefill", value: 0, label: "避孕套待补货量归零" },
                            { path: "V.brothelVending.lubeToRefill", value: 0, label: "润滑剂待补货量归零" },
                            { path: "V.brothelVending.weeksEmpty", value: 0, label: "空仓周数清零防没收" },
                        ],
                        summaryLabel: "自动补满妓院自动贩卖机全部库存并清零空仓计数",
                    },
                },
            ],
        },
    ]);

    return {
        domainId: DOMAIN_ID,
        presets: PRESETS,
    };
});
