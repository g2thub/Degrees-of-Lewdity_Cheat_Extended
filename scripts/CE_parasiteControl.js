// 寄生物懷孕功能變數初始化
/* Cheat Extended - Custom Parasite Limit Init */
(function () {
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

	function safeCloneArgs(args) {
		if (typeof clone === "function") {
			try {
				return clone(args);
			} catch (_) {
				// 回退至浅拷贝
			}
		}
		if (typeof structuredClone === "function") {
			try {
				return structuredClone(args);
			} catch (_) {
				// 回退至浅拷贝
			}
		}
		return Array.isArray(args)
			? args.map(item => (item && typeof item === "object" ? { ...item } : item))
			: [];
	}

	function initParasiteControlVars(vars) {
		if (!vars) return;

		// 是否啟用自訂寄生物上限
		if (typeof vars.CE_parasiteControl !== "boolean") {
			vars.CE_parasiteControl = false;
		}

		// 無限模式（fetus.length + 1）
		if (typeof vars.CE_parasiteUnlimited !== "boolean") {
			vars.CE_parasiteUnlimited = false;
		}

		// 手動上限：陰道
		const maxVagina = parseFiniteNumber(vars.CE_parasiteMaxVagina);
		vars.CE_parasiteMaxVagina = maxVagina !== null ? Math.max(1, Math.trunc(maxVagina)) : 4;

		// 手動上限：肛門
		const maxAnus = parseFiniteNumber(vars.CE_parasiteMaxAnus);
		vars.CE_parasiteMaxAnus = maxAnus !== null ? Math.max(1, Math.trunc(maxAnus)) : 2;
	}

	initParasiteControlVars(getStateVariables());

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

    // ------------------- 通用 Hook 函數 -------------------
    function hookMacro(macroName, {
        cheatVar,          // V.CE_xxx 作弊開關
        multiplierVar,     // V.CE_xxxMultiplier 正數倍率
        negativeVar,       // V.CE_xxxNegativeMultiplier 負數倍率（可選）
        modifyFunc,        // 自訂修改函數 (args, oldArgs, vars) → 回傳新的 args
        logFunc            // 自訂 log 函數 (macroName, oldArgs, newArgs, vars)
    }) {
        if (typeof Macro === "undefined" || typeof Macro?.get !== "function") {
            return false;
        }

        const macro = Macro.get(macroName);
        if (!macro || typeof macro.handler !== "function") {
            console.warn(`[Cheat Extended] ⚠️ 找不到宏: ${macroName}`);
            return false;
        }

        if (macro._CE_hooked || macro.handler._CE_parasiteHooked) {
            return true;
        }

        const originalHandler = macro.handler;

        // 初始化作弊變數（僅在 V 就緒時）
        const initVars = getStateVariables();
        if (initVars) {
            if (cheatVar && typeof initVars[cheatVar] !== 'boolean') initVars[cheatVar] = false;
            if (multiplierVar) {
                const initMult = parseFiniteNumber(initVars[multiplierVar]);
                if (initMult === null || initMult < 1) initVars[multiplierVar] = 1;
            }
            if (negativeVar) {
                const initNeg = parseFiniteNumber(initVars[negativeVar]);
                if (initNeg === null || initNeg < 1) initVars[negativeVar] = 1;
            }
        }

        const wrappedHandler = function(){
            const vars = getStateVariables();
            const hasArgs = Boolean(this && this.args && typeof this.args.length === 'number');
            let args = hasArgs ? Array.from(this.args) : [];
            const oldArgs = [...args];

            if (vars && cheatVar && vars[cheatVar] && typeof modifyFunc === 'function') {
                const modified = modifyFunc(args, oldArgs, vars);
                if (Array.isArray(modified)) {
                    args = modified;
                }

                if (hasArgs) {
                    for (let i = 0; i < args.length; i++) {
                        this.args[i] = args[i];
                    }
                }

                if (typeof logFunc === 'function') {
                    try {
                        logFunc(macroName, oldArgs, args, vars);
                    } catch (e) {
                        console.warn(`[Cheat Extended] ⚠️ ${macroName} log 記錄失敗:`, e);
                    }
                }
            }

            return originalHandler.apply(this, arguments);
        };

        wrappedHandler._CE_parasiteHooked = true;
        macro._CE_hooked = true;
        macro.handler = wrappedHandler;

        console.log(`[Cheat Extended] ✅ 宏 ${macroName} 已 Hook`);
        return true;
    }

    function installParasiteHooks() {
        initParasiteControlVars(getStateVariables());

        // ------------------- impregnateParasite -------------------
        return ['impregnateParasite'].every(name => hookMacro(name, {
            cheatVar: 'CE_parasiteMultiplierEnable',
            multiplierVar: 'CE_parasiteMultiplier',
            negativeVar: null,

            modifyFunc: (args, oldArgs, vars) => {
                // args[0] = parasiteType
                // args[1] = chance | true
                // args[2] = genital
                // args[3] = hermParasite

                if (
                    vars?.CE_parasiteMultiplierEnable &&
                    typeof args[1] === 'number' &&
                    Number.isFinite(args[1])
                ) {
                    const parsedMult = parseFiniteNumber(vars.CE_parasiteMultiplier);
                    const safeMult = (parsedMult !== null && parsedMult >= 1) ? parsedMult : 1;
                    const scaled = args[1] * safeMult;
                    if (Number.isFinite(scaled)) {
                        args[1] = scaled;
                    }
                }

                return args;
            },

            logFunc: (name, oldArgs, newArgs, vars) => {
                if (!vars) return;

                if (!Array.isArray(vars.CE_parasiteMultiplierLog)) {
                    vars.CE_parasiteMultiplierLog = [];
                }

                const dayNum = (typeof Time !== 'undefined' && Time) ? parseFiniteNumber(Time.days) : null;
                const timeLabel = dayNum !== null ? `第${dayNum}天` : '未知時間';

                vars.CE_parasiteMultiplierLog.push({
                    time: timeLabel,
                    macro: name,
                    before: safeCloneArgs(oldArgs),
                    after: safeCloneArgs(newArgs)
                });

                // 只保留最近 5 筆
                if (vars.CE_parasiteMultiplierLog.length > 5) {
                    vars.CE_parasiteMultiplierLog.shift();
                }

                console.log(
                    `[Cheat Extended] 🧬 ${name}`,
                    oldArgs,
                    '→',
                    newArgs
                );
            }
        }));
    }

    if (!installParasiteHooks() && typeof document !== "undefined" && typeof $ === "function") {
        $(document).one(':storyready.CE_parasiteControl', () => {
            installParasiteHooks();
        });
    }

    // 自訂寄生物上限計算函數
    // (在原版代碼插入此函數打補丁）
    function CE_parasiteControlLimit(genital = "anus") {
        const vars = getStateVariables();
        if (!vars) return 1;

        // 無限模式
        if (vars.CE_parasiteUnlimited) {
            const fetusArr = vars.sexStats?.[genital]?.pregnancy?.fetus;
            if (Array.isArray(fetusArr)) {
                const unlimitedCount = fetusArr.length + 1;
                console.log(`[Cheat Extended] ✨ CE_calculateParasiteLimit 無限模式, genital: ${genital}, 上限: ${unlimitedCount}`);
                return unlimitedCount;
            }
        }

        // 手動模式
        let rawLimit = null;
        switch (genital) {
            case "vagina":
                rawLimit = parseFiniteNumber(vars.CE_parasiteMaxVagina);
                break;
            case "anus":
                rawLimit = parseFiniteNumber(vars.CE_parasiteMaxAnus);
                break;
            default:
                rawLimit = 1;
        }

        const customLimit = (rawLimit !== null && rawLimit >= 1) ? Math.trunc(rawLimit) : 1;
        console.log(`[Cheat Extended] ✨ CE_calculateParasiteLimit 手動模式, genital: ${genital}, 上限: ${customLimit}`);
        return customLimit;
    }

    rootObj.CE_parasiteControlLimit = CE_parasiteControlLimit;
})();
