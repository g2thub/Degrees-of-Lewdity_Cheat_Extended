/**
 * Declarative Action Block & Readable Metrics Registry for the Yanling (言灵) system.
 * Targets Degrees of Lewdity 0.5.13.8 verified state paths and provides extension seams
 * for downstream State Watchers (#5), Auto-Guards (#6), and Deep Gameplay Presets (#9-#22).
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            target.setup.CEYanlingRegistry = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingRegistryRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const ACTION_CATEGORIES = Object.freeze([
        Object.freeze({ id: "core_stats", title: "核心状态与生理", description: "疼痛、压力、创伤、疲劳、兴奋、自控、纯洁、意识、醉酒药物与氧气" }),
        Object.freeze({ id: "clothing_items", title: "衣物与随身道具", description: "烘干衣物、修复耐久、防狼喷雾、避孕套、润滑剂与便携衣柜" }),
        Object.freeze({ id: "economy_time", title: "经济与时间", description: "金钱增减设定、贝利房租调整、快进或设定当日时间" }),
        Object.freeze({ id: "npc_relations", title: "NPC 关系", description: "调整具名 NPC 的好感、性欲、支配度、愤怒、信任、嫉妒与创伤" }),
        Object.freeze({ id: "traits_transform", title: "特质转化与贞洁", description: "8 条转化点数、贞操解锁、獠牙切换、催眠清除与贞洁恢复" }),
        Object.freeze({ id: "safe_teleport", title: "安全地点传送", description: "一键传送至已核验的安全常见地点（触发场景跳转）" }),
        Object.freeze({ id: "teleport_event", title: "地点与联动触发", description: "单向联动剧情事件启动器事件入口（支持池内点播）与深层玩法场景跳转" }),
        Object.freeze({ id: "deep_primitives", title: "深层机制原语（预设编辑）", advanced: true, description: "面向全游戏深层玩法预设的安全变量写入、集合维护、NPC 标记、古董解锁与世界时间天气" }),
    ]);

    const CORE_STAT_DEFS = Object.freeze([
        { value: "pain", label: "疼痛", min: 0, maxVar: null, maxDefault: 200 },
        { value: "stress", label: "压力", min: 0, maxVar: "stressmax", maxDefault: 10000 },
        { value: "trauma", label: "创伤", min: 0, maxVar: "traumamax", maxDefault: 5000 },
        { value: "tiredness", label: "疲劳", min: 0, maxVar: null, maxDefault: 2000 },
        { value: "arousal", label: "兴奋", min: 0, maxVar: "arousalmax", maxDefault: 10000 },
        { value: "control", label: "自控", min: 0, maxVar: "controlmax", maxDefault: 1000 },
        { value: "purity", label: "纯洁", min: 0, maxVar: null, maxDefault: 1000 },
        { value: "awareness", label: "意识", min: -200, maxVar: null, maxDefault: 1000 },
        { value: "drunk", label: "醉酒", min: 0, maxVar: "drunkmax", maxDefault: 1000 },
        { value: "drugged", label: "药物 / 春药", min: 0, maxVar: null, maxDefault: 1000 },
        { value: "hallucinogen", label: "致幻", min: 0, maxVar: null, maxDefault: 1000 },
        { value: "oxygen", label: "氧气", min: 0, maxVar: "oxygenmax", maxDefault: 1200 },
    ]);

    const BRUISE_KEYS = Object.freeze([
        "facebruise",
        "chestbruise",
        "tummybruise",
        "vaginabruise",
        "penisbruise",
        "anusbruise",
        "bottombruise",
        "thighbruise",
        "neckbruise",
    ]);

    const WET_KEYS = Object.freeze([
        "upperwet",
        "lowerwet",
        "underlowerwet",
        "underupperwet",
        "upperwetstage",
        "lowerwetstage",
        "underupperwetstage",
        "underlowerwetstage",
    ]);

    const CLOTHING_SLOT_OPTIONS = Object.freeze([
        { value: "all", label: "全身穿戴衣物（不含贞操槽）" },
        { value: "over_upper", label: "外套上装 (over_upper)" },
        { value: "over_lower", label: "外套下装 (over_lower)" },
        { value: "upper", label: "上衣 (upper)" },
        { value: "lower", label: "下装 (lower)" },
        { value: "under_upper", label: "内衣上装 (under_upper)" },
        { value: "under_lower", label: "内裤 / 下着 (under_lower)" },
        { value: "head", label: "头部 (head)" },
        { value: "face", label: "面部 (face)" },
        { value: "neck", label: "颈部 (neck)" },
        { value: "hands", label: "手部 (hands)" },
        { value: "legs", label: "袜子 / 腿部 (legs)" },
        { value: "feet", label: "鞋子 (feet)" },
    ]);

    const REPAIR_ALL_SLOTS = Object.freeze([
        "over_head",
        "over_upper",
        "over_lower",
        "head",
        "face",
        "neck",
        "upper",
        "lower",
        "under_upper",
        "under_lower",
        "hands",
        "legs",
        "feet",
    ]);

    // All 32 canonical DoL 0.5.13.8 Named NPCs (from setup.NPCNameList)
    const NAMED_NPC_OPTIONS = Object.freeze([
        { value: "Robin", label: "罗宾 (Robin)" },
        { value: "Whitney", label: "惠特尼 (Whitney)" },
        { value: "Kylar", label: "凯拉尔 (Kylar)" },
        { value: "Sydney", label: "悉尼 (Sydney)" },
        { value: "Eden", label: "伊甸 (Eden)" },
        { value: "Avery", label: "艾弗里 (Avery)" },
        { value: "Bailey", label: "贝利 (Bailey)" },
        { value: "Black Wolf", label: "黑狼 (Black Wolf)" },
        { value: "Great Hawk", label: "巨鹰 (Great Hawk)" },
        { value: "Alex", label: "艾利克斯 (Alex)" },
        { value: "Gwylan", label: "格威兰 (Gwylan)" },
        { value: "Briar", label: "布莱尔 (Briar)" },
        { value: "Harper", label: "哈珀 (Harper)" },
        { value: "Jordan", label: "约旦 (Jordan)" },
        { value: "Leighton", label: "莱顿 (Leighton)" },
        { value: "River", label: "里弗 (River)" },
        { value: "Doren", label: "多伦 (Doren)" },
        { value: "Sirris", label: "西里斯 (Sirris)" },
        { value: "Winter", label: "温特 (Winter)" },
        { value: "Mason", label: "梅森 (Mason)" },
        { value: "Sam", label: "萨姆 (Sam)" },
        { value: "Charlie", label: "查理 (Charlie)" },
        { value: "Darryl", label: "达里尔 (Darryl)" },
        { value: "Landry", label: "兰德里 (Landry)" },
        { value: "Morgan", label: "摩根 (Morgan)" },
        { value: "Niki", label: "尼基 (Niki)" },
        { value: "Quinn", label: "奎因 (Quinn)" },
        { value: "Remy", label: "雷米 (Remy)" },
        { value: "Wren", label: "雷恩 (Wren)" },
        { value: "Ivory Wraith", label: "象牙幽灵 (Ivory Wraith)" },
        { value: "Zephyr", label: "泽菲尔 (Zephyr)" },
        { value: "Night Monster", label: "梦魇 (Night Monster)" },
    ]);

    // All 8 canonical DoL 0.5.13.8 Persistent Semi-Named NPCs (from variables-static.twee setup.perName)
    const PERSISTENT_NPC_OPTIONS = Object.freeze([
        { value: "anxious_guard", label: "焦虑狱警 (Anxious Guard)", prisonKey: "anxious", defaultTitle: "焦虑狱警", loveAlias: "信任" },
        { value: "hacker", label: "黑客米奇 (Mickey / Hacker)", prisonKey: null, defaultTitle: "黑客米奇", loveAlias: "委托进度" },
        { value: "manager", label: "办公室经理 (Office Manager)", prisonKey: null, defaultTitle: "办公室经理", loveAlias: "好感" },
        { value: "methodical_guard", label: "严谨狱警 (Methodical Guard)", prisonKey: "methodical", defaultTitle: "严谨狱警", loveAlias: "信任" },
        { value: "relaxed_guard", label: "悠闲狱警 (Relaxed Guard)", prisonKey: "relaxed", defaultTitle: "悠闲狱警", loveAlias: "信任" },
        { value: "scarred_inmate", label: "疤面囚犯 (Scarred Inmate)", prisonKey: "scarred", defaultTitle: "疤面囚犯", loveAlias: "好感" },
        { value: "tattooed_inmate", label: "纹身囚犯 (Tattooed Inmate)", prisonKey: "tattooed", defaultTitle: "纹身囚犯", loveAlias: "兴趣" },
        { value: "veteran_guard", label: "资深狱警 (Veteran Guard)", prisonKey: "veteran", defaultTitle: "资深狱警", loveAlias: "信任" },
    ]);

    const ALL_NPC_OPTIONS = Object.freeze([
        ...NAMED_NPC_OPTIONS,
        ...PERSISTENT_NPC_OPTIONS.map(p => ({ value: p.value, label: p.label })),
    ]);

    const METRIC_CATEGORIES = Object.freeze([
        Object.freeze({ id: "core_stats", title: "核心状态与生理", description: "疼痛、压力、创伤、疲劳、兴奋、自控、纯洁、意识、醉酒药物、氧气与外貌体格" }),
        Object.freeze({ id: "clothing_items", title: "衣物与随身道具", description: "四部位衣物湿度、全身穿戴耐久、防狼喷雾、避孕套与随身润滑剂" }),
        Object.freeze({ id: "economy_bailey", title: "经济、房租与打手", description: "金钱、贝利本期房租、剩余交租天数、打手怒火与累计欠款" }),
        Object.freeze({ id: "npc_relations", title: "全 40 位角色关系", description: "覆盖全部 32 位具名 NPC 与 8 位持久化角色的好感、信任、性欲、支配、愤怒等" }),
        Object.freeze({ id: "transformations", title: "8 条转化等级", description: "天使、堕天使、恶魔、狼、猫、奶牛、哈比与狐狸的转化等级与点数" }),
        Object.freeze({ id: "crime", title: "犯罪度与通缉", description: "当前总犯罪证据、历史档案及各罪名单项犯罪度" }),
        Object.freeze({ id: "fame_reputation", title: "9 大区域声望与名声", description: "农场、狼群、校园、疯人院、监狱、码头、海盗、收容所、孤儿院与 13 项全镇名声" }),
        Object.freeze({ id: "time_scene", title: "时间、天气与场景", description: "当前场景名、所在区域、时钟、日期季节、天气温度、血月与节日状态" }),
        Object.freeze({ id: "custom", title: "自定义变量路径", description: "面向进阶玩家的只读变量路径监控（缺失自动占位，严格拦截原型链访问）" }),
    ]);

    const NPC_METRIC_STAT_OPTIONS = Object.freeze([
        { value: "love", label: "好感 / 关系主值 (love)" },
        { value: "lust", label: "性欲 (lust)" },
        { value: "dom", label: "支配度 (dom)" },
        { value: "rage", label: "愤怒 (rage)" },
        { value: "trust", label: "信任 (trust)" },
        { value: "jealousy", label: "嫉妒 (jealousy)" },
        { value: "trauma", label: "创伤 (trauma)" },
        { value: "purity", label: "纯洁度 (purity · 悉尼)" },
        { value: "corruption", label: "堕落度 (corruption · 悉尼)" },
    ]);

    // All 10 canonical DoL 0.5.13.8 crime keys (from variables-static.twee setup.crimeNames)
    const CRIME_TYPE_OPTIONS = Object.freeze([
        { value: "thievery", label: "盗窃 (thievery)" },
        { value: "petty", label: "小偷小摸 (petty)" },
        { value: "assault", label: "袭击 (assault)" },
        { value: "prostitution", label: "卖淫 (prostitution)" },
        { value: "exposure", label: "猥亵暴露 (exposure)" },
        { value: "resisting", label: "拒捕 (resisting)" },
        { value: "trespassing", label: "非法入侵 (trespassing)" },
        { value: "destruction", label: "破坏财产 (destruction)" },
        { value: "coercion", label: "胁迫 (coercion)" },
        { value: "obstruction", label: "妨碍司法 (obstruction)" },
    ]);

    const CRIME_FIELD_OPTIONS = Object.freeze([
        { value: "current", label: "当前证据 (current)" },
        { value: "history", label: "历史档案 (history)" },
        { value: "count", label: "当前次数 (count)" },
        { value: "daily", label: "今日增量 (daily)" },
        { value: "countHistory", label: "历史次数 (countHistory)" },
    ]);

    // All 13 canonical DoL 0.5.13.8 V.fame keys (from variables-start.twee)
    const FAME_TYPE_OPTIONS = Object.freeze([
        { value: "sex", label: "性爱名声 (sex)" },
        { value: "prostitution", label: "卖淫名声 (prostitution)" },
        { value: "rape", label: "受侵名声 (rape)" },
        { value: "bestiality", label: "兽交名声 (bestiality)" },
        { value: "exhibitionism", label: "暴露名声 (exhibitionism)" },
        { value: "pregnancy", label: "怀孕名声 (pregnancy)" },
        { value: "impreg", label: "致孕名声 (impreg)" },
        { value: "scrap", label: "格斗名声 (scrap)" },
        { value: "good", label: "善良名声 (good)" },
        { value: "business", label: "商业名声 (business)" },
        { value: "pimp", label: "皮条名声 (pimp)" },
        { value: "social", label: "社交名声 (social)" },
        { value: "model", label: "模特名声 (model)" },
    ]);

    const NPC_STAT_OPTIONS = Object.freeze([
        { value: "love", label: "好感 / 爱意 (love)", min: -100, max: 200 },
        { value: "lust", label: "性欲 (lust)", min: 0, max: 100 },
        { value: "dom", label: "支配度 (dom)", min: -100, max: 200 },
        { value: "rage", label: "愤怒 (rage)", min: 0, max: 100 },
        { value: "trust", label: "信任 (trust)", min: -100, max: 100 },
        { value: "jealousy", label: "嫉妒 (jealousy)", min: 0, max: 100 },
        { value: "trauma", label: "创伤 (trauma)", min: 0, max: 100 },
    ]);

    const TRANSFORM_OPTIONS = Object.freeze([
        { value: "angelbuild", label: "天使转化点数 (angelbuild)" },
        { value: "fallenbuild", label: "堕天使转化点数 (fallenbuild)" },
        { value: "demonbuild", label: "恶魔转化点数 (demonbuild)" },
        { value: "wolfbuild", label: "狼转化点数 (wolfbuild)" },
        { value: "catbuild", label: "猫转化点数 (catbuild)" },
        { value: "cowbuild", label: "奶牛转化点数 (cowbuild)" },
        { value: "birdbuild", label: "哈比 / 鸟转化点数 (birdbuild)" },
        { value: "foxbuild", label: "狐狸转化点数 (foxbuild)" },
    ]);

    const HYPNOSIS_TARGET_OPTIONS = Object.freeze([
        { value: "all", label: "全部催眠值与催眠特质" },
        { value: "desire", label: "渴望特质 (desire)" },
        { value: "exhibitionism", label: "炫耀特质 (exhibitionism)" },
        { value: "deviancy", label: "异种癖特质 (deviancy)" },
        { value: "suggestion", label: "暗示特质 (suggestion)" },
        { value: "scream", label: "尖叫特质 (scream)" },
        { value: "cover", label: "遮掩特质 (cover)" },
        { value: "slumber", label: "安眠特质 (slumber)" },
        { value: "silence", label: "缄默特质 (silence)" },
        { value: "devotion", label: "虔诚特质 (devotion)" },
    ]);

    const VIRGINITY_TARGET_OPTIONS = Object.freeze([
        { value: "all", label: "恢复全部贞洁记录" },
        { value: "vaginal", label: "阴道贞洁 (vaginal)" },
        { value: "penile", label: "阴茎贞洁 (penile)" },
        { value: "anal", label: "肛门贞洁 (anal)" },
        { value: "oral", label: "口腔贞洁 (oral)" },
        { value: "kiss", label: "初吻 (kiss)" },
        { value: "handholding", label: "牵手 (handholding)" },
        { value: "temple", label: "圣殿誓言贞洁 (temple)" },
    ]);

    // Verified DoL 0.5.13.8 safe passages
    const SAFE_LOCATION_OPTIONS = Object.freeze([
        { value: "Bedroom", label: "孤儿院卧室 (Bedroom)" },
        { value: "Orphanage", label: "孤儿院大厅 (Orphanage)" },
        { value: "Domus Street", label: "宅邸街 (Domus Street)" },
        { value: "High Street", label: "商业街 / 高街 (High Street)" },
        { value: "Wolf Street", label: "狼街 (Wolf Street)" },
        { value: "Town Hall", label: "市政厅 (Town Hall)" },
        { value: "Lake Shore", label: "湖畔 (Lake Shore)" },
        { value: "Park", label: "公园 (Park)" },
        { value: "School Front Courtyard", label: "学校前院 (School Front Courtyard)" },
        { value: "Beach", label: "海滩 (Beach)" },
        { value: "Shopping Centre", label: "购物中心 (Shopping Centre)" },
        { value: "Temple", label: "圣殿 (Temple)" },
        { value: "Museum", label: "博物馆 (Museum)" },
        { value: "Hospital front", label: "医院门前 (Hospital front)" },
        { value: "Farmland", label: "农场 (Farmland)" },
    ]);

    function getHostEngine(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Engine || host.Engine || null;
    }

    function getHostStory(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Story || host.Story || null;
    }

    function getHostState(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.State || host.State || null;
    }

    function getHostWikifier(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Wikifier || host.Wikifier || null;
    }

    function getHostMacro(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Macro || host.Macro || null;
    }

    function getHostTime(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Time || host.Time || null;
    }

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        const stateObj = getHostState(host);
        if (stateObj && typeof stateObj.variables === "object" && stateObj.variables !== null) {
            return stateObj.variables;
        }
        if (host.V && typeof host.V === "object") {
            return host.V;
        }
        return null;
    }

    function getHostSetup(host) {
        if (!host || typeof host !== "object") return null;
        if (host.setup && typeof host.setup === "object") return host.setup;
        if (host.SugarCube?.setup && typeof host.SugarCube.setup === "object") return host.SugarCube.setup;
        return null;
    }

    function clampNum(val, min, max) {
        let out = Number(val);
        if (!Number.isFinite(out)) out = 0;
        if (typeof min === "number" && out < min) out = min;
        if (typeof max === "number" && out > max) out = max;
        return out;
    }

    function toFiniteNumber(val, fallback) {
        const num = Number(val);
        return Number.isFinite(num) ? num : fallback;
    }

    function findOptionLabel(options, value, fallback) {
        const found = options.find(opt => opt.value === value);
        return found ? found.label : (fallback || String(value || ""));
    }

    function formatPounds(pence) {
        const num = toFiniteNumber(pence, 0);
        const pounds = num / 100;
        return Number.isInteger(pounds) ? `£${pounds}` : `£${pounds.toFixed(2)}`;
    }

    function formatSigned(delta) {
        const num = toFiniteNumber(delta, 0);
        return num >= 0 ? `+${num}` : `${num}`;
    }

    function resolveNamedNpcRef(host, npcName) {
        const V = getHostVars(host);
        const setupObj = getHostSetup(host);
        if (V && Array.isArray(V.NPCName)) {
            const nameList = Array.isArray(setupObj?.NPCNameList)
                ? setupObj.NPCNameList
                : (Array.isArray(V.NPCNameList) ? V.NPCNameList : null);
            if (nameList) {
                const idx = nameList.indexOf(npcName);
                if (idx >= 0 && V.NPCName[idx] && typeof V.NPCName[idx] === "object") {
                    return { npcObj: V.NPCName[idx], vPathPrefix: `V.NPCName.${idx}` };
                }
            }
            const idxByNam = V.NPCName.findIndex(n => n && (n.nam === npcName || n.description === npcName));
            if (idxByNam >= 0) {
                return { npcObj: V.NPCName[idxByNam], vPathPrefix: `V.NPCName.${idxByNam}` };
            }
        }
        const cNpc = host?.C?.npc?.[npcName];
        if (cNpc && typeof cNpc === "object") {
            return { npcObj: cNpc, vPathPrefix: null };
        }
        return null;
    }

    function createNakedGenitals(host) {
        const setupObj = getHostSetup(host);
        const proto = Array.isArray(setupObj?.clothes?.genitals) ? setupObj.clothes.genitals[0] : null;
        if (proto && typeof proto === "object") {
            return Object.assign({}, proto, {
                type: Array.isArray(proto.type) ? proto.type.slice() : ["naked"],
                colour_options: Array.isArray(proto.colour_options) ? proto.colour_options.slice() : [],
            });
        }
        return {
            index: 0,
            slot: "genitals",
            name: "naked",
            name_cap: "Naked",
            variable: "naked",
            state: 0,
            state_base: 0,
            warmth: 0,
            integrity: 0,
            integrity_max: 0,
            fabric_strength: 0,
            reveal: 1,
            word: "n",
            plural: 0,
            colour: 0,
            colour_options: [],
            exposed: 1,
            exposed_base: 1,
            vagina_exposed: 1,
            vagina_exposed_base: 1,
            anus_exposed: 1,
            anus_exposed_base: 1,
            type: ["naked"],
            gender: "n",
            cost: 0,
            description: "naked",
            cursed: 0,
        };
    }

    const FORBIDDEN_KEYS = new Set([
        "__proto__",
        "constructor",
        "prototype",
        "__defineGetter__",
        "__defineSetter__",
        "__lookupGetter__",
        "__lookupSetter__",
    ]);

    const ANTIQUE_STATUS_OPTIONS = Object.freeze([
        { value: "found", label: "已发现 (found · 可交给温特)" },
        { value: "talk", label: "已告知温特 (talk)" },
        { value: "museum", label: "已入藏博物馆 (museum)" },
        { value: "recovered", label: "失窃已追回 (recovered)" },
        { value: "stolen", label: "失窃状态 (stolen)" },
        { value: "notFound", label: "重置未发现 (notFound)" },
    ]);

    const ANTIQUE_STATUS_ZH = Object.freeze({
        found: "已发现",
        talk: "已告知温特",
        museum: "已入藏博物馆",
        recovered: "已追回",
        stolen: "失窃",
        notFound: "未发现",
    });

    function deepCloneSafe(value, seen) {
        if (value === null || value === undefined || typeof value !== "object") return value;
        const map = seen instanceof WeakMap ? seen : new WeakMap();
        if (map.has(value)) return map.get(value);
        if (value instanceof Date) return new Date(value.getTime());
        if (Array.isArray(value)) {
            const arr = [];
            map.set(value, arr);
            for (let i = 0; i < value.length; i++) {
                arr[i] = deepCloneSafe(value[i], map);
            }
            return arr;
        }
        const out = {};
        map.set(value, out);
        for (const key of Object.keys(value)) {
            if (FORBIDDEN_KEYS.has(key)) continue;
            out[key] = deepCloneSafe(value[key], map);
        }
        return out;
    }

    function parseSafeVarPath(rawPath) {
        if (typeof rawPath !== "string" || !rawPath.trim()) {
            return { ok: false, blocked: false, error: "变量路径不能为空" };
        }
        let cleaned = rawPath.trim();
        if (cleaned.startsWith("V.")) cleaned = cleaned.slice(2);
        else if (cleaned.startsWith("$")) cleaned = cleaned.slice(1);
        if (!cleaned || /\s/.test(cleaned)) {
            return { ok: false, blocked: false, error: "变量路径格式无效" };
        }
        const normalized = cleaned.replace(/\[(?:'([^']+)'|"([^"]+)"|(\d+))\]/g, (_, sq, dq, idx) => `.${sq ?? dq ?? idx}`);
        if (normalized.includes("[") || normalized.includes("]")) {
            return { ok: false, blocked: false, error: "变量路径不支持复杂括号表达式" };
        }
        const segments = normalized.split(".");
        if (segments.length === 0 || segments.some(seg => !seg)) {
            return { ok: false, blocked: false, error: "变量路径包含空片段" };
        }
        if (segments.some(seg => FORBIDDEN_KEYS.has(seg))) {
            return { ok: false, blocked: true, error: "禁止写入原型链属性" };
        }
        if (segments.some(seg => !/^[A-Za-z0-9_$-]+$/.test(seg))) {
            return { ok: false, blocked: false, error: "变量路径包含非法字符" };
        }
        return { ok: true, blocked: false, segments, dotPath: `V.${segments.join(".")}` };
    }

    function readVarSegments(V, segments) {
        if (!V || typeof V !== "object" || !Array.isArray(segments) || segments.length === 0) {
            return { existed: false, value: undefined };
        }
        let cur = V;
        for (let i = 0; i < segments.length; i++) {
            const seg = segments[i];
            if (cur === null || cur === undefined || typeof cur !== "object" || !Object.prototype.hasOwnProperty.call(cur, seg)) {
                return { existed: false, value: undefined };
            }
            cur = cur[seg];
        }
        return { existed: true, value: cur };
    }

    function writeVarSegments(V, segments, value) {
        let cur = V;
        for (let i = 0; i < segments.length - 1; i++) {
            const seg = segments[i];
            const nextSeg = segments[i + 1];
            if (!Object.prototype.hasOwnProperty.call(cur, seg) || cur[seg] === null || typeof cur[seg] !== "object") {
                cur[seg] = /^\d+$/.test(nextSeg) ? [] : {};
            }
            cur = cur[seg];
        }
        cur[segments[segments.length - 1]] = deepCloneSafe(value);
    }

    function formatShortPath(rawPath) {
        const cleaned = String(rawPath || "").trim().replace(/^V\./, "").replace(/^\$/, "");
        return cleaned || "变量";
    }

    function formatValueBrief(val) {
        if (val === undefined) return "未定义";
        if (val === null) return "空(null)";
        if (typeof val === "boolean") return val ? "是" : "否";
        if (typeof val === "number") return Number.isFinite(val) ? String(val) : "0";
        if (typeof val === "string") return val.length > 0 ? val : "（空文本）";
        if (Array.isArray(val)) return `列表(${val.length}项)`;
        if (typeof val === "object") return `对象(${Object.keys(val).length}键)`;
        return String(val);
    }

    function valuesEqual(a, b) {
        if (a === b) return true;
        if (a && b && typeof a === "object" && typeof b === "object") {
            try {
                return JSON.stringify(a) === JSON.stringify(b);
            } catch (_) {
                return false;
            }
        }
        return false;
    }

    function closeOverlayIfOpen(host) {
        try {
            if (typeof host?.closeOverlay === "function") {
                host.closeOverlay();
                return;
            }
            const overlay = host?.document?.getElementById?.("customOverlay");
            if (overlay && overlay.classList && typeof overlay.classList.add === "function" && !overlay.classList.contains("hidden")) {
                overlay.classList.add("hidden");
            }
        } catch (_) { /* ignore */ }
    }

    function makeBloodMoonSnapshotDescriptor() {
        return {
            key: "Weather.bloodMoon",
            read(host) {
                const w = host?.Weather;
                if (!w || typeof w !== "object") return { existed: false, value: undefined };
                const existed = Object.prototype.hasOwnProperty.call(w, "bloodMoon");
                return { existed, value: existed ? w.bloodMoon : undefined };
            },
            restore(host, existed, value) {
                const w = host?.Weather;
                if (!w || typeof w !== "object") return;
                try {
                    if (existed) w.bloodMoon = value;
                    else delete w.bloodMoon;
                } catch (_) { /* getter-only in vanilla DoL */ }
            },
        };
    }

    function getStoryCatalogEvents(host) {
        const events = getHostSetup(host)?.CEStoryCatalog?.EVENTS;
        return Array.isArray(events) ? events : [];
    }

    function isStoryLauncherAvailable(host) {
        const setupObj = getHostSetup(host);
        return Boolean(
            (setupObj?.CEStoryEvents && typeof setupObj.CEStoryEvents.launch === "function")
            || (setupObj?.CEStoryRecipeRunner && typeof setupObj.CEStoryRecipeRunner.launch === "function"),
        );
    }

    function findStoryEventEntry(host, eventId) {
        const needle = String(eventId || "").trim();
        if (!needle) return null;
        const events = getStoryCatalogEvents(host);
        if (events.length === 0) return null;
        const exact = events.find(ev => ev && ev.eventId === needle);
        if (exact) return exact;
        return events.find(ev =>
            ev && (
                ev.legacyEventId === needle
                || (Array.isArray(ev.legacyEventIds) && ev.legacyEventIds.includes(needle))
                || (Array.isArray(ev.aliases) && ev.aliases.includes(needle))
            ),
        ) || null;
    }

    function searchStoryEventEntries(host, query, options = {}) {
        const events = getStoryCatalogEvents(host);
        if (events.length === 0) return [];
        const limit = typeof options?.limit === "number" && options.limit > 0 ? Math.trunc(options.limit) : 20;
        const triggerKindFilter = typeof options?.triggerKind === "string" && options.triggerKind !== "all"
            ? options.triggerKind.trim()
            : "";
        const q = String(query || "").trim().toLowerCase();
        const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
        const matches = [];
        for (const ev of events) {
            if (!ev || typeof ev !== "object") continue;
            if (triggerKindFilter && ev.trigger?.kind !== triggerKindFilter) continue;
            if (tokens.length > 0) {
                const hay = [
                    ev.eventId || "",
                    ev.titleZhCN || "",
                    ev.title || "",
                    ev.groupTitleZhCN || "",
                    ev.groupTitle || "",
                    ev.interactionForm || "",
                    ev.trigger?.kind || "",
                    ev.trigger?.passage || "",
                    ev.trigger?.pool || "",
                    ev.trigger?.poolEventId || "",
                    ev.trigger?.pinId || "",
                    ...(Array.isArray(ev.tags) ? ev.tags : []),
                ].join(" ").toLowerCase();
                if (!tokens.every(tok => hay.includes(tok))) continue;
            }
            matches.push(ev);
            if (matches.length >= limit) break;
        }
        return matches;
    }

    function buildStoryLaunchConfirmGuard({ mode, execOpts, setupObj, recipeRunner, entryDef, displayTitle }) {
        const isConfirmed = mode === "sandbox" || execOpts?.confirmed === true;
        let riskDeclined = false;
        let riskMessage = "";
        let chastityDeclined = false;
        let chastityMessage = "";

        const launchOpts = {
            mode,
            confirmRisk: isConfirmed
                ? () => true
                : (def, ctx) => {
                    riskDeclined = true;
                    if (typeof recipeRunner?.formatLiveRiskConfirmMessage === "function") {
                        try {
                            riskMessage = recipeRunner.formatLiveRiskConfirmMessage(def || entryDef, ctx) || "";
                        } catch (_) { /* ignore */ }
                    }
                    return false;
                },
            confirmChastityEquip: isConfirmed
                ? () => true
                : info => {
                    chastityDeclined = true;
                    const chApi = setupObj?.CEStoryChastityOverride;
                    if (typeof chApi?.formatChastityConfirmMessage === "function") {
                        try {
                            chastityMessage = chApi.formatChastityConfirmMessage(info) || "";
                        } catch (_) { /* ignore */ }
                    }
                    return false;
                },
        };

        function toNeedsConfirmation(launchRes) {
            if (isConfirmed) return null;
            const reason = launchRes?.detailReason || launchRes?.reason || "";
            if (
                reason === "chastity-confirmation-required"
                || reason === "chastity-confirmation-declined"
                || chastityDeclined
            ) {
                return {
                    ok: false,
                    needsConfirmation: true,
                    confirmReason: "live_chastity",
                    confirmMessage: chastityMessage
                        || `事件入口「${displayTitle}」的就地触发需要为当前存档临时佩戴匹配贞操装备，确认继续？`,
                    launchResult: launchRes,
                };
            }
            if (
                reason === "confirmation-required"
                || reason === "risk-confirmation-declined"
                || riskDeclined
            ) {
                return {
                    ok: false,
                    needsConfirmation: true,
                    confirmReason: "live_risk",
                    confirmMessage: riskMessage
                        || `「${displayTitle}」属于高风险就地触发事件，会直接修改当前存档且无法单步撤销，确认继续？`,
                    launchResult: launchRes,
                };
            }
            return null;
        }

        return { isConfirmed, launchOpts, toNeedsConfirmation };
    }

    function formatStoryLaunchFailure(launchRes, fallbackLabel) {
        if (!launchRes || typeof launchRes !== "object") {
            return `触发事件入口「${fallbackLabel}」失败`;
        }
        if (typeof launchRes.error === "string" && launchRes.error.trim()) {
            return launchRes.error.trim();
        }
        const reason = launchRes.detailReason || launchRes.reason || "";
        if (reason === "event-not-found") return `未在剧情事件目录中找到事件入口：${fallbackLabel}`;
        if (reason === "pool-pin-miss" || reason === "pool-pin-target-absent") {
            return `池内点播未命中目标事件「${fallbackLabel}」（当前角色前置条件可能尚未满足）`;
        }
        if (reason === "sandbox-already-active") {
            return "当前已处于沙盒试玩状态，请先退出当前沙盒后再联动触发新事件";
        }
        if (reason === "conditions-unresolved") {
            return `事件入口「${fallbackLabel}」前置条件尚未满足，无法就地触发（可尝试切换沙盒试玩模式）`;
        }
        if (reason) return `触发事件入口「${fallbackLabel}」失败（${reason}）`;
        return `触发事件入口「${fallbackLabel}」失败`;
    }

    function makeTimestampSnapshotDescriptor() {
        return {
            key: "V.timeStamp",
            read(host) {
                const V = getHostVars(host);
                const existed = Boolean(V && Object.prototype.hasOwnProperty.call(V, "timeStamp"));
                return { existed, value: existed ? V.timeStamp : undefined };
            },
            restore(host, existed, value) {
                const V = getHostVars(host);
                if (!V) return;
                if (!existed) {
                    delete V.timeStamp;
                    return;
                }
                const timeObj = getHostTime(host);
                if (timeObj && typeof timeObj.set === "function") {
                    timeObj.set(value);
                }
                V.timeStamp = value;
            },
        };
    }

    const BUILTIN_ACTION_BLOCKS = [
        // ============================================================
        // Category 1: 核心状态与生理 (core_stats)
        // ============================================================
        {
            id: "core_set_stat",
            category: "core_stats",
            title: "调整核心生理与心理数值",
            description: "将疼痛、压力、创伤、疲劳、兴奋、自控、纯洁、意识、醉酒、药物、致幻或氧气设为指定值或增减。",
            keywords: ["疼痛", "压力", "创伤", "疲劳", "兴奋", "自控", "纯洁", "意识", "醉酒", "药物", "春药", "致幻", "氧气", "核心", "状态", "pain", "stress", "trauma", "tiredness", "arousal", "control", "purity", "awareness", "drunk", "drugged", "hallucinogen", "oxygen"],
            executionKind: "instant",
            params: [
                { key: "stat", label: "状态项", type: "select", default: "pain", required: true, options: CORE_STAT_DEFS.map(d => ({ value: d.value, label: `${d.label} (${d.value})` })) },
                { key: "mode", label: "方式", type: "select", default: "set", required: true, options: [{ value: "set", label: "设为" }, { value: "delta", label: "增减" }] },
                { key: "value", label: "数值", type: "number", default: 0, min: -10000, max: 10000, step: 10, required: true },
            ],
            capturePaths(step) {
                const statKey = step?.params?.stat || "pain";
                return [`V.${statKey}`];
            },
            summarize(step) {
                const p = step?.params || {};
                const def = CORE_STAT_DEFS.find(d => d.value === p.stat) || CORE_STAT_DEFS[0];
                const val = toFiniteNumber(p.value, 0);
                return p.mode === "delta"
                    ? `${def.label} ${formatSigned(val)}`
                    : `${def.label} 设为 ${val}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const def = CORE_STAT_DEFS.find(d => d.value === p.stat);
                if (!def) return { ok: false, error: `未知状态项：${String(p.stat)}` };
                const before = toFiniteNumber(V[def.value], 0);
                const maxVal = def.maxVar ? toFiniteNumber(V[def.maxVar], def.maxDefault) : def.maxDefault;
                const amount = toFiniteNumber(p.value, 0);
                const target = p.mode === "delta" ? before + amount : amount;
                const after = clampNum(target, def.min, maxVal);
                V[def.value] = after;
                return {
                    ok: true,
                    changes: before !== after ? [`${def.label}：${before} → ${after}`] : [`${def.label}保持 ${after}`],
                };
            },
        },
        {
            id: "core_full_recovery",
            category: "core_stats",
            title: "一键全状态恢复",
            description: "清零疼痛、压力、创伤、疲劳、兴奋、醉酒、药物与致幻，补满自控与氧气，可选清除全身淤青。",
            keywords: ["恢复", "回满", "清空", "急救", "治愈", "全状态", "淤青", "健康", "heal", "recover", "clear"],
            executionKind: "instant",
            params: [
                { key: "clearBruises", label: "同时清除全身淤青", type: "boolean", default: true },
            ],
            capturePaths(step) {
                const paths = [
                    "V.pain", "V.stress", "V.trauma", "V.tiredness", "V.arousal",
                    "V.control", "V.drunk", "V.drugged", "V.hallucinogen", "V.oxygen",
                ];
                if (step?.params?.clearBruises !== false) {
                    BRUISE_KEYS.forEach(k => paths.push(`V.${k}`));
                }
                return paths;
            },
            summarize(step) {
                return step?.params?.clearBruises !== false
                    ? "全状态清空恢复（含清除淤青）"
                    : "全状态清空恢复";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const changes = [];
                const targets = [
                    ["pain", "疼痛", 0],
                    ["stress", "压力", 0],
                    ["trauma", "创伤", 0],
                    ["tiredness", "疲劳", 0],
                    ["arousal", "兴奋", 0],
                    ["control", "自控", toFiniteNumber(V.controlmax, 1000)],
                    ["drunk", "醉酒", 0],
                    ["drugged", "药物", 0],
                    ["hallucinogen", "致幻", 0],
                    ["oxygen", "氧气", toFiniteNumber(V.oxygenmax, 1200)],
                ];
                for (const [key, label, nextVal] of targets) {
                    const prev = toFiniteNumber(V[key], 0);
                    V[key] = nextVal;
                    if (prev !== nextVal) changes.push(`${label}：${prev} → ${nextVal}`);
                }
                if (step?.params?.clearBruises !== false) {
                    let clearedBruises = 0;
                    for (const key of BRUISE_KEYS) {
                        if (toFiniteNumber(V[key], 0) > 0) {
                            V[key] = 0;
                            clearedBruises += 1;
                        }
                    }
                    if (clearedBruises > 0) changes.push(`已清除 ${clearedBruises} 处淤青`);
                }
                return {
                    ok: true,
                    changes: changes.length > 0 ? changes : ["核心状态已处于最佳水平"],
                };
            },
        },

        // ============================================================
        // Category 2: 衣物与随身道具 (clothing_items)
        // ============================================================
        {
            id: "clothing_dry_all",
            category: "clothing_items",
            title: "烘干全部衣物",
            description: "将上下外衣与上下内衣的湿度及湿透阶段全部清零（等同于彻底烘干）。",
            keywords: ["烘干", "烘干衣物", "衣物", "干燥", "湿身", "湿度", "dry", "wet", "clothes"],
            executionKind: "instant",
            params: [],
            capturePaths() {
                return WET_KEYS.map(k => `V.${k}`);
            },
            summarize() {
                return "烘干全部衣物";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                let anyWet = false;
                for (const key of WET_KEYS) {
                    if (toFiniteNumber(V[key], 0) > 0) anyWet = true;
                    V[key] = 0;
                }
                return {
                    ok: true,
                    changes: [anyWet ? "衣物已全部烘干" : "衣物本就干燥"],
                };
            },
        },
        {
            id: "clothing_repair_worn",
            category: "clothing_items",
            title: "修复身上衣物耐久",
            description: "将当前穿戴衣物的耐久度修复至基础上限，不会降低已强化衣物的超高耐久。",
            keywords: ["修复", "修复衣物", "修补", "修补衣物", "衣物", "耐久", "破损", "repair", "clothes", "integrity"],
            executionKind: "instant",
            params: [
                { key: "slot", label: "修复部位", type: "select", default: "all", required: true, options: CLOTHING_SLOT_OPTIONS },
            ],
            capturePaths(step, host) {
                const V = getHostVars(host);
                if (!V || !V.worn || typeof V.worn !== "object") return [];
                const target = step?.params?.slot || "all";
                const slots = target === "all" ? REPAIR_ALL_SLOTS : [target];
                return slots
                    .filter(slot => V.worn[slot] && typeof V.worn[slot] === "object")
                    .map(slot => `V.worn.${slot}.integrity`);
            },
            summarize(step) {
                const slot = step?.params?.slot || "all";
                if (slot === "all") return "修复全身穿戴衣物耐久";
                return `修复 ${findOptionLabel(CLOTHING_SLOT_OPTIONS, slot)} 耐久`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V || !V.worn || typeof V.worn !== "object") {
                    return { ok: false, error: "当前未检测到穿戴衣物数据" };
                }
                const setupObj = getHostSetup(host);
                const target = step?.params?.slot || "all";
                const slots = target === "all" ? REPAIR_ALL_SLOTS : [target];
                let repairedCount = 0;
                for (const slot of slots) {
                    const item = V.worn[slot];
                    if (!item || typeof item !== "object") continue;
                    if (item.variable === "naked" || item.name === "naked") continue;
                    const slotList = Array.isArray(setupObj?.clothes?.[slot]) ? setupObj.clothes[slot] : null;
                    const proto = slotList ? slotList.find(c => c && c.variable === item.variable) : null;
                    const maxIntegrity = toFiniteNumber(
                        proto?.integrity_max ?? proto?.integrity ?? item.integrity_max,
                        0,
                    );
                    const curIntegrity = toFiniteNumber(item.integrity, 0);
                    if (maxIntegrity > 0 && curIntegrity < maxIntegrity) {
                        item.integrity = maxIntegrity;
                        repairedCount += 1;
                    }
                }
                return {
                    ok: true,
                    changes: [repairedCount > 0 ? `已修复 ${repairedCount} 件衣物耐久` : "当前穿戴衣物均无需修复"],
                };
            },
        },
        {
            id: "item_refill_spray",
            category: "clothing_items",
            title: "防狼喷雾补满 / 设定",
            description: "立即补满防狼喷雾次数，或将喷雾次数及上限设定为指定值。",
            keywords: ["喷雾", "防狼喷雾", "补满喷雾", "辣椒水", "道具", "spray", "pepper"],
            executionKind: "instant",
            params: [
                { key: "mode", label: "方式", type: "select", default: "refill", required: true, options: [{ value: "refill", label: "补满（至少保底次数）" }, { value: "set", label: "设定为指定次数" }] },
                { key: "amount", label: "次数", type: "number", default: 3, min: 0, max: 99, step: 1, required: true },
            ],
            capturePaths() {
                return ["V.spray", "V.spraymax"];
            },
            summarize(step) {
                const p = step?.params || {};
                const amt = Math.max(0, Math.trunc(toFiniteNumber(p.amount, 3)));
                return p.mode === "set" ? `防狼喷雾设为 ${amt} 次` : `补满防狼喷雾（保底 ${amt} 次）`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const amt = clampNum(Math.trunc(toFiniteNumber(p.amount, 3)), 0, 99);
                const before = toFiniteNumber(V.spray, 0);
                const curMax = toFiniteNumber(V.spraymax, 0);
                if (p.mode === "set") {
                    if (amt > curMax) V.spraymax = amt;
                    V.spray = amt;
                } else {
                    const nextMax = Math.max(curMax, amt);
                    V.spraymax = nextMax;
                    V.spray = nextMax;
                }
                return {
                    ok: true,
                    changes: [`防狼喷雾：${before} → ${V.spray}（上限 ${V.spraymax}）`],
                };
            },
        },
        {
            id: "item_condoms",
            category: "clothing_items",
            title: "调整避孕套数量",
            description: "增加或设定随身携带的避孕套数量（$condoms）。",
            keywords: ["避孕套", "安全套", "道具", "condom", "condoms"],
            executionKind: "instant",
            params: [
                { key: "mode", label: "方式", type: "select", default: "add", required: true, options: [{ value: "add", label: "增加" }, { value: "set", label: "设为" }] },
                { key: "amount", label: "数量", type: "number", default: 5, min: 0, max: 999, step: 1, required: true },
            ],
            capturePaths() {
                return ["V.condoms"];
            },
            summarize(step) {
                const p = step?.params || {};
                const amt = Math.max(0, Math.trunc(toFiniteNumber(p.amount, 5)));
                return p.mode === "set" ? `避孕套设为 ${amt} 个` : `避孕套 +${amt} 个`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const before = toFiniteNumber(V.condoms, 0);
                const amt = clampNum(Math.trunc(toFiniteNumber(p.amount, 5)), 0, 999);
                V.condoms = p.mode === "set" ? amt : clampNum(before + amt, 0, 999);
                return {
                    ok: true,
                    changes: [`避孕套：${before} → ${V.condoms}`],
                };
            },
        },
        {
            id: "item_lube",
            category: "clothing_items",
            title: "补充随身润滑剂",
            description: "向随身情趣道具栏添加满次数（每瓶 3 次）的便携润滑剂。",
            keywords: ["润滑剂", "润滑液", "道具", "lube", "lubricant"],
            executionKind: "instant",
            params: [
                { key: "bottles", label: "添加瓶数", type: "number", default: 1, min: 1, max: 20, step: 1, required: true },
            ],
            capturePaths() {
                return ["V.player.inventory.sextoys.lube"];
            },
            summarize(step) {
                const count = clampNum(Math.trunc(toFiniteNumber(step?.params?.bottles, 1)), 1, 20);
                return `补充 ${count} 瓶随身润滑剂`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const setupObj = getHostSetup(host);
                const count = clampNum(Math.trunc(toFiniteNumber(step?.params?.bottles, 1)), 1, 20);
                if (!V.player || typeof V.player !== "object") V.player = {};
                if (!V.player.inventory || typeof V.player.inventory !== "object") V.player.inventory = {};
                if (!V.player.inventory.sextoys || typeof V.player.inventory.sextoys !== "object") {
                    V.player.inventory.sextoys = {};
                }
                if (!Array.isArray(V.player.inventory.sextoys.lube)) {
                    V.player.inventory.sextoys.lube = [];
                }
                const setupLube = Array.isArray(setupObj?.sextoys)
                    ? setupObj.sextoys.find(t => t && t.name === "lube")
                    : null;
                const beforeLen = V.player.inventory.sextoys.lube.length;
                for (let i = 0; i < count; i++) {
                    V.player.inventory.sextoys.lube.push({
                        index: setupLube?.index ?? 8,
                        colour: setupLube?.default_colour || "pink",
                        name: "lube",
                        namecap: setupLube?.namecap || "Lube",
                        worn: false,
                        type: Array.isArray(setupLube?.type) ? setupLube.type.slice() : ["lube"],
                        size: setupLube?.size ?? 3,
                        carried: true,
                        state: "removed",
                        state_base: "worn",
                        uses: setupLube?.uses ?? 3,
                    });
                }
                return {
                    ok: true,
                    changes: [`随身润滑剂：${beforeLen} 瓶 → ${V.player.inventory.sextoys.lube.length} 瓶`],
                };
            },
        },
        {
            id: "item_open_wardrobe",
            category: "clothing_items",
            title: "打开便携衣柜",
            description: "立即唤起模组内置的便携衣柜界面（不触发剧情过场）。",
            keywords: ["衣柜", "便携衣柜", "换装", "衣服", "wardrobe"],
            executionKind: "instant",
            params: [],
            capturePaths() {
                return [];
            },
            summarize() {
                return "打开便携衣柜";
            },
            execute(step, host) {
                const wardrobe = getHostSetup(host)?.CEPortableWardrobe;
                if (!wardrobe || typeof wardrobe.open !== "function") {
                    return { ok: false, error: "便携衣柜模块未就绪" };
                }
                wardrobe.open();
                return { ok: true, changes: ["已打开便携衣柜"] };
            },
        },

        // ============================================================
        // Category 3: 经济与时间 (economy_time)
        // ============================================================
        {
            id: "economy_money",
            category: "economy_time",
            title: "调整 / 设定金钱",
            description: "以英镑（£）为单位增加、减少或设定当前现金（自动换算为游戏内部便士单位）。",
            keywords: ["金钱", "钱", "英镑", "现金", "经济", "money", "cash", "pound"],
            executionKind: "instant",
            params: [
                { key: "mode", label: "方式", type: "select", default: "add", required: true, options: [{ value: "add", label: "增减" }, { value: "set", label: "设为" }] },
                { key: "pounds", label: "金额（英镑 £）", type: "number", default: 500, min: -1000000, max: 10000000, step: 50, required: true },
            ],
            capturePaths() {
                return ["V.money"];
            },
            summarize(step) {
                const p = step?.params || {};
                const pounds = toFiniteNumber(p.pounds, 0);
                return p.mode === "set" ? `金钱设为 £${pounds}` : `金钱 ${pounds >= 0 ? `+£${pounds}` : `-£${Math.abs(pounds)}`}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const before = toFiniteNumber(V.money, 0);
                const penceDelta = Math.round(toFiniteNumber(p.pounds, 0) * 100);
                const after = Math.max(0, p.mode === "set" ? penceDelta : before + penceDelta);
                V.money = after;
                return {
                    ok: true,
                    changes: [`金钱：${formatPounds(before)} → ${formatPounds(after)}`],
                };
            },
        },
        {
            id: "economy_bailey_rent",
            category: "economy_time",
            title: "调整贝利房租",
            description: "清零或设定本期贝利房租金额（$rentMoney），或延长交租剩余天数（$rentTime）。",
            keywords: ["贝利", "房租", "租金", "欠款", "天数", "bailey", "rent", "rentMoney", "rentTime"],
            executionKind: "instant",
            params: [
                {
                    key: "mode",
                    label: "调整项目",
                    type: "select",
                    default: "clear_rent",
                    required: true,
                    options: [
                        { value: "clear_rent", label: "清零本期房租" },
                        { value: "set_rent", label: "设定房租金额（英镑 £）" },
                        { value: "extend_days", label: "延长交租天数" },
                        { value: "set_days", label: "设定剩余交租天数" },
                    ],
                },
                { key: "amount", label: "数值（£ 或 天）", type: "number", default: 7, min: 0, max: 100000, step: 1, required: false },
            ],
            capturePaths() {
                return ["V.rentMoney", "V.rentTime"];
            },
            summarize(step) {
                const p = step?.params || {};
                const amt = Math.max(0, toFiniteNumber(p.amount, 0));
                if (p.mode === "set_rent") return `贝利房租设为 £${amt}`;
                if (p.mode === "extend_days") return `贝利交租剩余天数 +${Math.trunc(amt)} 天`;
                if (p.mode === "set_days") return `贝利交租剩余天数设为 ${Math.trunc(amt)} 天`;
                return "清零本期贝利房租";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const amt = Math.max(0, toFiniteNumber(p.amount, 0));
                if (p.mode === "set_rent") {
                    const before = toFiniteNumber(V.rentMoney, 0);
                    V.rentMoney = Math.round(amt * 100);
                    return { ok: true, changes: [`贝利房租：${formatPounds(before)} → ${formatPounds(V.rentMoney)}`] };
                }
                if (p.mode === "extend_days") {
                    const before = toFiniteNumber(V.rentTime, 0);
                    V.rentTime = before + Math.trunc(amt);
                    return { ok: true, changes: [`交租剩余天数：${before} 天 → ${V.rentTime} 天`] };
                }
                if (p.mode === "set_days") {
                    const before = toFiniteNumber(V.rentTime, 0);
                    V.rentTime = Math.trunc(amt);
                    return { ok: true, changes: [`交租剩余天数：${before} 天 → ${V.rentTime} 天`] };
                }
                const before = toFiniteNumber(V.rentMoney, 0);
                V.rentMoney = 0;
                return { ok: true, changes: [`贝利房租：${formatPounds(before)} → £0`] };
            },
        },
        {
            id: "time_advance",
            category: "economy_time",
            title: "快进 / 回拨时间",
            description: "按小时与分钟相对调整当前时间戳（支持即时生效与单步撤销）。",
            keywords: ["时间", "快进", "跳过时间", "小时", "分钟", "time", "pass", "advance"],
            executionKind: "instant",
            params: [
                { key: "hours", label: "小时", type: "number", default: 1, min: -24, max: 24, step: 1, required: true },
                { key: "minutes", label: "分钟", type: "number", default: 0, min: -59, max: 59, step: 5, required: true },
            ],
            capturePaths() {
                return [makeTimestampSnapshotDescriptor()];
            },
            summarize(step) {
                const p = step?.params || {};
                const h = Math.trunc(toFiniteNumber(p.hours, 0));
                const m = Math.trunc(toFiniteNumber(p.minutes, 0));
                const parts = [];
                if (h !== 0) parts.push(`${formatSigned(h)} 小时`);
                if (m !== 0) parts.push(`${formatSigned(m)} 分钟`);
                return parts.length > 0 ? `调整时间 ${parts.join(" ")}` : "时间保持不变";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const h = clampNum(Math.trunc(toFiniteNumber(p.hours, 0)), -24, 24);
                const m = clampNum(Math.trunc(toFiniteNumber(p.minutes, 0)), -59, 59);
                const deltaSec = (h * 3600) + (m * 60);
                const curTs = toFiniteNumber(V.timeStamp, 0);
                const nextTs = curTs + deltaSec;
                const timeObj = getHostTime(host);
                if (timeObj && typeof timeObj.set === "function") {
                    timeObj.set(nextTs);
                } else {
                    V.timeStamp = nextTs;
                }
                const hh = String(timeObj?.hour ?? Math.floor((Math.max(0, V.timeStamp) / 3600) % 24)).padStart(2, "0");
                const mm = String(timeObj?.minute ?? Math.floor((Math.max(0, V.timeStamp) % 3600) / 60)).padStart(2, "0");
                return {
                    ok: true,
                    changes: [`时间已调整至 ${hh}:${mm}`],
                };
            },
        },
        {
            id: "time_set_clock",
            category: "economy_time",
            title: "设定当日时刻",
            description: "将游戏时钟直接设定为当天的指定时:分（如 08:00、15:00、21:00）。",
            keywords: ["时钟", "时刻", "时间", "设定时间", "白天", "夜晚", "clock", "hour", "minute"],
            executionKind: "instant",
            params: [
                { key: "hour", label: "小时 (0-23)", type: "number", default: 8, min: 0, max: 23, step: 1, required: true },
                { key: "minute", label: "分钟 (0-59)", type: "number", default: 0, min: 0, max: 59, step: 5, required: true },
            ],
            capturePaths() {
                return [makeTimestampSnapshotDescriptor()];
            },
            summarize(step) {
                const p = step?.params || {};
                const hh = String(clampNum(Math.trunc(toFiniteNumber(p.hour, 8)), 0, 23)).padStart(2, "0");
                const mm = String(clampNum(Math.trunc(toFiniteNumber(p.minute, 0)), 0, 59)).padStart(2, "0");
                return `时间设为 ${hh}:${mm}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const hour = clampNum(Math.trunc(toFiniteNumber(p.hour, 8)), 0, 23);
                const minute = clampNum(Math.trunc(toFiniteNumber(p.minute, 0)), 0, 59);
                const timeObj = getHostTime(host);
                if (timeObj && typeof timeObj.setTime === "function") {
                    timeObj.setTime(hour, minute);
                } else {
                    const curTs = toFiniteNumber(V.timeStamp, 0);
                    const dayStart = Math.floor(curTs / 86400) * 86400;
                    V.timeStamp = dayStart + (hour * 3600) + (minute * 60);
                }
                const hh = String(hour).padStart(2, "0");
                const mm = String(minute).padStart(2, "0");
                return {
                    ok: true,
                    changes: [`当日时间已设为 ${hh}:${mm}`],
                };
            },
        },

        // ============================================================
        // Category 4: NPC 关系 (npc_relations)
        // ============================================================
        {
            id: "npc_adjust_stat",
            category: "npc_relations",
            title: "调整具名 NPC 关系",
            description: "调整 32 位具名 NPC 的好感、性欲、支配度、愤怒、信任、嫉妒或创伤。",
            keywords: ["NPC", "关系", "好感", "爱意", "性欲", "支配", "愤怒", "信任", "嫉妒", "罗宾", "惠特尼", "凯拉尔", "悉尼", "伊甸", "艾弗里", "贝利", "黑狼", "巨鹰", "艾利克斯", "格威兰", "love", "lust", "dom", "rage", "trust", "jealousy"],
            executionKind: "instant",
            params: [
                { key: "npc", label: "目标 NPC", type: "select", default: "Robin", required: true, options: NAMED_NPC_OPTIONS },
                { key: "stat", label: "关系属性", type: "select", default: "love", required: true, options: NPC_STAT_OPTIONS },
                { key: "mode", label: "方式", type: "select", default: "delta", required: true, options: [{ value: "delta", label: "增减" }, { value: "set", label: "设为" }] },
                { key: "value", label: "数值", type: "number", default: 20, min: -200, max: 200, step: 5, required: true },
            ],
            capturePaths(step, host) {
                const p = step?.params || {};
                const npcName = p.npc || "Robin";
                const statKey = p.stat || "love";
                const ref = resolveNamedNpcRef(host, npcName);
                if (!ref) return [];
                if (ref.vPathPrefix) {
                    return [`${ref.vPathPrefix}.${statKey}`];
                }
                return [{
                    key: `C.npc.${npcName}.${statKey}`,
                    read(h) {
                        const r = resolveNamedNpcRef(h, npcName);
                        if (!r || !r.npcObj) return { existed: false, value: undefined };
                        const existed = Object.prototype.hasOwnProperty.call(r.npcObj, statKey);
                        return { existed, value: existed ? r.npcObj[statKey] : undefined };
                    },
                    restore(h, existed, val) {
                        const r = resolveNamedNpcRef(h, npcName);
                        if (!r || !r.npcObj) return;
                        if (existed) r.npcObj[statKey] = val;
                        else delete r.npcObj[statKey];
                    },
                }];
            },
            summarize(step) {
                const p = step?.params || {};
                const npcLabel = findOptionLabel(NAMED_NPC_OPTIONS, p.npc || "Robin");
                const statDef = NPC_STAT_OPTIONS.find(s => s.value === p.stat) || NPC_STAT_OPTIONS[0];
                const val = toFiniteNumber(p.value, 0);
                return p.mode === "set"
                    ? `${npcLabel} ${statDef.label.split(" ")[0]} 设为 ${val}`
                    : `${npcLabel} ${statDef.label.split(" ")[0]} ${formatSigned(val)}`;
            },
            execute(step, host) {
                const p = step?.params || {};
                const npcName = p.npc || "Robin";
                const statDef = NPC_STAT_OPTIONS.find(s => s.value === p.stat);
                if (!statDef) return { ok: false, error: `未知 NPC 属性：${String(p.stat)}` };
                const ref = resolveNamedNpcRef(host, npcName);
                if (!ref || !ref.npcObj) {
                    return { ok: false, error: `当前存档中未找到具名 NPC：${npcName}` };
                }
                const before = toFiniteNumber(ref.npcObj[statDef.value], 0);
                const val = toFiniteNumber(p.value, 0);
                const after = clampNum(p.mode === "set" ? val : before + val, statDef.min, statDef.max);
                ref.npcObj[statDef.value] = after;
                const npcShort = findOptionLabel(NAMED_NPC_OPTIONS, npcName).split(" ")[0];
                const statShort = statDef.label.split(" ")[0];
                return {
                    ok: true,
                    changes: [`${npcShort} ${statShort}：${before} → ${after}`],
                };
            },
        },

        // ============================================================
        // Category 5: 特质转化与贞洁 (traits_transform)
        // ============================================================
        {
            id: "transform_build",
            category: "traits_transform",
            title: "调整转化点数",
            description: "设定或增减天使、堕天使、恶魔、狼、猫、奶牛、哈比或狐狸的转化积累点数（0–100）。",
            keywords: ["转化", "天使", "堕天使", "恶魔", "狼", "猫", "奶牛", "哈比", "鸟", "狐狸", "点数", "transform", "angel", "demon", "wolf", "cat", "cow", "bird", "fox"],
            executionKind: "instant",
            params: [
                { key: "transform", label: "转化类型", type: "select", default: "angelbuild", required: true, options: TRANSFORM_OPTIONS },
                { key: "mode", label: "方式", type: "select", default: "set", required: true, options: [{ value: "set", label: "设为" }, { value: "delta", label: "增减" }] },
                { key: "value", label: "点数 (0-100)", type: "number", default: 50, min: -100, max: 100, step: 5, required: true },
            ],
            capturePaths(step) {
                const key = step?.params?.transform || "angelbuild";
                return [`V.${key}`];
            },
            summarize(step) {
                const p = step?.params || {};
                const label = findOptionLabel(TRANSFORM_OPTIONS, p.transform || "angelbuild").split(" ")[0];
                const val = toFiniteNumber(p.value, 0);
                return p.mode === "delta" ? `${label} ${formatSigned(val)}` : `${label} 设为 ${val}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const opt = TRANSFORM_OPTIONS.find(o => o.value === p.transform);
                if (!opt) return { ok: false, error: `未知转化类型：${String(p.transform)}` };
                const before = toFiniteNumber(V[opt.value], 0);
                const val = toFiniteNumber(p.value, 0);
                const after = clampNum(p.mode === "delta" ? before + val : val, 0, 100);
                V[opt.value] = after;
                return {
                    ok: true,
                    changes: [`${opt.label.split(" ")[0]}：${before} → ${after}`],
                };
            },
        },
        {
            id: "trait_chastity_unlock",
            category: "traits_transform",
            title: "解除当前贞操装置",
            description: "立即卸下当前佩戴的贞操带 / 贞操笼并恢复为无穿戴状态（支持单步撤销恢复原装备）。",
            keywords: ["贞操", "贞操带", "贞操笼", "解锁", "解除贞操", "卸下", "chastity", "unlock", "genitals"],
            executionKind: "instant",
            params: [],
            capturePaths() {
                return ["V.worn.genitals"];
            },
            summarize() {
                return "解除当前贞操装置";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                if (!V.worn || typeof V.worn !== "object") V.worn = {};
                const prevName = V.worn.genitals?.name || "naked";
                V.worn.genitals = createNakedGenitals(host);
                return {
                    ok: true,
                    changes: [prevName && prevName !== "naked" ? `已解除贞操装置（${prevName}）` : "当前未佩戴贞操装置"],
                };
            },
        },
        {
            id: "trait_fangs",
            category: "traits_transform",
            title: "切换獠牙特质",
            description: "开启或关闭角色的獠牙外观特质（$transformationParts.traits.fangs）。",
            keywords: ["獠牙", "尖牙", "特质", "外观", "fangs", "trait"],
            executionKind: "instant",
            params: [
                { key: "state", label: "獠牙状态", type: "select", default: "default", required: true, options: [{ value: "default", label: "显示獠牙" }, { value: "disabled", label: "关闭獠牙" }] },
            ],
            capturePaths() {
                return ["V.transformationParts.traits.fangs"];
            },
            summarize(step) {
                return step?.params?.state === "disabled" ? "关闭獠牙特质" : "开启獠牙特质";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                if (!V.transformationParts || typeof V.transformationParts !== "object") V.transformationParts = {};
                if (!V.transformationParts.traits || typeof V.transformationParts.traits !== "object") {
                    V.transformationParts.traits = {};
                }
                const nextState = step?.params?.state === "disabled" ? "disabled" : "default";
                V.transformationParts.traits.fangs = nextState;
                return {
                    ok: true,
                    changes: [nextState === "default" ? "已开启獠牙特质" : "已关闭獠牙特质"],
                };
            },
        },
        {
            id: "trait_clear_hypnosis",
            category: "traits_transform",
            title: "清除催眠暗示与特质",
            description: "清除全部催眠深度与催眠特质，或定向去除指定催眠特质（如渴望、炫耀、异种癖等）。",
            keywords: ["催眠", "清除催眠", "暗示", "渴望", "炫耀", "异种癖", "特质", "hypnosis"],
            executionKind: "instant",
            params: [
                { key: "target", label: "清除范围", type: "select", default: "all", required: true, options: HYPNOSIS_TARGET_OPTIONS },
            ],
            capturePaths() {
                return ["V.hypnosis", "V.hypnosis_traits"];
            },
            summarize(step) {
                const target = step?.params?.target || "all";
                if (target === "all") return "清除全部催眠暗示与特质";
                return `去除催眠${findOptionLabel(HYPNOSIS_TARGET_OPTIONS, target).split(" ")[0]}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const target = step?.params?.target || "all";
                if (!V.hypnosis_traits || typeof V.hypnosis_traits !== "object") V.hypnosis_traits = {};
                if (target === "all") {
                    V.hypnosis = 0;
                    V.hypnosis_traits = {};
                    return { ok: true, changes: ["已清除全部催眠暗示与催眠特质"] };
                }
                delete V.hypnosis_traits[target];
                return {
                    ok: true,
                    changes: [`已去除催眠${findOptionLabel(HYPNOSIS_TARGET_OPTIONS, target).split(" ")[0]}`],
                };
            },
        },
        {
            id: "trait_restore_virginity",
            category: "traits_transform",
            title: "恢复贞洁记录",
            description: "恢复全部或指定部位的贞洁记录（$player.virginity）。",
            keywords: ["贞洁", "纯洁", "初吻", "恢复贞洁", "virginity", "purity"],
            executionKind: "instant",
            params: [
                { key: "target", label: "恢复项目", type: "select", default: "all", required: true, options: VIRGINITY_TARGET_OPTIONS },
            ],
            capturePaths() {
                return ["V.player.virginity"];
            },
            summarize(step) {
                const target = step?.params?.target || "all";
                if (target === "all") return "恢复全部贞洁记录";
                return `恢复 ${findOptionLabel(VIRGINITY_TARGET_OPTIONS, target).split(" ")[0]}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                if (!V.player || typeof V.player !== "object") V.player = {};
                if (!V.player.virginity || typeof V.player.virginity !== "object") V.player.virginity = {};
                const target = step?.params?.target || "all";
                const keys = target === "all"
                    ? ["vaginal", "penile", "anal", "oral", "kiss", "handholding", "temple"]
                    : [target];
                for (const k of keys) {
                    V.player.virginity[k] = true;
                }
                return {
                    ok: true,
                    changes: [target === "all" ? "已恢复全部贞洁记录" : `已恢复 ${findOptionLabel(VIRGINITY_TARGET_OPTIONS, target).split(" ")[0]}`],
                };
            },
        },

        // ============================================================
        // Category 6: 安全地点传送 (safe_teleport)
        // ============================================================
        {
            id: "teleport_safe_location",
            category: "safe_teleport",
            title: "安全地点传送",
            description: "直接传送至经核验的安全常见地点（会触发场景跳转，跳转后无法使用单步撤销）。",
            keywords: ["传送", "地点", "瞬移", "回家", "卧室", "孤儿院", "宅邸街", "商业街", "高街", "市政厅", "湖畔", "圣殿", "学校", "医院", "teleport", "Bedroom", "Orphanage", "Lake Shore"],
            executionKind: "scene-jump",
            params: [
                { key: "passage", label: "目标地点", type: "select", default: "Bedroom", required: true, options: SAFE_LOCATION_OPTIONS },
            ],
            capturePaths() {
                return [];
            },
            summarize(step) {
                const passage = step?.params?.passage || "Bedroom";
                return `安全传送至 ${findOptionLabel(SAFE_LOCATION_OPTIONS, passage)}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                const passage = String(step?.params?.passage || "Bedroom").trim();
                const label = findOptionLabel(SAFE_LOCATION_OPTIONS, passage);

                const storyObj = getHostStory(host);
                const engineObj = getHostEngine(host);

                if (storyObj && typeof storyObj.has === "function" && !storyObj.has(passage)) {
                    return { ok: false, error: `目标场景不存在：${passage}` };
                }

                const fullMapTp = getHostSetup(host)?.CEFullMapTeleport;
                if (fullMapTp && typeof fullMapTp.teleportTo === "function") {
                    if (typeof fullMapTp.classifyTeleport === "function" && V) {
                        const decision = fullMapTp.classifyTeleport(V, passage);
                        if (decision && decision.action === "block") {
                            return { ok: false, error: decision.reason || "当前位置禁止传送" };
                        }
                    }
                    fullMapTp.teleportTo(passage, { skipConfirmation: true, window: host });
                    return { ok: true, jumpedTo: passage, changes: [`已传送至 ${label}`] };
                }

                if (engineObj && typeof engineObj.play === "function") {
                    try {
                        if (typeof host.closeOverlay === "function") host.closeOverlay();
                    } catch (_) { /* ignore */ }
                    engineObj.play(passage);
                    return { ok: true, jumpedTo: passage, changes: [`已传送至 ${label}`] };
                }

                return { ok: false, error: "当前环境缺少传送或场景跳转接口" };
            },
        },

        // ============================================================
        // Category 7: 地点与联动触发 (teleport_event)
        // ============================================================
        {
            id: "trigger_event_entry",
            category: "teleport_event",
            title: "联动触发事件入口",
            description: "单向联动剧情事件启动器，可搜索并触发目录中任意事件入口（支持就地触发 / 沙盒试玩与池内点播，可与前后置状态积木组合成连招）。",
            keywords: ["剧情", "事件", "事件入口", "启动器", "联动", "池内点播", "沙盒", "场景", "trigger_event_entry", "story", "launcher", "pool-pin"],
            executionKind: "scene-jump",
            params: [
                { key: "eventId", label: "剧情事件入口", type: "event_entry", default: "", required: true, placeholder: "搜索或输入事件入口 ID（如 dol-0.5.13.8:passage:farm-intro）" },
                {
                    key: "mode",
                    label: "体验模式",
                    type: "select",
                    default: "live",
                    required: false,
                    options: [
                        { value: "live", label: "就地触发 (live)" },
                        { value: "sandbox", label: "沙盒试玩 (sandbox)" },
                    ],
                },
                { key: "label", label: "显示名称（可选）", type: "text", default: "", required: false, placeholder: "自动使用事件入口中文名" },
            ],
            capturePaths() {
                return [];
            },
            summarize(step) {
                const p = step?.params || {};
                const modeLabel = p.mode === "sandbox" ? "沙盒试玩" : "就地触发";
                const title = (typeof p.label === "string" && p.label.trim())
                    || (typeof p.eventId === "string" && p.eventId.trim())
                    || "未选择事件入口";
                return `联动触发事件入口：${title}（${modeLabel}）`;
            },
            execute(step, host, execOpts = {}) {
                const setupObj = getHostSetup(host);
                const p = step?.params || {};
                const eventId = String(p.eventId || "").trim();
                if (!eventId) {
                    return { ok: false, error: "请选择或填写要联动的事件入口 ID" };
                }
                const mode = p.mode === "sandbox" ? "sandbox" : "live";
                const recipeRunner = setupObj?.CEStoryRecipeRunner;
                const storyEvents = setupObj?.CEStoryEvents;
                const hasRunner = Boolean(recipeRunner && typeof recipeRunner.launch === "function");
                const hasFacade = Boolean(storyEvents && typeof storyEvents.launch === "function");

                if (!hasRunner && !hasFacade) {
                    return { ok: false, error: "剧情事件启动器未就绪或未挂载，无法联动触发该事件入口" };
                }

                const entryDef = findStoryEventEntry(host, eventId);
                const displayTitle = (typeof p.label === "string" && p.label.trim())
                    || entryDef?.titleZhCN
                    || entryDef?.title
                    || eventId;

                const confirmGuard = buildStoryLaunchConfirmGuard({
                    mode,
                    execOpts,
                    setupObj,
                    recipeRunner,
                    entryDef,
                    displayTitle,
                });

                let launchRes = null;
                try {
                    if (hasRunner && entryDef) {
                        launchRes = recipeRunner.launch(entryDef, confirmGuard.launchOpts);
                    } else if (hasFacade) {
                        launchRes = storyEvents.launch(eventId, confirmGuard.launchOpts);
                    } else {
                        return { ok: false, error: `未在剧情事件目录中找到事件入口：${eventId}` };
                    }
                } catch (err) {
                    return { ok: false, error: `联动触发事件入口异常：${String(err?.message || err || "未知错误")}` };
                }

                if (!launchRes || launchRes.ok !== true) {
                    const confirmNeeded = confirmGuard.toNeedsConfirmation(launchRes);
                    if (confirmNeeded) return confirmNeeded;
                    return {
                        ok: false,
                        error: formatStoryLaunchFailure(launchRes, displayTitle),
                        launchResult: launchRes,
                    };
                }

                closeOverlayIfOpen(host);
                const modeText = mode === "sandbox" ? "沙盒试玩" : "就地触发";
                return {
                    ok: true,
                    jumpedTo: launchRes.targetPassage || eventId,
                    eventId,
                    mode,
                    launchResult: launchRes,
                    changes: [`已通过剧情事件启动器（${modeText}）进入「${displayTitle}」`],
                };
            },
        },
        {
            id: "play_scene_passage",
            category: "teleport_event",
            title: "深层玩法场景直达",
            description: "校验目标场景存在后应用安全前置状态（含可选池内点播），关闭覆盖层并跳转至目标 Passage（触发场景，不可单步撤销）。",
            keywords: ["场景", "直达", "跳转", "剧情", "池内点播", "深层", "passage", "play_scene_passage", "poolPin"],
            executionKind: "scene-jump",
            params: [
                { key: "passage", label: "目标场景名 (Passage)", type: "text", default: "", required: false, placeholder: "例如：Lake Ruin Box" },
                { key: "label", label: "中文场景说明（可选）", type: "text", default: "", required: false },
                { key: "preSetup", label: "前置状态配置 (JSON，可选)", type: "json", required: false },
                { key: "poolPin", label: "池内点播配置 (JSON，可选)", type: "json", required: false },
            ],
            capturePaths() {
                return [];
            },
            summarize(step) {
                const p = step?.params || {};
                const title = (typeof p.label === "string" && p.label.trim())
                    || (typeof p.passage === "string" && p.passage.trim())
                    || (typeof p.poolPin?.passage === "string" && p.poolPin.passage.trim())
                    || (typeof p.poolPin?.targetId === "string" && p.poolPin.targetId.trim())
                    || "指定场景";
                return p.poolPin?.targetId ? `直达场景并点播：${title}` : `直达场景：${title}`;
            },
            execute(step, host, execOpts = {}) {
                const V = getHostVars(host);
                const setupObj = getHostSetup(host);
                const p = step?.params || {};
                const poolPin = p.poolPin && typeof p.poolPin === "object" ? p.poolPin : null;
                const targetPassage = String(p.passage || poolPin?.passage || "").trim();
                const displayLabel = (typeof p.label === "string" && p.label.trim()) || targetPassage || String(poolPin?.targetId || "目标场景");

                if (!targetPassage && !poolPin?.targetId) {
                    return { ok: false, error: "缺少目标场景名称 (passage)" };
                }

                // Verify passage existence BEFORE applying any preSetup mutations
                const storyObj = getHostStory(host);
                const engineObj = getHostEngine(host);
                if (targetPassage && storyObj && typeof storyObj.has === "function" && !storyObj.has(targetPassage)) {
                    return { ok: false, error: `目标场景不存在：${targetPassage}` };
                }

                // Fail-closed Pool Pin guard BEFORE applying any preSetup mutations (ADR-0001)
                const hasPoolPinTarget = Boolean(poolPin && typeof poolPin.targetId === "string" && poolPin.targetId.trim());
                const hasRecipeRunner = Boolean(setupObj?.CEStoryRecipeRunner && typeof setupObj.CEStoryRecipeRunner.launch === "function");
                const hasPoolPinRuntime = Boolean(setupObj?.CEStoryPoolPin && typeof setupObj.CEStoryPoolPin.createHandler === "function");
                if (hasPoolPinTarget && !hasRecipeRunner && !hasPoolPinRuntime) {
                    return {
                        ok: false,
                        error: "池内点播运行时未就绪（缺少 CEStoryPoolPin / CEStoryRecipeRunner），已中止以避免随机降级",
                    };
                }

                // Pre-validate all preSetup.vars paths BEFORE mutating anything
                const preSetup = p.preSetup && typeof p.preSetup === "object" ? p.preSetup : null;
                const parsedVars = [];
                if (preSetup && preSetup.vars && typeof preSetup.vars === "object" && !Array.isArray(preSetup.vars)) {
                    for (const [rawKey, val] of Object.entries(preSetup.vars)) {
                        const parsed = parseSafeVarPath(rawKey);
                        if (!parsed.ok) {
                            return { ok: false, error: `前置变量路径无效（${rawKey}）：${parsed.error}` };
                        }
                        parsedVars.push({ segments: parsed.segments, value: val });
                    }
                }

                // Snapshot preSetup targets when unconfirmed pool-pin via CEStoryRecipeRunner may request confirmation
                const preSetupRollback = [];
                const snapshotField = segs => {
                    if (!V || !hasPoolPinTarget || !hasRecipeRunner || execOpts?.confirmed === true) return;
                    const before = readVarSegments(V, segs);
                    preSetupRollback.push({
                        segs,
                        existed: before.existed,
                        value: deepCloneSafe(before.value),
                    });
                };
                const rollbackPreSetup = () => {
                    if (!V || preSetupRollback.length === 0) return;
                    for (let idx = preSetupRollback.length - 1; idx >= 0; idx--) {
                        const snap = preSetupRollback[idx];
                        if (!snap.existed) {
                            let cur = V;
                            for (let k = 0; k < snap.segs.length - 1; k++) {
                                if (!cur || typeof cur !== "object") { cur = null; break; }
                                cur = cur[snap.segs[k]];
                            }
                            if (cur && typeof cur === "object") delete cur[snap.segs[snap.segs.length - 1]];
                        } else {
                            writeVarSegments(V, snap.segs, snap.value);
                        }
                    }
                };

                // Apply preSetup safely
                if (V && preSetup) {
                    if (preSetup.endCombat === true) {
                        snapshotField(["combat"]);
                        V.combat = 0;
                        if (Object.prototype.hasOwnProperty.call(V, "enemyno")) {
                            snapshotField(["enemyno"]);
                            V.enemyno = 0;
                        }
                        if (typeof host?.endcombat === "function") {
                            try { host.endcombat(); } catch (_) { /* ignore */ }
                        }
                    }
                    if (typeof preSetup.location === "string" && preSetup.location.trim()) {
                        snapshotField(["location"]);
                        V.location = preSetup.location.trim();
                    } else if (preSetup.location && typeof preSetup.location === "object") {
                        for (const field of ["location", "bus", "weather"]) {
                            if (typeof preSetup.location[field] === "string" && preSetup.location[field].trim()) {
                                snapshotField([field]);
                                V[field] = preSetup.location[field].trim();
                            }
                        }
                        for (const flagField of ["outside", "inwater"]) {
                            if (preSetup.location[flagField] !== undefined) {
                                snapshotField([flagField]);
                                V[flagField] = typeof preSetup.location[flagField] === "boolean"
                                    ? (preSetup.location[flagField] ? 1 : 0)
                                    : preSetup.location[flagField];
                            }
                        }
                    }
                    if (typeof preSetup.eventPoolOverride === "string" && preSetup.eventPoolOverride.trim()) {
                        snapshotField(["eventPoolOverride"]);
                        V.eventPoolOverride = preSetup.eventPoolOverride.trim();
                    }
                    for (const entry of parsedVars) {
                        snapshotField(entry.segments);
                        writeVarSegments(V, entry.segments, entry.value);
                    }
                }

                // Parity with CE_StoryRecipeRunner: vanilla DoL 0.5.13.8 variables-start.twee leaves $index undefined until
                // <<endevent>>/<<person1>> runs, causing <<beastNEWinit>> + <<stateman>> <<He>> ($NPCList[$index].intro) to crash
                // on fresh saves when jumping directly into passages like Domus House Lock -> Domus House Sneak -> Domus House Dog.
                if (V && (V.index === undefined || V.index === null) && Array.isArray(V.NPCList)) {
                    snapshotField(["index"]);
                    V.index = 0;
                }

                // Pool-pin path when poolPin.targetId is specified
                if (poolPin && typeof poolPin.targetId === "string" && poolPin.targetId.trim()) {
                    const targetId = poolPin.targetId.trim();
                    const syntheticRecipe = {
                        schemaVersion: 2,
                        eventId: `yanling:pool-pin:${targetId}`,
                        title: displayLabel,
                        titleZhCN: displayLabel,
                        interactionForm: "storyline",
                        groupId: "yanling:deep-preset",
                        tags: [],
                        playabilityTier: "L1",
                        defaultMode: "live",
                        riskLevel: "R1",
                        allowCommit: true,
                        trigger: {
                            kind: "pool-pin",
                            pinId: targetId,
                            ...(targetPassage ? { poolPassage: targetPassage } : {}),
                            ...(poolPin.pool ? { pool: String(poolPin.pool).trim() } : {}),
                            ...(poolPin.poolWidget ? { poolWidget: String(poolPin.poolWidget).trim() } : {}),
                        },
                        setup: poolPin.setup && typeof poolPin.setup === "object" ? deepCloneSafe(poolPin.setup) : {},
                    };
                    if (hasRecipeRunner) {
                        const confirmGuard = buildStoryLaunchConfirmGuard({
                            mode: "live",
                            execOpts,
                            setupObj,
                            recipeRunner: setupObj.CEStoryRecipeRunner,
                            entryDef: syntheticRecipe,
                            displayTitle: displayLabel,
                        });
                        const res = setupObj.CEStoryRecipeRunner.launch(syntheticRecipe, confirmGuard.launchOpts);
                        if (!res || res.ok !== true) {
                            const confirmNeeded = confirmGuard.toNeedsConfirmation(res);
                            if (confirmNeeded) {
                                rollbackPreSetup();
                                return confirmNeeded;
                            }
                            return { ok: false, error: res?.error || res?.detailReason || res?.reason || `池内点播触发失败：${displayLabel}` };
                        }
                        closeOverlayIfOpen(host);
                        return { ok: true, jumpedTo: res.targetPassage || targetPassage || targetId, changes: [`已触发池内点播场景：${displayLabel}`] };
                    }
                    if (hasPoolPinRuntime) {
                        const handler = setupObj.CEStoryPoolPin.createHandler(host);
                        const res = handler.execute({ recipe: syntheticRecipe, mode: "live", host, options: {} });
                        if (!res || res.ok !== true) {
                            return { ok: false, error: res?.reason || `池内点播触发失败：${displayLabel}` };
                        }
                        closeOverlayIfOpen(host);
                        return { ok: true, jumpedTo: res.targetPassage || targetPassage || targetId, changes: [`已触发池内点播场景：${displayLabel}`] };
                    }
                    return {
                        ok: false,
                        error: "池内点播运行时未就绪（缺少 CEStoryPoolPin / CEStoryRecipeRunner），已中止以避免随机降级",
                    };
                }

                if (engineObj && typeof engineObj.play === "function") {
                    closeOverlayIfOpen(host);
                    engineObj.play(targetPassage);
                    return { ok: true, jumpedTo: targetPassage, changes: [`已进入场景：${displayLabel}`] };
                }

                return { ok: false, error: "当前环境缺少场景跳转接口 (Engine.play)" };
            },
        },

        // ============================================================
        // Category 8: 深层机制原语 (deep_primitives)
        // ============================================================
        {
            id: "set_var",
            category: "deep_primitives",
            title: "设定存档变量值",
            description: "安全写入单个游戏存档变量点路径（自动创建中间对象并深拷贝，拦截原型链路径，完整支持单步撤销）。",
            keywords: ["变量", "设定", "写入", "深层", "路径", "set_var", "variable"],
            executionKind: "instant",
            params: [
                { key: "path", label: "变量路径", type: "text", default: "", required: true, placeholder: "例如：V.town_projects.diving" },
                { key: "value", label: "目标值", type: "json", default: 1, required: false },
                { key: "label", label: "中文名称（可选）", type: "text", default: "", required: false },
                { key: "valueLabel", label: "取值说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step) {
                const parsed = parseSafeVarPath(step?.params?.path);
                return parsed.ok ? [parsed.dotPath] : [];
            },
            summarize(step) {
                const p = step?.params || {};
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                const valText = (typeof p.valueLabel === "string" && p.valueLabel.trim()) || formatValueBrief(p.value);
                return `${name} 设为 ${valText}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const parsed = parseSafeVarPath(p.path);
                if (!parsed.ok) return { ok: false, error: parsed.error };
                if (!Object.prototype.hasOwnProperty.call(p, "value") || p.value === undefined) {
                    return { ok: false, error: "缺少要写入的目标值" };
                }
                const before = readVarSegments(V, parsed.segments);
                writeVarSegments(V, parsed.segments, p.value);
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                const valText = (typeof p.valueLabel === "string" && p.valueLabel.trim()) || formatValueBrief(p.value);
                const beforeText = before.existed ? formatValueBrief(before.value) : "未设定";
                return {
                    ok: true,
                    changes: [`${name}：${beforeText} → ${valText}`],
                };
            },
        },
        {
            id: "set_vars",
            category: "deep_primitives",
            title: "批量设定多个存档变量",
            description: "在单一步骤内原子批量写入多个安全存档变量点路径，自动记录全部撤销快照并输出合并中文摘要。",
            keywords: ["批量", "变量", "写入", "深层", "set_vars", "batch"],
            executionKind: "instant",
            params: [
                { key: "assignments", label: "变量赋值列表 (JSON 数组)", type: "json", default: [], required: true },
                { key: "summaryLabel", label: "中文摘要（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step) {
                const list = Array.isArray(step?.params?.assignments) ? step.params.assignments : [];
                const seen = new Set();
                const out = [];
                for (const entry of list) {
                    const parsed = parseSafeVarPath(entry?.path);
                    if (parsed.ok && !seen.has(parsed.dotPath)) {
                        seen.add(parsed.dotPath);
                        out.push(parsed.dotPath);
                    }
                }
                return out;
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.summaryLabel === "string" && p.summaryLabel.trim()) {
                    return p.summaryLabel.trim();
                }
                const list = Array.isArray(p.assignments) ? p.assignments : [];
                if (list.length === 0) return "批量设定变量（未配置）";
                const preview = list.slice(0, 3).map(entry => {
                    const name = (typeof entry?.label === "string" && entry.label.trim()) || formatShortPath(entry?.path);
                    const valText = (typeof entry?.valueLabel === "string" && entry.valueLabel.trim()) || formatValueBrief(entry?.value);
                    return `${name}=${valText}`;
                });
                return list.length > 3
                    ? `批量设定：${preview.join("、")} 等 ${list.length} 项`
                    : `批量设定：${preview.join("、")}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const list = Array.isArray(p.assignments) ? p.assignments : [];
                if (list.length === 0) {
                    return { ok: false, error: "批量赋值列表不能为空" };
                }
                const validated = [];
                for (let i = 0; i < list.length; i++) {
                    const entry = list[i];
                    if (!entry || typeof entry !== "object") {
                        return { ok: false, error: `第 ${i + 1} 项赋值配置无效` };
                    }
                    const parsed = parseSafeVarPath(entry.path);
                    if (!parsed.ok) {
                        return { ok: false, error: `第 ${i + 1} 项路径无效（${String(entry.path || "")}）：${parsed.error}` };
                    }
                    if (!Object.prototype.hasOwnProperty.call(entry, "value") || entry.value === undefined) {
                        return { ok: false, error: `第 ${i + 1} 项缺少目标值` };
                    }
                    validated.push({ entry, parsed });
                }
                const perChanges = [];
                for (const { entry, parsed } of validated) {
                    writeVarSegments(V, parsed.segments, entry.value);
                    const name = (typeof entry.label === "string" && entry.label.trim()) || formatShortPath(entry.path);
                    const valText = (typeof entry.valueLabel === "string" && entry.valueLabel.trim()) || formatValueBrief(entry.value);
                    perChanges.push(`${name} → ${valText}`);
                }
                const summaryLabel = typeof p.summaryLabel === "string" ? p.summaryLabel.trim() : "";
                return {
                    ok: true,
                    changes: summaryLabel ? [summaryLabel] : perChanges,
                };
            },
        },
        {
            id: "adjust_var",
            category: "deep_primitives",
            title: "增减存档数值变量",
            description: "对任意安全数值变量点路径进行相对增减，支持可选上下限 [min, max] 钳制与单步撤销。",
            keywords: ["增减", "加减", "数值", "变量", "adjust_var", "delta"],
            executionKind: "instant",
            params: [
                { key: "path", label: "变量路径", type: "text", default: "", required: true, placeholder: "例如：V.farm.aggro" },
                { key: "delta", label: "增减量", type: "number", default: 10, required: true },
                { key: "min", label: "最小值下限（可选）", type: "number", required: false },
                { key: "max", label: "最大值上限（可选）", type: "number", required: false },
                { key: "label", label: "中文名称（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step) {
                const parsed = parseSafeVarPath(step?.params?.path);
                return parsed.ok ? [parsed.dotPath] : [];
            },
            summarize(step) {
                const p = step?.params || {};
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                return `${name} ${formatSigned(p.delta)}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const parsed = parseSafeVarPath(p.path);
                if (!parsed.ok) return { ok: false, error: parsed.error };
                const delta = Number(p.delta);
                if (!Number.isFinite(delta)) return { ok: false, error: "增减量必须是有效数字" };
                const before = readVarSegments(V, parsed.segments);
                const cur = toFiniteNumber(before.existed ? before.value : 0, 0);
                const minVal = typeof p.min === "number" && Number.isFinite(p.min) ? p.min : undefined;
                const maxVal = typeof p.max === "number" && Number.isFinite(p.max) ? p.max : undefined;
                const next = clampNum(cur + delta, minVal, maxVal);
                writeVarSegments(V, parsed.segments, next);
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                return {
                    ok: true,
                    changes: [`${name}：${cur} → ${next}`],
                };
            },
        },
        {
            id: "array_add_unique",
            category: "deep_primitives",
            title: "向数组变量添加不重复项",
            description: "若目标数组不存在则自动初始化，并向其中去重添加指定元素（支持单元素 item 或批量 items），支持单步撤销。",
            keywords: ["数组", "添加", "解锁", "集合", "去重", "array_add_unique", "plants_known", "unlockedClothes"],
            executionKind: "instant",
            params: [
                { key: "path", label: "数组变量路径", type: "text", default: "", required: true, placeholder: "例如：V.plants_known" },
                { key: "item", label: "添加元素", type: "json", required: false },
                { key: "items", label: "批量添加数组（可选）", type: "json", required: false },
                { key: "label", label: "中文说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step) {
                const parsed = parseSafeVarPath(step?.params?.path);
                return parsed.ok ? [parsed.dotPath] : [];
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.label === "string" && p.label.trim()) return p.label.trim();
                const short = formatShortPath(p.path);
                if (Array.isArray(p.items)) return `向 ${short} 添加 ${p.items.length} 项`;
                return `向 ${short} 添加 ${formatValueBrief(p.item)}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const parsed = parseSafeVarPath(p.path);
                if (!parsed.ok) return { ok: false, error: parsed.error };
                let toAdd = [];
                if (Array.isArray(p.items) && p.items.length > 0) {
                    toAdd = p.items;
                } else if (Object.prototype.hasOwnProperty.call(p, "item") && p.item !== undefined) {
                    toAdd = [p.item];
                } else {
                    return { ok: false, error: "缺少要添加的元素" };
                }
                const existing = readVarSegments(V, parsed.segments);
                const arr = existing.existed && Array.isArray(existing.value) ? existing.value : [];
                if (!existing.existed || !Array.isArray(existing.value)) {
                    writeVarSegments(V, parsed.segments, arr);
                }
                const liveArr = readVarSegments(V, parsed.segments).value;
                let added = 0;
                for (const candidate of toAdd) {
                    if (!liveArr.some(el => valuesEqual(el, candidate))) {
                        liveArr.push(deepCloneSafe(candidate));
                        added += 1;
                    }
                }
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                return {
                    ok: true,
                    changes: [added > 0 ? `${name}（新增 ${added} 项，共 ${liveArr.length} 项）` : `${name}（已存在，无需重复添加）`],
                };
            },
        },
        {
            id: "array_remove",
            category: "deep_primitives",
            title: "从数组变量移除指定项",
            description: "从目标数组变量中安全移除指定元素（支持单元素 item 或批量 items），支持单步撤销。",
            keywords: ["数组", "移除", "删除", "集合", "array_remove"],
            executionKind: "instant",
            params: [
                { key: "path", label: "数组变量路径", type: "text", default: "", required: true, placeholder: "例如：V.plants_known" },
                { key: "item", label: "移除元素", type: "json", required: false },
                { key: "items", label: "批量移除数组（可选）", type: "json", required: false },
                { key: "label", label: "中文说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step) {
                const parsed = parseSafeVarPath(step?.params?.path);
                return parsed.ok ? [parsed.dotPath] : [];
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.label === "string" && p.label.trim()) return p.label.trim();
                const short = formatShortPath(p.path);
                if (Array.isArray(p.items)) return `从 ${short} 移除 ${p.items.length} 项`;
                return `从 ${short} 移除 ${formatValueBrief(p.item)}`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const parsed = parseSafeVarPath(p.path);
                if (!parsed.ok) return { ok: false, error: parsed.error };
                let toRemove = [];
                if (Array.isArray(p.items) && p.items.length > 0) {
                    toRemove = p.items;
                } else if (Object.prototype.hasOwnProperty.call(p, "item") && p.item !== undefined) {
                    toRemove = [p.item];
                } else {
                    return { ok: false, error: "缺少要移除的元素" };
                }
                const name = (typeof p.label === "string" && p.label.trim()) || formatShortPath(p.path);
                const existing = readVarSegments(V, parsed.segments);
                if (!existing.existed || !Array.isArray(existing.value)) {
                    return { ok: true, changes: [`${name}（目标列表未初始化，无需移除）`] };
                }
                const beforeLen = existing.value.length;
                const nextArr = existing.value.filter(el => !toRemove.some(rem => valuesEqual(el, rem)));
                writeVarSegments(V, parsed.segments, nextArr);
                const removedCount = beforeLen - nextArr.length;
                return {
                    ok: true,
                    changes: [removedCount > 0 ? `${name}（已移除 ${removedCount} 项）` : `${name}（未包含目标项）`],
                };
            },
        },
        {
            id: "set_npc_flags",
            category: "deep_primitives",
            title: "设定 NPC 属性与支线标记",
            description: "同步具名 NPC（V.NPCName 与 C.npc）或持久化角色（V.per_npc）的多项属性与剧情标记，支持单步撤销。",
            keywords: ["NPC", "角色", "标记", "支线", "好感", "持久化", "per_npc", "NPCName", "set_npc_flags"],
            executionKind: "instant",
            params: [
                { key: "npc", label: "目标 NPC 标识", type: "text", default: "Robin", required: true, placeholder: "例如：Robin、Sydney、hacker" },
                { key: "persistent", label: "持久化 NPC (V.per_npc)", type: "boolean", default: false, required: false },
                { key: "stats", label: "属性与标记对象 (JSON)", type: "json", default: {}, required: true },
                { key: "label", label: "中文说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths(step, host) {
                const p = step?.params || {};
                const npcName = String(p.npc || "").trim();
                const stats = p.stats && typeof p.stats === "object" && !Array.isArray(p.stats) ? p.stats : null;
                if (!npcName || FORBIDDEN_KEYS.has(npcName) || !stats) return [];
                const isPersistent = p.persistent === true
                    || (p.persistent !== false && PERSISTENT_NPC_OPTIONS.some(o => o.value === npcName));
                if (isPersistent) {
                    return [`V.per_npc.${npcName}`];
                }
                const keys = Object.keys(stats).filter(k => !FORBIDDEN_KEYS.has(k));
                const descriptors = [];
                const ref = resolveNamedNpcRef(host, npcName);
                if (ref && ref.vPathPrefix) {
                    for (const k of keys) descriptors.push(`${ref.vPathPrefix}.${k}`);
                }
                const cNpc = host?.C?.npc?.[npcName];
                if (cNpc && typeof cNpc === "object" && (!ref || cNpc !== ref.npcObj)) {
                    for (const k of keys) {
                        descriptors.push({
                            key: `C.npc.${npcName}.${k}`,
                            read(h) {
                                const obj = h?.C?.npc?.[npcName];
                                if (!obj || typeof obj !== "object") return { existed: false, value: undefined };
                                const existed = Object.prototype.hasOwnProperty.call(obj, k);
                                return { existed, value: existed ? obj[k] : undefined };
                            },
                            restore(h, existed, val) {
                                const obj = h?.C?.npc?.[npcName];
                                if (!obj || typeof obj !== "object") return;
                                if (existed) obj[k] = val;
                                else delete obj[k];
                            },
                        });
                    }
                }
                return descriptors;
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.label === "string" && p.label.trim()) return p.label.trim();
                const npcLabel = findOptionLabel(ALL_NPC_OPTIONS, String(p.npc || ""), String(p.npc || "NPC"));
                const keys = p.stats && typeof p.stats === "object" ? Object.keys(p.stats) : [];
                return keys.length > 0 ? `设定 ${npcLabel} 属性（${keys.slice(0, 3).join("、")}）` : `设定 ${npcLabel} 标记`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const npcName = String(p.npc || "").trim();
                if (!npcName || FORBIDDEN_KEYS.has(npcName)) {
                    return { ok: false, error: "目标 NPC 标识无效" };
                }
                const stats = p.stats && typeof p.stats === "object" && !Array.isArray(p.stats) ? p.stats : null;
                if (!stats || Object.keys(stats).length === 0) {
                    return { ok: false, error: "NPC 属性配置 (stats) 不能为空" };
                }
                const keys = Object.keys(stats);
                if (keys.some(k => FORBIDDEN_KEYS.has(k))) {
                    return { ok: false, error: "NPC 属性包含非法原型链键名" };
                }
                const isPersistent = p.persistent === true
                    || (p.persistent !== false && PERSISTENT_NPC_OPTIONS.some(o => o.value === npcName));

                const displayName = (typeof p.label === "string" && p.label.trim())
                    || findOptionLabel(ALL_NPC_OPTIONS, npcName, npcName).split(" ")[0];

                if (isPersistent) {
                    if (!V.per_npc || typeof V.per_npc !== "object") V.per_npc = {};
                    if (!V.per_npc[npcName] || typeof V.per_npc[npcName] !== "object") V.per_npc[npcName] = {};
                    for (const k of keys) {
                        V.per_npc[npcName][k] = deepCloneSafe(stats[k]);
                    }
                    return { ok: true, changes: [`${displayName} 已同步 ${keys.length} 项持久化属性`] };
                }

                const ref = resolveNamedNpcRef(host, npcName);
                const cNpc = host?.C?.npc?.[npcName];
                if (!ref?.npcObj && (!cNpc || typeof cNpc !== "object")) {
                    return { ok: false, error: `当前存档中未找到具名 NPC：${npcName}` };
                }
                if (ref?.npcObj) {
                    for (const k of keys) {
                        ref.npcObj[k] = deepCloneSafe(stats[k]);
                    }
                }
                if (cNpc && typeof cNpc === "object" && cNpc !== ref?.npcObj) {
                    for (const k of keys) {
                        cNpc[k] = deepCloneSafe(stats[k]);
                    }
                }
                return { ok: true, changes: [`${displayName} 已同步 ${keys.length} 项属性`] };
            },
        },
        {
            id: "unlock_antique",
            category: "deep_primitives",
            title: "解锁博物馆古董 / 画作",
            description: "安全初始化并设定 V.museumAntiques.antiques 或 paintings 状态（自动同步 museumCount 馆藏计数），支持单步撤销。",
            keywords: ["博物馆", "古董", "画作", "收藏", "温特", "antique", "museum", "unlock_antique", "painting"],
            executionKind: "instant",
            params: [
                { key: "antiqueId", label: "单个古董 / 画作 ID（可选）", type: "text", default: "", required: false, placeholder: "例如：antiquegoldchastitybelt" },
                { key: "antiqueIds", label: "批量古董 / 画作 ID 列表 (JSON，可选)", type: "json", required: false },
                { key: "status", label: "目标收藏状态", type: "select", default: "found", required: false, options: ANTIQUE_STATUS_OPTIONS },
                { key: "label", label: "中文说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths() {
                return ["V.museumAntiques"];
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.label === "string" && p.label.trim()) return p.label.trim();
                const statusZh = ANTIQUE_STATUS_ZH[p.status || "found"] || String(p.status || "found");
                if (Array.isArray(p.antiqueIds) && p.antiqueIds.length > 0) {
                    return `博物馆收藏（${p.antiqueIds.length} 件）设为「${statusZh}」`;
                }
                return `博物馆收藏 ${String(p.antiqueId || "古董")} 设为「${statusZh}」`;
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const p = step?.params || {};
                const status = String(p.status || "found").trim();
                const allowedStatuses = ANTIQUE_STATUS_OPTIONS.map(o => o.value);
                if (!allowedStatuses.includes(status)) {
                    return { ok: false, error: `无效的古董状态：${status}` };
                }
                const rawIds = [];
                if (Array.isArray(p.antiqueIds)) rawIds.push(...p.antiqueIds);
                if (typeof p.antiqueId === "string" && p.antiqueId.trim()) rawIds.push(p.antiqueId.trim());
                const ids = Array.from(new Set(rawIds.map(x => String(x || "").trim()).filter(Boolean)));
                if (ids.length === 0) {
                    return { ok: false, error: "请指定至少 1 个古董或画作 ID" };
                }
                if (ids.some(id => FORBIDDEN_KEYS.has(id) || !/^[A-Za-z0-9_$-]+$/.test(id))) {
                    return { ok: false, error: "古董 / 画作 ID 包含非法字符" };
                }

                if (!V.museumAntiques || typeof V.museumAntiques !== "object") {
                    V.museumAntiques = { antiques: {}, paintings: {}, museumCount: 0, maxCount: 67 };
                }
                if (!V.museumAntiques.antiques || typeof V.museumAntiques.antiques !== "object") {
                    V.museumAntiques.antiques = {};
                }
                if (!V.museumAntiques.paintings || typeof V.museumAntiques.paintings !== "object") {
                    V.museumAntiques.paintings = {};
                }

                let antiqueCount = 0;
                let paintingCount = 0;
                for (const id of ids) {
                    const isPainting = id.startsWith("painting");
                    if (isPainting) {
                        V.museumAntiques.paintings[id] = status;
                        paintingCount += 1;
                    } else {
                        const prev = V.museumAntiques.antiques[id];
                        V.museumAntiques.antiques[id] = status;
                        if (prev !== "museum" && status === "museum") {
                            V.museumAntiques.museumCount = toFiniteNumber(V.museumAntiques.museumCount, 0) + 1;
                        } else if (prev === "museum" && status !== "museum") {
                            V.museumAntiques.museumCount = Math.max(0, toFiniteNumber(V.museumAntiques.museumCount, 0) - 1);
                        }
                        antiqueCount += 1;
                    }
                }
                const statusZh = ANTIQUE_STATUS_ZH[status] || status;
                const label = (typeof p.label === "string" && p.label.trim())
                    || `博物馆收藏已更新（古董 ${antiqueCount} 件${paintingCount > 0 ? `，画作 ${paintingCount} 幅` : ""} → ${statusZh}）`;
                return { ok: true, changes: [label] };
            },
        },
        {
            id: "set_world_time_weather",
            category: "deep_primitives",
            title: "设定世界日期、天气与月相",
            description: "设定 DoL 0.5.13.8 的年月日时刻、天气类型与血月月相状态，完整支持单步撤销。",
            keywords: ["时间", "日期", "季节", "天气", "血月", "月相", "万圣节", "圣诞节", "情人节", "weather", "moonstate", "bloodmoon", "set_world_time_weather"],
            executionKind: "instant",
            params: [
                { key: "year", label: "年份（可选）", type: "number", required: false },
                { key: "month", label: "月份 1-12（可选）", type: "number", min: 1, max: 12, required: false },
                { key: "day", label: "日期 1-31（可选）", type: "number", min: 1, max: 31, required: false },
                { key: "hour", label: "小时 0-23（可选）", type: "number", min: 0, max: 23, required: false },
                { key: "minute", label: "分钟 0-59（可选）", type: "number", min: 0, max: 59, required: false },
                { key: "weather", label: "天气（可选）", type: "text", default: "", required: false, placeholder: "clear / rain / snow / overcast / lightPrecipitation" },
                { key: "moonstate", label: "月相状态（可选）", type: "text", default: "", required: false, placeholder: "evening / morning / 0" },
                { key: "bloodmoon", label: "激活血月（可选）", type: "boolean", required: false },
                { key: "label", label: "中文说明（可选）", type: "text", default: "", required: false },
            ],
            capturePaths() {
                return [
                    makeTimestampSnapshotDescriptor(),
                    "V.weather",
                    "V.moonstate",
                    "V.moonEvent",
                    makeBloodMoonSnapshotDescriptor(),
                ];
            },
            summarize(step) {
                const p = step?.params || {};
                if (typeof p.label === "string" && p.label.trim()) return p.label.trim();
                const parts = [];
                if (p.month !== undefined || p.day !== undefined || p.monthDay !== undefined) {
                    parts.push(`${p.month ?? "?"}月${p.day ?? p.monthDay ?? "?"}日`);
                }
                if (p.hour !== undefined || p.minute !== undefined) {
                    const hh = String(clampNum(Math.trunc(toFiniteNumber(p.hour, 0)), 0, 23)).padStart(2, "0");
                    const mm = String(clampNum(Math.trunc(toFiniteNumber(p.minute, 0)), 0, 59)).padStart(2, "0");
                    parts.push(`${hh}:${mm}`);
                }
                if (typeof p.weather === "string" && p.weather.trim()) {
                    parts.push(`天气:${WEATHER_ZH_LABELS[p.weather.trim()] || p.weather.trim()}`);
                }
                if (p.bloodmoon === true) parts.push("血月激活");
                else if (p.bloodmoon === false) parts.push("关闭血月");
                else if (p.moonstate !== undefined && p.moonstate !== "") parts.push(`月相:${String(p.moonstate)}`);
                return parts.length > 0 ? `设定世界环境（${parts.join(" · ")}）` : "设定世界时间与天气";
            },
            execute(step, host) {
                const V = getHostVars(host);
                if (!V) return { ok: false, error: "当前游戏状态未就绪" };
                const setupObj = getHostSetup(host);
                const p = step?.params || {};
                const changes = [];

                const dayVal = p.day !== undefined ? p.day : p.monthDay;
                const hasDate = p.year !== undefined || p.month !== undefined || dayVal !== undefined;
                const hasClock = p.hour !== undefined || p.minute !== undefined;

                if (hasDate || hasClock) {
                    const timeSpec = {};
                    if (p.year !== undefined && Number.isFinite(Number(p.year))) timeSpec.year = Math.trunc(Number(p.year));
                    if (p.month !== undefined && Number.isFinite(Number(p.month))) timeSpec.month = clampNum(Math.trunc(Number(p.month)), 1, 12);
                    if (dayVal !== undefined && Number.isFinite(Number(dayVal))) {
                        timeSpec.monthDay = clampNum(Math.trunc(Number(dayVal)), 1, 31);
                        timeSpec.day = timeSpec.monthDay;
                    }
                    if (p.hour !== undefined && Number.isFinite(Number(p.hour))) timeSpec.hour = clampNum(Math.trunc(Number(p.hour)), 0, 23);
                    if (p.minute !== undefined && Number.isFinite(Number(p.minute))) timeSpec.minute = clampNum(Math.trunc(Number(p.minute)), 0, 59);

                    const widgetTrigger = setupObj?.CEStoryWidgetTrigger;
                    if (widgetTrigger && typeof widgetTrigger.applyTimePreset === "function") {
                        widgetTrigger.applyTimePreset(timeSpec, { host, vars: V });
                    } else if (host?.TimeTravelAdapter && typeof host.TimeTravelAdapter.absolute === "function") {
                        const curr = typeof host.TimeTravelAdapter._readCurrentTime === "function"
                            ? (host.TimeTravelAdapter._readCurrentTime() || {})
                            : {};
                        host.TimeTravelAdapter.absolute({
                            year: timeSpec.year ?? curr.year ?? 2022,
                            month: timeSpec.month ?? curr.month ?? 9,
                            day: timeSpec.day ?? curr.day ?? 4,
                            hour: timeSpec.hour ?? curr.hour ?? 8,
                            minute: timeSpec.minute ?? curr.minute ?? 0,
                            second: 0,
                        });
                    } else if (!hasDate && getHostTime(host) && typeof getHostTime(host).setTime === "function") {
                        const timeObj = getHostTime(host);
                        timeObj.setTime(timeSpec.hour ?? timeObj.hour ?? 8, timeSpec.minute ?? timeObj.minute ?? 0);
                    } else {
                        const curTs = toFiniteNumber(V.timeStamp, Math.floor(Date.UTC(2022, 8, 4, 8, 0, 0) / 1000));
                        const baseDate = new Date(curTs * 1000);
                        const y = timeSpec.year ?? baseDate.getUTCFullYear();
                        const m = timeSpec.month ?? (baseDate.getUTCMonth() + 1);
                        const d = timeSpec.day ?? baseDate.getUTCDate();
                        const h = timeSpec.hour ?? baseDate.getUTCHours();
                        const mi = timeSpec.minute ?? baseDate.getUTCMinutes();
                        const nextTs = Math.floor(Date.UTC(y, m - 1, d, h, mi, 0) / 1000);
                        const timeObj = getHostTime(host);
                        if (timeObj && typeof timeObj.set === "function") {
                            timeObj.set(nextTs);
                        }
                        V.timeStamp = nextTs;
                    }
                    changes.push("时间已更新");
                }

                if (typeof p.weather === "string" && p.weather.trim()) {
                    const weatherName = p.weather.trim();
                    const widgetTrigger = setupObj?.CEStoryWidgetTrigger;
                    if (widgetTrigger && typeof widgetTrigger.applyWeather === "function") {
                        widgetTrigger.applyWeather(host, V, weatherName);
                    } else {
                        V.weather = weatherName;
                        if (typeof host?.setWeather === "function") {
                            try { host.setWeather(weatherName, true); } catch (_) { /* ignore */ }
                        }
                    }
                    changes.push(`天气设为 ${WEATHER_ZH_LABELS[weatherName] || weatherName}`);
                }

                if (p.bloodmoon === true) {
                    V.moonstate = (typeof p.moonstate === "string" && p.moonstate.trim()) ? p.moonstate.trim() : "evening";
                    V.moonEvent = true;
                    if (host?.Weather && typeof host.Weather === "object") {
                        try { host.Weather.bloodMoon = true; } catch (_) { /* ignore */ }
                    }
                    changes.push("血月已激活");
                } else if (p.bloodmoon === false) {
                    V.moonstate = p.moonstate !== undefined && p.moonstate !== "" ? p.moonstate : 0;
                    V.moonEvent = false;
                    if (host?.Weather && typeof host.Weather === "object") {
                        try { host.Weather.bloodMoon = false; } catch (_) { /* ignore */ }
                    }
                    changes.push("已关闭血月");
                } else if (p.moonstate !== undefined && p.moonstate !== "") {
                    V.moonstate = p.moonstate;
                    changes.push(`月相设为 ${String(p.moonstate)}`);
                }

                const customLabel = typeof p.label === "string" ? p.label.trim() : "";
                return {
                    ok: true,
                    changes: customLabel ? [customLabel] : (changes.length > 0 ? changes : ["世界环境保持不变"]),
                };
            },
        },
    ];

    const actionBlocksMap = new Map();
    const metricsMap = new Map();

    for (const block of BUILTIN_ACTION_BLOCKS) {
        actionBlocksMap.set(block.id, block);
    }

    function registerActionBlock(blockDef) {
        if (!blockDef || typeof blockDef !== "object" || typeof blockDef.id !== "string" || !blockDef.id.trim()) {
            throw new Error("Action block definition requires a non-empty string id");
        }
        if (typeof blockDef.execute !== "function") {
            throw new Error(`Action block "${blockDef.id}" requires an execute(step, host) function`);
        }
        const normalized = Object.assign(
            {
                category: "core_stats",
                title: blockDef.id,
                description: "",
                keywords: [],
                executionKind: "instant",
                params: [],
                capturePaths: () => [],
                summarize: () => blockDef.title || blockDef.id,
            },
            blockDef,
            { id: blockDef.id.trim() },
        );
        actionBlocksMap.set(normalized.id, normalized);
        return normalized;
    }

    function unregisterActionBlock(id) {
        return actionBlocksMap.delete(String(id || ""));
    }

    function getActionCategories() {
        return ACTION_CATEGORIES.slice();
    }

    function getActionBlocks() {
        return Array.from(actionBlocksMap.values());
    }

    function getActionBlock(id) {
        return actionBlocksMap.get(String(id || "")) || null;
    }

    function getActionBlocksByCategory(categoryId) {
        if (!categoryId || categoryId === "all") return getActionBlocks();
        return getActionBlocks().filter(b => b.category === categoryId);
    }

    function searchActionBlocks(query, options = {}) {
        const categoryId = options?.categoryId || "all";
        const base = getActionBlocksByCategory(categoryId);
        const q = String(query || "").trim().toLowerCase();
        if (!q) return base;
        const tokens = q.split(/\s+/).filter(Boolean);
        return base.filter(block => {
            const haystackParts = [
                block.id,
                block.title,
                block.description,
                ...(Array.isArray(block.keywords) ? block.keywords : []),
            ];
            if (Array.isArray(block.params)) {
                for (const param of block.params) {
                    haystackParts.push(param.label || "");
                    if (Array.isArray(param.options)) {
                        for (const opt of param.options) {
                            haystackParts.push(typeof opt === "object" ? `${opt.label} ${opt.value}` : String(opt));
                        }
                    }
                }
            }
            const haystack = haystackParts.join(" ").toLowerCase();
            return tokens.every(tok => haystack.includes(tok));
        });
    }

    function getDefaultParams(blockId) {
        const block = getActionBlock(blockId);
        if (!block || !Array.isArray(block.params)) return {};
        const out = {};
        for (const p of block.params) {
            if (p.default !== undefined) out[p.key] = p.default;
        }
        return out;
    }

    function summarizeStep(step) {
        const block = getActionBlock(step?.blockId);
        if (!block) return step?.blockId ? `未知积木（${step.blockId}）` : "未配置步骤";
        if (typeof block.summarize === "function") return block.summarize(step);
        return block.title || block.id;
    }

    // =========================================================================
    // Shared Readable Metrics Library (Ticket #5 — single source of truth for #5 & #6)
    // =========================================================================
    const MISSING_PLACEHOLDER = "—";

    const EXTRA_CORE_STAT_DEFS = Object.freeze([
        { value: "allure", label: "魅惑 / 吸引力", min: 0, maxVar: null, maxDefault: 8000, keywords: ["魅惑", "吸引力", "魅力", "allure"] },
        { value: "physique", label: "体格", min: 0, maxVar: "physiquemax", maxDefault: 20000, keywords: ["体格", "体力", "强壮", "physique"] },
        { value: "willpower", label: "意志力", min: 0, maxVar: "willpowermax", maxDefault: 1000, keywords: ["意志", "意志力", "willpower"] },
        { value: "beauty", label: "容貌 / 美貌", min: 0, maxVar: "beautymax", maxDefault: 10000, keywords: ["容貌", "美貌", "颜值", "beauty"] },
    ]);

    const ALL_CORE_METRIC_DEFS = Object.freeze([
        ...CORE_STAT_DEFS,
        ...EXTRA_CORE_STAT_DEFS,
    ]);

    const WET_SLOT_METRIC_DEFS = Object.freeze([
        { id: "upperwet", label: "上衣湿度", keywords: ["上衣", "外衣", "湿度", "湿身", "upperwet"] },
        { id: "lowerwet", label: "下装湿度", keywords: ["下装", "裤子", "裙子", "湿度", "湿身", "lowerwet"] },
        { id: "underupperwet", label: "上身内衣湿度", keywords: ["内衣", "胸衣", "湿度", "湿身", "underupperwet"] },
        { id: "underlowerwet", label: "内裤湿度", keywords: ["内裤", "下着", "湿度", "湿身", "underlowerwet"] },
    ]);

    const WORN_INTEGRITY_SLOT_DEFS = Object.freeze([
        { id: "worn_upper_integrity", slot: "upper", shortLabel: "上衣", label: "上衣耐久", keywords: ["上衣", "外衣", "耐久", "破损", "upper", "integrity"] },
        { id: "worn_lower_integrity", slot: "lower", shortLabel: "下装", label: "下装耐久", keywords: ["下装", "裤子", "裙子", "耐久", "破损", "lower", "integrity"] },
        { id: "worn_under_upper_integrity", slot: "under_upper", shortLabel: "上身内衣", label: "上身内衣耐久", keywords: ["内衣", "胸衣", "耐久", "破损", "under_upper", "integrity"] },
        { id: "worn_under_lower_integrity", slot: "under_lower", shortLabel: "内裤", label: "内裤耐久", keywords: ["内裤", "下着", "耐久", "破损", "under_lower", "integrity"] },
    ]);

    const INTEGRITY_SCAN_SLOTS = Object.freeze([
        { slot: "over_upper", label: "外套上装" },
        { slot: "over_lower", label: "外套下装" },
        { slot: "upper", label: "上衣" },
        { slot: "lower", label: "下装" },
        { slot: "under_upper", label: "上身内衣" },
        { slot: "under_lower", label: "内裤" },
    ]);

    const THUG_ANGER_LABELS = Object.freeze({
        0: "搜寻中",
        1: "专注搜寻",
        2: "烦躁",
        3: "优先抓捕",
        4: "结仇追踪",
        5: "头号目标",
    });

    const TRANSFORM_METRIC_DEFS = Object.freeze([
        { id: "transform_angel", label: "天使转化等级", levelVar: "angel", buildVar: "angelbuild", maxLevel: 6, keywords: ["天使", "转化", "光环", "翅膀", "angel"] },
        { id: "transform_fallenangel", label: "堕天使转化等级", levelVar: "fallenangel", buildVar: "fallenbuild", maxLevel: 3, keywords: ["堕天使", "堕落天使", "转化", "fallen", "fallenangel"] },
        { id: "transform_demon", label: "恶魔转化等级", levelVar: "demon", buildVar: "demonbuild", maxLevel: 6, keywords: ["恶魔", "转化", "犄角", "尾巴", "demon"] },
        { id: "transform_wolf", label: "狼转化等级", levelVar: "wolfgirl", buildVar: "wolfbuild", maxLevel: 6, keywords: ["狼", "狼人", "狼耳", "转化", "wolf", "wolfgirl"] },
        { id: "transform_cat", label: "猫转化等级", levelVar: "cat", buildVar: "catbuild", maxLevel: 6, keywords: ["猫", "猫娘", "猫耳", "转化", "cat"] },
        { id: "transform_cow", label: "奶牛转化等级", levelVar: "cow", buildVar: "cowbuild", maxLevel: 6, keywords: ["奶牛", "牛角", "牛耳", "转化", "cow"] },
        { id: "transform_bird", label: "哈比 / 鸟转化等级", levelVar: "harpy", buildVar: "birdbuild", maxLevel: 6, keywords: ["哈比", "鸟", "鸟人", "羽翼", "转化", "bird", "harpy"] },
        { id: "transform_fox", label: "狐狸转化等级", levelVar: "fox", buildVar: "foxbuild", maxLevel: 6, keywords: ["狐狸", "狐耳", "狐尾", "转化", "fox"] },
    ]);

    const LOCATION_ZH_LABELS = Object.freeze({
        town: "城镇",
        home: "孤儿院",
        school: "学校",
        forest: "森林",
        lake: "湖泊",
        lake_ruin: "湖底遗迹",
        prison: "监狱",
        asylum: "疯人院",
        moor: "荒原",
        sea: "大海",
        beach: "海滩",
        alley: "小巷",
        park: "公园",
        farm: "农场",
        alex_farm: "艾利克斯农场",
        livestock: "畜牧场",
        sewers: "下水道",
        drain: "排水道",
        temple: "圣殿",
        brothel: "妓院",
        strip_club: "脱衣舞俱乐部",
        pub: "酒吧",
        cafe: "咖啡馆",
        docks: "码头",
        hospital: "医院",
        police_station: "警察局",
        museum: "博物馆",
        shopping_centre: "购物中心",
        spa: "水疗中心",
        office: "写字楼",
        dance_studio: "舞蹈室",
        arcade: "游戏厅",
        cabin: "伊甸小屋",
        wolf_cave: "狼穴",
        tower: "鸟塔",
        pirate_ship: "海盗船",
        pound: "流浪狗收容所",
        island: "孤岛",
        tentworld: "触手异境",
        underground: "地下室",
        landfill: "垃圾场",
        compound: "麋鹿大院",
        estate: "庄园",
        flats: "巴布街公寓",
        banner: "主界面",
    });

    const SEASON_ZH_LABELS = Object.freeze({
        spring: "春季",
        summer: "夏季",
        autumn: "秋季",
        winter: "冬季",
    });

    const DAY_STATE_ZH_LABELS = Object.freeze({
        dawn: "黎明",
        day: "白天",
        dusk: "黄昏",
        night: "夜晚",
    });

    const WEEKDAY_ZH_LABELS = Object.freeze({
        Sunday: "周日",
        Monday: "周一",
        Tuesday: "周二",
        Wednesday: "周三",
        Thursday: "周四",
        Friday: "周五",
        Saturday: "周六",
    });

    const WEATHER_ZH_LABELS = Object.freeze({
        clear: "晴朗",
        lightClouds: "少云",
        heavyClouds: "多云 / 阴天",
        overcast: "阴沉",
        lightPrecipitation: "小雨 / 小雪",
        heavyPrecipitation: "大雨 / 大雪",
        thunderStorm: "雷暴",
        rain: "下雨",
        snow: "下雪",
        bloodMoon: "血月",
    });

    function makeReading(value, display, extra) {
        return Object.assign(
            {
                __isMetricReading: true,
                ok: true,
                missing: false,
                value,
                display: display === undefined || display === null ? String(value) : String(display),
            },
            extra || {},
        );
    }

    function makeMissingReading(extra) {
        return Object.assign(
            {
                __isMetricReading: true,
                ok: true,
                missing: true,
                value: undefined,
                display: MISSING_PLACEHOLDER,
            },
            extra || {},
        );
    }

    function makeErrorReading(error, extra) {
        return Object.assign(
            {
                __isMetricReading: true,
                ok: false,
                missing: true,
                value: undefined,
                display: MISSING_PLACEHOLDER,
                error: String(error || "读取失败"),
            },
            extra || {},
        );
    }

    function readFiniteNum(val) {
        if (val === undefined || val === null || val === "") return null;
        if (typeof val === "boolean") return null;
        const num = Number(val);
        return Number.isFinite(num) ? num : null;
    }

    function roundPoundsFromPence(pence) {
        return Math.round(pence) / 100;
    }

    function parseCustomDotPath(rawPath) {
        if (typeof rawPath !== "string") {
            return { ok: false, blocked: false, error: "变量路径不能为空" };
        }
        let cleaned = rawPath.trim();
        if (!cleaned) {
            return { ok: false, blocked: false, error: "变量路径不能为空" };
        }
        if (cleaned.startsWith("V.")) cleaned = cleaned.slice(2);
        else if (cleaned.startsWith("$")) cleaned = cleaned.slice(1);

        if (!cleaned || /\s/.test(cleaned)) {
            return { ok: false, blocked: false, error: "变量路径格式无效" };
        }

        // Convert simple bracket indices like foo[0].bar or foo['bar'] into dot segments
        const normalized = cleaned.replace(/\[(?:'([^']+)'|"([^"]+)"|(\d+))\]/g, (_, sq, dq, idx) => `.${sq ?? dq ?? idx}`);
        if (normalized.includes("[") || normalized.includes("]")) {
            return { ok: false, blocked: false, error: "不支持复杂的括号表达式" };
        }

        const segments = normalized.split(".");
        if (segments.length === 0 || segments.some(seg => !seg)) {
            return { ok: false, blocked: false, error: "变量路径包含空片段" };
        }
        if (segments.some(seg => FORBIDDEN_KEYS.has(seg))) {
            return { ok: false, blocked: true, error: "禁止访问原型链属性" };
        }
        if (segments.some(seg => !/^[A-Za-z0-9_$-]+$/.test(seg))) {
            return { ok: false, blocked: false, error: "变量路径包含非法字符" };
        }
        return { ok: true, blocked: false, segments };
    }

    function formatCustomValue(val) {
        if (val === undefined || val === null) return MISSING_PLACEHOLDER;
        const t = typeof val;
        if (t === "boolean") return val ? "是" : "否";
        if (t === "number") return Number.isFinite(val) ? String(val) : MISSING_PLACEHOLDER;
        if (t === "string") return val.length > 0 ? val : "（空）";
        if (Array.isArray(val)) {
            if (val.length === 0) return "数组 (0 项)";
            const allSimple = val.length <= 3 && val.every(x => x === null || ["string", "number", "boolean"].includes(typeof x));
            return allSimple ? `[${val.map(x => String(x)).join(", ")}]` : `数组 (${val.length} 项)`;
        }
        if (t === "object") {
            return `对象 (${Object.keys(val).length} 键)`;
        }
        return MISSING_PLACEHOLDER;
    }

    function readCustomDotPath(host, rawPath) {
        const parsed = parseCustomDotPath(rawPath);
        if (!parsed.ok) {
            return makeErrorReading(parsed.error, { blocked: Boolean(parsed.blocked) });
        }
        const V = getHostVars(host);
        if (!V || typeof V !== "object") {
            return makeMissingReading();
        }
        let cur = V;
        for (const seg of parsed.segments) {
            if (cur === null || cur === undefined || typeof cur !== "object") {
                return makeMissingReading();
            }
            if (!Object.prototype.hasOwnProperty.call(cur, seg)) {
                return makeMissingReading();
            }
            cur = cur[seg];
        }
        if (cur === undefined || cur === null) {
            return makeMissingReading();
        }
        if (typeof cur === "function") {
            return makeErrorReading("不支持读取函数类型", { blocked: true });
        }
        if (typeof cur === "number" && !Number.isFinite(cur)) {
            return makeMissingReading();
        }
        if (Array.isArray(cur)) {
            return makeReading(cur.length, formatCustomValue(cur));
        }
        if (typeof cur === "object") {
            return makeReading(Object.keys(cur).length, formatCustomValue(cur));
        }
        return makeReading(cur, formatCustomValue(cur));
    }

    function resolvePersistentNpcDef(npcKey) {
        return PERSISTENT_NPC_OPTIONS.find(p => p.value === npcKey) || null;
    }

    function readPersistentNpcStat(host, npcKey, statKey) {
        const V = getHostVars(host);
        const def = resolvePersistentNpcDef(npcKey);
        if (!V || !def) return makeMissingReading();
        const perObj = V.per_npc && typeof V.per_npc === "object" ? V.per_npc[npcKey] : null;
        const primaryStats = new Set(["love", "trust", "relation"]);

        if (primaryStats.has(statKey)) {
            if (def.prisonKey) {
                const prisonVal = readFiniteNum(V.prison?.[def.prisonKey]);
                if (prisonVal !== null) {
                    return makeReading(prisonVal, `${prisonVal} / 100（${def.loveAlias}）`);
                }
            } else if (npcKey === "manager") {
                const mgrLove = readFiniteNum(V.managerLove);
                if (mgrLove !== null) {
                    return makeReading(mgrLove, `${mgrLove}（${def.loveAlias}）`);
                }
            } else if (npcKey === "hacker") {
                const directHacker = readFiniteNum(perObj?.[statKey]);
                if (directHacker !== null) {
                    return makeReading(directHacker, String(directHacker));
                }
                if (Array.isArray(V.pubfame?.tasksDone)) {
                    const done = V.pubfame.tasksDone.length;
                    const statusMap = {
                        ready: "可接委托",
                        accepted: "进行中",
                        done: "可交付",
                        finished: "冷却中",
                        hiding: "躲藏中",
                    };
                    const statusLabel = statusMap[V.pubfame.status] || "";
                    return makeReading(done, statusLabel ? `完成 ${done} 项（${statusLabel}）` : `完成 ${done} 项`);
                }
                const hackStage = readFiniteNum(V.pub_hack_job);
                if (hackStage !== null) {
                    return makeReading(hackStage, `阶段 ${hackStage}`);
                }
            }
        }

        if (perObj && typeof perObj === "object" && Object.prototype.hasOwnProperty.call(perObj, statKey)) {
            const val = readFiniteNum(perObj[statKey]);
            if (val !== null) return makeReading(val, String(val));
            if (typeof perObj[statKey] === "string" && perObj[statKey]) {
                return makeReading(perObj[statKey], perObj[statKey]);
            }
        }
        return makeMissingReading();
    }

    function readCrimeSum(host, field) {
        const V = getHostVars(host);
        if (!V || !V.crime || typeof V.crime !== "object") return makeMissingReading();
        let total = 0;
        let foundAny = false;
        for (const opt of CRIME_TYPE_OPTIONS) {
            const entry = V.crime[opt.value];
            if (entry && typeof entry === "object") {
                const num = readFiniteNum(entry[field]);
                if (num !== null) {
                    total += num;
                    foundAny = true;
                }
            }
        }
        if (!foundAny) return makeMissingReading();
        const rounded = Math.round(total);
        const suffix = field === "current" && rounded >= 1000 ? "（达到通缉线）" : "";
        return makeReading(rounded, `${rounded}${suffix}`);
    }

    function getPassageZhLabel(host, passage) {
        if (!passage) return "";
        const map = host?.CE_LOCATION_LABELS_ZH_CN?.labels
            || (typeof globalThis !== "undefined" ? globalThis.CE_LOCATION_LABELS_ZH_CN?.labels : null);
        if (map && Object.prototype.hasOwnProperty.call(map, passage)) {
            return map[passage];
        }
        return "";
    }

    function buildBuiltinMetrics() {
        const list = [];

        // 1. Core stats & physiology (16 metrics)
        for (const def of ALL_CORE_METRIC_DEFS) {
            list.push({
                id: def.value,
                category: "core_stats",
                label: def.label,
                description: `实时查看当前${def.label}数值（$${def.value}）。`,
                keywords: ["核心", "状态", "生理", def.label, def.value, ...(def.keywords || [])],
                params: [],
                read(host) {
                    const V = getHostVars(host);
                    if (!V) return makeMissingReading();
                    const val = readFiniteNum(V[def.value]);
                    if (val === null) return makeMissingReading();
                    const maxVal = def.maxVar ? readFiniteNum(V[def.maxVar]) ?? def.maxDefault : def.maxDefault;
                    const display = maxVal ? `${Math.round(val)} / ${Math.round(maxVal)}` : String(Math.round(val));
                    return makeReading(val, display);
                },
                format(val) {
                    return def.maxDefault ? `${Math.round(val)} / ${def.maxDefault}` : String(val);
                },
            });
        }

        // 2. Clothing wetness, integrity & items
        list.push({
            id: "clothing_wetness_max",
            category: "clothing_items",
            label: "衣物最高湿度",
            description: "汇总上衣、下装与上下内衣四部位的最高湿度（0–200，200 为完全湿透）。",
            keywords: ["衣物", "湿度", "湿身", "湿透", "烘干", "wet", "wetness"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                if (!V) return makeMissingReading();
                const vals = WET_SLOT_METRIC_DEFS
                    .map(d => ({ label: d.label.replace("湿度", ""), val: readFiniteNum(V[d.id]) }))
                    .filter(item => item.val !== null);
                if (vals.length === 0) return makeMissingReading();
                vals.sort((a, b) => b.val - a.val);
                const top = vals[0];
                const pct = Math.round(clampNum((top.val / 200) * 100, 0, 100));
                return makeReading(top.val, top.val > 0 ? `${Math.round(top.val)} / 200（${top.label} ${pct}%）` : "0 / 200（干燥）");
            },
            format: val => `${Math.round(val)} / 200`,
        });

        for (const slotDef of WET_SLOT_METRIC_DEFS) {
            list.push({
                id: slotDef.id,
                category: "clothing_items",
                label: slotDef.label,
                description: `查看${slotDef.label}（$${slotDef.id}，范围 0–200）。`,
                keywords: ["衣物", ...slotDef.keywords],
                params: [],
                read(host) {
                    const V = getHostVars(host);
                    if (!V) return makeMissingReading();
                    const val = readFiniteNum(V[slotDef.id]);
                    if (val === null) return makeMissingReading();
                    return makeReading(val, `${Math.round(val)} / 200`);
                },
                format: val => `${Math.round(val)} / 200`,
            });
        }

        list.push({
            id: "clothing_integrity_min",
            category: "clothing_items",
            label: "穿戴衣物最低耐久",
            description: "扫描当前身上所有已穿戴衣物，显示耐久度最低部位（便于判断是否需要修补）。",
            keywords: ["衣物", "耐久", "破损", "修复", "修补", "最低", "integrity", "worn"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                if (!V || !V.worn || typeof V.worn !== "object") return makeMissingReading();
                let lowest = null;
                for (const { slot, label } of INTEGRITY_SCAN_SLOTS) {
                    const item = V.worn[slot];
                    if (!item || typeof item !== "object") continue;
                    if (item.variable === "naked" || item.name === "naked") continue;
                    const cur = readFiniteNum(item.integrity);
                    if (cur === null) continue;
                    const max = readFiniteNum(item.integrity_max);
                    if (!lowest || cur < lowest.cur) {
                        lowest = { cur, max, label };
                    }
                }
                if (!lowest) return makeMissingReading();
                const display = lowest.max
                    ? `${Math.round(lowest.cur)} / ${Math.round(lowest.max)}（${lowest.label}）`
                    : `${Math.round(lowest.cur)}（${lowest.label}）`;
                return makeReading(lowest.cur, display);
            },
            format: val => String(Math.round(val)),
        });

        for (const wornDef of WORN_INTEGRITY_SLOT_DEFS) {
            list.push({
                id: wornDef.id,
                category: "clothing_items",
                label: wornDef.label,
                description: `查看当前穿戴${wornDef.shortLabel}的耐久度（$worn.${wornDef.slot}.integrity）。`,
                keywords: ["衣物", ...wornDef.keywords],
                params: [],
                read(host) {
                    const V = getHostVars(host);
                    const item = V?.worn?.[wornDef.slot];
                    if (!item || typeof item !== "object") return makeMissingReading();
                    if (item.variable === "naked" || item.name === "naked") {
                        return makeMissingReading();
                    }
                    const cur = readFiniteNum(item.integrity);
                    if (cur === null) return makeMissingReading();
                    const max = readFiniteNum(item.integrity_max);
                    return makeReading(cur, max ? `${Math.round(cur)} / ${Math.round(max)}` : String(Math.round(cur)));
                },
                format: val => String(Math.round(val)),
            });
        }

        list.push({
            id: "spray",
            category: "clothing_items",
            label: "防狼喷雾次数",
            description: "查看当前剩余防狼喷雾次数与上限（$spray / $spraymax）。",
            keywords: ["喷雾", "防狼喷雾", "辣椒水", "道具", "spray", "spraymax"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                if (!V) return makeMissingReading();
                const cur = readFiniteNum(V.spray);
                if (cur === null) return makeMissingReading();
                const max = readFiniteNum(V.spraymax);
                return makeReading(cur, max !== null ? `${Math.trunc(cur)} / ${Math.trunc(max)}` : String(Math.trunc(cur)));
            },
            format: val => `${Math.trunc(val)} 次`,
        });

        list.push({
            id: "condoms",
            category: "clothing_items",
            label: "避孕套数量",
            description: "查看随身携带的避孕套数量（$condoms）。",
            keywords: ["避孕套", "安全套", "道具", "condom", "condoms"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                if (!V) return makeMissingReading();
                const cur = readFiniteNum(V.condoms);
                if (cur === null) return makeMissingReading();
                return makeReading(cur, `${Math.trunc(cur)} 个`);
            },
            format: val => `${Math.trunc(val)} 个`,
        });

        list.push({
            id: "lube",
            category: "clothing_items",
            label: "随身润滑剂",
            description: "统计随身情趣道具栏中的润滑剂瓶数与剩余可用次数（$player.inventory.sextoys.lube）。",
            keywords: ["润滑剂", "润滑液", "道具", "lube", "sextoys"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const lubeArr = V?.player?.inventory?.sextoys?.lube;
                if (!Array.isArray(lubeArr)) {
                    if (V?.player?.inventory?.sextoys && typeof V.player.inventory.sextoys === "object") {
                        return makeReading(0, "0 瓶");
                    }
                    return makeMissingReading();
                }
                const bottles = lubeArr.length;
                const totalUses = lubeArr.reduce((sum, item) => sum + Math.max(0, Math.trunc(readFiniteNum(item?.uses) ?? 0)), 0);
                return makeReading(bottles, bottles > 0 ? `${bottles} 瓶（余 ${totalUses} 次）` : "0 瓶");
            },
            format: val => `${Math.trunc(val)} 瓶`,
        });

        // 3. Economy, Bailey rent & thugs
        list.push({
            id: "money",
            category: "economy_bailey",
            label: "当前金钱 (£)",
            description: "以英镑（£）为单位查看当前持有现金（自动由 $money 便士换算）。",
            keywords: ["金钱", "钱", "现金", "英镑", "经济", "money", "cash"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const pence = readFiniteNum(V?.money);
                if (pence === null) return makeMissingReading();
                const pounds = roundPoundsFromPence(pence);
                return makeReading(pounds, formatPounds(pence));
            },
            format: val => formatPounds(Number(val) * 100),
        });

        list.push({
            id: "rent_money",
            category: "economy_bailey",
            label: "贝利本期房租 (£)",
            description: "以英镑（£）为单位查看本期贝利索要房租金额（$rentMoney）。",
            keywords: ["贝利", "房租", "租金", "经济", "bailey", "rent", "rentMoney"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const pence = readFiniteNum(V?.rentMoney);
                if (pence === null) return makeMissingReading();
                const pounds = roundPoundsFromPence(pence);
                return makeReading(pounds, formatPounds(pence));
            },
            format: val => formatPounds(Number(val) * 100),
        });

        list.push({
            id: "rent_time",
            category: "economy_bailey",
            label: "贝利交租剩余天数",
            description: "查看距离贝利下次收租的剩余天数（$rentTime，≤0 表示已到期或逾期）。",
            keywords: ["贝利", "房租", "天数", "到期", "逾期", "bailey", "rentTime"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const days = readFiniteNum(V?.rentTime);
                if (days === null) return makeMissingReading();
                const d = Math.trunc(days);
                let display = `剩余 ${d} 天`;
                if (d === 0) display = "今日到期 (0 天)";
                else if (d < 0) display = `已逾期 ${Math.abs(d)} 天 (${d})`;
                return makeReading(d, display);
            },
            format: val => `${Math.trunc(val)} 天`,
        });

        list.push({
            id: "bailey_thug_anger",
            category: "economy_bailey",
            label: "贝利打手怒火等级",
            description: "查看贝利打手搜捕怒火等级（$rentThug.anger，0–5 级，越高街头遇袭与埋伏风险越高）。",
            keywords: ["贝利", "打手", "怒火", "追捕", "追债", "thug", "rentThug", "anger", "bailey"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const anger = readFiniteNum(V?.rentThug?.anger);
                if (anger === null) return makeMissingReading();
                const lvl = Math.trunc(anger);
                const desc = THUG_ANGER_LABELS[lvl] || (lvl > 5 ? "极度危险" : "未知");
                return makeReading(lvl, `${lvl} / 5（${desc}）`);
            },
            format: val => `${Math.trunc(val)} / 5`,
        });

        list.push({
            id: "bailey_debt_total",
            category: "economy_bailey",
            label: "贝利累计拒付欠款 (£)",
            description: "以英镑（£）查看累计拒付贝利房租总额（$baileyRefusedToPayTotal）。",
            keywords: ["贝利", "欠款", "拒付", "债务", "bailey", "debt", "baileyRefusedToPayTotal"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const pence = readFiniteNum(V?.baileyRefusedToPayTotal);
                if (pence === null) return makeMissingReading();
                const pounds = roundPoundsFromPence(pence);
                return makeReading(pounds, formatPounds(pence));
            },
            format: val => formatPounds(Number(val) * 100),
        });

        list.push({
            id: "bailey_refused_to_pay",
            category: "economy_bailey",
            label: "贝利拒付追讨标记",
            description: "查看当前是否处于拒付贝利房租后的追讨状态（$baileyRefusedToPay）。",
            keywords: ["贝利", "拒付", "追讨", "房租", "baileyRefusedToPay"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const flag = readFiniteNum(V?.baileyRefusedToPay);
                if (flag === null) return makeMissingReading();
                const n = Math.trunc(flag);
                return makeReading(n, n > 0 ? `追讨中 (${n})` : "未拒付 (0)");
            },
            format: val => (Number(val) > 0 ? `追讨中 (${val})` : "未拒付 (0)"),
        });

        // 4. All 40 Characters (32 Named + 8 Persistent)
        list.push({
            id: "npc_stat",
            category: "npc_relations",
            label: "角色关系指标（全部 40 位角色）",
            description: "查看全部 32 位具名 NPC 与 8 位持久化角色（狱警、囚犯、办公室经理、黑客米奇）的关系数值。",
            keywords: [
                "NPC", "角色", "关系", "好感", "爱意", "信任", "性欲", "支配", "愤怒", "嫉妒", "创伤",
                "具名", "持久化", "狱警", "囚犯", "经理", "米奇", "黑客",
                ...ALL_NPC_OPTIONS.map(o => o.label),
                ...ALL_NPC_OPTIONS.map(o => o.value),
            ],
            params: [
                { key: "npc", label: "目标角色（40 位）", type: "select", default: "Robin", required: true, options: ALL_NPC_OPTIONS },
                { key: "stat", label: "关系属性", type: "select", default: "love", required: true, options: NPC_METRIC_STAT_OPTIONS },
            ],
            summarize(params) {
                const p = params || {};
                const npcKey = p.npc || "Robin";
                const statKey = p.stat || "love";
                const npcLabel = findOptionLabel(ALL_NPC_OPTIONS, npcKey).split(" ")[0];
                const perDef = resolvePersistentNpcDef(npcKey);
                if (perDef && (statKey === "love" || statKey === "trust")) {
                    return `${npcLabel} · ${perDef.loveAlias}`;
                }
                const statLabel = findOptionLabel(NPC_METRIC_STAT_OPTIONS, statKey).split(" ")[0];
                return `${npcLabel} · ${statLabel}`;
            },
            read(host, params) {
                const p = params || {};
                const npcKey = p.npc || "Robin";
                const statKey = p.stat || "love";
                if (resolvePersistentNpcDef(npcKey)) {
                    return readPersistentNpcStat(host, npcKey, statKey);
                }
                const ref = resolveNamedNpcRef(host, npcKey);
                if (!ref || !ref.npcObj) return makeMissingReading();
                const val = readFiniteNum(ref.npcObj[statKey]);
                if (val === null) return makeMissingReading();
                return makeReading(val, String(Math.round(val)));
            },
            format: val => String(Math.round(val)),
        });

        list.push({
            id: "persistent_npc_presence",
            category: "npc_relations",
            label: "持久化角色出场与姓名",
            description: "查看 8 位持久化角色（$per_npc）是否已在当前存档出场及已知姓名。",
            keywords: [
                "持久化", "半具名", "出场", "姓名", "per_npc",
                ...PERSISTENT_NPC_OPTIONS.map(o => o.label),
                ...PERSISTENT_NPC_OPTIONS.map(o => o.value),
            ],
            params: [
                {
                    key: "npc",
                    label: "持久化角色（8 位）",
                    type: "select",
                    default: "anxious_guard",
                    required: true,
                    options: PERSISTENT_NPC_OPTIONS.map(o => ({ value: o.value, label: o.label })),
                },
            ],
            summarize(params) {
                const npcKey = params?.npc || "anxious_guard";
                const label = findOptionLabel(PERSISTENT_NPC_OPTIONS, npcKey).split(" ")[0];
                return `${label} · 出场状态`;
            },
            read(host, params) {
                const V = getHostVars(host);
                const npcKey = params?.npc || "anxious_guard";
                const def = resolvePersistentNpcDef(npcKey);
                if (!V || !def) return makeMissingReading();
                const entry = V.per_npc?.[npcKey];
                if (!entry || typeof entry !== "object") {
                    return makeReading(0, "未出场");
                }
                const knownName = entry.name_known === 1
                    ? (npcKey === "hacker" ? (V.mickeyName || entry.name || "Mickey") : (entry.name || def.defaultTitle))
                    : (npcKey === "manager" && entry.name ? entry.name : def.defaultTitle);
                return makeReading(1, `已出场（${knownName}）`);
            },
            format: val => (Number(val) > 0 ? "已出场" : "未出场"),
        });

        // 5. All 8 Transformations (level + build points)
        for (const tf of TRANSFORM_METRIC_DEFS) {
            list.push({
                id: tf.id,
                category: "transformations",
                label: tf.label,
                description: `查看${tf.label}（$${tf.levelVar}）与转化积累点数（$${tf.buildVar}）。`,
                keywords: ["转化", "等级", "点数", tf.levelVar, tf.buildVar, ...tf.keywords],
                params: [],
                read(host) {
                    const V = getHostVars(host);
                    if (!V) return makeMissingReading();
                    const level = readFiniteNum(V[tf.levelVar]);
                    const build = readFiniteNum(V[tf.buildVar]);
                    if (level === null && build === null) return makeMissingReading();
                    const lv = Math.trunc(level ?? 0);
                    const bp = build !== null ? Math.round(build) : null;
                    const display = bp !== null
                        ? `Lv.${lv} / ${tf.maxLevel}（点数 ${bp}）`
                        : `Lv.${lv} / ${tf.maxLevel}`;
                    return makeReading(lv, display);
                },
                format: val => `Lv.${Math.trunc(val)} / ${tf.maxLevel}`,
            });
        }

        list.push({
            id: "transform_build_points",
            category: "transformations",
            label: "转化积累点数（按种族）",
            description: "读取指定转化路线的原始积累点数（0–100，适合用于自动守护阈值判断）。",
            keywords: ["转化", "点数", "积累", "angelbuild", "demonbuild", "wolfbuild", "catbuild", "cowbuild", "birdbuild", "foxbuild", "fallenbuild"],
            params: [
                { key: "transform", label: "转化路线", type: "select", default: "angelbuild", required: true, options: TRANSFORM_OPTIONS },
            ],
            summarize(params) {
                const key = params?.transform || "angelbuild";
                return findOptionLabel(TRANSFORM_OPTIONS, key).split(" ")[0];
            },
            read(host, params) {
                const V = getHostVars(host);
                const key = params?.transform || "angelbuild";
                const val = readFiniteNum(V?.[key]);
                if (val === null) return makeMissingReading();
                return makeReading(val, `${Math.round(val)} / 100`);
            },
            format: val => `${Math.round(val)} / 100`,
        });

        // 6. Crimes (total current, total history, and per-type across all DoL 0.5.13.8 crime categories)
        list.push({
            id: "crime_total_current",
            category: "crime",
            label: "当前总犯罪证据",
            description: "汇总全部犯罪类型的当前证据值（同 crimeSumCurrent()，达到 1000 即触发警方通缉逮捕）。",
            keywords: ["犯罪", "通缉", "警察", "证据", "逮捕", "crime", "wanted"],
            params: [],
            read: host => readCrimeSum(host, "current"),
            format: val => String(Math.round(val)),
        });

        list.push({
            id: "crime_total_history",
            category: "crime",
            label: "历史总犯罪档案",
            description: "汇总全部犯罪类型的历史累计犯罪值（同 crimeSumHistory()）。",
            keywords: ["犯罪", "历史", "档案", "警察", "crime", "history"],
            params: [],
            read: host => readCrimeSum(host, "history"),
            format: val => String(Math.round(val)),
        });

        list.push({
            id: "crime_by_type",
            category: "crime",
            label: "单项犯罪度（按罪名）",
            description: "查看 DoL 0.5.13.8 各项罪名（盗窃、袭击、卖淫、暴露、拒捕、非法入侵等）的当前证据、历史档案或次数。",
            keywords: [
                "犯罪", "罪名", "通缉", "crime",
                ...CRIME_TYPE_OPTIONS.map(o => o.label),
                ...CRIME_TYPE_OPTIONS.map(o => o.value),
            ],
            params: [
                { key: "crimeType", label: "犯罪类型", type: "select", default: "thievery", required: true, options: CRIME_TYPE_OPTIONS },
                { key: "field", label: "统计维度", type: "select", default: "current", required: true, options: CRIME_FIELD_OPTIONS },
            ],
            summarize(params) {
                const typeKey = params?.crimeType || "thievery";
                const fieldKey = params?.field || "current";
                const tLabel = findOptionLabel(CRIME_TYPE_OPTIONS, typeKey).split(" ")[0];
                const fLabel = findOptionLabel(CRIME_FIELD_OPTIONS, fieldKey).split(" ")[0];
                return `犯罪度 · ${tLabel}（${fLabel}）`;
            },
            read(host, params) {
                const V = getHostVars(host);
                const typeKey = params?.crimeType || "thievery";
                const fieldKey = params?.field || "current";
                const entry = V?.crime?.[typeKey];
                if (!entry || typeof entry !== "object") return makeMissingReading();
                const val = readFiniteNum(entry[fieldKey]);
                if (val === null) return makeMissingReading();
                return makeReading(val, String(Math.round(val)));
            },
            format: val => String(Math.round(val)),
        });

        // 7. 9 Regional Reputations (verified against cheats.twee) + 13 Town Fames (V.fame.*)
        const FARM_STAT_OPTS = Object.freeze([
            { value: "horses", label: "马匹敬意 (horses)" },
            { value: "pigs", label: "猪群敬意 (pigs)" },
            { value: "cattle", label: "牛群敬意 (cattle)" },
            { value: "dogs", label: "猎犬敬意 (dogs)" },
            { value: "aggro", label: "雷米侵扰度 (aggro)" },
            { value: "stage", label: "农场开垦阶段 (farm_stage)" },
        ]);
        list.push({
            id: "rep_farm",
            category: "fame_reputation",
            label: "区域声望 ①：农场",
            description: "查看农场四类牲畜敬意、雷米侵扰度与开垦阶段（$farm / $farm_stage）。",
            keywords: ["声望", "区域声望", "农场", "马匹", "猪群", "牛群", "猎犬", "雷米", "farm", "aggro"],
            params: [{ key: "stat", label: "农场指标", type: "select", default: "aggro", required: true, options: FARM_STAT_OPTS }],
            summarize: p => `农场声望 · ${findOptionLabel(FARM_STAT_OPTS, p?.stat || "aggro").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                const stat = p?.stat || "aggro";
                if (!V) return makeMissingReading();
                if (stat === "stage") {
                    const val = readFiniteNum(V.farm_stage);
                    return val === null ? makeMissingReading() : makeReading(val, `第 ${Math.trunc(val)} / 12 阶段`);
                }
                if (stat === "aggro") {
                    const val = readFiniteNum(V.farm?.aggro);
                    return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
                }
                const val = readFiniteNum(V.farm?.beasts?.[stat]);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 30`);
            },
        });

        const WOLFPACK_STAT_OPTS = Object.freeze([
            { value: "trust", label: "狼群信任 (wolfpacktrust)" },
            { value: "fear", label: "狼群畏惧 (wolfpackfear)" },
            { value: "harmony", label: "狼群和谐度 (wolfpackharmony)" },
            { value: "ferocity", label: "狼群凶猛度 (wolfpackferocity)" },
        ]);
        list.push({
            id: "rep_wolfpack",
            category: "fame_reputation",
            label: "区域声望 ②：狼群",
            description: "查看狼群信任、畏惧、和谐度与凶猛度。",
            keywords: ["声望", "区域声望", "狼群", "狼穴", "黑狼", "wolf", "wolfpack"],
            params: [{ key: "stat", label: "狼群指标", type: "select", default: "trust", required: true, options: WOLFPACK_STAT_OPTS }],
            summarize: p => `狼群声望 · ${findOptionLabel(WOLFPACK_STAT_OPTS, p?.stat || "trust").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                const stat = p?.stat || "trust";
                const map = {
                    trust: ["wolfpacktrust", 30],
                    fear: ["wolfpackfear", 30],
                    harmony: ["wolfpackharmony", 20],
                    ferocity: ["wolfpackferocity", 20],
                };
                const cfg = map[stat] || map.trust;
                const val = readFiniteNum(V?.[cfg[0]]);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / ${cfg[1]}`);
            },
        });

        const SCHOOL_STAT_OPTS = Object.freeze([
            { value: "cool", label: "校园人气 (cool)" },
            { value: "delinquency", label: "违纪度 (delinquency)" },
            { value: "detention", label: "留堂值 (detention)" },
            { value: "crossdress", label: "异装传闻 (schoolrep.crossdress)" },
            { value: "herm", label: "双性传闻 (schoolrep.herm)" },
        ]);
        list.push({
            id: "rep_school",
            category: "fame_reputation",
            label: "区域声望 ③：校园",
            description: "查看校园人气、违纪度、留堂值及校园流言传闻等级。",
            keywords: ["声望", "区域声望", "校园", "学校", "人气", "违纪", "留堂", "传闻", "school", "cool", "delinquency"],
            params: [{ key: "stat", label: "校园指标", type: "select", default: "cool", required: true, options: SCHOOL_STAT_OPTS }],
            summarize: p => `校园声望 · ${findOptionLabel(SCHOOL_STAT_OPTS, p?.stat || "cool").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                if (!V) return makeMissingReading();
                const stat = p?.stat || "cool";
                if (stat === "cool") {
                    const val = readFiniteNum(V.cool);
                    const max = readFiniteNum(V.coolmax) ?? 400;
                    return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / ${Math.round(max)}`);
                }
                if (stat === "delinquency") {
                    const val = readFiniteNum(V.delinquency);
                    return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 1000`);
                }
                if (stat === "detention") {
                    const val = readFiniteNum(V.detention);
                    return val === null ? makeMissingReading() : makeReading(val, String(Math.round(val)));
                }
                if (stat === "crossdress" || stat === "herm") {
                    const val = readFiniteNum(V.schoolrep?.[stat]);
                    return val === null ? makeMissingReading() : makeReading(val, `${Math.trunc(val)} / 5`);
                }
                return makeMissingReading();
            },
        });

        const ASYLUM_STAT_OPTS = Object.freeze([
            { value: "status", label: "乖巧评估 (asylumstatus)" },
            { value: "suspicion", label: "怀疑度 (asylumsuspicion)" },
        ]);
        list.push({
            id: "rep_asylum",
            category: "fame_reputation",
            label: "区域声望 ④：疯人院",
            description: "查看精神病院乖巧评估（$asylumstatus）与怀疑度（$asylumsuspicion）。",
            keywords: ["声望", "区域声望", "疯人院", "精神病院", "怀疑", "asylum"],
            params: [{ key: "stat", label: "疯人院指标", type: "select", default: "status", required: true, options: ASYLUM_STAT_OPTS }],
            summarize: p => `疯人院声望 · ${findOptionLabel(ASYLUM_STAT_OPTS, p?.stat || "status").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                const key = p?.stat === "suspicion" ? "asylumsuspicion" : "asylumstatus";
                const val = readFiniteNum(V?.[key]);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
            },
        });

        const PRISON_STAT_OPTS = Object.freeze([
            { value: "guards", label: "狱警好感 (prison.guards)" },
            { value: "inmates", label: "囚犯声望 (prison.inmates)" },
            { value: "hope", label: "监狱希望 (prison.hope)" },
            { value: "reb", label: "监狱反抗 (prison.reb)" },
            { value: "attention", label: "监狱注目度 (prison.attention)" },
        ]);
        list.push({
            id: "rep_prison",
            category: "fame_reputation",
            label: "区域声望 ⑤：监狱",
            description: "查看监狱狱警好感、囚犯声望、牢狱希望、反抗与注目度（$prison.*）。",
            keywords: ["声望", "区域声望", "监狱", "狱警", "囚犯", "prison"],
            params: [{ key: "stat", label: "监狱指标", type: "select", default: "guards", required: true, options: PRISON_STAT_OPTS }],
            summarize: p => `监狱声望 · ${findOptionLabel(PRISON_STAT_OPTS, p?.stat || "guards").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                const stat = p?.stat || "guards";
                const val = readFiniteNum(V?.prison?.[stat]);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
            },
        });

        list.push({
            id: "rep_docks",
            category: "fame_reputation",
            label: "区域声望 ⑥：码头",
            description: "查看码头工友声望（$docks.status）。",
            keywords: ["声望", "区域声望", "码头", "工友", "docks"],
            params: [{ key: "stat", label: "码头指标", type: "select", default: "status", required: true, options: [{ value: "status", label: "工友声望 (docks.status)" }] }],
            summarize: () => "码头声望 · 工友声望",
            read(host) {
                const V = getHostVars(host);
                const val = readFiniteNum(V?.docks?.status);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
            },
        });

        const PIRATE_STAT_OPTS = Object.freeze([
            { value: "status", label: "船员声望 (pirate_status)" },
            { value: "rank", label: "海盗阶位 (pirate_rank)" },
        ]);
        list.push({
            id: "rep_pirates",
            category: "fame_reputation",
            label: "区域声望 ⑦：海盗船",
            description: "查看海盗船员声望（$pirate_status）与海盗阶位（$pirate_rank）。",
            keywords: ["声望", "区域声望", "海盗", "海盗船", "泽菲尔", "pirate", "pirates"],
            params: [{ key: "stat", label: "海盗指标", type: "select", default: "status", required: true, options: PIRATE_STAT_OPTS }],
            summarize: p => `海盗船声望 · ${findOptionLabel(PIRATE_STAT_OPTS, p?.stat || "status").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                if (p?.stat === "rank") {
                    const val = readFiniteNum(V?.pirate_rank);
                    return val === null ? makeMissingReading() : makeReading(Math.trunc(val), `阶位 ${Math.trunc(val)}`);
                }
                const val = readFiniteNum(V?.pirate_status);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
            },
        });

        const POUND_STAT_OPTS = Object.freeze([
            { value: "status", label: "犬群地位 (pound.status)" },
            { value: "stray_happiness", label: "流浪狗满足度 (stray_happiness)" },
        ]);
        list.push({
            id: "rep_pound",
            category: "fame_reputation",
            label: "区域声望 ⑧：流浪狗收容所",
            description: "查看收容所犬群地位（$pound.status）与流浪狗满足度（$stray_happiness）。",
            keywords: ["声望", "区域声望", "收容所", "流浪狗", "犬群", "pound", "stray"],
            params: [{ key: "stat", label: "收容所指标", type: "select", default: "status", required: true, options: POUND_STAT_OPTS }],
            summarize: p => `收容所声望 · ${findOptionLabel(POUND_STAT_OPTS, p?.stat || "status").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                if (p?.stat === "stray_happiness") {
                    const val = readFiniteNum(V?.stray_happiness);
                    return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
                }
                const val = readFiniteNum(V?.pound?.status);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 100`);
            },
        });

        const ORPHANAGE_STAT_OPTS = Object.freeze([
            { value: "hope", label: "孤儿院希望度 (orphan_hope)" },
            { value: "reb", label: "孤儿院反抗度 (orphan_reb)" },
        ]);
        list.push({
            id: "rep_orphanage",
            category: "fame_reputation",
            label: "区域声望 ⑨：孤儿院",
            description: "查看孤儿院希望度（$orphan_hope）与反抗度（$orphan_reb）。",
            keywords: ["声望", "区域声望", "孤儿院", "希望", "反抗", "orphan", "orphanage"],
            params: [{ key: "stat", label: "孤儿院指标", type: "select", default: "hope", required: true, options: ORPHANAGE_STAT_OPTS }],
            summarize: p => `孤儿院声望 · ${findOptionLabel(ORPHANAGE_STAT_OPTS, p?.stat || "hope").split(" ")[0]}`,
            read(host, p) {
                const V = getHostVars(host);
                const key = p?.stat === "reb" ? "orphan_reb" : "orphan_hope";
                const val = readFiniteNum(V?.[key]);
                return val === null ? makeMissingReading() : makeReading(val, `${Math.round(val)} / 50`);
            },
        });

        list.push({
            id: "fame_stat",
            category: "fame_reputation",
            label: "全镇名声（13 项名声）",
            description: "查看全镇 13 项名声数值（$fame.*，范围 0–2000，含性爱、暴露、格斗、善良、商业、模特等）。",
            keywords: [
                "名声", "声望", "fame", "米奇",
                ...FAME_TYPE_OPTIONS.map(o => o.label),
                ...FAME_TYPE_OPTIONS.map(o => o.value),
            ],
            params: [
                { key: "fameType", label: "名声项目", type: "select", default: "exhibitionism", required: true, options: FAME_TYPE_OPTIONS },
            ],
            summarize(params) {
                const key = params?.fameType || "exhibitionism";
                return findOptionLabel(FAME_TYPE_OPTIONS, key).split(" ")[0];
            },
            read(host, params) {
                const V = getHostVars(host);
                const key = params?.fameType || "exhibitionism";
                const val = readFiniteNum(V?.fame?.[key]);
                if (val === null) return makeMissingReading();
                return makeReading(val, `${Math.round(val)} / 2000`);
            },
            format: val => `${Math.round(val)} / 2000`,
        });

        // 8. Time, Weather, Blood Moon, Festival & Scene
        list.push({
            id: "scene_passage",
            category: "time_scene",
            label: "当前场景名 (Passage)",
            description: "实时显示当前所处的游戏段落名（State.passage / $passage），自动匹配中文地名。",
            keywords: ["场景", "当前场景", "段落", "位置", "地点", "passage", "scene"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const stateObj = getHostState(host);
                const raw = (typeof stateObj?.passage === "string" && stateObj.passage)
                    || (typeof V?.passage === "string" && V.passage)
                    || "";
                if (!raw) return makeMissingReading();
                const zh = getPassageZhLabel(host, raw);
                return makeReading(raw, zh ? `${zh} (${raw})` : raw);
            },
        });

        list.push({
            id: "scene_location",
            category: "time_scene",
            label: "当前所在区域 ($location)",
            description: "实时显示角色当前所属大区域（$location，如城镇、学校、森林、监狱等）。",
            keywords: ["区域", "位置", "地点", "地图", "location"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const raw = typeof V?.location === "string" ? V.location.trim() : "";
                if (!raw) return makeMissingReading();
                const zh = LOCATION_ZH_LABELS[raw];
                return makeReading(raw, zh ? `${zh} (${raw})` : raw);
            },
        });

        list.push({
            id: "game_clock",
            category: "time_scene",
            label: "当前时间与时段",
            description: "显示当前游戏时钟（HH:MM）与昼夜时段；数值为当日零点起的分钟数（0–1439）。",
            keywords: ["时间", "时钟", "几点", "白天", "夜晚", "昼夜", "clock", "time"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const tObj = getHostTime(host);
                let hour = readFiniteNum(tObj?.hour);
                let minute = readFiniteNum(tObj?.minute);
                if (hour === null || minute === null) {
                    const ts = readFiniteNum(V?.timeStamp);
                    if (ts === null) return makeMissingReading();
                    const secs = ((ts % 86400) + 86400) % 86400;
                    hour = Math.floor(secs / 3600);
                    minute = Math.floor((secs % 3600) / 60);
                }
                const h = Math.trunc(clampNum(hour, 0, 23));
                const m = Math.trunc(clampNum(minute, 0, 59));
                const hhmm = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
                const dayState = tObj?.dayState || V?.daystate || "";
                const stateZh = DAY_STATE_ZH_LABELS[dayState] || "";
                return makeReading((h * 60) + m, stateZh ? `${hhmm}（${stateZh}）` : hhmm);
            },
            format(val) {
                const mins = Math.max(0, Math.trunc(Number(val) || 0));
                const h = Math.floor(mins / 60) % 24;
                const m = mins % 60;
                return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
            },
        });

        list.push({
            id: "game_hour",
            category: "time_scene",
            label: "当前小时 (0–23)",
            description: "读取当前小时数（0–23），适合用于自动守护按时间段触发。",
            keywords: ["小时", "时间", "时钟", "hour"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                let hour = readFiniteNum(getHostTime(host)?.hour);
                if (hour === null) {
                    const ts = readFiniteNum(V?.timeStamp);
                    if (ts === null) return makeMissingReading();
                    hour = Math.floor((((ts % 86400) + 86400) % 86400) / 3600);
                }
                const h = Math.trunc(clampNum(hour, 0, 23));
                return makeReading(h, `${h} 时`);
            },
            format: val => `${Math.trunc(val)} 时`,
        });

        list.push({
            id: "game_date",
            category: "time_scene",
            label: "游戏天数与日期",
            description: "显示开局以来累计天数、月日与星期（原始值为累计天数 Time.days）。",
            keywords: ["日期", "天数", "星期", "日历", "date", "days"],
            params: [],
            read(host) {
                const tObj = getHostTime(host);
                const days = readFiniteNum(tObj?.days);
                const month = readFiniteNum(tObj?.month);
                const monthDay = readFiniteNum(tObj?.monthDay);
                const weekDayZh = WEEKDAY_ZH_LABELS[tObj?.weekDayName] || "";
                if (days === null && month === null && monthDay === null) return makeMissingReading();
                const parts = [];
                if (days !== null) parts.push(`第 ${Math.trunc(days)} 天`);
                if (month !== null && monthDay !== null) parts.push(`${Math.trunc(month)}月${Math.trunc(monthDay)}日`);
                if (weekDayZh) parts.push(`（${weekDayZh}）`);
                const val = days !== null ? Math.trunc(days) : `${Math.trunc(month)}-${Math.trunc(monthDay)}`;
                return makeReading(val, parts.join(" · ").replace(" · （", "（"));
            },
            format: val => `第 ${val} 天`,
        });

        list.push({
            id: "game_season",
            category: "time_scene",
            label: "当前季节",
            description: "查看当前游戏季节（春季 / 夏季 / 秋季 / 冬季）。",
            keywords: ["季节", "春夏秋冬", "season", "spring", "summer", "autumn", "winter"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const raw = String(getHostTime(host)?.season || V?.season || "").trim().toLowerCase();
                if (!raw) return makeMissingReading();
                return makeReading(raw, SEASON_ZH_LABELS[raw] || raw);
            },
        });

        list.push({
            id: "game_weather",
            category: "time_scene",
            label: "当前天气与气温",
            description: "查看当前室外天气状态与实时温度（Weather.name / Weather.temperature / $weather）。",
            keywords: ["天气", "气温", "温度", "下雨", "下雪", "晴天", "weather", "temperature"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const wObj = host?.Weather;
                const raw = String(wObj?.name || V?.weather || "").trim();
                if (!raw) return makeMissingReading();
                let label = WEATHER_ZH_LABELS[raw] || raw;
                if (raw === "lightPrecipitation" && wObj?.precipitation === "rain") label = "小雨";
                else if (raw === "lightPrecipitation" && wObj?.precipitation === "snow") label = "小雪";
                else if (raw === "heavyPrecipitation" && wObj?.precipitation === "rain") label = "大雨";
                else if (raw === "heavyPrecipitation" && wObj?.precipitation === "snow") label = "大雪";
                const temp = readFiniteNum(wObj?.temperature);
                const display = temp !== null ? `${label} · ${Math.round(temp)}°C` : label;
                return makeReading(raw, display);
            },
        });

        list.push({
            id: "blood_moon_status",
            category: "time_scene",
            label: "血月 / 月相状态",
            description: "检测当前是否处于血月或月末/月初特殊月相（Weather.bloodMoon / $moonstate；1=血月，0=正常）。",
            keywords: ["血月", "月相", "满月", "幽灵", "bloodMoon", "moonstate"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                const wObj = host?.Weather;
                const hasWeatherFlag = typeof wObj?.bloodMoon === "boolean";
                const moonstate = V?.moonstate;
                const hasMoonState = moonstate !== undefined;
                if (!hasWeatherFlag && !hasMoonState) return makeMissingReading();
                const isBloodMoon = wObj?.bloodMoon === true || moonstate === "evening" || moonstate === "morning";
                if (!isBloodMoon) return makeReading(0, "正常月相");
                const detail = moonstate === "evening"
                    ? "血月（入夜）"
                    : (moonstate === "morning" ? "血月（清晨）" : "血月激活");
                return makeReading(1, detail);
            },
            format: val => (Number(val) > 0 ? "血月激活" : "正常月相"),
        });

        list.push({
            id: "festival_status",
            category: "time_scene",
            label: "当前节日状态",
            description: "检测万圣节（$halloween）、圣诞节（$christmas）与情人节（$valentines）是否生效。",
            keywords: ["节日", "万圣节", "圣诞节", "情人节", "festival", "halloween", "christmas", "valentines"],
            params: [],
            read(host) {
                const V = getHostVars(host);
                if (!V) return makeMissingReading();
                const activeKeys = [];
                const activeLabels = [];
                if (V.halloween) { activeKeys.push("halloween"); activeLabels.push("万圣节"); }
                if (V.christmas) { activeKeys.push("christmas"); activeLabels.push("圣诞节"); }
                if (V.valentines) { activeKeys.push("valentines"); activeLabels.push("情人节"); }
                if (activeKeys.length === 0) {
                    return makeReading("none", "非节日");
                }
                return makeReading(activeKeys.join(","), activeLabels.join(" / "));
            },
        });

        // 9. Safe read-only custom variable dot-path
        list.push({
            id: "custom_path",
            category: "custom",
            label: "自定义变量路径（只读）",
            description: "进阶只读监控：输入任意存档变量路径（如 V.earSlime.growth、$farm.aggro），缺失自动显示占位符且绝不修改存档。",
            keywords: ["自定义", "变量", "路径", "点路径", "高级", "只读", "custom", "path", "variable"],
            params: [
                {
                    key: "path",
                    label: "变量路径（支持 V.xxx / $xxx / xxx）",
                    type: "text",
                    default: "",
                    placeholder: "例如：V.earSlime.growth 或 $farm.aggro",
                    required: true,
                },
            ],
            summarize(params) {
                const raw = String(params?.path || "").trim();
                return raw ? `自定义路径 (${raw})` : "自定义变量路径";
            },
            read(host, params) {
                return readCustomDotPath(host, params?.path);
            },
            format: val => formatCustomValue(val),
        });

        return list;
    }

    function registerMetric(metricDef) {
        if (!metricDef || typeof metricDef !== "object" || typeof metricDef.id !== "string" || !metricDef.id.trim()) {
            throw new Error("Metric definition requires a non-empty string id");
        }
        if (typeof metricDef.read !== "function") {
            throw new Error(`Metric "${metricDef.id}" requires a read(host, params) function`);
        }
        const normalized = Object.assign(
            {
                category: "core_stats",
                label: metricDef.id,
                description: "",
                keywords: [],
                params: [],
                format: val => (val === undefined || val === null ? MISSING_PLACEHOLDER : String(val)),
            },
            metricDef,
            { id: metricDef.id.trim() },
        );
        metricsMap.set(normalized.id, normalized);
        return normalized;
    }

    function registerMetrics(list) {
        if (!Array.isArray(list)) return [];
        return list.map(registerMetric);
    }

    function unregisterMetric(id) {
        return metricsMap.delete(String(id || ""));
    }

    // Register all verified built-in DoL 0.5.13.8 metrics at module init
    registerMetrics(buildBuiltinMetrics());

    function getMetricCategories() {
        return METRIC_CATEGORIES.slice();
    }

    function getMetrics() {
        return Array.from(metricsMap.values());
    }

    function getMetric(id) {
        return metricsMap.get(String(id || "")) || null;
    }

    function getMetricsByCategory(categoryId) {
        if (!categoryId || categoryId === "all") return getMetrics();
        return getMetrics().filter(m => m.category === categoryId);
    }

    function getDefaultMetricParams(metricId) {
        const def = getMetric(metricId);
        if (!def || !Array.isArray(def.params)) return {};
        const out = {};
        for (const p of def.params) {
            if (p.default !== undefined) out[p.key] = p.default;
        }
        return out;
    }

    function summarizeMetric(metricRef) {
        const metricId = typeof metricRef === "string" ? metricRef.trim() : String(metricRef?.metricId || "").trim();
        const params = typeof metricRef === "object" && metricRef && metricRef.params ? metricRef.params : {};
        const def = getMetric(metricId);
        if (!def) return metricId || "未选择指标";
        if (typeof def.summarize === "function") {
            try {
                return String(def.summarize(params) || def.label || def.id);
            } catch (_) {
                return def.label || def.id;
            }
        }
        return def.label || def.id;
    }

    function searchMetrics(query, options = {}) {
        const categoryId = options?.categoryId || "all";
        const list = getMetricsByCategory(categoryId);
        const q = String(query || "").trim().toLowerCase();
        if (!q) return list;
        const tokens = q.split(/\s+/).filter(Boolean);
        return list.filter(metric => {
            const hayParts = [
                metric.id,
                metric.label,
                metric.description,
                ...(Array.isArray(metric.keywords) ? metric.keywords : []),
            ];
            if (Array.isArray(metric.params)) {
                for (const param of metric.params) {
                    hayParts.push(param.label || "");
                    if (Array.isArray(param.options)) {
                        for (const opt of param.options) {
                            hayParts.push(typeof opt === "object" ? `${opt.label} ${opt.value}` : String(opt));
                        }
                    }
                }
            }
            const hay = hayParts.join(" ").toLowerCase();
            return tokens.every(tok => hay.includes(tok));
        });
    }

    function readMetric(metricRef, host) {
        const metricId = typeof metricRef === "string" ? metricRef.trim() : String(metricRef?.metricId || "").trim();
        const params = typeof metricRef === "object" && metricRef && metricRef.params ? metricRef.params : {};
        const def = getMetric(metricId);
        if (!def) {
            return {
                ok: false,
                missing: true,
                value: undefined,
                display: MISSING_PLACEHOLDER,
                metricId,
                label: metricId || "未知指标",
                error: metricId ? `未注册的监控指标：${metricId}` : "未选择监控指标",
            };
        }
        const label = summarizeMetric({ metricId, params });
        try {
            const raw = def.read(host, params);
            if (raw && typeof raw === "object" && raw.__isMetricReading === true) {
                const out = {
                    ok: raw.ok !== false,
                    missing: Boolean(raw.missing),
                    value: raw.missing ? undefined : raw.value,
                    display: raw.missing
                        ? MISSING_PLACEHOLDER
                        : (raw.display !== undefined && raw.display !== null ? String(raw.display) : formatMetricValue({ metricId, params }, raw.value)),
                    metricId,
                    label,
                };
                if (raw.error) out.error = String(raw.error);
                if (raw.blocked) out.blocked = true;
                return out;
            }
            if (raw === undefined || raw === null || (typeof raw === "number" && !Number.isFinite(raw))) {
                return {
                    ok: true,
                    missing: true,
                    value: undefined,
                    display: MISSING_PLACEHOLDER,
                    metricId,
                    label,
                };
            }
            const display = formatMetricValue({ metricId, params }, raw);
            return {
                ok: true,
                missing: false,
                value: raw,
                display,
                metricId,
                label,
            };
        } catch (err) {
            return {
                ok: false,
                missing: true,
                value: undefined,
                display: MISSING_PLACEHOLDER,
                metricId,
                label,
                error: String(err?.message || err || "读取指标异常"),
            };
        }
    }

    function formatMetricValue(metricRef, value) {
        if (value === undefined || value === null || (typeof value === "number" && !Number.isFinite(value))) {
            return MISSING_PLACEHOLDER;
        }
        const metricId = typeof metricRef === "string" ? metricRef : metricRef?.metricId;
        const params = typeof metricRef === "object" && metricRef ? metricRef.params : {};
        const def = getMetric(metricId);
        if (def && typeof def.format === "function") {
            try {
                return String(def.format(value, params));
            } catch (_) {
                return String(value);
            }
        }
        return String(value);
    }

    return {
        ACTION_CATEGORIES,
        METRIC_CATEGORIES,
        CORE_STAT_DEFS,
        NAMED_NPC_OPTIONS,
        PERSISTENT_NPC_OPTIONS,
        ALL_NPC_OPTIONS,
        NPC_STAT_OPTIONS,
        NPC_METRIC_STAT_OPTIONS,
        TRANSFORM_OPTIONS,
        CRIME_TYPE_OPTIONS,
        CRIME_FIELD_OPTIONS,
        FAME_TYPE_OPTIONS,
        SAFE_LOCATION_OPTIONS,
        MISSING_PLACEHOLDER,
        getActionCategories,
        getActionBlocks,
        getActionBlock,
        getActionBlocksByCategory,
        searchActionBlocks,
        getDefaultParams,
        summarizeStep,
        registerActionBlock,
        unregisterActionBlock,
        getMetricCategories,
        registerMetric,
        registerMetrics,
        unregisterMetric,
        getMetrics,
        getMetric,
        getMetricsByCategory,
        getDefaultMetricParams,
        summarizeMetric,
        searchMetrics,
        readCustomDotPath,
        readMetric,
        formatMetricValue,
        isStoryLauncherAvailable,
        findStoryEventEntry,
        searchStoryEventEntries,
    };
});
