/**
 * Domain D03 Deep Gameplay Presets for the Yanling (言灵) Preset Library.
 * Domain 3: 外观、服装、全商店、传送内裤、家具与限制装备
 *
 * Verified verbatim against Degrees of Lewdity 0.5.13.8 source:
 * - base-clothing/* (ClothesItem, clothing-special, portalPanties, school-shop, special-clothing, wardrobes, widgets)
 * - base-system/* (bdsm, bodywriting, bodywriting-objects, mirror, pubic-hair, widgets)
 * - 03-JavaScript/* (base-clothing, clothing-shop-v2, eyes-related, furniture, sexShopMenu, sexToysInventory, sextoys, skin)
 * - overworld-forest/loc-forestshop/*, overworld-town/loc-adultshop/*, overworld-town/loc-shop/*,
 *   overworld-town/loc-beach/tanning.twee, overworld-town/loc-home/main.twee, overworld-town/loc-street/bondage*.twee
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
        const eventKey = ":storyready.CEYanlingPresets_D03";
        const onReady = () => {
            if (!tryRegister()) return;
            target.jQuery(target.document).off(eventKey, onReady);
        };
        target.jQuery(target.document).off(eventKey).on(eventKey, onReady);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D03";

    // All 136 canonical Forest Shop special clothing names verbatim from base-clothing/clothing-special.js
    const SPECIAL_CLOTHES_NAMES = Object.freeze([
        "witch dress", "witch hat", "witch shoes", "gothic witch dress", "gothic witch hat",
        "starry witch hat", "broomstick", "vampire jacket", "classy vampire jacket", "mummy facewrap",
        "mummy top", "mummy skirt", "scarecrow shirt", "scarecrow hat", "skeleton mask",
        "skeleton outfit", "futuristic bodysuit", "futuristic shades", "mini pumpkin", "pumpkin dress",
        "pumpkin hat", "christmas dress", "christmas shirt", "christmas trousers", "jingle-bell dress",
        "sleeveless jingle-bell dress", "christmas hat", "christmas leg warmers", "christmas boots", "mini snowman",
        "reindeer slippers", "candy cane", "rose", "rose eyepatch", "rose wedding veil",
        "long rose wedding veil", "rose wedding dress", "mini rose wedding dress", "rose wedding suit", "frilly rose wedding suit",
        "gift wrap top", "gift wrap bottom", "gift wrappings", "gift wrap footwrap", "gift wrap bow",
        "slut shirt", "cow bell", "cow bra", "cow panties", "cow socks",
        "cow sleeves", "loincloth", "feathered hair clip", "feather necklace", "prison shirt",
        "prison trousers", "prison jumpsuit", "unbound straightjacket", "mining helmet", "initiate's robe",
        "monk's habit", "nun's habit", "nun's veil", "long nun's habit", "long nun's veil",
        "novice nun's habit", "novice nun's veil", "lolita nun's habit", "lolita nun's veil", "avowed nun's habit",
        "avowed nun's veil", "evangelist's uniform", "confessor's robe", "confessor's habit", "exorcist's cassock",
        "exorcist's habit", "monk's sparring habit", "nun's sparring habit", "sexy nun's habit", "sexy nun's gloves",
        "sexy nun's stockings", "sexy nun's veil", "sexy nun's ornate veil", "sexy priest's vestments", "holy stole",
        "long holy stole", "holy pendant", "stone pendant", "dark pendant", "rag top",
        "rag skirt", "vintage pantsuit", "vintage skirtsuit", "bowler hat", "military beret",
        "chain tunic", "chain leggings", "chain boots", "serafuku", "classic serafuku",
        "gakuran", "sailor ribbon", "serafuku dress", "belly dancer's top", "belly dancer's bottoms",
        "belly dancer's veil", "belly dancer's shoes", "harem vest", "harem pants", "chef hat",
        "chef jacket", "esoteric spectacles", "islander mask", "fox mask", "fedora",
        "catsuit", "daisy", "flower crown", "janet dress", "swan lake dress",
        "fancy swan lake dress", "swan feathers", "swan tiara", "ballet shoes", "spirit mask",
        "shrine maiden robes", "jasper pendant", "butterfly dress", "butterfly bow", "butterfly eyepatch",
        "succubus top", "succubus lower back wings", "succubus gloves", "succubus heels", "sage witch hat",
        "familiar collar",
    ]);

    // All 12 canonical bodywriting slots verbatim from 04-Variables/variables-static.twee (setup.bodyparts)
    const ALL_BODYPARTS = Object.freeze([
        "forehead",
        "left_cheek",
        "right_cheek",
        "left_shoulder",
        "right_shoulder",
        "breasts",
        "back",
        "left_bottom",
        "right_bottom",
        "pubic",
        "left_thigh",
        "right_thigh",
    ]);

    // Exact setup.bodywriting objects verbatim from base-system/bodywriting-objects.twee
    const BODYWRITING_BILLBOARD_ADVERT = Object.freeze({
        index: 36,
        writing: "£5 whore",
        type: "text",
        arrow: 1,
        special: "prostitution",
        gender: "n",
        lewd: 1,
        degree: 500,
        key: "five_pound_whore",
        sprites: ["breasts", "forehead", "left_thigh", "pubic", "right_thigh"],
        pen: "marker",
    });

    const BODYWRITING_UNICORN_INK = Object.freeze({
        index: 67,
        writing: "unicorn",
        type: "object",
        arrow: 0,
        special: "none",
        gender: "f",
        lewd: 0,
        degree: 0,
        pen: "marker",
    });

    // Exact 22 canonical sexShopMenu items verbatim from 03-JavaScript/sexShopMenu.js
    function buildCanonicalSextoysInventory() {
        const specs = [
            { index: 0, name: "dildo", namecap: "Dildo", colour: "black", type: ["dildo"], size: 2 },
            { index: 1, name: "small dildo", namecap: "Small dildo", colour: "black", type: ["dildo"], size: 1 },
            { index: 2, name: "anal beads", namecap: "Anal beads", colour: "black", type: ["dildo", "anal"], size: 2 },
            { index: 3, name: "bullet vibe", namecap: "Bullet vibe", colour: "pink", type: ["dildo", "vibrator"], size: 0 },
            { index: 4, name: "butt plug", namecap: "Butt plug", colour: "black", type: ["dildo", "anal"], size: 2 },
            { index: 5, name: "strap-on", namecap: "Strap-on", colour: "black", type: ["strap-on", "fetish"], size: 2, shape: "cock" },
            { index: 6, name: "strap-on horse cock", namecap: "Strap-on horse cock", colour: "black", type: ["strap-on", "fetish"], size: 4, shape: "horse cock" },
            { index: 7, name: "strap-on knotted cock", namecap: "Strap-on knotted cock", colour: "black", type: ["strap-on", "fetish"], size: 3, shape: "knotted cock" },
            { index: 8, name: "lube", namecap: "Lube", colour: "pink", type: ["lube"], size: 3, uses: 3 },
            { index: 9, name: "stroker", namecap: "Stroker", colour: "black", type: ["stroker"] },
            { index: 10, name: "aphrodisiac pills", namecap: "Aphrodisiac pills", colour: "pink", type: ["aphrodisiacpill"], size: 3, uses: 3 },
            { index: 11, name: "breast pump", namecap: "Breast pump", colour: "pink", type: ["breastpump"], size: 3 },
            { index: 12, name: "strap-on dolphin cock", namecap: "Strap-on dolphin cock", colour: "black", type: ["strap-on", "fetish"], size: 3, shape: "dolphin cock" },
            { index: 13, name: "strap-on tentacle", namecap: "Strap-on tentacle", colour: "black", type: ["strap-on", "fetish"], size: 3, shape: "tentacle" },
            { index: 14, name: "wand vibe", namecap: "Wand vibe", colour: "black", type: ["vibrator"], size: 0 },
            { index: 15, name: "fantasy stroker", namecap: "Fantasy stroker", colour: 0, type: ["stroker"] },
            { index: 16, name: "horse dildo", namecap: "Horse dildo", colour: "black", type: ["dildo"], size: 4 },
            { index: 17, name: "knotted dildo", namecap: "Knotted dildo", colour: "black", type: ["dildo"], size: 3 },
            { index: 18, name: "dolphin dildo", namecap: "Dolphin dildo", colour: "black", type: ["dildo"], size: 3 },
            { index: 19, name: "tentacle dildo", namecap: "Tentacle dildo", colour: "black", type: ["dildo"], size: 3 },
            { index: 20, name: "jeweled butt plug", namecap: "Jeweled butt plug", colour: "black", type: ["dildo", "anal"], size: 2 },
            { index: 21, name: "fox tail butt plug", namecap: "Fox tail butt plug", colour: 0, type: ["dildo", "anal"], size: 2 },
        ];
        const inv = {};
        for (const spec of specs) {
            const item = {
                index: spec.index,
                colour: spec.colour,
                name: spec.name,
                namecap: spec.namecap,
                worn: false,
                type: spec.type.slice(),
                carried: false,
                state: "removed",
                state_base: "worn",
            };
            if (spec.size !== undefined) item.size = spec.size;
            if (spec.shape !== undefined) item.shape = spec.shape;
            if (spec.uses !== undefined) item.uses = spec.uses;
            inv[spec.name] = [item];
        }
        return inv;
    }

    // Exact NPC gift strap-on entry verbatim from 03-JavaScript/sexShopMenu.js (sexShopOnGiftClick)
    function makeStraponGiftStats() {
        return {
            sextoys: {
                "strap-on": [
                    {
                        index: 5,
                        name: "strap-on",
                        namecap: "Strap-on",
                        colour: "pink",
                        worn: false,
                        size: 2,
                        carried: false,
                        state: "worn",
                        state_base: "worn",
                        gift_state: "held",
                        shape: "cock",
                    },
                ],
            },
        };
    }

    // All 10 regional wardrobes verbatim from base-clothing/update-clothes.js
    const REGIONAL_WARDROBE_KEYS = Object.freeze([
        "changingRoom",
        "edensCabin",
        "asylum",
        "alexFarm",
        "stripClub",
        "brothel",
        "schoolBoys",
        "schoolGirls",
        "prison",
        "avery_mansion",
    ]);

    function buildUnlockAllWardrobesAssignments() {
        const assignments = [
            { path: "V.wardrobe.space", value: 40, label: "孤儿院主衣柜容量", valueLabel: "40 格" },
            { path: "V.wardrobes.wardrobe.unlocked", value: true, label: "主衣柜已解锁" },
            { path: "V.wardrobes.wardrobe.shopSend", value: true, label: "主衣柜支持商店直发" },
            { path: "V.wardrobes.wardrobe.transfer", value: true, label: "主衣柜支持衣物转移" },
            { path: "V.wardrobes.edensCabin.space", value: 40, label: "伊甸木屋衣柜容量", valueLabel: "40 格" },
            { path: "V.wardrobes.avery_mansion.space", value: 80, label: "艾弗里豪宅衣柜容量", valueLabel: "80 格" },
            { path: "V.clothingrebuy", value: 1, label: "破损衣物自动重购", valueLabel: "开启(1)" },
            { path: "V.cheatClothes", value: true, label: "内置自动修衣开关", valueLabel: "开启" },
        ];
        for (const key of REGIONAL_WARDROBE_KEYS) {
            assignments.push({ path: `V.wardrobes.${key}.unlocked`, value: true, label: `区域衣柜 ${key} 解锁` });
            assignments.push({ path: `V.wardrobes.${key}.shopSend`, value: true, label: `区域衣柜 ${key} 直发` });
            assignments.push({ path: `V.wardrobes.${key}.transfer`, value: true, label: `区域衣柜 ${key} 转移` });
        }
        return assignments;
    }

    function buildAllBodywritingClearAssignments() {
        return ALL_BODYPARTS.map(part => ({
            path: `V.skin.${part}`,
            value: {},
            label: `清空部位涂鸦 (${part})`,
            valueLabel: "清空",
        }));
    }

    function buildLivingCanvasAssignments() {
        // 10 parts verified by feats.js "A Living Canvas" + breasts using Billboard prostitution advert
        const otherNineParts = [
            "forehead",
            "left_cheek",
            "right_cheek",
            "left_shoulder",
            "right_shoulder",
            "back",
            "pubic",
            "left_thigh",
            "right_thigh",
        ];
        const assignments = [
            {
                path: "V.skin.breasts",
                value: Object.assign({}, BODYWRITING_BILLBOARD_ADVERT, {
                    sprites: BODYWRITING_BILLBOARD_ADVERT.sprites.slice(),
                }),
                label: "胸部揽客涂鸦 (Billboard)",
                valueLabel: "£5 whore (广告牌)",
            },
        ];
        for (const part of otherNineParts) {
            assignments.push({
                path: `V.skin.${part}`,
                value: Object.assign({}, BODYWRITING_UNICORN_INK),
                label: `部位彩绘 (${part})`,
                valueLabel: "独角兽彩绘",
            });
        }
        return assignments;
    }

    const presets = [
        // ============================================================
        // 1. 服装维护、衣柜、湿透、耐久、失窃与特殊服饰效果
        // ============================================================
        {
            id: "yl_d03_clothes_dry_and_repair",
            domainId: DOMAIN_ID,
            title: "全身衣物一键烘干与满耐久修复",
            description: "清空外套、常规层与内衣全部湿度并修复全身穿戴衣物耐久至上限（不动贞操槽），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["服装", "烘干", "修衣", "耐久", "高频"],
            recommended: true,
            steps: [
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 0, label: "外套上衣湿度" },
                            { path: "V.overlowerwet", value: 0, label: "外套下装湿度" },
                            { path: "V.overupperwetstage", value: 0, label: "外套上衣湿透阶段" },
                            { path: "V.overlowerwetstage", value: 0, label: "外套下装湿透阶段" },
                        ],
                        summaryLabel: "清空外套上下装湿透状态",
                    },
                },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "yl_d03_wardrobe_open_portable",
            domainId: DOMAIN_ID,
            title: "打开随身便携衣柜（随时换装）",
            description: "在不中断当前场景的前提下直接呼出便携衣柜界面，随时自由搭配与更换全身服装。",
            kind: "action",
            executionKind: "instant",
            tags: ["衣柜", "便携衣柜", "换装", "服装", "高频"],
            recommended: true,
            steps: [
                { blockId: "item_open_wardrobe", params: {} },
            ],
        },
        {
            id: "yl_d03_wardrobe_unlock_all_and_max_space",
            domainId: DOMAIN_ID,
            title: "解锁全区域衣柜、扩容满容量并开启自动重购",
            description: "解锁全部 10 处区域衣柜（海滩/木屋/农场/疯人院/俱乐部/妓院/校园/监狱/豪宅），支持商店直发与跨柜转移，同时扩容衣柜并开启自动修衣与自动重购。",
            kind: "action",
            executionKind: "instant",
            tags: ["衣柜", "全衣柜解锁", "自动重购", "服装", "扩容"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildUnlockAllWardrobesAssignments(),
                        summaryLabel: "解锁全部区域衣柜、扩容容量并启用自动修衣与重购",
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_clear_bans_and_stolen",
            domainId: DOMAIN_ID,
            title: "解除商店禁入、清零偷盗记录并开启失窃重购",
            description: "清空购物中心服装店与情趣商店的禁入天数、被目击与偷盗计数，同时开启服装自动重购（失窃或破损衣物自动补回），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["商店", "被盗衣物", "解除封禁", "服装店", "自动重购"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.clothingShop.ban", value: 0, label: "服装店禁入天数" },
                            { path: "V.clothingShop.banExtension", value: false, label: "服装店延长封禁标记" },
                            { path: "V.clothingShop.spotted", value: false, label: "服装店目击状态" },
                            { path: "V.clothingShop.stolenClothes", value: 0, label: "服装店未归还失窃数" },
                            { path: "V.clothingShop.banCount", value: 0, label: "服装店累计封禁次数" },
                            { path: "V.adultShop.ban", value: 0, label: "情趣店禁入天数" },
                            { path: "V.adultShop.banExtension", value: false, label: "情趣店延长封禁标记" },
                            { path: "V.adultShop.spotted", value: false, label: "情趣店目击状态" },
                            { path: "V.adultShop.stolenClothes", value: 0, label: "情趣店未归还失窃数" },
                            { path: "V.adultShop.banCount", value: 0, label: "情趣店累计封禁次数" },
                            { path: "V.clothingrebuy", value: 1, label: "衣物自动重购", valueLabel: "开启(1)" },
                        ],
                        summaryLabel: "解除服装店/情趣店封禁、清零偷盗记录并开启自动重购",
                    },
                },
            ],
        },
        {
            id: "yl_d03_clothes_soak_wet",
            domainId: DOMAIN_ID,
            title: "全槽位衣物湿透模拟（外衣/中层/内衣）",
            description: "将外套、上衣、下装与内衣全部湿度设为 200（湿透阶段 3），用于触发湿身透视剧情与测试，可单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["服装", "湿透", "湿身", "调试"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 200, label: "外套上衣湿度" },
                            { path: "V.overlowerwet", value: 200, label: "外套下装湿度" },
                            { path: "V.upperwet", value: 200, label: "上衣湿度" },
                            { path: "V.lowerwet", value: 200, label: "下装湿度" },
                            { path: "V.underupperwet", value: 200, label: "内衣上装湿度" },
                            { path: "V.underlowerwet", value: 200, label: "内裤湿度" },
                            { path: "V.overupperwetstage", value: 3, label: "外套上衣湿透阶段" },
                            { path: "V.overlowerwetstage", value: 3, label: "外套下装湿透阶段" },
                            { path: "V.upperwetstage", value: 3, label: "上衣湿透阶段" },
                            { path: "V.lowerwetstage", value: 3, label: "下装湿透阶段" },
                            { path: "V.underupperwetstage", value: 3, label: "内衣上装湿透阶段" },
                            { path: "V.underlowerwetstage", value: 3, label: "内裤湿透阶段" },
                        ],
                        summaryLabel: "将全身外衣、常规衣物与内衣设为湿透状态",
                    },
                },
            ],
        },
        {
            id: "yl_d03_clothes_damage_test",
            domainId: DOMAIN_ID,
            title: "服装耐久受损模拟（上衣/下装/内衣濒临撕裂）",
            description: "仅安全下调四部位穿戴衣物的耐久标量至濒临撕裂阈值（下限 1，不破坏衣物对象结构），方便触发破衣事件并支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["服装", "耐久", "受损", "撕裂", "调试"],
            recommended: false,
            steps: [
                { blockId: "adjust_var", params: { path: "V.worn.upper.integrity", delta: -150, min: 1, label: "上衣耐久" } },
                { blockId: "adjust_var", params: { path: "V.worn.lower.integrity", delta: -150, min: 1, label: "下装耐久" } },
                { blockId: "adjust_var", params: { path: "V.worn.under_upper.integrity", delta: -150, min: 1, label: "内衣上装耐久" } },
                { blockId: "adjust_var", params: { path: "V.worn.under_lower.integrity", delta: -150, min: 1, label: "内裤耐久" } },
            ],
        },
        {
            id: "yl_d03_special_clothes_lustful_progress",
            domainId: DOMAIN_ID,
            title: "特殊服饰「色欲特质」进度推进与校泳装补给",
            description: "将特殊性感服饰累计进度推至 1200（解锁色欲特质前置），并补齐学校泳衣/泳裤备件计数，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["特殊服装", "色欲特质", "泳衣", "服装"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.specialClothesEffects.bimbo.total", value: 1200, label: "性感女装累计进度" },
                            { path: "V.specialClothesEffects.pimp.total", value: 1200, label: "性感男装累计进度" },
                            { path: "V.upperschoolswimsuitno", value: 2, label: "学校连体泳衣上装库存" },
                            { path: "V.lowerschoolswimsuitno", value: 2, label: "学校泳衣下装库存" },
                            { path: "V.schoolswimshortsno", value: 2, label: "学校泳裤库存" },
                        ],
                        summaryLabel: "推进特殊服饰色欲进度并补齐学校泳装库存",
                    },
                },
            ],
        },
        {
            id: "yl_d03_wardrobe_visit_passage",
            domainId: DOMAIN_ID,
            title: "直达卧室衣柜界面（套装搭配与回收修复箱）",
            description: "直接进入孤儿院卧室衣柜页面，可一键套用服装套装、切换毛巾/脱衣、使用出售箱与修复箱（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["衣柜", "套装", "换装", "毛巾", "场景直达"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Wardrobe",
                        label: "卧室衣柜",
                        preSetup: { endCombat: true, location: "home" },
                    },
                },
            ],
        },

        // ============================================================
        // 2. 传送内裤机制 (Portal Panties)
        // ============================================================
        {
            id: "yl_d03_portal_panties_activate",
            domainId: DOMAIN_ID,
            title: "激活传送内裤机制（注入 Portal 特性并冷却归零）",
            description: "在不破坏当前穿戴内裤数据结构的前提下，向 V.worn.under_lower.type 注入 Portal 标签并初始化 V.portalPanties 使其立即可触发，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["传送内裤", "Portal", "内衣", "深层玩法", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.worn.under_lower.type",
                        item: "Portal",
                        label: "当前内裤注入 Portal 传送特性",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.portalPanties.toPass", value: 0, label: "传送内裤待结算时长" },
                            { path: "V.portalPanties.totalPassed", value: 0, label: "传送内裤累计穿戴时长" },
                            { path: "V.portalPanties.cooldown", value: 0, label: "传送内裤冷却时间", valueLabel: "0 分钟（立即可触发）" },
                            { path: "V.portalPanties.state", value: { mouth: null, anus: null, vagina: null }, label: "传送内裤通道状态" },
                            { path: "V.portalPanties.ownPenisOrgasms", value: { mouth: 0, anus: 0, vagina: 0 }, label: "自身高潮计数" },
                            { path: "V.portalPanties.portalPenisOrgasms", value: { mouth: 0, anus: 0, vagina: 0 }, label: "异空间高潮计数" },
                            { path: "V.portalPanties.message", value: { started: [], continued: [], disappeared: [], finished: [] }, label: "传送内裤消息队列" },
                        ],
                        summaryLabel: "初始化传送内裤状态并将冷却归零",
                    },
                },
            ],
        },
        {
            id: "yl_d03_portal_panties_clear",
            domainId: DOMAIN_ID,
            title: "解除传送内裤特性并关闭异空间通道",
            description: "从当前穿戴内裤安全移除 Portal 标签，清空各部位异空间通道状态并重置冷却，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["传送内裤", "Portal", "解除", "内衣"],
            recommended: false,
            steps: [
                {
                    blockId: "array_remove",
                    params: {
                        path: "V.worn.under_lower.type",
                        item: "Portal",
                        label: "移除当前内裤的 Portal 传送特性",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.portalPanties.state", value: { mouth: null, anus: null, vagina: null }, label: "清空异空间通道状态" },
                            { path: "V.portalPanties.toPass", value: 0, label: "清零待结算时长" },
                            { path: "V.portalPanties.cooldown", value: 720, label: "重置冷却时间", valueLabel: "720 分钟" },
                        ],
                        summaryLabel: "关闭传送内裤通道并重置冷却",
                    },
                },
            ],
        },

        // ============================================================
        // 3. 森林商店特殊服装全套装与格威兰 (Forest Shop & Gwylan)
        // ============================================================
        {
            id: "yl_d03_forest_shop_unlock_all_special_clothes",
            domainId: DOMAIN_ID,
            title: "森林商店全 136 件特殊服装套装全解锁",
            description: "按 DoL 0.5.13.8 clothing-special.js 完整清单将全部 136 件特殊限定服饰设为满级解锁态 (unlocked=3)，同步解锁初遇与秘柜标记，满足「Curious Attire」与「Wicked Wardrobe」成就条件，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["森林商店", "特殊服装", "格威兰", "成就", "全解锁", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_var",
                    params: {
                        path: "V.specialClothes",
                        value: SPECIAL_CLOTHES_NAMES.map(name => ({ name, unlocked: 3 })),
                        label: "森林商店 136 件特殊服装",
                        valueLabel: "全 136 件完整解锁(unlocked=3)",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.forest_shop_intro", value: 1, label: "森林商店初遇完成" },
                        ],
                        summaryLabel: "完成森林商店初遇标记",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.gwylanSeen",
                        items: ["clothes_intro", "sexToys"],
                        label: "解锁格威兰服装介绍与秘密情趣柜",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: {
                        npc: "Gwylan",
                        stats: { init: 1 },
                        label: "确保格威兰角色档案已初始化",
                    },
                },
            ],
        },
        {
            id: "yl_d03_forest_shop_visit",
            domainId: DOMAIN_ID,
            title: "直达森林商店柜台（格威兰选购与特殊套装对话）",
            description: "通过剧情事件启动器直接进入森林杂货铺柜台，购买特殊套装、翻阅格威兰秘柜或领取日常跑腿委托（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["森林商店", "格威兰", "特殊服装", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:forest-shop",
                        mode: "live",
                        label: "森林杂货铺柜台",
                    },
                },
            ],
        },
        {
            id: "yl_d03_forest_shop_hunt_trial",
            domainId: DOMAIN_ID,
            title: "森林商店：格威兰×伊甸人偶寻钥试炼",
            description: "通过剧情事件启动器直接开启森林店铺专属人偶寻钥试炼（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["森林商店", "格威兰", "伊甸", "寻钥试炼", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:forest-shop-hunt-intro",
                        mode: "live",
                        label: "森林店铺人偶寻钥试炼",
                    },
                },
            ],
        },

        // ============================================================
        // 4. 购物中心全部子店铺与卧室家具布置
        // ============================================================
        {
            id: "yl_d03_shop_clothing_centre",
            domainId: DOMAIN_ID,
            title: "直达购物中心服装店（日间营业）",
            description: "将时间调至 12:00 日间营业时段并通过剧情事件启动器进入购物中心主服装店，支持试穿、分类选购与直发衣柜（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "服装店", "购物中心", "试穿", "高频"],
            recommended: true,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:clothing-shop",
                        mode: "live",
                        label: "购物中心服装店",
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_school_library",
            domainId: DOMAIN_ID,
            title: "直达校园图书馆服装店（校服与运动泳装）",
            description: "切至日间 12:00 并直接进入校园图书馆商店，选购各款校服、体育服与校园泳装（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "校园商店", "校服", "泳装"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "School Library Shop",
                        label: "校园图书馆服装店",
                        preSetup: { endCombat: true, location: "school" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_hairdressers",
            domainId: DOMAIN_ID,
            title: "直达购物中心理发店（剪发/染发/发胶）",
            description: "切至 12:00 日间营业并直达理发店，可剪发、烫染渐变发色与购买发胶（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "理发店", "发型", "染发", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Hairdressers",
                        label: "购物中心理发店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_cosmetics_store",
            domainId: DOMAIN_ID,
            title: "直达化妆品店（口红/眼影/美瞳/染发剂）",
            description: "切至 12:00 日间营业并直达化妆品店，选购全套彩妆、彩色美瞳与染发剂（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "化妆品店", "妆容", "美瞳", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Cosmetics Store",
                        label: "购物中心化妆品店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_tattoo_parlour",
            domainId: DOMAIN_ID,
            title: "直达纹身店（涂鸦转永久纹身与图案定制）",
            description: "切至 12:00 日间营业并直达购物中心纹身店，可将身体涂鸦转为永久纹身或选购专属图案（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "纹身店", "身体涂鸦", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Tattoo Parlour",
                        label: "购物中心纹身店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_furniture",
            domainId: DOMAIN_ID,
            title: "直达家具店（浏览家具目录与定制卧室布置）",
            description: "切至 12:00 日间营业并直达家具店，选购床具、衣柜、书桌、座椅与墙纸装饰（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "家具店", "家具", "卧室", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Furniture Shop",
                        label: "购物中心家具店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_tailor",
            domainId: DOMAIN_ID,
            title: "直达裁缝店（缝纫与衣物修补改造）",
            description: "切至 12:00 日间营业并直达购物中心裁缝店，进行衣物强化、尺寸调整或选购缝纫用品（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "裁缝店", "服装", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Tailor Shop",
                        label: "购物中心裁缝店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_pet",
            domainId: DOMAIN_ID,
            title: "直达宠物店（购物中心宠物用品与互动）",
            description: "切至 12:00 日间营业并直达购物中心宠物店，查看小动物与宠物项圈/周边商品（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "宠物店", "项圈", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Pet Shop",
                        label: "购物中心宠物店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_toy",
            domainId: DOMAIN_ID,
            title: "直达玩具店（毛绒玩偶与儿童玩具选购）",
            description: "切至 12:00 日间营业并直达购物中心玩具店，选购毛绒装饰与育儿玩具（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "玩具店", "玩偶", "购物中心"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Toy Shop",
                        label: "购物中心玩具店",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_shop_supermarket",
            domainId: DOMAIN_ID,
            title: "直达购物中心超市（日用品与生鲜食材）",
            description: "切至 12:00 日间营业并直达购物中心超市，选购日常补给与食材（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["商店", "超市", "购物中心", "补给"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Supermarket",
                        label: "购物中心超市",
                        preSetup: { endCombat: true, location: "shopping_centre" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_furniture_bedroom_deluxe",
            domainId: DOMAIN_ID,
            title: "卧室家具一键满配升级（豪华床/雕花衣柜/古董书桌）",
            description: "使用 DoL 0.5.13.8 furniture.js 核验家具 ID 将卧室升级为豪华单人床、雕花衣柜（同步扩容至 40 格）、古董书桌、蛋壳椅、大理石茶几、兔子多肉与画作，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["家具", "卧室", "衣柜扩容", "布置", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.furniture.bedroom.bed", value: { id: "singlebeddeluxe" }, label: "卧室床具", valueLabel: "豪华单人床" },
                            { path: "V.furniture.bedroom.wardrobe", value: { id: "carved" }, label: "卧室衣柜", valueLabel: "雕花衣柜" },
                            { path: "V.furniture.bedroom.desk", value: { id: "deskAntique" }, label: "卧室书桌", valueLabel: "古董书桌" },
                            { path: "V.furniture.bedroom.chair", value: { id: "egg" }, label: "卧室座椅", valueLabel: "蛋壳椅" },
                            { path: "V.furniture.bedroom.table", value: { id: "marbletable" }, label: "卧室茶几", valueLabel: "大理石桌" },
                            { path: "V.furniture.bedroom.windowsill", value: { id: "bunnySucculent" }, label: "窗台摆件", valueLabel: "兔子多肉" },
                            { path: "V.furniture.bedroom.decoration", value: { id: "painting" }, label: "房间装饰", valueLabel: "精美画作" },
                            { path: "V.wardrobe.space", value: 40, label: "卧室衣柜容量", valueLabel: "40 格" },
                        ],
                        summaryLabel: "卧室家具升级为满配豪华套装并同步衣柜容量至 40 格",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.furnitureLog",
                        items: ["singlebeddeluxe", "carved", "deskAntique", "egg", "marbletable", "bunnySucculent", "painting"],
                        label: "将满配家具登记至已购家具记录",
                    },
                },
            ],
        },

        // ============================================================
        // 5. 情趣商店、情趣玩具全背包与赠送假阳具
        // ============================================================
        {
            id: "yl_d03_adult_shop_unlock_and_progress",
            domainId: DOMAIN_ID,
            title: "情趣商店翻新满进度与开业解锁（双成就前置）",
            description: "将情趣商店翻新进度推满至 22、个人贡献推至 12 并解锁正式营业与店员资格，覆盖周五协助翻新提醒及「Opened Pandora's Box」「Opened Pandora's Cocks」双成就前置，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["情趣商店", "成人店", "成就", "悉尼", "西里斯", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.adultshopprogress", value: 22, label: "情趣店翻新进度", valueLabel: "22 (满级)" },
                            { path: "V.adultshopcontribution", value: 12, label: "情趣店个人贡献", valueLabel: "12 (满成就条件)" },
                            { path: "V.adultshopgrandopening", value: true, label: "盛大开业标记", valueLabel: "已就绪" },
                            { path: "V.adultshopunlocked", value: true, label: "情趣店正式解锁", valueLabel: "已解锁" },
                            { path: "V.adultshopintro", value: 1, label: "情趣店初遇完成" },
                            { path: "V.adultshopclerk", value: 1, label: "情趣店店员资格" },
                            { path: "V.adultshophelped", value: 0, label: "本周协助冷却归零" },
                        ],
                        summaryLabel: "情趣商店翻新满进度、正式解锁并满足双潘多拉成就前置",
                    },
                },
            ],
        },
        {
            id: "yl_d03_adult_shop_opening_event",
            domainId: DOMAIN_ID,
            title: "情趣商店：周五协助翻新与盛大开业剧情直达",
            description: "备妥满额翻新进度与贡献度后，通过剧情事件启动器直接体验情趣商店盛大开业剧情（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情趣商店", "开业", "悉尼", "西里斯", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.adultshopprogress", value: 22, label: "情趣店翻新进度" },
                            { path: "V.adultshopcontribution", value: 12, label: "情趣店个人贡献" },
                            { path: "V.adultshopgrandopening", value: true, label: "盛大开业标记" },
                        ],
                        summaryLabel: "备妥情趣店盛大开业前置条件",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:adult-shop-opening",
                        mode: "live",
                        label: "情趣商店盛大开业",
                    },
                },
            ],
        },
        {
            id: "yl_d03_adult_shop_visit",
            domainId: DOMAIN_ID,
            title: "直达情趣商店大厅（成人用品/制服/店员打工）",
            description: "解锁情趣商店并将时间调至 17:00 营业时段后直接进入麋鹿街情趣商店大厅（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情趣商店", "成人店", "商店", "场景直达"],
            recommended: false,
            steps: [
                { blockId: "time_set_clock", params: { hour: 17, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.adultshopunlocked", value: true, label: "情趣店正式解锁" },
                            { path: "V.adultshopintro", value: 1, label: "情趣店初遇完成" },
                        ],
                        summaryLabel: "确保情趣店处于解锁营业状态",
                    },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Adult Shop",
                        label: "情趣商店大厅",
                        preSetup: { endCombat: true, location: "adult_shop" },
                    },
                },
            ],
        },
        {
            id: "yl_d03_sextoys_unlock_all",
            domainId: DOMAIN_ID,
            title: "解锁全套 22 种情趣玩具背包（成人店 + 森林秘柜）",
            description: "严格遵循 DoL 0.5.13.8 sexShopMenu.js 对象结构写入全部 22 种情趣玩具（含各尺寸假阳具、穿戴式假阳具、野兽/幻想系列、润滑剂、春药与吸奶器），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["情趣玩具", "背包", "假阳具", "润滑剂", "森林秘柜", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_var",
                    params: {
                        path: "V.player.inventory.sextoys",
                        value: buildCanonicalSextoysInventory(),
                        label: "全套情趣玩具背包",
                        valueLabel: "全部 22 种已解锁",
                    },
                },
            ],
        },
        {
            id: "yl_d03_sextoys_open_inventory",
            domainId: DOMAIN_ID,
            title: "打开情趣玩具背包管理界面",
            description: "设定返回路径为卧室并直接进入情趣玩具背包界面，穿戴或携带各类玩具与黄金贞操带（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["情趣玩具", "背包", "穿戴", "场景直达"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Sextoys Inventory",
                        label: "情趣玩具背包",
                        preSetup: {
                            endCombat: true,
                            vars: { "V.sextoyInvReturnLink": "Bedroom" },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d03_strapon_gift_pack_for_lis",
            domainId: DOMAIN_ID,
            title: "为 6 位攻略角色备妥穿戴式假阳具礼物",
            description: "按 sexShopMenu.js 赠礼结构为悉尼、罗宾、艾利克斯、伊甸、凯拉尔与格威兰各备妥 1 份待赠穿戴式假阳具 (gift_state=\"held\")，见面即可触发赠送剧情，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["假阳具", "赠礼", "情趣玩具", "攻略角色"],
            recommended: false,
            steps: [
                { blockId: "set_npc_flags", params: { npc: "Sydney", stats: makeStraponGiftStats(), label: "为悉尼备妥假阳具礼物" } },
                { blockId: "set_npc_flags", params: { npc: "Robin", stats: makeStraponGiftStats(), label: "为罗宾备妥假阳具礼物" } },
                { blockId: "set_npc_flags", params: { npc: "Alex", stats: makeStraponGiftStats(), label: "为艾利克斯备妥假阳具礼物" } },
                { blockId: "set_npc_flags", params: { npc: "Eden", stats: makeStraponGiftStats(), label: "为伊甸备妥假阳具礼物" } },
                { blockId: "set_npc_flags", params: { npc: "Kylar", stats: makeStraponGiftStats(), label: "为凯拉尔备妥假阳具礼物" } },
                { blockId: "set_npc_flags", params: { npc: "Gwylan", stats: makeStraponGiftStats(), label: "为格威兰备妥假阳具礼物" } },
            ],
        },

        // ============================================================
        // 6. 外观体型、敏感度、身材焦虑、发型妆容、晒黑雀斑、涂鸦与镜子
        // ============================================================
        {
            id: "yl_d03_appearance_body_proportions",
            domainId: DOMAIN_ID,
            title: "身材尺寸（胸/臀/阴茎/睾丸）、体型与面容仪态调节",
            description: "集中调整胸围、臀围、阴茎与睾丸尺寸、身高体型、体格上限及面容风格；复制为自定义言灵即可自由微调每一项数值，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["外观", "身材", "体型", "尺寸", "面容"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.player.breastsize", value: 4, label: "胸部尺寸 (0-12)" },
                            { path: "V.player.bottomsize", value: 4, label: "臀部尺寸 (0-8)" },
                            { path: "V.player.penissize", value: 2, label: "阴茎尺寸 (0-6)" },
                            { path: "V.ballssize", value: 2, label: "睾丸尺寸 (0-6)" },
                            { path: "V.bodysize", value: 2, label: "体型大小 (0极小-3高大)" },
                            { path: "V.physiquesize", value: 12000, label: "体格上限" },
                            { path: "V.player.bodyshape", value: "classic", label: "身材线条" },
                            { path: "V.facestyle", value: "default", label: "面容风格" },
                            { path: "V.facevariant", value: "default", label: "面容变体" },
                            { path: "V.dontHide", value: false, label: "允许默认遮掩表现" },
                        ],
                        summaryLabel: "调整身材尺寸、体型、体格上限与面容仪态",
                    },
                },
            ],
        },
        {
            id: "yl_d03_appearance_sensitivity",
            domainId: DOMAIN_ID,
            title: "全身四大部位敏感度设定（口/胸/私处/臀）",
            description: "统一将口腔、胸部、生殖器与臀部敏感度设为 3（范围 1-4，可复制为自定义言灵按需调低或拉满），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["外观", "敏感度", "身体", "属性"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.mouthsensitivity", value: 3, label: "口腔敏感度 (1-4)" },
                            { path: "V.breastsensitivity", value: 3, label: "胸部敏感度 (1-4)" },
                            { path: "V.genitalsensitivity", value: 3, label: "私处敏感度 (1-4)" },
                            { path: "V.bottomsensitivity", value: 3, label: "臀部敏感度 (1-4)" },
                        ],
                        summaryLabel: "设定全身四大部位敏感度为 3",
                    },
                },
            ],
        },
        {
            id: "yl_d03_appearance_clear_insecurity",
            domainId: DOMAIN_ID,
            title: "一键清零全部五项身材焦虑",
            description: "清空过小/过大胸臀、阴茎尺寸及孕肚相关的全部 5 项身材焦虑数值，恢复自信状态，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["外观", "身材焦虑", "心理", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.insecurity_penis_small", value: 0, label: "阴茎偏小焦虑" },
                            { path: "V.insecurity_penis_big", value: 0, label: "阴茎偏大焦虑" },
                            { path: "V.insecurity_breasts_small", value: 0, label: "胸部偏小焦虑" },
                            { path: "V.insecurity_breasts_big", value: 0, label: "胸部偏大焦虑" },
                            { path: "V.insecurity_pregnancy", value: 0, label: "孕肚外观焦虑" },
                        ],
                        summaryLabel: "清零全部五项身材焦虑",
                    },
                },
            ],
        },
        {
            id: "yl_d03_appearance_hair_eyes_makeup_pubic",
            domainId: DOMAIN_ID,
            title: "发型发长、瞳色、妆容与阴毛仪容一键打理",
            description: "将发长与刘海调至飘逸造型、修复花妆并整理阴毛修剪状态（同时可复制自定义发色与左右瞳色），支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["外观", "发型", "发长", "瞳色", "妆容", "阴毛"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.hairlength", value: 500, label: "头发长度 (0-1000)" },
                            { path: "V.fringelength", value: 200, label: "刘海长度 (0-1000)" },
                            { path: "V.hairColourStyle", value: "simple", label: "头发染色模式" },
                            { path: "V.hairFringeColourStyle", value: "simple", label: "刘海染色模式" },
                            { path: "V.leftEyeColour", value: "blue", label: "左眼瞳色" },
                            { path: "V.rightEyeColour", value: "blue", label: "右眼瞳色" },
                            { path: "V.makeup.mascara_running", value: 0, label: "清除睫毛膏花妆" },
                            { path: "V.pblevel", value: 0, label: "阴毛浓密等级" },
                            { path: "V.pbgrowth", value: 0, label: "阴毛生长进度" },
                            { path: "V.pblevelballs", value: 0, label: "阴囊毛发等级" },
                            { path: "V.pbgrowthballs", value: 0, label: "阴囊毛发生长" },
                            { path: "V.pbstrip", value: 0, label: "阴毛修剪样式" },
                        ],
                        summaryLabel: "打理发型发长、瞳色、妆容与阴毛仪容",
                    },
                },
            ],
        },
        {
            id: "yl_d03_tanning_sunscreen_and_freckles",
            domainId: DOMAIN_ID,
            title: "日光浴晒黑加速、防晒霜补给与雀斑设置",
            description: "开启晒痕图层显示、将晒黑难度调为 5 倍极速、拉满单次晒黑加成并补满防晒霜用量（助力达成「50 Shades of Tan」成就），同步整理面部与身体雀斑，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["晒黑", "晒痕", "防晒霜", "雀斑", "成就", "外观"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.options.tanLines", value: true, label: "开启衣物晒痕图层" },
                            { path: "V.settings.tanningDifficulty", value: 0, label: "晒黑难度", valueLabel: "0 (5倍速)" },
                            { path: "V.player.skin.tanningBonus", value: 1, label: "本次日光浴加成", valueLabel: "满值(1)" },
                            { path: "V.player.skin.sunscreen.usesLeft", value: 10, label: "防晒霜剩余次数", valueLabel: "10 次" },
                            { path: "V.player.skin.sunscreen.autoApply", value: false, label: "关闭自动涂防晒" },
                            { path: "V.player.skin.faceFreckles", value: false, label: "面部雀斑", valueLabel: "关闭" },
                            { path: "V.player.skin.bodyFreckles", value: "none", label: "身体雀斑", valueLabel: "无" },
                        ],
                        summaryLabel: "配置极速晒黑、晒痕图层、防晒霜补给与雀斑状态",
                    },
                },
            ],
        },
        {
            id: "yl_d03_beach_tanning_scene",
            domainId: DOMAIN_ID,
            title: "直达海滩日光浴（晒黑与 5 层晒痕挑战）",
            description: "将天气切换为晴朗午后 13:00、开启极速晒痕模式并通过剧情事件启动器直接进入海滩日光浴场景（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["晒黑", "日光浴", "海滩", "成就", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 13, minute: 0, weather: "clear", label: "设为晴朗午后 13:00" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.options.tanLines", value: true, label: "开启晒痕图层" },
                            { path: "V.settings.tanningDifficulty", value: 0, label: "极速晒黑难度" },
                            { path: "V.player.skin.tanningBonus", value: 1, label: "拉满晒黑加成" },
                        ],
                        summaryLabel: "备妥海滩晒黑与 5 层晒痕环境",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:tanning",
                        mode: "live",
                        label: "海滩日光浴",
                    },
                },
            ],
        },
        {
            id: "yl_d03_bodywriting_clear_all",
            domainId: DOMAIN_ID,
            title: "一键清洗全身 12 处身体涂鸦与纹身",
            description: "将全身体表 12 个标准部位（额头/脸颊/肩/胸/背/臀/下腹/大腿）的涂鸦与纹身全部安全清空，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["身体涂鸦", "纹身", "清洗", "外观", "高频"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildAllBodywritingClearAssignments(),
                        summaryLabel: "清空全身 12 处身体涂鸦与纹身",
                    },
                },
            ],
        },
        {
            id: "yl_d03_bodywriting_billboard_and_canvas",
            domainId: DOMAIN_ID,
            title: "全身彩绘与「Billboard / A Living Canvas」成就前置",
            description: "严格按 bodywriting-objects.twee 结构在胸部写入揽客涂鸦并在其余 9 处关键部位绘上独角兽彩绘，满足「A Living Canvas」与「Billboard」双成就条件，随时可清洗或单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["身体涂鸦", "纹身", "成就", "Billboard", "活体画布"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: buildLivingCanvasAssignments(),
                        summaryLabel: "绘妥胸部广告涂鸦与全身 10 处彩绘（双成就前置）",
                    },
                },
            ],
        },
        {
            id: "yl_d03_mirror_quick_open",
            domainId: DOMAIN_ID,
            title: "直达卧室镜子（外貌检视/妆容/美瞳/自绘涂鸦）",
            description: "直接进入卧室镜子界面，查看当前外貌评价、整理发型、佩戴美瞳、化妆或自行绘制身体涂鸦（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["镜子", "外观", "妆容", "发型", "场景直达"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Mirror",
                        label: "卧室镜子",
                        preSetup: { endCombat: true, location: "home" },
                    },
                },
            ],
        },

        // ============================================================
        // 7. 贞操带、项圈、捆绑与街头束缚限制装备
        // ============================================================
        {
            id: "yl_d03_restraints_unbind_all",
            domainId: DOMAIN_ID,
            title: "一键解除贞操带、项圈诅咒与全身捆绑脚镣",
            description: "安全解锁贞操带/贞操笼（按标准 naked 槽位复原），同步松开双臂/双腿/头部捆绑并解除项圈、眼罩与脚镣的诅咒锁定，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["限制装备", "贞操带", "解绑", "项圈", "脚镣", "高频"],
            recommended: true,
            steps: [
                { blockId: "trait_chastity_unlock", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.leftarm", value: 0, label: "左臂解绑" },
                            { path: "V.rightarm", value: 0, label: "右臂解绑" },
                            { path: "V.leftboundcarry", value: 0, label: "左臂持续捆绑标记清零" },
                            { path: "V.rightboundcarry", value: 0, label: "右臂持续捆绑标记清零" },
                            { path: "V.leftleg", value: 0, label: "左腿解绑" },
                            { path: "V.rightleg", value: 0, label: "右腿解绑" },
                            { path: "V.feetuse", value: 0, label: "双足束缚解除" },
                            { path: "V.head", value: 0, label: "头部束缚解除" },
                            { path: "V.worn.neck.cursed", value: 0, label: "解除项圈诅咒锁" },
                            { path: "V.worn.face.cursed", value: 0, label: "解除眼罩/口球诅咒锁" },
                            { path: "V.worn.feet.cursed", value: 0, label: "解除脚镣诅咒锁" },
                        ],
                        summaryLabel: "全面解除全身捆绑与项圈/面部/脚镣诅咒锁定",
                    },
                },
            ],
        },
        {
            id: "yl_d03_chastity_weaken_integrity",
            domainId: DOMAIN_ID,
            title: "削弱贞操带耐久度并解除诅咒锁",
            description: "仅安全削减当前穿戴贞操装备耐久度 100 点（下限保留 1 点不破坏对象结构）并清除其诅咒锁，方便破锁剧情或更换，支持单步撤销。",
            kind: "action",
            executionKind: "instant",
            tags: ["限制装备", "贞操带", "耐久", "调试"],
            recommended: false,
            steps: [
                { blockId: "adjust_var", params: { path: "V.worn.genitals.integrity", delta: -100, min: 1, label: "贞操装备耐久" } },
                { blockId: "set_var", params: { path: "V.worn.genitals.cursed", value: 0, label: "贞操装备诅咒锁", valueLabel: "解除(0)" } },
            ],
        },
        {
            id: "yl_d03_temple_chastity_service_scene",
            domainId: DOMAIN_ID,
            title: "限制装备：神殿安全量身佩戴贞操带/贞操笼",
            description: "通过剧情事件启动器进入神殿贞洁服务场景，按 DoL 原生装备逻辑安全佩戴贞操带、男性贞操笼或肛门护盾（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["限制装备", "贞操带", "贞操笼", "神殿", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:chastity:passage:temple-chastity",
                        mode: "live",
                        label: "神殿贞洁与贞操带服务",
                    },
                },
            ],
        },
        {
            id: "yl_d03_gwylan_chastity_removal_scene",
            domainId: DOMAIN_ID,
            title: "限制装备：请森林商店格威兰摘除贞操带",
            description: "通过剧情事件启动器直接前往森林商店请格威兰协助撬开或溶解贞操带（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["限制装备", "贞操带", "格威兰", "森林商店", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:chastity:passage:gwylan-chastity-removal",
                        mode: "live",
                        label: "格威兰摘除贞操带",
                    },
                },
            ],
        },
        {
            id: "yl_d03_restraints_bind_arms_legs",
            domainId: DOMAIN_ID,
            title: "施加双臂与双腿绳索束缚态（街头束缚测试）",
            description: "按 base-system/widgets.twee 原生束缚状态将双臂、双腿与双足设为 bound，用于体验街头束缚玩法，随时可单步撤销或一键解绑。",
            kind: "action",
            executionKind: "instant",
            tags: ["限制装备", "捆绑", "街头束缚", "调试"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.leftarm", value: "bound", label: "左臂捆绑态" },
                            { path: "V.rightarm", value: "bound", label: "右臂捆绑态" },
                            { path: "V.leftboundcarry", value: 1, label: "左臂跨场景维持捆绑" },
                            { path: "V.rightboundcarry", value: 1, label: "右臂跨场景维持捆绑" },
                            { path: "V.leftleg", value: "bound", label: "左腿捆绑态" },
                            { path: "V.rightleg", value: "bound", label: "右腿捆绑态" },
                            { path: "V.feetuse", value: "bound", label: "双足束缚态" },
                        ],
                        summaryLabel: "施加双臂与双腿绳索束缚态",
                    },
                },
            ],
        },
        {
            id: "yl_d03_street_bondage_encounter",
            domainId: DOMAIN_ID,
            title: "街头束缚态专属遭遇（池内点播摄影师事件）",
            description: "通过剧情事件启动器以池内点播方式直接触发街头束缚态专属摄影师遭遇事件（触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["限制装备", "街头束缚", "池内点播", "事件入口"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:eventsstreet:exposedbondagephotographer",
                        mode: "live",
                        label: "街头束缚态摄影师遭遇",
                    },
                },
            ],
        },

        // ============================================================
        // 8. 状态监控 (State Watchers)
        // ============================================================
        {
            id: "yl_d03_watcher_clothing_wetness",
            domainId: DOMAIN_ID,
            title: "全身衣物最高湿度监控",
            description: "钉选至左侧状态栏实时查看当前最湿部位衣物湿度，提前预警湿身透视风险。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "服装", "湿度", "湿透"],
            recommended: false,
            metric: { metricId: "clothing_wetness_max", params: {} },
        },
        {
            id: "yl_d03_watcher_clothing_integrity",
            domainId: DOMAIN_ID,
            title: "穿戴衣物最低耐久监控",
            description: "实时扫描全身已穿戴非裸露衣物的最低耐久值，避免关键时刻衣物撕裂走光。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "服装", "耐久", "破损"],
            recommended: false,
            metric: { metricId: "clothing_integrity_min", params: {} },
        },
        {
            id: "yl_d03_watcher_portal_panties_cooldown",
            domainId: DOMAIN_ID,
            title: "传送内裤冷却时间监控",
            description: "实时读取 V.portalPanties.cooldown 剩余分钟数，精准掌握下一次传送内裤触发时机。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "传送内裤", "Portal", "冷却"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.portalPanties.cooldown" } },
        },
        {
            id: "yl_d03_watcher_gwylan_love",
            domainId: DOMAIN_ID,
            title: "格威兰（森林商店）好感度监控",
            description: "钉选在状态栏随时关注森林商店店主格威兰的好感度，便于推进特殊服装解锁与秘柜对话。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "格威兰", "森林商店", "好感"],
            recommended: false,
            metric: { metricId: "npc_stat", params: { npc: "Gwylan", stat: "love" } },
        },
        {
            id: "yl_d03_watcher_furniture_owned",
            domainId: DOMAIN_ID,
            title: "已购家具收藏数量监控",
            description: "实时监控已解锁/购入的卧室家具总数（V.furnitureLog 长度）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "家具", "卧室", "收藏"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.furnitureLog" } },
        },
        {
            id: "yl_d03_watcher_adult_shop_progress",
            domainId: DOMAIN_ID,
            title: "情趣商店翻新进度监控",
            description: "实时追踪麋鹿街情趣商店翻新进度（0-22，满 22 即可触发盛大开业与正式营业）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "情趣商店", "翻新进度", "悉尼"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.adultshopprogress" } },
        },
        {
            id: "yl_d03_watcher_lube_stock",
            domainId: DOMAIN_ID,
            title: "随身润滑剂与情趣道具存量监控",
            description: "实时监控情趣玩具背包中的随身润滑剂可用次数，方便及时补货。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "情趣玩具", "润滑剂", "背包"],
            recommended: false,
            metric: { metricId: "lube", params: {} },
        },
        {
            id: "yl_d03_watcher_allure",
            domainId: DOMAIN_ID,
            title: "魅力值（Allure）与外观路人评价监控",
            description: "实时观察受服装、妆容、晒痕、容貌与体型共同影响的魅力值（Allure），掌控路人关注与搭讪阈值。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "外观", "魅力", "路人评价"],
            recommended: false,
            metric: { metricId: "allure", params: {} },
        },

        // ============================================================
        // 9. 自动守护 (Auto-Guards)
        // ============================================================
        {
            id: "yl_d03_guard_auto_dry_and_repair",
            domainId: DOMAIN_ID,
            title: "衣物湿透或破损自动烘干修复守护",
            description: "每次过场监测：当全身最高湿度 >= 100 或穿戴衣物最低耐久 <= 40 时自动烘干全身衣物并修复耐久（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "服装", "烘干", "修衣", "高频"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "clothing_wetness_max", params: {}, op: ">=", value: 100 },
                { metricId: "clothing_integrity_min", params: {}, op: "<=", value: 40 },
            ],
            steps: [
                { blockId: "clothing_dry_all", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.overupperwet", value: 0, label: "外套上衣湿度" },
                            { path: "V.overlowerwet", value: 0, label: "外套下装湿度" },
                            { path: "V.overupperwetstage", value: 0, label: "外套上衣湿透阶段" },
                            { path: "V.overlowerwetstage", value: 0, label: "外套下装湿透阶段" },
                        ],
                        summaryLabel: "烘干外套上下装",
                    },
                },
                { blockId: "clothing_repair_worn", params: { slot: "all" } },
            ],
        },
        {
            id: "yl_d03_guard_clear_body_insecurity",
            domainId: DOMAIN_ID,
            title: "身材焦虑自动清零守护",
            description: "每次过场监测：当任意身材焦虑项达到 200 以上时自动清零全部五项身材焦虑，保持稳定心态（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "外观", "身材焦虑", "心理"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.insecurity_breasts_small" }, op: ">=", value: 200 },
                { metricId: "custom_path", params: { path: "V.insecurity_breasts_big" }, op: ">=", value: 200 },
                { metricId: "custom_path", params: { path: "V.insecurity_penis_small" }, op: ">=", value: 200 },
                { metricId: "custom_path", params: { path: "V.insecurity_penis_big" }, op: ">=", value: 200 },
                { metricId: "custom_path", params: { path: "V.insecurity_pregnancy" }, op: ">=", value: 200 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.insecurity_penis_small", value: 0, label: "阴茎偏小焦虑" },
                            { path: "V.insecurity_penis_big", value: 0, label: "阴茎偏大焦虑" },
                            { path: "V.insecurity_breasts_small", value: 0, label: "胸部偏小焦虑" },
                            { path: "V.insecurity_breasts_big", value: 0, label: "胸部偏大焦虑" },
                            { path: "V.insecurity_pregnancy", value: 0, label: "孕肚外观焦虑" },
                        ],
                        summaryLabel: "自动清零全部五项身材焦虑",
                    },
                },
            ],
        },
        {
            id: "yl_d03_guard_auto_unbind_and_unlock_chastity",
            domainId: DOMAIN_ID,
            title: "遭捆绑时自动松绑与贞操解锁守护",
            description: "每次过场监测：当左臂或双足进入 bound 捆绑态时自动松绑全身绳索、解除项圈/面部/脚镣诅咒并解锁贞操带（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "限制装备", "解绑", "贞操带", "高频"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.leftarm" }, op: "=", value: "bound" },
                { metricId: "custom_path", params: { path: "V.feetuse" }, op: "=", value: "bound" },
            ],
            steps: [
                { blockId: "trait_chastity_unlock", params: {} },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.leftarm", value: 0, label: "左臂解绑" },
                            { path: "V.rightarm", value: 0, label: "右臂解绑" },
                            { path: "V.leftboundcarry", value: 0, label: "左臂捆绑标记清零" },
                            { path: "V.rightboundcarry", value: 0, label: "右臂捆绑标记清零" },
                            { path: "V.leftleg", value: 0, label: "左腿解绑" },
                            { path: "V.rightleg", value: 0, label: "右腿解绑" },
                            { path: "V.feetuse", value: 0, label: "双足束缚解除" },
                            { path: "V.head", value: 0, label: "头部束缚解除" },
                            { path: "V.worn.neck.cursed", value: 0, label: "解除项圈诅咒锁" },
                            { path: "V.worn.face.cursed", value: 0, label: "解除面部诅咒锁" },
                            { path: "V.worn.feet.cursed", value: 0, label: "解除脚镣诅咒锁" },
                        ],
                        summaryLabel: "自动解除全身束缚与诅咒锁定",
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
