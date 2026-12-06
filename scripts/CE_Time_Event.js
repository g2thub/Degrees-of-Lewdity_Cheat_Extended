// 通用時間事件註冊函數
function registerCE_genericTimeEvent(eventType, eventName, callback) {
    const modUtils = window.modUtils;
    const logger = modUtils?.getLogger?.() || console;
    const getModExact = name => (
        typeof modUtils?.getAnyModByNameNoAlias === 'function'
            ? modUtils.getAnyModByNameNoAlias(name)
            : modUtils?.getMod?.(name)
    );
    const maplebirchMod = getModExact('maplebirch');
    const simpleMod = maplebirchMod ? undefined : getModExact('Simple Frameworks');

    if (maplebirchMod && typeof window.maplebirch?.dynamic?.regTimeEvent === 'function') {
        window.maplebirch.dynamic.regTimeEvent(eventType, eventName, {
            action: callback,
            priority: 0,
            once: false
        });
        console.log(`[Cheat Extended] ✅ Maplebirch 已註冊事件: ${eventName} (${eventType})`);

    } else if (simpleMod && typeof window.TimeEvent === 'function') {
        new TimeEvent(eventType, eventName).Action(callback);
        console.log(`[Cheat Extended] ✅ Simple Frameworks 已註冊事件: ${eventName} (${eventType})`);

    } else {
        logger.error('[Cheat Extended] ❌ 未檢測到 Maplebirch 或 Simple Frameworks，無法註冊事件');
        console.error('[Cheat Extended] ❌ 未檢測到 Maplebirch 或 Simple Frameworks，無法註冊事件');
    }
}

window.registerCE_genericTimeEvent = registerCE_genericTimeEvent;

// 範例使用：
registerCE_genericTimeEvent(
    'onAfter',
    'CE_自動調溫',
    () => {
        if (typeof V === "undefined" || !V || V.swich_auto_clothes_Warmth !== 1) return;
        if (
            typeof Weather === "undefined" ||
            !Weather?.BodyTemperature ||
            typeof Weather.BodyTemperature.get !== "function" ||
            typeof Weather.BodyTemperature.set !== "function"
        ) {
            return;
        }

        const min = 36.5;
        const max = 37.5;

        const now = Weather.BodyTemperature.get();
        if (typeof now !== "number" || !Number.isFinite(now)) return;

        let corrected = now;

        if (now < min) {
            corrected = min;
        } else if (now > max) {
            corrected = max;
        }

        if (corrected !== now) {
            Weather.BodyTemperature.set(corrected);

            console.warn(
                `[Cheat Extended][AutoThermo] 被動恆溫修正: ` +
                `${now.toFixed(2)} → ${corrected.toFixed(2)}`
            );
        }
    }
);

registerCE_genericTimeEvent(
    'onDay',
    'CE_額外狀態恢復',
    () => {
        if (typeof V === "undefined" || !V || !V.swich_extraStatusRestore) return; // 開關檢查

        const restoreConfig = {
            pain: { target: 0, rate: 50, direction: 'down' },
            arousal: { target: 0, rate: 30, direction: 'down' },
            tiredness: { target: 0, rate: 20, direction: 'down' },
            stress: { target: 0, rate: 15, direction: 'down' },
            trauma: { target: 0, rate: 10, direction: 'down' },
            control: { target: 1000, rate: 50, direction: 'up' },
            drunk: { target: 0, rate: 50, direction: 'down' },
            drugged: { target: 0, rate: 50, direction: 'down' },
            hallucinogen: { target: 0, rate: 50, direction: 'down' }
        };

        Object.keys(restoreConfig).forEach(key => {
            const current = V[key];
            if (typeof current !== "number" || !Number.isFinite(current)) return;

            const { target, rate, direction } = restoreConfig[key];
            if (direction === 'up' && current >= target) return;
            if (direction === 'down' && current <= target) return;

            const distance = target - current;
            const change = distance * 0.01 * rate;

            if (Math.abs(change) < 0.01) {
                V[key] = target;
            } else {
                V[key] = current + change;
            }

            // 輸出控制台
            if (change !== 0) {
                console.log(`[cheat Extended][extraStatusRestore] ${key}: ${current.toFixed(2)} → ${V[key].toFixed(2)}`);
            }
        });
    }
);