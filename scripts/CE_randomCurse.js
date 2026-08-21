(function (root) {
    "use strict";

    const CANDIDATES = [
        { slot: "face", macro: "facewear", names: ["gag", "blindfold", "gag and blindfold"] },
        { slot: "feet", macro: "feetwear", names: ["ropes", "ankle cuffs", "ball and chain"] },
        { slot: "genitals", macro: "genitalswear", names: ["chastity belt", "gold chastity belt"] }
    ];

    function apply(V, setup, Wikifier, rng) {
        const choices = [];
        for (const candidate of CANDIDATES) {
            const current = V.worn?.[candidate.slot];
            if (current && current.name !== "naked") continue;
            const items = setup.clothes?.[candidate.slot];
            if (!Array.isArray(items)) continue;
            for (const item of items) {
                if (candidate.names.includes(item.name) && item.cursed !== 1) choices.push({ candidate, item });
            }
        }
        if (!choices.length) return { ok: false, message: "没有可用的束缚" };
        const selected = choices[Math.floor(rng() * choices.length)];
        const escaped = String(selected.item.name).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        try {
            Wikifier.wikifyEval(`<<${selected.candidate.macro} "${escaped}">>`);
        } catch (error) {
            return { ok: false, message: String(error?.message || error) };
        }
        const worn = V.worn?.[selected.candidate.slot];
        if (!worn || worn.name !== selected.item.name) return { ok: false, message: "穿戴失败" };
        worn.cursed = 1;
        return { ok: true, name: worn.name, slot: selected.candidate.slot };
    }

    root.setup = root.setup || {};
    root.setup.CERandomCurse = { apply };
})(typeof window !== "undefined" ? window : globalThis);
