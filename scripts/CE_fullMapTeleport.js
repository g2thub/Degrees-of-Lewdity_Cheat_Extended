/**
 * CE Full Map Teleport — catalog browse + gated Engine.play pipeline.
 * Spec: 1.22.0 layered directory + danger mode + host cleanup.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = (target) => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (installed) return true;
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEFullMapTeleport = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const namespace = ".CEFullMapTeleportRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const FAVORITE_SOFT_CAP = 50;
    const RECENT_MAX = 20;
    const CLOTHING_SHOP_DEFAULT = [
        "Clothing Shop",
        "Forest Shop",
        "School Library Shop",
        "Adult Shop Store",
    ];
    const BAD_END_SOURCES = ["Livestock Field"];
    const SPECIAL_HOME_TARGETS = Object.freeze({
        ivoryPrison: "Lake Ruin Prison",
        tentaclePlains: "Tentacle Plains",
    });

    let embeddedCatalog = null;
    let embeddedLabels = null;

    function loadEmbeddedCatalog() {
        if (embeddedCatalog) return embeddedCatalog;
        const g = typeof globalThis !== "undefined" ? globalThis : null;
        if (g && g.CE_HOST_LOCATION_CATALOG) {
            embeddedCatalog = g.CE_HOST_LOCATION_CATALOG;
            return embeddedCatalog;
        }
        if (typeof window !== "undefined" && window.CE_HOST_LOCATION_CATALOG) {
            embeddedCatalog = window.CE_HOST_LOCATION_CATALOG;
            return embeddedCatalog;
        }
        try {
            if (typeof require === "function") {
                embeddedCatalog = require("./CE_hostLocationCatalog.js");
                return embeddedCatalog;
            }
        } catch (_) { /* browser path */ }
        return null;
    }

    function loadLabels() {
        if (embeddedLabels) return embeddedLabels;
        const g = typeof globalThis !== "undefined" ? globalThis : null;
        const pack = (g && g.CE_LOCATION_LABELS_ZH_CN)
            || (typeof window !== "undefined" && window.CE_LOCATION_LABELS_ZH_CN)
            || null;
        if (pack && pack.labels) {
            embeddedLabels = pack;
            return embeddedLabels;
        }
        if (typeof require === "function") {
            const candidates = [
                "./CE_locationLabelsZhCN.js",
                "./data/location-labels-zh-CN.json",
                "../scripts/CE_locationLabelsZhCN.js",
                "../scripts/data/location-labels-zh-CN.json",
            ];
            for (const rel of candidates) {
                try {
                    const loaded = require(rel);
                    if (loaded && loaded.labels) {
                        embeddedLabels = loaded;
                        if (g) g.CE_LOCATION_LABELS_ZH_CN = loaded;
                        return embeddedLabels;
                    }
                } catch (_) { /* try next */ }
            }
        }
        embeddedLabels = { locale: "zh-CN", labels: {}, sections: {} };
        return embeddedLabels;
    }

    function localizeText(text, fallback) {
        const pack = loadLabels();
        const key = String(text || "");
        if (pack.labels && pack.labels[key]) return pack.labels[key];
        if (pack.sections && pack.sections[key]) return pack.sections[key];
        return fallback != null ? fallback : key;
    }

    function localizeEntry(entry) {
        const item = normalizeEntry(entry);
        if (!item) return null;
        const zh = localizeText(item.passage) !== item.passage
            ? localizeText(item.passage)
            : (localizeText(item.label) !== item.label ? localizeText(item.label) : item.label);
        // Prefer Chinese for display; keep passage English for Engine.play
        if (zh && zh !== item.passage) item.label = zh;
        else if (item.label && item.label !== item.passage) item.label = localizeText(item.label, item.label);
        else item.label = localizeText(item.passage, item.passage);
        return item;
    }

    function getCatalog(override) {
        return override || loadEmbeddedCatalog() || {
            majorAreas: [],
            cheatsTeleport: [],
            debugDestinations: [],
            clothingShopBlacklist: CLOTHING_SHOP_DEFAULT,
            cheatsTeleportFunctionCases: [],
        };
    }

    function ensureState(V) {
        if (!V.CE_fullMapTeleport || typeof V.CE_fullMapTeleport !== "object") {
            V.CE_fullMapTeleport = {
                config: { dangerMode: false, dangerWarned: false, locale: "zh-CN", debugExpanded: false },
                favorites: [],
                recent: [],
            };
        }
        const state = V.CE_fullMapTeleport;
        state.config = Object.assign(
            { dangerMode: false, dangerWarned: false, locale: "zh-CN", debugExpanded: false },
            state.config || {}
        );
        state.config.dangerMode = state.config.dangerMode === true;
        state.favorites = Array.isArray(state.favorites) ? state.favorites : [];
        state.recent = Array.isArray(state.recent) ? state.recent : [];
        return state;
    }

    function normalizeEntry(entry) {
        if (!entry) return null;
        if (typeof entry === "string") return { label: entry, passage: entry };
        const passage = String(entry.passage || entry.name || "").trim();
        if (!passage) return null;
        return { label: String(entry.label || passage).trim(), passage };
    }

    function pushRecent(V, entry) {
        const state = ensureState(V);
        const item = normalizeEntry(entry);
        if (!item) return state.recent;
        state.recent = [item, ...state.recent.filter((x) => x.passage !== item.passage)].slice(0, RECENT_MAX);
        return state.recent;
    }

    function addFavorite(V, entry) {
        const state = ensureState(V);
        const item = normalizeEntry(entry);
        if (!item) return { ok: false, reason: "invalid" };
        if (state.favorites.some((x) => x.passage === item.passage)) {
            return { ok: true, reason: "exists", favorites: state.favorites };
        }
        if (state.favorites.length >= FAVORITE_SOFT_CAP) {
            return { ok: false, reason: "cap", favorites: state.favorites };
        }
        state.favorites = [item, ...state.favorites];
        return { ok: true, favorites: state.favorites };
    }

    function removeFavorite(V, passage) {
        const state = ensureState(V);
        state.favorites = state.favorites.filter((x) => x.passage !== passage);
        return state.favorites;
    }

    function hostMajorAreas(catalog, hostSetup) {
        if (hostSetup && Array.isArray(hostSetup.majorAreas) && hostSetup.majorAreas.length) {
            return hostSetup.majorAreas.slice();
        }
        return (catalog.majorAreas || []).slice();
    }

    function buildDefaultDirectory(catalog, hostSetup) {
        const cat = getCatalog(catalog);
        const major = hostMajorAreas(cat, hostSetup);
        const seen = new Set();
        const groups = [];

        function addGroup(id, title, items, collapsed) {
            const deduped = [];
            for (const raw of items) {
                const item = localizeEntry(raw);
                if (!item || seen.has(item.passage)) continue;
                seen.add(item.passage);
                deduped.push(item);
            }
            if (deduped.length) {
                groups.push({
                    id,
                    title: localizeText(title, title),
                    collapsed: !!collapsed,
                    items: deduped,
                });
            }
        }

        const bySection = new Map();
        for (const row of cat.cheatsTeleport || []) {
            if (row.conditional) continue; // hide locked/conditional by default
            const sec = row.section || "Other";
            if (!bySection.has(sec)) bySection.set(sec, []);
            bySection.get(sec).push({ label: row.label || row.passage, passage: row.passage });
        }
        for (const [sec, items] of bySection.entries()) {
            addGroup("cheats:" + sec, sec, items, false);
        }

        addGroup(
            "major",
            "安全主区域 / majorAreas",
            major.map((p) => ({ label: p, passage: p })),
            false
        );

        addGroup(
            "debug",
            "Debug 精选（默认折叠）",
            (cat.debugDestinations || []).map((p) => ({ label: p, passage: p })),
            true
        );

        return groups;
    }

    function listDangerPassages(storyLookupWith) {
        if (typeof storyLookupWith !== "function") return [];
        try {
            const passages = storyLookupWith((p) => {
                const tags = p.tags || [];
                const tagList = typeof tags === "string" ? tags.split(/\s+/) : Array.from(tags || []);
                return !tagList.includes("widget");
            });
            return (passages || [])
                .map((p) => localizeEntry({ label: p.title || p.name, passage: p.title || p.name }))
                .filter((x) => x && x.passage)
                .sort((a, b) => String(a.label || a.passage).localeCompare(String(b.label || b.passage), "zh"));
        } catch (_) {
            return [];
        }
    }

    function searchItems(items, query) {
        const q = String(query || "").trim().toLowerCase();
        if (!q) return items;
        return items.filter((i) => {
            const passage = String(i.passage || "").toLowerCase();
            const label = String(i.label || "").toLowerCase();
            const zh = String(localizeText(i.passage, "") || "").toLowerCase();
            return passage.includes(q) || label.includes(q) || zh.includes(q);
        });
    }

    function isClothingShop(passage, catalog) {
        const list = (catalog && catalog.clothingShopBlacklist) || CLOTHING_SHOP_DEFAULT;
        return list.includes(passage);
    }

    function classifyTeleport(Vlike, target, catalog, hostSetup) {
        const cat = getCatalog(catalog);
        const source = String(Vlike.passage || "");
        const dest = String(target || "");
        if (!dest) return { action: "block", reason: "empty target" };
        if (isClothingShop(source, cat)) {
            return {
                action: "block",
                reason: "服装店内传送可能破坏衣柜 / Teleporting from a clothing store can break your wardrobe.",
            };
        }
        if (Vlike.combat) {
            return { action: "confirm", reason: "当前处于战斗，将先结束战斗再传送 / In combat: will end combat first.", endCombat: true };
        }
        if (Vlike.event !== undefined && Vlike.event !== null && Vlike.event !== "") {
            return { action: "confirm", reason: "当前似乎在事件中，强行传送可能坏档 / Event active: risky teleport.", risky: true };
        }
        if (BAD_END_SOURCES.includes(source)) {
            return { action: "confirm", reason: "当前源点可能为坏结局相关场地 / Bad-end related source.", risky: true };
        }
        const major = new Set(hostMajorAreas(cat, hostSetup));
        if (major.has(dest) && !Vlike.combat && (Vlike.event === undefined || Vlike.event === null || Vlike.event === "")) {
            return { action: "direct", reason: "safe majorAreas hub" };
        }
        return { action: "confirm", reason: "非安全主区域目标，需确认 / Non-major target requires confirmation.", risky: true };
    }

    function prepareSpecialHome(V, home) {
        const target = SPECIAL_HOME_TARGETS[home];
        if (!V || !target) return null;

        V.outside = 0;
        if (home === "ivoryPrison") {
            V.location = "lake_ruin";
            V.bus = "lake_ruin_prison";
            V.wraith = V.wraith && typeof V.wraith === "object" ? V.wraith : {};
            V.wraith.exit = "lake_ruin";
            V.wraithPrison = Object.assign({
                timer: 0,
                timePassed: 0,
                search: 0,
                state: "gone",
                possession: false,
                masturbation: false,
            }, V.wraithPrison || {});
            V.wraithPrison.state = "gone";
        } else {
            V.location = "tentworld";
            V.tentacleEntrance = "mirror";
            V.tentnorth = 0;
            V.tenteast = 0;
            V.tentportalnorth = 5;
            V.tentportaleast = 5;
            V.phase = 0;
            V.eventskip = 0;
            V.tentacleorgasmignore = 1;
        }
        return target;
    }

    const ZERO_LINK_DEBUG_DESTS = new Set([
        "Foodstuff Prop Debug",
        "Caught Fish Prop Debug",
        "Sextoys Inventory",
        "NPCInsertionAssert",
    ]);

    function findBestDebugMenuWidgets(hostSetup, dest) {
        const eventList = hostSetup?.debugMenu?.eventList;
        if (!eventList || typeof eventList !== "object") return [];
        let bestWidgets = [];
        let bestScore = -1;
        const importantRe = /\b(?:generate|npc|person1|beastNEWinit|machine_init|swarm|tentaclestart|estate_init|robinPunishment|timeDistortion|molestationstart|sexstart|struggle_start)\b/;
        for (const group of Object.values(eventList)) {
            if (!Array.isArray(group)) continue;
            for (const entry of group) {
                if (!entry || !Array.isArray(entry.link) || entry.link[1] !== dest) continue;
                const widgets = Array.isArray(entry.widgets)
                    ? entry.widgets
                        .filter(w => typeof w === "string")
                        .map(w => w.replace(/\/\*[\s\S]*?\*\//g, "").trim())
                        .filter(Boolean)
                    : [];
                if (widgets.length === 0) continue;
                const joined = widgets.join("\n");
                const score = (importantRe.test(joined) ? 10 : 0) + widgets.length;
                if (score > bestScore) {
                    bestScore = score;
                    bestWidgets = widgets;
                }
            }
        }
        return bestWidgets;
    }

    function installOneShotDebugLinkHook(win, dest) {
        const jq = win?.jQuery || win?.$;
        if (!win?.document || typeof jq !== "function") return;
        const ns = ".CEFullMapDebugLink";
        const $doc = jq(win.document);
        $doc.off(ns);
        const matchesDest = (ev) => {
            const title = ev?.passage?.title || win?.State?.passage || win?.V?.passage;
            return title === dest;
        };
        $doc.one(":passageinit" + ns, (ev) => {
            if (!matchesDest(ev)) {
                $doc.off(ns);
                return;
            }
            const temps = win?.SugarCube?.State?.temporary || win?.State?.temporary || win?.T;
            if (temps && typeof temps === "object") {
                temps.link = true;
            }
        });
        $doc.one(":passagedisplay" + ns, (ev) => {
            if (!matchesDest(ev) || !win.document?.querySelector) return;
            const container = win.document.querySelector("#passages .passage:last-child")
                || win.document.querySelector("#passages .passage")
                || win.document.getElementById("passages");
            if (!container || container.querySelector("a[data-passage]")) return;
            const wrap = win.document.createElement("div");
            wrap.className = "ce-debug-return-link";
            const WikifierCtor = win.Wikifier || win.SugarCube?.Wikifier;
            if (typeof WikifierCtor === "function") {
                new WikifierCtor(wrap, '<br><br><<link "返回卧室" "Bedroom">><</link>>');
            } else {
                const a = win.document.createElement("a");
                a.href = "#";
                a.setAttribute("data-passage", "Bedroom");
                a.textContent = "返回卧室";
                wrap.appendChild(a);
            }
            container.appendChild(wrap);
        });
    }

    function restoreSettingsSnapshot(settingsObj, saved) {
        if (!settingsObj || typeof settingsObj !== "object" || !saved) return;
        for (const key of Object.keys(saved)) {
            const entry = saved[key];
            if (entry.hadOwn) settingsObj[key] = entry.value;
            else delete settingsObj[key];
        }
    }

    function installOneShotDpTestGenderRestore(win, adapter, origSettings, saved) {
        const jq = win?.jQuery || win?.$;
        if (!win?.document || typeof jq !== "function") return;
        const ns = ".CEFullMapDpTestRestore";
        const $doc = jq(win.document);
        $doc.off(ns);
        $doc.one(":passagedisplay" + ns, () => {
            const liveV = typeof adapter?.getV === "function" ? adapter.getV() : null;
            const liveSettings = liveV?.settings || win?.SugarCube?.State?.variables?.settings || win?.State?.variables?.settings || win?.V?.settings;
            if (liveSettings && typeof liveSettings === "object") {
                restoreSettingsSnapshot(liveSettings, saved);
            }
            if (origSettings && origSettings !== liveSettings && typeof origSettings === "object") {
                restoreSettingsSnapshot(origSettings, saved);
            }
        });
    }

    function prepareDestination(V, dest, adapter, catalog, hostSetup) {
        if (!V || typeof V !== "object" || !dest) return;
        const win = typeof adapter?.getWindow === "function"
            ? adapter.getWindow()
            : (typeof window !== "undefined" ? window : null);
        const setupObj = hostSetup || adapter?.getSetup?.() || win?.setup;
        const runWikify = (code) => {
            if (typeof code !== "string" || !code.trim()) return;
            if (typeof adapter?.wikify === "function") adapter.wikify(code);
            else if (win?.Wikifier && typeof win.Wikifier.wikifyEval === "function") win.Wikifier.wikifyEval(code);
        };
        const hasMacro = (name) => {
            const macroApi = win?.Macro || win?.SugarCube?.Macro;
            return Boolean(macroApi && typeof macroApi.has === "function" && macroApi.has(name));
        };

        setupObj?.CEStorySandbox?.helpers?.installHostWeatherGuards?.(win);
        setupObj?.CEStoryWidgetTrigger?.installNpcClothesCompatGuard?.(win);

        const debugWidgets = findBestDebugMenuWidgets(setupObj, dest);
        if (debugWidgets.length > 0) {
            let debugCode = debugWidgets.join("");
            if (/\b(?:npc|generate|beastNEWinit)\b/.test(debugCode) && !/<<end(?:combat|event)\b/.test(debugCode)) {
                debugCode = "<<endevent>>" + debugCode;
            }
            try {
                runWikify(debugCode);
            } catch (_) { /* keep teleport non-fatal if optional debug macro is absent */ }
            if (Object.prototype.hasOwnProperty.call(V, "endeventerror")) {
                delete V.endeventerror;
            }
        }

        if (dest === "Underground Cell" && (!V.undergroundbrothel || typeof V.undergroundbrothel !== "object")) {
            V.undergroundbrothel = { water: 0, time: 0, timepass: true, robin: false };
        }
        if (dest === "Prison Cell" && (!V.prison || typeof V.prison !== "object")) {
            if (hasMacro("prison_init")) runWikify("<<prison_init>>");
            if (!V.prison || typeof V.prison !== "object") {
                V.prison = { guards: 50, inmates: 0, schedule: "free", job: "laundry", active_punishments: [], punishments: [] };
            }
        }
        if (dest === "Island") {
            if (!V.island || typeof V.island !== "object") {
                if (hasMacro("island_init")) runWikify("<<island_init>>");
            }
            if (!V.island || typeof V.island !== "object") {
                V.island = { rocky_hillock: { space: 1, space_used: 0 }, waterfall: { space: 3, space_used: 0 }, gulch: { space: 5, space_used: 0 }, explore_locations: [] };
            }
            if (!V.island.home) V.island.home = "rocky_hillock";
            if (!V.island[V.island.home] || typeof V.island[V.island.home] !== "object") {
                V.island[V.island.home] = { space: 1, space_used: 0 };
            }
        }
        if (dest === "Mansion Ruin" || dest === "Mansion Enter") {
            if (!V.avery_mansion || typeof V.avery_mansion !== "object") {
                if (hasMacro("avery_mansion_init")) runWikify("<<avery_mansion_init>>");
            }
            if (!V.avery_mansion || typeof V.avery_mansion !== "object") {
                V.avery_mansion = { version: 5, schedule: "home", state: "normal" };
            }
            if (!V.avery_mansion.fox || typeof V.avery_mansion.fox !== "object") {
                V.avery_mansion.fox = { known: 0, end: 0 };
            }
            if (!V.museumAntiques || typeof V.museumAntiques !== "object") {
                V.museumAntiques = { antiques: { antiquegoldmask: "notFound" } };
            } else if (!V.museumAntiques.antiques || typeof V.museumAntiques.antiques !== "object") {
                V.museumAntiques.antiques = { antiquegoldmask: "notFound" };
            }
        }
        if (dest === "Forest Shop") {
            if (!Array.isArray(V.gwylanSeen)) V.gwylanSeen = [];
            if (!V.tryOn || typeof V.tryOn !== "object") V.tryOn = { autoReset: true, value: 0, owned: [] };
        }
        if (dest === "Bait Shop Request") {
            if (!V.daily || typeof V.daily !== "object") V.daily = {};
            if (!V.daily.fishing || typeof V.daily.fishing !== "object") V.daily.fishing = {};
            if (!V.per_npc || typeof V.per_npc !== "object") V.per_npc = {};
            if (!V.per_npc.bait_shop_owner && hasMacro("saveNPC") && hasMacro("generate1")) {
                try {
                    runWikify('<<clearnpc>><<generate1>><<saveNPC 0 "bait_shop_owner">><<clearnpc>>');
                } catch (_) { /* ignore */ }
            }
        }
        if (dest === "CanvasModel Example") {
            const sexdemo = win?.Renderer?.CanvasModels?.sexdemo || setupObj?.CanvasModels?.sexdemo;
            const ensureWornUnderLower = (opts) => {
                if (!opts || typeof opts !== "object") return opts;
                if (!opts.worn || typeof opts.worn !== "object") opts.worn = {};
                if (!opts.worn.under_lower || typeof opts.worn.under_lower !== "object") {
                    opts.worn.under_lower = { index: 0, state: "waist", colour: "white" };
                } else {
                    if (opts.worn.under_lower.index == null) opts.worn.under_lower.index = 0;
                    if (!opts.worn.under_lower.state) opts.worn.under_lower.state = "waist";
                    if (!opts.worn.under_lower.colour) opts.worn.under_lower.colour = "white";
                }
                return opts;
            };
            if (sexdemo && typeof sexdemo.defaultOptions === "function" && !sexdemo.defaultOptions._ceGuarded) {
                const origDefaultOptions = sexdemo.defaultOptions;
                const guardedDefaultOptions = function ceSexdemoDefaultOptions(...args) {
                    const opts = origDefaultOptions.apply(this, args) || {};
                    return ensureWornUnderLower(opts);
                };
                guardedDefaultOptions._ceGuarded = true;
                sexdemo.defaultOptions = guardedDefaultOptions;
            }
            if (sexdemo && typeof sexdemo.preprocess === "function" && !sexdemo.preprocess._ceGuarded) {
                const origPreprocess = sexdemo.preprocess;
                const guardedPreprocess = function ceSexdemoPreprocess(options, ...rest) {
                    if (options && typeof options === "object") {
                        ensureWornUnderLower(options);
                    }
                    return origPreprocess.call(this, options, ...rest);
                };
                guardedPreprocess._ceGuarded = true;
                sexdemo.preprocess = guardedPreprocess;
            }
        }
        if (dest === "TimeTest") {
            if (V.prevPassage == null) V.prevPassage = V.passage || "Bedroom";
            if (!Number.isFinite(V.timeDistortion)) V.timeDistortion = 5;
        }
        if (dest === "Science Event3" && (!Array.isArray(V.NPCList) || V.NPCList[0]?.intro === undefined)) {
            if (hasMacro("npc")) {
                try {
                    runWikify('<<npc "Sirris">><<person1>>');
                } catch (_) { /* ignore */ }
            }
        }
        if (dest === "Avery Skyscraper" || dest === "avery_skyscraper") {
            if (!V.avery_tower || typeof V.avery_tower !== "object") V.avery_tower = { progress: 80 };
        }
        if (dest === "DP Test") {
            if (!V.settings || typeof V.settings !== "object") V.settings = {};
            const saved = {};
            for (const key of ["maleChanceSplit", "maleChance", "maleNPCVaginaChance"]) {
                saved[key] = {
                    hadOwn: Object.prototype.hasOwnProperty.call(V.settings, key),
                    value: V.settings[key],
                };
            }
            V.settings.maleChanceSplit = false;
            V.settings.maleChance = 100;
            V.settings.maleNPCVaginaChance = 0;
            installOneShotDpTestGenderRestore(win, adapter, V.settings, saved);
        }
        if (ZERO_LINK_DEBUG_DESTS.has(dest)) {
            installOneShotDebugLinkHook(win, dest);
        }

        setupObj?.CEStorySandbox?.helpers?.syncWeatherGeneration?.(win);
    }

    function createBrowserAdapter(win) {
        win = win || (typeof window !== "undefined" ? window : null);
        return {
            getWindow: () => win,
            getV: () => win.V || win.State?.variables || {},
            getSetup: () => win.setup,
            storyHas: (name) => {
                try {
                    if (!win.Story || typeof win.Story.has !== "function") return true;
                    if (win.Story.has(name)) return true;
                    // Case-insensitive fallback for host/mod title drift
                    if (typeof win.Story.lookupWith === "function") {
                        const target = String(name || "").toLowerCase();
                        const hits = win.Story.lookupWith((p) => {
                            const title = String(p.title || p.name || "").toLowerCase();
                            return title === target;
                        });
                        return Array.isArray(hits) && hits.length > 0;
                    }
                    return false;
                } catch (_) {
                    return true;
                }
            },
            resolvePassageTitle: (name) => {
                try {
                    if (!win.Story) return name;
                    if (typeof win.Story.has === "function" && win.Story.has(name)) return name;
                    if (typeof win.Story.lookupWith === "function") {
                        const target = String(name || "").toLowerCase();
                        const hits = win.Story.lookupWith((p) => String(p.title || p.name || "").toLowerCase() === target);
                        if (Array.isArray(hits) && hits[0]) return hits[0].title || hits[0].name || name;
                    }
                } catch (_) { /* ignore */ }
                return name;
            },
            storyLookupWith: (pred) => {
                try {
                    if (win.Story && typeof win.Story.lookupWith === "function") return win.Story.lookupWith(pred);
                } catch (_) { /* ignore */ }
                return [];
            },
            wikify: (code) => {
                if (win.Wikifier && typeof win.Wikifier.wikifyEval === "function") win.Wikifier.wikifyEval(code);
                else if (win.$ && win.$.wiki) win.$.wiki(code);
            },
            play: (name) => {
                const engine = win?.Engine || win?.SugarCube?.Engine;
                if (engine && typeof engine.play === "function") engine.play(name);
            },
            closeOverlay: () => {
                if (typeof win.closeOverlay === "function") win.closeOverlay();
            },
            confirm: async (message) => {
                if (win.modSweetAlert2Mod && typeof win.modSweetAlert2Mod.fire === "function") {
                    const res = await win.modSweetAlert2Mod.fire({
                        icon: "warning",
                        title: "确认传送 / Confirm teleport",
                        text: message,
                        showCancelButton: true,
                        confirmButtonText: "传送",
                        cancelButtonText: "取消",
                    });
                    return !!res?.isConfirmed;
                }
                return typeof win.confirm === "function" ? win.confirm(message) : true;
            },
            alert: async (message) => {
                if (win.modSweetAlert2Mod && typeof win.modSweetAlert2Mod.fire === "function") {
                    await win.modSweetAlert2Mod.fire({ icon: "error", title: "无法传送", text: message });
                    return;
                }
                if (typeof win.alert === "function") win.alert(message);
            },
        };
    }

    async function teleportTo(target, options = {}) {
        const catalog = getCatalog(options.catalog);
        const adapter = options.adapter || createBrowserAdapter(options.window);
        const V = adapter.getV() || {};
        const setup = adapter.getSetup ? adapter.getSetup() : undefined;
        let dest = String(target || "").trim();
        // Guard against accidental event/object payloads from Twee <<run>> misuse
        if (dest === "[object Object]" || dest === "undefined" || dest === "null") {
            await adapter.alert?.("传送目标无效（内部参数错误）。请刷新列表后重试。");
            return { ok: false, reason: "invalid-target" };
        }
        if (adapter.resolvePassageTitle) dest = String(adapter.resolvePassageTitle(dest) || dest).trim();

        if (adapter.storyHas && !adapter.storyHas(dest)) {
            await adapter.alert?.("目标 passage 不存在: " + dest);
            return { ok: false, reason: "missing" };
        }

        const decision = classifyTeleport(V, dest, catalog, setup);
        if (decision.action === "block") {
            await adapter.alert?.(decision.reason);
            return { ok: false, reason: "block", decision };
        }
        if (decision.action === "confirm" && !options.skipConfirmation) {
            const ok = await adapter.confirm?.(decision.reason + "\n→ " + dest);
            if (!ok) return { ok: false, reason: "cancelled", decision };
        }

        try {
            if (V.combat || decision.endCombat) adapter.wikify("<<endcombat>>");
        } catch (_) { /* ignore */ }

        const cleanupSources = new Set(catalog.cheatsTeleportFunctionCases || []);
        if (cleanupSources.has(String(V.passage || ""))) {
            try {
                adapter.wikify("<<cheats-teleport-function>>");
            } catch (error) {
                // This host widget only repairs state for its documented special sources.
                // Log failures instead of silently masking a broken pre-teleport state.
                if (typeof console !== "undefined" && typeof console.error === "function") {
                    console.error("[CE fullMapTeleport] host cleanup failed", error);
                }
            }
        }

        try {
            adapter.closeOverlay?.();
        } catch (_) { /* ignore */ }

        const display = localizeText(dest, dest);
        pushRecent(V, { label: display, passage: dest });
        prepareDestination(V, dest, adapter, catalog, setup);
        adapter.play(dest);
        return { ok: true, decision };
    }

    async function teleportHome(home, options = {}) {
        const catalog = getCatalog(options.catalog);
        const adapter = options.adapter || createBrowserAdapter(options.window);
        const V = adapter.getV() || {};
        const setup = adapter.getSetup ? adapter.getSetup() : undefined;
        const rawTarget = SPECIAL_HOME_TARGETS[home];
        if (!rawTarget) {
            await adapter.alert?.("特殊住所无效。");
            return { ok: false, reason: "invalid-home" };
        }
        let dest = String(rawTarget).trim();
        if (adapter.resolvePassageTitle) {
            dest = String(adapter.resolvePassageTitle(dest) || dest).trim();
        }
        if (adapter.storyHas && !adapter.storyHas(dest)) {
            await adapter.alert?.("目标 passage 不存在: " + dest);
            return { ok: false, reason: "missing" };
        }
        const decision = classifyTeleport(V, dest, catalog, setup);
        if (decision.action === "block") {
            await adapter.alert?.(decision.reason);
            return { ok: false, reason: "block", decision };
        }
        if (decision.action === "confirm" && options.skipConfirmation === false) {
            const ok = await adapter.confirm?.(decision.reason + "\n→ " + dest);
            if (!ok) return { ok: false, reason: "cancelled", decision };
        }
        const target = prepareSpecialHome(V, home);
        return teleportTo(target, Object.assign({}, options, { adapter, skipConfirmation: true }));
    }

    async function enableDangerMode(V, adapter) {
        const state = ensureState(V);
        if (state.config.dangerMode) return state;
        const ok = await (adapter?.confirm?.(
            "危险模式将列出几乎全部游戏段落（含事件/测试）。乱传可能导致软锁或坏档。确定开启？"
        ) ?? true);
        if (!ok) return state;
        state.config.dangerMode = true;
        state.config.dangerWarned = true;
        return state;
    }

    function filterDirectory(groups, query) {
        return groups
            .map((g) => ({
                ...g,
                items: searchItems(g.items, query),
            }))
            .filter((g) => g.items.length > 0);
    }

    /** Render helper for Twee/JS panel — returns plain object for UI binding */
    function panelModel(V, catalog, hostSetup, query) {
        const state = ensureState(V);
        const cat = getCatalog(catalog);
        let groups = buildDefaultDirectory(cat, hostSetup);
        if (state.config.dangerMode && typeof arguments[4] === "function") {
            // optional storyLookup injected as 5th arg in tests
        }
        return {
            state,
            groups: filterDirectory(groups, query),
            favorites: searchItems(state.favorites, query).map(localizeEntry).filter(Boolean),
            recent: searchItems(state.recent, query).map(localizeEntry).filter(Boolean),
        };
    }

    return {
        FAVORITE_SOFT_CAP,
        RECENT_MAX,
        ensureState,
        getCatalog,
        loadLabels,
        localizeText,
        localizeEntry,
        buildDefaultDirectory,
        listDangerPassages,
        searchItems,
        isClothingShop,
        CLOTHING_SHOP_DEFAULT: CLOTHING_SHOP_DEFAULT.slice(),
        classifyTeleport,
        SPECIAL_HOME_TARGETS,
        prepareSpecialHome,
        prepareDestination,
        teleportTo,
        teleportHome,
        pushRecent,
        addFavorite,
        removeFavorite,
        enableDangerMode,
        filterDirectory,
        panelModel,
        createBrowserAdapter,
        hostMajorAreas,
    };
});
