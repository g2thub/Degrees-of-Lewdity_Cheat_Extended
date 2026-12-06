// 隱藏特寫頭上的箭頭按鈕/溫度計
(() => {
    "use strict";

    if (typeof $ !== "function" || typeof document === "undefined") return;

    const HUD_IDS = [
        "#ui-bar-toggle",
        "#characterTemperature",
        "#pepper-sprays",
        "#condoms-sidebar",
        "#condoms-sidebar-text",
    ];
    const hiddenByCE = new WeakSet();

    function getVars() {
        if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
            return State.variables;
        }
        if (typeof V !== "undefined" && typeof V === "object" && V !== null) {
            return V;
        }
        return null;
    }

    function isElementHidden(el) {
        if (!el) return true;
        if (el.hidden === true) return true;
        if (el.style && el.style.display === "none") return true;
        if (typeof getComputedStyle === "function" && typeof el.nodeType === "number") {
            try {
                return getComputedStyle(el).display === "none";
            } catch (_) {
                return false;
            }
        }
        return false;
    }

    function applyHudVisibility() {
        const vars = getVars();
        const shouldHide = vars?.CE_hideUiBarToggleEnable === true;

        for (const selector of HUD_IDS) {
            const $nodes = $(selector);
            if (!$nodes) continue;

            if (typeof $nodes.each === "function") {
                $nodes.each(function (_, rawEl) {
                    const el = rawEl || this;
                    if (!el || typeof el !== "object") return;
                    if (shouldHide) {
                        if (!isElementHidden(el)) {
                            hiddenByCE.add(el);
                        }
                        $(el).toggle(false);
                    } else if (hiddenByCE.has(el)) {
                        hiddenByCE.delete(el);
                        $(el).toggle(true);
                    }
                });
            } else if (shouldHide && typeof $nodes.toggle === "function") {
                $nodes.toggle(false);
            }
        }
    }

    const ns = ".CEHideUiBarToggle";
    $(document).off(ns);
    $(document).on(`:passagedisplay${ns}`, () => {
        if (typeof setTimeout === "function") {
            setTimeout(applyHudVisibility, 100); // 延時 100ms，可視情況調整
        } else {
            applyHudVisibility();
        }
    });

    // 隱藏cheat Extended 於狀態欄的操作介面
    $(document).on(`:passageend${ns}`, () => {
        const vars = getVars();
        const toggleEnabled = vars?.CE_hideCEToggleDisable === true;
        $("#CE_Toggle").toggle(!toggleEnabled);
        $("#CEstatebox").toggle(!toggleEnabled);
    });
})();