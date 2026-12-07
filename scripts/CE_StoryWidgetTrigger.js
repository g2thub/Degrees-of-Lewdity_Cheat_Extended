/** Widget container trigger primitive and reusable declarative setup preset appliers. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (!installed) {
                const setup = target.setup;
                if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
                if (!Object.isExtensible(setup)) return false;
                setup.CEStoryWidgetTrigger = pluginApi;
                installed = true;
            }
            pluginApi.installNpcClothesCompatGuard?.(target);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") {
            if (target.document && typeof target.jQuery === "function") {
                target.jQuery(target.document).one(":storyready.CEStoryWidgetTriggerNpcClothes", () => {
                    pluginApi.installNpcClothesCompatGuard?.(target);
                });
            }
            return installed;
        }
        const namespace = ".CEStoryWidgetTriggerRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const nodePoolPin = typeof require === "function" ? require("./CE_StoryPoolPin.js") : null;
    const nodeSandbox = typeof require === "function" ? require("./CE_StorySandbox.js") : null;
    const nodeSchema = typeof require === "function" ? require("./CE_StoryRecipeSchema.js") : null;

    const CLOTHING_PRESETS = Object.freeze({
        naked: Object.freeze({
            over_upper: { name: "naked", type: ["naked"], integrity: 0, exposed: 2 },
            over_lower: { name: "naked", type: ["naked"], integrity: 0, exposed: 2 },
            upper: { name: "naked", type: ["naked"], integrity: 0, exposed: 2 },
            lower: { name: "naked", type: ["naked"], integrity: 0, exposed: 2 },
            under_upper: { name: "naked", type: ["naked"], integrity: 0, exposed: 1 },
            under_lower: { name: "naked", type: ["naked"], integrity: 0, exposed: 1 },
        }),
        school: Object.freeze({
            upper: { name: "school shirt", variable: "schoolshirt", type: ["school", "normal"], integrity: 200, exposed: 0 },
            lower: { name: "school shorts", variable: "schoolshorts", type: ["school", "normal"], integrity: 200, exposed: 0 },
            under_lower: { name: "plain panties", variable: "plainpanties", type: ["normal"], integrity: 100, exposed: 0 },
        }),
        uniform: Object.freeze({
            upper: { name: "school shirt", variable: "schoolshirt", type: ["school", "normal"], integrity: 200, exposed: 0 },
            lower: { name: "school shorts", variable: "schoolshorts", type: ["school", "normal"], integrity: 200, exposed: 0 },
            under_lower: { name: "plain panties", variable: "plainpanties", type: ["normal"], integrity: 100, exposed: 0 },
        }),
        swim: Object.freeze({
            upper: { name: "naked", type: ["naked"], integrity: 0, exposed: 1 },
            lower: { name: "naked", type: ["naked"], integrity: 0, exposed: 1 },
            under_upper: { name: "swimsuit top", variable: "swimsuittop", type: ["swim"], integrity: 150, exposed: 0 },
            under_lower: { name: "swimsuit bottom", variable: "swimsuitbottom", type: ["swim"], integrity: 150, exposed: 0 },
        }),
        sleep: Object.freeze({
            upper: { name: "pyjama shirt", variable: "pyjamashirt", type: ["sleep", "normal"], integrity: 150, exposed: 0 },
            lower: { name: "pyjama bottoms", variable: "pyjamabottoms", type: ["sleep", "normal"], integrity: 150, exposed: 0 },
        }),
        towel: Object.freeze({
            upper: { name: "towel top", variable: "toweltop", type: ["towel"], integrity: 100, exposed: 1 },
            lower: { name: "towel skirt", variable: "towelskirt", type: ["towel"], integrity: 100, exposed: 1 },
        }),
        casual: Object.freeze({
            upper: { name: "t-shirt", variable: "tshirt", type: ["normal"], integrity: 150, exposed: 0 },
            lower: { name: "jeans", variable: "jeans", type: ["normal"], integrity: 150, exposed: 0 },
            under_lower: { name: "plain panties", variable: "plainpanties", type: ["normal"], integrity: 100, exposed: 0 },
        }),
    });

    const TRANSFORMATION_RULES = Object.freeze({
        angel: { varName: "angel", group: "angel", flag: "specialTransform", levels: [[4, ["halo"]], [6, ["wings"]]] },
        fallenangel: { varName: "fallenangel", group: "fallenAngel", flag: "specialTransform", levels: [[2, ["halo", "wings"]]] },
        demon: { varName: "demon", group: "demon", flag: "specialTransform", levels: [[2, ["horns"]], [4, ["tail"]], [6, ["wings"]]] },
        wolf: { varName: "wolfgirl", group: "wolf", flag: "physicalTransform", traitThreshold: 2, levels: [[4, ["ears", "pubes", "pits"]], [6, ["tail"]]] },
        wolfgirl: { varName: "wolfgirl", group: "wolf", flag: "physicalTransform", traitThreshold: 2, levels: [[4, ["ears", "pubes", "pits"]], [6, ["tail"]]] },
        cat: { varName: "cat", group: "cat", flag: "physicalTransform", traitThreshold: 2, levels: [[4, ["ears"]], [6, ["tail"]], [7, ["heterochromia"]]] },
        cow: { varName: "cow", group: "cow", flag: "physicalTransform", levels: [[2, ["horns"]], [4, ["ears"]], [6, ["tail"]]] },
        fox: { varName: "fox", group: "fox", flag: "physicalTransform", levels: [[2, ["ears", "cheeks"]], [6, ["tail"]]] },
        bird: { varName: "harpy", group: "bird", flag: "physicalTransform", levels: [[2, ["eyes", "malar"]], [4, ["plumage", "wings"]], [6, ["tail"]]] },
        harpy: { varName: "harpy", group: "bird", flag: "physicalTransform", levels: [[2, ["eyes", "malar"]], [4, ["plumage", "wings"]], [6, ["tail"]]] },
    });

    const DEFAULT_MINE_STATE = Object.freeze({
        hope: 0,
        bomb: { parts: 0, progress: 0 },
        job: { list: [], mining: { shackle: 8 }, cleaning: {} },
        favor: { job: {} },
        distraction: {},
        setup: {},
        tunnel: {},
        gemPool: [],
    });

    const DEFAULT_FISHING_STATE = Object.freeze({
        currentBait: undefined,
        autoRebait: false,
        baitShopRequestsCompleted: 0,
        locationsFound: [],
    });

    const DEFAULT_FARM_STATE = Object.freeze({
        wall: 1,
        build: 0,
        build_finished: [],
        wage: 15,
        clearing: 100,
        milking: { caught: false, alexNightEvent: false, catchChance: 0, dayMilking: false },
        beasts: { pigs: 3, horses: 3, cattle: 3, dogs: 3 },
    });

    const DEFAULT_FARM_WORK_STATE = Object.freeze({
        time: 0,
        shower: 0,
        border: 0,
        yard: 0,
        chickens_fed: 0,
        chickens_out: 0,
        pigs_fed: 0,
        pigs_out: 0,
        horses_brushed: 0,
        horses_out: 1,
        horses_satisfied: 0,
        cattle_out: 0,
        cattle_milked: 0,
        cattle_need: 0,
        dogs_fed: 0,
        fence_damage: 0,
        recent_shift: 0,
        cottage_clean: 0,
        alex: "still",
        horse: { monster: false, monster_roll: false, gender: "m", gender_plural: "m", genitals: "penis" },
        pig: { monster: false, monster_roll: false, gender: "m", gender_plural: "m", genitals: "penis" },
        cattle: { monster: false, monster_roll: false, gender: "f", gender_plural: "f", genitals: "vagina" },
        dog: { monster: false, monster_roll: false, gender: "m", gender_plural: "m", genitals: "penis" },
    });

    const FLAG_STATE_DEFAULTS = Object.freeze({
        mine: DEFAULT_MINE_STATE,
        fishing: DEFAULT_FISHING_STATE,
        farm: DEFAULT_FARM_STATE,
        farm_work: DEFAULT_FARM_WORK_STATE,
    });

    const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

    function getShared(host) {
        return host?.setup?.CEStoryPoolPin?.helpers || nodePoolPin?.helpers;
    }

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function isSafeKey(key) {
        return typeof key === "string" && key.length > 0 && !FORBIDDEN_KEYS.has(key);
    }

    function hasForbiddenPathSegment(rawPath) {
        if (typeof rawPath !== "string" || !rawPath.trim()) return true;
        const segments = rawPath.trim().replace(/^(V|T)\./, "").split(".");
        return !segments.length || segments.some(seg => !seg || FORBIDDEN_KEYS.has(seg));
    }

    function sanitizeValue(value, cloneFn, seen = new Map()) {
        if (value === null || typeof value !== "object") return value;
        if (seen.has(value)) return seen.get(value);
        const safeClone = typeof cloneFn === "function" ? cloneFn : (v => v);
        if (value instanceof Date || value instanceof RegExp || value instanceof Set || value instanceof Map) {
            return safeClone(value);
        }
        if (Array.isArray(value)) {
            const out = [];
            seen.set(value, out);
            for (const item of value) out.push(sanitizeValue(item, safeClone, seen));
            return out;
        }
        const out = {};
        seen.set(value, out);
        for (const [key, val] of Object.entries(value)) {
            if (!isSafeKey(key)) continue;
            out[key] = sanitizeValue(val, safeClone, seen);
        }
        return out;
    }

    function mergePlainObjects(target, source, cloneFn) {
        if (!isPlainObject(target) || !isPlainObject(source)) return;
        for (const [key, value] of Object.entries(source)) {
            if (!isSafeKey(key)) continue;
            const hasOwn = Object.prototype.hasOwnProperty.call(target, key);
            if (isPlainObject(value)) {
                if (!hasOwn || !isPlainObject(target[key])) {
                    target[key] = {};
                }
                mergePlainObjects(target[key], value, cloneFn);
            } else {
                target[key] = sanitizeValue(value, cloneFn);
            }
        }
    }

    function fillMissingDefaults(target, defaults, cloneFn) {
        if (!isPlainObject(target) || !isPlainObject(defaults)) return;
        for (const [k, defVal] of Object.entries(defaults)) {
            if (!isSafeKey(k)) continue;
            if (target[k] === undefined) {
                target[k] = cloneFn(defVal);
            } else if (isPlainObject(defVal) && isPlainObject(target[k])) {
                fillMissingDefaults(target[k], defVal, cloneFn);
            }
        }
    }

    function pushUnique(array, value, cloneFn) {
        if (!array.includes(value)) array.push(cloneFn(value));
    }

    function applyWeather(host, vars, weatherName) {
        if (!vars || typeof weatherName !== "string" || !weatherName.trim()) return;
        vars.weather = weatherName;
        const weatherTypes = host?.Weather?.genSettings?.weatherTypes;
        const lower = weatherName.trim().toLowerCase();
        let effectiveName = weatherName;
        if (Array.isArray(weatherTypes) && !weatherTypes.some(wt => typeof wt?.name === "string" && wt.name.toLowerCase() === lower)) {
            if (lower === "rain" || lower === "snow") {
                effectiveName = "lightPrecipitation";
            } else if (lower === "overcast") {
                effectiveName = "heavyClouds";
            }
        }
        const setWeatherFn = typeof host?.setWeather === "function"
            ? (name, instant) => host.setWeather(name, instant)
            : (typeof host?.Weather?.WeatherGeneration?.setWeather === "function"
                ? (name, instant) => host.Weather.WeatherGeneration.setWeather(name, instant)
                : null);
        if (setWeatherFn) {
            if (Array.isArray(vars.weatherObj?.keypointsArr)
                && vars.weatherObj.keypointsArr.length < 1
                && typeof host?.Weather?.WeatherGeneration?.updateWeather === "function") {
                try { host.Weather.WeatherGeneration.updateWeather(); } catch (_) {}
            }
            try { setWeatherFn(effectiveName, true); } catch (_) {}
            if (typeof host?.Weather?.Temperature?.set === "function") {
                const applyTemperature = targetTemp => {
                    try {
                        host.Weather.Temperature.updateTemperature?.();
                        host.Weather.Temperature.set(targetTemp);
                        if (typeof host?.DateTime === "function" && Number.isFinite(host?.Time?.date?.timeStamp)) {
                            const nextDay = new host.DateTime(host.Time.date.timeStamp + 86400);
                            if (nextDay.month === host.Time.date.month) {
                                host.Weather.Temperature.set(targetTemp, nextDay);
                            } else if (Array.isArray(vars.weatherObj?.monthlyTemperatures)
                                && Array.isArray(vars.weatherObj.monthlyTemperatures[1]?.t)) {
                                vars.weatherObj.monthlyTemperatures[1].t[0] = targetTemp;
                            }
                        }
                        host.Weather.Temperature.updateTemperature?.();
                    } catch (_) {}
                };
                if (lower === "snow") {
                    applyTemperature(-10);
                    if (isPlainObject(vars.weatherObj)) {
                        vars.weatherObj.snow = Math.max(Number(vars.weatherObj.snow) || 0, 200);
                    }
                } else if (lower === "rain") {
                    applyTemperature(20);
                } else if (lower === "lightprecipitation" || lower === "heavyprecipitation") {
                    if ([1, 2, 12].includes(host?.Time?.month) || (Number(vars.weatherObj?.snow) || 0) > 0) {
                        applyTemperature(-10);
                    } else {
                        applyTemperature(20);
                    }
                }
            }
        }
    }

    function applyTimePreset(timeSpec, ctx) {
        const host = ctx?.host;
        const shared = getShared(host);
        const helpers = shared?.resolveHelpers?.(host);
        const resolver = helpers?.resolveTimeSpec || nodeSandbox?.resolveTimeSpec;
        if (typeof resolver === "function") {
            return resolver(timeSpec, ctx);
        }
        return [];
    }

    function applyLocationPreset(locationSpec, ctx) {
        const { host, vars } = ctx;
        const writes = [];
        if (!vars || locationSpec == null) return writes;
        if (typeof locationSpec === "string" && locationSpec.trim()) {
            vars.location = locationSpec;
            if (locationSpec === "avery_skyscraper" && !isPlainObject(vars.avery_tower)) {
                vars.avery_tower = { progress: 80 };
                writes.push({ path: "V.avery_tower", value: vars.avery_tower });
            }
            if (locationSpec === "avery_mansion" && !isPlainObject(vars.avery_mansion)) {
                vars.avery_mansion = { schedule: "work" };
                writes.push({ path: "V.avery_mansion", value: vars.avery_mansion });
            }
            writes.push({ path: "V.location", value: locationSpec });
            return writes;
        }
        if (!isPlainObject(locationSpec)) return writes;

        for (const field of ["location", "bus"]) {
            if (typeof locationSpec[field] === "string" && locationSpec[field].trim()) {
                vars[field] = locationSpec[field];
                writes.push({ path: `V.${field}`, value: locationSpec[field] });
            }
        }
        if (vars.location === "avery_skyscraper" && !isPlainObject(vars.avery_tower)) {
            vars.avery_tower = { progress: 80 };
            writes.push({ path: "V.avery_tower", value: vars.avery_tower });
        }
        if (vars.location === "avery_mansion" && !isPlainObject(vars.avery_mansion)) {
            vars.avery_mansion = { schedule: "work" };
            writes.push({ path: "V.avery_mansion", value: vars.avery_mansion });
        }
        for (const flagField of ["outside", "inwater"]) {
            if (locationSpec[flagField] !== undefined) {
                const value = typeof locationSpec[flagField] === "boolean"
                    ? (locationSpec[flagField] ? 1 : 0)
                    : locationSpec[flagField];
                vars[flagField] = value;
                writes.push({ path: `V.${flagField}`, value });
            }
        }
        if (typeof locationSpec.weather === "string" && locationSpec.weather.trim()) {
            applyWeather(host, vars, locationSpec.weather);
            writes.push({ path: "V.weather", value: locationSpec.weather });
        }
        return writes;
    }

    function installNpcClothesCompatGuard(host) {
        if (!host) return;
        if (typeof Object.defineProperty === "function" && !("speech_attitude" in host)) {
            try {
                Object.defineProperty(host, "speech_attitude", {
                    configurable: true,
                    enumerable: false,
                    get() {
                        const vars = host.SugarCube?.State?.variables || host.State?.variables || host.V;
                        return vars ? vars.speech_attitude : undefined;
                    },
                    set(val) {
                        const vars = host.SugarCube?.State?.variables || host.State?.variables || host.V;
                        if (vars) vars.speech_attitude = val;
                    },
                });
            } catch (_) {}
        }
        if (typeof host.npcClothes === "function" && !host.npcClothes._ceCaseGuardWrapped) {
            const origNpcClothes = host.npcClothes;
            const wrapped = function ceGuardedNpcClothes(npc, type, ...rest) {
                let resolvedType = type;
                const sets = host?.setup?.npcClothesSets;
                if (typeof resolvedType === "string" && resolvedType && Array.isArray(sets)) {
                    const hasExact = sets.some(set => set && set.type === resolvedType);
                    if (!hasExact) {
                        const lower = resolvedType.toLowerCase();
                        const ciMatch = sets.find(set => set && typeof set.type === "string" && set.type.toLowerCase() === lower);
                        if (ciMatch) resolvedType = ciMatch.type;
                    }
                }
                const res = origNpcClothes.call(this, npc, resolvedType, ...rest);
                if (npc && !npc.clothes && resolvedType !== undefined) {
                    return origNpcClothes.call(this, npc, undefined, ...rest);
                }
                return res;
            };
            wrapped._ceCaseGuardWrapped = true;
            host.npcClothes = wrapped;
        }
        const macroApi = host.Macro || host.SugarCube?.Macro;
        const BROKEN_WIP_LINK_FALLBACKS = Object.freeze({
            "Estate Manor Intro Entrance": "Estate",
            "Estate Manor Approach Defeat": "Estate",
        });
        const linkMacro = macroApi && typeof macroApi.get === "function" ? macroApi.get("link") : null;
        if (linkMacro && typeof linkMacro.handler === "function" && !linkMacro.handler._ceWipLinkGuardWrapped) {
            const origLinkHandler = linkMacro.handler;
            const wrappedLinkHandler = function ceGuardedLinkHandler(...args) {
                const story = host.SugarCube?.Story || host.Story;
                if (typeof story?.has === "function" && Array.isArray(this?.args) && this.args.length > 0) {
                    const first = this.args[0];
                    if (first && typeof first === "object" && typeof first.link === "string") {
                        const fb = BROKEN_WIP_LINK_FALLBACKS[first.link];
                        if (fb && !story.has(first.link) && story.has(fb)) {
                            first.link = fb;
                        }
                    } else if (typeof this.args[1] === "string") {
                        const fb = BROKEN_WIP_LINK_FALLBACKS[this.args[1]];
                        if (fb && !story.has(this.args[1]) && story.has(fb)) {
                            this.args[1] = fb;
                        }
                    }
                }
                return origLinkHandler.apply(this, args);
            };
            wrappedLinkHandler._ceWipLinkGuardWrapped = true;
            linkMacro.handler = wrappedLinkHandler;
        }
        const initMacro = macroApi && typeof macroApi.get === "function" ? macroApi.get("initnpc") : null;
        if (initMacro && typeof initMacro.handler === "function" && !initMacro.handler._ceSpeakerGuarded) {
            const origInit = initMacro.handler;
            const guardedInit = function ceGuardedInitNpc(...args) {
                const vars = host.V || host.State?.variables;
                const npcArg = typeof this?.args?.[0] === "string" ? this.args[0] : "NPC";
                const restoreSlot = ensureTemporarySpeakerSlotForInit(vars, npcArg, host);
                try {
                    return origInit.apply(this, args);
                } finally {
                    restoreSlot?.();
                }
            };
            guardedInit._ceSpeakerGuarded = true;
            initMacro.handler = guardedInit;
        }
    }

    function ensureTemporarySpeakerSlotForInit(vars, npcName, host) {
        if (!vars) return null;
        const hadIndex = Object.prototype.hasOwnProperty.call(vars, "index");
        const prevIndex = vars.index;
        if (!Array.isArray(vars.NPCList)) vars.NPCList = [];
        const prevLen = vars.NPCList.length;
        const targetIdx = Number.isInteger(prevIndex) && prevIndex >= 0 ? prevIndex : 0;
        const hadSlot = Object.prototype.hasOwnProperty.call(vars.NPCList, targetIdx);
        const prevSlot = vars.NPCList[targetIdx];
        const slotMissing = !isPlainObject(prevSlot) || prevSlot.intro === undefined;
        if (!hadIndex || !Number.isInteger(prevIndex) || prevIndex < 0) {
            vars.index = targetIdx;
        }
        if (slotMissing) {
            const base = isPlainObject(host?.setup?.baseNPC) ? { ...host.setup.baseNPC } : {};
            vars.NPCList[targetIdx] = {
                ...base,
                intro: 0,
                pronoun: "m",
                gender: "m",
                type: "human",
                description: npcName,
                fullDescription: npcName,
            };
        }
        return () => {
            if (slotMissing) {
                if (hadSlot) vars.NPCList[targetIdx] = prevSlot;
                else delete vars.NPCList[targetIdx];
                if (vars.NPCList.length > prevLen) vars.NPCList.length = prevLen;
            }
            if (!hadIndex) delete vars.index;
            else vars.index = prevIndex;
        };
    }

    function patchNamedNpc(host, vars, npcName, rawPatch, cloneFn) {
        if (!isSafeKey(npcName)) return;
        installNpcClothesCompatGuard(host);
        const patch = isPlainObject(rawPatch) ? rawPatch : {};
        const nameList = resolveNameList(host, vars);
        const shared = getShared(host);
        let npcNameEntry = null;

        if (Array.isArray(vars?.NPCName)) {
            let idx = Array.isArray(nameList) ? nameList.indexOf(npcName) : -1;
            if (idx < 0) {
                idx = vars.NPCName.findIndex(item => item && (item.nam === npcName || item.description === npcName));
            }
            if (idx >= 0) {
                if (!isPlainObject(vars.NPCName[idx])) {
                    const base = isPlainObject(host?.setup?.baseNNPC) ? cloneFn(host.setup.baseNNPC) : {};
                    vars.NPCName[idx] = { ...base, nam: npcName, description: npcName, init: 0 };
                }
                npcNameEntry = vars.NPCName[idx];

                if (patch.init !== 0 && shared?.hasWikifier?.(host) && shared.widgetExists(host, "initnpc") === true) {
                    const needsFullInit = npcNameEntry.init !== 1 || !npcNameEntry.clothes || !npcNameEntry.gender;
                    if (needsFullInit) {
                        npcNameEntry.init = 0;
                        const restoreTempSlot = ensureTemporarySpeakerSlotForInit(vars, npcName, host);
                        const sinkEl = host?.document?.createElement ? host.document.createElement("div") : null;
                        try {
                            shared.wikifyText(host, shared.formatWidgetCall("initnpc", [npcName]), sinkEl);
                        } finally {
                            restoreTempSlot?.();
                        }
                        if (Object.prototype.hasOwnProperty.call(vars, "endeventerror")) {
                            delete vars.endeventerror;
                        }
                        npcNameEntry = vars.NPCName[idx];
                    } else if (!npcNameEntry.outfits && shared.widgetExists(host, "initNNPCClothes") === true) {
                        const sinkEl = host?.document?.createElement ? host.document.createElement("div") : null;
                        shared.wikifyText(host, shared.formatWidgetCall("initNNPCClothes", [npcName]), sinkEl);
                    }
                }
            } else {
                const base = isPlainObject(host?.setup?.baseNNPC) ? cloneFn(host.setup.baseNNPC) : {};
                npcNameEntry = { ...base, nam: npcName, description: npcName };
                vars.NPCName.push(npcNameEntry);
            }
        }

        const cNpcHost = (host?.C?.npc && Object.prototype.hasOwnProperty.call(host.C.npc, npcName)) ? host.C.npc[npcName] : undefined;
        const cNpcVars = (vars?.C?.npc && Object.prototype.hasOwnProperty.call(vars.C.npc, npcName)) ? vars.C.npc[npcName] : undefined;

        if (!npcNameEntry && !isPlainObject(cNpcHost) && !isPlainObject(cNpcVars)) {
            if (vars) {
                if (!Array.isArray(vars.NPCName)) vars.NPCName = [];
                npcNameEntry = { nam: npcName, description: npcName };
                vars.NPCName.push(npcNameEntry);
            }
        }

        const targets = [];
        if (npcNameEntry) targets.push(npcNameEntry);
        if (isPlainObject(cNpcVars) && !targets.includes(cNpcVars)) targets.push(cNpcVars);
        if (isPlainObject(cNpcHost) && !targets.includes(cNpcHost)) targets.push(cNpcHost);

        for (const target of targets) {
            mergePlainObjects(target, patch, cloneFn);
            if (patch.init === undefined && target.init === undefined) {
                target.init = 1;
            }
        }
    }

    const CANONICAL_CLOTHING_KEYS = Object.freeze([
        "index",
        "slot",
        "name",
        "name_cap",
        "variable",
        "set",
        "modder",
        "word",
        "plural",
        "outfitPrimary",
        "outfitSecondary",
    ]);

    const DOL_CLOTHING_ALIASES = Object.freeze({
        under_upper: Object.freeze({
            "swimsuit top": ["bikini top", "school swimsuit", "swimsuit"],
            "swimsuittop": ["bikini top", "school swimsuit", "swimsuit"],
        }),
        under_lower: Object.freeze({
            "swimsuit bottom": ["swimsuit bottom", "bikini bottoms", "school swimsuit bottom"],
            "swimsuitbottom": ["swimsuit bottom", "bikini bottoms", "school swimsuit bottom"],
        }),
        lower: Object.freeze({
            "shorts": ["school shorts", "booty jorts", "jeans"],
        }),
    });

    function resolveNameList(host, vars) {
        return Array.isArray(host?.setup?.NPCNameList)
            ? host.setup.NPCNameList
            : (Array.isArray(vars?.NPCNameList) ? vars.NPCNameList : null);
    }

    function applyNpcListEntries(vars, listSpec, cloneFn, host) {
        if (!vars) return [];
        if (!Array.isArray(vars.NPCList)) vars.NPCList = [];
        const entries = Array.isArray(listSpec)
            ? listSpec.map((item, index) => [index, item])
            : Object.entries(listSpec);
        const applied = [];
        const baseNpc = isPlainObject(host?.setup?.baseNPC) ? host.setup.baseNPC : null;
        for (const [rawIdx, patch] of entries) {
            const idx = Number(rawIdx);
            if (!Number.isInteger(idx) || idx < 0 || !isPlainObject(patch)) continue;
            if (!isPlainObject(vars.NPCList[idx])) {
                vars.NPCList[idx] = baseNpc ? cloneFn(baseNpc) : {};
            }
            mergePlainObjects(vars.NPCList[idx], patch, cloneFn);
            const slotObj = vars.NPCList[idx];
            if (slotObj.intro === undefined) slotObj.intro = 0;
            if (slotObj.role === undefined) slotObj.role = "normal";
            if (patch.name && slotObj.name_known === undefined) slotObj.name_known = 1;
            if (slotObj.description === undefined) slotObj.description = patch.name || "person";
            if (slotObj.fullDescription === undefined) slotObj.fullDescription = patch.name || "person";
            applied.push([idx, patch]);
        }
        return applied;
    }

    function collectNpcOperations(npcsSpec) {
        const slotEntries = [];
        const namedOps = [];
        const savedOps = [];

        if (Array.isArray(npcsSpec)) {
            for (const entry of npcsSpec) {
                if (typeof entry === "string" && entry.trim()) {
                    const name = entry.trim();
                    if (!isSafeKey(name)) continue;
                    namedOps.push({ name, patch: { init: 1 }, writePath: `V.NPCName[${name}]`, writeValue: { init: 1 } });
                } else if (isPlainObject(entry)) {
                    if (entry.slot != null || entry.npcListIndex != null) {
                        const slot = Number(entry.slot ?? entry.npcListIndex);
                        const rest = sanitizeValue(entry, v => v);
                        delete rest.slot;
                        delete rest.npcListIndex;
                        if (Number.isInteger(slot) && slot >= 0) {
                            slotEntries.push([slot, rest, `V.NPCList.${slot}`]);
                        }
                    } else {
                        const npcName = entry.name || entry.id || entry.nam;
                        if (typeof npcName === "string" && npcName.trim()) {
                            const name = npcName.trim();
                            if (!isSafeKey(name)) continue;
                            const patch = sanitizeValue(entry, v => v);
                            delete patch.name;
                            delete patch.id;
                            delete patch.nam;
                            namedOps.push({ name, patch, writePath: `V.NPCName[${name}]`, writeValue: patch });
                        }
                    }
                }
            }
            return { slotEntries, namedOps, savedOps };
        }

        if (!isPlainObject(npcsSpec)) return { slotEntries, namedOps, savedOps };
        for (const [key, patch] of Object.entries(npcsSpec)) {
            if (!isSafeKey(key)) continue;
            if (key === "saved") {
                if (Array.isArray(patch)) {
                    for (const savedKey of patch) {
                        if (typeof savedKey === "string" && savedKey.trim() && isSafeKey(savedKey.trim())) {
                            savedOps.push({ key: savedKey.trim(), patch: {} });
                        }
                    }
                } else if (isPlainObject(patch)) {
                    for (const [savedKey, savedPatch] of Object.entries(patch)) {
                        if (!isSafeKey(savedKey)) continue;
                        savedOps.push({
                            key: savedKey,
                            patch: isPlainObject(savedPatch) ? sanitizeValue(savedPatch, v => v) : {},
                        });
                    }
                }
            } else if (key === "NPCList" && (Array.isArray(patch) || isPlainObject(patch))) {
                const safeList = sanitizeValue(patch, v => v);
                const listPairs = Array.isArray(safeList)
                    ? safeList.map((item, index) => [index, item])
                    : Object.entries(safeList).map(([k, v]) => [Number(k), v]);
                for (const [idx, item] of listPairs) {
                    if (Number.isInteger(idx) && idx >= 0 && isPlainObject(item)) {
                        slotEntries.push([idx, item, null]);
                    }
                }
                slotEntries._rawNpcListWrite = { path: "V.NPCList", value: safeList };
            } else if (/^\d+$/.test(key) && isPlainObject(patch)) {
                const safePatch = sanitizeValue(patch, v => v);
                slotEntries.push([Number(key), safePatch, `V.NPCList.${key}`]);
            } else {
                const safePatch = sanitizeValue(patch, v => v);
                namedOps.push({ name: key, patch: safePatch, writePath: `V.NPCName[${key}]`, writeValue: safePatch });
            }
        }
        return { slotEntries, namedOps, savedOps };
    }

    function syncActiveSlotSpeaker(host, vars, sortedSlots) {
        if (!sortedSlots.length) return;
        const firstSlot = sortedSlots[0][0];
        vars.index = firstSlot;
        const primary = vars.NPCList?.[firstSlot];
        if (primary?.pronoun) {
            vars.pronoun = primary.pronoun;
        } else if (vars.pronoun == null || vars.pronoun === 0) {
            vars.pronoun = primary?.gender === "f" ? "f" : "m";
        }
        const prevRows = Array.isArray(vars.npcrow) ? vars.npcrow : [];
        const prevNames = Array.isArray(vars.npc) ? vars.npc : [];
        const prevNums = Array.isArray(vars.npcnum) ? vars.npcnum : [];
        const nameList = resolveNameList(host, vars);
        if (!Array.isArray(nameList)) {
            vars.npcrow = [...prevRows];
            vars.npc = [...prevNames];
            vars.npcnum = [...prevNums];
            return;
        }

        const triples = [];
        const alignedLen = Math.min(prevRows.length, prevNames.length);
        for (let i = 0; i < alignedLen; i += 1) {
            const row = prevRows[i];
            const name = prevNames[i];
            if (!Number.isInteger(row) || typeof name !== "string") continue;
            const num = Number.isInteger(prevNums[i]) ? prevNums[i] : nameList.indexOf(name);
            if (num >= 0) triples.push({ row, name, num });
        }

        const sortedSlotIds = new Set(sortedSlots.map(([idx]) => idx));
        for (const [idx, patch] of sortedSlots) {
            const slotName = patch?.name || vars.NPCList?.[idx]?.fullDescription;
            if (typeof slotName !== "string") continue;
            const nameIdx = nameList.indexOf(slotName);
            if (nameIdx < 0) continue;
            let matchPos = triples.findIndex(entry => entry.row === idx);
            if (matchPos < 0) {
                matchPos = triples.findIndex(entry => entry.name === slotName && !sortedSlotIds.has(entry.row));
            }
            const nextEntry = { row: idx, name: slotName, num: nameIdx };
            if (matchPos >= 0) triples[matchPos] = nextEntry;
            else triples.push(nextEntry);
        }

        vars.npcrow = triples.map(entry => entry.row);
        vars.npc = triples.map(entry => entry.name);
        vars.npcnum = triples.map(entry => entry.num);
    }

    function maybeInitDoLSavedNpcs(host, vars, savedOps, shared, cloneFn) {
        if (!savedOps.length || !vars) return [];
        installNpcClothesCompatGuard(host);
        if (!isPlainObject(vars.per_npc)) vars.per_npc = {};
        const nameList = resolveNameList(host, vars);
        const canWikifySave = Boolean(
            shared?.hasWikifier?.(host)
            && shared.widgetExists(host, "clearnpc") === true
            && shared.widgetExists(host, "saveNPC") === true
            && shared.widgetExists(host, "generate1") === true
        );
        const writes = [];
        const sinkEl = host?.document?.createElement ? host.document.createElement("div") : null;

        for (const { key, patch } of savedOps) {
            if (!isPlainObject(vars.per_npc[key])) {
                if (canWikifySave) {
                    shared.wikifyText(host, "<<clearnpc>>", sinkEl);
                    if (typeof patch?.beast === "string" && shared.widgetExists(host, "beastNEWinit") === true) {
                        shared.wikifyText(host, shared.formatWidgetCall("beastNEWinit", [1, patch.beast]), sinkEl);
                    } else if (typeof patch?.name === "string" && Array.isArray(nameList) && nameList.includes(patch.name) && shared.widgetExists(host, "npc") === true) {
                        shared.wikifyText(host, shared.formatWidgetCall("npc", [patch.name, 1]), sinkEl);
                    } else if ((patch?.gender === "f" || patch?.pronoun === "f") && shared.widgetExists(host, "generatef1") === true) {
                        shared.wikifyText(host, "<<generatef1>>", sinkEl);
                    } else if ((patch?.gender === "m" || patch?.pronoun === "m") && shared.widgetExists(host, "generatem1") === true) {
                        shared.wikifyText(host, "<<generatem1>>", sinkEl);
                    } else {
                        shared.wikifyText(host, "<<generate1>>", sinkEl);
                    }
                    if (Array.isArray(vars.NPCList) && isPlainObject(vars.NPCList[0]) && isPlainObject(patch) && Object.keys(patch).length > 0) {
                        mergePlainObjects(vars.NPCList[0], patch, cloneFn);
                    }
                    shared.wikifyText(host, shared.formatWidgetCall("saveNPC", [0, key]), sinkEl);
                    shared.wikifyText(host, "<<clearnpc>>", sinkEl);
                    if (Object.prototype.hasOwnProperty.call(vars, "endeventerror")) {
                        delete vars.endeventerror;
                    }
                } else {
                    const base = isPlainObject(host?.setup?.baseNPC) ? cloneFn(host.setup.baseNPC) : {};
                    vars.per_npc[key] = {
                        ...base,
                        pronoun: "m",
                        gender: "m",
                        type: "human",
                        description: key,
                        fullDescription: key,
                        intro: 0,
                        ...cloneFn(patch),
                    };
                }
            } else if (isPlainObject(patch) && Object.keys(patch).length > 0) {
                mergePlainObjects(vars.per_npc[key], patch, cloneFn);
            }
            writes.push({ path: `V.per_npc.${key}`, value: vars.per_npc[key] });
        }
        return writes;
    }

    function maybeInitDoLSlotNpcs(host, vars, sortedSlots, shared) {
        if (!sortedSlots.length) return;
        installNpcClothesCompatGuard(host);
        if (!shared?.hasWikifier?.(host)) return;
        if (
            shared.widgetExists(host, "clearnpc") !== true ||
            shared.widgetExists(host, "personselect") !== true
        ) {
            return;
        }
        const slotsToInit = sortedSlots.filter(([idx]) => idx <= 5);
        if (!slotsToInit.length) return;

        const nameList = resolveNameList(host, vars);
        const beastEntry = slotsToInit.find(([, patch]) => typeof patch?.beast === "string" && patch.beast.trim());
        const hasNamedWidget = shared.widgetExists(host, "npc") === true;
        const hasGenericWidget = shared.widgetExists(host, "generate1") === true;
        const hasNamedSlots = Array.isArray(nameList) && hasNamedWidget && slotsToInit.some(([, patch]) => (
            typeof patch?.name === "string" && nameList.includes(patch.name)
        ));
        const hasBeastInit = Boolean(beastEntry && shared.widgetExists(host, "beastNEWinit") === true);

        if (!hasBeastInit && !hasNamedSlots && !hasGenericWidget) return;

        if (!Array.isArray(vars.NPCList)) vars.NPCList = [];
        if (!Array.isArray(vars.npc)) vars.npc = [];
        if (!Array.isArray(vars.npcnum)) vars.npcnum = [];
        if (!Array.isArray(vars.npcrow)) vars.npcrow = [];
        const sinkEl = host?.document?.createElement ? host.document.createElement("div") : null;
        shared.wikifyText(host, "<<clearnpc>>", sinkEl);

        if (hasBeastInit) {
            const [, beastPatch] = beastEntry;
            const beastCount = Math.max(1, Math.min(6, Number(beastPatch.count || slotsToInit.length || 1)));
            const beastArgs = [beastCount, beastPatch.beast.trim()];
            if (typeof beastPatch.gender === "string" && beastPatch.gender) beastArgs.push(beastPatch.gender);
            shared.wikifyText(host, shared.formatWidgetCall("beastNEWinit", beastArgs), sinkEl);
        } else {
            for (const [idx, patch] of slotsToInit) {
                if (typeof patch?.name === "string" && Array.isArray(nameList) && nameList.includes(patch.name) && hasNamedWidget) {
                    shared.wikifyText(host, shared.formatWidgetCall("npc", [patch.name, idx + 1]), sinkEl);
                } else if (typeof patch?.role === "string" && patch.role && patch.role !== "normal" && shared.widgetExists(host, "generateRole") === true) {
                    shared.wikifyText(host, shared.formatWidgetCall("generateRole", [idx, patch.description || 0, patch.role]), sinkEl);
                } else if (hasGenericWidget) {
                    const num = idx + 1;
                    const wantGender = patch?.gender === "f" || patch?.pronoun === "f"
                        ? "f"
                        : ((patch?.gender === "m" || patch?.pronoun === "m") ? "m" : "");
                    const genderedWidget = wantGender ? `generate${wantGender}${num}` : "";
                    const plainWidget = `generate${num}`;
                    if (genderedWidget && shared.widgetExists(host, genderedWidget) === true) {
                        shared.wikifyText(host, shared.formatWidgetCall(genderedWidget, []), sinkEl);
                    } else if (shared.widgetExists(host, plainWidget) === true) {
                        shared.wikifyText(host, shared.formatWidgetCall(plainWidget, []), sinkEl);
                    } else if (shared.widgetExists(host, "generateNPC") === true) {
                        shared.wikifyText(host, shared.formatWidgetCall("generateNPC", [num]), sinkEl);
                    }
                }
            }
        }
        shared.wikifyText(host, shared.formatWidgetCall("personselect", [slotsToInit[0][0]]), sinkEl);
        if (Object.prototype.hasOwnProperty.call(vars, "endeventerror")) {
            delete vars.endeventerror;
        }
    }

    function applyNpcsPreset(npcsSpec, ctx) {
        const { host, vars } = ctx;
        const shared = getShared(host);
        const helpers = shared.resolveHelpers(host);
        const cloneFn = helpers.cloneValue;
        const writes = [];
        if (!vars || npcsSpec == null) return writes;

        const { slotEntries, namedOps, savedOps } = collectNpcOperations(npcsSpec);
        if (savedOps.length > 0) {
            writes.push(...maybeInitDoLSavedNpcs(host, vars, savedOps, shared, cloneFn));
        }
        let sortedSlots = [];
        if (slotEntries.length > 0) {
            sortedSlots = [...slotEntries].sort((a, b) => a[0] - b[0]);
            maybeInitDoLSlotNpcs(host, vars, sortedSlots, shared);
        }
        for (const op of namedOps) {
            patchNamedNpc(host, vars, op.name, op.patch, cloneFn);
            writes.push({ path: op.writePath, value: op.writeValue });
        }
        if (sortedSlots.length > 0) {
            const listMap = Object.fromEntries(sortedSlots.map(([idx, patch]) => [idx, patch]));
            applyNpcListEntries(vars, listMap, cloneFn, host);
            syncActiveSlotSpeaker(host, vars, sortedSlots);

            const recordedPaths = new Set();
            for (const [idx, patch, writePath] of sortedSlots) {
                if (writePath && !recordedPaths.has(writePath)) {
                    recordedPaths.add(writePath);
                    writes.push({ path: writePath, value: patch });
                }
            }
            if (slotEntries._rawNpcListWrite) {
                writes.push(slotEntries._rawNpcListWrite);
            }
        }
        return writes;
    }

    function findClothingMatchInList(list, slot, specName, reqTypes) {
        if (!Array.isArray(list) || list.length === 0) return null;
        if (typeof specName === "string" && specName) {
            const exact = list.find(item => item && (item.name === specName || item.variable === specName));
            if (exact) return exact;

            const lower = specName.trim().toLowerCase();
            const ciExact = list.find(item => item && (
                String(item.name || "").toLowerCase() === lower || String(item.variable || "").toLowerCase() === lower
            ));
            if (ciExact) return ciExact;

            const slotAliases = Object.prototype.hasOwnProperty.call(DOL_CLOTHING_ALIASES, slot)
                ? DOL_CLOTHING_ALIASES[slot]
                : null;
            const aliasList = slotAliases && Object.prototype.hasOwnProperty.call(slotAliases, lower)
                ? slotAliases[lower]
                : null;
            if (Array.isArray(aliasList)) {
                for (const alias of aliasList) {
                    const aliasMatch = list.find(item => item && (item.name === alias || item.variable === alias));
                    if (aliasMatch) return aliasMatch;
                }
            }
        }
        const types = Array.isArray(reqTypes) ? reqTypes.filter(t => t && t !== "naked") : [];
        if (types.length > 0) {
            const byType = list.find(item => item && item.index > 0 && item.name !== "naked"
                && Array.isArray(item.type) && types.some(t => item.type.includes(t)));
            if (byType) return byType;
        }
        if (typeof specName === "string" && specName !== "naked") {
            const nonNaked = list.find(item => item && item.index > 0 && item.name !== "naked");
            if (nonNaked) return nonNaked;
        }
        return null;
    }

    function mergeClothingFromCanonical(found, safeSpec, cloneFn) {
        const merged = {};
        mergePlainObjects(merged, found, cloneFn);
        mergePlainObjects(merged, safeSpec, cloneFn);
        for (const key of CANONICAL_CLOTHING_KEYS) {
            if (Object.prototype.hasOwnProperty.call(found, key)) {
                merged[key] = sanitizeValue(found[key], cloneFn);
            }
        }
        return merged;
    }

    function lookupClothingItem(host, slot, spec, fallbackFactory, cloneFn) {
        if (!isSafeKey(slot)) return null;
        const list = (host?.setup?.clothes && Object.prototype.hasOwnProperty.call(host.setup.clothes, slot))
            ? host.setup.clothes[slot]
            : null;
        if (typeof spec === "string") {
            const found = findClothingMatchInList(list, slot, spec, null);
            if (found) return sanitizeValue(found, cloneFn);
            return fallbackFactory ? fallbackFactory(spec) : { name: spec, variable: spec.replace(/\s+/g, ""), type: ["normal"], integrity: 150, exposed: 0 };
        }
        if (isPlainObject(spec)) {
            const safeSpec = sanitizeValue(spec, cloneFn);
            const found = findClothingMatchInList(list, slot, safeSpec.name || safeSpec.variable, safeSpec.type);
            if (!found) return safeSpec;
            return mergeClothingFromCanonical(found, safeSpec, cloneFn);
        }
        return null;
    }

    function normalizeStoreClothing(host, vars, cloneFn = v => v) {
        if (!vars || typeof vars !== "object") return;
        if (isPlainObject(vars.store)) {
            for (const [slot, items] of Object.entries(vars.store)) {
                if (!isSafeKey(slot) || !Array.isArray(items)) continue;
                for (let i = 0; i < items.length; i += 1) {
                    const entry = items[i];
                    if (!entry || (typeof entry !== "object" && typeof entry !== "string")) continue;
                    const resolved = lookupClothingItem(host, slot, entry, null, cloneFn);
                    if (resolved) {
                        if (isPlainObject(entry) && entry.location !== undefined) resolved.location = entry.location;
                        items[i] = resolved;
                    }
                }
            }
        }
        if (isPlainObject(vars.worn)) {
            for (const [slot, item] of Object.entries(vars.worn)) {
                if (!isSafeKey(slot) || !isPlainObject(item)) continue;
                if (item.variable !== undefined && Number.isInteger(item.index)) continue;
                const resolved = lookupClothingItem(host, slot, item, null, cloneFn);
                if (resolved) {
                    vars.worn[slot] = resolved;
                }
            }
        }
    }

    function applyItemsPreset(itemsSpec, ctx) {
        const { host, vars } = ctx;
        const shared = getShared(host);
        const helpers = shared.resolveHelpers(host);
        const cloneFn = helpers.cloneValue;
        const writes = [];
        if (!vars || itemsSpec == null) return writes;

        if (Array.isArray(itemsSpec)) {
            for (const item of itemsSpec) {
                if (item === "fishingRod" || item === "fishing rod" || item === "fishing_rod") {
                    applyItemsPreset({ fishingRod: true }, ctx);
                }
            }
            return writes;
        }
        if (!isPlainObject(itemsSpec)) return writes;

        if (itemsSpec.fishingRod) {
            const rodName = typeof itemsSpec.fishingRod === "string" ? itemsSpec.fishingRod : "fishing rod";
            const rod = lookupClothingItem(
                host,
                "handheld",
                isPlainObject(itemsSpec.fishingRod) ? itemsSpec.fishingRod : rodName,
                () => ({ name: "fishing rod", variable: "fishingrod", type: ["fishing_rod"], integrity: 100, integrity_max: 100 }),
                cloneFn
            );
            if (!isPlainObject(vars.worn)) vars.worn = {};
            vars.worn.handheld = rod;
            writes.push({ path: "V.worn.handheld", value: rod });
        }

        if (itemsSpec.handheld !== undefined) {
            const handheld = lookupClothingItem(host, "handheld", itemsSpec.handheld, null, cloneFn);
            if (handheld) {
                if (!isPlainObject(vars.worn)) vars.worn = {};
                vars.worn.handheld = handheld;
                writes.push({ path: "V.worn.handheld", value: handheld });
            }
        }

        if (itemsSpec.bait !== undefined) {
            if (!isPlainObject(vars.fishing)) vars.fishing = cloneFn(DEFAULT_FISHING_STATE);
            if (!isPlainObject(vars.foodstuff)) vars.foodstuff = {};
            const baitSpec = typeof itemsSpec.bait === "string" ? { type: itemsSpec.bait } : itemsSpec.bait;
            if (isPlainObject(baitSpec)) {
                const baitName = baitSpec.type || baitSpec.name || baitSpec.current;
                if (typeof baitName === "string" && isSafeKey(baitName)) {
                    vars.fishing.currentBait = baitName;
                    const existingFood = Object.prototype.hasOwnProperty.call(vars.foodstuff, baitName) && isPlainObject(vars.foodstuff[baitName])
                        ? vars.foodstuff[baitName]
                        : {};
                    const existingAmount = Number(existingFood.amount || 0);
                    const amount = baitSpec.amount != null ? baitSpec.amount : Math.max(1, existingAmount);
                    const hasTemplate = host?.setup?.foodstuff
                        && Object.prototype.hasOwnProperty.call(host.setup.foodstuff, baitName)
                        && isPlainObject(host.setup.foodstuff[baitName]);
                    const template = hasTemplate ? sanitizeValue(host.setup.foodstuff[baitName], cloneFn) : { name: baitName };
                    vars.foodstuff[baitName] = { ...template, ...existingFood, amount };
                    writes.push({ path: "V.fishing.currentBait", value: baitName });
                }
                if (typeof baitSpec.autoRebait === "boolean") {
                    vars.fishing.autoRebait = baitSpec.autoRebait;
                }
            }
        }

        if (itemsSpec.keys !== undefined) {
            const setter = helpers.setByDotPath || shared.setByDotPath;
            if (Array.isArray(itemsSpec.keys)) {
                for (const keyPath of itemsSpec.keys) {
                    if (typeof keyPath === "string" && keyPath.trim() && !hasForbiddenPathSegment(keyPath)) {
                        setter(vars, keyPath.trim(), 1, cloneFn);
                        writes.push({ path: `V.${keyPath.trim().replace(/^V\./, "")}`, value: 1 });
                    }
                }
            } else if (isPlainObject(itemsSpec.keys)) {
                for (const [keyPath, value] of Object.entries(itemsSpec.keys)) {
                    if (!isSafeKey(keyPath) || hasForbiddenPathSegment(keyPath)) continue;
                    const safeValue = sanitizeValue(value, cloneFn);
                    setter(vars, keyPath, safeValue, cloneFn);
                    writes.push({ path: `V.${keyPath.replace(/^V\./, "")}`, value: safeValue });
                }
            }
        }

        if (isPlainObject(itemsSpec.foodstuff)) {
            if (!isPlainObject(vars.foodstuff)) vars.foodstuff = {};
            for (const [foodKey, spec] of Object.entries(itemsSpec.foodstuff)) {
                if (!isSafeKey(foodKey)) continue;
                const hasTemplate = host?.setup?.foodstuff
                    && Object.prototype.hasOwnProperty.call(host.setup.foodstuff, foodKey)
                    && isPlainObject(host.setup.foodstuff[foodKey]);
                const template = hasTemplate ? sanitizeValue(host.setup.foodstuff[foodKey], cloneFn) : { name: foodKey };
                const current = (Object.prototype.hasOwnProperty.call(vars.foodstuff, foodKey) && isPlainObject(vars.foodstuff[foodKey]))
                    ? vars.foodstuff[foodKey]
                    : {};
                if (typeof spec === "number") {
                    vars.foodstuff[foodKey] = { ...template, ...current, amount: spec };
                    writes.push({ path: `V.foodstuff.${foodKey}`, value: vars.foodstuff[foodKey] });
                } else if (isPlainObject(spec)) {
                    const mergedFood = {};
                    mergePlainObjects(mergedFood, template, cloneFn);
                    mergePlainObjects(mergedFood, current, cloneFn);
                    mergePlainObjects(mergedFood, spec, cloneFn);
                    vars.foodstuff[foodKey] = mergedFood;
                    writes.push({ path: `V.foodstuff.${foodKey}`, value: vars.foodstuff[foodKey] });
                }
            }
        }

        const plants = itemsSpec.plants_known ?? itemsSpec.plantsKnown;
        if (Array.isArray(plants)) {
            if (!Array.isArray(vars.plants_known)) vars.plants_known = [];
            for (const plant of plants) pushUnique(vars.plants_known, plant, cloneFn);
            writes.push({ path: "V.plants_known", value: vars.plants_known });
        }

        const unlocked = itemsSpec.unlockedClothes ?? itemsSpec.specialClothes;
        if (Array.isArray(unlocked)) {
            if (!Array.isArray(vars.unlockedClothes)) vars.unlockedClothes = [];
            for (const entry of unlocked) {
                const name = typeof entry === "string" ? entry : entry?.name;
                if (!name) continue;
                pushUnique(vars.unlockedClothes, name, cloneFn);
                if (Array.isArray(vars.specialClothes)) {
                    const existing = vars.specialClothes.find(item => item && item.name === name);
                    if (existing) existing.unlocked = 1;
                    else vars.specialClothes.push({ name, unlocked: 1 });
                }
            }
            writes.push({ path: "V.unlockedClothes", value: vars.unlockedClothes });
        }

        return writes;
    }

    function applyOutfitPresetByName(host, vars, presetName, cloneFn, writes) {
        const presetKey = String(presetName).toLowerCase();
        const presetSlots = Object.prototype.hasOwnProperty.call(CLOTHING_PRESETS, presetKey)
            ? CLOTHING_PRESETS[presetKey]
            : null;
        if (!presetSlots) return;
        if (!isPlainObject(vars.worn)) vars.worn = {};
        for (const [slot, fallbackItem] of Object.entries(presetSlots)) {
            if (!isSafeKey(slot) || slot === "genitals") continue;
            if (Object.prototype.hasOwnProperty.call(vars.worn, slot) && vars.worn[slot]?.cursed === 1) continue;
            const resolved = lookupClothingItem(host, slot, fallbackItem.name, () => cloneFn(fallbackItem), cloneFn);
            vars.worn[slot] = resolved;
            writes.push({ path: `V.worn.${slot}`, value: resolved });
        }
    }

    function isClothingSlotCovered(item) {
        if (!isPlainObject(item)) return false;
        const types = Array.isArray(item.type) ? item.type : (typeof item.type === "string" ? [item.type] : []);
        if (item.name === "naked" || types.includes("naked")) return false;
        return item.exposed === 0 || item.exposed === undefined;
    }

    function syncClothingExposure(host, vars, writes) {
        if (!vars || !writes.some(w => w.path.startsWith("V.worn."))) return;
        const exposureFn = typeof host?.exposure === "function"
            ? host.exposure
            : (typeof host?.SugarCube?.exposure === "function" ? host.SugarCube.exposure : null);
        if (exposureFn) {
            exposureFn.call(host);
            return;
        }
        const shared = getShared(host);
        if (shared?.hasWikifier?.(host) && shared.widgetExists(host, "exposure") === true) {
            shared.wikifyText(host, "<<exposure>>", null);
            return;
        }
        if (!isPlainObject(vars.worn)) return;
        const upperSlots = ["over_upper", "upper", "under_upper"];
        const lowerSlots = ["over_lower", "lower", "under_lower"];
        const upperCovered = upperSlots.some(slot => isClothingSlotCovered(vars.worn[slot]));
        const lowerCovered = lowerSlots.some(slot => isClothingSlotCovered(vars.worn[slot]));
        if (upperCovered && lowerCovered) {
            vars.exposed = 0;
            vars.exposedRaw = 0;
            return;
        }
        const upperExposed = upperCovered ? 0 : (Number.isFinite(Number(vars.worn.upper?.exposed)) ? Number(vars.worn.upper.exposed) : 2);
        const lowerExposed = lowerCovered ? 0 : (Number.isFinite(Number(vars.worn.lower?.exposed)) ? Number(vars.worn.lower.exposed) : 2);
        const level = Math.max(1, Math.min(2, Math.max(upperExposed, lowerExposed)));
        vars.exposed = level;
        vars.exposedRaw = level;
    }

    function applyClothingPreset(clothingSpec, ctx) {
        const { host, vars } = ctx;
        const helpers = getShared(host).resolveHelpers(host);
        const cloneFn = helpers.cloneValue;
        const writes = [];
        if (!vars || clothingSpec == null) return writes;

        if (typeof clothingSpec === "string" && clothingSpec.trim()) {
            applyOutfitPresetByName(host, vars, clothingSpec.trim(), cloneFn, writes);
            syncClothingExposure(host, vars, writes);
            return writes;
        }
        if (!isPlainObject(clothingSpec)) return writes;

        const presetName = clothingSpec.preset || clothingSpec.outfit;
        if (typeof presetName === "string" && presetName.trim()) {
            applyOutfitPresetByName(host, vars, presetName.trim(), cloneFn, writes);
        }

        if (isPlainObject(clothingSpec.worn)) {
            if (!isPlainObject(vars.worn)) vars.worn = {};
            for (const [slot, itemSpec] of Object.entries(clothingSpec.worn)) {
                if (!isSafeKey(slot)) continue;
                const resolved = lookupClothingItem(host, slot, itemSpec, null, cloneFn);
                if (resolved) {
                    vars.worn[slot] = resolved;
                    writes.push({ path: `V.worn.${slot}`, value: resolved });
                    if (isPlainObject(resolved.outfitPrimary)) {
                        for (const [secSlot, secName] of Object.entries(resolved.outfitPrimary)) {
                            if (!isSafeKey(secSlot) || !secName || secName === "broken" || secName === "split") continue;
                            if (Object.prototype.hasOwnProperty.call(clothingSpec.worn, secSlot)) continue;
                            if (vars.worn[secSlot]?.cursed === 1) continue;
                            const secResolved = lookupClothingItem(host, secSlot, secName, null, cloneFn);
                            if (secResolved) {
                                vars.worn[secSlot] = secResolved;
                                writes.push({ path: `V.worn.${secSlot}`, value: secResolved });
                            }
                        }
                    }
                }
            }
        }

        if (isPlainObject(clothingSpec.wardrobe)) {
            if (!isPlainObject(vars.wardrobe)) vars.wardrobe = {};
            for (const [slot, items] of Object.entries(clothingSpec.wardrobe)) {
                if (!isSafeKey(slot) || !Array.isArray(items)) continue;
                if (!Object.prototype.hasOwnProperty.call(vars.wardrobe, slot) || !Array.isArray(vars.wardrobe[slot])) {
                    vars.wardrobe[slot] = [];
                }
                for (const itemSpec of items) {
                    const resolved = lookupClothingItem(host, slot, itemSpec, null, cloneFn);
                    if (resolved) vars.wardrobe[slot].push(resolved);
                }
                writes.push({ path: `V.wardrobe.${slot}`, value: vars.wardrobe[slot] });
            }
        }

        if (Array.isArray(clothingSpec.outfits)) {
            if (!Array.isArray(vars.outfit)) vars.outfit = [];
            for (const entry of clothingSpec.outfits) {
                vars.outfit.push(sanitizeValue(entry, cloneFn));
            }
            writes.push({ path: "V.outfit", value: vars.outfit });
        }

        syncClothingExposure(host, vars, writes);
        return writes;
    }

    function applyTransformations(vars, tfSpec, cloneFn) {
        if (!isPlainObject(tfSpec)) return;
        if (!isPlainObject(vars.transformationParts)) {
            vars.transformationParts = {
                traits: { fangs: "disabled", sharpEyes: "disabled", mateForLife: "disabled", chase: "disabled", flaunting: "disabled" },
                angel: { halo: "disabled", wings: "disabled" },
                fallenAngel: { halo: "disabled", wings: "disabled" },
                demon: { horns: "disabled", wings: "disabled", tail: "disabled" },
                cat: { ears: "disabled", tail: "disabled", heterochromia: "disabled" },
                cow: { horns: "disabled", ears: "disabled", tail: "disabled" },
                wolf: { ears: "disabled", tail: "disabled", pubes: "disabled", pits: "disabled" },
                bird: { tail: "disabled", wings: "disabled", eyes: "disabled", malar: "disabled", plumage: "disabled", pubes: "disabled" },
                fox: { ears: "disabled", tail: "disabled", cheeks: "disabled" },
            };
        }
        for (const [rawKey, rawVal] of Object.entries(tfSpec)) {
            if (!isSafeKey(rawKey)) continue;
            const lower = rawKey.toLowerCase();
            const rule = Object.prototype.hasOwnProperty.call(TRANSFORMATION_RULES, lower)
                ? TRANSFORMATION_RULES[lower]
                : null;
            if (!rule) {
                if (Object.prototype.hasOwnProperty.call(Object.prototype, rawKey)) continue;
                vars[rawKey] = sanitizeValue(rawVal, cloneFn);
                continue;
            }
            const level = typeof rawVal === "number" ? rawVal : Number(rawVal?.level ?? 0);
            vars[rule.varName] = level;
            if (level > 0) vars[rule.flag] = 1;
            if (rule.traitThreshold && level >= rule.traitThreshold) {
                if (!isPlainObject(vars.transformationParts.traits)) vars.transformationParts.traits = {};
                vars.transformationParts.traits.fangs = "default";
            }
            if (!isPlainObject(vars.transformationParts[rule.group])) vars.transformationParts[rule.group] = {};
            for (const [threshold, parts] of rule.levels) {
                if (level >= threshold) {
                    for (const part of parts) vars.transformationParts[rule.group][part] = "default";
                }
            }
        }
    }

    function ensureMinePickaxeDefault(vars, writes) {
        if (!isPlainObject(vars.prof)) vars.prof = {};
        if (typeof vars.prof.pickaxe !== "number" || !Number.isFinite(vars.prof.pickaxe)) {
            vars.prof.pickaxe = 0;
            writes.push({ path: "V.prof.pickaxe", value: 0 });
        }
    }

    function applyFlagsPreset(flagsSpec, ctx) {
        const { host, vars } = ctx;
        const shared = getShared(host);
        const helpers = shared.resolveHelpers(host);
        const cloneFn = helpers.cloneValue;
        const writes = [];
        if (!vars || !isPlainObject(flagsSpec)) return writes;

        for (const [key, value] of Object.entries(flagsSpec)) {
            if (!isSafeKey(key)) continue;
            if (key === "transformations" && isPlainObject(value)) {
                applyTransformations(vars, value, cloneFn);
                writes.push({ path: "V.transformationParts", value: vars.transformationParts });
            } else if (key.includes(".")) {
                if (hasForbiddenPathSegment(key)) continue;
                const setter = helpers.setByDotPath || shared.setByDotPath;
                const safeValue = sanitizeValue(value, cloneFn);
                setter(vars, key, safeValue, cloneFn);
                writes.push({ path: key.startsWith("V.") ? key : `V.${key}`, value: safeValue });
            } else if (Object.prototype.hasOwnProperty.call(FLAG_STATE_DEFAULTS, key) && value === true) {
                const stateDefaults = FLAG_STATE_DEFAULTS[key];
                if (!isPlainObject(vars[key])) {
                    vars[key] = cloneFn(stateDefaults);
                } else {
                    fillMissingDefaults(vars[key], stateDefaults, cloneFn);
                }
                writes.push({ path: `V.${key}`, value: vars[key] });
                if (key === "mine") ensureMinePickaxeDefault(vars, writes);
            } else if (isPlainObject(value)) {
                const stateDefaults = Object.prototype.hasOwnProperty.call(FLAG_STATE_DEFAULTS, key)
                    ? FLAG_STATE_DEFAULTS[key]
                    : null;
                if (!Object.prototype.hasOwnProperty.call(vars, key) || !isPlainObject(vars[key])) {
                    vars[key] = stateDefaults ? cloneFn(stateDefaults) : {};
                } else if (stateDefaults) {
                    fillMissingDefaults(vars[key], stateDefaults, cloneFn);
                }
                mergePlainObjects(vars[key], value, cloneFn);
                writes.push({ path: `V.${key}`, value: vars[key] });
                if (key === "mine") ensureMinePickaxeDefault(vars, writes);
            } else {
                const safeValue = sanitizeValue(value, cloneFn);
                vars[key] = safeValue;
                writes.push({ path: `V.${key}`, value: safeValue });
            }
        }
        return writes;
    }

    function pickRawWidgetName(shared, candidates) {
        if (typeof shared.firstRawNonEmptyString === "function") {
            return shared.firstRawNonEmptyString(candidates);
        }
        return shared.firstNonEmptyString(candidates);
    }

    function resolveWidgetTrigger(recipe, shared, host) {
        const trigger = recipe?.trigger || {};
        const schema = host?.setup?.CEStoryRecipeSchema || nodeSchema;
        const resolved = typeof schema?.resolveTriggerTarget === "function"
            ? schema.resolveTriggerTarget(recipe)
            : null;
        const rawWidgetName = pickRawWidgetName(shared, [trigger.widgetName, trigger.widget, trigger.target]);
        const widgetName = rawWidgetName || resolved?.widget || "";
        const widgetArgs = trigger.widgetArgs !== undefined ? trigger.widgetArgs : trigger.args;
        const preWidgets = Array.isArray(trigger.preWidgets) ? trigger.preWidgets : [];
        const containerPassage = resolved?.containerPassage || shared.firstNonEmptyString([
            trigger.containerPassage,
            trigger.entryPassage,
            trigger.passage,
        ]);
        const followPassage = resolved?.followPassage || shared.firstNonEmptyString([
            trigger.followPassage,
            trigger.nextPassage,
            trigger.redirectTarget,
        ]);
        return {
            widgetName,
            widgetArgs,
            preWidgets,
            containerPassage,
            navigateContainer: trigger.navigateContainer === true,
            followPassage,
            followOverride: trigger.followOverride === true,
            linkOverride: isPlainObject(trigger.linkOverride) ? sanitizeValue(trigger.linkOverride, v => v) : null,
            pinId: shared.firstNonEmptyString([trigger.pinId, trigger.poolEventId]),
        };
    }

    function formatPreWidgets(preWidgets, shared) {
        const parts = [];
        for (const item of preWidgets) {
            if (typeof item === "string") {
                parts.push(shared.formatWidgetCall(item, undefined));
            } else if (isPlainObject(item)) {
                const name = pickRawWidgetName(shared, [item.widgetName, item.widget, item.name]);
                const args = item.widgetArgs !== undefined ? item.widgetArgs : item.args;
                parts.push(shared.formatWidgetCall(name, args));
            } else {
                throw new Error(`invalid pool widget name: ${String(item)}`);
            }
        }
        return parts;
    }

    function playWithWidgetTracking(host, apis, targetPassage, widgetName, tempWrites, shared, helpers) {
        const macroDef = typeof apis.macro?.get === "function" ? apis.macro.get(widgetName) : null;
        let invokedDuringNav = false;
        let originalHandler = null;
        if (macroDef && typeof macroDef.handler === "function") {
            originalHandler = macroDef.handler;
            macroDef.handler = function trackedWidgetHandler(...args) {
                invokedDuringNav = true;
                return originalHandler.apply(this, args);
            };
        }
        const cleanupHook = shared.installTempHook(host, targetPassage, tempWrites, helpers, "CEStoryWidgetTriggerNav");
        try {
            const playRes = apis.engine.play(targetPassage);
            if (playRes === false || (playRes && typeof playRes === "object" && playRes.ok === false)) {
                return { ok: false, invokedDuringNav };
            }
            return { ok: true, invokedDuringNav };
        } finally {
            if (cleanupHook) cleanupHook();
            if (macroDef && originalHandler) macroDef.handler = originalHandler;
        }
    }

    function createHandler(defaultHost = {}) {
        return {
            inspect(recipe, context = {}) {
                const host = context.host || defaultHost;
                const shared = getShared(host);
                const helpers = shared.resolveHelpers(host);
                const { story, engine } = helpers.resolveHostApis(host);
                const spec = resolveWidgetTrigger(recipe, shared, host);
                const diagnostics = [];

                const validWidgetNameFn = typeof shared.isValidWidgetName === "function"
                    ? shared.isValidWidgetName
                    : name => Boolean(name) && !shared.UNSAFE_WIDGET_CHARS.test(name);
                const validWidgetArgsFn = typeof shared.isValidWidgetArgs === "function"
                    ? shared.isValidWidgetArgs
                    : () => true;

                if (!spec.widgetName) {
                    diagnostics.push({ code: "widget-target-missing" });
                } else if (!validWidgetNameFn(spec.widgetName)) {
                    diagnostics.push({ code: "invalid-widget-name", widget: spec.widgetName });
                } else {
                    const widgetKnown = shared.widgetExists(host, spec.widgetName);
                    if (widgetKnown === null) {
                        diagnostics.push({ code: "macro-api-unavailable", widget: spec.widgetName });
                    } else if (widgetKnown === false) {
                        diagnostics.push({ code: "widget-unavailable", widget: spec.widgetName });
                    }
                }
                if (spec.widgetName && !validWidgetArgsFn(spec.widgetArgs)) {
                    diagnostics.push({ code: "invalid-widget-args", widget: spec.widgetName });
                }

                for (const item of spec.preWidgets) {
                    const isStr = typeof item === "string";
                    const isObj = isPlainObject(item);
                    if (!isStr && !isObj) {
                        diagnostics.push({ code: "invalid-widget-name", widget: "<unknown>" });
                        continue;
                    }
                    const preName = isStr
                        ? item
                        : pickRawWidgetName(shared, [item.widgetName, item.widget, item.name]);
                    const preArgs = isObj ? (item.widgetArgs !== undefined ? item.widgetArgs : item.args) : undefined;
                    if (!preName || !preName.trim()) {
                        diagnostics.push({ code: "widget-unavailable", widget: "<unknown>" });
                    } else if (!validWidgetNameFn(preName)) {
                        diagnostics.push({ code: "invalid-widget-name", widget: preName });
                    } else {
                        const preKnown = shared.widgetExists(host, preName);
                        if (preKnown === null) {
                            diagnostics.push({ code: "macro-api-unavailable", widget: preName });
                        } else if (preKnown === false) {
                            diagnostics.push({ code: "widget-unavailable", widget: preName });
                        }
                    }
                    if (isObj && !validWidgetArgsFn(preArgs)) {
                        diagnostics.push({ code: "invalid-widget-args", widget: preName || "<unknown>" });
                    }
                }

                if (!shared.hasWikifier(host)) {
                    diagnostics.push({ code: "wikifier-unavailable" });
                }

                if (spec.containerPassage) {
                    if (typeof story?.has !== "function") {
                        diagnostics.push({ code: "passage-api-unavailable" });
                    } else if (!story.has(spec.containerPassage)) {
                        diagnostics.push({ code: "container-passage-unavailable", passage: spec.containerPassage });
                    }
                }

                if ((spec.navigateContainer || spec.followPassage || spec.followOverride) && typeof engine?.play !== "function") {
                    diagnostics.push({ code: "native-navigation-unavailable" });
                }

                if (spec.followPassage) {
                    if (typeof story?.has !== "function") {
                        diagnostics.push({ code: "passage-api-unavailable" });
                    } else if (!story.has(spec.followPassage)) {
                        diagnostics.push({ code: "follow-passage-unavailable", passage: spec.followPassage });
                    }
                }

                return {
                    ok: diagnostics.length === 0,
                    targetPassage: spec.followPassage || spec.containerPassage || spec.widgetName || null,
                    diagnostics,
                };
            },

            execute({ recipe, host: execHost, options = {}, tempWrites = [] }) {
                const host = execHost || defaultHost;
                const shared = getShared(host);
                const helpers = shared.resolveHelpers(host);
                const apis = helpers.resolveHostApis(host);
                const spec = resolveWidgetTrigger(recipe, shared, host);
                const preCalls = formatPreWidgets(spec.preWidgets, shared);
                const primaryCall = shared.formatWidgetCall(spec.widgetName, spec.widgetArgs);

                if (spec.linkOverride && typeof host?.General?.linkOverride === "function") {
                    host.General.linkOverride(spec.linkOverride);
                }

                let skipPrimaryWidget = false;
                let didNavigateContainer = false;
                if (spec.containerPassage) {
                    if (spec.navigateContainer) {
                        if (typeof apis.engine?.play !== "function") {
                            return { ok: false, reason: "native-navigation-unavailable" };
                        }
                        const nav = playWithWidgetTracking(
                            host, apis, spec.containerPassage, spec.widgetName, tempWrites, shared, helpers
                        );
                        if (!nav.ok) return { ok: false, reason: "navigation-rejected", targetPassage: spec.containerPassage };
                        skipPrimaryWidget = nav.invokedDuringNav;
                        didNavigateContainer = true;
                    } else if (typeof shared.bindPassageContext === "function") {
                        shared.bindPassageContext(apis, spec.containerPassage, helpers);
                    } else {
                        if (apis.variables) apis.variables.passage = spec.containerPassage;
                        if (typeof helpers.assignWritableProperty === "function") {
                            helpers.assignWritableProperty(apis.state?.active, "title", spec.containerPassage);
                            helpers.assignWritableProperty(apis.state, "passage", spec.containerPassage);
                        }
                    }
                }

                // Clear stale T.* unless Engine.play already ran via navigateContainer (where SugarCube/hooks populate T).
                if (!didNavigateContainer && typeof shared.resetTemporaryState === "function") {
                    shared.resetTemporaryState(host, tempWrites, helpers);
                }

                const calls = [...preCalls];
                if (!skipPrimaryWidget) {
                    calls.push(primaryCall);
                }

                if (spec.pinId && apis.variables) {
                    apis.variables.eventPoolOverride = spec.pinId;
                }

                try {
                    let renderEl = null;
                    let navTracker = null;
                    if (calls.length > 0) {
                        renderEl = host?.document?.createElement ? host.document.createElement("div") : null;
                        navTracker = typeof shared.trackSelfNavigation === "function"
                            ? shared.trackSelfNavigation(host, apis)
                            : null;
                        try {
                            shared.wikifyText(host, calls.join(""), renderEl);
                        } finally {
                            if (navTracker) navTracker.restore();
                        }
                    }

                    const followTarget = spec.followPassage || (
                        spec.followOverride
                            ? shared.firstNonEmptyString([
                                apis.variables?.nightmareRedirect,
                                Array.isArray(spec.widgetArgs) ? spec.widgetArgs[0] : "",
                            ])
                            : ""
                    );

                    if (calls.length > 0 && renderEl && (!navTracker || !navTracker.didNavigate())) {
                        if (!followTarget) {
                            const hasText = String(renderEl.textContent || "").trim().length > 0;
                            const linkNodes = typeof renderEl.querySelectorAll === "function" ? renderEl.querySelectorAll("a") : null;
                            if (hasText && linkNodes && linkNodes.length === 0 && typeof apis.story?.has === "function") {
                                const continuePassage = (spec.containerPassage && apis.story.has(spec.containerPassage))
                                    ? spec.containerPassage
                                    : (apis.story.has("Bedroom") ? "Bedroom" : null);
                                if (continuePassage) {
                                    shared.wikifyText(host, `<br><br><<link "继续" ${JSON.stringify(continuePassage)}>><</link>>`, renderEl);
                                }
                            }
                        }
                        const mountTarget = options.container || shared.findPassageMountNode(host?.document);
                        if (mountTarget) shared.mountRenderedChildren(mountTarget, renderEl);
                    }

                    if (followTarget) {
                        if (typeof apis.engine?.play !== "function") {
                            return { ok: false, reason: "native-navigation-unavailable", targetPassage: followTarget };
                        }
                        const cleanupFollow = shared.installTempHook(host, followTarget, tempWrites, helpers, "CEStoryWidgetTriggerFollow");
                        try {
                            const followRes = apis.engine.play(followTarget);
                            if (followRes === false || (followRes && typeof followRes === "object" && followRes.ok === false)) {
                                return { ok: false, reason: "navigation-rejected", targetPassage: followTarget };
                            }
                        } finally {
                            if (cleanupFollow) cleanupFollow();
                        }
                    }

                    const finalPassage = apis.state?.active?.title || spec.containerPassage || spec.widgetName;
                    return {
                        ok: true,
                        widgetName: spec.widgetName,
                        targetPassage: finalPassage,
                    };
                } finally {
                    if (spec.pinId && apis.variables && Object.prototype.hasOwnProperty.call(apis.variables, "eventPoolOverride")) {
                        delete apis.variables.eventPoolOverride;
                    }
                }
            },
        };
    }

    const DEFAULT_SETUP_APPLIERS = Object.freeze({
        time: applyTimePreset,
        location: applyLocationPreset,
        npcs: applyNpcsPreset,
        items: applyItemsPreset,
        inventory: applyItemsPreset,
        clothing: applyClothingPreset,
        wardrobe: applyClothingPreset,
        flags: applyFlagsPreset,
        stage: applyFlagsPreset,
    });

    function registerDefaultSetupAppliers(runner) {
        if (!runner || typeof runner.registerSetupApplier !== "function") return;
        for (const [key, applier] of Object.entries(DEFAULT_SETUP_APPLIERS)) {
            runner.registerSetupApplier(key, applier);
        }
    }

    return {
        CLOTHING_PRESETS,
        DEFAULT_SETUP_APPLIERS,
        applyWeather,
        applyTimePreset,
        applyLocationPreset,
        applyNpcsPreset,
        applyItemsPreset,
        applyClothingPreset,
        normalizeStoreClothing,
        installNpcClothesCompatGuard,
        applyFlagsPreset,
        resolveWidgetTrigger,
        createHandler,
        registerDefaultSetupAppliers,
    };
});
