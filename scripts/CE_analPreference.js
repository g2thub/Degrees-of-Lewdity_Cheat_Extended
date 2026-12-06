(function (root, factory) {
    "use strict";

    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        const mount = () => {
            const setup = target.setup;
            if (!setup || (typeof setup !== "object" && typeof setup !== "function")) return false;
            if (!Object.isExtensible(setup)) return false;
            setup.CEAnalPreference = pluginApi;
            return true;
        };
        if (mount()) return true;
        if (!target.document || typeof target.jQuery !== "function") return false;
        const namespace = ".CEAnalPreferenceRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const FORCED_ACTION_SCORE = 160;

    function hasChastityItem(V) {
        const type = V?.worn?.genitals?.type;
        if (Array.isArray(type)) return type.includes("chastity");
        return typeof type === "string" && type.includes("chastity");
    }

    function anusCanBeTargeted(V) {
        const worn = V?.worn || {};
        const lower = worn.lower?.anus_exposed;
        const overLower = worn.over_lower?.anus_exposed;
        const underLower = worn.under_lower?.anus_exposed;
        const genitals = worn.genitals?.anus_exposed;

        // This mirrors the reachable clothing branches in the host penisinit widget.
        return lower !== 1 || overLower !== 1 || underLower !== 1 || genitals === 1;
    }

    function canForceEnemyAnal(V, npcIndex) {
        const npc = V?.NPCList?.[npcIndex];
        return V?.CE_analPreferenceEnabled === true
            && hasChastityItem(V)
            && V?.settings?.analEnabled === true
            && V?.anususe === 0
            && V?.walltype !== "front"
            && npc?.location?.genitals === 0
            && npc?.location?.head !== "genitals"
            && anusCanBeTargeted(V);
    }

    function forceEnemyChoice(V, npcIndex) {
        if (!canForceEnemyAnal(V, npcIndex)) return false;
        const rawAnger = Number(V.enemyanger);
        const anger = V.enemyanger !== "" && V.enemyanger !== null && typeof V.enemyanger !== "boolean" && Number.isFinite(rawAnger)
            ? rawAnger
            : 0;
        V.rng = Math.max(0, Math.min(100, FORCED_ACTION_SCORE - anger));
        return true;
    }

    return {
        FORCED_ACTION_SCORE,
        hasChastityItem,
        anusCanBeTargeted,
        canForceEnemyAnal,
        forceEnemyChoice
    };
});
