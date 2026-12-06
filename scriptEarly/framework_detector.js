(() => {
    const MIN_MAPLEBIRCH_VERSION = "5.6.3";
    const MIN_SIMPLE_FRAMEWORKS_VERSION = "2.0.5";

    const modUtils = window.modUtils;
    const logger = modUtils?.getLogger?.() || console;
    const modSC2DataManager = window.modSC2DataManager;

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
        const vLength = Math.max(vr.length, vl.length);
        for (let i = 0; i < vLength; i++) {
            const num1 = vl[i] || 0;
            const num2 = vr[i] || 0;
            if (num1 > num2) return 1;
            if (num1 < num2) return 0;
        }
        return 1;
    }

    function getModExact(name) {
        if (!modUtils) return undefined;
        if (typeof modUtils.getAnyModByNameNoAlias === "function") {
            return modUtils.getAnyModByNameNoAlias(name);
        }
        if (typeof modUtils.getMod === "function") {
            return modUtils.getMod(name);
        }
        return undefined;
    }

    // 创建等待用户响应的函数
    async function waitForUserResponse(alertConfig) {
        if (typeof window.modSweetAlert2Mod?.fire !== "function") {
            logger.warn(`[Cheat Extended] ${alertConfig.title || "前置框架提示"}`);
            return;
        }
        return new Promise((resolve) => {
            let settled = false;
            const settle = () => {
                if (settled) return;
                settled = true;
                resolve();
            };
            const userWillClose = typeof alertConfig?.willClose === "function" ? alertConfig.willClose : null;
            try {
                const res = window.modSweetAlert2Mod.fire({
                    ...alertConfig,
                    willClose: (...args) => {
                        try {
                            userWillClose?.(...args);
                        } finally {
                            settle();
                        }
                    }
                });
                if (res && typeof res.then === "function") {
                    res.then(settle, (err) => {
                        logger.warn("[Cheat Extended] 框架提示弹窗执行失败:", err);
                        settle();
                    });
                }
            } catch (err) {
                logger.warn("[Cheat Extended] 框架提示弹窗调用异常:", err);
                settle();
            }
        });
    }

    modSC2DataManager.getAddonPluginManager().registerAddonPlugin(
        "cheatExtended",
        "CEModalert",
        {
            async afterInjectEarlyLoad() {
                const maplebirchMod = getModExact("maplebirch");
                const simpleMod = maplebirchMod ? undefined : getModExact("Simple Frameworks");

                if (maplebirchMod) {
                    if (compareVersions(maplebirchMod.version, MIN_MAPLEBIRCH_VERSION) === 0) {
                        await waitForUserResponse({
                            title: "maplebirch框架版本過低！",
                            icon: "warning",
                            html: `
								檢測到<span class="orange">秋枫白桦框架模组</span><span class="red">版本過低</span>（當前 v${maplebirchMod.version}）。為保證<span style="
									animation: 180s infinite linear lustful;
									background: linear-gradient(-90deg, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #d9e299);
									background-clip: text;
									-webkit-background-clip: text;
									color: transparent;
								">cheat extended</span>所有功能正常，建議將其更新至v${MIN_MAPLEBIRCH_VERSION}版本或以上。<br>
								<br>
								你可以從<a href="https://github.com/MaplebirchLeaf/SCML-DOL-maplebirchFramework" target="_blank">【秋枫白桦框架】模組的Github頁面</a>更新這個模組。<br>
								<br>
							`,
                            showCancelButton: false,
                            allowOutsideClick: false,
                            allowEscapeKey: false,
                            confirmButtonColor: "#1ea44a",
                            confirmButtonText: "Ok",
                        });
                    }
                } else if (simpleMod) {
                    if (compareVersions(simpleMod.version, MIN_SIMPLE_FRAMEWORKS_VERSION) === 0) {
                        await waitForUserResponse({
                            title: "Simple Frameworks版本過低",
                            icon: "warning",
                            html: `
								檢測到<span class="yellow">简易框架模组</span><span class="red">版本過低</span>（當前 v${simpleMod.version}）。為保證<span style="
									animation: 180s infinite linear lustful;
									background: linear-gradient(-90deg, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #d9e299);
									background-clip: text;
									-webkit-background-clip: text;
									color: transparent;
								">cheat extended</span>所有功能正常，建議將其更新至v${MIN_SIMPLE_FRAMEWORKS_VERSION}版本或以上。<br>
								<br>
								你可以從<a href="https://github.com/emicoto/SCMLSimpleFramework" target="_blank">【简易框架】模組的Github頁面</a>更新這個模組。<br>
								<br>
							`,
                            showCancelButton: false,
                            allowOutsideClick: false,
                            allowEscapeKey: false,
                            confirmButtonColor: "#1ea44a",
                            confirmButtonText: "Ok",
                        });
                    }
                } else {
                    await waitForUserResponse({
                        title: "沒有檢測到前置框架！",
                        icon: "error",
                        html: `
							檢測到<span class="red">沒有載入</span><span class="orange">秋枫白桦框架模组</span>或<span class="yellow">简易框架模组</span>，而<span style="
								animation: 180s infinite linear lustful;
								background: linear-gradient(-90deg, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #1ea44a, #d9e299);
								background-clip: text;
								-webkit-background-clip: text;
								color: transparent;
							">Cheat Extended</span>多數功能需要安裝任一框架才能正常運作（請不要同時安裝兩個框架以避免嚴重衝突）<br>
							<br>
							你可以從<a href="https://github.com/MaplebirchLeaf/SCML-DOL-maplebirchframework" target="_blank">【秋枫白桦框架】模組的Github頁面</a>或<a href="https://github.com/emicoto/SCMLSimpleFramework" target="_blank">【简易框架】模組的Github頁面</a>下載模組。<br>
							<br>
						`,
                        showCancelButton: false,
                        allowOutsideClick: false,
                        allowEscapeKey: false,
                        confirmButtonColor: "#1ea44a",
                        confirmButtonText: "Ok",
                    });
                }
            }
        },
    );
})();
