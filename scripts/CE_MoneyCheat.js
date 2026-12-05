/**
 * [Cheat Extended] Money Macro Hook
 *
 * 目的：
 *  - 攔截 SugarCube 的 <<money ...>> 宏
 *  - 改寫參數（收入倍率、支出倍率）
 *  - 使用原 money() 函數進行更新
 *  - 對所有宏修改進行排隊（供 CE_moneyWatch 檢查）
 *
 * 注意：
 *  - 此 HOOK 不會覆蓋 money() 本體，而是攔截宏
 *  - CE_moneyWatch 會比對 realDelta - macroDelta → 找非法修改
 */

(function () {
function _ceGetVars() {
    if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
        return State.variables;
    }
    if (typeof V === "object" && V !== null) {
        return V;
    }
    return null;
}

function _ceIsFiniteNumber(value) {
    return value !== undefined && value !== null && value !== "" && typeof value !== "boolean" && typeof value !== "object" && Number.isFinite(Number(value));
}

function _ceNormalizeIntegerPence(value) {
    const rounded = Math.round(value);
    return Object.is(rounded, -0) ? 0 : rounded;
}

(function(){
    const getVars = _ceGetVars;
    const isFiniteNumberValue = _ceIsFiniteNumber;
    const normalizeIntegerPence = _ceNormalizeIntegerPence;

    const macro = (typeof Macro !== "undefined" && typeof Macro?.get === "function")
        ? Macro.get('money')
        : null;
    if (!macro) {
        console.error("[Cheat Extended] ❌ 找不到 money 宏");
        return;
    }

    if (macro._CE_hooked) {
        return;
    }
    macro._CE_hooked = true;

    const originalHandler = macro.handler;

    // 小工具：局部駝峰化
    const toCamelCaseLocal = str => str
        .replace(/[_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '')
        .replace(/^(.)/, (_, c) => c.toLowerCase());


    /*---------------------------------------------------------
     * 初始化 CE 變數（確保 V 存在後才啟動）
     *---------------------------------------------------------*/
    function initMoneyVars() {
        const vars = getVars();
        if (!vars) return false;

        let initialized = false;

        if (typeof vars.CE_moneyCheat !== 'boolean') {
            vars.CE_moneyCheat = false;
            initialized = true;
        }
        if (!isFiniteNumberValue(vars.CE_moneyInMultiplier) || Number(vars.CE_moneyInMultiplier) < 1) {
            vars.CE_moneyInMultiplier = 2;
            initialized = true;
        }
        if (!isFiniteNumberValue(vars.CE_moneyOutMultiplier) || Number(vars.CE_moneyOutMultiplier) < 0) {
            vars.CE_moneyOutMultiplier = 0.5;
            initialized = true;
        }
        if (typeof vars.CE_moneyWatchEnabled !== 'boolean') {
            vars.CE_moneyWatchEnabled = false;
            initialized = true;
        }

        if (initialized) {
            console.log("[Cheat Extended] ✅ CE_moneyHook 變數初始化完成");
        }
        return true;
    }

    if (!initMoneyVars() && typeof setInterval === "function") {
        const interval = setInterval(() => {
            if (initMoneyVars() && typeof clearInterval === "function") {
                clearInterval(interval);
            }
        }, 50);
    }


    /*---------------------------------------------------------
     * 重新 hook money 宏 handler
     *---------------------------------------------------------*/
    macro.handler = function() {
        try {
            const vars = getVars();
            const args = Array.isArray(this?.args) ? Array.from(this.args) : [];
            const rawAmount = args[0];
            if (!isFiniteNumberValue(rawAmount)) {
                console.warn("[Cheat Extended] ⚠️ money 宏收到非有限數值參數，已略過：", rawAmount);
                return null;
            }

            let amount = Number(rawAmount);
            let source = args[1];
            const optional = (args[2] && typeof args[2] === "object") ? args[2] : {};

            optional._CE_macroTriggered = true;

            let modified = false;

            // 收支倍率處理
            if (vars?.CE_moneyCheat) {
                const inMult = isFiniteNumberValue(vars.CE_moneyInMultiplier)
                    ? Number(vars.CE_moneyInMultiplier)
                    : 1;
                const outMult = isFiniteNumberValue(vars.CE_moneyOutMultiplier)
                    ? Number(vars.CE_moneyOutMultiplier)
                    : 1;

                if (amount > 0 && inMult > 1) {
                    console.log(`[Cheat Extended] 💰 收入 ${amount} → ${amount * inMult}`);
                    amount *= inMult;
                    modified = true;
                }

                else if (amount < 0 && outMult >= 0 && outMult < 1) {
                    console.log(`[Cheat Extended] 💸 支出 ${amount} → ${amount * outMult}`);
                    amount *= outMult;
                    modified = true;
                }
            }

            amount = normalizeIntegerPence(amount);

            if (modified && typeof source === "string" && source.length > 0) {
                source = toCamelCaseLocal(source + "_modifiedByCE");
            }


            /*---------------------------------------------------------
             * 呼叫 money()（若宿主未暴露則回退至原始宏處理器）+ 將變動記錄進隊列
             *---------------------------------------------------------*/
            try {
                const moneyFn = typeof money === "function"
                    ? money
                    : (typeof window !== "undefined" && typeof window.money === "function" ? window.money : null);

                if (moneyFn) {
                    moneyFn(amount, source, optional);
                } else if (typeof originalHandler === "function") {
                    let callCtx = this;
                    if (Array.isArray(this?.args)) {
                        this.args[0] = amount;
                        if (modified && typeof source === "string" && source.length > 0) {
                            this.args[1] = source;
                        }
                    } else {
                        const nextArgs = Array.from(args);
                        nextArgs[0] = amount;
                        if (modified && typeof source === "string" && source.length > 0) {
                            nextArgs[1] = source;
                        }
                        callCtx = Object.assign(Object.create(Object.getPrototypeOf(this || {})), this, { args: nextArgs });
                    }
                    originalHandler.call(callCtx);
                } else {
                    throw new ReferenceError("money handler unavailable");
                }

                // 記錄宏修改
                if (vars?.CE_moneyWatchEnabled) {
                    vars.CE_moneyChangeQueue = Array.isArray(vars.CE_moneyChangeQueue) ? vars.CE_moneyChangeQueue : [];
                    vars.CE_moneyChangeQueue.push({
                        delta: amount,
                        source: source || "unknown"
                    });
                    console.log(`[Cheat Extended] 📝 宏修改已記錄：delta=${amount}, source=${source || "unknown"}`);
                }

                return;

            } catch (e) {
                console.error("[Cheat Extended] ❌ money() 執行失敗：", e);
                return null;
            }

        } catch (err) {
            console.error("[Cheat Extended] ❌ money 宏 hook handler 發生例外：", err);
        }
    };

    console.log("[Cheat Extended] ✅ Money macro handler 已 hook");
})();



/**
 * [Cheat Extended] Money Change Detector
 *
 * 回傳：數字
 *  - 0 → 完全正常，來自宏
 *  - 正數 → V.money 增加了不該增加的錢
 *  - 負數 → V.money 被非法扣錢
 */

(function () {
    const rootObj = typeof window !== "undefined" ? window : globalThis;

    rootObj.CE_moneyWatch = function (lastMoney) {
        const vars = _ceGetVars();

        if (!vars || !_ceIsFiniteNumber(vars.money)) {
            console.error("[Cheat Extended][Money Watch] ❌ V.money 無效");
            return 0;
        }
        if (!_ceIsFiniteNumber(lastMoney)) {
            console.warn("[Cheat Extended][Money Watch] ⚠ lastMoney 無效 → 視為無異常");
            return 0;
        }

        const queue = Array.isArray(vars.CE_moneyChangeQueue) ? vars.CE_moneyChangeQueue : [];
        let deltaMacro = 0;

        for (const ch of queue) {
            if (ch && _ceIsFiniteNumber(ch.delta)) {
                deltaMacro += Number(ch.delta);
            }
        }

        const deltaReal = Number(vars.money) - Number(lastMoney);
        const rawUnexpected = deltaReal - deltaMacro;
        if (!Number.isFinite(rawUnexpected)) {
            return 0;
        }

        return _ceNormalizeIntegerPence(rawUnexpected); // ← ⭐ 台柱
    };

})();



/**
 * [Cheat Extended] 金錢變化監控事件註冊
 */

function registerMoneyWatchEvent() {
    const rootObj = typeof window !== "undefined" ? window : globalThis;
    const modUtils = rootObj.modUtils;
    const logger = modUtils?.getLogger?.() || console;
    const getModExact = name => (
        typeof modUtils?.getAnyModByNameNoAlias === 'function'
            ? modUtils.getAnyModByNameNoAlias(name)
            : modUtils?.getMod?.(name)
    );
    const maplebirchMod = getModExact('maplebirch');
    const simpleMod = maplebirchMod ? undefined : getModExact('Simple Frameworks');

    let lastMoney = null;
    let lastActiveIndex = null;
    let lastTurns = null;
    let lastMoment = null;
    let lastVars = null;
    const seenMoments = new WeakSet();
    const seenOldVars = new WeakSet();

    function resetBaseline(vars = _ceGetVars(), options = {}) {
        lastMoney = null;
        if (vars && Array.isArray(vars.CE_moneyChangeQueue)) {
            vars.CE_moneyChangeQueue = [];
        }
        if (options.resetHistory) {
            lastActiveIndex = null;
            lastTurns = null;
            lastMoment = null;
            lastVars = null;
        }
    }

    function installWatchToggleHook(vars) {
        if (!vars || typeof vars !== "object") return;
        if (!Object.prototype.hasOwnProperty.call(vars, "CE_moneyWatchEnabled")) return;
        const desc = Object.getOwnPropertyDescriptor(vars, "CE_moneyWatchEnabled");
        if (desc && desc.configurable === false) return;
        if (desc && desc.get && desc.get._CE_moneyWatchToggle) return;

        let _watchEnabled = Boolean(vars.CE_moneyWatchEnabled);
        const getter = function () {
            return _watchEnabled;
        };
        getter._CE_moneyWatchToggle = true;

        Object.defineProperty(vars, "CE_moneyWatchEnabled", {
            configurable: true,
            enumerable: true,
            get: getter,
            set(nextVal) {
                const prev = Boolean(_watchEnabled);
                _watchEnabled = nextVal;
                if (!nextVal || (!prev && nextVal)) {
                    resetBaseline(_ceGetVars());
                }
            }
        });
    }

    function checkHistoryOrStateTransition(vars) {
        const state = typeof State !== "undefined" && State ? State : null;
        let resetNeeded = false;

        if (state && _ceIsFiniteNumber(state.activeIndex)) {
            const idx = Number(state.activeIndex);
            if (lastActiveIndex !== null && idx < lastActiveIndex) {
                resetNeeded = true;
            }
            lastActiveIndex = idx;
        }

        if (state && _ceIsFiniteNumber(state.turns)) {
            const turns = Number(state.turns);
            if (lastTurns !== null && turns < lastTurns) {
                resetNeeded = true;
            }
            lastTurns = turns;
        }

        if (state && state.active && typeof state.active === "object" && state.active !== lastMoment) {
            if (seenMoments.has(state.active)) {
                resetNeeded = true;
            } else {
                seenMoments.add(state.active);
            }
            lastMoment = state.active;
        }

        if (vars && vars !== lastVars) {
            if (lastVars) {
                seenOldVars.add(lastVars);
            }
            if (seenOldVars.has(vars)) {
                resetNeeded = true;
            }
            lastVars = vars;
        }

        if (resetNeeded) {
            resetBaseline(vars);
        }
    }

    if (typeof Save !== "undefined" && Save?.onLoad && typeof Save.onLoad.add === "function") {
        Save.onLoad.add(() => {
            const vars = _ceGetVars();
            resetBaseline(vars, { resetHistory: true });
            installWatchToggleHook(vars);
        });
    }

    if (typeof $ === "function" && typeof document !== "undefined") {
        const ns = ".CEMoneyWatch";
        $(document).off(ns);
        $(document).on(`:passageinit${ns}`, () => {
            const vars = _ceGetVars();
            checkHistoryOrStateTransition(vars);
            installWatchToggleHook(vars);
        });
        $(document).on(`:passagestart${ns}`, () => {
            installWatchToggleHook(_ceGetVars());
        });
    }

    installWatchToggleHook(_ceGetVars());

    function moneyWatchAction() {
        const vars = _ceGetVars();
        checkHistoryOrStateTransition(vars);
        installWatchToggleHook(vars);

        if (!vars || !vars.CE_moneyWatchEnabled) {
            resetBaseline(vars);
            return;
        }

        if (!_ceIsFiniteNumber(vars.money)) {
            return;
        }

        if (lastMoney === null) {
            lastMoney = Number(vars.money);
            vars.CE_moneyChangeQueue = [];
            console.log(`[Cheat Extended] ✅ moneyWatchAction已初始化， 原始金錢為： ${lastMoney}`);
            return;
        }

        if (typeof rootObj.CE_moneyWatch !== "function") return;

        const rawUnexpected = rootObj.CE_moneyWatch(lastMoney);
        const deltaUnexpected = _ceIsFiniteNumber(rawUnexpected) ? _ceNormalizeIntegerPence(Number(rawUnexpected)) : 0;

        if (deltaUnexpected !== 0) {
            console.warn(`[Cheat Extended] ⚠️ 偵測到非經由宏金錢變動：差額 ${deltaUnexpected}`);
            console.warn(`[Cheat Extended] ⚠️ 開始嘗試路由：`);

            // ⭐ 偵測到非經由宏金錢變動Todo：

            if (!_ceIsFiniteNumber(vars.money)) {
                console.warn(`[Cheat Extended] ❌ V.money 異常=>${vars.money}，無法路由非宏變動`);
                console.warn(`[Cheat Extended] ⚠️ 嘗試恢復：`);
                vars.money = lastMoney;
                console.warn(`[Cheat Extended] ⚠️ V.money => ${vars.money}`);

            } else if (typeof Wikifier !== "undefined" && typeof Wikifier?.wikifyEval === "function") {

                try {
                    // 嘗試先扣掉 V.money，然後透過 <<money>> 宏路由
                    vars.money = Number(vars.money) - deltaUnexpected;
                    Wikifier.wikifyEval(`<<money ${deltaUnexpected} unknown>>`);
                    console.log(`[Cheat Extended] ✅ 非經由宏金錢變動已路由：${deltaUnexpected}，V.money 已同步`);

                } catch (e) {
                    // 回滾 V.money
                    vars.money = Number(vars.money) + deltaUnexpected;
                    console.error(`[Cheat Extended] ❌ 嘗試路由未知來源 V.money 變動失敗: ${deltaUnexpected}`);
                    console.error(`[Cheat Extended] 🔹 例外訊息:`, e);
                    console.warn(`[Cheat Extended] ⚠️ 金錢變動未能路由，V.money 已回滾`);
                }
            }
        }

        // 更新快照與清空隊列
        lastMoney = Number(vars.money);
        vars.CE_moneyChangeQueue = [];
    }


    if (maplebirchMod && typeof rootObj.maplebirch?.dynamic?.regTimeEvent === 'function') {
        rootObj.maplebirch.dynamic.regTimeEvent('onSec', 'CE_money_Watch', {
            action: moneyWatchAction,
            priority: 0,
            once: false
        });
      //  logger.log('[Cheat Extended] ✅ Maplebirch 已註冊金錢變化監控事件');
        console.log('[Cheat Extended] ✅ Maplebirch 已註冊金錢變化監控事件');

    } else if (simpleMod && typeof rootObj.TimeEvent === 'function') {
        new rootObj.TimeEvent('onSec', 'CE_money_Watch').Action(moneyWatchAction);
      //  logger.log('[Cheat Extended] ✅ Simple Frameworks 已註冊金錢變化監控事件');
        console.log('[Cheat Extended] ✅ Simple Frameworks 已註冊金錢變化監控事件');

    } else {
        logger.error('[Cheat Extended] ❌ 未檢測到框架，無法註冊金錢監控事件');
        console.error('[Cheat Extended] ❌ 未檢測到框架，無法註冊金錢監控事件');
    }
}

registerMoneyWatchEvent();
(typeof window !== "undefined" ? window : globalThis).registerMoneyWatchEvent = registerMoneyWatchEvent;
})();

