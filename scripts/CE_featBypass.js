(function () {
    "use strict";

    function getStateVariables() {
        if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
            return State.variables;
        }
        if (typeof V === "object" && V !== null) {
            return V;
        }
        return null;
    }

    function patchEarnFeatMacro() {
        if (typeof Macro === "undefined" || typeof Macro?.get !== "function") {
            return false;
        }

        const macro = Macro.get('earnFeat');
        if (!macro || typeof macro.handler !== 'function') {
            return false;
        }
        if (macro._CE_patched || macro.handler._CE_featBypassPatched) {
            return true;
        }

        console.log('[cheat Extended] 🧩 宏 earnFeat 已Hook');

        const originalHandler = macro.handler;

        const earnFeatPatched = function earnFeatPatched() {
            const featName = this?.args?.[0];
            const ceSandbox = (typeof setup !== 'undefined' && setup?.CEStorySandbox)
                || (typeof window !== 'undefined' && window.setup?.CEStorySandbox)
                || (typeof globalThis !== 'undefined' && globalThis.setup?.CEStorySandbox);
            if (ceSandbox?.isActive?.()) {
                console.log(`[cheat Extended] ⏸ 沙盒試玩中：已屏蔽成就 ${featName}`);
                return;
            }

            console.log(`[cheat Extended] ▶ 執行 earnFeat: ${featName}`);

            const vars = getStateVariables();

            // 🚪 檢查全局開關
            if (!vars || !vars.CE_featBypass) {
                console.log('[cheat Extended] ❌ 無視限制獲取成就：功能開關關閉，執行原始宏');
                return originalHandler.apply(this, arguments);
            }

            console.log('[cheat Extended] 🔓 無視限制獲取成就：功能開關開啟，跳過條件檢查');

            // 先備份原始成就鎖定與作弊狀態，再進行臨時覆寫
            const hasFeats = Boolean(vars.feats && typeof vars.feats === 'object');
            const hasSettings = Boolean(vars.settings && typeof vars.settings === 'object');
            const backup = {
                hasFeats,
                featLock: hasFeats ? vars.feats.locked : undefined,
                cheatsEnabled: vars.cheatsEnabled,
                debug: vars.debug,
                statFreeze: vars.statFreeze,
                // gamemode: vars.gamemode,
                hasSettings,
                allureModifier: hasSettings ? vars.settings.allureModifier : undefined,
            };

            if (hasFeats) vars.feats.locked = false;
            vars.cheatsEnabled = false;
            vars.debug = false;
            vars.statFreeze = false;
            if (hasSettings) vars.settings.allureModifier = 1;

            try {
                return originalHandler.apply(this, arguments);
            } finally {
                if (backup.hasFeats && vars.feats && typeof vars.feats === 'object') {
                    vars.feats.locked = backup.featLock;
                }
                vars.cheatsEnabled = backup.cheatsEnabled;
                vars.debug = backup.debug;
                vars.statFreeze = backup.statFreeze;
                // vars.gamemode = backup.gamemode;
                if (backup.hasSettings && vars.settings && typeof vars.settings === 'object') {
                    vars.settings.allureModifier = backup.allureModifier;
                }

                console.log('[cheat Extended] 🔒 無視限制獲取成就：狀態已還原');
            }
        };

        earnFeatPatched._CE_featBypassPatched = true;
        macro.handler = earnFeatPatched;
        macro._CE_patched = true;
        return true;
    }

    if (typeof window !== "undefined") {
        window.patchEarnFeatMacro = patchEarnFeatMacro;
    } else {
        globalThis.patchEarnFeatMacro = patchEarnFeatMacro;
    }

    // 調用 patch
    if (!patchEarnFeatMacro() && typeof document !== "undefined" && typeof $ === "function") {
        $(document).one(':storyready.CE_featBypass', () => {
            patchEarnFeatMacro();
        });
    }
})();
