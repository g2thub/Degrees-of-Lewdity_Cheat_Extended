/*
 * Portable wardrobe.
 *
 * The game wardrobe widgets refresh their own DOM and call updateMoment(), so
 * they can be rendered in an overlay without changing the current passage.
 * The exit widget is deliberately omitted: every original wardrobe exit is a
 * hard-coded passage link to a physical wardrobe location. Some original
 * clothing links still refresh the current passage; they do not target a
 * physical wardrobe and are retained for compatibility with the game widget.
 *
 * Restricted-location behaviour (v1.20 Dev20260808):
 * When the player opens the wardrobe during combat or from a passage that is
 * NOT in setup.majorAreas, a SweetAlert2 prompt asks whether to teleport to
 * the last safe passage first, or open the overlay in place.
 *   - Confirm ("傳送回安全屋"): calls <<endcombat>> when in combat, then
 *     navigates to $safePassage (validated via Story.has, fallback: "Bedroom"),
 *     and opens the overlay once the new passage has fully rendered.
 *   - Cancel  ("留在原地開啟"): opens the overlay immediately, no navigation.
 *   - Dismiss (ESC / backdrop / ×): aborts entirely; nothing happens.
 * If modSweetAlert2Mod is unavailable the restriction check is skipped and
 * the overlay opens in place without prompting.
 */
