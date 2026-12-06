(function () {
    "use strict";

    const rootObj = typeof window !== "undefined" ? window : globalThis;

    function getStateVariables() {
        if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
            return State.variables;
        }
        if (typeof V === "object" && V !== null) {
            return V;
        }
        return null;
    }

    function parseFiniteNumber(value) {
        if (typeof value === "number") {
            return Number.isFinite(value) ? value : null;
        }
        if (typeof value === "string") {
            const trimmed = value.trim();
            if (!trimmed) return null;
            const num = Number(trimmed);
            return Number.isFinite(num) ? num : null;
        }
        return null;
    }

    function clampValue(value, min, max) {
        const low = Math.min(min, max);
        const high = Math.max(min, max);
        if (typeof Math.clamp === "function") {
            return Math.clamp(value, low, high);
        }
        return Math.min(Math.max(value, low), high);
    }

    function ensurePurityControlVars(vars) {
        if (!vars) return;

        const purity = parseFiniteNumber(vars.purity);
        vars.purity = purity !== null ? purity : 1000;

        vars.CE_purityControl =
            (typeof vars.CE_purityControl === "boolean") ? vars.CE_purityControl : false;

        const purityMax = parseFiniteNumber(vars.CE_purityMax);
        vars.CE_purityMax = purityMax !== null ? purityMax : 1000;

        const purityMin = parseFiniteNumber(vars.CE_purityMin);
        vars.CE_purityMin = purityMin !== null ? purityMin : 0;

        const addMult = parseFiniteNumber(vars.CE_purityAddMultiplier);
        vars.CE_purityAddMultiplier = (addMult !== null && addMult >= 0) ? addMult : 1;

        const subMult = parseFiniteNumber(vars.CE_puritySubMultiplier);
        vars.CE_puritySubMultiplier = (subMult !== null && subMult >= 0) ? subMult : 1;
    }

    // ===== 控制變數初始化 =====
    ensurePurityControlVars(getStateVariables());

    /* =========================================
       Cheat Extended - 通用宏攔截器
       功能: 通用攔截任意宏，修改邏輯，支持阻止原 macro
       ========================================= */

    /**
     * 通用宏攔截器
     * @param {string} macroName - 目標宏名稱
     * @param {object} options - 配置選項
     *   - cheatVar: V.開關變數名稱 (boolean)
     *   - modifyFunc: 自訂函數 (handler原始this) => 返回 true 阻止原 macro, 返回其他值或 undefined 繼續執行原 macro
     *   - logFunc: 自訂 log 函數 (macroName, args)
     */
    function hookMacro(macroName, { cheatVar, modifyFunc, logFunc }) {
        if (typeof Macro === "undefined" || typeof Macro?.get !== "function") {
            return false;
        }

        const macro = Macro.get(macroName);
        if (!macro || typeof macro.handler !== "function") {
            console.warn(`[Cheat Extended] ⚠️ 找不到宏: ${macroName}`);
            return false;
        }

        if (macro._CE_hooked || macro.handler._CE_purityPatched) {
            return true;
        }

        const originalHandler = macro.handler;
        const initVars = getStateVariables();
        if (initVars && cheatVar && typeof initVars[cheatVar] !== "boolean") {
            initVars[cheatVar] = false;
        }

        const wrappedHandler = function () {
            const vars = getStateVariables();
            const args = Array.isArray(this?.args) ? Array.from(this.args) : [];

            console.log(`[Cheat Extended][Hook][${macroName}] args snapshot:`, args);

            // === 開啟作弊：完全接管 ===
            if (vars && cheatVar && vars[cheatVar] && modifyFunc) {
                const handled = modifyFunc.call(this, args);

                if (handled === true) {
                    // true = 阻止執行原 macro
                    if (logFunc) logFunc(macroName, args);
                    return;
                }
            }

            // === 關閉作弊：正常流程 ===
            if (logFunc) logFunc(macroName, args);
            return originalHandler.apply(this, arguments);
        };

        wrappedHandler._CE_purityPatched = true;
        macro._CE_hooked = true;
        macro.handler = wrappedHandler;

        console.log(`[Cheat Extended] ✅ 宏 ${macroName} 已 Hook`);
        return true;
    }

    /* =========================================
       範例: purity 宏 - 強制最大值 1000
       ========================================= */

    // ===== 統一處理函數 =====
    function CE_purityHandler(amount) {
        const parsedAmount = parseFiniteNumber(amount);
        if (parsedAmount === null || parsedAmount === 0) return;

        const vars = getStateVariables();
        if (!vars) return;

        console.log(`[Cheat Extended][CE_purityHandler] 傳入 amount = ${parsedAmount}`);

        // ===== 控制變數檢測 =====
        ensurePurityControlVars(vars);

        // 根據增減使用不同倍率（保留 0 倍率）
        const mult = parsedAmount > 0
            ? (vars.CE_purityAddMultiplier ?? 1)
            : (vars.CE_puritySubMultiplier ?? 1);
        let scaledAmount = Math.round(parsedAmount * mult);
        if (Object.is(scaledAmount, -0)) scaledAmount = 0;

        console.log(`[Cheat Extended][CE_purityHandler] 輸出 amount = ${scaledAmount}`);

        const wornItems = (vars.worn && typeof vars.worn === "object")
            ? Object.values(vars.worn)
            : [];
        const mod = wornItems.reduce((prev, item) => {
            if (item && Array.isArray(item.type) && item.type.includes("holy")) {
                return prev + 1;
            }
            return prev;
        }, 1);

        // 神圣服装加成仅放大纯洁增加，绝不放大纯洁减少
        const delta = scaledAmount > 0 ? scaledAmount * mod : scaledAmount;
        vars.purity = clampValue(vars.purity + delta, vars.CE_purityMin, vars.CE_purityMax);

        console.log(`[Cheat Extended] ✨ Purity hook, ${delta >= 0 ? "增加" : "減少"}: ${Math.abs(delta)}, 當前純潔: ${vars.purity}`);
    }

    rootObj.CE_purityHandler = CE_purityHandler;

    function patchStatChangePurity() {
        const sc = typeof statChange !== "undefined"
            ? statChange
            : (rootObj.statChange || null);
        if (!sc || typeof sc.purity !== "function") {
            return false;
        }
        if (sc._CE_purityPatched || sc.purity._CE_purityPatched) {
            return true;
        }

        const originalPurity = sc.purity;
        const wrappedPurity = function (amount) {
            const vars = getStateVariables();
            const parsedAmount = parseFiniteNumber(amount);
            if (!vars?.CE_purityControl || parsedAmount === null) {
                console.log(`[Cheat Extended] ⚠️ statChange.purity 呼叫，但控制未開啟或參數無效，amount:`, amount);
                return originalPurity.apply(this, arguments);
            }

            console.log(`[Cheat Extended] ✨ statChange.purity Hook 執行, 傳入參數: ${parsedAmount}`);
            CE_purityHandler(parsedAmount);
        };

        wrappedPurity._CE_purityPatched = true;
        sc._CE_purityPatched = true;
        sc.purity = wrappedPurity;
        return true;
    }

    function installPurityHooks() {
        ensurePurityControlVars(getStateVariables());

        // ===== Hook purity 宏（減少） =====
        const macroOk = hookMacro("purity", {
            cheatVar: "CE_purityControl",
            modifyFunc(args) {
                const amount = parseFiniteNumber(args[0]);
                if (amount === null) return false;

                CE_purityHandler(amount);
                return true; // ⭐ 返回 true 不執行原macro邏輯
            },
            logFunc(name, args) {
                console.log(`[Cheat Extended] ✨ 宏 ${name} 被攔截，傳入參數:`, args);
            }
        });

        // ===== 包裝 statChange.purity（增加） =====
        const statOk = patchStatChangePurity();

        return macroOk && statOk;
    }

    if (!installPurityHooks() && typeof document !== "undefined" && typeof $ === "function") {
        $(document).one(":storyready.CE_purityControl", () => {
            installPurityHooks();
        });
    }
})();
