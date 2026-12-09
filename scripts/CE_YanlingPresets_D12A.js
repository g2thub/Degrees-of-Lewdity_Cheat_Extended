/**
 * Domain D12A Deep Gameplay Presets for the Yanling (言灵) Preset Library.
 * Domain 12A: 季节天气、血月、三大节日与湖面滑冰
 *
 * Verified verbatim against Degrees of Lewdity 0.5.13.8 source:
 * - 03-JavaScript/time.js, 03-JavaScript/time-macros.js, base-system/datetime-text.twee, base-system/questmarkers.js
 * - 03-JavaScript/weather/01-setup/* & 02-main/* (Weather, Temperature, BodyTemperature, FogGeneration, Overcast)
 * - base-system/weather/passout-scenes.twee, flavour-text-generators/seasonal-events.twee
 * - overworld-forest/loc-lake/skating.twee & underwater.twee (Lake Skate, Lake Underwater Ice, Under the Ice)
 * - overworld-town/loc-alley/park.twee & overworld-plains/loc-moor/events.twee (0.5.13 Park Pumpkin & Pumpkin Master)
 * - overworld-town/loc-park/robin.twee (Robin winter hot chocolate stand & Flurry)
 * - overworld-town/special-{robin,whitney,kylar}/halloween.twee, loc-cabin/halloween.twee, loc-wolfpack/halloween.twee
 * - overworld-town/loc-home/{main,christmas}.twee, loc-cabin/christmas.twee, special-kylar/christmas.twee (A Festive Home)
 * - overworld-town/special-avery/valentines.twee, loc-cabin/valentines.twee (Most Exclusive, Be My Valentine)
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") registerInBrowser(root, api);

    function registerInBrowser(target, domainApi) {
        const tryRegister = () => {
            const presetsApi = target?.setup?.CEYanlingPresets;
            if (!presetsApi || typeof presetsApi.registerDomain !== "function") return false;
            presetsApi.registerDomain(domainApi.domainId, domainApi.presets);
            return true;
        };
        if (tryRegister() || !target.document || typeof target.jQuery !== "function") return;
        const eventKey = ":storyready.CEYanlingPresets_D12A";
        const onReady = () => {
            if (!tryRegister()) return;
            target.jQuery(target.document).off(eventKey, onReady);
        };
        target.jQuery(target.document).off(eventKey).on(eventKey, onReady);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D12A";

    // Canonical Weather.FogGeneration keypoint spans (02-fog-generation.js interpolateFog)
    const FOG_CLEAR_KEYPOINTS = Object.freeze([
        Object.freeze({ timestamp: 0, fogGoal: 0, allDayFog: false, fogIncreaseAllowed: false, weatherId: 0 }),
        Object.freeze({ timestamp: 4102444800, fogGoal: 0, allDayFog: false, fogIncreaseAllowed: false, weatherId: 0 }),
    ]);

    const FOG_HEAVY_KEYPOINTS = Object.freeze([
        Object.freeze({ timestamp: 0, fogGoal: 1, allDayFog: true, fogIncreaseAllowed: true, weatherId: 2 }),
        Object.freeze({ timestamp: 4102444800, fogGoal: 1, allDayFog: true, fogIncreaseAllowed: true, weatherId: 2 }),
    ]);

    // Canonical V.avery_valentines schema verbatim from 03-JavaScript/time.js lines 2042-2060
    function buildAveryValentinesAssignments() {
        return [
            { path: "V.avery_valentines.intro", value: true, label: "艾弗里情人节引入" },
            { path: "V.avery_valentines.invite", value: true, label: "艾弗里情人节邀约" },
            { path: "V.avery_valentines.ready", value: true, label: "艾弗里情人节就绪" },
            { path: "V.avery_valentines.done", value: false, label: "未完成约会标记" },
            { path: "V.avery_valentines.reservations", value: false, label: "餐厅预订对话标记" },
            { path: "V.avery_valentines.chocolate", value: false, label: "情人节巧克力待赠送" },
            { path: "V.avery_valentines.chocolate_asked", value: false, label: "巧克力询问标记" },
            { path: "V.avery_valentines.opinion", value: "none", label: "约会评价重置" },
            { path: "V.avery_valentines.confess", value: false, label: "告白状态重置" },
            { path: "V.avery_valentines.food", value: "none", label: "菜品选择重置" },
            { path: "V.avery_valentines.soften", value: false, label: "态度缓和标记" },
            { path: "V.avery_valentines.talk", value: false, label: "餐桌对话标记" },
            { path: "V.avery_valentines.talk_count", value: 0, label: "对话次数重置" },
            { path: "V.avery_valentines.sex", value: "none", label: "亲密分支重置" },
            { path: "V.avery_valentines.end", value: "none", label: "结局分支重置" },
            { path: "V.avery_valentines.end_talk", value: false, label: "尾声对话标记" },
            { path: "V.avery_valentines.missed_approach", value: false, label: "爽约标记清除" },
        ];
    }

    const presets = [
        // ============================================================
        // 1. 时间推进与昼夜时段捷径 (Time Shortcuts & Day/Night)
        // ============================================================
        {
            id: "yl_d12a_time_advance_15m",
            domainId: DOMAIN_ID,
            title: "快进 15 分钟（精细时间推进）",
            description: "向前推进 15 分钟时间戳，适合微调商店营业与任务刷新节点，支持复制后改为 1 分钟 / 20 分钟等任意步长，并支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["时间", "快进", "15分钟", "日程", "微调"],
            recommended: false,
            steps: [
                { blockId: "time_advance", params: { hours: 0, minutes: 15 } },
            ],
        },
        {
            id: "yl_d12a_time_advance_3h",
            domainId: DOMAIN_ID,
            title: "快进 3 小时（跨时段推进）",
            description: "向前推进 3 小时游戏时间，便于快速跨越上午、午后与傍晚的限时事件窗口（复制可微调为 1/6/12/18 小时）。",
            kind: "action",
            executionKind: "instant",
            tags: ["时间", "快进", "3小时", "限时任务", "日程"],
            recommended: false,
            steps: [
                { blockId: "time_advance", params: { hours: 3, minutes: 0 } },
            ],
        },
        {
            id: "yl_d12a_time_advance_24h_rested",
            domainId: DOMAIN_ID,
            title: "快进 24 小时并清零疲劳",
            description: "对照 DoL 调试菜单「Pass 24 hours」机制，向前推进一整天（24 小时）并同步清零角色疲劳（$tiredness = 0）。",
            kind: "action",
            executionKind: "instant",
            tags: ["时间", "快进", "24小时", "跨天", "疲劳"],
            recommended: false,
            steps: [
                { blockId: "time_advance", params: { hours: 24, minutes: 0 } },
                { blockId: "core_set_stat", params: { stat: "tiredness", mode: "set", value: 0 } },
            ],
        },
        {
            id: "yl_d12a_time_set_daytime",
            domainId: DOMAIN_ID,
            title: "切换至白昼晨间（08:00）",
            description: "直接将当日时钟设定为 08:00 并同步 $daystate = day，便于进入校园、商店与日间节日活动。",
            kind: "action",
            executionKind: "instant",
            tags: ["时间", "白天", "时钟", "晨间", "08:00"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 8, minute: 0 } },
                { blockId: "set_var", params: { path: "V.daystate", value: "day", label: "昼夜时段", valueLabel: "白天 (day)" } },
            ],
        },
        {
            id: "yl_d12a_time_set_night",
            domainId: DOMAIN_ID,
            title: "切换至深夜时段（22:00）",
            description: "直接将当日时钟设定为 22:00 并同步 $daystate = night，便于触发夜晚、血月与万圣夜专属事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["时间", "夜晚", "深夜", "时钟", "22:00"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 22, minute: 0 } },
                { blockId: "set_var", params: { path: "V.daystate", value: "night", label: "昼夜时段", valueLabel: "夜晚 (night)" } },
            ],
        },

        // ============================================================
        // 2. 四季切换、天气、雾气与体温控制 (Seasons, Weather, Fog & Temp)
        // ============================================================
        {
            id: "yl_d12a_season_spring",
            domainId: DOMAIN_ID,
            title: "切换至春季（3 月 15 日晴朗融雪）",
            description: "将游戏历法切至春季（3 月 15 日 10:00）并放晴，同时清空地面积雪与湖面/喷泉结冰，即时生效且支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["季节", "春季", "日期", "融雪", "天气"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 3, day: 15, hour: 10, minute: 0, weather: "clear", label: "切至春季 3 月 15 日 10:00 · 晴朗" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.snow", value: 0, label: "地面积雪", valueLabel: "0 mm" },
                            { path: "V.weatherObj.ice.lake", value: 0, label: "湖面冰层", valueLabel: "0 mm" },
                            { path: "V.weatherObj.ice.fountain", value: 0, label: "喷泉冰层", valueLabel: "0 mm" },
                        ],
                        summaryLabel: "清空冬季积雪与湖面结冰",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_season_summer",
            domainId: DOMAIN_ID,
            title: "切换至盛夏（7 月 15 日晴热）",
            description: "将游戏历法切至夏季（7 月 15 日 13:00）晴天，清空积雪冰层，适合海滩日光浴、夏季打工与盛夏氛围事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["季节", "夏季", "盛夏", "日期", "海滩"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 7, day: 15, hour: 13, minute: 0, weather: "clear", label: "切至盛夏 7 月 15 日 13:00 · 晴朗" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.snow", value: 0, label: "地面积雪", valueLabel: "0 mm" },
                            { path: "V.weatherObj.ice.lake", value: 0, label: "湖面冰层", valueLabel: "0 mm" },
                            { path: "V.weatherObj.ice.fountain", value: 0, label: "喷泉冰层", valueLabel: "0 mm" },
                        ],
                        summaryLabel: "同步盛夏无雪无冰地表状态",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_season_autumn_october",
            domainId: DOMAIN_ID,
            title: "切换至金秋十月（10 月 1 日）",
            description: "将游戏历法切至秋季十月（10 月 1 日 10:00，对应调试项 Autumn / Month is October），便于体验秋日事件与万圣月前置。",
            kind: "action",
            executionKind: "instant",
            tags: ["季节", "秋季", "十月", "日期", "万圣节前置"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 10, day: 1, hour: 10, minute: 0, weather: "lightClouds", label: "切至秋季 10 月 1 日 10:00 · 少云" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.snow", value: 0, label: "地面积雪", valueLabel: "0 mm" },
                            { path: "V.weatherObj.ice.lake", value: 0, label: "湖面冰层", valueLabel: "0 mm" },
                        ],
                        summaryLabel: "同步金秋地表无雪状态",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_season_full_winter",
            domainId: DOMAIN_ID,
            title: "切换至隆冬深雪（12 月 1 日 · 积雪结冰）",
            description: "对照 DoL 调试项 Winter / Full winter，切至 12 月 1 日降雪严寒（-10°C），并填充深雪（300mm）与可滑冰湖面厚冰（250mm）。",
            kind: "action",
            executionKind: "instant",
            tags: ["季节", "冬季", "深雪", "结冰", "严寒"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 12, day: 1, hour: 10, minute: 0, weather: "snow", label: "切至隆冬 12 月 1 日 10:00 · 降雪严寒" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.snow", value: 300, label: "地面积雪深度", valueLabel: "300 mm" },
                            { path: "V.weatherObj.ice.lake", value: 250, label: "湖面冰层厚度", valueLabel: "250 mm（可滑冰）" },
                            { path: "V.weatherObj.ice.fountain", value: 40, label: "喷泉冰层厚度", valueLabel: "40 mm" },
                        ],
                        summaryLabel: "铺设隆冬厚雪与结冰湖面",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_weather_clear_and_fog_off",
            domainId: DOMAIN_ID,
            title: "晴空万里（即时放晴 + 散雾 + 清雪）",
            description: "将室外天气切为晴朗（clear），将雾气浓度关键点归零并清除地面积雪，即时生效且支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "天气", "晴天", "散雾", "除雪"],
            recommended: true,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { weather: "clear", label: "天气切换为晴朗 (clear)" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.fogKeypoints", value: FOG_CLEAR_KEYPOINTS, label: "雾气浓度", valueLabel: "0%（晴朗无雾）" },
                            { path: "V.weatherObj.snow", value: 0, label: "地面积雪", valueLabel: "0 mm" },
                        ],
                        summaryLabel: "散除全天雾气并清除地面积雪",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_weather_rain",
            domainId: DOMAIN_ID,
            title: "室外降雨（温暖雨天 20°C）",
            description: "立即切换为降雨天气并将室外气温同步至 20°C（rain），适合触发雨天氛围事件、梅森湖畔雨泳与自动浇灌农田。",
            kind: "action",
            executionKind: "instant",
            tags: ["天气", "下雨", "降雨", "气温", "雨天"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { weather: "rain", label: "天气切换为降雨 (rain · 20°C)" },
                },
            ],
        },
        {
            id: "yl_d12a_weather_thunderstorm",
            domainId: DOMAIN_ID,
            title: "极端雷暴风雨（thunderstorm）",
            description: "立即切换为最高等级雷暴天气（thunderstorm，100% 阴云与强降水闪电），用于体验极端天气视觉与氛围事件。",
            kind: "action",
            executionKind: "instant",
            tags: ["天气", "雷暴", "暴雨", "极端天气", "闪电"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { weather: "thunderstorm", label: "天气切换为极端雷暴 (thunderstorm)" },
                },
            ],
        },
        {
            id: "yl_d12a_weather_heavy_fog",
            domainId: DOMAIN_ID,
            title: "全天浓雾弥漫（雾气浓度 100%）",
            description: "切换为阴沉多云（heavyClouds）并将 Weather.FogGeneration 雾气关键点锁定为 100% 全天浓雾。",
            kind: "action",
            executionKind: "instant",
            tags: ["天气", "雾气", "浓雾", "阴天", "环境"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { weather: "heavyClouds", label: "天气切换为阴沉多云 (heavyClouds)" },
                },
                {
                    blockId: "set_var",
                    params: {
                        path: "V.weatherObj.fogKeypoints",
                        value: FOG_HEAVY_KEYPOINTS,
                        label: "雾气浓度关键点",
                        valueLabel: "100%（全天浓雾）",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_body_temp_comfort_reset",
            domainId: DOMAIN_ID,
            title: "体感恒温校准（37°C + 防低温中暑昏迷 + 烘干）",
            description: "将角色体温精确恢复至舒适的 37°C，清除 $passout 昏迷标记与 $undertemp 低温标记，并同步烘干全身衣物。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "体温", "恒温", "防失温", "防中暑", "烘干"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "角色体感体温", valueLabel: "37°C（舒适）" },
                            { path: "V.undertemp", value: 0, label: "低温异常标记 (undertemp)", valueLabel: "0（关闭）" },
                            { path: "V.passout", value: false, label: "体温昏迷队列标记", valueLabel: "已清除" },
                        ],
                        summaryLabel: "体温校准至 37°C 并解除失温/中暑昏迷标记",
                    },
                },
                { blockId: "clothing_dry_all", params: {} },
            ],
        },
        {
            id: "yl_d12a_temperature_passout_sandbox",
            domainId: DOMAIN_ID,
            title: "极端体温昏迷事件池试玩（沙盒）",
            description: "以沙盒试玩模式安全体验 DoL 0.5.13.8 极寒失温 / 酷暑中暑昏迷事件池（passouttemperature），退出时完整还原原档。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["体温", "失温", "中暑", "昏迷", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:widget:passouttemperature",
                        mode: "sandbox",
                        label: "极寒/酷暑昏迷池容器",
                    },
                },
            ],
        },

        // ============================================================
        // 3. 血月与月相机制 (Blood Moon & Moon Phases)
        // ============================================================
        {
            id: "yl_d12a_blood_moon_activate",
            domainId: DOMAIN_ID,
            title: "即时激活血月之夜（月末 21:00 + 血月月相）",
            description: "严格按 Time.isBloodMoon() 与 Weather.bloodMoon 判定切至月末 21:00（9 月 30 日）并写入 $moonstate = evening、$moonEvent = true，使宿主全 54 处血月关联机制立即生效。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "血月", "月相", "夜晚", "超自然"],
            recommended: true,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: {
                        month: 9,
                        day: 30,
                        hour: 21,
                        minute: 0,
                        bloodmoon: true,
                        moonstate: "evening",
                        label: "切至 9 月 30 日 21:00 并激活血月之夜",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_blood_moon_deactivate",
            domainId: DOMAIN_ID,
            title: "解除血月恢复正常月相",
            description: "将日期移至月中正午（15 日 12:00）并清除 $moonstate / $moonEvent，确保 Weather.bloodMoon 即刻回归正常月相。",
            kind: "action",
            executionKind: "instant",
            tags: ["血月", "月相", "关闭血月", "恢复正常"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: {
                        day: 15,
                        hour: 12,
                        minute: 0,
                        bloodmoon: false,
                        moonstate: 0,
                        label: "切回月中正午 12:00 并解除血月状态",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_blood_moon_beach_event",
            domainId: DOMAIN_ID,
            title: "血月限定：海滩异变游客遭遇（直达）",
            description: "联动剧情事件启动器点播血月限定海滩游客遭遇事件（bloodmoonTourist1），自动补齐海滩血月时段上下文。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["血月", "海滩", "限定事件", "池内点播"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:bloodmoontouristbeach:bloodmoontourist1",
                        mode: "live",
                        label: "血月限定：海滩异变游客遭遇",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_blood_moon_avery_skyscraper",
            domainId: DOMAIN_ID,
            title: "血月限定：艾弗里摩天大楼仪式（沙盒）",
            description: "以沙盒试玩模式进入血月限定艾弗里摩天大楼顶层仪式场景（Skyscraper），安全体验完整剧情且退出还原。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["血月", "艾弗里", "摩天大楼", "仪式", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:skyscraper",
                        mode: "sandbox",
                        label: "血月 Avery 摩天大楼仪式",
                    },
                },
            ],
        },

        // ============================================================
        // 4. 冬季结冰湖面滑冰、冰下破冰逃生与罗宾雪球大战
        // ============================================================
        {
            id: "yl_d12a_lake_frozen_skating_ready",
            domainId: DOMAIN_ID,
            title: "冬日冰封湖面滑冰就绪（300mm 厚冰）",
            description: "切换至 1 月 15 日降雪严冬并把 $weatherObj.ice.lake 设为 300mm（>40mm 可行冰层阈值）且在场学生就位，使湖面立即可滑冰。",
            kind: "action",
            executionKind: "instant",
            tags: ["滑冰", "湖面", "冰湖", "冬季", "结冰"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 1, day: 15, hour: 14, minute: 0, weather: "snow", label: "切至 1 月 15 日 14:00 隆冬降雪" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.ice.lake", value: 300, label: "湖面冰层厚度", valueLabel: "300 mm（可滑冰）" },
                            { path: "V.weatherObj.snow", value: 260, label: "湖畔积雪", valueLabel: "260 mm" },
                            { path: "V.laketeenspresent", value: 1, label: "湖面学生在场标记", valueLabel: "在场 (1)" },
                        ],
                        summaryLabel: "湖面厚冰 300mm 冻结完成并开启滑冰人群",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_lake_skate_scene",
            domainId: DOMAIN_ID,
            title: "冰封湖面滑冰直达（Lake Skate）",
            description: "先冻结湖面厚冰并切换至隆冬午后，随后直接进入湖面滑冰互动场景（Lake Skate）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["滑冰", "冰湖", "湖泊", "冬季", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 1, day: 15, hour: 14, minute: 0, weather: "snow", label: "切至 1 月 15 日隆冬冰湖" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.ice.lake", value: 300, label: "湖面冰层厚度", valueLabel: "300 mm" },
                            { path: "V.weatherObj.snow", value: 260, label: "湖畔积雪", valueLabel: "260 mm" },
                            { path: "V.laketeenspresent", value: 1, label: "湖面学生在场", valueLabel: "在场 (1)" },
                        ],
                        summaryLabel: "备妥冰封湖面滑冰环境",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:lake-skate",
                        mode: "live",
                        label: "冬日结冰湖面滑冰",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_lake_under_the_ice_escape",
            domainId: DOMAIN_ID,
            title: "冰下破冰逃生直达（Under the Ice 成就线）",
            description: "补满水下氧气并备妥高体格与意志力，直接进入冬季湖面冰层封堵逃生场景（Lake Underwater Ice），破冰或冷静寻洞即可解锁成就 Under the Ice。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["冰湖", "破冰逃生", "Under the Ice", "成就", "冬季"],
            recommended: false,
            steps: [
                { blockId: "core_set_stat", params: { stat: "oxygen", mode: "set", value: 1200 } },
                {
                    blockId: "set_world_time_weather",
                    params: { month: 1, day: 15, hour: 14, minute: 0, weather: "snow", label: "切至严冬冰封湖底" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.ice.lake", value: 300, label: "湖面封冰厚度", valueLabel: "300 mm" },
                            { path: "V.weatherObj.snow", value: 260, label: "地面积雪", valueLabel: "260 mm" },
                            { path: "V.physique", value: 18000, label: "体格（破冰检定）", valueLabel: "18000" },
                            { path: "V.willpower", value: 1000, label: "意志（寻洞检定）", valueLabel: "1000" },
                        ],
                        summaryLabel: "备妥湖底破冰逃生氧气与检定属性",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Lake Underwater Ice",
                        label: "湖底冰层封堵破冰逃生",
                        preSetup: {
                            location: "lake",
                            vars: {
                                "V.bus": "lakeunderwater",
                                "V.inwater": 1,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d12a_winter_robin_hot_chocolate_flurry",
            domainId: DOMAIN_ID,
            title: "冬日罗宾热可可摊与雪球保卫战（Flurry 成就线）",
            description: "切至冬日降雪公园并拉满手技与舞技检定，直达罗宾冬季热可可摊位（Robin Chocolate），击退雪球不良即可解锁成就 Flurry。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["冬季", "罗宾", "热可可", "雪球", "Flurry", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 1, day: 14, hour: 12, minute: 0, weather: "snow", label: "切至冬日降雪正午" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.weatherObj.snow", value: 300, label: "公园积雪", valueLabel: "300 mm" },
                            { path: "V.handskill", value: 1000, label: "手技（雪球速投检定）", valueLabel: "1000" },
                            { path: "V.danceskill", value: 1000, label: "舞技（闪避反击检定）", valueLabel: "1000" },
                        ],
                        summaryLabel: "备妥冬日雪地与雪球保卫战检定技能",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:robin-chocolate",
                        mode: "live",
                        label: "罗宾冬日公园热可可摊",
                    },
                },
            ],
        },

        // ============================================================
        // 5. 年度节日 ①：万圣节（含 0.5.13 公园南瓜种植与雕刻大赛 + 全角色线）
        // ============================================================
        {
            id: "yl_d12a_halloween_all_ready",
            domainId: DOMAIN_ID,
            title: "万圣节全线就绪（10 月 31 日 + 南瓜种植与雕刻满级 + 全角色邀约）",
            description: "切至 10 月 31 日 17:00 并激活 $halloween = 1 与罗宾/惠特尼/凯拉尔/伊甸/狼群全线标记；解锁南瓜种子、备妥 10 个南瓜并拉满雕刻技艺与双文献知识（100% 稳赢雕刻大赛）。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "节日", "万圣节", "南瓜", "雕刻大赛", "Pumpkin Master"],
            recommended: true,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 10, day: 31, hour: 17, minute: 0, weather: "clear", label: "切至万圣节 10 月 31 日 17:00" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.halloween", value: 1, label: "万圣节节日状态", valueLabel: "激活 (1)" },
                            { path: "V.halloweenClothesMessage", value: 1, label: "万圣节服装提示" },
                            { path: "V.halloween_robin", value: 1, label: "罗宾万圣夜讨糖邀约" },
                            { path: "V.halloween_whitney", value: 1, label: "惠特尼多姆斯街万圣夜" },
                            { path: "V.halloween_kylar", value: 1, label: "凯拉尔公园万圣夜邀约" },
                            { path: "V.halloween_eden", value: 1, label: "伊甸万圣节糖果线" },
                            { path: "V.halloween_eden_bought", value: 1, label: "已备好伊甸糖果篮" },
                            { path: "V.halloween_lake", value: 1, label: "湖畔学生万圣派对" },
                            { path: "V.halloweenWolves", value: 1, label: "狼群湖畔受伤事件" },
                            { path: "V.halloween_pumpkin", value: 1, label: "公园南瓜雕刻活动开启" },
                            { path: "V.pumpkin_carving", value: 10, label: "南瓜雕刻实操熟练度", valueLabel: "10（满级 S）" },
                            { path: "V.pumpkin_carving_knowledge", value: ["library", "scriptorium"], label: "雕刻文献知识", valueLabel: "图书馆 + 抄经室" },
                            { path: "V.foodstuff.pumpkin.amount", value: 10, label: "背包南瓜存量", valueLabel: "10 个" },
                        ],
                        summaryLabel: "激活万圣节全线邀约与 0.5.13 南瓜雕刻满级状态",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: { path: "V.plants_known", item: "pumpkin", label: "解锁南瓜种植种子 (plants_known)" },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_park_pumpkin_stall",
            domainId: DOMAIN_ID,
            title: "万圣节：0.5.13 公园南瓜摊与雕刻练习（沙盒）",
            description: "以沙盒试玩模式体验 0.5.13 新增公园南瓜摊位、南瓜买卖与雕刻练习玩法（Park Pumpkin）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "南瓜", "公园", "0.5.13", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:park-pumpkin",
                        mode: "sandbox",
                        label: "万圣节公园南瓜摊位",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_pumpkin_competition",
            domainId: DOMAIN_ID,
            title: "万圣节：10 月 30 日公园南瓜雕刻大赛（Pumpkin Master）",
            description: "以沙盒试玩模式直达 10 月 30 日公园南瓜雕刻大赛（满实操 + 图书馆/抄经室双知识 + 凯拉尔助攻，关联成就 Pumpkin Master）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "南瓜雕刻大赛", "Pumpkin Master", "成就", "0.5.13"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:park-pumpkin-competition",
                        mode: "sandbox",
                        label: "10 月 30 日万圣节南瓜大赛",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_robin_trick",
            domainId: DOMAIN_ID,
            title: "万圣夜：陪罗宾不给糖就捣蛋（直达）",
            description: "就地触发罗宾与孤儿院众人的万圣夜装扮讨糖主线（Robin Trick Hall）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "罗宾", "讨糖", "孤儿院", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:robin-trick-hall",
                        mode: "live",
                        label: "万圣节陪 Robin 讨糖",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_whitney_trick",
            domainId: DOMAIN_ID,
            title: "万圣夜：惠特尼多姆斯街恶作剧讨糖（直达）",
            description: "就地触发惠特尼及其小跟班的万圣节多姆斯街恶作剧事件（Whitney Trick 1）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "惠特尼", "多姆斯街", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:whitney-trick-1",
                        mode: "live",
                        label: "万圣节 Whitney 恶作剧讨糖",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_kylar_date",
            domainId: DOMAIN_ID,
            title: "万圣夜：凯拉尔公园幽会线（沙盒）",
            description: "以沙盒试玩模式触发凯拉尔万圣节公园哥特盛装邀约与森林幽会剧情（halloweenkylar）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "凯拉尔", "公园", "约会", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:widget:halloweenkylar",
                        mode: "sandbox",
                        label: "万圣节 Kylar 树林幽会",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_eden_cabin",
            domainId: DOMAIN_ID,
            title: "万圣夜：伊甸木屋赠糖与刻南瓜（直达）",
            description: "就地触发万圣节伊甸森林木屋送糖果篮与双人刻南瓜剧情（Eden Halloween）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "伊甸", "木屋", "刻南瓜", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:eden-halloween",
                        mode: "live",
                        label: "万圣节 Eden 木屋刻南瓜",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_halloween_wolfpack_lake",
            domainId: DOMAIN_ID,
            title: "万圣夜：狼群湖畔伤狼救援线（直达）",
            description: "就地触发万圣节狼群因湖畔派对成员受伤而集结复仇的专属剧情（Wolf Halloween）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["万圣节", "狼群", "黑狼", "湖泊", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wolf-halloween",
                        mode: "live",
                        label: "万圣节湖畔救治伤狼",
                    },
                },
            ],
        },

        // ============================================================
        // 6. 年度节日 ②：圣诞节（孤儿院礼物、采购、包装、圣诞晚餐与凯拉尔夜访）
        // ============================================================
        {
            id: "yl_d12a_christmas_all_ready",
            domainId: DOMAIN_ID,
            title: "圣诞节全线就绪（12 月 25 日 + 孤儿院/罗宾/伊甸礼物备齐）",
            description: "切至 12 月 25 日 10:00 飘雪圣诞日，激活 $christmas = 1 并备妥孤儿院已包衣物礼物（进入大厅即解锁成就 A Festive Home）、罗宾圣诞礼装、伊甸猎装与圣诞晚餐邀约。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "节日", "圣诞节", "孤儿院礼物", "A Festive Home", "圣诞晚餐"],
            recommended: true,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 12, day: 25, hour: 10, minute: 0, weather: "snow", label: "切至圣诞节 12 月 25 日 10:00 · 飘雪" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.christmas", value: 1, label: "圣诞节节日状态", valueLabel: "激活 (1)" },
                            { path: "V.christmasClothesMessage", value: 1, label: "圣诞服饰提示" },
                            { path: "V.christmas_wrap", value: 1, label: "圣诞包装纸", valueLabel: "已备齐" },
                            { path: "V.christmas_gift", value: "clothes", label: "孤儿院圣诞礼物", valueLabel: "已包装衣物（触发 A Festive Home）" },
                            { path: "V.christmas_event_2", value: 0, label: "孤儿院拆礼事件待触发" },
                            { path: "V.christmas_gift_robin", value: "christmas", label: "罗宾圣诞礼物", valueLabel: "圣诞装" },
                            { path: "V.christmas_gift_robin_wrapped", value: 1, label: "罗宾礼物已包装" },
                            { path: "V.christmas_gift_eden", value: 1, label: "伊甸圣诞猎装礼物" },
                            { path: "V.edenmeal", value: 1, label: "伊甸圣诞晚餐邀约" },
                            { path: "V.weatherObj.snow", value: 260, label: "圣诞节积雪", valueLabel: "260 mm" },
                        ],
                        summaryLabel: "激活圣诞节全线状态与孤儿院/罗宾/伊甸礼物",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Robin", stats: { init: 1 }, label: "确保罗宾出场接收圣诞礼物" },
                },
            ],
        },
        {
            id: "yl_d12a_christmas_shopping_centre",
            domainId: DOMAIN_ID,
            title: "圣诞节采购直达（购物中心买礼物与包装纸）",
            description: "切至 12 月 20 日正午并开启圣诞购物档期，直接传送至购物中心体验给孤儿院、罗宾、伊甸选购礼物与包装纸。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣诞节", "购物中心", "采购", "礼物", "包装纸"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 12, day: 20, hour: 12, minute: 0, weather: "snow", label: "切至 12 月 20 日 12:00 圣诞采购期" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.christmas", value: 1, label: "圣诞节状态", valueLabel: "激活 (1)" },
                            { path: "V.christmasClothesMessage", value: 1, label: "圣诞服饰提示" },
                        ],
                        summaryLabel: "开启购物中心圣诞节礼物专区",
                    },
                },
                { blockId: "teleport_safe_location", params: { passage: "Shopping Centre" } },
            ],
        },
        {
            id: "yl_d12a_christmas_orphanage_celebration",
            domainId: DOMAIN_ID,
            title: "圣诞节：孤儿院圣诞庆典体验（沙盒）",
            description: "以沙盒试玩模式直接进入孤儿院大厅圣诞节庆典与热可可曲奇分享场景（Orphanage Christmas）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣诞节", "孤儿院", "庆典", "A Festive Home", "沙盒试玩"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:orphanage-christmas",
                        mode: "sandbox",
                        label: "孤儿院圣诞庆典",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_christmas_robin_gift_wrap",
            domainId: DOMAIN_ID,
            title: "圣诞节：在卧室为罗宾包装圣诞礼物（直达）",
            description: "就地触发在孤儿院卧室用包装纸亲手包好罗宾圣诞礼物的温馨场景（Bedroom Robin Christmas Wrap）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣诞节", "罗宾", "包装礼物", "孤儿院"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bedroom-robin-christmas-wrap",
                        mode: "live",
                        label: "圣诞节为 Robin 包装礼物",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_christmas_eden_dinner",
            domainId: DOMAIN_ID,
            title: "圣诞节：伊甸木屋圣诞大餐（直达）",
            description: "就地触发圣诞节当晚伊甸亲自下厨并拿出珍藏波本威士忌的木屋圣诞晚餐剧情（Eden Christmas Meal）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣诞节", "伊甸", "圣诞晚餐", "木屋", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:eden-christmas-meal",
                        mode: "live",
                        label: "圣诞节 Eden 木屋大餐",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_christmas_kylar_visit",
            domainId: DOMAIN_ID,
            title: "圣诞节：凯拉尔烟囱夜访（直达）",
            description: "就地触发凯拉尔装扮圣诞老人卡在孤儿院烟囱里的童谣风专属圣诞事件（Kylar Christmas）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["圣诞节", "凯拉尔", "烟囱", "孤儿院", "节日"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:kylar-christmas",
                        mode: "live",
                        label: "圣诞节 Kylar 拜访",
                    },
                },
            ],
        },

        // ============================================================
        // 7. 年度节日 ③：情人节（手工巧克力、艾弗里顶级餐厅与伊甸共浴）
        // ============================================================
        {
            id: "yl_d12a_valentines_all_ready",
            domainId: DOMAIN_ID,
            title: "情人节全线就绪（2 月 14 日 + 手工巧克力 + 艾弗里与伊甸约会）",
            description: "切至 2 月 14 日 17:00 激活 $valentines = 1，补充 10 份情人节手工巧克力（赠礼解锁 Be My Valentine），并补齐艾弗里顶级餐厅邀约（Most Exclusive）与伊甸共浴前置。",
            kind: "action",
            executionKind: "instant",
            tags: ["高频", "节日", "情人节", "巧克力", "Be My Valentine", "Most Exclusive"],
            recommended: true,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { month: 2, day: 14, hour: 17, minute: 0, weather: "clear", label: "切至情人节 2 月 14 日 17:00" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.valentines", value: 1, label: "情人节节日状态", valueLabel: "激活 (1)" },
                            { path: "V.valentinesClothesMessage", value: 1, label: "情人节服饰提示" },
                            { path: "V.valentines_eden", value: 1, label: "伊甸情人节线" },
                            { path: "V.valentines_eden_bought", value: 1, label: "伊甸情人节浴油已购" },
                            { path: "V.foodstuff.valentines_chocolate.amount", value: 10, label: "情人节手工巧克力存量", valueLabel: "10 份" },
                            ...buildAveryValentinesAssignments(),
                        ],
                        summaryLabel: "激活情人节全线、手工巧克力与艾弗里/伊甸约会前置",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_valentines_avery_dinner",
            domainId: DOMAIN_ID,
            title: "情人节：艾弗里顶级餐厅晚宴（Most Exclusive & 赠巧克力）",
            description: "补齐情人节巧克力与 $avery_valentines 状态，就地进入艾弗里情人节顶级餐厅晚宴（关联成就 Most Exclusive 与 Be My Valentine）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情人节", "艾弗里", "餐厅约会", "Most Exclusive", "Be My Valentine", "成就"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.valentines", value: 1, label: "情人节状态", valueLabel: "激活 (1)" },
                            { path: "V.foodstuff.valentines_chocolate.amount", value: 5, label: "情人节手工巧克力", valueLabel: "5 份" },
                            ...buildAveryValentinesAssignments(),
                        ],
                        summaryLabel: "备妥情人节巧克力与艾弗里晚宴状态",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:avery-valentines",
                        mode: "live",
                        label: "情人节 Avery 特别晚宴",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_valentines_eden_bath",
            domainId: DOMAIN_ID,
            title: "情人节：伊甸木屋浪漫共浴（直达）",
            description: "就地触发伊甸森林木屋情人节精油热水澡与亲密共浴剧情（Eden Valentines Bath）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情人节", "伊甸", "共浴", "木屋", "约会"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:eden-valentines-bath",
                        mode: "live",
                        label: "情人节 Eden 浪漫共浴",
                    },
                },
            ],
        },

        // ============================================================
        // 8. 状态监控预设 (State Watchers)
        // ============================================================
        {
            id: "yl_d12a_watcher_blood_moon",
            domainId: DOMAIN_ID,
            title: "血月 / 月相实时监控",
            description: "钉选在左侧状态栏，实时监测 Weather.bloodMoon 与 $moonstate 血月状态，入夜前一眼察觉血月降临。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["高频", "状态监控", "血月", "月相"],
            recommended: true,
            metric: { metricId: "blood_moon_status", params: {} },
        },
        {
            id: "yl_d12a_watcher_weather_temp",
            domainId: DOMAIN_ID,
            title: "室外天气与实时气温监控",
            description: "实时显示当前室外天气类型（晴/雨/雪/雷暴）与环境气温（°C）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "天气", "气温", "温度"],
            recommended: false,
            metric: { metricId: "game_weather", params: {} },
        },
        {
            id: "yl_d12a_watcher_season",
            domainId: DOMAIN_ID,
            title: "当前季节监控",
            description: "实时展示当前游戏所处季节（春/夏/秋/冬），便于掌握季节限定玩法与着装。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "季节", "春夏秋冬"],
            recommended: false,
            metric: { metricId: "game_season", params: {} },
        },
        {
            id: "yl_d12a_watcher_calendar_date",
            domainId: DOMAIN_ID,
            title: "游戏天数、日期与星期监控",
            description: "实时展示开局累计天数、月日与星期，配合限时日程提醒避免错过节日与考试。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "日期", "日历", "天数", "星期"],
            recommended: false,
            metric: { metricId: "game_date", params: {} },
        },
        {
            id: "yl_d12a_watcher_game_clock",
            domainId: DOMAIN_ID,
            title: "当前时钟与昼夜时段监控",
            description: "实时展示 HH:MM 精确时钟与黎明/白天/黄昏/夜晚时段，掌控 18 项限时任务起止窗口。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "时钟", "时间", "昼夜", "限时任务"],
            recommended: false,
            metric: { metricId: "game_clock", params: {} },
        },
        {
            id: "yl_d12a_watcher_festival_status",
            domainId: DOMAIN_ID,
            title: "年度三大节日生效状态监控",
            description: "实时监测万圣节（$halloween）、圣诞节（$christmas）与情人节（$valentines）当前是否处于激活档期。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "节日", "万圣节", "圣诞节", "情人节"],
            recommended: false,
            metric: { metricId: "festival_status", params: {} },
        },
        {
            id: "yl_d12a_watcher_body_temperature",
            domainId: DOMAIN_ID,
            title: "角色体感体温监控（°C）",
            description: "实时监测 $player.bodyTemperature（正常 37°C，<33°C 失温昏迷，>41°C 中暑昏迷）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "体温", "体感温度", "失温", "中暑"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.player.bodyTemperature" } },
        },
        {
            id: "yl_d12a_watcher_lake_ice_thickness",
            domainId: DOMAIN_ID,
            title: "湖面冰层厚度监控（mm，>40 可滑冰）",
            description: "实时监测 $weatherObj.ice.lake（超过 40mm 即判定湖面结冰可行走滑冰，上限 450mm）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "湖面", "滑冰", "结冰", "冰层"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.weatherObj.ice.lake" } },
        },

        // ============================================================
        // 9. 自动守护预设 (Auto-Guards — 仅限即时生效步骤，沙盒自动暂停)
        // ============================================================
        {
            id: "yl_d12a_guard_body_temp_hypothermia",
            domainId: DOMAIN_ID,
            title: "极寒低温自动回温守护",
            description: "每次过场检查：当体感体温 <= 34.5°C（接近 33°C 失温昏迷线）时自动回温至 37°C、关闭 $undertemp、清除昏迷标记并烘干衣物（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["高频", "自动守护", "体温", "防失温", "防冻僵", "烘干"],
            recommended: true,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.player.bodyTemperature" }, op: "<=", value: 34.5 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "体感体温", valueLabel: "37°C" },
                            { path: "V.undertemp", value: 0, label: "低温标记", valueLabel: "0" },
                            { path: "V.passout", value: false, label: "昏迷标记", valueLabel: "已清除" },
                        ],
                        summaryLabel: "极寒守护：体温恢复 37°C 并清除低温昏迷风险",
                    },
                },
                { blockId: "clothing_dry_all", params: {} },
            ],
        },
        {
            id: "yl_d12a_guard_body_temp_hyperthermia",
            domainId: DOMAIN_ID,
            title: "酷暑中暑自动降温守护",
            description: "每次过场检查：当体感体温 >= 39.5°C（接近 41°C 中暑昏迷线）时自动降温至 37°C 并清除中暑昏迷标记（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "体温", "防中暑", "夏季", "降温"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.player.bodyTemperature" }, op: ">=", value: 39.5 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.bodyTemperature", value: 37, label: "体感体温", valueLabel: "37°C" },
                            { path: "V.passout", value: false, label: "中暑昏迷标记", valueLabel: "已清除" },
                        ],
                        summaryLabel: "酷暑守护：体温回落至 37°C 并解除中暑昏迷风险",
                    },
                },
            ],
        },
        {
            id: "yl_d12a_guard_blood_moon_protection",
            domainId: DOMAIN_ID,
            title: "血月之夜自动镇静护体守护",
            description: "每次过场检查：当血月激活（blood_moon_status = 1）时自动清零压力、补满自控并维持 37°C 稳态体温，助力安全探索血月专属事件（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "血月", "护体", "减压", "自控"],
            recommended: false,
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "blood_moon_status", params: {}, op: "=", value: 1 },
            ],
            steps: [
                { blockId: "core_set_stat", params: { stat: "stress", mode: "set", value: 0 } },
                { blockId: "core_set_stat", params: { stat: "control", mode: "set", value: 1000 } },
                {
                    blockId: "set_var",
                    params: {
                        path: "V.player.bodyTemperature",
                        value: 37,
                        label: "血月稳态体温",
                        valueLabel: "37°C",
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
