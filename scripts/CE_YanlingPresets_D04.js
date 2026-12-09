/**
 * Deep Gameplay Presets — Domain D04:
 * 8 条转化、妊娠育儿、耳史莱姆、催眠、10 大噩梦与超自然
 *
 * All variable paths, structures, and passage / catalog event references are verified verbatim
 * against Degrees of Lewdity 0.5.13.8 official source code.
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
        const ns = ".CEYanlingPresets_D04";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const DOMAIN_ID = "D04";

    // Helper assignments to cleanly disable all 5 animal transformations before activating a specific animal form
    function clearAnimalAssignments() {
        return [
            { path: "V.cat", value: 0, label: "猫转化等级" },
            { path: "V.catbuild", value: 0, label: "猫转化点数" },
            { path: "V.wolfgirl", value: 0, label: "狼转化等级" },
            { path: "V.wolfbuild", value: 0, label: "狼转化点数" },
            { path: "V.cow", value: 0, label: "奶牛转化等级" },
            { path: "V.cowbuild", value: 0, label: "奶牛转化点数" },
            { path: "V.harpy", value: 0, label: "哈比转化等级" },
            { path: "V.birdbuild", value: 0, label: "哈比转化点数" },
            { path: "V.fox", value: 0, label: "狐狸转化等级" },
            { path: "V.foxbuild", value: 0, label: "狐狸转化点数" },
            { path: "V.milk_max", value: 3000, label: "乳液容量上限" },
            { path: "V.semen_max", value: 3000, label: "精液容量上限" },
            { path: "V.transformationParts.cat.ears", value: "disabled", label: "猫耳" },
            { path: "V.transformationParts.cat.tail", value: "disabled", label: "猫尾" },
            { path: "V.transformationParts.cat.heterochromia", value: "disabled", label: "猫异瞳" },
            { path: "V.transformationParts.wolf.ears", value: "disabled", label: "狼耳" },
            { path: "V.transformationParts.wolf.tail", value: "disabled", label: "狼尾" },
            { path: "V.transformationParts.wolf.cheeks", value: "disabled", label: "狼颊毛" },
            { path: "V.transformationParts.wolf.pubes", value: "disabled", label: "狼毛" },
            { path: "V.transformationParts.wolf.pits", value: "disabled", label: "狼腋毛" },
            { path: "V.transformationParts.cow.horns", value: "disabled", label: "牛角" },
            { path: "V.transformationParts.cow.ears", value: "disabled", label: "牛耳" },
            { path: "V.transformationParts.cow.tail", value: "disabled", label: "牛尾" },
            { path: "V.transformationParts.bird.eyes", value: "disabled", label: "鹰眼" },
            { path: "V.transformationParts.bird.malar", value: "disabled", label: "鹰颊纹" },
            { path: "V.transformationParts.bird.tail", value: "disabled", label: "鹰尾羽" },
            { path: "V.transformationParts.bird.plumage", value: "disabled", label: "鹰颈羽" },
            { path: "V.transformationParts.bird.wings", value: "disabled", label: "鹰翼" },
            { path: "V.transformationParts.bird.pubes", value: "disabled", label: "鹰羽毛" },
            { path: "V.transformationParts.fox.ears", value: "disabled", label: "狐耳" },
            { path: "V.transformationParts.fox.tail", value: "disabled", label: "狐尾" },
            { path: "V.transformationParts.fox.cheeks", value: "disabled", label: "狐颊毛" },
            { path: "V.transformationParts.traits.fangs", value: "disabled", label: "獠牙" },
            { path: "V.transformationParts.traits.sharpEyes", value: "disabled", label: "锐眼" },
            { path: "V.transformationParts.traits.mateForLife", value: "disabled", label: "终身伴侣" },
            { path: "V.transformationParts.traits.chase", value: "disabled", label: "追逐本能" },
        ];
    }

    // Helper assignments to cleanly disable all 3 divine transformations before activating a specific divine form
    function clearDivineAssignments() {
        return [
            { path: "V.angel", value: 0, label: "天使转化等级" },
            { path: "V.angelbuild", value: 0, label: "天使转化点数" },
            { path: "V.fallenangel", value: 0, label: "堕天使转化等级" },
            { path: "V.fallenbuild", value: 0, label: "堕天使转化点数" },
            { path: "V.demon", value: 0, label: "恶魔转化等级" },
            { path: "V.demonbuild", value: 0, label: "恶魔转化点数" },
            { path: "V.transformationParts.angel.halo", value: "disabled", label: "天使光环" },
            { path: "V.transformationParts.angel.wings", value: "disabled", label: "天使羽翼" },
            { path: "V.transformationParts.fallenAngel.halo", value: "disabled", label: "堕天使碎环" },
            { path: "V.transformationParts.fallenAngel.wings", value: "disabled", label: "堕天使黑翼" },
            { path: "V.transformationParts.demon.horns", value: "disabled", label: "恶魔犄角" },
            { path: "V.transformationParts.demon.tail", value: "disabled", label: "恶魔尾巴" },
            { path: "V.transformationParts.demon.wings", value: "disabled", label: "恶魔蝠翼" },
            { path: "V.transformationParts.traits.flaunting", value: "disabled", label: "恶魔炫耀特质" },
        ];
    }

    const ALL_14_PARASITE_TYPES = [
        "Fish",
        "Snake",
        "Slime",
        "Spider",
        "Maggot",
        "Worm",
        "Eel",
        "Wasp",
        "Bee",
        "Lurker",
        "Squid",
        "Slug",
        "Tentacle",
        "Vine",
    ];

    const presets = [
        // =========================================================================
        // 1. 8 条身体转化路径、哈比飞行、恶魔入户收割 / 狂欢秀 / 赎罪 (14 presets)
        // =========================================================================
        {
            id: "yl_d04_tf_cat_full",
            domainId: DOMAIN_ID,
            title: "猫转化满阶激活（猫耳 / 猫尾 / 獠牙 / 锐眼）",
            description: "清除其他兽类转化冲突，直接开启猫娘满阶转化（$cat=6、$catbuild=100）并显示猫耳、猫尾、獠牙与锐眼。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "猫娘", "猫耳", "獠牙", "Purrfect"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            { path: "V.settings.transformAnimalEnabled", value: true, label: "允许兽类转化" },
                            { path: "V.physicalTransform", value: 1, label: "兽类转化激活" },
                            { path: "V.cat", value: 6, label: "猫转化等级" },
                            { path: "V.catbuild", value: 100, label: "猫转化点数" },
                            { path: "V.transformationParts.cat.ears", value: "default", label: "显示猫耳" },
                            { path: "V.transformationParts.cat.tail", value: "default", label: "显示猫尾" },
                            { path: "V.transformationParts.traits.fangs", value: "default", label: "显示獠牙" },
                            { path: "V.transformationParts.traits.sharpEyes", value: "default", label: "显示锐眼" },
                        ],
                        summaryLabel: "激活猫转化 Lv.6 满阶外观（猫耳/猫尾/獠牙/锐眼）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_wolf_full",
            domainId: DOMAIN_ID,
            title: "狼转化满阶激活（狼耳 / 狼尾 / 獠牙）",
            description: "清除其他兽类转化冲突，直接开启狼人满阶转化（$wolfgirl=6、$wolfbuild=100）并显示狼耳、狼尾与獠牙。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "狼人", "狼耳", "狼尾", "Howl at the Moon"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            { path: "V.settings.transformAnimalEnabled", value: true, label: "允许兽类转化" },
                            { path: "V.physicalTransform", value: 1, label: "兽类转化激活" },
                            { path: "V.wolfgirl", value: 6, label: "狼转化等级" },
                            { path: "V.wolfbuild", value: 100, label: "狼转化点数" },
                            { path: "V.transformationParts.wolf.ears", value: "default", label: "显示狼耳" },
                            { path: "V.transformationParts.wolf.tail", value: "default", label: "显示狼尾" },
                            { path: "V.transformationParts.wolf.cheeks", value: "feral", label: "显示狼颊毛" },
                            { path: "V.transformationParts.traits.fangs", value: "default", label: "显示獠牙" },
                        ],
                        summaryLabel: "激活狼转化 Lv.6 满阶外观（狼耳/狼尾/狼颊毛/獠牙）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_cow_full",
            domainId: DOMAIN_ID,
            title: "奶牛转化满阶激活（牛角 / 牛耳 / 牛尾 + 容量扩充）",
            description: "开启奶牛满阶转化（$cow=6、$cowbuild=100），同步扩充原版乳液上限 6000 与精液上限 4000。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "奶牛", "牛角", "产奶", "Cattle"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            { path: "V.settings.transformAnimalEnabled", value: true, label: "允许兽类转化" },
                            { path: "V.physicalTransform", value: 1, label: "兽类转化激活" },
                            { path: "V.cow", value: 6, label: "奶牛转化等级" },
                            { path: "V.cowbuild", value: 100, label: "奶牛转化点数" },
                            { path: "V.milk_max", value: 6000, label: "乳液容量上限" },
                            { path: "V.semen_max", value: 4000, label: "精液容量上限" },
                            { path: "V.transformationParts.cow.horns", value: "default", label: "显示牛角" },
                            { path: "V.transformationParts.cow.ears", value: "default", label: "显示牛耳" },
                            { path: "V.transformationParts.cow.tail", value: "default", label: "显示牛尾" },
                        ],
                        summaryLabel: "激活奶牛转化 Lv.6（牛角/牛耳/牛尾 + 乳液6000/精液4000上限）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_harpy_flight_full",
            domainId: DOMAIN_ID,
            title: "鹰身女妖满阶 + 解锁羽翼飞行（Catch the Wind）",
            description: "开启哈比满阶转化（$harpy=6、$birdbuild=100），显示全套羽翼与鹰眼外观，并直接解锁飞行能力（$birdFly=1）。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "鹰身女妖", "哈比", "飞行", "羽翼", "Catch the Wind"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            { path: "V.settings.transformAnimalEnabled", value: true, label: "允许兽类转化" },
                            { path: "V.physicalTransform", value: 1, label: "兽类转化激活" },
                            { path: "V.harpy", value: 6, label: "哈比转化等级" },
                            { path: "V.birdbuild", value: 100, label: "哈比转化点数" },
                            { path: "V.birdFly", value: 1, label: "已学会羽翼飞行" },
                            { path: "V.transformationParts.bird.eyes", value: "default", label: "显示鹰眼" },
                            { path: "V.transformationParts.bird.malar", value: "default", label: "显示鹰颊纹" },
                            { path: "V.transformationParts.bird.tail", value: "default", label: "显示鹰尾羽" },
                            { path: "V.transformationParts.bird.plumage", value: "default", label: "显示鹰颈羽" },
                            { path: "V.transformationParts.bird.wings", value: "default", label: "显示鹰翼" },
                            { path: "V.transformationParts.traits.sharpEyes", value: "default", label: "显示锐眼" },
                            { path: "V.transformationParts.traits.mateForLife", value: "default", label: "终身伴侣特质" },
                        ],
                        summaryLabel: "激活鹰身女妖 Lv.6 满阶羽翼并解锁飞行 ($birdFly=1)",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_harpy_flight_scene",
            domainId: DOMAIN_ID,
            title: "鹰身女妖：与巨鹰双飞巡游直达",
            description: "联动剧情事件启动器直接体验与巨鹰高空双飞巡游场景（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["转化", "鹰身女妖", "飞行", "巨鹰", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:bird-tower-casual-flight",
                        mode: "sandbox",
                        label: "与巨鹰双飞巡游",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_fox_full",
            domainId: DOMAIN_ID,
            title: "狐狸转化满阶激活（狐耳 / 狐尾 / 颊毛 / 追逐）",
            description: "清除其他兽类转化冲突，直接开启狐狸满阶转化（$fox=6、$foxbuild=100）并启用狐耳、狐尾、颊毛与追逐本能。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "狐狸", "狐耳", "狐尾", "You Sly Fox"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            { path: "V.settings.transformAnimalEnabled", value: true, label: "允许兽类转化" },
                            { path: "V.physicalTransform", value: 1, label: "兽类转化激活" },
                            { path: "V.fox", value: 6, label: "狐狸转化等级" },
                            { path: "V.foxbuild", value: 100, label: "狐狸转化点数" },
                            { path: "V.transformationParts.fox.ears", value: "default", label: "显示狐耳" },
                            { path: "V.transformationParts.fox.tail", value: "default", label: "显示狐尾" },
                            { path: "V.transformationParts.fox.cheeks", value: "default", label: "显示狐颊毛" },
                            { path: "V.transformationParts.traits.fangs", value: "default", label: "显示獠牙" },
                            { path: "V.transformationParts.traits.sharpEyes", value: "default", label: "显示锐眼" },
                            { path: "V.transformationParts.traits.mateForLife", value: "default", label: "终身伴侣特质" },
                            { path: "V.transformationParts.traits.chase", value: "default", label: "追逐本能" },
                        ],
                        summaryLabel: "激活狐狸转化 Lv.6 满阶外观（狐耳/狐尾/颊毛/追逐）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_angel_full",
            domainId: DOMAIN_ID,
            title: "天使转化满阶激活（圣洁光环 + 天使羽翼）",
            description: "清除恶魔/堕天使冲突，开启天使满阶转化（$angel=6、$angelbuild=100）并恢复纯洁度至 1000。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "天使", "光环", "翅膀", "纯洁", "Angel"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearDivineAssignments(),
                            { path: "V.settings.transformDivineEnabled", value: true, label: "允许神圣/恶魔转化" },
                            { path: "V.specialTransform", value: 1, label: "神圣转化激活" },
                            { path: "V.angel", value: 6, label: "天使转化等级" },
                            { path: "V.angelbuild", value: 100, label: "天使转化点数" },
                            { path: "V.transformationParts.angel.halo", value: "default", label: "显示天使光环" },
                            { path: "V.transformationParts.angel.wings", value: "default", label: "显示天使羽翼" },
                        ],
                        summaryLabel: "激活天使转化 Lv.6（圣洁光环 + 天使羽翼）",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "purity", mode: "set", value: 1000 },
                },
            ],
        },
        {
            id: "yl_d04_tf_fallen_angel_full",
            domainId: DOMAIN_ID,
            title: "堕天使转化满阶激活（碎裂光环 + 黑化羽翼）",
            description: "切换至堕天使满阶形态（$fallenangel=4、$fallenbuild=50），解锁完整碎裂光环与强化黑翼外观（fallenplus）。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "堕天使", "黑翼", "碎裂光环", "Fallen Angel"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearDivineAssignments(),
                            { path: "V.settings.transformDivineEnabled", value: true, label: "允许神圣/恶魔转化" },
                            { path: "V.specialTransform", value: 1, label: "神圣转化激活" },
                            { path: "V.fallenangel", value: 4, label: "堕天使转化等级" },
                            { path: "V.fallenbuild", value: 50, label: "堕天使转化点数" },
                            { path: "V.transformationParts.fallenAngel.halo", value: "default", label: "显示碎裂光环" },
                            { path: "V.transformationParts.fallenAngel.wings", value: "fallenplus", label: "显示堕天使强化黑翼" },
                        ],
                        summaryLabel: "激活堕天使 Lv.4 满阶形态（碎裂光环 + 黑化羽翼）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_demon_full",
            domainId: DOMAIN_ID,
            title: "恶魔转化满阶激活（犄角 / 恶魔尾 / 蝠翼）",
            description: "清除天使/堕天使冲突，开启恶魔满阶转化（$demon=6、$demonbuild=100、$demonFeat=true）并显示全套恶魔部件。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "恶魔", "犄角", "蝠翼", "Demon"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearDivineAssignments(),
                            { path: "V.settings.transformDivineEnabled", value: true, label: "允许神圣/恶魔转化" },
                            { path: "V.specialTransform", value: 1, label: "恶魔转化激活" },
                            { path: "V.demon", value: 6, label: "恶魔转化等级" },
                            { path: "V.demonbuild", value: 100, label: "恶魔转化点数" },
                            { path: "V.demonFeat", value: true, label: "恶魔满阶标记" },
                            { path: "V.transformationParts.demon.horns", value: "default", label: "显示恶魔犄角" },
                            { path: "V.transformationParts.demon.tail", value: "default", label: "显示恶魔尾巴" },
                            { path: "V.transformationParts.demon.wings", value: "default", label: "显示恶魔蝠翼" },
                            { path: "V.transformationParts.traits.flaunting", value: "default", label: "恶魔炫耀特质" },
                        ],
                        summaryLabel: "激活恶魔转化 Lv.6 满阶外观（犄角/尾巴/蝠翼）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_clear_all",
            domainId: DOMAIN_ID,
            title: "清除全部 8 条转化并回归人类形态",
            description: "一次性清零猫、狼、奶牛、哈比、狐狸、天使、堕天使与恶魔全部等级与积累点数，关闭所有转化外观部件。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "清除转化", "回归人类", "重置外观"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearAnimalAssignments(),
                            ...clearDivineAssignments(),
                            { path: "V.physicalTransform", value: 0, label: "关闭兽类转化" },
                            { path: "V.specialTransform", value: 0, label: "关闭神圣/恶魔转化" },
                        ],
                        summaryLabel: "清除全部 8 条转化等级、点数与外观部件",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_demon_redemption_prep",
            domainId: DOMAIN_ID,
            title: "恶魔赎罪回归人类前置（The Path to Redemption）",
            description: "按 DoL 0.5.13.8 源码条件设定 $demon=1、$demonbuild=0、$demonFeat=true 与满纯洁度，下一次转化日检即触发恶魔消退并解锁赎罪成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "恶魔", "赎罪", "成就", "The Path to Redemption"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            ...clearDivineAssignments(),
                            { path: "V.settings.transformDivineEnabled", value: true, label: "允许神圣/恶魔转化" },
                            { path: "V.specialTransform", value: 1, label: "神圣转化活跃" },
                            { path: "V.demon", value: 1, label: "恶魔 1 阶待退化" },
                            { path: "V.demonbuild", value: 0, label: "恶魔点数清零" },
                            { path: "V.demonFeat", value: true, label: "曾达满阶恶魔标记" },
                        ],
                        summaryLabel: "备妥恶魔赎罪退化条件（下一次日检触发 demonDown0 解锁成就）",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "purity", mode: "set", value: 1000 },
                },
            ],
        },
        {
            id: "yl_d04_tf_demon_bukkake_frenzy_prep",
            domainId: DOMAIN_ID,
            title: "恶魔妓院狂欢秀疯狂前置（Bewitching Echoes）",
            description: "备妥满阶恶魔状态及妓院狂欢秀疯狂计数（$brothel_show_bukkake=30、$brothel_show_crazed=3、$brothel_show_security=6），满足 Bewitching Echoes 成就条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["转化", "恶魔", "妓院表演", "成就", "Bewitching Echoes"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.specialTransform", value: 1, label: "恶魔转化激活" },
                            { path: "V.demon", value: 6, label: "恶魔转化满阶" },
                            { path: "V.demonbuild", value: 100, label: "恶魔转化点数" },
                            { path: "V.brothel_show_bukkake", value: 30, label: "狂欢秀榨取计数" },
                            { path: "V.brothel_show_crazed", value: 3, label: "观众疯狂度" },
                            { path: "V.brothel_show_security", value: 6, label: "保安警报阶段" },
                        ],
                        summaryLabel: "备妥恶魔狂欢秀观众疯狂前置（Bewitching Echoes）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_demon_domus_preying",
            domainId: DOMAIN_ID,
            title: "恶魔夜袭宅邸街入户收割（含营救孤儿成就）",
            description: "刷新每日孤儿事件标记并直接进入宅邸街爬窗入户场景（Domus Window，可触发 The Value of Pain 营救孤儿线，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["转化", "恶魔", "入户收割", "孤儿", "The Value of Pain", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.specialTransform", value: 1, label: "恶魔转化激活" },
                            { path: "V.demon", value: 6, label: "恶魔满阶" },
                            { path: "V.demonbuild", value: 100, label: "恶魔点数" },
                            { path: "V.daily.demonWindowOrphan", value: 0, label: "重置今日孤儿事件标记" },
                        ],
                        summaryLabel: "备妥恶魔入户收割前置",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:domus-window",
                        mode: "sandbox",
                        label: "恶魔夜袭宅邸街入户收割",
                    },
                },
            ],
        },
        {
            id: "yl_d04_tf_demon_encounter_scene",
            domainId: DOMAIN_ID,
            title: "恶魔传送门遭遇测试直达（Demon Start）",
            description: "安全脱战后直接进入原版校园走廊恶魔传送门遭遇测试场景（Demon Start，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["转化", "恶魔", "遭遇", "调试场景", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Demon Start",
                        label: "恶魔传送门遭遇测试",
                        preSetup: { endCombat: true, location: "school" },
                    },
                },
            ],
        },

        // =========================================================================
        // 2. 人类 / 兽类 / NPC 妊娠、医院 B 超、分娩、育儿室、狼洞与寄生虫容器图鉴 (12 presets)
        // =========================================================================
        {
            id: "yl_d04_preg_enable_all_and_ovulate",
            domainId: DOMAIN_ID,
            title: "开启全类型妊娠模式并切入排卵高峰（DoL 0.5.13.8）",
            description: "同步启用人类、兽类、蛋生、肛门、NPC 与寄生虫妊娠开关，解除产后恢复期并直达排卵日，同时降低主要 NPC 避孕抗拒并解锁全种类子女玩具与狼幼崽洞。",
            kind: "action",
            executionKind: "instant",
            tags: ["妊娠", "怀孕", "排卵", "育儿", "NPC怀孕", "狼幼崽洞"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.settings.playerPregnancyHumanEnabled", value: true, label: "允许主角人类妊娠" },
                            { path: "V.settings.playerPregnancyBeastEnabled", value: true, label: "允许主角兽类妊娠" },
                            { path: "V.settings.playerPregnancyEggLayingEnabled", value: true, label: "允许蛋生妊娠" },
                            { path: "V.settings.nnpcPregnancyEnabled", value: true, label: "允许具名 NPC 妊娠" },
                            { path: "V.settings.npcPregnancyEnabled", value: true, label: "允许随机 NPC 妊娠" },
                            { path: "V.settings.npcAnalPregnancyEnabled", value: true, label: "允许 NPC 肛门妊娠" },
                            { path: "V.settings.analPregnancyEnabled", value: true, label: "允许主角肛门妊娠" },
                            { path: "V.settings.parasitePregnancyEnabled", value: true, label: "允许寄生虫妊娠" },
                            { path: "V.settings.breastFeedingEnabled", value: true, label: "允许哺乳育儿" },
                            { path: "V.disableImpregnation", value: false, label: "解除受孕屏蔽" },
                            { path: "V.disableNormalImpregnation", value: false, label: "解除正常受孕屏蔽" },
                            { path: "V.sexStats.vagina.menstruation.running", value: true, label: "生理周期运行" },
                            { path: "V.sexStats.vagina.menstruation.currentState", value: "normal", label: "生理周期恢复正常" },
                            { path: "V.sexStats.vagina.menstruation.currentDay", value: 15, label: "生理周期设至排卵高峰" },
                            { path: "V.sexStats.vagina.menstruation.recoveryTime", value: null, label: "清零产后恢复期" },
                            { path: "V.sexStats.pills.pills.contraceptive.doseTaken", value: 0, label: "清除避孕药效" },
                            { path: "V.pregnancyStats.humanToysUnlocked", value: true, label: "解锁人类婴儿玩具" },
                            { path: "V.pregnancyStats.wolfToysUnlocked", value: true, label: "解锁狼幼崽玩具" },
                            { path: "V.pregnancyStats.hawkToysUnlocked", value: true, label: "解锁鹰雏玩具" },
                            { path: "V.pregnancyStats.orphanageMilkBottles", value: 10, label: "补充孤儿院奶瓶" },
                            { path: "V.knowsAboutDen", value: 1, label: "解锁狼群幼崽洞穴入口" },
                        ],
                        summaryLabel: "启用全妊娠模式、切入排卵高峰并解锁全育儿玩具与狼幼崽洞",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Robin", stats: { pregnancyAvoidance: 0 }, label: "罗宾取消避孕倾向" },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Whitney", stats: { pregnancyAvoidance: 0 }, label: "惠特尼取消避孕倾向" },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Alex", stats: { pregnancyAvoidance: 0 }, label: "艾利克斯取消避孕倾向" },
                },
            ],
        },
        {
            id: "yl_d04_preg_contraception_and_reset",
            domainId: DOMAIN_ID,
            title: "绝对避孕防护 + 清除待受孕残留并重置生理周期",
            description: "拉满避孕药剂效（2 剂 100% 阻断）并清空待着床记录、体内精液残留与晨吐症状，在不破坏现有 $pregnancies/$childRecords 历史的前提下安全重置生理周期。",
            kind: "action",
            executionKind: "instant",
            tags: ["妊娠", "避孕", "重置周期", "清除孕吐"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.sexStats.pills.pills.contraceptive.doseTaken", value: 2, label: "避孕药满剂效(100%)" },
                            { path: "V.disableImpregnation", value: true, label: "临时阻断受孕" },
                            { path: "V.pendingPregnancies.vagina", value: null, label: "清空阴道待着床" },
                            { path: "V.pendingPregnancies.anus", value: null, label: "清空肛门待着床" },
                            { path: "V.cumLoads.vagina", value: [], label: "清空阴道精液负荷" },
                            { path: "V.cumLoads.anus", value: [], label: "清空肛门精液负荷" },
                            { path: "V.sexStats.vagina.menstruation.currentState", value: "normal", label: "周期状态正常" },
                            { path: "V.sexStats.vagina.menstruation.recoveryTime", value: null, label: "清零产后恢复时间" },
                            { path: "V.pregnancyStats.morningSicknessGeneral", value: 0, label: "清除日常孕吐" },
                            { path: "V.pregnancyStats.morningSicknessWaking", value: 0, label: "清除晨起孕吐" },
                        ],
                        summaryLabel: "启用绝对避孕防护、清空待着床残留并重置生理周期",
                    },
                },
            ],
        },
        {
            id: "yl_d04_preg_hospital_ultrasound_scene",
            domainId: DOMAIN_ID,
            title: "医院产检 B 超直达（DoL 0.5.13.8 新妊娠结构）",
            description: "联动剧情事件启动器直接进入医院产检 B 超场景，自动备妥 DoL 0.5.13.8 规范的 $pregnancies 与 $childRecords 数据（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["妊娠", "医院", "B超", "产检", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pregnancy-ultrasound",
                        mode: "sandbox",
                        label: "医院产检 B 超",
                    },
                },
            ],
        },
        {
            id: "yl_d04_preg_hospital_birth_scene",
            domainId: DOMAIN_ID,
            title: "医院分娩与新生儿命名登记直达",
            description: "联动剧情事件启动器直接进入医院分娩流程，体验新生儿命名登记与产后成就判定（Miracle of Life 等，L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["妊娠", "分娩", "医院", "育儿", "Miracle of Life", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:pregnancy-birth-hospital",
                        mode: "sandbox",
                        label: "医院分娩",
                    },
                },
            ],
        },
        {
            id: "yl_d04_preg_wolf_and_npc_scene",
            domainId: DOMAIN_ID,
            title: "狼洞妊娠：黑狼展示孕肚与产崽线直达",
            description: "联动剧情事件启动器点播黑狼展示孕肚事件，同时备妥狼洞妊娠上下文与 NPC 育儿数据（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["妊娠", "狼洞", "黑狼", "NPC怀孕", "First Fatherhood", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:wolfcaveevent:blackwolfpresentspregnancytoplayer",
                        mode: "live",
                        label: "黑狼展示孕肚",
                    },
                },
            ],
        },
        {
            id: "yl_d04_preg_nursery_scene",
            domainId: DOMAIN_ID,
            title: "育儿室与子女照料直达（含狼洞幼崽解锁）",
            description: "解锁全物种子女玩具与狼洞幼崽室入口后，直接进入育儿室互动界面（Childrens Home，L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["育儿", "育儿室", "子女", "狼洞幼崽", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.knowsAboutDen", value: 1, label: "解锁狼群幼崽洞穴" },
                            { path: "V.pregnancyStats.humanToysUnlocked", value: true, label: "解锁人类婴儿玩具" },
                            { path: "V.pregnancyStats.wolfToysUnlocked", value: true, label: "解锁狼幼崽玩具" },
                            { path: "V.pregnancyStats.hawkToysUnlocked", value: true, label: "解锁鹰雏玩具" },
                            { path: "V.pregnancyStats.orphanageMilkBottles", value: 10, label: "补充奶瓶储备" },
                        ],
                        summaryLabel: "备妥育儿室奶瓶与全物种玩具解锁",
                    },
                },
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:childrens-home",
                        mode: "sandbox",
                        label: "育儿室",
                    },
                },
            ],
        },
        {
            id: "yl_d04_preg_bailey_labour_prep",
            domainId: DOMAIN_ID,
            title: "贝利收租临产打断前置（Pregnant Pause）",
            description: "将贝利收租倒计时调至今日到期并开启人类妊娠开关，配足临产条件后前往孤儿院触发收租对峙即可打断收租解锁 Pregnant Pause 成就。",
            kind: "action",
            executionKind: "instant",
            tags: ["妊娠", "贝利", "房租", "临产", "成就", "Pregnant Pause"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.rentTime", value: 0, label: "贝利收租今日到期" },
                            { path: "V.settings.playerPregnancyHumanEnabled", value: true, label: "允许主角人类妊娠" },
                            { path: "V.pregnancyStats.humanToysUnlocked", value: true, label: "解锁育儿玩具" },
                        ],
                        summaryLabel: "备妥贝利收租临产打断（Pregnant Pause）前置条件",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Bailey", stats: { init: 1 }, label: "确认贝利已初始化" },
                },
            ],
        },
        {
            id: "yl_d04_preg_belly_test_scene",
            domainId: DOMAIN_ID,
            title: "孕肚外观预览与调试场景直达",
            description: "安全脱战后直接进入 DoL 0.5.13.8 原版孕肚外观分级调试场景（Pregnancy Belly Test，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["妊娠", "孕肚", "外观", "调试场景", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Pregnancy Belly Test",
                        label: "孕肚外观测试场景",
                        preSetup: {
                            endCombat: true,
                            vars: { "V.sexstart": 1 },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d04_parasite_broodmother_and_notebook",
            domainId: DOMAIN_ID,
            title: "寄生虫满槽母体 + 受精待产 + 容器满级与全 14 种图鉴",
            description: "开启寄生虫 4 槽母体（motherStatus=2）、植入 4 种已受精完美活跃度寄生体（含鳗鱼/史莱姆/蠕虫/苍白触手，speed=50 满足 Top Broodmother Host）、升满卧室鱼缸并解锁全 14 物种 + 2 变种图鉴（Broodmother Zoologist）。",
            kind: "action",
            executionKind: "instant",
            tags: ["寄生虫", "母体", "培育容器", "鱼缸", "图鉴", "Broodmother"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.settings.parasitePregnancyEnabled", value: true, label: "允许寄生虫妊娠" },
                            { path: "V.settings.parasitesEnabled", value: true, label: "允许寄生虫" },
                            { path: "V.pregnancyStats.parasiteDoctorEvents", value: 4, label: "寄生虫诊疗进度满级" },
                            { path: "V.pregnancyStats.parasiteBook", value: 3, label: "已购寄生虫图鉴笔记本" },
                            { path: "V.sexStats.anus.pregnancy.motherStatus", value: 2, label: "母体 4 槽形态" },
                            { path: "V.sexStats.anus.pregnancy.parasiteFeltMovement", value: true, label: "已察觉胎动可立即分娩" },
                            { path: "V.sexStats.anus.pregnancy.type", value: "parasite", label: "肠道寄生虫妊娠类型" },
                            {
                                path: "V.sexStats.anus.pregnancy.fetus",
                                value: [
                                    { creature: "Pale Tentacle", fertilised: true, daysLeft: 0, timeLeft: 1, stats: { growth: 12, speed: 50, gender: "Hermaphrodite", lastEgg: 4 } },
                                    { creature: "Eel", fertilised: true, daysLeft: 0, timeLeft: 1, stats: { growth: 10, speed: 55, gender: "Female" } },
                                    { creature: "Slime", fertilised: true, daysLeft: 0, timeLeft: 1, stats: { growth: 11, speed: 52, gender: "Female" } },
                                    { creature: "Worm", fertilised: true, daysLeft: 0, timeLeft: 1, stats: { growth: 9, speed: 58, gender: "Male" } },
                                ],
                                label: "4 种已受精待产完美寄生体",
                                valueLabel: "苍白触手 / 鳗鱼 / 史莱姆 / 蠕虫（完美活跃度）",
                            },
                            { path: "V.container.home.name", value: "Huge Fish Tank", label: "卧室巨型鱼缸" },
                            { path: "V.container.home.decorations", value: "Exotic Decorations", label: "奇异鱼缸装饰" },
                            { path: "V.container.home.maxCount", value: 4, label: "鱼缸容量" },
                            { path: "V.container.home.maxDaysWithoutFood", value: 14, label: "鱼缸自动喂食天数" },
                            { path: "V.container.home.daysSinceFed", value: 0, label: "卧室鱼缸已喂养" },
                            { path: "V.container.home.upgrades.capacity", value: 3, label: "鱼缸容量升级" },
                            { path: "V.container.home.upgrades.foodStorage", value: 3, label: "鱼缸储粮升级" },
                            { path: "V.container.home.upgrades.luxury", value: 2, label: "鱼缸装饰升级" },
                            { path: "V.container.lake.daysSinceFed", value: 0, label: "湖泊池塘已喂养" },
                            { path: "V.container.farm.daysSinceFed", value: 0, label: "农场寄生虫谷仓已喂养" },
                        ],
                        summaryLabel: "备妥 4 槽母体完美活跃寄生体并升级培育容器",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pregnancyStats.parasiteTypesSeen",
                        items: ALL_14_PARASITE_TYPES,
                        label: "补全 14 种寄生虫图鉴记录",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: {
                        path: "V.pregnancyStats.parasiteVariantsSeen",
                        items: ["Pale", "Metal"],
                        label: "补全 Pale / Metal 2 种寄生虫变种图鉴",
                    },
                },
            ],
        },
        {
            id: "yl_d04_parasite_givebirth_scene",
            domainId: DOMAIN_ID,
            title: "寄生体分娩与容器收录直达（GiveBirth）",
            description: "联动剧情事件启动器直接进入寄生体分娩结算场景，可将产出的寄生体收入培育容器或装入便携容器出售（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["寄生虫", "分娩", "培育容器", "GiveBirth", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:givebirth",
                        mode: "sandbox",
                        label: "寄生体分娩",
                    },
                },
            ],
        },
        {
            id: "yl_d04_parasite_body_clear_all",
            domainId: DOMAIN_ID,
            title: "一键清除全部体表、贞操槽与体内寄生虫",
            description: "卸除胸/乳头/私处/腹部/臀部等全部体表寄生虫、贞操装置内寄生虫及体内未分娩寄生体（保留双耳史莱姆由专用预设独立管理）。",
            kind: "action",
            executionKind: "instant",
            tags: ["寄生虫", "清除寄生虫", "体表寄生虫", "贞操寄生虫"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.parasite.nipples", value: {}, label: "乳头寄生虫" },
                            { path: "V.parasite.breasts", value: {}, label: "胸部寄生虫" },
                            { path: "V.parasite.penis", value: {}, label: "阴茎寄生虫" },
                            { path: "V.parasite.clit", value: {}, label: "阴蒂寄生虫" },
                            { path: "V.parasite.tummy", value: {}, label: "腹部寄生虫" },
                            { path: "V.parasite.back", value: {}, label: "背部寄生虫" },
                            { path: "V.parasite.bottom", value: {}, label: "臀部寄生虫" },
                            { path: "V.parasite.anus", value: {}, label: "肛门寄生虫" },
                            { path: "V.parasite.vagina", value: {}, label: "阴道寄生虫" },
                            { path: "V.parasite.labia", value: {}, label: "阴唇寄生虫" },
                            { path: "V.parasite.balls", value: {}, label: "睾丸寄生虫" },
                            { path: "V.parasite.left_thigh", value: {}, label: "左大腿寄生虫" },
                            { path: "V.parasite.right_thigh", value: {}, label: "右大腿寄生虫" },
                            { path: "V.parasite.left_foot", value: {}, label: "左足寄生虫" },
                            { path: "V.parasite.right_foot", value: {}, label: "右足寄生虫" },
                            { path: "V.parasite.left_arm", value: {}, label: "左臂寄生虫" },
                            { path: "V.parasite.right_arm", value: {}, label: "右臂寄生虫" },
                            { path: "V.parasite.left_hand", value: {}, label: "左手寄生虫" },
                            { path: "V.parasite.right_hand", value: {}, label: "右手寄生虫" },
                            { path: "V.parasite.face", value: {}, label: "面部寄生虫" },
                            { path: "V.parasite.mouth", value: {}, label: "口腔寄生虫" },
                            { path: "V.parasite.hair", value: {}, label: "发间寄生虫" },
                            { path: "V.parasite.urchin", value: [], label: "海胆列表" },
                            { path: "V.parasite.slime", value: [], label: "史莱姆列表" },
                            { path: "V.parasite.maggot", value: [], label: "蛆虫列表" },
                            { path: "V.parasite.parasite", value: [], label: "特殊寄生体列表" },
                            { path: "V.penilechastityparasite", value: 0, label: "阴茎贞操寄生虫" },
                            { path: "V.vaginalchastityparasite", value: 0, label: "阴道贞操寄生虫" },
                            { path: "V.analchastityparasite", value: 0, label: "肛门贞操寄生虫" },
                            { path: "V.sexStats.anus.pregnancy.fetus", value: [], label: "肠道寄生体列表" },
                            { path: "V.sexStats.anus.pregnancy.type", value: null, label: "肠道寄生状态" },
                            { path: "V.sexStats.vagina.pregnancy.fetus", value: [], label: "阴道寄生体列表" },
                            { path: "V.sexStats.vagina.pregnancy.type", value: null, label: "阴道寄生状态" },
                        ],
                        summaryLabel: "已清除全部体表、贞操内与体内寄生虫",
                    },
                },
            ],
        },
        {
            id: "yl_d04_parasite_hospital_removal_scene",
            domainId: DOMAIN_ID,
            title: "医院哈珀寄生虫电疗清除手术直达",
            description: "直接前往医院哈珀医生诊室开启体表寄生虫电疗清除流程（Hospital Parasite，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["寄生虫", "医院", "哈珀", "清除手术", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Hospital Parasite",
                        label: "医院寄生虫清除手术",
                        preSetup: { endCombat: true, location: "hospital" },
                    },
                },
            ],
        },

        // =========================================================================
        // 3. 耳史莱姆指令完成 / 压制 / 拔除 / 融合态 & 自慰围观控制 (5 presets)
        // =========================================================================
        {
            id: "yl_d04_earslime_calm_and_complete",
            domainId: DOMAIN_ID,
            title: "耳史莱姆指令完成与压制（清任务 / 清震动 / 免惩罚）",
            description: "保留耳史莱姆寄宿的同时，立即清空当前强制指令（$earSlime.event）、违抗冷却、震动惩罚、禁止入睡与裸睡限制。",
            kind: "action",
            executionKind: "instant",
            tags: ["耳史莱姆", "压制", "完成指令", "免惩罚", "earSlime"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.earSlime.event", value: "", label: "清空当前耳史莱姆任务" },
                            { path: "V.earSlime.eventTimer", value: 0, label: "清零任务计时" },
                            { path: "V.earSlime.eventLength", value: 0, label: "清零任务时长" },
                            { path: "V.earSlime.defyCooldown", value: 0, label: "清零违抗惩罚冷却" },
                            { path: "V.earSlime.vibration", value: 0, label: "关闭震动惩罚" },
                            { path: "V.earSlime.alwaysSleepNaked", value: false, label: "解除强制裸睡" },
                            { path: "V.earSlime.noSleep", value: false, label: "解除禁睡限制" },
                            { path: "V.corruptionMasturbation", value: false, label: "解除强控自慰" },
                            { path: "V.corruptionMasturbationCount", value: 0, label: "清零强控自慰计数" },
                        ],
                        summaryLabel: "已压制耳史莱姆强制指令、震动惩罚与禁睡限制",
                    },
                },
            ],
        },
        {
            id: "yl_d04_earslime_purge_complete",
            domainId: DOMAIN_ID,
            title: "彻底拔除双耳史莱姆并重置堕落与生长",
            description: "对照 DoL 0.5.13.8 湖底祭坛与 resetEarSlime 源码，完整移除左右耳史莱姆并清零 $earSlime 全部堕落度、生长度与限制状态。",
            kind: "action",
            executionKind: "instant",
            tags: ["耳史莱姆", "拔除", "清除", "净化", "earSlime"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.parasite.left_ear", value: {}, label: "移除左耳史莱姆" },
                            { path: "V.parasite.right_ear", value: {}, label: "移除右耳史莱姆" },
                            { path: "V.earSlime.days", value: 0, label: "寄宿天数清零" },
                            { path: "V.earSlime.corruption", value: 0, label: "堕落度清零" },
                            { path: "V.earSlime.growth", value: 0, label: "生长度清零" },
                            { path: "V.earSlime.focus", value: "none", label: "偏好重置" },
                            { path: "V.earSlime.event", value: "", label: "任务清空" },
                            { path: "V.earSlime.eventTimer", value: 0, label: "任务计时清零" },
                            { path: "V.earSlime.eventLength", value: 0, label: "任务时长清零" },
                            { path: "V.earSlime.defyCooldown", value: 0, label: "违抗冷却清零" },
                            { path: "V.earSlime.dreamRejected", value: 0, label: "梦境抗拒清零" },
                            { path: "V.earSlime.vibration", value: 0, label: "震动清零" },
                            { path: "V.earSlime.lastVibration", value: 0, label: "上次震动清零" },
                            { path: "V.earSlime.alwaysSleepNaked", value: false, label: "解除强制裸睡" },
                            { path: "V.earSlime.noSleep", value: false, label: "解除禁睡限制" },
                            { path: "V.earSlime.promiscuity", value: 0, label: "记录淫乱度清零" },
                            { path: "V.earSlime.deviancy", value: 0, label: "记录异种癖清零" },
                            { path: "V.earSlime.exhibitionism", value: 0, label: "记录暴露度清零" },
                            { path: "V.corruptionMasturbation", value: false, label: "解除强控自慰" },
                            { path: "V.corruptionMasturbationCount", value: 0, label: "强控自慰计数清零" },
                        ],
                        summaryLabel: "已彻底拔除双耳史莱姆并重置全部堕落与生长数据",
                    },
                },
            ],
        },
        {
            id: "yl_d04_earslime_amalgam_max",
            domainId: DOMAIN_ID,
            title: "耳史莱姆满堕落满生长融合态（Lover / Amalgam）",
            description: "为双耳寄宿史莱姆并将堕落度设为 100、生长度设为 200，满足 Ear Slime Lover 与 Ear Slime Amalgam 两项特殊成就触发条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["耳史莱姆", "融合", "成就", "Ear Slime Lover", "Ear Slime Amalgam"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.settings.slimesEnabled", value: true, label: "启用史莱姆内容" },
                            { path: "V.parasite.left_ear.name", value: "slime", label: "左耳史莱姆寄宿" },
                            { path: "V.parasite.right_ear.name", value: "slime", label: "右耳史莱姆寄宿" },
                            { path: "V.earSlime.corruption", value: 100, label: "耳史莱姆堕落度 100" },
                            { path: "V.earSlime.growth", value: 200, label: "耳史莱姆生长度 200" },
                            { path: "V.earSlime.days", value: 30, label: "寄宿天数 30" },
                            { path: "V.earSlime.focus", value: "mixed", label: "双向偏好 (mixed)" },
                            { path: "V.earSlime.defyCooldown", value: 0, label: "清零违抗惩罚" },
                        ],
                        summaryLabel: "已设为双耳史莱姆满堕落(100)与满生长(200)融合态",
                    },
                },
            ],
        },
        {
            id: "yl_d04_earslime_classroom_scene",
            domainId: DOMAIN_ID,
            title: "耳史莱姆课堂指令事件直达",
            description: "联动剧情事件启动器直接体验校园课堂耳史莱姆强令逃课/自慰事件结算（School Lesson Slime，L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["耳史莱姆", "课堂", "校园", "触发场景"],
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
        {
            id: "yl_d04_masturbation_audience_clear",
            domainId: DOMAIN_ID,
            title: "自慰围观人数清零与耳史莱姆强控脱困",
            description: "清零当前自慰围观人数（$masturbationAudience=0）、关闭互动围观并解除耳史莱姆强制自慰锁控（$corruptionMasturbation=false）。",
            kind: "action",
            executionKind: "instant",
            tags: ["自慰", "围观控制", "耳史莱姆", "脱困", "masturbationAudience"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.masturbationAudience", value: 0, label: "自慰围观人数清零" },
                            { path: "V.masturbationAudienceMutualAllowed", value: false, label: "禁止围观者互动" },
                            { path: "V.corruptionMasturbation", value: false, label: "解除史莱姆强控自慰" },
                            { path: "V.corruptionMasturbationCount", value: 0, label: "清零强控计数" },
                            { path: "V.slimeAudience", value: false, label: "关闭史莱姆围观标记" },
                        ],
                        summaryLabel: "已清零自慰围观人数并解除耳史莱姆自慰强控",
                    },
                },
            ],
        },

        // =========================================================================
        // 4. 催眠等级、全 9 项催眠特质管理与格威兰森林催眠辅导 (4 presets)
        // =========================================================================
        {
            id: "yl_d04_hypnosis_clear_all",
            domainId: DOMAIN_ID,
            title: "清除全部催眠深度与全部 9 项催眠特质",
            description: "清零催眠等级（$hypnosis=0）、移除全部 $hypnosis_traits 特质与计时器并解除恍惚状态（$trance=0）。",
            kind: "action",
            executionKind: "instant",
            tags: ["催眠", "清除催眠", "清醒", "特质", "hypnosis"],
            recommended: true,
            steps: [
                {
                    blockId: "trait_clear_hypnosis",
                    params: { target: "all" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.hypnosisTimers", value: {}, label: "清空催眠计时器" },
                            { path: "V.harper_appointments.hypnosis", value: 0, label: "清零哈珀催眠预约计数" },
                            { path: "V.trance", value: 0, label: "解除恍惚状态" },
                        ],
                        summaryLabel: "清空催眠计时器并解除恍惚状态",
                    },
                },
            ],
        },
        {
            id: "yl_d04_hypnosis_full_traits_prep",
            domainId: DOMAIN_ID,
            title: "开启催眠并设定全 9 项催眠特质与格威兰辅导就绪",
            description: "启用催眠开关并将 $hypnosis 设为 5，写入 DoL 0.5.13.8 全部 9 项催眠特质（cover/deviancy/devotion/insight/peace/scream/silence/slumber/suggestion），同时备妥格威兰当日催眠委托就绪。",
            kind: "action",
            executionKind: "instant",
            tags: ["催眠", "催眠特质", "格威兰", "安神", "缄默", "hypnosis_traits"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.settings.hypnosisEnabled", value: true, label: "启用催眠机制" },
                            { path: "V.hypnosis", value: 5, label: "催眠深度 Lv.5" },
                            { path: "V.hypnosis_traits.suggestion", value: 5, label: "暗示特质 (suggestion)" },
                            { path: "V.hypnosis_traits.scream", value: 5, label: "尖叫特质 (scream)" },
                            { path: "V.hypnosis_traits.cover", value: 5, label: "遮掩特质 (cover)" },
                            { path: "V.hypnosis_traits.deviancy", value: 5, label: "异种癖特质 (deviancy)" },
                            { path: "V.hypnosis_traits.peace", value: 5, label: "安神特质 (peace)" },
                            { path: "V.hypnosis_traits.silence", value: 5, label: "缄默特质 (silence)" },
                            { path: "V.hypnosis_traits.slumber", value: 5, label: "安眠特质 (slumber)" },
                            { path: "V.hypnosis_traits.insight", value: 5, label: "洞察特质 (insight)" },
                            { path: "V.hypnosis_traits.devotion", value: 5, label: "虔诚特质 (devotion)" },
                            { path: "V.gwylan.progress", value: 2, label: "格威兰进度就绪" },
                            { path: "V.gwylan.timer.petBed", value: 0, label: "格威兰计时对象就绪" },
                            { path: "V.gwylan.request.items", value: [], label: "格威兰委托对象就绪" },
                            { path: "V.gwylan.requestDone", value: true, label: "格威兰前置委托已完成" },
                            { path: "V.daily.gwylan.hypnosis", value: 0, label: "刷新格威兰今日催眠次数" },
                        ],
                        summaryLabel: "设定催眠 Lv.5 与全 9 项催眠特质并备妥格威兰辅导前置",
                    },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Gwylan", stats: { init: 1 }, label: "确认格威兰 NPC 已初始化" },
                },
            ],
        },
        {
            id: "yl_d04_hypnosis_gwylan_scene",
            domainId: DOMAIN_ID,
            title: "格威兰森林安神与催眠辅导直达",
            description: "联动剧情事件启动器直接进入格威兰森林商店催眠辅导流程（Gwylan Hypnosis Start，L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["催眠", "格威兰", "森林商店", "安神", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:gwylan-hypnosis-start",
                        mode: "live",
                        label: "格威兰森林安神与催眠辅导",
                    },
                },
            ],
        },
        {
            id: "yl_d04_hypnotist_test_scene",
            domainId: DOMAIN_ID,
            title: "催眠师遭遇演练直达（Hypnotist Test）",
            description: "安全脱战并启用催眠与触手开关后，直接进入 DoL 0.5.13.8 原版催眠师战斗演练菜单（Hypnotist Test，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["催眠", "催眠师", "演练", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Hypnotist Test",
                        label: "催眠师遭遇演练",
                        preSetup: {
                            endCombat: true,
                            vars: {
                                "V.settings.hypnosisEnabled": true,
                                "V.settings.tentaclesEnabled": true,
                            },
                        },
                    },
                },
            ],
        },

        // =========================================================================
        // 5. 全部 10 大主题噩梦精准触发与抑制 (12 presets)
        // =========================================================================
        {
            id: "yl_d04_nightmare_suppress_all",
            domainId: DOMAIN_ID,
            title: "抑制全部 10 大睡眠噩梦并清空触发标记",
            description: "关闭噩梦特质（$nightmares=0）、将噩梦冷却延长至 99 天并清除怨灵噩梦标记（$wraith.nightmare=0），保证安稳睡眠。",
            kind: "action",
            executionKind: "instant",
            tags: ["噩梦", "屏蔽噩梦", "安眠", "睡眠", "nightmares"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.nightmares", value: 0, label: "关闭噩梦状态" },
                            { path: "V.nightmareTimer", value: 99, label: "噩梦冷却设为 99 天" },
                            { path: "V.wraith.nightmare", value: 0, label: "关闭怨灵噩梦标记" },
                        ],
                        summaryLabel: "已屏蔽全部 10 大睡眠噩梦与怨灵噩梦",
                    },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_unlock_all_prereqs",
            domainId: DOMAIN_ID,
            title: "一键备妥全部 10 大主题噩梦自然触发前置",
            description: "严格对照 special-nightmares/widgets.twee 激活 $nightmares=1、清零冷却 $nightmareTimer=0，并补齐伊甸/巨鹰/艾利克斯/哈珀/堕落悉尼/怨灵/女巫/写字楼/格威兰/矿井全部 10 条噩梦前置条件。",
            kind: "action",
            executionKind: "instant",
            tags: ["噩梦", "10大噩梦", "前置条件", "夜梦"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.nightmares", value: 1, label: "激活噩梦状态" },
                            { path: "V.nightmareTimer", value: 0, label: "噩梦冷却清零" },
                            { path: "V.controlled", value: 0, label: "解除控制态屏蔽" },
                            { path: "V.settings.tentaclesEnabled", value: true, label: "启用触手(悉尼噩梦前置)" },
                            { path: "V.syndromebird", value: 1, label: "巨鹰综合征(巨鹰噩梦前置)" },
                            { path: "V.asylumstatus", value: 50, label: "精神病院记录(哈珀噩梦前置)" },
                            { path: "V.wraithPrison.state", value: "present", label: "怨灵监牢状态就绪" },
                            { path: "V.wraithPrison.timer", value: 0, label: "怨灵监牢计时" },
                            { path: "V.wraithPrison.timePassed", value: 0, label: "怨灵监牢经过时间" },
                            { path: "V.wraithPrison.search", value: 0, label: "怨灵监牢搜索状态" },
                            { path: "V.wraithPrison.possession", value: false, label: "怨灵监牢附身标记" },
                            { path: "V.wraithPrison.masturbation", value: false, label: "怨灵监牢自慰标记" },
                            { path: "V.wraithPrison.vision", value: true, label: "怨灵幻象(怨灵噩梦前置)" },
                            { path: "V.hcEndings", value: 1, label: "绝望循环结局(女巫噩梦前置)" },
                            { path: "V.daily.officeHoursWorked", value: 4, label: "今日写字楼工时(写字楼噩梦前置)" },
                            { path: "V.hypnosis_traits.slumber", value: 1, label: "安眠特质(格威兰噩梦前置)" },
                            { path: "V.hypnosis_traits.devotion", value: 3, label: "虔诚特质(格威兰噩梦前置)" },
                            { path: "V.mine", value: 1, label: "矿井记录(矿井噩梦前置)" },
                        ],
                        summaryLabel: "备妥全部 10 大主题噩梦自然触发前置与冷却清零",
                    },
                },
                {
                    blockId: "array_add_unique",
                    params: { path: "V.sydneySeen", item: "corruptroom", label: "记录堕落悉尼房间事件" },
                },
                {
                    blockId: "array_add_unique",
                    params: { path: "V.gwylanSeen", item: "yearning", label: "记录格威兰渴求事件" },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Eden", stats: { love: 160 }, label: "伊甸好感达标(>140)" },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Alex", stats: { love: 50 }, label: "艾利克斯好感达标(>=10)" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_eden",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ①：伊甸阴影噩梦直达",
            description: "直接进入「Nightmare Eden」小屋阴影主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "伊甸", "Eden", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-eden", mode: "sandbox", label: "噩梦 · 伊甸" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_bird",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ②：巨鹰高塔噩梦直达",
            description: "直接进入「Nightmare Bird」高塔坠落主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "巨鹰", "鸟塔", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-bird", mode: "sandbox", label: "噩梦 · 巨鹰" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_alex",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ③：艾利克斯农场噩梦直达",
            description: "直接进入「Nightmare Alex」农庄主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "艾利克斯", "农场", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-alex", mode: "sandbox", label: "噩梦 · 艾利克斯" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_harper",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ④：哈珀医生手术台噩梦直达",
            description: "直接进入「Nightmare Harper」精神病院主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "哈珀", "疯人院", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-harper", mode: "sandbox", label: "噩梦 · 哈珀医生" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_corrupt_sydney",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑤：堕落悉尼触手噩梦直达",
            description: "直接进入「Nightmare Corrupt Sydney」堕落悉尼主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "悉尼", "堕落悉尼", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-corrupt-sydney", mode: "sandbox", label: "噩梦 · 堕落悉尼" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_wraith",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑥：象牙怨灵淹溺噩梦直达",
            description: "直接进入「Nightmare Wraith」古神殿洪水与象牙怨灵主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "象牙怨灵", "Wraith", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-wraith", mode: "sandbox", label: "噩梦 · 苍白怨灵" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_witch",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑦：女巫绝望循环噩梦直达",
            description: "直接进入「Nightmare Witch」Hopeless Cycle 绝望循环主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "女巫", "绝望循环", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-witch", mode: "sandbox", label: "噩梦 · 女巫" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_office",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑧：写字楼加班噩梦直达",
            description: "直接进入「Nightmare Office」写字楼工作主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "写字楼", "加班", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-office", mode: "sandbox", label: "噩梦 · 写字楼" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_gwylan",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑨：格威兰迷林噩梦直达",
            description: "直接进入「Nightmare Gwylan」格威兰与森林迷雾主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "格威兰", "森林", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-gwylan", mode: "sandbox", label: "噩梦 · 格威兰" },
                },
            ],
        },
        {
            id: "yl_d04_nightmare_mine",
            domainId: DOMAIN_ID,
            title: "主题噩梦 ⑩：深渊矿井噩梦直达",
            description: "直接进入「Nightmare Mine」深渊矿井主题噩梦（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["噩梦", "10大噩梦", "矿井", "深渊", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: { eventId: "dol-0.5.13.8:nightmare:nightmare-mine", mode: "sandbox", label: "噩梦 · 深渊矿井" },
                },
            ],
        },

        // =========================================================================
        // 6. 超自然：Ivory Wraith 镜面绑架、麋鹿街怨灵、《Schism》闪回、附身战与植物人 (7 presets)
        // =========================================================================
        {
            id: "yl_d04_wraith_activate_and_schism_prep",
            domainId: DOMAIN_ID,
            title: "象牙怨灵激活、血月召唤与《Schism》闪回前置",
            description: "初始化 Ivory Wraith 活跃追猎状态、切入 21:00 血月、拉满麋鹿街基地怨灵遭遇率并解锁湖底符文与监牢幻象前置（支持单步撤销）。",
            kind: "action",
            executionKind: "instant",
            tags: ["超自然", "象牙怨灵", "Ivory Wraith", "Schism", "血月", "麋鹿街"],
            recommended: true,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.wraith.init", value: 1, label: "初始化象牙怨灵" },
                            { path: "V.wraith.state", value: "active", label: "象牙怨灵进入活跃态" },
                            { path: "V.wraith.timer", value: 10, label: "怨灵现身计时" },
                            { path: "V.wraith.nightmare", value: 1, label: "激活怨灵噩梦" },
                            { path: "V.wraith.offspring", value: "", label: "清除苍白子嗣怒火标记" },
                            { path: "V.wraithCompoundCooldown", value: 0, label: "麋鹿街怨灵冷却清零" },
                            { path: "V.wraithCompoundChance", value: 100, label: "麋鹿街怨灵遭遇概率 100%" },
                            { path: "V.lakeRuin.rune", value: true, label: "解锁湖底遗迹符文(Schism前置)" },
                            { path: "V.wraithPrison.state", value: "present", label: "怨灵监牢状态就绪" },
                            { path: "V.wraithPrison.timer", value: 0, label: "监牢计时清零" },
                            { path: "V.wraithPrison.timePassed", value: 0, label: "监牢经过时间" },
                            { path: "V.wraithPrison.search", value: 0, label: "监牢搜索状态" },
                            { path: "V.wraithPrison.possession", value: false, label: "监牢附身标记" },
                            { path: "V.wraithPrison.masturbation", value: false, label: "监牢自慰标记" },
                            { path: "V.wraithPrison.vision", value: true, label: "解锁怨灵往昔幻象" },
                        ],
                        summaryLabel: "激活 Ivory Wraith 追猎、麋鹿街遭遇与《Schism》闪回前置",
                    },
                },
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 21, minute: 0, bloodmoon: true, moonstate: "evening", label: "切至 21:00 血月之夜" },
                },
                {
                    blockId: "set_npc_flags",
                    params: { npc: "Ivory Wraith", stats: { init: 1 }, label: "确认象牙怨灵 NPC 已初始化" },
                },
            ],
        },
        {
            id: "yl_d04_wraith_pacify_and_exorcise",
            domainId: DOMAIN_ID,
            title: "解除怨灵附身并平息象牙怨灵追猎与怒火",
            description: "立刻解除附身控制（$possessed=false）、补满自控力至 1000，并清空怨灵追猎计数、子嗣死亡怒火与近期遭遇冷却。",
            kind: "action",
            executionKind: "instant",
            tags: ["超自然", "象牙怨灵", "驱魔", "解除附身", "Wraith"],
            recommended: false,
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.possessed", value: false, label: "解除怨灵附身" },
                            { path: "V.wraith.state", value: "", label: "平息象牙怨灵追猎态" },
                            { path: "V.wraith.timer", value: 0, label: "清零现身计时" },
                            { path: "V.wraith.hunt", value: 0, label: "清零森林追猎" },
                            { path: "V.wraith.nightmare", value: 0, label: "关闭怨灵噩梦" },
                            { path: "V.wraith.mimic", value: "", label: "清除怨灵伪装" },
                            { path: "V.wraith.offspring", value: "", label: "平息苍白子嗣怒火" },
                            { path: "V.wraithAngerCooldown", value: 0, label: "清零怨灵暴怒冷却" },
                            { path: "V.wraithCompoundCooldown", value: 30, label: "麋鹿街怨灵冷却 30 天" },
                        ],
                        summaryLabel: "已解除怨灵附身并平息 Ivory Wraith 追猎与怒火",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "control", mode: "set", value: 1000 },
                },
            ],
        },
        {
            id: "yl_d04_wraith_mirror_abduction_scene",
            domainId: DOMAIN_ID,
            title: "Ivory Wraith 镜面绑架直达（Wraith Snatched）",
            description: "联动剧情事件启动器直接进入象牙怨灵镜面附身绑架事件（Wraith Snatched Intro，L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超自然", "象牙怨灵", "镜面绑架", "Wraith", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:wraith-snatched-intro",
                        mode: "live",
                        label: "象牙怨灵镜面绑架",
                    },
                },
            ],
        },
        {
            id: "yl_d04_wraith_schism_scene",
            domainId: DOMAIN_ID,
            title: "《Schism》象牙怨灵往昔闪回直达",
            description: "联动剧情事件启动器直接进入象牙怨灵历史往昔独立闪回章节《Schism》（L1 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超自然", "象牙怨灵", "Schism", "往昔闪回", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:passage:schism",
                        mode: "sandbox",
                        label: "《Schism》象牙怨灵往昔闪回",
                    },
                },
            ],
        },
        {
            id: "yl_d04_wraith_summon_scene",
            domainId: DOMAIN_ID,
            title: "镜前召唤象牙怨灵全形态遭遇直达",
            description: "切入血月之夜后直达卧室镜前召唤象牙怨灵场景，可任选人形/触手/史莱姆/憎恶等全部战斗形态（Wraith Test Start，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超自然", "象牙怨灵", "镜面召唤", "Wraith", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "set_world_time_weather",
                    params: { hour: 21, minute: 0, bloodmoon: true, moonstate: "evening", label: "切至 21:00 血月之夜" },
                },
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Wraith Test Start",
                        label: "镜前召唤象牙怨灵",
                        preSetup: {
                            endCombat: true,
                            location: "home",
                            vars: {
                                "V.wraith.init": 1,
                                "V.wraith.state": "active",
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d04_wraith_possessed_fight_scene",
            domainId: DOMAIN_ID,
            title: "象牙怨灵附身战斗演练直达（Possessed Fight）",
            description: "置零自控并进入附身状态后直接进入原版附身战斗测试入口（Possessed Fight Test，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超自然", "象牙怨灵", "附身战斗", "Possessed", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "play_scene_passage",
                    params: {
                        passage: "Possessed Fight Test",
                        label: "象牙怨灵附身战斗演练",
                        preSetup: {
                            endCombat: true,
                            vars: {
                                "V.control": 0,
                                "V.possessed": true,
                                "V.wraith.init": 1,
                                "V.wraith.will": 1500,
                            },
                        },
                    },
                },
            ],
        },
        {
            id: "yl_d04_plantperson_encounter_scene",
            domainId: DOMAIN_ID,
            title: "森林湖植物人超自然遭遇直达",
            description: "联动剧情事件启动器通过池内点播直接触发森林湖植物人互动事件（L2 核验，触发场景跳转）。",
            kind: "action",
            executionKind: "scene-jump",
            tags: ["超自然", "植物人", "森林湖", "触发场景"],
            recommended: false,
            steps: [
                {
                    blockId: "trigger_event_entry",
                    params: {
                        eventId: "dol-0.5.13.8:pool:fishing-forest-lake-wait-loop:plantpersonencounter",
                        mode: "sandbox",
                        label: "森林湖植物人互动",
                    },
                },
            ],
        },

        // =========================================================================
        // 7. 状态监控 (State Watchers — 6 presets)
        // =========================================================================
        {
            id: "yl_d04_watcher_earslime_corruption",
            domainId: DOMAIN_ID,
            title: "耳史莱姆堕落度监控",
            description: "钉选在左侧状态栏实时观察当前耳史莱姆堕落度（$earSlime.corruption，满值 100 触发 Lover/Amalgam 线）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "耳史莱姆", "堕落度", "earSlime"],
            recommended: true,
            metric: { metricId: "custom_path", params: { path: "V.earSlime.corruption" } },
        },
        {
            id: "yl_d04_watcher_earslime_growth",
            domainId: DOMAIN_ID,
            title: "耳史莱姆生长度监控",
            description: "实时观察耳史莱姆生长度（$earSlime.growth，200 为融合满值）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "耳史莱姆", "生长度", "earSlime"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.earSlime.growth" } },
        },
        {
            id: "yl_d04_watcher_hypnosis_level",
            domainId: DOMAIN_ID,
            title: "当前催眠深度监控",
            description: "实时显示当前催眠深度等级（$hypnosis，0–5）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "催眠", "深度", "hypnosis"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.hypnosis" } },
        },
        {
            id: "yl_d04_watcher_transform_demon",
            domainId: DOMAIN_ID,
            title: "恶魔转化等级与点数监控",
            description: "实时显示当前恶魔转化等级与积累点数（$demon / $demonbuild），便于把握满阶与赎罪退化节点。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "转化", "恶魔", "点数"],
            recommended: false,
            metric: { metricId: "transform_demon", params: {} },
        },
        {
            id: "yl_d04_watcher_parasite_notebook",
            domainId: DOMAIN_ID,
            title: "寄生虫图鉴已收录物种数监控",
            description: "实时统计寄生虫图鉴已收录的物种数量（$pregnancyStats.parasiteTypesSeen，集齐 14 种解锁 Broodmother Zoologist）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "寄生虫", "图鉴", "培育容器"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.pregnancyStats.parasiteTypesSeen" } },
        },
        {
            id: "yl_d04_watcher_wraith_state",
            domainId: DOMAIN_ID,
            title: "象牙怨灵追猎状态监控",
            description: "实时观察 Ivory Wraith 当前态度与追猎状态（$wraith.state：active / haunt / despair）。",
            kind: "watcher",
            executionKind: "instant",
            tags: ["状态监控", "超自然", "象牙怨灵", "Wraith"],
            recommended: false,
            metric: { metricId: "custom_path", params: { path: "V.wraith.state" } },
        },

        // =========================================================================
        // 8. 自动守护 (Auto-Guards — 4 presets, instant declarative steps only!)
        // =========================================================================
        {
            id: "yl_d04_guard_suppress_earslime_control",
            domainId: DOMAIN_ID,
            title: "耳史莱姆强控与震动惩罚自动镇压守护",
            description: "每次过场检查：当出现耳史莱姆违抗冷却、震动惩罚或强控自慰时，自动清空惩罚与强控状态（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "耳史莱姆", "镇压", "自慰强控"],
            recommended: true,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.earSlime.defyCooldown" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.earSlime.vibration" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.corruptionMasturbation" }, op: "=", value: true },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.earSlime.defyCooldown", value: 0, label: "清零违抗冷却" },
                            { path: "V.earSlime.vibration", value: 0, label: "关闭震动惩罚" },
                            { path: "V.earSlime.event", value: "", label: "清空耳史莱姆强制任务" },
                            { path: "V.earSlime.noSleep", value: false, label: "解除禁睡限制" },
                            { path: "V.corruptionMasturbation", value: false, label: "解除史莱姆强控自慰" },
                            { path: "V.corruptionMasturbationCount", value: 0, label: "清零强控计数" },
                        ],
                        summaryLabel: "自动镇压耳史莱姆违抗惩罚与强控自慰",
                    },
                },
            ],
        },
        {
            id: "yl_d04_guard_suppress_nightmares",
            domainId: DOMAIN_ID,
            title: "全 10 大睡眠噩梦自动屏蔽守护",
            description: "每次过场检查：一旦出现噩梦状态或怨灵噩梦标记，自动清除并延长冷却，告别睡眠中断（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "噩梦", "安眠", "屏蔽"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.nightmares" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.wraith.nightmare" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.nightmares", value: 0, label: "关闭噩梦状态" },
                            { path: "V.nightmareTimer", value: 99, label: "延长噩梦冷却" },
                            { path: "V.wraith.nightmare", value: 0, label: "关闭怨灵噩梦" },
                        ],
                        summaryLabel: "自动屏蔽睡眠噩梦与怨灵噩梦",
                    },
                },
            ],
        },
        {
            id: "yl_d04_guard_auto_feed_containers",
            domainId: DOMAIN_ID,
            title: "寄生虫培育容器每日自动喂养守护",
            description: "每日检查：当卧室鱼缸、湖泊池塘或农场寄生虫谷仓出现未喂养天数时自动重置为 0，防止寄生体饿死并避免激怒象牙怨灵。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "寄生虫", "培育容器", "鱼缸", "防饿死"],
            recommended: false,
            trigger: "day",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.container.home.daysSinceFed" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.container.lake.daysSinceFed" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.container.farm.daysSinceFed" }, op: ">=", value: 1 },
            ],
            steps: [
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.container.home.daysSinceFed", value: 0, label: "卧室鱼缸自动喂养" },
                            { path: "V.container.lake.daysSinceFed", value: 0, label: "湖泊池塘自动喂养" },
                            { path: "V.container.farm.daysSinceFed", value: 0, label: "农场谷仓自动喂养" },
                        ],
                        summaryLabel: "已自动喂养全部寄生虫培育容器（卧室/湖泊/农场）",
                    },
                },
            ],
        },
        {
            id: "yl_d04_guard_block_hypnosis_and_possession",
            domainId: DOMAIN_ID,
            title: "催眠暗示与怨灵附身自动净化守护",
            description: "每次过场检查：检测到催眠深度 >= 1 或陷入象牙怨灵附身时，自动清除催眠特质、解除附身并补满自控力（沙盒试玩期间自动暂停）。",
            kind: "guard",
            executionKind: "instant",
            tags: ["自动守护", "催眠", "象牙怨灵", "附身", "净化"],
            recommended: false,
            trigger: "passage",
            logic: "or",
            conditions: [
                { metricId: "custom_path", params: { path: "V.hypnosis" }, op: ">=", value: 1 },
                { metricId: "custom_path", params: { path: "V.possessed" }, op: "=", value: true },
            ],
            steps: [
                {
                    blockId: "trait_clear_hypnosis",
                    params: { target: "all" },
                },
                {
                    blockId: "set_vars",
                    params: {
                        assignments: [
                            { path: "V.possessed", value: false, label: "解除怨灵附身" },
                            { path: "V.trance", value: 0, label: "解除恍惚状态" },
                        ],
                        summaryLabel: "解除怨灵附身与恍惚状态",
                    },
                },
                {
                    blockId: "core_set_stat",
                    params: { stat: "control", mode: "set", value: 1000 },
                },
            ],
        },
    ];

    return {
        domainId: DOMAIN_ID,
        presets,
    };
});
