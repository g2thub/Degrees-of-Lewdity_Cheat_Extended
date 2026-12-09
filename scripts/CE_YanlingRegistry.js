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

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        if (host.State && typeof host.State.variables === "object" && host.State.variables !== null) {
            return host.State.variables;
        }
        if (host.V && typeof host.V === "object") {
            return host.V;
        }
        return null;
    }

    function getHostSetup(host) {
        if (!host || typeof host !== "object") return null;
        return host.setup && typeof host.setup === "object" ? host.setup : null;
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
                if (host?.Time && typeof host.Time.set === "function") {
                    host.Time.set(value);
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
                if (host?.Time && typeof host.Time.set === "function") {
                    host.Time.set(nextTs);
                } else {
                    V.timeStamp = nextTs;
                }
                const hh = String(host?.Time?.hour ?? Math.floor((Math.max(0, V.timeStamp) / 3600) % 24)).padStart(2, "0");
                const mm = String(host?.Time?.minute ?? Math.floor((Math.max(0, V.timeStamp) % 3600) / 60)).padStart(2, "0");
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
                if (host?.Time && typeof host.Time.setTime === "function") {
                    host.Time.setTime(hour, minute);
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

                if (host?.Story && typeof host.Story.has === "function" && !host.Story.has(passage)) {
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

                if (host?.Engine && typeof host.Engine.play === "function") {
                    try {
                        if (typeof host.closeOverlay === "function") host.closeOverlay();
                    } catch (_) { /* ignore */ }
                    host.Engine.play(passage);
                    return { ok: true, jumpedTo: passage, changes: [`已传送至 ${label}`] };
                }

                return { ok: false, error: "当前环境缺少传送或场景跳转接口" };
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

    // Extension seam for Ticket #5 (Shared Readable Metrics Library)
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
                format: val => (val === undefined || val === null ? "—" : String(val)),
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

    function getMetrics() {
        return Array.from(metricsMap.values());
    }

    function getMetric(id) {
        return metricsMap.get(String(id || "")) || null;
    }

    function searchMetrics(query, options = {}) {
        const categoryId = options?.categoryId || "all";
        const list = categoryId === "all"
            ? getMetrics()
            : getMetrics().filter(m => m.category === categoryId);
        const q = String(query || "").trim().toLowerCase();
        if (!q) return list;
        const tokens = q.split(/\s+/).filter(Boolean);
        return list.filter(metric => {
            const hay = [
                metric.id,
                metric.label,
                metric.description,
                ...(Array.isArray(metric.keywords) ? metric.keywords : []),
            ].join(" ").toLowerCase();
            return tokens.every(tok => hay.includes(tok));
        });
    }

    function readMetric(metricRef, host) {
        const metricId = typeof metricRef === "string" ? metricRef : metricRef?.metricId;
        const params = typeof metricRef === "object" && metricRef ? metricRef.params : {};
        const def = getMetric(metricId);
        if (!def) return undefined;
        try {
            return def.read(host, params);
        } catch (_) {
            return undefined;
        }
    }

    function formatMetricValue(metricRef, value) {
        if (value === undefined || value === null || (typeof value === "number" && !Number.isFinite(value))) {
            return "—";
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
        CORE_STAT_DEFS,
        NAMED_NPC_OPTIONS,
        NPC_STAT_OPTIONS,
        TRANSFORM_OPTIONS,
        SAFE_LOCATION_OPTIONS,
        getActionCategories,
        getActionBlocks,
        getActionBlock,
        getActionBlocksByCategory,
        searchActionBlocks,
        getDefaultParams,
        summarizeStep,
        registerActionBlock,
        unregisterActionBlock,
        registerMetric,
        registerMetrics,
        unregisterMetric,
        getMetrics,
        getMetric,
        searchMetrics,
        readMetric,
        formatMetricValue,
    };
});