(function () {
    const state = {
        active: false,
        prompting: false,   // true while the restriction prompt is awaited
        promptToken: 0,
        snapshot: null,
        entry: null,
        originalCloseOverlay: null,
        closeWrapperInstalled: false,
        overlayTracked: false,
        overlayElement: null,
        overlayObserver: null,
    };

    const CLOTHING_SHOP_FALLBACK = [
        'Clothing Shop',
        'Forest Shop',
        'School Library Shop',
        'Adult Shop Store',
    ];

    function isClothingShopPassage(passage) {
        const current = String(passage || '');
        if (!current) return false;
        const fmt = window.setup?.CEFullMapTeleport;
        if (typeof fmt?.isClothingShop === 'function') {
            return Boolean(fmt.isClothingShop(current));
        }
        const list = fmt?.getCatalog?.()?.clothingShopBlacklist
            || fmt?.CLOTHING_SHOP_DEFAULT
            || window.CE_HOST_LOCATION_CATALOG?.clothingShopBlacklist
            || CLOTHING_SHOP_FALLBACK;
        return Array.isArray(list) && list.includes(current);
    }

    function getVariables() {
        return window.V || window.State?.variables || window.SugarCube?.State?.variables;
    }

    function clearRememberedTab(variables) {
        if (variables?.CE_LastTab === 'portableWardrobe') {
            delete variables.CE_LastTab;
        }
    }

    function disconnectOverlayObserver() {
        if (state.overlayObserver && typeof state.overlayObserver.disconnect === 'function') {
            state.overlayObserver.disconnect();
        }
        state.overlayObserver = null;
        state.overlayElement = null;
        state.overlayTracked = false;
    }

    function isPortableWardrobeOverlayShown() {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') {
            return true;
        }
        const overlay = state.overlayElement || document.getElementById('customOverlay');
        if (!overlay) return false;
        const isHidden = overlay.classList
            ? overlay.classList.contains('hidden')
            : /\bhidden\b/.test(overlay.className || '');
        if (isHidden) return false;
        return overlay.getAttribute('data-overlay') === 'CEportableWardrobe';
    }

    function restoreContext() {
        disconnectOverlayObserver();
        const variables = getVariables();
        const snapshot = state.snapshot;
        state.active = false;
        state.entry = null;
        state.snapshot = null;
        clearRememberedTab(variables);
        if (window.Dynamic?.liveIds) {
            delete window.Dynamic.liveIds.wardrobeLinks;
            delete window.Dynamic.liveIds.wardrobeList;
        }
        if (!variables || !snapshot) return;

        variables.wardrobe_location = snapshot.wardrobeLocation;

        // The wardrobe widgets persist changes through updateMoment(). Persist
        // the restored location as well, without creating a new history entry.
        if (typeof window.updateMoment === 'function') window.updateMoment();
    }

    function hidePortableOverlayIfShown() {
        if (typeof state.originalCloseOverlay === 'function' && typeof window.T?.buttons?.reset === 'function') {
            try {
                state.originalCloseOverlay();
            } catch (err) {
                console.warn('[Cheat Extended] Portable wardrobe closeOverlay fallback during passage transition:', err);
            }
        }
        if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
            const overlay = document.getElementById('customOverlay');
            if (overlay && overlay.getAttribute('data-overlay') === 'CEportableWardrobe') {
                if (overlay.classList) overlay.classList.add('hidden');
                if (overlay.parentElement?.classList) overlay.parentElement.classList.add('hidden');
            }
        }
        if (window.T?.currentOverlay === 'CEportableWardrobe') {
            delete window.T.currentOverlay;
        }
        const variables = getVariables();
        if (variables && 'tempDisable' in variables) {
            delete variables.tempDisable;
        }
    }

    function abandonOverlay(options) {
        if (!state.active) return;
        restoreContext();
        if (options?.hideOverlay) {
            hidePortableOverlayIfShown();
        }
    }

    function syncOverlayState() {
        if (!state.active || !state.overlayTracked) return;
        if (!isPortableWardrobeOverlayShown()) {
            abandonOverlay({ hideOverlay: false });
        }
    }

    function attachOverlayObserver() {
        disconnectOverlayObserver();
        const overlay = typeof document !== 'undefined' && typeof document.getElementById === 'function'
            ? document.getElementById('customOverlay')
            : null;
        if (!overlay) return;

        state.overlayElement = overlay;
        state.overlayTracked = true;

        if (!isPortableWardrobeOverlayShown()) {
            abandonOverlay({ hideOverlay: false });
            return;
        }

        if (typeof MutationObserver === 'function') {
            state.overlayObserver = new MutationObserver(() => {
                syncOverlayState();
            });
            state.overlayObserver.observe(overlay, {
                attributes: true,
                attributeFilter: ['data-overlay', 'class'],
            });
        }
    }

    function close(options) {
        syncOverlayState();
        if (!state.active) return;
        const returnToCE = options?.returnToEntry !== false && state.entry === 'ce';
        restoreContext();
        if (returnToCE) {
            window.Wikifier.wikifyEval('<<CEoverlayReplace "CEcheatMenu">>');
            return;
        }
        if (typeof state.originalCloseOverlay === 'function') {
            state.originalCloseOverlay();
        }
    }

    function installCloseWrapper() {
        if (state.closeWrapperInstalled || typeof window.closeOverlay !== 'function') return;

        state.originalCloseOverlay = window.closeOverlay;
        window.closeOverlay = function portableWardrobeAwareCloseOverlay() {
            syncOverlayState();
            if (state.active) {
                close({ returnToEntry: false });
                return;
            }
            return state.originalCloseOverlay.apply(this, arguments);
        };
        state.closeWrapperInstalled = true;
    }

    // Core overlay-rendering step, decoupled from the restriction check so it
    // can be called either immediately or after a teleport navigation settles.
    function openOverlay(entry) {
        const variables = getVariables();
        if (!variables) return;

        installCloseWrapper();
        if (typeof window.closeOverlay !== 'function') {
            console.warn('[Cheat Extended] Portable wardrobe unavailable: overlay API is missing.');
            return;
        }

        state.snapshot = { wardrobeLocation: variables.wardrobe_location };
        state.entry = entry ?? null;
        state.active = true;
        // Use the central wardrobe as the portable wardrobe store.
        variables.wardrobe_location = 'wardrobe';
        try {
            window.Wikifier.wikifyEval('<<CEoverlayReplace "CEportableWardrobe">>');
        } catch (err) {
            restoreContext();
            console.warn('[Cheat Extended] Portable wardrobe failed to open overlay:', err);
            return;
        }
        attachOverlayObserver();
    }

    function hasPassage(name) {
        if (typeof name !== 'string' || !name.trim()) return false;
        const story = window.Story || window.SugarCube?.Story;
        if (typeof story?.has === 'function') {
            return story.has(name);
        }
        return true;
    }

    function resolveSafePassage(variables) {
        const candidate = typeof variables?.safePassage === 'string' ? variables.safePassage.trim() : '';
        if (hasPassage(candidate)) return candidate;
        if (hasPassage('Bedroom')) return 'Bedroom';
        return null;
    }

    // Returns the SweetAlert2 result promise so the caller can inspect
    // isConfirmed / dismiss.  inCombat adds a red warning line to the body.
    function showTeleportConfirm(inCombat, isOutsideMajorArea) {
        const promptText = isOutsideMajorArea
            ? '你正處於無法傳送的地點，是否傳送回安全屋後再開啟衣櫃？'
            : '你正處於戰鬥中，是否先結束戰鬥並傳送回安全屋後再開啟衣櫃？';
        const combatWarning = inCombat
            ? '<br><span style="color:#e05252">（此操作将结束当前战斗）</span>'
            : '';
        return window.modSweetAlert2Mod.fire({
            title: '隨身衣櫃',
            icon: 'question',
            html: promptText + combatWarning,
            showCancelButton: true,
            confirmButtonText: '傳送回安全屋',
            cancelButtonText: '留在原地開啟',
            confirmButtonColor: '#1ea44a',
            allowOutsideClick: true,
            allowEscapeKey: true,
        });
    }

    async function open(options) {
        syncOverlayState();
        if (state.prompting && typeof window.modSweetAlert2Mod?.isVisible === 'function' && !window.modSweetAlert2Mod.isVisible()) {
            state.prompting = false;
            state.promptToken += 1;
        }
        if (state.active || state.prompting) return;

        const variables = getVariables();
        if (!variables) {
            console.warn('[Cheat Extended] Portable wardrobe unavailable: game state is not ready.');
            return;
        }

        // Block opening or teleporting from clothing shops (consistent with CEFullMapTeleport)
        // to protect the wardrobe state.
        const currentPassage = window.State?.passage || window.SugarCube?.State?.passage || variables.passage;
        const canSwalFire = typeof window.modSweetAlert2Mod?.fire === 'function';

        if (isClothingShopPassage(currentPassage)) {
            clearRememberedTab(variables);
            if (canSwalFire) {
                state.prompting = true;
                const token = ++state.promptToken;
                try {
                    await window.modSweetAlert2Mod.fire({
                        title: '隨身衣櫃',
                        icon: 'error',
                        text: '服裝店內無法開啟隨身衣櫃或傳送，請先離開服裝店。',
                    });
                } finally {
                    if (state.promptToken === token) {
                        state.prompting = false;
                    }
                }
            } else {
                console.warn('[Cheat Extended] Portable wardrobe blocked inside clothing shop:', currentPassage);
            }
            return;
        }

        // Prompt whenever the player is in combat OR outside any major safe area
        // AND the SweetAlert2 API is available. Otherwise open in place.
        const inCombat = Boolean(variables.combat);
        const isOutsideMajorArea = Array.isArray(window.setup?.majorAreas)
            && !window.setup.majorAreas.includes(currentPassage);
        const isRestricted = inCombat || isOutsideMajorArea;

        if (isRestricted && canSwalFire) {
            state.prompting = true;
            const token = ++state.promptToken;
            let result;
            try {
                result = await showTeleportConfirm(inCombat, isOutsideMajorArea);
            } finally {
                if (state.promptToken === token) {
                    state.prompting = false;
                }
            }
            if (state.promptToken !== token) return;

            if (result?.isConfirmed) {
                clearRememberedTab(variables);
                const target = resolveSafePassage(variables);
                const engine = window.Engine || window.SugarCube?.Engine;
                if (!target || typeof engine?.play !== 'function') {
                    console.warn('[Cheat Extended] Portable wardrobe unavailable safe passage; opening in place.');
                    openOverlay(options?.entry);
                    return;
                }
                // End combat before leaving so no stale battle state persists.
                if (variables.combat) {
                    window.Wikifier.wikifyEval('<<endcombat>>');
                }
                // Open the overlay once the destination passage has rendered.
                const $doc = typeof $ === 'function' && typeof document !== 'undefined' ? $(document) : null;
                if ($doc) {
                    $doc.off(':passageend.CEPortableWardrobeTeleport')
                        .one(':passageend.CEPortableWardrobeTeleport', function () {
                            openOverlay(options?.entry);
                        });
                }
                try {
                    engine.play(target);
                } catch (err) {
                    if ($doc) $doc.off(':passageend.CEPortableWardrobeTeleport');
                    console.warn('[Cheat Extended] Portable wardrobe failed to navigate to safe passage:', err);
                    openOverlay(options?.entry);
                }
                return;
            }

            // 'cancel' dismiss means the player clicked "留在原地開啟" → fall
            // through to openOverlay below.
            // Any other dismiss reason (ESC / backdrop / ×) → abort entirely.
            if (result?.dismiss !== 'cancel') {
                clearRememberedTab(variables);
                return;
            }
        }

        openOverlay(options?.entry);
    }

    // A retained original wardrobe link may refresh the current passage. Do
    // not let that navigation leave the runtime state or overlay orphaned.
    if (typeof $ === 'function' && typeof document !== 'undefined') {
        $(document).on(':passagestart.CEPortableWardrobe', function () {
            if (state.prompting) {
                state.prompting = false;
                state.promptToken += 1;
            }
            if (!state.active) return;
            const shouldHide = isPortableWardrobeOverlayShown();
            abandonOverlay({ hideOverlay: shouldHide });
        });
    }

    const hostSetup = window.setup;
    if (!hostSetup || (typeof hostSetup !== 'object' && typeof hostSetup !== 'function')
        || !Object.isExtensible(hostSetup)) return;

    hostSetup.CEPortableWardrobe = Object.freeze({
        open,
        close,
        get active() {
            syncOverlayState();
            return state.active;
        },
    });
}());
