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
 * When the player opens the wardrobe from a passage that is NOT in
 * setup.majorAreas, a SweetAlert2 prompt asks whether to teleport to the
 * last safe passage first, or open the overlay in place.
 *   - Confirm ("傳送回安全屋"): calls <<endcombat>> when in combat, then
 *     navigates to $safePassage (fallback: "Bedroom"), and opens the overlay
 *     once the new passage has fully rendered.
 *   - Cancel  ("留在原地開啟"): opens the overlay immediately, no navigation.
 *   - Dismiss (ESC / backdrop / ×): aborts entirely; nothing happens.
 * If modSweetAlert2Mod is unavailable the restriction check is skipped and
 * the overlay opens in place without prompting.
 */
(function () {
    const state = {
        active: false,
        prompting: false,   // true while the restriction prompt is awaited
        snapshot: null,
        entry: null,
        originalCloseOverlay: null,
        closeWrapperInstalled: false,
    };

    function getVariables() {
        return window.V || window.State?.variables;
    }

    function restoreContext() {
        const variables = getVariables();
        if (!variables || !state.snapshot) return;

        variables.wardrobe_location = state.snapshot.wardrobeLocation;
        state.active = false;
        state.snapshot = null;

        // The wardrobe widgets persist changes through updateMoment(). Persist
        // the restored location as well, without creating a new history entry.
        if (typeof window.updateMoment === 'function') window.updateMoment();
    }

    function close() {
        if (!state.active) return;
        const returnToCE = state.entry === 'ce';
        restoreContext();
        state.entry = null;
        if (returnToCE) {
            const variables = getVariables();
            if (variables?.CE_LastTab === 'portableWardrobe') {
                delete variables.CE_LastTab;
            }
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
            if (state.active) {
                close();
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
        state.entry = entry;
        state.active = true;
        // Use the central wardrobe as the portable wardrobe store.
        variables.wardrobe_location = 'wardrobe';
        window.Wikifier.wikifyEval('<<CEoverlayReplace "CEportableWardrobe">>');
    }

    // Returns the SweetAlert2 result promise so the caller can inspect
    // isConfirmed / dismiss.  inCombat adds a red warning line to the body.
    function showTeleportConfirm(inCombat) {
        const combatWarning = inCombat
            ? '<br><span style="color:#e05252">（此操作将结束当前战斗）</span>'
            : '';
        return window.modSweetAlert2Mod.fire({
            title: '隨身衣櫃',
            icon: 'question',
            html: '你正處於無法傳送的地點，是否傳送回安全屋後再開啟衣櫃？' + combatWarning,
            showCancelButton: true,
            confirmButtonText: '傳送回安全屋',
            cancelButtonText: '留在原地開啟',
            confirmButtonColor: '#1ea44a',
            allowOutsideClick: true,
            allowEscapeKey: true,
        });
    }

    async function open(options) {
        if (state.active || state.prompting) return;

        const variables = getVariables();
        if (!variables) {
            console.warn('[Cheat Extended] Portable wardrobe unavailable: game state is not ready.');
            return;
        }

        // Only prompt when the player is outside any major safe area AND the
        // SweetAlert2 API is available.  Otherwise fall through to openOverlay.
        const isRestricted = Array.isArray(setup?.majorAreas)
            && !setup.majorAreas.includes(variables.passage);

        if (isRestricted && window.modSweetAlert2Mod) {
            state.prompting = true;
            let result;
            try {
                result = await showTeleportConfirm(!!variables.combat);
            } finally {
                state.prompting = false;
            }

            if (result.isConfirmed) {
                // Teleport path ------------------------------------------------
                // End combat before leaving so no stale battle state persists.
                if (variables.combat) {
                    window.Wikifier.wikifyEval('<<endcombat>>');
                }
                const target = variables.safePassage || 'Bedroom';
                // Open the overlay once the destination passage has rendered.
                $(document).one(':passageend', function () {
                    openOverlay(options?.entry);
                });
                Engine.play(target);
                return;
            }

            // 'cancel' dismiss means the player clicked "留在原地開啟" → fall
            // through to openOverlay below.
            // Any other dismiss reason (ESC / backdrop / ×) → abort entirely.
            if (result.dismiss !== 'cancel') return;
        }

        openOverlay(options?.entry);
    }

    // A retained original wardrobe link may refresh the current passage. Do
    // not let that navigation leave the runtime state in portable mode.
    $(document).on(':passagestart', function () {
        if (!state.active) return;
        restoreContext();
    });

    const hostSetup = window.setup;
    if (!hostSetup || (typeof hostSetup !== 'object' && typeof hostSetup !== 'function')
        || !Object.isExtensible(hostSetup)) return;

    hostSetup.CEPortableWardrobe = Object.freeze({
        open,
        close,
        get active() {
            return state.active;
        },
    });
}());
