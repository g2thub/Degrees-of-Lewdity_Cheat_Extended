/*
simpleFrameworks.addto('iModCheats', 'cheat_extended')
simpleFrameworks.addto('ModMenuBig', 'bccmeditor_button')
simpleFrameworks.addto('ModCaptionAfterDescription', 'bccmeditor_init')
simpleFrameworks.addto('ModCaptionAfterDescription', 'CEstatebox')
simpleFrameworks.addto('iModOptions', 'swich_DEBUG_MODE')
*/

(() => {
    const MIN_MAPLEBIRCH_VERSION = "5.6.3";
    const MIN_SIMPLE_FRAMEWORKS_VERSION = "2.0.5";

    function parseVersion(versionString) {
        return String(versionString || "")
            .trim()
            .replace(/^v/i, "")
            .split(".")
            .map(part => {
                const match = part.match(/^\d+/);
                return match ? Number(match[0]) : 0;
            });
    }

    function compareVersions(vLoaded, vRequired) {
        const vl = parseVersion(vLoaded);
        const vr = parseVersion(vRequired);
        const vLength = Math.max(vl.length, vr.length);
        for (let i = 0; i < vLength; i++) {
            const num1 = vl[i] || 0;
            const num2 = vr[i] || 0;
            if (num1 > num2) return 1;
            if (num1 < num2) return 0;
        }
        return 1;
    }

    function getModExact(modUtils, name) {
        if (!modUtils) return undefined;
        if (typeof modUtils.getAnyModByNameNoAlias === "function") {
            return modUtils.getAnyModByNameNoAlias(name);
        }
        if (typeof modUtils.getMod === "function") {
            return modUtils.getMod(name);
        }
        return undefined;
    }

    let registered = false;

    function registerZones(isFinalPhase) {
        if (registered) return;

        const modUtils = window.modUtils;
        const logger = modUtils?.getLogger?.() || console;

        // Maplebirch 框架檢測（避免被 Simple Frameworks 別名誤判）
        const maplebirchMod = getModExact(modUtils, "maplebirch");
        if (maplebirchMod) {
            const mb = window.maplebirch;
            if (!mb?.tool?.addTo) {
                if (isFinalPhase) {
                    logger.error(`[Cheat Extended] 检测到 maplebirch v${maplebirchMod.version}，但 maplebirch.tool.addTo 不可用`);
                }
                return;
            }
            if (compareVersions(maplebirchMod.version, MIN_MAPLEBIRCH_VERSION) === 1) {
                logger.log(`[Cheat Extended] 检测到 maplebirch 框架 v${maplebirchMod.version}`);

                if (Array.isArray(mb.modList) && !mb.modList.includes("cheat extended")) {
                    mb.modList.push("cheat extended");
                }
                // Maplebirch 註冊對應 Cheat Extended 區域
                mb.tool.addTo("Cheats", "cheat_extended");
                mb.tool.addTo("MenuBig", "CE_originalCheatButton");
                mb.tool.addTo("CaptionAfterDescription", "CEstatebox");
                mb.tool.addTo("Options", "CE_options");
                mb.tool.addTo("HintMobile", "CE_sideBarIcon");
                mb.tool.addTo("Footer", "CE_CheatExtendedVersion");
                registered = true;
            } else if (isFinalPhase) {
                logger.error(`[Cheat Extended] maplebirch 版本過低，至少需要 v${MIN_MAPLEBIRCH_VERSION}，當前 v${maplebirchMod.version}`);
            }
            return;
        }

        // Simple Frameworks 框架檢測
        const simpleMod = getModExact(modUtils, "Simple Frameworks");
        if (simpleMod) {
            const sf = window.simpleFrameworks;
            if (!sf?.addto) {
                if (isFinalPhase) {
                    logger.error(`[Cheat Extended] 检测到 Simple Frameworks v${simpleMod.version}，但 simpleFrameworks.addto 不可用`);
                }
                return;
            }
            if (compareVersions(simpleMod.version, MIN_SIMPLE_FRAMEWORKS_VERSION) === 1) {
                logger.log(`[Cheat Extended] 检测到 Simple Frameworks 框架 v${simpleMod.version}`);

                // Simple Frameworks 註冊 Cheat Extended
                sf.addto("iModCheats", "cheat_extended");
                sf.addto("ModMenuBig", "CE_originalCheatButton");
                sf.addto("ModCaptionAfterDescription", "CEstatebox");
                sf.addto("iModOptions", "CE_options");
                sf.addto("iModFooter", "CE_CheatExtendedVersion");
                registered = true;
            } else if (isFinalPhase) {
                logger.error(`[Cheat Extended] Simple Frameworks 版本過低，至少需要 v${MIN_SIMPLE_FRAMEWORKS_VERSION}，當前 v${simpleMod.version}`);
            }
            return;
        }

        // 都沒檢測到
        if (isFinalPhase) {
            logger.error("[Cheat Extended] 未检测到 maplebirch 或 Simple Frameworks 框架，请加载前置模组");
        }
    }

    window.modSC2DataManager.getModLoadController().addLifeTimeCircleHook(
        "cheatExtended",
        {
            afterRegisterMod2Addon: async () => {
                registerZones(false);
            },
            ModLoaderLoadEnd: async () => {
                registerZones(true);
            },
        }
    );
})();
