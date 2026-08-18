/** Read-only inventory transactions for story source conditions. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryInventoryAdapter = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    function inventoryReceipt(inventory) {
        if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) return null;
        return Object.keys(inventory).map(key => Object.freeze({
            key,
            amount: inventory[key]?.amount,
        }));
    }

    function sameReceipt(left, right) {
        if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
        return left.every((item, index) => item.key === right[index].key
            && Object.is(item.amount, right[index].amount));
    }

    // Stall Rent overwrites _foodstuffSample for every eligible key, so the last key wins.
    function selectStallSample(inventory, catalog) {
        if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) {
            return { ok: false, code: "foodstuff-inventory-unavailable" };
        }
        if (!catalog || typeof catalog !== "object" || Array.isArray(catalog)) {
            return { ok: false, code: "foodstuff-catalog-unavailable" };
        }
        let selected = null;
        for (const key of Object.keys(inventory)) {
            if (Number(inventory[key]?.amount) < 1) continue;
            if (!Object.prototype.hasOwnProperty.call(catalog, key) || catalog[key]?.plural === undefined) {
                return { ok: false, code: "foodstuff-catalog-entry-unavailable", key };
            }
            selected = { key, amount: inventory[key].amount, plural: catalog[key].plural };
        }
        return selected
            ? { ok: true, selected: Object.freeze(selected) }
            : { ok: false, code: "foodstuff-sample-unavailable" };
    }

    function createStallSampleTransaction(host) {
        if (typeof host?.readInventory !== "function" || typeof host?.readCatalog !== "function") {
            return { ok: false, diagnostics: [{ code: "native-inventory-api-unavailable" }] };
        }
        const inventory = host.readInventory();
        const catalog = host.readCatalog();
        const selection = selectStallSample(inventory, catalog);
        if (!selection.ok) return { ok: false, diagnostics: [{ code: selection.code, key: selection.key }] };
        const receipt = inventoryReceipt(inventory);
        const assertUnchanged = () => {
            const current = inventoryReceipt(host.readInventory());
            if (!sameReceipt(receipt, current)) throw new Error("foodstuff inventory changed during read-only transaction");
            const currentSelection = selectStallSample(host.readInventory(), host.readCatalog());
            if (!currentSelection.ok || currentSelection.selected.key !== selection.selected.key) {
                throw new Error("selected foodstuff sample is no longer available");
            }
            return true;
        };
        return Object.freeze({
            ok: true,
            changed: false,
            readOnly: true,
            selected: selection.selected,
            receipt: Object.freeze(receipt),
            writes: Object.freeze([]),
            apply: assertUnchanged,
            compensate: assertUnchanged,
        });
    }

    function browserHost(root) {
        return Object.freeze({
            readInventory: () => root.State?.variables?.foodstuff || root.V?.foodstuff,
            readCatalog: () => root.setup?.foodstuff,
        });
    }

    return {
        inventoryReceipt, sameReceipt, selectStallSample, createStallSampleTransaction, browserHost,
    };
});
