/**
 * Deep Gameplay Presets — Domain D06:
 * 种植、厨房与篝火烹饪、垂钓图鉴与农牧经营
 *
 * All variable paths, seed keys (28), recipe keys (84), foodstuff catalog keys (170),
 * supermarket keys (23), fishing bait keys (29), fish species & max sizes (16),
 * 5 garden plot schemas, 16 farm upgrades, passages, and Story Catalog eventIds
 * are verified verbatim against Degrees of Lewdity 0.5.13.8 source.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    if (typeof module === "object" && module.exports) {
        module.exports = api;
    }
    if (typeof window !== "undefined") {
        mountToHost(root, api);
    }

    function mountToHost(target, mod) {
        const tryMount = () => {
            const presetsApi = target?.setup?.CEYanlingPresets;
            if (!presetsApi || typeof presetsApi.registerDomain !== "function") return false;
            presetsApi.registerDomain(mod.domainId, mod.presets);
            return true;
        };
        if (tryMount()) return true;
        if (target?.document && typeof target?.jQuery === "function") {
            const ns = ".CEYanlingPresets_D06";
            const retry = () => {
                if (!tryMount()) return;
                target.jQuery(target.document).off(":storyready" + ns, retry);
            };
            target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        }
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D06";

    // Canonical 28 DoL 0.5.13.8 plantable seeds (04-Variables/foodstuff.js where tending.has_seeds === true)
    const ALL_SEED_KEYS = Object.freeze([
        "broccoli",
        "cabbage",
        "carnation",
        "cauliflower",
        "chilli_pepper",
        "daisy",
        "garlic_bulb",
        "lily",
        "lotus",
        "onion",
        "orchid",
        "pepper",
        "pink_rose",
        "plumeria",
        "poppy",
        "potato",
        "pumpkin",
        "red_rose",
        "rice",
        "spinach",
        "strange_flower",
        "sunflower",
        "tomato",
        "tulip",
        "turnip",
        "wheat",
        "white_rose",
        "wild_carrot",
    ]);

    // Canonical 84 DoL 0.5.13.8 cookable recipes (04-Variables/foodstuff.js where recipe.ingredients.length >= 1)
    const ALL_RECIPE_KEYS = Object.freeze([
        "apple_crumble",
        "apple_strudel",
        "arancini",
        "bakewell_tart",
        "banana_bread",
        "bangers_and_mash",
        "beef_wellington",
        "belgian_bun",
        "bread",
        "brownie",
        "butter",
        "carbonara",
        "carrot_cake",
        "cauliflower_cheese",
        "cheese",
        "cheese_and_crackers",
        "cheese_topped_trout",
        "cheeseburger",
        "chelsea_bun",
        "chicken_tikka_masala",
        "chicken_vindaloo",
        "chilli_con_carne",
        "chips",
        "choc_chip_cookie",
        "chocolate",
        "clam_chowder",
        "creme_brulee",
        "crumpet",
        "fish_and_chips",
        "flapjack",
        "flour",
        "full_english_breakfast",
        "ghostbrew",
        "hamburger",
        "honey",
        "honeyed_pork",
        "jam",
        "jammie_dodger",
        "kedgeree",
        "lasagne",
        "lemon_meringue_pie",
        "lemonade",
        "linguine",
        "macaroni_cheese",
        "melting_moment",
        "mince_pie",
        "naan_bread",
        "omelette",
        "onion_bhaji",
        "orange_juice",
        "pasta",
        "pastry",
        "peach_panzanella",
        "pizza",
        "plum_pudding",
        "poached_pear",
        "porridge",
        "potato_pancake",
        "prawn_bisque",
        "pumpkin_drink",
        "pumpkin_pie",
        "quiche",
        "rich_biscuit",
        "roast_dinner",
        "salad",
        "salmon_wellington",
        "samosa",
        "sausage_roll",
        "scone",
        "shortbread",
        "souffle",
        "spaghetti_bolognese",
        "sponge_cake",
        "steak",
        "sticky_toffee_pudding",
        "stuffed_pumpkin",
        "stuffing",
        "sweet_and_sour_chicken",
        "swiss_roll",
        "tart",
        "turnip_soup",
        "valentines_chocolate",
        "wolfbrew",
        "yorkshire_pudding",
    ]);

    // Canonical 170 DoL 0.5.13.8 setup.foodstuff keys (04-Variables/foodstuff.js)
    const ALL_FOODSTUFF_KEYS = Object.freeze([
        "apple",
        "apple_crumble",
        "apple_strudel",
        "arancini",
        "baby_bottle_of_breast_milk",
        "bacon",
        "bait_worm",
        "baitfish",
        "bakewell_tart",
        "banana",
        "banana_bread",
        "bangers_and_mash",
        "bass",
        "beef",
        "beef_wellington",
        "belgian_bun",
        "bird_egg",
        "blackberry",
        "blood_lemon",
        "bottle_of_breast_milk",
        "bottle_of_milk",
        "bottle_of_semen",
        "bread",
        "broccoli",
        "brownie",
        "butter",
        "cabbage",
        "carbonara",
        "carnation",
        "carrot_cake",
        "cauliflower",
        "cauliflower_cheese",
        "cheese",
        "cheese_and_crackers",
        "cheese_topped_trout",
        "cheeseburger",
        "chelsea_bun",
        "cherry",
        "chicken",
        "chicken_egg",
        "chicken_tikka_masala",
        "chicken_vindaloo",
        "chilli_con_carne",
        "chilli_pepper",
        "chips",
        "choc_chip_cookie",
        "chocolate",
        "chub",
        "clam",
        "clam_chowder",
        "cocoa_powder",
        "cod",
        "cream",
        "creme_brulee",
        "crumpet",
        "daisy",
        "date",
        "eel",
        "fish_and_chips",
        "flapjack",
        "flounder",
        "flour",
        "full_english_breakfast",
        "garlic_bulb",
        "ghostbrew",
        "ghostshroom",
        "grayling",
        "haddock",
        "hamburger",
        "herring",
        "honey",
        "honeyed_pork",
        "jam",
        "jammie_dodger",
        "kedgeree",
        "lasagne",
        "lemon",
        "lemon_meringue_pie",
        "lemonade",
        "lily",
        "lime",
        "linguine",
        "lotus",
        "macaroni_cheese",
        "mackerel",
        "melting_moment",
        "mince_pie",
        "mushroom",
        "naan_bread",
        "oats",
        "omelette",
        "onion",
        "onion_bhaji",
        "orange",
        "orange_juice",
        "orchid",
        "oyster_pearl",
        "pasta",
        "pastry",
        "peach",
        "peach_panzanella",
        "pear",
        "pepper",
        "perch",
        "pike",
        "pink_rose",
        "pizza",
        "plum",
        "plum_pudding",
        "plumeria",
        "poached_pear",
        "poppy",
        "pork",
        "porridge",
        "potato",
        "potato_pancake",
        "prawn",
        "prawn_bisque",
        "pumpkin",
        "pumpkin_drink",
        "pumpkin_pie",
        "pumpkin_spice",
        "quiche",
        "red_rose",
        "red_wine",
        "rice",
        "rich_biscuit",
        "roach",
        "roast_dinner",
        "salad",
        "salmon",
        "salmon_wellington",
        "salt",
        "samosa",
        "sausage",
        "sausage_roll",
        "scone",
        "shortbread",
        "souffle",
        "spaghetti_bolognese",
        "spinach",
        "sponge_cake",
        "steak",
        "sticky_toffee_pudding",
        "strange_flower",
        "strawberry",
        "stuffed_pumpkin",
        "stuffing",
        "sugar",
        "sunflower",
        "sweet_and_sour_chicken",
        "swiss_roll",
        "tart",
        "tomato",
        "trout",
        "truffle",
        "tulip",
        "turnip",
        "turnip_soup",
        "valentines_chocolate",
        "vegetable_oil",
        "wheat",
        "white_rose",
        "white_wine",
        "whiting",
        "wild_carrot",
        "wild_honeycomb",
        "wolfbrew",
        "wolfshroom",
        "yorkshire_pudding",
    ]);

    // Canonical 23 supermarket ingredients (04-Variables/foodstuff.js shop.available_in includes "supermarket")
    const SUPERMARKET_KEYS = Object.freeze([
        "bacon",
        "banana",
        "beef",
        "cherry",
        "chicken",
        "clam",
        "cocoa_powder",
        "date",
        "haddock",
        "lime",
        "oats",
        "orange",
        "pork",
        "prawn",
        "pumpkin_spice",
        "red_wine",
        "salmon",
        "salt",
        "sausage",
        "sugar",
        "trout",
        "vegetable_oil",
        "white_wine",
    ]);

    // Canonical 29 fishing baits (04-Variables/foodstuff.js where is_fishing_bait === true)
    const ALL_FISHING_BAIT_KEYS = Object.freeze([
        "apple",
        "bacon",
        "bait_worm",
        "baitfish",
        "banana",
        "banana_bread",
        "beef",
        "blackberry",
        "blood_lemon",
        "bread",
        "cherry",
        "chicken",
        "chilli_pepper",
        "date",
        "garlic_bulb",
        "lemon",
        "lime",
        "onion",
        "orange",
        "peach",
        "pear",
        "pepper",
        "plum",
        "pork",
        "potato",
        "prawn",
        "sausage",
        "strawberry",
        "wild_carrot",
    ]);

    // Canonical 5 DoL 0.5.13.8 fishing locations (special-fishing/fishing.js)
    const ALL_FISHING_LOCATIONS = Object.freeze([
        "fishingPier",
        "fishingBeach",
        "fishingCoastPath",
        "fishingForestLake",
        "fishingMoor",
    ]);

    // Canonical 16 DoL 0.5.13.8 fish entries (15 species + baitfish, exact maxSize & habitats from fish-config.js)
    const ALL_FISH_SPECS = Object.freeze([
        Object.freeze({ key: "haddock", maxSize: 90, foundIn: ["fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "salmon", maxSize: 120, foundIn: ["fishingPier", "fishingCoastPath", "fishingForestLake"] }),
        Object.freeze({ key: "trout", maxSize: 80, foundIn: ["fishingForestLake", "fishingMoor"] }),
        Object.freeze({ key: "herring", maxSize: 45, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "whiting", maxSize: 60, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "mackerel", maxSize: 50, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "flounder", maxSize: 60, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "bass", maxSize: 95, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "roach", maxSize: 45, foundIn: ["fishingForestLake", "fishingMoor"] }),
        Object.freeze({ key: "perch", maxSize: 60, foundIn: ["fishingForestLake", "fishingMoor"] }),
        Object.freeze({ key: "chub", maxSize: 80, foundIn: ["fishingForestLake", "fishingMoor"] }),
        Object.freeze({ key: "grayling", maxSize: 60, foundIn: ["fishingForestLake"] }),
        Object.freeze({ key: "cod", maxSize: 140, foundIn: ["fishingBeach", "fishingPier", "fishingCoastPath"] }),
        Object.freeze({ key: "pike", maxSize: 130, foundIn: ["fishingForestLake"] }),
        Object.freeze({ key: "eel", maxSize: 120, foundIn: ["fishingMoor"] }),
        Object.freeze({ key: "baitfish", maxSize: 14, foundIn: ["fishingForestLake", "fishingBeach"] }),
    ]);

    // Cookable fish + eel eligible for Bait Shop daily bounty (special-fishing/fishing.js baitShopRequestFish)
    const BOUNTY_FISH_KEYS = Object.freeze([
        "haddock",
        "salmon",
        "trout",
        "bass",
        "perch",
        "cod",
        "pike",
        "eel",
    ]);

    function makeMaturePlot(plant, bed, size, quality = 4) {
        return {
            plant,
            stage: 5,
            days: 14,
            water: 1,
            till: 1,
            bed,
            quality,
            size,
        };
    }

    function buildNineMatureFarmPlots() {
        const crops = [
            "sunflower",
            "strange_flower",
            "orchid",
            "pumpkin",
            "red_rose",
            "wild_carrot",
            "potato",
            "wheat",
            "rice",
        ];
        return crops.map(crop => makeMaturePlot(crop, "earth", "large", 4));
    }

    function buildFishRecordMap() {
        const record = {};
        for (const spec of ALL_FISH_SPECS) {
            record[spec.key] = {
                numCaught: 5,
                largest: spec.maxSize,
                foundIn: spec.foundIn.slice(),
            };
        }
        return record;
    }

    const presets = [
        // ============================================================
        // 1. 园艺种植与 5 处菜园 (Gardening, 5 Gardens & 28 Seeds)
        // ============================================================
        {
            id: "yl_d06_seeds_unlock_all_28",
            domainId: DOMAIN_ID,
            title: "解锁全部 28 种种子与稀有植物补给（含向日葵与血柠檬）",
            description: "复刻调试入口 Unlock all seeds，向 $plants_known 解锁全部 28 种可种植种子（一步满足 Seedy 与 Breedy 成就），并同步赠送血柠檬、向日葵、奇异花、狼菇、幽灵菇、松露与野蜂巢。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "种植", "种子", "血柠檬", "向日葵", "成就", "Seedy", "Breedy"],
            steps: [
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.plants_known",
                        items: ALL_SEED_KEYS.slice(),
                        label: "解锁全部 28 种植物种子",
                    },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.foodstuff.blood_lemon.amount", value: 20, label: "血柠檬库存" },
                            { path: "V.foodstuff.sunflower.amount", value: 20, label: "向日葵库存" },
                            { path: "V.foodstuff.strange_flower.amount", value: 20, label: "奇异花库存" },
                            { path: "V.foodstuff.wolfshroom.amount", value: 20, label: "狼菇库存" },
                            { path: "V.foodstuff.ghostshroom.amount", value: 20, label: "幽灵菇库存" },
                            { path: "V.foodstuff.truffle.amount", value: 20, label: "松露库存" },
                            { path: "V.foodstuff.wild_honeycomb.amount", value: 10, label: "野蜂巢库存" },
                        ],
                        summaryLabel: "赠送血柠檬、向日葵、奇异花、狼菇、幽灵菇、松露与野蜂巢",
                    },
                },
            ],
        },
        {
            id: "yl_d06_gardens_five_plots_all_mature",
            domainId: DOMAIN_ID,
            title: "5 处菜园全熟待采收（孤儿院/农庄 9 田/狼洞/木屋/精神病院）",
            description: "将全部 5 处种植园（孤儿院 4 格含莲花水池、农庄 9 块大型优质田、狼洞 3 块、伊甸木屋 3 块、精神病院 1 块）均设为肥力 Lv.4、已浇水且全熟待采收（stage = 5），种满高价稀有作物。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "种植", "菜园", "催熟", "孤儿院", "农庄", "狼洞", "木屋", "精神病院"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            {
                                path: "V.plots.garden",
                                value: [
                                    makeMaturePlot("sunflower", "earth", "small", 4),
                                    makeMaturePlot("strange_flower", "earth", "small", 4),
                                    makeMaturePlot("orchid", "earth", "small", 4),
                                    makeMaturePlot("lotus", "water", "small", 4),
                                ],
                                label: "孤儿院菜园（4 格全熟含莲花水池）",
                            },
                            {
                                path: "V.plots.farm",
                                value: buildNineMatureFarmPlots(),
                                label: "艾利克斯农庄（9 块大田全熟）",
                            },
                            {
                                path: "V.plots.wolf",
                                value: [
                                    makeMaturePlot("carnation", "earth", "medium", 4),
                                    makeMaturePlot("garlic_bulb", "earth", "medium", 4),
                                    makeMaturePlot("poppy", "earth", "medium", 4),
                                ],
                                label: "狼洞菜园（3 块全熟）",
                            },
                            {
                                path: "V.plots.eden",
                                value: [
                                    makeMaturePlot("poppy", "earth", "medium", 4),
                                    makeMaturePlot("plumeria", "earth", "medium", 4),
                                    makeMaturePlot("red_rose", "earth", "medium", 4),
                                ],
                                label: "伊甸木屋菜园（3 块全熟）",
                            },
                            {
                                path: "V.plots.asylum",
                                value: [
                                    makeMaturePlot("white_rose", "earth", "small", 4),
                                ],
                                label: "精神病院花园（1 格全熟）",
                            },
                        ],
                        summaryLabel: "5 处菜园共 20 块地块设为 Lv.4 沃土已浇水且全熟可采收",
                    },
                },
            ],
        },
        {
            id: "yl_d06_gardening_mastery_greenhouse_fertiliser",
            domainId: DOMAIN_ID,
            title: "园艺大师整备（S 级护理 + 50 袋化肥 + 孤儿院玻璃温室 + 罗宾浇水）",
            description: "将护理技能拉满至 1000、补足 50 袋化肥、解锁「园艺大师 (greenthumb)」背景特质、竣工孤儿院玻璃温室（四季可种且防雪）并启用罗宾每日自动浇水。",
            kind: "action",
            executionKind: "instant",
            tags: ["种植", "园艺", "化肥", "温室", "罗宾浇水", "greenthumb"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.tending", value: 1000, label: "护理 / 园艺技能", valueLabel: "1000 (S)" },
                            { path: "V.fertiliser.current", value: 50, label: "随身化肥存量", valueLabel: "50 袋" },
                            { path: "V.fertiliser.used", value: 40, label: "累计施肥次数", valueLabel: "40 次" },
                            { path: "V.alex_greenhouse", value: 3, label: "孤儿院玻璃温室", valueLabel: "已竣工 (Lv.3)" },
                            { path: "V.alex_greenhouse_timer", value: 0, label: "温室建造剩余天数", valueLabel: "0 天" },
                            { path: "V.robin.autoWater", value: true, label: "罗宾自动浇水", valueLabel: "开启" },
                            { path: "V.settings.tendingYieldModifier", value: 5, label: "收获产量倍率", valueLabel: "5×" },
                        ],
                        summaryLabel: "满级园艺、50 袋化肥、竣工玻璃温室并开启罗宾自动浇水",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.backgroundTraits",
                        item: "greenthumb",
                        label: "解锁「园艺大师 (greenthumb)」背景特质",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_orphanage_garden",
            domainId: DOMAIN_ID,
            title: "直达孤儿院菜园 / 温室（触发场景）",
            description: "立即跳转至孤儿院后院菜园（Garden），方便直接播种、浇水与采收作物（触发场景，不可单步撤销）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["种植", "孤儿院", "菜园", "温室", "触发场景"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Garden",
                        label: "孤儿院后院菜园",
                        preSetup: { location: "home" },
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_asylum_garden_sandbox",
            domainId: DOMAIN_ID,
            title: "沙盒访问精神病院花园（触发场景 · 沙盒试玩）",
            description: "通过剧情事件启动器以沙盒试玩模式进入精神病院花园（Asylum Garden），体验院内种植且不锁入精神病院路线。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["种植", "精神病院", "花园", "沙盒试玩", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:asylum-garden",
                        mode: "sandbox",
                        label: "精神病院花园（沙盒试玩）",
                    },
                },
            ],
        },

        // ============================================================
        // 2. 厨房烹饪、全 84 食谱、170 食材、超市与篝火 (Kitchen, Recipes, Pantry & Firepit)
        // ============================================================
        {
            id: "yl_d06_kitchen_learn_all_84_recipes",
            domainId: DOMAIN_ID,
            title: "解锁厨房全部 84 道烹饪食谱（含 3 项厨师成就前置）",
            description: "复刻调试入口 Learn all recipes：逐条解锁 DoL 0.5.13.8 全部 84 道烹饪食谱（含甜点、主菜、饮品与秘方），开启自动食材管理，一步达成 Chef de Tournant / Chef de Partie / Sous Chef 成就门槛。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "厨房", "烹饪", "食谱", "厨师成就", "Learn all recipes"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...ALL_RECIPE_KEYS.map(key => ({
                                path: `V.foodstuff.${key}.knows_recipe`,
                                value: true,
                                label: `食谱(${key})`,
                            })),
                            { path: "V.options.ingredientsAutoManage", value: true, label: "自动管理烹饪食材", valueLabel: "开启" },
                        ],
                        summaryLabel: "解锁全部 84 道厨房食谱并开启食材自动管理",
                    },
                },
            ],
        },
        {
            id: "yl_d06_foodstuff_give_20_all_170",
            domainId: DOMAIN_ID,
            title: "全图鉴 170 种食材 / 鱼获 / 菜肴各补 20 份",
            description: "复刻调试入口 Give 20 of each foodstuff：将全部 170 种农产品、超市调料、生鲜肉类、16 种鱼类、菌菇花卉与成品菜肴库存全部补至 20 份（完整保留已学食谱与 NPC 喜好标记）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "食材", "菜肴", "全图鉴", "补给", "foodstuff"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: ALL_FOODSTUFF_KEYS.map(key => ({
                            path: `V.foodstuff.${key}.amount`,
                            value: 20,
                            label: `食材(${key})`,
                        })),
                        summaryLabel: "全部 170 种食材、鱼获、农产品与菜肴库存设为 20 份",
                    },
                },
            ],
        },
        {
            id: "yl_d06_supermarket_pantry_restock",
            domainId: DOMAIN_ID,
            title: "超市 23 种专售生鲜与烘焙调料一键补齐（各 30 份）",
            description: "一次性备齐购物中心超市全部 23 种专售生鲜、肉类、红白酒与烘焙原料（培根、牛肉、鸡肉、猪肉、香肠、对虾、蛤蜊、盐、糖、植物油、可可粉、燕麦等）各 30 份。",
            kind: "action",
            executionKind: "instant",
            tags: ["超市", "生鲜", "调料", "厨房", "食材"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: SUPERMARKET_KEYS.map(key => ({
                            path: `V.foodstuff.${key}.amount`,
                            value: 30,
                            label: `超市食材(${key})`,
                        })),
                        summaryLabel: "超市全部 23 种生鲜与调料各补足 30 份",
                    },
                },
            ],
        },
        {
            id: "yl_d06_firepit_campfire_cooking_prep",
            domainId: DOMAIN_ID,
            title: "野外篝火与火堆烹饪全备妥（满级火堆 + 燃料 + 7 种可烤鲜鱼）",
            description: "升级鸟塔火堆与晾晒架至满级 Lv.3（4× 烹饪加速、6 槽位、88800 秒最大时长），补足 50 木柴、50 树枝与 10 潜伏者，点亮湖畔篝火并备齐全部 7 种可烤鱼获（黑线鳕/三文鱼/鳟鱼/鲈鱼/河鲈/鳕鱼/狗鱼）各 10 条。",
            kind: "action",
            executionKind: "instant",
            tags: ["篝火", "火堆", "野外烹饪", "烤鱼", "firepit"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.bird.upgrades.firepit", value: 3, label: "火堆等级", valueLabel: "Lv.3" },
                            { path: "V.bird.upgrades.rack", value: 3, label: "晾晒架等级", valueLabel: "Lv.3" },
                            { path: "V.bird.materials.wood", value: 50, label: "木柴燃料", valueLabel: "50 块" },
                            { path: "V.bird.materials.sticks", value: 50, label: "引火树枝", valueLabel: "50 根" },
                            { path: "V.bird.materials.lurkers", value: 10, label: "潜伏者食材", valueLabel: "10 只" },
                            { path: "V.bird.firepit.lastsUntil", value: 0, label: "火堆燃烧截止时间戳", valueLabel: "待生火 (0)" },
                            { path: "V.bird.firepit.updatedAt", value: 0, label: "火堆状态更新时间戳", valueLabel: "0" },
                            { path: "V.bird.firepit.items", value: [], label: "火堆烹饪队列", valueLabel: "空槽" },
                            { path: "V.bird.firepit.maxBurnTime", value: 88800, label: "火堆最大燃烧时长", valueLabel: "24h40m" },
                            { path: "V.bird.firepit.maxItems", value: 6, label: "火堆并行烹饪槽位", valueLabel: "6 格" },
                            { path: "V.bird.firepit.cookMult", value: 4, label: "火堆烹饪加速倍率", valueLabel: "4×" },
                            { path: "V.bird.firepit.cookTime.lurker", value: 86400, label: "潜伏者基准耗时", valueLabel: "24h" },
                            { path: "V.laketeensfire", value: 1, label: "湖畔篝火点亮状态", valueLabel: "已点亮" },
                            { path: "V.foodstuff.haddock.amount", value: 10, label: "黑线鳕" },
                            { path: "V.foodstuff.salmon.amount", value: 10, label: "三文鱼" },
                            { path: "V.foodstuff.trout.amount", value: 10, label: "鳟鱼" },
                            { path: "V.foodstuff.bass.amount", value: 10, label: "海鲈鱼" },
                            { path: "V.foodstuff.perch.amount", value: 10, label: "河鲈" },
                            { path: "V.foodstuff.cod.amount", value: 10, label: "鳕鱼" },
                            { path: "V.foodstuff.pike.amount", value: 10, label: "狗鱼" },
                        ],
                        summaryLabel: "升级满级野外火堆、备足燃料与 7 种可烤鱼获并点亮湖畔篝火",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_kitchen_orphanage",
            domainId: DOMAIN_ID,
            title: "直达孤儿院厨房开始烹饪（触发场景）",
            description: "将时间调至中午 12:00（避开夜间限制）并开启食材自动管理，立即进入孤儿院厨房（Kitchen）使用烹饪台。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["厨房", "烹饪", "孤儿院", "触发场景"],
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Kitchen",
                        label: "孤儿院厨房",
                        preSetup: {
                            location: "home",
                            vars: { "V.options.ingredientsAutoManage": true },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_supermarket_visit",
            domainId: DOMAIN_ID,
            title: "直达购物中心超市选购食材（触发场景）",
            description: "将时间调至营业时段 12:00 并直接进入超市（Supermarket），自由采购全部 23 种生鲜与烘焙原料。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超市", "食材", "购物中心", "触发场景"],
            steps: [
                { blockId: "time_set_clock", params: { hour: 12, minute: 0 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Supermarket",
                        label: "购物中心超市",
                        preSetup: { location: "shopping_centre" },
                    },
                },
            ],
        },

        // ============================================================
        // 3. 垂钓系统、全 16 鱼图鉴、鱼饵与 5 大钓点 (Fishing System & 5 Spots)
        // ============================================================
        {
            id: "yl_d06_fishing_complete_journal_all_16",
            domainId: DOMAIN_ID,
            title: "垂钓全图鉴满纪录（5 大钓点 + 全部 16 鱼种最大体型 · 三成就直达）",
            description: "复刻调试入口 Complete fishing journal：解锁 5 大钓点，将全部 15 种主体鱼与饵鱼（共 16 种）的钓获记录与官方最大体型（maxSize）全部填满并补齐各 10 条鱼获，直接满足 Wet Rod / Master Baiter / Nice Bass 全部垂钓成就。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "垂钓", "钓鱼", "图鉴", "鱼王", "成就", "Wet Rod", "Master Baiter", "Nice Bass"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fishing.locationsFound", value: ALL_FISHING_LOCATIONS.slice(), label: "解锁全部 5 大钓点" },
                            { path: "V.fishing.record", value: buildFishRecordMap(), label: "16 种鱼满尺寸图鉴记录" },
                            { path: "V.fishing.autoRebait", value: true, label: "自动换饵开关", valueLabel: "开启" },
                            ...ALL_FISH_SPECS.map(spec => ({
                                path: `V.foodstuff.${spec.key}.amount`,
                                value: 10,
                                label: `鱼获(${spec.key})`,
                            })),
                        ],
                        summaryLabel: "解锁 5 大钓点、填满 16 种鱼最大体型图鉴并补充各 10 条鱼获",
                    },
                },
            ],
        },
        {
            id: "yl_d06_fishing_baits_and_teeming_waters",
            domainId: DOMAIN_ID,
            title: "全 29 种鱼饵补满 + 5 大钓点鱼群沸腾（最高咬钩率 + 自动换饵）",
            description: "补齐全部 29 种可用鱼饵（红虫 100、活饵鱼 50、全 15 鱼偏好诱饵各 20），开启自动换饵并挂上活饵鱼，将 5 大钓点鱼群密度全设为「沸腾 (teeming)」、咬钩保底拉满且凿开冬日冰洞。",
            kind: "action",
            executionKind: "instant",
            tags: ["垂钓", "鱼饵", "饵鱼", "红虫", "鱼群沸腾", "钓点"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...ALL_FISHING_BAIT_KEYS.map(key => ({
                                path: `V.foodstuff.${key}.amount`,
                                value: key === "bait_worm" ? 100 : (key === "baitfish" ? 50 : 20),
                                label: `鱼饵(${key})`,
                            })),
                            { path: "V.fishing.currentBait", value: "baitfish", label: "当前挂钩鱼饵", valueLabel: "活饵鱼 (baitfish)" },
                            { path: "V.fishing.autoRebait", value: true, label: "自动换饵", valueLabel: "开启" },
                            { path: "V.fishing.waitsSinceLastCatch", value: 10, label: "咬钩保底计数", valueLabel: "10（满倍率 2×）" },
                            { path: "V.lake_fishing_ice_broken", value: 1, label: "森林湖冰洞状态", valueLabel: "已破冰" },
                            ...ALL_FISHING_LOCATIONS.map(loc => ({
                                path: `V.daily.fishing.${loc}.fishPopulation`,
                                value: "teeming",
                                label: `${loc} 今日鱼群密度`,
                                valueLabel: "沸腾 (1.5×)",
                            })),
                        ],
                        summaryLabel: "补齐全部 29 种鱼饵、挂载活饵鱼并将 5 大钓点设为鱼群沸腾",
                    },
                },
            ],
        },
        {
            id: "yl_d06_fishing_minigame_easy_reel",
            domainId: DOMAIN_ID,
            title: "垂钓搏鱼小游戏轻松收线（体力归零 + 距离 1 + 满运动）",
            description: "针对全部 15 种鱼类（奔跑/惊慌/突进/沉锚/翻腾/滑溜 6 大搏鱼机制），清零手臂疲劳与鱼体力、拉近鱼距至 1 步并满值运动技能，一步收杆入网。",
            kind: "action",
            executionKind: "instant",
            tags: ["垂钓", "钓鱼小游戏", "搏鱼", "收线", "运动", "鱼王"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.athletics", value: 1000, label: "运动技能", valueLabel: "1000 (S)" },
                            { path: "V.fishingMinigame.armFatigue", value: 0, label: "搏鱼手臂疲劳", valueLabel: "0" },
                            { path: "V.fishingMinigame.fishStamina", value: 0, label: "上钩鱼体力", valueLabel: "0" },
                            { path: "V.fishingMinigame.fishDistance", value: 1, label: "鱼距岸边距离", valueLabel: "1（一拉即获）" },
                            { path: "V.fishingMinigame.fishEscapeTimer", value: 15, label: "脱钩剩余回合", valueLabel: "15" },
                        ],
                        summaryLabel: "搏鱼手臂疲劳与鱼体力清零、拉近至 1 步并补满运动技能",
                    },
                },
            ],
        },
        {
            id: "yl_d06_fishing_baitshop_bounty_ready",
            domainId: DOMAIN_ID,
            title: "渔具店每日鲜鱼悬赏就绪（可立即交付领赏 + 学鱼类食谱）",
            description: "将时间调至营业时段 10:00，激活今日高回报黑线鳕鲜鱼悬赏并标记已备货可交付（ready），同时补齐全部 8 种可悬赏鱼获各 10 条。",
            kind: "action",
            executionKind: "instant",
            tags: ["渔具店", "鲜鱼悬赏", "垂钓", "赚钱", "食谱"],
            steps: [
                { blockId: "time_set_clock", params: { hour: 10, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fishing.baitShopIntro", value: "fullIntro", label: "渔具店老板剧情进度", valueLabel: "已熟识" },
                            { path: "V.daily.fishing.baitShopRequest", value: "ready", label: "今日鲜鱼悬赏状态", valueLabel: "可交付 (ready)" },
                            { path: "V.daily.fishing.baitShopRequestFish", value: "haddock", label: "今日悬赏目标鱼", valueLabel: "黑线鳕 (haddock)" },
                            ...BOUNTY_FISH_KEYS.map(fishKey => ({
                                path: `V.foodstuff.${fishKey}.amount`,
                                value: 10,
                                label: `悬赏鱼获(${fishKey})`,
                            })),
                        ],
                        summaryLabel: "渔具店悬赏设为可交付并补齐全部 8 种悬赏鱼获各 10 条",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_bait_shop",
            domainId: DOMAIN_ID,
            title: "直达码头渔具店（购竿买饵 / 交付悬赏 · 触发场景）",
            description: "通过剧情事件启动器就地进入码头渔具店（Bait Shop），购买钓竿与红虫或提交今日鲜鱼悬赏。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["渔具店", "钓竿", "鱼饵", "悬赏", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bait-shop",
                        mode: "live",
                        label: "码头渔具店",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_bait_shop_request",
            domainId: DOMAIN_ID,
            title: "触发渔具店每日鲜鱼悬赏委托（触发场景）",
            description: "复刻调试入口 Bait Shop Fish Request：立即接取渔具店老板的今日鲜鱼悬赏订单并获得栖息钓点提示。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["渔具店", "鲜鱼悬赏", "委托", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bait-shop-request",
                        mode: "live",
                        label: "渔具店每日鲜鱼悬赏",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_pier",
            domainId: DOMAIN_ID,
            title: "钓点 ①：码头栈桥垂钓（自动备竿饵 · 触发场景）",
            description: "就地进入码头栈桥钓点（Fishing Pier Wait），自动备妥钓竿与鱼饵；出产黑线鳕、鲱鱼、牙鳕、比目鱼、鲈鱼、鳕鱼及惠特尼/渔夫事件。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "码头", "栈桥", "钓点", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-pier-wait",
                        mode: "live",
                        label: "码头栈桥钓点",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_beach",
            domainId: DOMAIN_ID,
            title: "钓点 ②：海滩垂钓与海滨篝火烤鱼（触发场景）",
            description: "就地进入海滩钓点（Fishing Beach Wait）；出产鲭鱼、比目鱼、鲱鱼、鲈鱼、饵鱼，含海滩派对篝火烤鱼邀请与海滨钓客事件。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "海滩", "篝火烤鱼", "钓点", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-beach-wait",
                        mode: "live",
                        label: "海滩钓点",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_coast_path",
            domainId: DOMAIN_ID,
            title: "钓点 ③：海岸小径悬崖密点垂钓（触发场景）",
            description: "就地进入海岸小径悬崖钓点（Fishing Coast Path Wait）；出产三文鱼、鳕鱼、鲈鱼与海上特殊泳装打捞。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "海岸小径", "悬崖", "三文鱼", "鳕鱼", "钓点", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-coast-path-wait",
                        mode: "live",
                        label: "海岸小径钓点",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_forest_lake",
            domainId: DOMAIN_ID,
            title: "钓点 ④：森林湖泊淡水垂钓（触发场景）",
            description: "就地进入森林湖泊钓点（Fishing Forest Lake Wait）；出产鳟鱼、拟鲤、河鲈、茴鱼、巨型狗鱼及林湖野兽/植物人遭遇。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "森林湖泊", "淡水鱼", "狗鱼", "鳟鱼", "钓点", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-forest-lake-wait",
                        mode: "live",
                        label: "森林湖泊钓点",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_moor",
            domainId: DOMAIN_ID,
            title: "钓点 ⑤：荒原湿地垂钓（鳗鱼 / 狐狸 / 徒步者 · 触发场景）",
            description: "就地进入荒原钓点（Fishing Moor Wait）；独家出产鳗鱼（需活饵鱼）及雅罗鱼、鳟鱼，含荒原狐狸、徒步者篝火与巨鹰俯冲事件。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "荒原", "鳗鱼", "狐狸", "钓点", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:fishing-moor-wait",
                        mode: "live",
                        label: "荒原钓点",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_pier_bite_pin",
            domainId: DOMAIN_ID,
            title: "垂钓点播：码头立刻鱼儿上钩搏鱼（触发场景 · 池内点播）",
            description: "通过池内点播立即在码头栈桥触发鱼儿上钩事件，直接进入鱼获判定与 15 鱼种垂钓搏鱼小游戏。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "上钩", "搏鱼", "小游戏", "池内点播", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:fishing-pier-wait-loop:bite",
                        mode: "live",
                        label: "码头鱼儿立刻上钩",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_fishing_special_clothing_catch",
            domainId: DOMAIN_ID,
            title: "垂钓点播：海岸捞取特殊泳装与海面杂物（触发场景 · 池内点播）",
            description: "通过池内点播在海岸小径钓点触发特殊衣物捞获事件（比基尼、冲浪短裤、泳衣等），覆盖全钓点共享海鸥/杂物/衣物机制。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["垂钓", "特殊钓获", "衣物", "海鸥", "池内点播", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:fishing-coast-path-wait-loop:clothing",
                        mode: "live",
                        label: "海岸捞取特殊衣物",
                    },
                },
            ],
        },

        // ============================================================
        // 4. 艾利克斯农庄 9 田、16 基建、牲畜、保安与雷米防卫 (Alex's Farm)
        // ============================================================
        {
            id: "yl_d06_farm_unlock_stage12_9_fields",
            domainId: DOMAIN_ID,
            title: "艾利克斯农庄满阶段解锁（Stage 12 + 全部 9 块大田开垦完毕）",
            description: "将农庄阶段推进至满级第 12 阶段，开辟全部 9 块肥力 Lv.4 大型农田，清零待开垦度与受损田地记录，并同步合伙人状态（助力 Farmhand / Farmer / Cultivator 阶段成就）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "农庄", "艾利克斯", "9块田", "开垦", "成就", "Farmhand", "Farmer", "Cultivator"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_stage", value: 12, label: "农庄开垦阶段", valueLabel: "第 12 / 12 阶段" },
                            { path: "V.farm.clearing", value: 0, label: "剩余待开垦进度", valueLabel: "0（已全开）" },
                            { path: "V.farm.wage", value: 15, label: "农庄基础时薪", valueLabel: "£15" },
                            { path: "V.fields_damaged", value: [], label: "受损农田记录", valueLabel: "无" },
                            { path: "V.plots.farm", value: buildNineMatureFarmPlots(), label: "农庄全部 9 块大田" },
                        ],
                        summaryLabel: "农庄升至 Stage 12 并解锁全部 9 块大型沃土农田",
                    },
                },
            ],
        },
        {
            id: "yl_d06_farm_max_all_16_upgrades",
            domainId: DOMAIN_ID,
            title: "农庄全部 16 项基建一键竣工（围墙4/塔2/林地3/犬舍/马厩/牛棚2/鸡舍2/9田灌溉）",
            description: "一次性竣工全部农庄扩建：带铁丝网围墙 Lv.4、探照灯瞭望塔 Lv.2、附庸林地 Lv.3、猎犬训练所 Lv.1、扩建马厩 Lv.1、牛棚挤奶设备 Lv.2、大鸡舍 Lv.2、全部 9 块田自动灌溉、寄生虫棚 Lv.2 与农舍育儿房。访问农庄升级界面即可触发 The Rival Farm 与 The Rival Estate 成就。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "农庄", "基建", "16项升级", "灌溉", "瞭望塔", "成就", "The Rival Estate"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_stage", value: 12, label: "农庄阶段", valueLabel: "12" },
                            { path: "V.farm.wall", value: 4, label: "铁丝网围墙", valueLabel: "Lv.4（最高）" },
                            { path: "V.farm.tower", value: 2, label: "探照灯瞭望塔", valueLabel: "Lv.2（最高）" },
                            { path: "V.farm.woodland", value: 3, label: "农庄林地", valueLabel: "Lv.3（最高）" },
                            { path: "V.farm.kennel", value: 1, label: "猎犬训练所", valueLabel: "Lv.1（最高）" },
                            { path: "V.farm.stable", value: 1, label: "扩建马厩", valueLabel: "Lv.1（最高）" },
                            { path: "V.farm.barn", value: 2, label: "现代化牛棚", valueLabel: "Lv.2（最高）" },
                            { path: "V.farm.coop", value: 2, label: "大型鸡舍", valueLabel: "Lv.2（最高）" },
                            { path: "V.farm.irrigation", value: 9, label: "自动灌溉农田数", valueLabel: "9 / 9 块" },
                            { path: "V.farm.parasitebarn", value: 2, label: "寄生虫棚", valueLabel: "Lv.2（最高）" },
                            { path: "V.cottage_nursery_prep", value: 1, label: "农舍育儿房", valueLabel: "已就绪" },
                            { path: "V.farm.build", value: 0, label: "当前施工队列", valueLabel: "空闲" },
                            { path: "V.farm.build_timer", value: 0, label: "施工剩余天数", valueLabel: "0 天" },
                            { path: "V.farm.build_finished", value: [], label: "待播报竣工列表", valueLabel: "清空（不阻塞招保安）" },
                        ],
                        summaryLabel: "全部 16 项农庄基建与灌溉/寄生虫棚/育儿房一键竣工满级",
                    },
                },
            ],
        },
        {
            id: "yl_d06_farm_beasts_respect_and_stock",
            domainId: DOMAIN_ID,
            title: "农庄四类牲畜满敬意 + 冷库满产 + 全日班次与黑市药瓶（Animal Tender / Dawn to Dusk / Dealing）",
            description: "将马/猪/牛/犬四类农庄牲畜敬意拉满至 30（满足 Animal Tender 成就），安抚全部受惊动物，补满农舍冷库松露/牛奶/鸡蛋/奶油，并将当日班次设为 660 分钟（满足 Dawn to Dusk）及备妥 5 瓶农庄催情剂（供麋鹿街出售触发 Dealing 成就）。",
            kind: "action",
            executionKind: "instant",
            tags: ["农庄", "牲畜敬意", "动物", "冷库", "催情剂", "成就", "Animal Tender", "Dawn to Dusk", "Dealing"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_stage", value: 12, label: "农庄阶段", valueLabel: "12" },
                            { path: "V.farm.beasts.horses", value: 30, label: "马匹敬意", valueLabel: "30 / 30" },
                            { path: "V.farm.beasts.pigs", value: 30, label: "猪群敬意", valueLabel: "30 / 30" },
                            { path: "V.farm.beasts.cattle", value: 30, label: "牛群敬意", valueLabel: "30 / 30" },
                            { path: "V.farm.beasts.dogs", value: 30, label: "猎犬敬意", valueLabel: "30 / 30" },
                            { path: "V.farm_work.horses_panic", value: 0, label: "马匹惊慌", valueLabel: "0" },
                            { path: "V.farm_work.cattle_panic", value: 0, label: "牛群惊慌", valueLabel: "0" },
                            { path: "V.farm_work.pigs_panic", value: 0, label: "猪群惊慌", valueLabel: "0" },
                            { path: "V.farm_work.dogs_panic", value: 0, label: "猎犬惊慌", valueLabel: "0" },
                            { path: "V.farm_work.chickens_panic", value: 0, label: "鸡群惊慌", valueLabel: "0" },
                            { path: "V.farm.stock.truffles", value: 50, label: "冷库松露", valueLabel: "50" },
                            { path: "V.farm.stock.milk", value: 100, label: "冷库牛奶", valueLabel: "100" },
                            { path: "V.farm.stock.eggs", value: 100, label: "冷库鸡蛋", valueLabel: "100" },
                            { path: "V.farm.stock.cream", value: 100, label: "冷库奶油", valueLabel: "100" },
                            { path: "V.farm_work.recent_shift", value: 660, label: "当日农庄工时", valueLabel: "660 分钟（满 Dawn to Dusk）" },
                            { path: "V.farm_shift", value: 660, label: "累计农庄工时", valueLabel: "660 分钟" },
                            { path: "V.phials_held", value: 5, label: "随身催情剂药瓶", valueLabel: "5 瓶（可售于麋鹿街大院）" },
                        ],
                        summaryLabel: "四类牲畜满敬意 30、安抚动物、填满冷库与当日班次 660 分钟并补 5 瓶药剂",
                    },
                },
            ],
        },
        {
            id: "yl_d06_farm_remy_pacify_and_security_s",
            domainId: DOMAIN_ID,
            title: "压制雷米侵扰度归零 + 延后夜袭 24 天 + S 级保安防御",
            description: "清零雷米侵扰度（$farm.aggro = 0）与围栏损伤，将雷米袭击倒计时延后至最大 24 天，并将瞭望塔保安等级设为 S 级（1000）且清零欠薪（助力 Reliable Employer 与零损防卫 Heroic Victory）。",
            kind: "action",
            executionKind: "instant",
            recommended: true,
            tags: ["高频", "农庄", "雷米", "侵扰度", "夜袭倒计时", "保安", "S级守卫", "Reliable Employer"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm.aggro", value: 0, label: "雷米侵扰度", valueLabel: "0 / 100" },
                            { path: "V.farm_attack_timer", value: 24, label: "雷米夜袭倒计时", valueLabel: "24 天" },
                            { path: "V.farm_work.fence_damage", value: 0, label: "围栏破损度", valueLabel: "0" },
                            { path: "V.farm.tower", value: 2, label: "探照灯瞭望塔", valueLabel: "Lv.2" },
                            { path: "V.farm.tower_guard_skill", value: 1000, label: "瞭望塔保安技能", valueLabel: "1000 (S 级)" },
                            { path: "V.farm.tower_guard_wage", value: 30000, label: "保安基础周薪", valueLabel: "£300" },
                            { path: "V.farm.tower_guard_unpaid", value: 0, label: "拖欠周薪周数", valueLabel: "0 周" },
                            { path: "V.farm.tower_guard_patience", value: 0, label: "守卫忍耐警告", valueLabel: "0" },
                        ],
                        summaryLabel: "雷米侵扰归零、夜袭延后 24 天、修好围栏并设 S 级守卫防卫",
                    },
                },
            ],
        },
        {
            id: "yl_d06_farm_remy_assault_tonight_prep",
            domainId: DOMAIN_ID,
            title: "备妥今夜 21:00 雷米夜袭防卫战（9 田满防冲击 Heroic Victory）",
            description: "将农庄设为第 12 阶段、满防围墙 Lv.4 + 猎犬训练所 + 瞭望塔 Lv.2 + S 级保安、夜袭倒计时归零（$farm_attack_timer = 0）且时刻调至 21:00，返回农庄即可体验 9 田零损防卫战（Heroic Victory / Farm Protector）。",
            kind: "action",
            executionKind: "instant",
            tags: ["农庄", "雷米夜袭", "防卫战", "成就", "Heroic Victory", "Farm Protector"],
            steps: [
                { blockId: "time_set_clock", params: { hour: 21, minute: 0 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_stage", value: 12, label: "农庄阶段", valueLabel: "12（9 块大田）" },
                            { path: "V.farm_attack_timer", value: 0, label: "雷米夜袭倒计时", valueLabel: "0（今晚 21:00–24:00 触发）" },
                            { path: "V.farm.aggro", value: 100, label: "雷米侵扰度", valueLabel: "100" },
                            { path: "V.farm.wall", value: 4, label: "铁丝网围墙", valueLabel: "Lv.4" },
                            { path: "V.farm.kennel", value: 1, label: "猎犬训练所", valueLabel: "Lv.1" },
                            { path: "V.farm.tower", value: 2, label: "探照灯瞭望塔", valueLabel: "Lv.2" },
                            { path: "V.farm.tower_guard_skill", value: 1000, label: "瞭望塔保安技能", valueLabel: "1000 (S)" },
                            { path: "V.fields_damaged", value: [], label: "受损农田记录", valueLabel: "无" },
                            { path: "V.plots.farm", value: buildNineMatureFarmPlots(), label: "农庄 9 块大田" },
                        ],
                        summaryLabel: "备妥今夜 21:00 满防 9 田雷米夜袭防卫战前置",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_farmland_hub",
            domainId: DOMAIN_ID,
            title: "安全传送至荒原农田总枢（Farmland · 触发场景）",
            description: "复刻调试入口 Farmlands：安全传送至荒原农田（Farmland），可直通艾利克斯农庄、马术学校、牧草地、乡道与林地。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["农田", "荒原", "艾利克斯农庄", "马术学校", "传送", "触发场景"],
            steps: [
                { blockId: "teleport_safe_location", params: { passage: "Farmland" } },
            ],
        },
        {
            id: "yl_d06_scene_farm_intro_live",
            domainId: DOMAIN_ID,
            title: "进入艾利克斯农庄初访（Farm Intro · 触发场景）",
            description: "通过剧情事件启动器就地进入艾利克斯农庄初访入口，开启农庄打工与扩建线。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["农庄", "艾利克斯", "初访", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:farm-intro",
                        mode: "live",
                        label: "艾利克斯农庄初访",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_farm_hire_tower_guard",
            domainId: DOMAIN_ID,
            title: "直达酒馆招募农庄瞭望塔保安（触发 To Watch the Fields · 触发场景）",
            description: "备齐 £500 现金与瞭望塔 Lv.2 前置后直接进入酒馆招募守卫（Pub Guard），生成真实瞭望塔保安 NPC 并解锁 To Watch the Fields 成就。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["农庄", "瞭望塔", "保安", "招募", "成就", "To Watch the Fields", "触发场景"],
            steps: [
                { blockId: "economy_money", params: { mode: "add", pounds: 500 } },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Pub Guard",
                        label: "酒馆招募农庄保安",
                        preSetup: {
                            location: "pub",
                            vars: {
                                "V.farm_stage": 8,
                                "V.farm.tower": 2,
                                "V.farm.build_finished": [],
                            },
                        },
                    },
                },
            ],
        },

        // ============================================================
        // 5. 农产品中心、市场摆摊与马术学校 / 畜牧产奶 (Market, Farmers Centre & Riding School)
        // ============================================================
        {
            id: "yl_d06_market_and_farmers_centre_tycoon",
            domainId: DOMAIN_ID,
            title: "农产品商贩大亨整备（市场 5000 销量 + 农夫中心 £5,000 货款 + 满商业名声）",
            description: "将市场累计农产品销量设为 5000（一次达成 Hawker / Vendor / Merchant 三项商贩成就）、商业名声拉满 2000（农产品中心 6× 最高出货速率）、在农夫中心备妥 £5,000 待领货款并补充高价摆摊货品（牡蛎珍珠、野蜂巢、松露、血柠檬）。",
            kind: "action",
            executionKind: "instant",
            tags: ["市场", "摆摊", "农夫中心", "商业名声", "成就", "Hawker", "Vendor", "Merchant"],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.produce_sold", value: 5000, label: "市场累计售出量", valueLabel: "5000（满 Merchant）" },
                            { path: "V.fame.business", value: 2000, label: "商业名声", valueLabel: "2000 / 2000（6× 出货）" },
                            { path: "V.farmersProduce.money", value: 500000, label: "农夫中心待领货款", valueLabel: "£5,000" },
                            { path: "V.farmersProduce.totalSold", value: 5000, label: "农夫中心累计出货", valueLabel: "5000" },
                            { path: "V.farmersProduce.sold", value: 0, label: "农夫中心结算余量", valueLabel: "0" },
                            { path: "V.foodstuff.oyster_pearl.amount", value: 20, label: "牡蛎珍珠（高价摆摊）" },
                            { path: "V.foodstuff.wild_honeycomb.amount", value: 20, label: "野蜂巢（高价摆摊）" },
                            { path: "V.foodstuff.truffle.amount", value: 50, label: "松露库存" },
                            { path: "V.foodstuff.blood_lemon.amount", value: 50, label: "血柠檬库存" },
                        ],
                        summaryLabel: "市场销量 5000、商业名声 2000、农夫中心 £5,000 货款与高价摆摊货品",
                    },
                },
            ],
        },
        {
            id: "yl_d06_riding_school_and_livestock_pride",
            domainId: DOMAIN_ID,
            title: "马术学校大师 + 畜牧产奶产精巅峰（满控马技 + Pride of the Farm 前置）",
            description: "将大腿控马技巧（$thighskill）与护理技能双双拉满至 1000（完美驾驭雷米马术学校马匹/半人马），补充 £500 课时费，并备妥畜牧场 3000ml 满产泌乳/精液与 4000 产量（≥3500 满足 Pride of the Farm 成就）。",
            kind: "action",
            executionKind: "instant",
            tags: ["马术学校", "骑乘", "雷米", "畜牧场", "产奶", "成就", "Pride of the Farm"],
            steps: [
                { blockId: "economy_money", params: { mode: "add", pounds: 500 } },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.thighskill", value: 1000, label: "大腿 / 骑乘控马技巧", valueLabel: "1000 (S)" },
                            { path: "V.tending", value: 1000, label: "护理 / 安抚马匹技能", valueLabel: "1000 (S)" },
                            { path: "V.ridingschoolintro", value: 0, label: "马术学校解锁状态", valueLabel: "已初访" },
                            { path: "V.lactating", value: 1, label: "泌乳开关", valueLabel: "开启" },
                            { path: "V.milk_volume", value: 3000, label: "乳汁容量", valueLabel: "3000ml" },
                            { path: "V.milk_amount", value: 3000, label: "当前乳汁", valueLabel: "3000ml" },
                            { path: "V.semen_volume", value: 3000, label: "精液容量", valueLabel: "3000ml" },
                            { path: "V.semen_amount", value: 3000, label: "当前精液", valueLabel: "3000ml" },
                            { path: "V.livestock.milk", value: 2000, label: "畜牧场产奶量", valueLabel: "2000" },
                            { path: "V.livestock.semen", value: 2000, label: "畜牧场产精量", valueLabel: "2000" },
                        ],
                        summaryLabel: "骑乘/护理 1000、补 £500 课时费并备妥畜牧产液 4000 产量",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_market_stall_rent",
            domainId: DOMAIN_ID,
            title: "康努达图斯街晨间租摊摆摊（Stall Rent · 触发场景）",
            description: "复刻调试入口 Stall Rent：通过剧情事件启动器自动调至 06:00、备妥租金与样品并直达市场租摊开张。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["市场", "摆摊", "康努达图斯街", "农产品", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.10.12:market:stall-rent",
                        mode: "live",
                        label: "康努达图斯街租摊摆摊",
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_farmers_centre",
            domainId: DOMAIN_ID,
            title: "直达收获街农夫中心（批量寄售 / 领取货款 · 触发场景）",
            description: "立即跳转至收获街农产品中心（Farmers Centre），支持以 250 件为单位批量委托加工售卖并领取每日正午货款。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["农夫中心", "农产品", "寄售", "货款", "触发场景"],
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Farmers Centre",
                        label: "收获街农夫中心",
                        preSetup: { location: "factory" },
                    },
                },
            ],
        },
        {
            id: "yl_d06_scene_riding_school_lesson",
            domainId: DOMAIN_ID,
            title: "进入雷米马术学校骑乘课程（触发场景）",
            description: "通过剧情事件启动器就地进入雷米马术学校骑乘训练课（Riding School Lesson），提升骑乘技巧并触发马匹事件。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["马术学校", "骑乘课程", "雷米", "马匹", "触发场景"],
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:riding-school-lesson",
                        mode: "live",
                        label: "雷米马术学校骑乘课",
                    },
                },
            ],
        },

        // ============================================================
        // 6. 状态监控预设 (State Watchers — 6 Read-Only Sidebar Monitors)
        // ============================================================
        {
            id: "yl_d06_watcher_farm_aggro",
            domainId: DOMAIN_ID,
            title: "监控：雷米农庄侵扰度",
            description: "钉选在侧边栏实时查看雷米侵扰度（$farm.aggro，0–100），提前察觉围栏破坏、牲畜受惊与混混袭击风险。",
            kind: "watcher",
            executionKind: "instant",
            recommended: true,
            tags: ["状态监控", "农庄", "雷米", "侵扰度"],
            metric: { metricId: "rep_farm", params: { stat: "aggro" } },
        },
        {
            id: "yl_d06_watcher_farm_attack_timer",
            domainId: DOMAIN_ID,
            title: "监控：雷米夜袭农庄倒计时（天）",
            description: "实时观察距离雷米带队夜袭农庄还剩几天（$farm_attack_timer，为 0 时今晚 21:00–24:00 将爆发防卫战）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "农庄", "雷米夜袭", "倒计时", "任务提醒"],
            metric: { metricId: "custom_path", params: { path: "V.farm_attack_timer" } },
        },
        {
            id: "yl_d06_watcher_farm_stage",
            domainId: DOMAIN_ID,
            title: "监控：艾利克斯农庄开垦阶段",
            description: "实时显示艾利克斯农庄当前扩建阶段（$farm_stage，共 12 阶段，12 阶段拥有全部 9 块大田）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "农庄", "开垦阶段", "艾利克斯"],
            metric: { metricId: "rep_farm", params: { stat: "stage" } },
        },
        {
            id: "yl_d06_watcher_seeds_collected",
            domainId: DOMAIN_ID,
            title: "监控：已解锁种植种子总数（/ 28）",
            description: "实时统计 $plants_known 中已掌握的可种植种子种类数，方便追踪 Seedy（14 种）与 Breedy（28 种）进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "种植", "种子", "菜园"],
            metric: { metricId: "custom_path", params: { path: "V.plants_known" } },
        },
        {
            id: "yl_d06_watcher_fishing_record_count",
            domainId: DOMAIN_ID,
            title: "监控：垂钓图鉴已捕获鱼种数（/ 16）",
            description: "实时统计 $fishing.record 已解锁鱼种条目数，方便追踪全 15 种主体鱼与饵鱼的 Wet Rod / Master Baiter 收集进度。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "垂钓", "钓鱼图鉴", "鱼种"],
            metric: { metricId: "custom_path", params: { path: "V.fishing.record" } },
        },
        {
            id: "yl_d06_watcher_baitshop_bounty",
            domainId: DOMAIN_ID,
            title: "监控：渔具店今日鲜鱼悬赏目标",
            description: "实时查看渔具店老板今日悬赏的鲜鱼品种（$daily.fishing.baitShopRequestFish），出门垂钓不跑空。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "渔具店", "鲜鱼悬赏", "垂钓"],
            metric: { metricId: "custom_path", params: { path: "V.daily.fishing.baitShopRequestFish" } },
        },

        // ============================================================
        // 7. 自动守护预设 (Auto-Guards — 4 Pure Declarative Instant Guards)
        // ============================================================
        {
            id: "yl_d06_guard_farm_aggro_auto_calm",
            domainId: DOMAIN_ID,
            title: "自动守护：雷米侵扰度 ≥ 40 自动清零并修复围栏",
            description: "每次过场检查：当农庄雷米侵扰度达到 40 时自动清零侵扰度与围栏破损度，防止打手伏击与牲畜受惊（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            recommended: true,
            tags: ["自动守护", "农庄", "雷米", "侵扰度", "防袭扰"],
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "rep_farm", params: { stat: "aggro" }, op: ">=", value: 40 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm.aggro", value: 0, label: "雷米侵扰度", valueLabel: "0" },
                            { path: "V.farm_work.fence_damage", value: 0, label: "围栏破损度", valueLabel: "0" },
                        ],
                        summaryLabel: "自动压制雷米侵扰度并修复围栏损伤",
                    },
                },
            ],
        },
        {
            id: "yl_d06_guard_remy_assault_auto_defer",
            domainId: DOMAIN_ID,
            title: "自动守护：雷米夜袭临近（≤ 1 天）自动延后 21 天保田",
            description: "每日检查：当雷米夜袭倒计时降至 1 天及以下时，自动延后夜袭倒计时至 21 天并清零侵扰度，防止错过防卫导致 9 块农田被烧。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "农庄", "雷米夜袭", "保田", "倒计时"],
            trigger: "day",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.farm_attack_timer" }, op: "<=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.farm_attack_timer", value: 21, label: "雷米夜袭倒计时", valueLabel: "21 天" },
                            { path: "V.farm.aggro", value: 0, label: "雷米侵扰度", valueLabel: "0" },
                        ],
                        summaryLabel: "自动延后雷米夜袭至 21 天后并清零侵扰度",
                    },
                },
            ],
        },
        {
            id: "yl_d06_guard_fishing_fatigue_and_bait_keep",
            domainId: DOMAIN_ID,
            title: "自动守护：垂钓搏鱼高疲劳自动回力并续饵",
            description: "每次过场检查：当垂钓搏鱼小游戏手臂疲劳 ≥ 3 时自动清零手臂疲劳、开启自动换饵并补足 50 份红虫，轻松钓起大体型鱼王。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "垂钓", "搏鱼", "防断线", "鱼饵"],
            trigger: "passage",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.fishingMinigame.armFatigue" }, op: ">=", value: 3 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fishingMinigame.armFatigue", value: 0, label: "搏鱼手臂疲劳", valueLabel: "0" },
                            { path: "V.fishing.autoRebait", value: true, label: "自动换饵", valueLabel: "开启" },
                            { path: "V.foodstuff.bait_worm.amount", value: 50, label: "红虫鱼饵库存", valueLabel: "50 份" },
                        ],
                        summaryLabel: "自动清零垂钓手臂疲劳并补充红虫开启自动换饵",
                    },
                },
            ],
        },
        {
            id: "yl_d06_guard_fertiliser_auto_restock",
            domainId: DOMAIN_ID,
            title: "自动守护：化肥存量不足（≤ 5 袋）自动补仓 30 袋",
            description: "每日检查：当随身化肥存量降至 5 袋及以下时，自动补充至 30 袋并保持罗宾自动浇水开启，5 处菜园持续高产。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "种植", "化肥", "菜园", "补仓"],
            trigger: "day",
            logic: "and",
            conditions: [
                { metricId: "custom_path", params: { path: "V.fertiliser.current" }, op: "<=", value: 5 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.fertiliser.current", value: 30, label: "随身化肥存量", valueLabel: "30 袋" },
                            { path: "V.robin.autoWater", value: true, label: "罗宾自动浇水", valueLabel: "开启" },
                        ],
                        summaryLabel: "自动补仓 30 袋化肥并维持罗宾自动浇水",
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
