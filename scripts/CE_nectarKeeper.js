// registerCE_genericTimeEvent定義於CE_Time_Event.js
// boot.json本腳本需放置於CE_Time_Event.js下放避免錯誤
// 功能：蜜飲者特質鎖定，不用天天找花蜜喝了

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

    if (typeof registerCE_genericTimeEvent !== "function") {
        return;
    }

    registerCE_genericTimeEvent("onDay", "CE_蜜飲者特質鎖定", () => {
        const vars = getStateVariables();
        // 未啟用時立即退出，不讀取或改寫任何宿主狀態
        if (!vars || !vars.CE_nectarKeeperEnabled) return;

        // 確認特質陣列存在且包含蜜飲者特質
        if (!Array.isArray(vars.backgroundTraits) || !vars.backgroundTraits.includes("plantlover")) return;

        // 邏輯=>功能啟用則每日蜜飲者timer+1(剛好與每日-1互相抵消達到鎖定目的)
        const currentTimer = (typeof vars.nectar_timer === "number" && Number.isFinite(vars.nectar_timer))
            ? vars.nectar_timer
            : 0;
        vars.nectar_timer = Math.max(0, currentTimer + 1);
    });
})();
