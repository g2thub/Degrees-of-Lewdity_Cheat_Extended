/** Audited time transaction primitives for story launch adapters. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => {
        if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryTimeAdapter = api;
        return api;
    };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    function validTime(value) {
        return value && Number.isInteger(value.year) && Number.isInteger(value.month)
            && Number.isInteger(value.day) && Number.isInteger(value.hour)
            && Number.isInteger(value.minute) && Number.isInteger(value.second ?? 0)
            && value.month >= 1 && value.month <= 12 && value.day >= 1 && value.day <= 31
            && value.hour >= 0 && value.hour <= 23 && value.minute >= 0 && value.minute <= 59
            && (value.second ?? 0) >= 0 && (value.second ?? 0) <= 59;
    }

    function asDate(value) {
        if (!validTime(value)) throw new Error("invalid host time snapshot");
        return new Date(Date.UTC(value.year, value.month - 1, value.day, value.hour, value.minute, value.second ?? 0));
    }

    function absoluteTime(value) {
        return {
            year: value.year, month: value.month, day: value.day,
            hour: value.hour, minute: value.minute, second: value.second ?? 0,
        };
    }

    function validWeekDays(value) {
        return Array.isArray(value) && value.length > 0
            && value.every(day => Number.isInteger(day) && day >= 1 && day <= 7);
    }

    function nextWeekdayTarget(time, weekDays) {
        if (!validTime(time)) return { ok: false, code: "invalid-host-time" };
        if (!Number.isInteger(time.weekDay) || time.weekDay < 1 || time.weekDay > 7) {
            return { ok: false, code: "invalid-host-weekday" };
        }
        if (!validWeekDays(weekDays)) return { ok: false, code: "invalid-target-weekdays" };

        const allowed = new Set(weekDays);
        if (allowed.has(time.weekDay)) {
            return { ok: true, changed: false, target: absoluteTime(time), targetWeekDay: time.weekDay };
        }

        let daysForward = 1;
        while (!allowed.has(((time.weekDay - 1 + daysForward) % 7) + 1)) daysForward += 1;
        const date = asDate(time);
        date.setUTCDate(date.getUTCDate() + daysForward);
        const targetWeekDay = ((time.weekDay - 1 + daysForward) % 7) + 1;
        return {
            ok: true,
            changed: true,
            target: {
                year: date.getUTCFullYear(), month: date.getUTCMonth() + 1,
                day: date.getUTCDate(), hour: date.getUTCHours(),
                minute: date.getUTCMinutes(), second: date.getUTCSeconds(),
            },
            targetWeekDay,
        };
    }

    function nextOpeningTarget(time) {
        if (!validTime(time)) return { ok: false, code: "invalid-host-time" };
        if (time.hour >= 7 && time.hour <= 20) return { ok: true, changed: false, target: { ...time, second: time.second ?? 0 } };
        const date = asDate(time);
        if (time.hour >= 21) date.setUTCDate(date.getUTCDate() + 1);
        date.setUTCHours(7, 0, 0, 0);
        return {
            ok: true,
            changed: true,
            target: {
                year: date.getUTCFullYear(), month: date.getUTCMonth() + 1,
                day: date.getUTCDate(), hour: 7, minute: 0, second: 0,
            },
        };
    }

    function createTransaction(host) {
        const api = host || {};
        const snapshot = typeof api.readTime === "function" ? api.readTime() : null;
        const target = nextOpeningTarget(snapshot || {});
        if (!target.ok) return { ok: false, diagnostics: [{ code: target.code }] };
        if (!target.changed) return { ok: true, changed: false, snapshot, target: target.target, writes: [] };
        if (typeof api.travelAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-api-unavailable" }] };
        }
        if (typeof api.restoreAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-compensation-unavailable" }] };
        }
        return {
            ok: true,
            changed: true,
            snapshot,
            target: target.target,
            writes: [],
            apply: () => api.travelAbsolute(target.target),
            compensate: () => api.restoreAbsolute(snapshot),
        };
    }

    function createWeekdayTransaction(host, weekDays) {
        const api = host || {};
        const observed = typeof api.readTime === "function" ? api.readTime() : null;
        const target = nextWeekdayTarget(observed || {}, weekDays);
        if (!target.ok) return { ok: false, diagnostics: [{ code: target.code }] };

        const snapshot = { ...absoluteTime(observed), weekDay: observed.weekDay };
        if (!target.changed) {
            return {
                ok: true, changed: false, snapshot, target: target.target,
                targetWeekDay: target.targetWeekDay, writes: [],
            };
        }
        if (typeof api.travelAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-api-unavailable" }] };
        }
        if (typeof api.restoreAbsolute !== "function") {
            return { ok: false, diagnostics: [{ code: "native-time-compensation-unavailable" }] };
        }
        return {
            ok: true,
            changed: true,
            snapshot,
            target: target.target,
            targetWeekDay: target.targetWeekDay,
            writes: [],
            apply: () => api.travelAbsolute(target.target),
            compensate: () => api.restoreAbsolute(snapshot),
        };
    }

    function browserHost(root) {
        const dynamicOwner = root?.maplebirch?.dynamic;
        const stateOwner = root?.maplebirch?.state;
        const travelOwner = typeof dynamicOwner?.timeTravel === "function"
            ? dynamicOwner
            : (typeof stateOwner?.timeTravel === "function" ? stateOwner : null);
        const travel = travelOwner ? travelOwner.timeTravel : null;
        const readTime = () => root?.Time && ({
            year: root.Time.year, month: root.Time.month, day: root.Time.monthDay,
            hour: root.Time.hour, minute: root.Time.minute, second: root.Time.second,
            weekDay: root.Time.weekDay,
        });
        const callAbsolute = typeof travel === "function"
            ? target => travel.call(travelOwner, {
                year: target.year, month: target.month, day: target.day,
                hour: target.hour, minute: target.minute, second: target.second,
            })
            : null;
        return { readTime, travelAbsolute: callAbsolute, restoreAbsolute: callAbsolute };
    }

    return {
        validTime, nextOpeningTarget, nextWeekdayTarget,
        createTransaction, createWeekdayTransaction, browserHost,
    };
});
