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

    function getSetup() {
        if (typeof setup !== "undefined" && setup && typeof setup === "object") {
            return setup;
        }
        if (typeof window !== "undefined" && window.setup && typeof window.setup === "object") {
            return window.setup;
        }
        if (typeof globalThis !== "undefined" && globalThis.setup && typeof globalThis.setup === "object") {
            return globalThis.setup;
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

    function formatSlotArg(slot) {
        return /^[A-Za-z0-9_]+$/.test(slot) ? slot : JSON.stringify(slot);
    }

    function ensureRepairLockSlots(vars) {
        if (!vars || !vars.worn || typeof vars.worn !== "object") {
            return false;
        }
        if (
            !vars.CE_autoRepairClothesLockSlots ||
            typeof vars.CE_autoRepairClothesLockSlots !== "object" ||
            Array.isArray(vars.CE_autoRepairClothesLockSlots)
        ) {
            vars.CE_autoRepairClothesLockSlots = {};
        }
        Object.keys(vars.worn).forEach(slot => {
            if (vars.CE_autoRepairClothesLockSlots[slot] === undefined) {
                vars.CE_autoRepairClothesLockSlots[slot] = false;
            }
        });
        return true;
    }

    if (typeof Macro !== "undefined" && typeof Macro?.add === "function") {
        Macro.add("CE_autoRepairClothes", {
            handler() {
                // 取得恢復比例參數，如果沒有提供則預設 0.5（即恢復 50%）
                const rawRatio = (this?.args && this.args.length > 0) ? this.args[0] : undefined;
                const ratio = (rawRatio === undefined || rawRatio === null) ? 0.5 : parseFiniteNumber(rawRatio);

                // 傳入比例參數為零、負數或非法值直接返回
                if (ratio === null || ratio <= 0) return;

                // 取得可選部位參數，如果提供就只操作該部位
                const targetSlot = this?.args?.[1] || null;

                const vars = getStateVariables();
                const setupObj = getSetup();

                // 確認玩家的穿戴資料和原始服裝資料存在
                if (
                    !vars ||
                    !vars.worn ||
                    typeof vars.worn !== "object" ||
                    !setupObj ||
                    !setupObj.clothes ||
                    typeof setupObj.clothes !== "object"
                ) {
                    if (typeof this?.error === "function") {
                        return this.error("V.worn 或 setup.clothes 未定義！");
                    }
                    return;
                }

                // 遍歷所有部位（slot），例如 face、upper、lower 等
                Object.keys(vars.worn).forEach(slot => {
                    // 如果傳入 targetSlot，只處理該部位
                    if (targetSlot && slot !== targetSlot) return;

                    const wornItem = vars.worn[slot];          // 玩家當前穿的服裝
                    const slotClothesList = setupObj.clothes[slot]; // 該部位所有原始服裝列表

                    // 如果該部位沒有穿戴物或列表不存在，跳過
                    if (!wornItem || typeof wornItem !== "object" || !Array.isArray(slotClothesList)) return;

                    // 跳過赤裸條目
                    if (wornItem.variable === "naked" || wornItem.name === "naked") return;

                    // 在原始服裝列表中找到玩家當前穿的服裝
                    const proto = slotClothesList.find(c => c && c.variable === wornItem.variable);

                    // 如果找不到對應原始服裝，或者該原始服裝沒有定義耐久，跳過
                    if (!proto || proto.integrity == null) return;

                    // 讀取並校驗當前耐久與最大耐久
                    const currentIntegrity = parseFiniteNumber(wornItem.integrity);
                    const maxIntegrity = parseFiniteNumber(proto.integrity);
                    if (currentIntegrity === null || maxIntegrity === null || maxIntegrity <= 0) return;

                    // 已達或高於基礎耐久上限（例如強化服裝）時不進行降級或修改
                    if (currentIntegrity >= maxIntegrity) return;

                    // 計算本次增加的耐久值（向上取整）
                    const increase = Math.ceil(maxIntegrity * ratio);
                    if (!Number.isFinite(increase) || increase <= 0) return;

                    // 計算恢復後的耐久，但不超過最大值
                    const newIntegrity = Math.min(currentIntegrity + increase, maxIntegrity);
                    if (newIntegrity <= currentIntegrity) return;

                    // 取得顯示名稱，優先使用中文名稱，沒有則用英文，最後用 slot 名稱代替
                    const name = wornItem.cn_name_cap || wornItem.name || slot;

                    // 在控制台輸出恢復過程，方便檢查
                    console.log(`[cheat Extended] ${name} (${slot})的耐久度： ${currentIntegrity} -> ${newIntegrity}`);

                    // 更新玩家穿戴物的耐久值
                    wornItem.integrity = newIntegrity;
                });
            }
        });
    }

    if (typeof registerCE_genericTimeEvent === "function") {
        registerCE_genericTimeEvent("onDay", "CE_每日恢復服裝耐久事件", () => {
            const vars = getStateVariables();
            if (!vars) return;

            // 初始化控制變量，避免 undefined
            if (vars.CE_autoRepairClothesEnabled === undefined) vars.CE_autoRepairClothesEnabled = false;
            if (vars.CE_autoRepairClothesRatio === undefined) vars.CE_autoRepairClothesRatio = 0.5;

            // 只有當開關開啟時才執行恢復
            if (!vars.CE_autoRepairClothesEnabled) {
                console.log("[cheat Extended] 自動恢復服裝耐久功能關閉，跳過恢復");
                return;
            }

            const parsedRatio = parseFiniteNumber(vars.CE_autoRepairClothesRatio);
            const ratio = (parsedRatio !== null && parsedRatio >= 0) ? parsedRatio : 0.5;
            if (parsedRatio === null || parsedRatio < 0) {
                vars.CE_autoRepairClothesRatio = ratio;
            }
            if (ratio <= 0) return;

            if (!vars.worn || typeof vars.worn !== "object") return;
            if (typeof Wikifier === "undefined" || typeof Wikifier?.wikifyEval !== "function") return;

            // 遍歷所有穿戴部位
            Object.keys(vars.worn).forEach(slot => {
                // 檢查該部位是否在鎖定列表中
                // 只有不在鎖定列表才需要每日恢復
                const isLocked = vars.CE_autoRepairClothesLockSlots?.[slot];
                if (!isLocked && vars.worn[slot]) {
                    Wikifier.wikifyEval(
                        `<<CE_autoRepairClothes ${Number(ratio)} ${formatSlotArg(slot)}>>`
                    );
                }
            });
        });
    }

    /*
    registerCE_genericTimeEvent('onDay', 'CE_每日恢復服裝耐久事件', () => {
        // 初始化控制變量，避免 undefined
        if (V.CE_autoRepairClothesEnabled === undefined) V.CE_autoRepairClothesEnabled = false;
        if (V.CE_autoRepairClothesRatio === undefined) V.CE_autoRepairClothesRatio = 0.5;

        // 只有當開關開啟時才執行恢復
        if (V.CE_autoRepairClothesEnabled) {
            Wikifier.wikifyEval(
                `<<CE_autoRepairClothes ${V.CE_autoRepairClothesRatio}>>`
            );
        } else {
            console.log('[cheat Extended] 自動恢復服裝耐久功能關閉，跳過恢復');
        }
    });
    */

    if (typeof document !== "undefined" && typeof $ === "function") {
        $(document)
            .off(".CE_autoRepairClothes")
            .on(":passagedisplay.CE_autoRepairClothes", () => {
                const vars = getStateVariables();
                if (!vars) return;

                // 初始化開關
                if (vars.CE_autoRepairLockEnabled === undefined) vars.CE_autoRepairLockEnabled = false;

                // 僅在 V.worn 就緒時建立/補全鎖定表，避免標題頁提前鎖死為空物件
                if (!ensureRepairLockSlots(vars)) return;

                // 先確認開關存在並啟用
                if (!vars.CE_autoRepairClothesEnabled) return;
                if (!vars.CE_autoRepairLockEnabled) return;
                if (typeof Wikifier === "undefined" || typeof Wikifier?.wikifyEval !== "function") return;

                // 遍歷所有穿戴部位
                Object.keys(vars.worn).forEach(slot => {
                    // 檢查該部位是否在鎖定列表中
                    const isLocked = vars.CE_autoRepairClothesLockSlots?.[slot];
                    const ratio = 1;

                    if (isLocked && vars.worn[slot]) {
                        console.log(`[cheat Extended] ${slot}服裝鎖定耐久度`);
                        Wikifier.wikifyEval(
                            `<<CE_autoRepairClothes ${Number(ratio)} ${formatSlotArg(slot)}>>`
                        );
                    }
                });
            });
    }
})();
