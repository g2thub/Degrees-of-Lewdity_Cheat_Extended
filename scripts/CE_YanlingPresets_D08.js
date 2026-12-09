/**
 * Deep Gameplay Presets — Domain D08:
 * 校园体系、圣殿体系与多瑙河街邪教调查 (DoL 0.5.13.8 verified).
 *
 * Registers cleanly into setup.CEYanlingPresets.registerDomain("D08", presets)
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
        const ns = ".CEYanlingPresets_D08";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D08";

    const PRESETS = Object.freeze([
        // ============================================================
        // A. 校园 6 门日常课程、全勤与期末考卓越评级
        // ============================================================
        {
            id: "yl_d08_school_academics_and_exams_max",
            domainId: DOMAIN_ID,
            title: "校园全学科与期末考拉满（四科 1000 / 卓越评级）",
            description: "将英语、数学、科学、历史四科与家政、游泳全部拉满至 1000（达成 Perfect Record），同步满级学科特质、考前理解度 200 与 15 次卓越统计（Distinction 系列）。",
            kind: "action",
            executionKind: "instant",
            tags: ["校园", "课程", "考试", "卓越", "Perfect Record", "Distinction", "学业"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.school", value: 4000, label: "总学业分" },
                            { path: "V.science", value: 1000, label: "科学技能" },
                            { path: "V.maths", value: 1000, label: "数学技能" },
                            { path: "V.english", value: 1000, label: "英语技能" },
                            { path: "V.history", value: 1000, label: "历史技能" },
                            { path: "V.housekeeping", value: 1000, label: "家政技能" },
                            { path: "V.swimmingskill", value: 1000, label: "游泳技能" },
                            { path: "V.sciencetrait", value: 4, label: "科学 A* 特质" },
                            { path: "V.mathstrait", value: 4, label: "数学 A* 特质" },
                            { path: "V.englishtrait", value: 4, label: "英语 A* 特质" },
                            { path: "V.historytrait", value: 4, label: "历史 A* 特质" },
                            { path: "V.science_exam", value: 200, label: "科学期末理解度" },
                            { path: "V.maths_exam", value: 200, label: "数学期末理解度" },
                            { path: "V.english_exam", value: 200, label: "英语期末理解度" },
                            { path: "V.history_exam", value: 200, label: "历史期末理解度" },
                            { path: "V.science_exam_difficulty", value: 1, label: "科学考试难度" },
                            { path: "V.maths_exam_difficulty", value: 1, label: "数学考试难度" },
                            { path: "V.english_exam_difficulty", value: 1, label: "英语考试难度" },
                            { path: "V.history_exam_difficulty", value: 1, label: "历史考试难度" },
                            { path: "V.science_star", value: 3, label: "科学星级" },
                            { path: "V.maths_star", value: 3, label: "数学星级" },
                            { path: "V.english_star", value: 3, label: "英语星级" },
                            { path: "V.history_star", value: 3, label: "历史星级" },
                            { path: "V.distinction_stat", value: 15, label: "累计卓越评级次数" },
                        ],
                        summaryLabel: "六门课程技能与四科期末考理解度全拉满",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_attendance_today_clear",
            domainId: DOMAIN_ID,
            title: "今日六门课程一键满勤（防逃课违纪 + 清零缺课）",
            description: "标记今日科学、数学、英语、历史、游泳、家政六门课程均已出勤（$daily.school.attended），清零全部缺课计数并解除校园禁入状态。",
            kind: "action",
            executionKind: "instant",
            tags: ["校园", "出勤", "满勤", "逃课", "六门课程", "日程"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.daily.school.attended.science", value: true, label: "今日科学课已出勤" },
                            { path: "V.daily.school.attended.maths", value: true, label: "今日数学课已出勤" },
                            { path: "V.daily.school.attended.english", value: true, label: "今日英语课已出勤" },
                            { path: "V.daily.school.attended.history", value: true, label: "今日历史课已出勤" },
                            { path: "V.daily.school.attended.swimming", value: true, label: "今日游泳课已出勤" },
                            { path: "V.daily.school.attended.housekeeping", value: true, label: "今日家政课已出勤" },
                            { path: "V.schoolLessonsMissed.science", value: 0, label: "科学缺课清零" },
                            { path: "V.schoolLessonsMissed.maths", value: 0, label: "数学缺课清零" },
                            { path: "V.schoolLessonsMissed.english", value: 0, label: "英语缺课清零" },
                            { path: "V.schoolLessonsMissed.history", value: 0, label: "历史缺课清零" },
                            { path: "V.schoolLessonsMissed.swimming", value: 0, label: "游泳缺课清零" },
                            { path: "V.schoolLessonsMissed.housekeeping", value: 0, label: "家政缺课清零" },
                            { path: "V.schoolBlocked", value: 0, label: "解除校园禁入" },
                        ],
                        summaryLabel: "今日六门课程全部打卡出勤并清零缺课记录",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_start_courtyard_entry",
            domainId: DOMAIN_ID,
            title: "校园直达：晨间 08:30 步入学校前院（School Start）",
            description: "将当日时钟拨至 08:30 早读前并直达学校前院（School Front Courtyard），无迟到惩罚衔接全部日常课程与走廊事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "上学", "学校前院", "School Start", "传送"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 8, minute: 30, label: "调至 08:30 晨间上学时刻" },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "School Front Courtyard",
                        label: "学校前院（晨间上学入口）",
                        preSetup: {
                            location: { location: "school", outside: 1, bus: "schoolfrontcourtyard" },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_exam_distinction_trigger",
            domainId: DOMAIN_ID,
            title: "期末考直达：科学考试稳获卓越（Distinction 成就）",
            description: "备妥科学技能 1000、A* 特质与理解度 200 并清零违纪，直接触发科学期末考事件入口稳拿 Distinction（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "期末考", "科学考试", "卓越", "Distinction", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.science", value: 1000, label: "科学技能" },
                            { path: "V.sciencetrait", value: 4, label: "科学 A* 特质" },
                            { path: "V.science_exam", value: 200, label: "科学考试理解度" },
                            { path: "V.science_exam_difficulty", value: 1, label: "考试难度" },
                            { path: "V.delinquency", value: 0, label: "违纪清零" },
                        ],
                        summaryLabel: "备妥科学期末考必拿卓越前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:science-exam",
                        mode: "live",
                        label: "科学期末考试（稳获卓越）",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_lesson_slime_and_classroom",
            domainId: DOMAIN_ID,
            title: "课堂暗线：耳史莱姆课堂命令与空教室事件",
            description: "联动剧情事件启动器进入耳史莱姆课堂命令结算场景（沙盒试玩模式），覆盖各科课堂异常与自慰暗线（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "课堂", "耳史莱姆", "空教室", "暗线"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-lesson-slime",
                        mode: "sandbox",
                        label: "耳史莱姆课堂命令结算",
                    },
                },
            ],
        },

        // ============================================================
        // B. 校园声望、违纪留堂、风纪检查、莱顿办公室与校内设施
        // ============================================================
        {
            id: "yl_d08_school_model_student_popular",
            domainId: DOMAIN_ID,
            title: "模范明星学生（满人气 400 / 清违纪留堂 / 消传闻）",
            description: "将校园人气拉满至 400（Social Butterfly）、违纪与留堂归零（Teacher's Pet）、清除异装/双性流言与莱顿勒索及惠特尼霸凌计时。",
            kind: "action",
            executionKind: "instant",
            tags: ["校园声望", "人气", "模范生", "违纪清零", "留堂清零", "Social Butterfly", "Teacher's Pet"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cool", value: 400, label: "校园人气" },
                            { path: "V.coolmax", value: 400, label: "校园人气上限" },
                            { path: "V.delinquency", value: 0, label: "违纪度" },
                            { path: "V.detention", value: 0, label: "留堂值" },
                            { path: "V.schoolrep.crossdress", value: 0, label: "异装传闻" },
                            { path: "V.schoolrep.herm", value: 0, label: "双性传闻" },
                            { path: "V.headnodetention", value: 1, label: "免留堂特权" },
                            { path: "V.schoolfameblackmail", value: 0, label: "清除莱顿拍照勒索" },
                            { path: "V.schoolfameconsensual", value: 0, label: "清除校园拍照记录" },
                            { path: "V.bullytimer", value: 0, label: "校内霸凌计时" },
                            { path: "V.bullytimeroutside", value: 0, label: "校外霸凌计时" },
                        ],
                        summaryLabel: "设为人气 400 模范学生并清除违纪、留堂、流言与霸凌计时",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_notorious_delinquent_setup",
            domainId: DOMAIN_ID,
            title: "问题学生高压前置（人气 0 / 违纪 1000 / 留堂 55 / 霸凌满）",
            description: "复刻官方调试组合：人气降为 0（Unsocial Moth）、违纪拉满 1000（Teacher's Nightmare）、留堂 55、科学裸露进度 3 及霸凌计时 100，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["校园声望", "违纪", "留堂", "霸凌", "Unsocial Moth", "Teacher's Nightmare", "调试"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cool", value: 0, label: "校园人气" },
                            { path: "V.delinquency", value: 1000, label: "违纪度" },
                            { path: "V.detention", value: 55, label: "留堂值" },
                            { path: "V.scienceprogression", value: 3, label: "科学课暴露进度" },
                            { path: "V.bullytimer", value: 100, label: "校内霸凌计时" },
                            { path: "V.bullytimeroutside", value: 100, label: "校外霸凌计时" },
                        ],
                        summaryLabel: "写入问题学生高压前置（人气 0 / 违纪 1000 / 留堂 55 / 霸凌 100）",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_detention_leighton_trigger",
            domainId: DOMAIN_ID,
            title: "留堂惩戒直达：莱顿办公室留堂与体罚（School Detention）",
            description: "联动剧情事件启动器以沙盒试玩进入莱顿校长留堂惩戒场景，涵盖戒尺与办公室体罚分支（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "留堂", "莱顿", "校长办公室", "Detention"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-detention",
                        mode: "sandbox",
                        label: "莱顿校长留堂与体罚",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_leighton_blackmail_trigger",
            domainId: DOMAIN_ID,
            title: "校长办公室暗线：莱顿私密勒索对峙（Leighton Blackmail）",
            description: "联动剧情事件启动器进入莱顿校长办公室勒索事件（沙盒试玩），覆盖名声曝光与强迫交易分支（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "莱顿", "勒索", "校长办公室", "名声公告板"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:leighton-club-blackmail",
                        mode: "sandbox",
                        label: "莱顿校长办公室勒索事件",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_inspection_breast_trigger",
            domainId: DOMAIN_ID,
            title: "风纪检查直达：胸部仪容检查（Breast Inspection）",
            description: "联动剧情事件启动器进入莱顿主持的校园胸部风纪检查（沙盒试玩，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "风纪检查", "莱顿", "胸部检查", "Inspection"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:breast-inspection",
                        mode: "sandbox",
                        label: "校园风纪胸部检查",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_inspection_pussy_trigger",
            domainId: DOMAIN_ID,
            title: "风纪检查直达：女生下身仪容检查（Pussy Inspection）",
            description: "联动剧情事件启动器进入校园女生下身风纪检查场景（沙盒试玩，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "风纪检查", "莱顿", "下身检查", "Inspection"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pussy-inspection",
                        mode: "sandbox",
                        label: "校园风纪女生下身检查",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_inspection_penis_trigger",
            domainId: DOMAIN_ID,
            title: "风纪检查直达：男生下身仪容检查（Penis Inspection）",
            description: "联动剧情事件启动器进入校园男生下身风纪检查场景（沙盒试玩，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "风纪检查", "莱顿", "男生检查", "Inspection"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:penis-inspection",
                        mode: "sandbox",
                        label: "校园风纪男生下身检查",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_changing_room_swap_trigger",
            domainId: DOMAIN_ID,
            title: "更衣室恶作剧：调换男女泳池衣物（成就 Wrong Size）",
            description: "联动进入校园泳池更衣室调包事件入口，调换男女更衣室衣物并获得「Wrong Size」成就与削减异装流言（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "更衣室", "泳池", "Wrong Size", "成就", "恶作剧"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-changing-wait",
                        mode: "live",
                        label: "更衣室男女衣物调换恶作剧",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_infirmary_visit",
            domainId: DOMAIN_ID,
            title: "校园医务室直达：校医诊治与休整（School Infirmary）",
            description: "联动进入校园医务室（沙盒试玩），可触发校医护理、罗宾/多伦/里弗等医务室专属剧情（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "医务室", "校医", "Infirmary"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-infirmary",
                        mode: "sandbox",
                        label: "校园医务室诊治与休整",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_lockers_and_gloryhole_prep",
            domainId: DOMAIN_ID,
            title: "储物柜潜撬、夜泳派对与洗手间暗洞整备",
            description: "将储物柜开锁难度降至 0、启用自动存物、解锁洗手间暗洞并清零校工巡查风险，同步开启校园深夜泳池派对前置。",
            kind: "action",
            executionKind: "instant",
            tags: ["校园", "储物柜", "潜撬", "暗洞", "夜泳", "洗手间"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lock", value: 0, label: "储物柜锁芯难度" },
                            { path: "V.skulduggerydifficulty", value: 0, label: "撬锁检定难度" },
                            { path: "V.autoLockerEnabled", value: true, label: "储物柜自动存取" },
                            { path: "V.school_gloryhole_intro", value: 1, label: "洗手间暗洞已解锁" },
                            { path: "V.school_gloryhole_price", value: 20, label: "暗洞收费设定" },
                            { path: "V.janitor_check", value: 0, label: "校工巡查警戒清零" },
                            { path: "V.schoolNightPoolParty", value: 1, label: "深夜泳池派对解锁" },
                        ],
                        summaryLabel: "备妥储物柜潜撬、洗手间暗洞与夜泳派对前置",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_lockers_visit",
            domainId: DOMAIN_ID,
            title: "储物柜潜撬直达：学校储物柜区（School Lockers）",
            description: "将锁芯与撬锁难度清零后直接前往学校储物柜区，便于安全潜撬或存取随身书包物品（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "储物柜", "潜撬", "School Lockers"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.lock", value: 0, label: "锁芯难度清零" },
                            { path: "V.skulduggerydifficulty", value: 0, label: "撬锁难度清零" },
                        ],
                        summaryLabel: "清零储物柜锁芯与撬锁难度",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "School Lockers",
                        label: "学校储物柜区",
                        preSetup: { location: { location: "school", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_toilets_gloryhole_trigger",
            domainId: DOMAIN_ID,
            title: "校园洗手间直达：洗手间遭遇与暗洞入口（School Toilets）",
            description: "联动剧情事件启动器进入校园洗手间事件与暗洞玩法入口（沙盒试玩，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "洗手间", "暗洞", "School Toilets"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-toilets",
                        mode: "sandbox",
                        label: "校园洗手间与暗洞入口",
                    },
                },
            ],
        },
        {
            id: "yl_d08_school_night_pool_party_trigger",
            domainId: DOMAIN_ID,
            title: "校园夜闯直达：深夜泳池派对潜入（Night Pool Party）",
            description: "联动剧情事件启动器直接潜入校园深夜泳池派对，探索夜间校园特殊事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["校园", "夜闯", "深夜泳池派对", "泳池"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:school-night-pool-party",
                        mode: "live",
                        label: "校园深夜泳池派对",
                    },
                },
            ],
        },

        // ============================================================
        // C. 三大限时校际项目与 Olive / Scarlet 双禁书线
        // ============================================================
        {
            id: "yl_d08_science_fair_all_3_projects_ready",
            domainId: DOMAIN_ID,
            title: "科学展三课题全 100% 胜率（地衣 / 蘑菇 / 阳具研究）",
            description: "一次性集齐公园/圣殿/湖畔/排水道四色地衣、双森林蘑菇与海滩阳具测量 10 份样本，三课题均达 100% 胜率且体格拉满助力 Thesis Offence。",
            kind: "action",
            executionKind: "instant",
            tags: ["科学展", "地衣", "蘑菇", "阳具研究", "Science Fair Winner", "Thesis Offence", "校际项目"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.scienceproject", value: "ongoing", label: "科学展进行中" },
                            { path: "V.scienceprojectdays", value: 0, label: "科学展今日开幕" },
                            { path: "V.sciencefaircheat", value: 0, label: "无作弊惩罚标记" },
                            { path: "V.sciencelichenknown", value: 1, label: "地衣课题已解锁" },
                            { path: "V.sciencelichenpark", value: 1, label: "公园白地衣已采集" },
                            { path: "V.sciencelichenparkready", value: 1, label: "公园地衣已整合" },
                            { path: "V.sciencelichentemple", value: 1, label: "圣殿粉地衣已采集" },
                            { path: "V.sciencelichentempleready", value: 1, label: "圣殿地衣已整合" },
                            { path: "V.sciencelichenlake", value: 1, label: "湖畔紫地衣已采集" },
                            { path: "V.sciencelichenlakeready", value: 1, label: "湖畔地衣已整合" },
                            { path: "V.sciencelichendrain", value: 1, label: "排水道地衣已采集" },
                            { path: "V.sciencelichendrainready", value: 1, label: "排水道地衣已整合" },
                            { path: "V.sciencelichenchance", value: 100, label: "地衣课题胜率" },
                            { path: "V.scienceshroomknown", value: 1, label: "蘑菇课题已解锁" },
                            { path: "V.scienceshroomwolf", value: 5, label: "狼蘑菇已采集" },
                            { path: "V.scienceshroomwolfready", value: 5, label: "狼蘑菇已整合" },
                            { path: "V.scienceshroomheart", value: 5, label: "心形蘑菇已采集" },
                            { path: "V.scienceshroomheartready", value: 5, label: "心形蘑菇已整合" },
                            { path: "V.scienceshroomchance", value: 100, label: "蘑菇课题胜率" },
                            { path: "V.sciencephallusknown", value: 1, label: "阳具研究课题已解锁" },
                            { path: "V.sciencephallus", value: 10, label: "海滩样本数量" },
                            { path: "V.sciencephallusready", value: 10, label: "阳具研究已整合" },
                            { path: "V.sciencephalluspenis", value: 10, label: "男性样本记录" },
                            { path: "V.sciencephallusclit", value: 10, label: "女性样本记录" },
                            { path: "V.sciencephalluschance", value: 100, label: "阳具研究胜率" },
                            { path: "V.physique", value: 15000, label: "高体格助力抢奖杯" },
                        ],
                        summaryLabel: "科学展三大课题全样本集齐并拉满 100% 胜率",
                    },
                },
            ],
        },
        {
            id: "yl_d08_science_fair_attend_trigger",
            domainId: DOMAIN_ID,
            title: "科学展直达：市政厅参展夺冠（Science Fair）",
            description: "联动剧情事件启动器进入克里夫街市政厅科学展现场（沙盒试玩），可展示三大课题冲击 Science Fair Winner 与 Thesis Offence（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["科学展", "市政厅", "Science Fair Winner", "Thesis Offence", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:science-fair",
                        mode: "sandbox",
                        label: "克里夫街科学展参展",
                    },
                },
            ],
        },
        {
            id: "yl_d08_maths_competition_100pct_prep",
            domainId: DOMAIN_ID,
            title: "数学竞赛 100% 胜率与灵感/兴奋剂整备",
            description: "激活数学竞赛当日开幕状态，解题胜率拉满 100%、灵感值 10 并备齐 3 份兴奋剂（含未服用状态），兼顾正常夺冠与兴奋剂支线。",
            kind: "action",
            executionKind: "instant",
            tags: ["数学竞赛", "兴奋剂", "Maths Competition Winner", "校际项目", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.mathsproject", value: "ongoing", label: "数学竞赛进行中" },
                            { path: "V.mathsprojectdays", value: 0, label: "数学竞赛今日开幕" },
                            { path: "V.mathschance", value: 100, label: "数学竞赛胜率" },
                            { path: "V.mathsinfo", value: 10, label: "解题灵感储备" },
                            { path: "V.mathsstim", value: 3, label: "随身兴奋剂数量" },
                            { path: "V.mathsstimused", value: 0, label: "兴奋剂使用次数" },
                            { path: "V.mathsstimbought", value: 1, label: "已解锁兴奋剂渠道" },
                            { path: "V.mathslibraryknown", value: 1, label: "图书馆竞争者线索" },
                        ],
                        summaryLabel: "数学竞赛胜率拉满 100% 并备齐灵感与兴奋剂",
                    },
                },
            ],
        },
        {
            id: "yl_d08_maths_competition_attend_trigger",
            domainId: DOMAIN_ID,
            title: "数学竞赛直达：市政厅决赛夺冠（Maths Competition）",
            description: "联动剧情事件启动器进入克里夫街市政厅数学竞赛（沙盒试玩），赢下竞赛获得「Maths Competition Winner」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["数学竞赛", "市政厅", "Maths Competition Winner", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:maths-competition-intro",
                        mode: "sandbox",
                        label: "克里夫街数学竞赛决赛",
                    },
                },
            ],
        },
        {
            id: "yl_d08_english_play_100pct_prep",
            domainId: DOMAIN_ID,
            title: "英语话剧全员满排练与满好评前置（Rich Hearts）",
            description: "开启英语话剧今日首演状态，将排练准备度与观众好评均拉满 100，并配齐主角与凯拉尔、悉尼的完整角色与排练进度。",
            kind: "action",
            executionKind: "instant",
            tags: ["英语话剧", "舞台剧", "凯拉尔", "悉尼", "Rich Hearts", "校际项目", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.englishPlay", value: "ongoing", label: "英语话剧进行中" },
                            { path: "V.englishPlayDays", value: 0, label: "话剧今晚首演" },
                            { path: "V.englishPlayReadiness", value: 100, label: "台词排练准备度" },
                            { path: "V.englishPlayApproval", value: 100, label: "演出观众好评度" },
                            { path: "V.englishPlayRoles.Player", value: "Cass", label: "玩家出演角色 (Cass)" },
                            { path: "V.englishPlayRoles.Kylar", value: "Taylor", label: "凯拉尔角色 (Taylor)" },
                            { path: "V.englishPlayRoles.Sydney", value: "Sterling", label: "悉尼角色 (Sterling)" },
                            { path: "V.englishPlayRoles.KylarKnown", value: true, label: "已知凯拉尔角色" },
                            { path: "V.englishPlayRoles.KylarCount", value: 5, label: "与凯拉尔合排次数" },
                            { path: "V.englishPlayRoles.SydneyKnown", value: true, label: "已知悉尼角色" },
                            { path: "V.englishPlayRoles.SydneyCount", value: 5, label: "与悉尼合排次数" },
                        ],
                        summaryLabel: "英语话剧排练度与好评拉满 100 并配齐三人角色",
                    },
                },
            ],
        },
        {
            id: "yl_d08_english_play_attend_trigger",
            domainId: DOMAIN_ID,
            title: "英语话剧直达：市政厅正式公演（Rich Hearts）",
            description: "联动剧情事件启动器进入克里夫街市政厅英语舞台剧首演（沙盒试玩），完美谢幕获「Rich Hearts」成就与大量校园声望（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["英语话剧", "舞台剧", "市政厅", "Rich Hearts", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:english-play-attend",
                        mode: "sandbox",
                        label: "英语舞台剧市政厅正式演出",
                    },
                },
            ],
        },
        {
            id: "yl_d08_library_books_and_forbidden_prep",
            domainId: DOMAIN_ID,
            title: "图书馆借还清零、双禁书阅读前置与祭坛书页进度",
            description: "清零校园图书馆借还逾期与失窃记录、拉满英语阅读门槛、配置双禁书返回出口，并将凯拉尔祭坛图书馆调查进度推至 100%。",
            kind: "action",
            executionKind: "instant",
            tags: ["图书馆", "禁书", "Olive", "Scarlet", "悉尼", "凯拉尔祭坛"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.studyBooks.rented", value: "none", label: "当前借书状态" },
                            { path: "V.studyBooks.stolen", value: "none", label: "当前窃书状态" },
                            { path: "V.book_rent_timer", value: 14, label: "借书宽限天数" },
                            { path: "V.bookOverdue", value: 0, label: "逾期标记清零" },
                            { path: "V.english", value: 1000, label: "英语阅读能力" },
                            { path: "V.englishtrait", value: 4, label: "英语特质 Lv.4" },
                            { path: "V.scarletExitPassage", value: "School Library", label: "绯红禁书返回出口" },
                            { path: "V.oliveExitPassage", value: "School Library", label: "橄榄禁书返回出口" },
                            { path: "V.kylar_manor_secret", value: 3, label: "凯拉尔庄园密室阶段" },
                            { path: "V.kylar_sleep_abduction", value: 1, label: "凯拉尔绑架事件记录" },
                            { path: "V.kylar_altar_library", value: 100, label: "图书馆祭坛调查度" },
                        ],
                        summaryLabel: "重置图书馆借还状态并备妥双禁书与祭坛调查前置",
                    },
                },
            ],
        },
        {
            id: "yl_d08_library_overdue_book_criminal_prep",
            domainId: DOMAIN_ID,
            title: "逾期还书触发前置：悉尼「Book Criminal」标记（A Crime Most Foul）",
            description: "将已借科学教材设为逾期 3 天（$book_rent_timer = -3），前往图书馆向悉尼归还即可被写上额头「Book Criminal >:(」随后纹身达成成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["图书馆", "逾期", "悉尼", "A Crime Most Foul", "Book Criminal", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.studyBooks.rented", value: "science", label: "已借科学教材" },
                            { path: "V.studyBooks.stolen", value: "none", label: "无窃书状态" },
                            { path: "V.book_rent_timer", value: -3, label: "借书已逾期 3 天" },
                            { path: "V.bookOverdue", value: 1, label: "逾期惩罚激活" },
                        ],
                        summaryLabel: "将图书馆借书置为逾期 3 天以触发悉尼「Book Criminal」标记",
                    },
                },
            ],
        },
        {
            id: "yl_d08_library_scarlet_book_trigger",
            domainId: DOMAIN_ID,
            title: "禁书线 ①：直达绯红禁书《Raul and Janet》（ScarletBook1）",
            description: "联动剧情事件启动器直接翻开校园图书馆绯红禁书《Raul and Janet》进入沉浸剧目（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["图书馆", "禁书", "Scarlet", "Raul and Janet", "绯红禁书"],
            recommended: false,
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.scarletExitPassage", value: "School Library", label: "绯红禁书出口" },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:scarletbook1",
                        mode: "live",
                        label: "绯红禁书《Raul and Janet》",
                    },
                },
            ],
        },
        {
            id: "yl_d08_library_olive_book_trigger",
            domainId: DOMAIN_ID,
            title: "禁书线 ②：直达橄榄绿禁书《Pinch》（Olive Book 1）",
            description: "联动剧情事件启动器直接翻开校园图书馆橄榄绿禁书《Pinch》进入专属剧目（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["图书馆", "禁书", "Olive", "Pinch", "橄榄绿禁书"],
            recommended: false,
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.oliveExitPassage", value: "School Library", label: "橄榄禁书出口" },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:olive-book-1",
                        mode: "live",
                        label: "橄榄绿禁书《Pinch》",
                    },
                },
            ],
        },
        {
            id: "yl_d08_library_kylar_sancta_vexatio_trigger",
            domainId: DOMAIN_ID,
            title: "祭坛秘录暗线：播放凯拉尔父母录像带（成就 Sancta Vexatio）",
            description: "联动剧情事件启动器播放圣殿与图书馆线索汇集的凯拉尔父母秘密录像带（沙盒试玩），揭露黑袍身影解锁「Sancta Vexatio」（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["图书馆", "圣殿", "凯拉尔", "录像带", "Sancta Vexatio", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:manor-tape",
                        mode: "sandbox",
                        label: "播放凯拉尔父母秘密录像带",
                    },
                },
            ],
        },

        // ============================================================
        // D. 圣殿体系（阶位/恩典/纯洁与苦痛试炼/贞洁检查与津贴/忏悔室主教真相/
        //    0.5.13 抄经室/双仪式/花园宿舍走廊对练/天使堕天使恶魔/汤厨房/海岛长矛）
        // ============================================================
        {
            id: "yl_d08_temple_initiate_and_monk_advancement",
            domainId: DOMAIN_ID,
            title: "圣殿修士阶位满恩典晋升（Monk / 恩典 100 / 花园宿舍 100）",
            description: "直接晋升圣殿正式修士/修女（$temple_rank = \"monk\"），恩典拉满 100、花园与宿舍整洁度 100%、解锁圣殿衣柜与隐廊双武器对练进度。",
            kind: "action",
            executionKind: "instant",
            tags: ["圣殿", "阶位", "修士", "恩典", "花园", "宿舍", "隐廊", "对练"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "圣殿阶位 (Monk)" },
                            { path: "V.grace", value: 100, label: "圣殿恩典值" },
                            { path: "V.temple_initiate_days", value: 14, label: "见习在籍天数" },
                            { path: "V.temple_monk_days", value: 14, label: "修士在籍天数" },
                            { path: "V.temple_garden", value: 100, label: "圣殿花园整洁度" },
                            { path: "V.temple_quarters", value: 100, label: "圣殿宿舍整洁度" },
                            { path: "V.temple_harassed", value: 0, label: "清除骚扰标记" },
                            { path: "V.temple_chastity_timer", value: 30, label: "贞洁检查周期" },
                            { path: "V.temple_event", value: 1, label: "圣殿日常事件开启" },
                            { path: "V.temple_vigil_asked", value: 1, label: "已了解苦痛试炼" },
                            { path: "V.player.virginity.temple", value: true, label: "圣殿誓言贞洁" },
                            { path: "V.wardrobes.temple.unlocked", value: true, label: "圣殿宿舍衣柜解锁" },
                            { path: "V.temple_cloister_progress", value: 1, label: "修道院隐廊探索已解锁" },
                            { path: "V.temple_weapon", value: "baton", label: "圣殿武器 (短棍)" },
                            { path: "V.temple_spar", value: 0, label: "清除今日对练冷却" },
                            { path: "V.temple_spar_baton", value: 5, label: "短棍对练阶段" },
                            { path: "V.temple_spar_whip", value: 5, label: "长鞭对练阶段" },
                        ],
                        summaryLabel: "晋升圣殿修士满恩典 100、花园宿舍 100% 并解锁衣柜与对练",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_chastity_exam_and_allowance_ready",
            domainId: DOMAIN_ID,
            title: "圣殿贞洁检查与满额津贴就绪（下次进殿领 £4,000）",
            description: "将贞洁检查计时归零（$temple_chastity_timer = 0）、保持满纯洁 1000 与圣殿誓言完整、恩典 100，进入圣殿主厅即触发满分贞洁检查并领取 £4,000 津贴。",
            kind: "action",
            executionKind: "instant",
            tags: ["圣殿", "贞洁检查", "津贴", "恩典", "纯洁", "誓言"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "圣殿阶位" },
                            { path: "V.grace", value: 100, label: "满额恩典 (100)" },
                            { path: "V.temple_chastity_timer", value: 0, label: "贞洁检查立即到期" },
                            { path: "V.player.virginity.temple", value: true, label: "圣殿誓言完整" },
                            { path: "V.purity", value: 1000, label: "纯洁度拉满" },
                        ],
                        summaryLabel: "备妥满分圣殿贞洁检查与 £4,000 满额津贴",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_trial_of_purity_trigger",
            domainId: DOMAIN_ID,
            title: "纯洁试炼直达：面见约旦开启踏火纯洁试炼（Trial of Purity）",
            description: "备妥待见习资格、满纯洁与满意志后直达约旦面前，可一键开启踏火纯洁试炼成为圣殿见习生（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "纯洁试炼", "踏火", "约旦", "见习生", "Trial of Purity"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "prospective", label: "待见习资格" },
                            { path: "V.purity", value: 1000, label: "纯洁度 1000" },
                            { path: "V.willpower", value: 1000, label: "意志力 1000" },
                            { path: "V.pain", value: 0, label: "疼痛归零" },
                        ],
                        summaryLabel: "备妥踏火纯洁试炼前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Temple Jordan",
                        label: "圣殿约旦（开启纯洁试炼）",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_trial_of_anguish_trigger",
            domainId: DOMAIN_ID,
            title: "苦痛试炼直达：20:00 守夜试炼晋升修士（成就 Defy the Night）",
            description: "备妥满恩典 100、满意志、零疲劳并拨至 20:00 后向约旦开启守夜苦痛试炼（周日 20:00 可立即进入），通关获「Defy the Night」（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "苦痛试炼", "守夜", "约旦", "Defy the Night", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "initiate", label: "见习生阶位" },
                            { path: "V.grace", value: 100, label: "满额恩典 100" },
                            { path: "V.temple_vigil_asked", value: 1, label: "已询问守夜试炼" },
                            { path: "V.weekly.templeVigil", value: false, label: "清除本周试炼冷却" },
                            { path: "V.tiredness", value: 0, label: "精力充沛" },
                            { path: "V.willpower", value: 1000, label: "意志力拉满" },
                        ],
                        summaryLabel: "备妥圣殿苦痛试炼满状态前置",
                    },
                },
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 20, minute: 0, label: "调至 20:00 守夜试炼时刻" },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Temple Vigil Inquire",
                        label: "向约旦开启守夜苦痛试炼",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_bishop_confession_truth_trigger",
            domainId: DOMAIN_ID,
            title: "忏悔室主教真相直达：面见主教揭晓真相（成就 Withering Truth）",
            description: "备妥修士阶位与 12 次听忏经历后直接步入告解师密室面见主教，追问身份即可解锁「Withering Truth」与主教告解师装束（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "忏悔室", "主教", "真相", "Withering Truth", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "修士阶位" },
                            { path: "V.grace", value: 100, label: "满额恩典" },
                            { path: "V.confessionsTaken", value: 12, label: "累计听忏次数" },
                            { path: "V.daily.confessed", value: 0, label: "清除今日忏悔冷却" },
                            { path: "V.sydneySeen", value: [], label: "悉尼历史记录初始化" },
                        ],
                        summaryLabel: "备妥圣殿忏悔室听忏与主教密会前置",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Temple Confessor Intro",
                        label: "忏悔室深处：面见圣殿主教",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_scriptorium_calligrapher_max",
            domainId: DOMAIN_ID,
            title: "0.5.13 圣殿抄经室与书法家特质全解锁（Nothing Copied）",
            description: "彻底解锁 0.5.13 新增圣殿抄经室（$temple_scriptorium_known = 2）、将抄经进度推至 11 级获取「Temple Calligrapher」特质并拉满手技与祭坛书页线索。",
            kind: "action",
            executionKind: "instant",
            tags: ["圣殿", "抄经室", "0.5.13", "书法", "特质", "Nothing Copied", "成就"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "修士阶位" },
                            { path: "V.temple_scriptorium_known", value: 2, label: "抄经室完全解锁" },
                            { path: "V.temple_calligraphy", value: 11, label: "圣殿书法家特质达成 (11)" },
                            { path: "V.daily.temple_calligraphy", value: 0, label: "清除今日抄经冷却" },
                            { path: "V.handskill", value: 1000, label: "手技拉满 (1000)" },
                            { path: "V.oralskill", value: 1000, label: "口技辅助润笔 (1000)" },
                        ],
                        summaryLabel: "解锁 0.5.13 圣殿抄经室并达成圣殿书法家特质",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.kylar_altar_research",
                        items: ["library", "temple"],
                        label: "记录图书馆与圣殿抄经室祭坛失落书页",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_scriptorium_visit_trigger",
            domainId: DOMAIN_ID,
            title: "0.5.13 圣殿抄经室直达：书卷研习与进阶抄经（Scriptorium）",
            description: "联动剧情事件启动器进入 0.5.13 圣殿抄经室（沙盒试玩），可体验书法练习、高难抄经与失落书页事件（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "抄经室", "0.5.13", "书法", "Nothing Copied"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:temple-scriptorium",
                        mode: "sandbox",
                        label: "0.5.13 圣殿抄经室",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_dual_rites_spear_and_divine_prep",
            domainId: DOMAIN_ID,
            title: "圣殿双仪式、天使/堕天使/恶魔弥撒与海岛长矛任务整备",
            description: "备齐悉尼圣殿誓约、约旦海岛圣枪长矛任务（$temple_spear_mission = 1）、主教真相标记、墙洞暗道与清除今日弥撒/祷告冷却，同步提升约旦与悉尼好感。",
            kind: "action",
            executionKind: "instant",
            tags: ["圣殿", "双仪式", "悉尼", "约旦", "海岛长矛", "天使", "堕天使", "恶魔"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "圣殿修士阶位" },
                            { path: "V.grace", value: 100, label: "满额恩典" },
                            { path: "V.temple_garden", value: 100, label: "圣殿花园 100%" },
                            { path: "V.temple_quarters", value: 100, label: "圣殿宿舍 100%" },
                            { path: "V.templePromised", value: "Sydney", label: "悉尼圣殿誓约" },
                            { path: "V.temple_spear_mission", value: 1, label: "海岛长矛圣物任务激活" },
                            { path: "V.temple_confessor_intro", value: true, label: "已揭晓主教真相" },
                            { path: "V.temple_arcade_known", value: 1, label: "圣殿赎罪墙洞解锁" },
                            { path: "V.daily.massAttended", value: 0, label: "清除今日弥撒冷却" },
                            { path: "V.daily.templePray", value: 0, label: "清除今日祷告冷却" },
                        ],
                        summaryLabel: "备妥圣殿双仪式、海岛长矛任务与弥撒祷告前置",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Jordan",
                        stats: { init: 1, love: 50 },
                        label: "约旦 (Jordan) 初识与高好感",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Sydney",
                        stats: { init: 1, love: 100, purity: 100 },
                        label: "悉尼 (Sydney) 圣殿高好感与纯洁",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_sydney_pure_rite_trigger",
            domainId: DOMAIN_ID,
            title: "圣殿双仪式 ①：悉尼纯洁守誓与订婚仪式",
            description: "联动剧情事件启动器进入悉尼圣殿纯洁路线仪式，见证圣殿订婚守誓评估（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "双仪式", "悉尼", "纯洁仪式", "誓约"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sydney-temple-pure",
                        mode: "live",
                        label: "悉尼圣殿纯洁守誓仪式",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_sydney_corrupt_rite_trigger",
            domainId: DOMAIN_ID,
            title: "圣殿双仪式 ②：悉尼堕落破誓与夜潜秘室仪式",
            description: "联动剧情事件启动器以沙盒试玩进入悉尼圣殿堕落破誓仪式与夜潜秘室（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "双仪式", "悉尼", "堕落仪式", "破誓"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:sydney-temple-corrupt",
                        mode: "sandbox",
                        label: "悉尼圣殿堕落破誓仪式",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_divine_tf_trigger",
            domainId: DOMAIN_ID,
            title: "圣殿转化互动：天使/堕天使/恶魔圣殿专属遭遇（池内点播）",
            description: "联动剧情事件启动器池内点播圣殿转化专属事件（天使赐福/堕天使避让/恶魔驱魔，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "天使", "堕天使", "恶魔", "池内点播", "赐福"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventstemple:divine-tf-event",
                        mode: "live",
                        label: "圣殿天使/堕天使/恶魔转化遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_chastity_service_trigger",
            domainId: DOMAIN_ID,
            title: "圣殿贞操带服务直达：佩戴 / 解除 / 护盾改装",
            description: "联动剧情事件启动器以沙盒试玩进入圣殿贞洁与贞操带服务菜单（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "贞操带", "贞洁", "约旦"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:chastity:passage:temple-chastity",
                        mode: "sandbox",
                        label: "圣殿贞洁与贞操带服务",
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_wall_hole_arcade_trigger",
            domainId: DOMAIN_ID,
            title: "圣殿赎罪暗道：墙洞净化仪式直达（Hole in wall）",
            description: "复刻官方调试入口 Hole in wall，解锁暗道标记并直达圣殿墙洞净化仪式（Temple Arcade 2，触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "墙洞", "赎罪", "Hole in wall", "Temple Arcade"],
            recommended: false,
            steps: [
                {
                    blockId: "set_var",
                    params: { path: "V.temple_arcade_known", value: 1, label: "圣殿赎罪暗道解锁" },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Temple Arcade 2",
                        label: "圣殿墙洞净化仪式",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_cloister_and_sparring_visit",
            domainId: DOMAIN_ID,
            title: "圣殿禁区直达：修道院隐廊、地下花园与双武器对练室",
            description: "备妥修士权限与隐廊探索进度后直达修道院隐廊（Temple Cloister），可一键往返对练室、地下花园、宿舍与祷告秘室（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "修道院隐廊", "对练", "花园", "宿舍", "祷告室"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.temple_rank", value: "monk", label: "修士阶位" },
                            { path: "V.temple_cloister_progress", value: 1, label: "隐廊探索已解锁" },
                            { path: "V.temple_weapon", value: "baton", label: "圣殿武器 (短棍)" },
                            { path: "V.temple_spar", value: 0, label: "重置今日对练冷却" },
                        ],
                        summaryLabel: "备妥修道院隐廊与对练室权限",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Temple Cloister",
                        label: "圣殿修道院隐廊与对练室",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },
        {
            id: "yl_d08_temple_soup_kitchen_volunteer_visit",
            domainId: DOMAIN_ID,
            title: "周六汤厨房义工直达：圣殿施粥处与隐藏食谱（Soup Kitchen）",
            description: "解锁圣殿施粥处（$soup_kitchen_known = 1）并清除月度冷却后直达汤厨房大厅，可志愿帮工、触发里弗数学辅导与隐藏食谱（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣殿", "汤厨房", "施粥处", "周六义工", "里弗", "食谱"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.soup_kitchen_known", value: 1, label: "汤厨房已发现" },
                            { path: "V.soup_kitchen_init", value: 1, label: "汤厨房已初访" },
                            { path: "V.soupKitchen", value: "none", label: "重置今日施粥状态" },
                            { path: "V.monthly.soupKitchen", value: false, label: "清除月度冷却" },
                        ],
                        summaryLabel: "解锁圣殿周六汤厨房并重置帮工冷却",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Soup Kitchen",
                        label: "圣殿周六汤厨房义工大厅",
                        preSetup: { location: { location: "temple", outside: 0 } },
                    },
                },
            ],
        },

        // ============================================================
        // E. 多瑙河街邪教庄园石碑调查线与豪宅潜行
        // ============================================================
        {
            id: "yl_d08_danube_cult_investigation_prep",
            domainId: DOMAIN_ID,
            title: "多瑙河街邪教庄园调查前置（约旦密令 + 查理舞者潜入）",
            description: "开启查理舞台舞者兼职与约旦多瑙河庄园失踪案密令（$jordan_ritual_dance = 1），拉满舞蹈与诡术技能并清除本周演出冷却。",
            kind: "action",
            executionKind: "instant",
            tags: ["多瑙河街", "邪教", "石碑", "庄园调查", "约旦", "Breaking the Stone"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.danceStudio.intro", value: true, label: "舞蹈工作室已解锁" },
                            { path: "V.danceStudio.jobOffered", value: true, label: "查理舞台外派已开放" },
                            { path: "V.jordan_ritual_dance", value: 1, label: "约旦邪教庄园调查密令" },
                            { path: "V.weekly.danceJob", value: "none", label: "清除本周舞者演出冷却" },
                            { path: "V.danube_housekeeping", value: 1, label: "多瑙河豪宅兼职认知" },
                            { path: "V.danceskill", value: 1000, label: "舞蹈技能拉满" },
                            { path: "V.skulduggery", value: 1000, label: "诡术潜行技能拉满" },
                        ],
                        summaryLabel: "激活多瑙河街邪教庄园调查密令与舞者潜入前置",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Jordan",
                        stats: { init: 1, love: 30 },
                        label: "约旦 (Jordan) 调查委托人就绪",
                    },
                },
            ],
        },
        {
            id: "yl_d08_danube_cult_monolith_passage_trigger",
            domainId: DOMAIN_ID,
            title: "多瑙河街邪教石碑直达：挂毯密道揭露地下仪式（Breaking the Stone）",
            description: "联动剧情事件启动器精准池内点播多瑙河庄园挂毯暗门，深入地下石碑解救祭品并解锁「Breaking the Stone」成就（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多瑙河街", "邪教", "石碑", "密道", "Breaking the Stone", "成就", "池内点播"],
            recommended: true,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:dance-job-stage-explore-2:dance-explore-passage",
                        mode: "live",
                        label: "多瑙河庄园挂毯密道与邪教石碑仪式",
                    },
                },
            ],
        },
        {
            id: "yl_d08_danube_manor_sneak_and_meal_trigger",
            domainId: DOMAIN_ID,
            title: "多瑙河街豪宅潜行与暗宴调查（Danube House Sneak）",
            description: "联动剧情事件启动器以沙盒试玩潜入多瑙河街富人豪宅，探索窃盗、保险箱与隐秘贵族宴会（触发场景）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["多瑙河街", "豪宅", "潜行", "暗宴", "家教", "Danube"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:danube-house-sneak",
                        mode: "sandbox",
                        label: "多瑙河街豪宅潜行调查",
                    },
                },
            ],
        },

        // ============================================================
        // F. 状态监控预设 (State Watchers — 9 Watchers)
        // ============================================================
        {
            id: "yl_d08_watcher_school_cool",
            domainId: DOMAIN_ID,
            title: "校园人气监控（$cool / 400）",
            description: "钉选侧边栏实时查看校园人气值，随时把握 Social Butterfly（400）与 Unsocial Moth（<=2）阈值。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "校园", "人气", "Social Butterfly"],
            recommended: true,
            metric: { metricId: "rep_school", params: { stat: "cool" } },
        },
        {
            id: "yl_d08_watcher_school_delinquency",
            domainId: DOMAIN_ID,
            title: "校园违纪度监控（$delinquency / 1000）",
            description: "实时监控校园违纪度，预防留堂处罚、科学课强制暴露与 Teacher's Nightmare 临界值。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "校园", "违纪", "风纪"],
            recommended: false,
            metric: { metricId: "rep_school", params: { stat: "delinquency" } },
        },
        {
            id: "yl_d08_watcher_school_detention",
            domainId: DOMAIN_ID,
            title: "校园留堂值监控（$detention）",
            description: "实时观察当前累积的放学留堂数值，避免不知情时被莱顿叫入校长室体罚。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "校园", "留堂", "莱顿"],
            recommended: false,
            metric: { metricId: "rep_school", params: { stat: "detention" } },
        },
        {
            id: "yl_d08_watcher_science_fair_days",
            domainId: DOMAIN_ID,
            title: "科学展倒计时天数监控（$scienceprojectdays）",
            description: "实时追踪距离克里夫街科学展（09:00-18:00）的剩余天数，避免错过三大课题参展。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "科学展", "倒计时", "校际项目"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.scienceprojectdays" } },
        },
        {
            id: "yl_d08_watcher_maths_chance",
            domainId: DOMAIN_ID,
            title: "数学竞赛胜率监控（$mathschance）",
            description: "实时查看当前数学竞赛解题胜率（0–100%），便于规划图书馆研习与灵感储备。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "数学竞赛", "胜率", "校际项目"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.mathschance" } },
        },
        {
            id: "yl_d08_watcher_english_play_readiness",
            domainId: DOMAIN_ID,
            title: "英语话剧排练准备度监控（$englishPlayReadiness）",
            description: "实时追踪英语舞台剧台词排练准备度（0–100），确保首演顺利拿满 Rich Hearts 好评。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "英语话剧", "排练", "校际项目"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.englishPlayReadiness" } },
        },
        {
            id: "yl_d08_watcher_temple_grace",
            domainId: DOMAIN_ID,
            title: "圣殿恩典值监控（$grace / 100）",
            description: "实时监控圣殿恩典值，掌握苦痛试炼晋升（>=100）、海岛长矛委托与满额津贴（£4,000）门槛。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "圣殿", "恩典", "津贴"],
            recommended: true,
            metric: { metricId: "custom_path", params: { path: "V.grace" } },
        },
        {
            id: "yl_d08_watcher_temple_chastity_timer",
            domainId: DOMAIN_ID,
            title: "圣殿贞洁检查倒计时监控（$temple_chastity_timer）",
            description: "实时观察距离下次圣殿贞洁检查与津贴发放的剩余天数（<=0 表示进入圣殿即触发检查与领薪）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "圣殿", "贞洁检查", "津贴", "倒计时"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.temple_chastity_timer" } },
        },
        {
            id: "yl_d08_watcher_temple_calligraphy",
            domainId: DOMAIN_ID,
            title: "圣殿抄经书法进度监控（$temple_calligraphy / 11）",
            description: "实时观察 0.5.13 圣殿抄经室书法阶梯进度（满 11 级解锁「Temple Calligrapher」特质与 Nothing Copied）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "圣殿", "0.5.13", "抄经室", "书法"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.temple_calligraphy" } },
        },
        {
            id: "yl_d08_watcher_danube_cult_progress",
            domainId: DOMAIN_ID,
            title: "多瑙河街邪教调查进度监控（$jordan_ritual_dance）",
            description: "实时追踪多瑙河街庄园邪教调查线阶段（1=领密令 / 2=发现石碑 / 3=汇报约旦 / 4=击碎石碑完结）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "多瑙河街", "邪教", "石碑", "约旦"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.jordan_ritual_dance" } },
        },

        // ============================================================
        // G. 自动守护预设 (Auto-Guards — 4 Guards)
        // ============================================================
        {
            id: "yl_d08_guard_school_anti_detention",
            domainId: DOMAIN_ID,
            title: "校园防违纪与免留堂自动守护",
            description: "每次过场检查：当校园违纪度 >= 200 或留堂值 >= 1 时，自动清零违纪、留堂与校内霸凌计时（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "校园", "违纪", "留堂", "霸凌"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "rep_school", params: { stat: "delinquency" }, op: ">=", value: 200 },
                { metricId: "rep_school", params: { stat: "detention" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.delinquency", value: 0, label: "违纪度清零" },
                            { path: "V.detention", value: 0, label: "留堂值清零" },
                            { path: "V.bullytimer", value: 0, label: "霸凌计时清零" },
                        ],
                        summaryLabel: "自动清零校园违纪、留堂与霸凌计时",
                    },
                },
            ],
        },
        {
            id: "yl_d08_guard_school_daily_attendance",
            domainId: DOMAIN_ID,
            title: "上学日防逃课全勤自动守护",
            description: "每日检查：若科学、数学或英语存在缺课计数 >= 1，自动补齐六门课程今日出勤并清零全部缺课记录。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "校园", "防逃课", "全勤", "上学日"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.schoolLessonsMissed.science" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.schoolLessonsMissed.maths" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.schoolLessonsMissed.english" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.daily.school.attended.science", value: true, label: "补录科学出勤" },
                            { path: "V.daily.school.attended.maths", value: true, label: "补录数学出勤" },
                            { path: "V.daily.school.attended.english", value: true, label: "补录英语出勤" },
                            { path: "V.daily.school.attended.history", value: true, label: "补录历史出勤" },
                            { path: "V.daily.school.attended.swimming", value: true, label: "补录游泳出勤" },
                            { path: "V.daily.school.attended.housekeeping", value: true, label: "补录家政出勤" },
                            { path: "V.schoolLessonsMissed.science", value: 0, label: "清零科学缺课" },
                            { path: "V.schoolLessonsMissed.maths", value: 0, label: "清零数学缺课" },
                            { path: "V.schoolLessonsMissed.english", value: 0, label: "清零英语缺课" },
                            { path: "V.schoolLessonsMissed.history", value: 0, label: "清零历史缺课" },
                            { path: "V.schoolLessonsMissed.swimming", value: 0, label: "清零游泳缺课" },
                            { path: "V.schoolLessonsMissed.housekeeping", value: 0, label: "清零家政缺课" },
                        ],
                        summaryLabel: "自动补齐今日六门课程全勤并清零缺课记录",
                    },
                },
            ],
        },
        {
            id: "yl_d08_guard_school_cool_and_exam_keeper",
            domainId: DOMAIN_ID,
            title: "校园人气与期末理解度每日维护守护",
            description: "每日检查：当校园人气低于 350 或科学考前理解度低于 100 时，自动恢复满人气 400 与四科考前理解度 200。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "校园", "人气", "期末考"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "rep_school", params: { stat: "cool" }, op: "<", value: 350 },
                { metricId: "custom_path", params: { path: "V.science_exam" }, op: "<", value: 100 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.cool", value: 400, label: "恢复满校园人气" },
                            { path: "V.science_exam", value: 200, label: "科学考前理解度" },
                            { path: "V.maths_exam", value: 200, label: "数学考前理解度" },
                            { path: "V.english_exam", value: 200, label: "英语考前理解度" },
                            { path: "V.history_exam", value: 200, label: "历史考前理解度" },
                        ],
                        summaryLabel: "每日自动维持满校园人气与四科考前理解度",
                    },
                },
            ],
        },
        {
            id: "yl_d08_guard_temple_grace_and_grounds_keeper",
            domainId: DOMAIN_ID,
            title: "圣殿恩典与花园宿舍洁净自动守护",
            description: "每次过场检查：当圣殿恩典值低于 80 或存在圣殿骚扰标记（>= 1）时，自动补满恩典 100 并维持花园与宿舍 100% 整洁。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "圣殿", "恩典", "花园", "宿舍"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.grace" }, op: "<", value: 80 },
                { metricId: "custom_path", params: { path: "V.temple_harassed" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.grace", value: 100, label: "补满圣殿恩典" },
                            { path: "V.temple_harassed", value: 0, label: "清除圣殿骚扰" },
                            { path: "V.temple_garden", value: 100, label: "花园整洁度 100%" },
                            { path: "V.temple_quarters", value: 100, label: "宿舍整洁度 100%" },
                        ],
                        summaryLabel: "自动补满圣殿恩典 100 并维持花园与宿舍整洁",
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
