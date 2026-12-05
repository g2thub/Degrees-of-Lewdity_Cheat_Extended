/**
 * ========================================================
 * Cheat Extended 宏 Hook 通用函數說明
 * ========================================================
 *
 * 功能：
 *  1. 安全 hook Twine/SugarCube 宏，保留原始 this 上下文。
 *  2. 可修改任意數量參數（args），支援正負倍率、單倍率或自訂邏輯。
 *  3. 支援 log 輸出前後參數變化。
 *  4. 可快速擴充新宏，只需呼叫 hookMacro()。
 *
 * 核心函數：
 *  hookMacro(macroName, options)
 *
 * 參數說明：
 *  - macroName : 字串，宏的名稱 (Macro.get(macroName))
 *  - options : 物件，包含以下欄位：
 *      * cheatVar        : V 物件上的開關名稱 (boolean)，開啟/關閉作弊
 *      * multiplierVar   : V 物件上的正數倍率名稱 (number)
 *      * negativeVar     : V 物件上的負數倍率名稱 (number，可選)
 *      * modifyFunc      : 函數 (args) → 回傳修改後的 args 陣列
 *                          args 是宏原始傳入的參數陣列，可修改任意參數或新增參數
 *      * logFunc         : 函數 (macroName, oldArgs, newArgs)，可自訂 log
 *
 * 使用範例：
 * hookMacro('pain', {
 *     cheatVar: 'CE_painCheat',
 *     multiplierVar: 'CE_painMultiplier',
 *     negativeVar: 'CE_painNegativeMultiplier',
 *     modifyFunc: args => {
 *         args[0] = args[0] > 0 ? args[0] * V.CE_painMultiplier : args[0] * V.CE_painNegativeMultiplier;
 *         args[1] = args[1] ?? 4; // 保留或補預設值
 *         return args;
 *     },
 *     logFunc: (name, oldArgs, newArgs) => console.log(`😌 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
 * });
 *
 * 注意事項：
 *  1. 所有宏的 this 上下文會被保留，不會丟失隱藏屬性。
 *  2. 若宏有多個參數需修改，可全部寫在 modifyFunc 中操作。
 *  3. 不需要修改的參數可以直接保留。
 *  4. 若需要新增參數，也可以在 modifyFunc 裡補入 args 陣列。
 *  5. logFunc 可自訂 log 或直接省略。
 *
 * ========================================================
 * 作者: CahtGpt & 隨風飄逸
 * 日期: 2025-12-05
 * ========================================================
 */

(function(){
    "use strict";

    function getStateVariables() {
        if (typeof State !== "undefined" && typeof State?.variables === "object" && State.variables !== null) {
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

    // ------------------- 通用 Hook 函數 -------------------
    function hookMacro(macroName, {
        cheatVar,          // V.CE_xxx 作弊開關
        multiplierVar,     // V.CE_xxxMultiplier 正數倍率
        negativeVar,       // V.CE_xxxNegativeMultiplier 負數倍率（可選）
        modifyFunc,        // 自訂修改函數 (args, stateV) → 回傳新的 args
        logFunc            // 自訂 log 函數 (macroName, oldArgs, newArgs)
    }) {
        if (typeof Macro === "undefined" || typeof Macro?.get !== "function") {
            return false;
        }

        const macro = Macro.get(macroName);
        if (!macro || typeof macro.handler !== "function") {
            console.warn(`[Cheat Extended] ⚠️ 找不到宏: ${macroName}`);
            return false;
        }

        if (macro._CE_hooked || macro.handler._CE_timeMultiplierHooked) {
            return true;
        }

        const originalHandler = macro.handler;

        // 初始化作弊變數（僅在 V 就緒時）
        const initV = getStateVariables();
        if (initV) {
            if (typeof initV[cheatVar] !== 'boolean') initV[cheatVar] = false;
            const initMult = parseFiniteNumber(initV[multiplierVar]);
            if (initMult === null || initMult < 0) initV[multiplierVar] = 1;
            if (negativeVar) {
                const initNeg = parseFiniteNumber(initV[negativeVar]);
                if (initNeg === null || initNeg < 0) initV[negativeVar] = 1;
            }
        }

        const wrappedHandler = function(){
            const currentV = getStateVariables();
            const hasArgs = this && this.args && typeof this.args.length === 'number' && this.args.length > 0;
            if (!currentV || !currentV[cheatVar] || !modifyFunc || !hasArgs) {
                return originalHandler.call(this);
            }

            const oldArgs = Array.from(this.args);
            const nextArgs = modifyFunc(Array.from(this.args), currentV);

            if (Array.isArray(nextArgs)) {
                for (let i = 0; i < nextArgs.length; i++) {
                    if (!Object.is(nextArgs[i], this.args[i])) {
                        this.args[i] = nextArgs[i];
                    }
                }
            }

            if (logFunc && oldArgs.length > 0 && !Object.is(this.args[0], oldArgs[0])) {
                logFunc(macroName, oldArgs, this.args);
            }

            return originalHandler.call(this);
        };

        wrappedHandler._CE_timeMultiplierHooked = true;
        macro._CE_hooked = true;
        macro.handler = wrappedHandler;

        console.log(`[Cheat Extended] ✅ 宏 ${macroName} 已 Hook`);
        return true;
    }

    function installTimePassHooks() {
        return ['pass'].every(name => hookMacro(name, {
            cheatVar: 'CE_timePassMultiplier',
            multiplierVar: 'CE_timeMultiplier',
            negativeVar: 'CE_timeMultiplier',
            modifyFunc: (args, stateV) => {
                const baseTime = parseFiniteNumber(args[0]);
                if (baseTime === null) return args;

                const rawMult = parseFiniteNumber(stateV.CE_timeMultiplier);
                const mult = rawMult !== null && rawMult >= 0 ? rawMult : 1;

                if (baseTime <= 0) {
                    args[0] = baseTime;
                    return args;
                }

                if (mult === 0) {
                    args[0] = 0;
                    return args;
                }

                const scaled = Math.max(1, Math.round(baseTime * mult));
                if (Number.isFinite(scaled)) {
                    args[0] = scaled;
                }
                return args;
            },
            logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended] ⌛ ${name} ${oldArgs[0]} → ${newArgs[0]}`)
        }));
    }

    // ------------------- time_pass -------------------
    if (!installTimePassHooks() && typeof document !== "undefined" && typeof $ === "function") {
        $(document).one(':storyready.CE_timeMultiplier', () => {
            installTimePassHooks();
        });
    }

})();