/*================================================================
【Cheat Extended：完整金錢監控流程圖】

┌─────────────────────────────────────────┐
│ ① 遊戲執行 <<money amount source>> 宏  │
│    - Passage / 劇情 / 玩家觸發           │
└─────────────────────────────────────────┘
                     ↓ hook

┌─────────────────────────────────────────┐
│ ② Money Macro Hook handler             │
│    - 取得參數：amount, source, optional│
│    - 套用收支倍率（V.CE_moneyCheat 啟用）│
│       → 收入乘 V.CE_moneyInMultiplier   │
│       → 支出乘 V.CE_moneyOutMultiplier  │
│    - 呼叫 money(amount, source, optional) │
│    - 若 V.CE_moneyWatchEnabled 啟用：    │
│         → 將 {delta: amount, source} 推入 V.CE_moneyChangeQueue │
│         → console.log 記錄宏修改        │
└─────────────────────────────────────────┘
                     ↓（隊列累積）

┌─────────────────────────────────────────┐
│ ③ 每秒（遊戲時間）觸發 moneyWatchAction()          │
│    - 若 lastMoney === null：初始化快照 │
│        → lastMoney = V.money           │
│        → 清空 V.CE_moneyChangeQueue    │
│        → console.log 初始化訊息        │
│    - 檢查 V.CE_moneyWatchEnabled 開關  │
│    - 呼叫 CE_moneyWatch(lastMoney)      │
└─────────────────────────────────────────┘
                     ↓

┌─────────────────────────────────────────┐
│ ④ CE_moneyWatch(lastMoney)             │
│    - 取得 V.CE_moneyChangeQueue        │
│    - 計算 deltaMacro = Σ(queue.delta)  │
│    - 計算 deltaReal = V.money - lastMoney │
│    - deltaUnexpected = deltaReal - deltaMacro │
│    - return deltaUnexpected             │
└─────────────────────────────────────────┘
                     ↓

┌─────────────────────────────────────────┐
│ ⑤ 若 deltaUnexpected !== 0：            │
│    - console.warn 偵測到非經由宏金錢變動        │
│    - 嘗試路由非宏變動：                 │
│       a) 檢查 V.money 是否有效          │
│       b) 嘗試 V.money -= deltaUnexpected│
│       c) 透過 <<money deltaUnexpected>> 宏同步 │
│    - 若路由失敗：                        │
│       → 回滾 V.money += deltaUnexpected  │
│       → console.error / console.warn     │
└─────────────────────────────────────────┘
                     ↓

┌─────────────────────────────────────────┐
│ ⑥ 更新狀態                               │
│    - lastMoney = V.money                 │
│    - 清空 V.CE_moneyChangeQueue          │
└─────────────────────────────────────────┘

【說明】
- Money 宏：記錄合法宏操作
- V.CE_moneyWatchEnabled：控制是否啟用監控
- CE_moneyWatch：比對宏隊列 vs 真實金錢變化
- moneyWatchAction：定期檢測非宏變動，並嘗試路由
- lastMoney null 初始判斷避免讀檔前錯誤
- console.log / warn / error 用於 Debug 及異常提示

================================================================*/