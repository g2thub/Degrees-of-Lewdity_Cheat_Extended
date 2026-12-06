/* =========================================================
 * Time Travel Adapter
 * 對齊 MapleBirch / Simple Framework 兩種時間旅行函數
 * ========================================================= */
const TimeTravelAdapter = (() => {

    const LOG_PREFIX = '[cheat Extended][timeTrevel] ⏱️';
    const RELATIVE_KEYS = ['addYears', 'addMonths', 'addDays', 'addHours', 'addMinutes', 'addSeconds'];

    const rootObj = typeof window !== 'undefined'
        ? window
        : (typeof globalThis !== 'undefined' ? globalThis : {});

    function getGlobal(name) {
        return rootObj && name in rootObj ? rootObj[name] : undefined;
    }

    function getModUtils() {
        return typeof modUtils !== 'undefined' ? modUtils : getGlobal('modUtils');
    }

    function getMaplebirch() {
        return typeof maplebirch !== 'undefined' ? maplebirch : getGlobal('maplebirch');
    }

    function getTimeHandle() {
        return typeof TimeHandle !== 'undefined' ? TimeHandle : getGlobal('TimeHandle');
    }

    function getTime() {
        return typeof Time !== 'undefined' ? Time : getGlobal('Time');
    }

    function getEngine() {
        return typeof Engine !== 'undefined' ? Engine : getGlobal('Engine');
    }

    function getState() {
        return typeof State !== 'undefined' ? State : getGlobal('State');
    }

    function getVars() {
        const st = getState();
        if (st && typeof st.variables === 'object' && st.variables !== null) return st.variables;
        if (typeof V !== 'undefined' && V && typeof V === 'object') return V;
        const gv = getGlobal('V');
        return gv && typeof gv === 'object' ? gv : null;
    }

    function logInfo(...args) {
        const c = typeof console !== 'undefined' ? console : null;
        if (typeof c?.info === 'function') c.info(...args);
        else if (typeof c?.log === 'function') c.log(...args);
    }

    function logWarn(...args) {
        const c = typeof console !== 'undefined' ? console : null;
        if (typeof c?.warn === 'function') c.warn(...args);
        else if (typeof c?.log === 'function') c.log(...args);
    }

    function getModExact(mu, name) {
        if (!mu) return undefined;
        if (typeof mu.getAnyModByNameNoAlias === 'function') return mu.getAnyModByNameNoAlias(name);
        if (typeof mu.getMod === 'function') return mu.getMod(name);
        return undefined;
    }

    /* =====================================================
     *  detectTimeTravelAPI
     *  MapleBirch時空穿越api呼叫方式新版與舊版不同
     *  此為兼容函數
     *  功能為返回需要呼叫的方式(返回字串以供條件判斷)
     * ===================================================== */
    function detectTimeTravelAPI() {
        const mb = getMaplebirch();
        if (typeof mb?.dynamic?.timeTravel === 'function') return 'dynamic';
        if (typeof mb?.state?.timeTravel === 'function') return 'state';
        return 'none';
    }

    function hasSimpleFramework() {
        const mu = getModUtils();
        if (getModExact(mu, 'maplebirch') || detectTimeTravelAPI() !== 'none') return false;
        if (getModExact(mu, 'Simple Frameworks')) return true;
        return typeof getTimeHandle()?.timeTravel === 'function';
    }

    function parseStrictInt(value) {
        if (typeof value === 'number') {
            return Number.isFinite(value) ? Math.trunc(value) : null;
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!/^[+-]?\d+$/.test(trimmed)) return null;
            const parsed = Number(trimmed);
            return Number.isFinite(parsed) ? Math.trunc(parsed) : null;
        }
        return null;
    }

    function daysInYearMonth(year, month1To12) {
        const isLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
        const table = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return table[month1To12 - 1];
    }

    function normalizeYearMonth0(year, monthIndex0) {
        const totalMonths = year * 12 + monthIndex0;
        const ny = Math.floor(totalMonths / 12);
        const nm0 = totalMonths - ny * 12;
        return { year: ny, month0: nm0 };
    }

    function makeUtcMs(year, month0, day, hour, minute, second) {
        const { year: ny, month0: nm0 } = normalizeYearMonth0(year, month0);
        const maxDay = daysInYearMonth(ny, nm0 + 1);
        const clampedDay = Math.min(Math.max(1, day), maxDay);
        const dt = new Date(Date.UTC(ny, nm0, clampedDay, hour, minute, second));
        if (ny >= 0 && ny < 100) dt.setUTCFullYear(ny, nm0, clampedDay);
        return dt.getTime();
    }

    function readCurrentTime() {
        const t = getTime();
        if (!t || typeof t !== 'object') return null;
        const year = parseStrictInt(t.year);
        const month = parseStrictInt(t.month);
        const day = parseStrictInt(t.monthDay);
        const hour = parseStrictInt(t.hour);
        const minute = parseStrictInt(t.minute);
        const second = parseStrictInt(t.second);
        if (year === null || month === null || day === null || hour === null || minute === null || second === null) {
            return null;
        }
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        return {
            year,
            month,
            day: Math.min(day, daysInYearMonth(year, month)),
            hour,
            minute,
            second,
        };
    }

    function normalizeAbsoluteTarget(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const year = parseStrictInt(raw.year);
        const month = parseStrictInt(raw.month);
        const day = parseStrictInt(raw.day);
        const hour = parseStrictInt(raw.hour);
        const minute = parseStrictInt(raw.minute);
        const second = parseStrictInt(raw.second);
        if (year === null || month === null || day === null || hour === null || minute === null || second === null) {
            return null;
        }
        if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
            return null;
        }
        return {
            year,
            month,
            day: Math.min(day, daysInYearMonth(year, month)),
            hour,
            minute,
            second,
        };
    }

    function computeCalendarDiff(start, end) {
        const endMs = makeUtcMs(end.year, end.month - 1, end.day, end.hour, end.minute, end.second);
        let years = Math.max(0, end.year - start.year - 1);
        while (makeUtcMs(start.year + years + 1, start.month - 1, start.day, start.hour, start.minute, start.second) <= endMs) {
            years += 1;
        }
        let months = 0;
        while (makeUtcMs(start.year + years, start.month - 1 + months + 1, start.day, start.hour, start.minute, start.second) <= endMs) {
            months += 1;
        }
        const tempMs = makeUtcMs(start.year + years, start.month - 1 + months, start.day, start.hour, start.minute, start.second);
        let diffSec = Math.max(0, Math.floor((endMs - tempMs) / 1000));
        const days = Math.floor(diffSec / 86400);
        diffSec -= days * 86400;
        const hours = Math.floor(diffSec / 3600);
        diffSec -= hours * 3600;
        const minutes = Math.floor(diffSec / 60);
        const seconds = diffSec - minutes * 60;
        return { year: years, month: months, day: days, hour: hours, min: minutes, sec: seconds };
    }

    function reloadCurrentPassage() {
        const eng = getEngine();
        const st = getState();
        const vars = getVars();
        const passage = st?.passage || vars?.passage;
        if (passage && typeof eng?.play === 'function') {
            eng.play(passage);
        }
    }

    logInfo(
        `${LOG_PREFIX} Adapter 初始化，框架模式：`,
        hasSimpleFramework() ? 'Simple Framework' : 'MapleBirch'
    );

    /* =====================================================
     * travelAbsolute
     * 將目標絕對時間傳給 MapleBirch 或 Simple Framework
     * ===================================================== */
    function travelAbsolute(rawTarget) {
        const target = normalizeAbsoluteTarget(rawTarget);
        if (!target) {
            logWarn(`${LOG_PREFIX} 無效的絕對時間輸入`, rawTarget);
            return false;
        }

        logInfo(`${LOG_PREFIX} 絕對時間請求`, target);

        if (!hasSimpleFramework()) {
            const timeTravelMethod = detectTimeTravelAPI();
            if (timeTravelMethod === 'none') {
                logWarn('[cheat extended ]timeTravel 函式不存在於當前框架版本');
                return false;
            }
            const mb = getMaplebirch();
            const fn = timeTravelMethod === 'dynamic' ? mb?.dynamic?.timeTravel : mb?.state?.timeTravel;
            if (typeof fn !== 'function') {
                logWarn('[cheat extended ]timeTravel 函式不存在於當前框架版本');
                return false;
            }
            fn.call(timeTravelMethod === 'dynamic' ? mb.dynamic : mb.state, target);
            reloadCurrentPassage();
            return true;
        }

        const th = getTimeHandle();
        const curr = readCurrentTime();
        if (typeof th?.timeTravel !== 'function' || !curr) {
            logWarn(`${LOG_PREFIX} Simple Framework TimeHandle 或 Time 不可用`);
            return false;
        }

        const currMs = makeUtcMs(curr.year, curr.month - 1, curr.day, curr.hour, curr.minute, curr.second);
        const targetMs = makeUtcMs(target.year, target.month - 1, target.day, target.hour, target.minute, target.second);
        const backward = targetMs < currMs;
        const start = backward ? target : curr;
        const end = backward ? curr : target;
        const payload = computeCalendarDiff(start, end);

        logInfo(`${LOG_PREFIX} Simple Framework 精準時間呼叫`, { payload, backward });

        th.timeTravel(payload, backward);
        reloadCurrentPassage();
        return true;
    }

    /* =====================================================
     * travelRelative
     * 直接使用相對時間（增減年/月/日/時/分/秒）
     * ===================================================== */
    function travelRelative(opts) {
        if (!opts || typeof opts !== 'object') {
            logWarn(`${LOG_PREFIX} 無效的相對時間輸入`, opts);
            return false;
        }

        const deltas = {
            addYears: 0,
            addMonths: 0,
            addDays: 0,
            addHours: 0,
            addMinutes: 0,
            addSeconds: 0,
        };
        const sanitizedOpts = {};
        let hasNonZero = false;

        for (const key of RELATIVE_KEYS) {
            if (opts[key] === undefined) continue;
            const parsed = parseStrictInt(opts[key]);
            if (parsed === null) {
                logWarn(`${LOG_PREFIX} 相對時間欄位非有效整數: ${key}`, opts[key]);
                return false;
            }
            deltas[key] = parsed;
            if (parsed !== 0) {
                sanitizedOpts[key] = parsed;
                hasNonZero = true;
            }
        }

        if (!hasNonZero) return false;

        logInfo(`${LOG_PREFIX} 相對時間請求`, sanitizedOpts);

        if (!hasSimpleFramework()) {
            const timeTravelMethod = detectTimeTravelAPI();
            if (timeTravelMethod === 'none') {
                logWarn('timeTravel 函式不存在於當前框架版本');
                return false;
            }
            const mb = getMaplebirch();
            const fn = timeTravelMethod === 'dynamic' ? mb?.dynamic?.timeTravel : mb?.state?.timeTravel;
            if (typeof fn !== 'function') {
                logWarn('timeTravel 函式不存在於當前框架版本');
                return false;
            }
            fn.call(timeTravelMethod === 'dynamic' ? mb.dynamic : mb.state, sanitizedOpts);
            reloadCurrentPassage();
            return true;
        }

        const th = getTimeHandle();
        if (typeof th?.timeTravel !== 'function') {
            logWarn(`${LOG_PREFIX} Simple Framework TimeHandle 不可用`);
            return false;
        }

        const curr = readCurrentTime();
        if (curr) {
            const ym = normalizeYearMonth0(curr.year + deltas.addYears, (curr.month - 1) + deltas.addMonths);
            const baseMs = makeUtcMs(ym.year, ym.month0, curr.day, curr.hour, curr.minute, curr.second);
            const deltaSec = ((deltas.addDays * 24 + deltas.addHours) * 60 + deltas.addMinutes) * 60 + deltas.addSeconds;
            const targetDt = new Date(baseMs + deltaSec * 1000);
            const target = {
                year: targetDt.getUTCFullYear(),
                month: targetDt.getUTCMonth() + 1,
                day: targetDt.getUTCDate(),
                hour: targetDt.getUTCHours(),
                minute: targetDt.getUTCMinutes(),
                second: targetDt.getUTCSeconds(),
            };
            const currMs = makeUtcMs(curr.year, curr.month - 1, curr.day, curr.hour, curr.minute, curr.second);
            const targetMs = targetDt.getTime();
            const backward = targetMs < currMs;
            const payload = computeCalendarDiff(backward ? target : curr, backward ? curr : target);
            logInfo(`${LOG_PREFIX} Simple Framework 相對時間呼叫`, { payload, backward });
            th.timeTravel(payload, backward);
            reloadCurrentPassage();
            return true;
        }

        // Fallback when Time global is absent in Simple Frameworks mode
        if (deltas.addYears === 0 && deltas.addMonths === 0) {
            const netSec = ((deltas.addDays * 24 + deltas.addHours) * 60 + deltas.addMinutes) * 60 + deltas.addSeconds;
            const backward = netSec < 0;
            let rem = Math.abs(netSec);
            const day = Math.floor(rem / 86400); rem -= day * 86400;
            const hour = Math.floor(rem / 3600); rem -= hour * 3600;
            const min = Math.floor(rem / 60);
            const sec = rem - min * 60;
            const payload = { year: 0, month: 0, day, hour, min, sec };
            th.timeTravel(payload, backward);
            reloadCurrentPassage();
            return true;
        }

        const backward = Object.values(deltas).some(v => v < 0);
        const payload = {
            year: Math.abs(deltas.addYears),
            month: Math.abs(deltas.addMonths),
            day: Math.abs(deltas.addDays),
            hour: Math.abs(deltas.addHours),
            min: Math.abs(deltas.addMinutes),
            sec: Math.abs(deltas.addSeconds),
        };
        logInfo(`${LOG_PREFIX} Simple Framework 相對時間呼叫`, { payload, backward });
        th.timeTravel(payload, backward);
        reloadCurrentPassage();
        return true;
    }

    return {
        absolute: travelAbsolute,
        relative: travelRelative,
        _parseStrictInt: parseStrictInt,
        _daysInYearMonth: daysInYearMonth,
        _readCurrentTime: readCurrentTime,
    };
})();

if (typeof window !== 'undefined') {
    window.TimeTravelAdapter = TimeTravelAdapter;
}

/* =========================================================
 * createTimeTravelUI
 * 建立時空穿越的完整 UI，回傳各區塊 DOM
 * ========================================================= */
function createTimeTravelUI() {
    const container = document.createElement('div');
    container.className = 'dol-settings dol-shadow';

    // 標題區
    const header = document.createElement('div');
    header.className = 'dol-header';
    header.innerHTML = '<span class="dol-title gold">時空穿越</span>';
    container.appendChild(header);

    // 主體內容
    const body = document.createElement('div');
    body.className = 'dol-body';
    container.appendChild(body);

    // 今天/昨天/明天快捷按鈕區
    const quickDayDiv = document.createElement('div');
    quickDayDiv.style.display = 'flex';
    quickDayDiv.style.flexWrap = 'wrap';
    quickDayDiv.style.gap = '0.5em';
    quickDayDiv.style.marginBottom = '1em';
    body.appendChild(quickDayDiv);

    // 快速小時跳轉按鈕區
    const quickHourDiv = document.createElement('div');
    quickHourDiv.style.display = 'flex';
    quickHourDiv.style.flexWrap = 'wrap';
    quickHourDiv.style.gap = '0.3em';
    quickHourDiv.style.marginBottom = '1em';
    body.appendChild(quickHourDiv);

    // 精準時間說明
    const exactDesc = document.createElement('div');
    exactDesc.className = 'dol-desc';
    exactDesc.textContent = '直接輸入目標時間進行時間旅行：';
    body.appendChild(exactDesc);

    // 精準時間輸入區
    const targetDiv = document.createElement('div');
    targetDiv.style.display = 'flex';
    targetDiv.style.flexWrap = 'wrap';
    targetDiv.style.gap = '0.5em';
    targetDiv.style.marginBottom = '0.5em';
    body.appendChild(targetDiv);

    // 區塊分隔線
    const hr = document.createElement('hr');
    hr.style.margin = '1em 0';
    body.appendChild(hr);

    // 相對時間說明
    const relativeDesc = document.createElement('div');
    relativeDesc.className = 'dol-desc';
    relativeDesc.textContent = '相對時間增減（可輸入正負數）：';
    body.appendChild(relativeDesc);

    // 相對時間輸入區
    const relativeDiv = document.createElement('div');
    relativeDiv.style.display = 'flex';
    relativeDiv.style.flexWrap = 'wrap';
    relativeDiv.style.gap = '0.5em';
    relativeDiv.style.marginBottom = '0.5em';
    body.appendChild(relativeDiv);

    return {
        container,
        body,
        quickDayDiv,
        quickHourDiv,
        targetDiv,
        relativeDiv
    };
}

/* =========================================================
 * jumpToDay
 * 根據偏移量跳轉日期（昨天/今天/明天）
 * ========================================================= */
function jumpToDay(offset = 0) {
    const dayOffset = TimeTravelAdapter._parseStrictInt(offset);
    const curr = TimeTravelAdapter._readCurrentTime();
    if (dayOffset === null || !curr) return false;

    const dt = new Date(Date.UTC(curr.year, curr.month - 1, curr.day + dayOffset, curr.hour, curr.minute, curr.second));
    if (curr.year >= 0 && curr.year < 100) {
        dt.setUTCFullYear(curr.year);
        dt.setUTCDate(curr.day + dayOffset);
    }

    return TimeTravelAdapter.absolute({
        year: dt.getUTCFullYear(),
        month: dt.getUTCMonth() + 1,
        day: dt.getUTCDate(),
        hour: dt.getUTCHours(),
        minute: dt.getUTCMinutes(),
        second: dt.getUTCSeconds()
    });
}

/* =========================================================
 * jumpToHour
 * 快速跳轉到指定小時
 * ========================================================= */
function jumpToHour(hour) {
    const h = TimeTravelAdapter._parseStrictInt(hour);
    const curr = TimeTravelAdapter._readCurrentTime();
    if (h === null || h < 0 || h > 23 || !curr) return false;
    return TimeTravelAdapter.absolute({ year: curr.year, month: curr.month, day: curr.day, hour: h, minute: 0, second: 0 });
}

/* =========================================================
 * jumpToExactTime
 * 精準跳轉到指定時間
 * ========================================================= */
function jumpToExactTime(y, m, d, h, mi, s) {
    return TimeTravelAdapter.absolute({ year: y, month: m, day: d, hour: h, minute: mi, second: s });
}

/* =========================================================
 * addRelativeTime
 * 執行相對時間增減
 * ========================================================= */
function addRelativeTime(opts) {
    return TimeTravelAdapter.relative(opts);
}

/* =========================================================
 * Macro：CE_TimeTravelPlus
 * 組裝 UI 並掛事件
 * ========================================================= */
if (typeof Macro !== 'undefined' && typeof Macro?.add === 'function') {
    Macro.add('CE_TimeTravelPlus', {
        handler() {
            if (typeof document === 'undefined' || !this.output) return;
            // 建立 UI 區塊
            const ui = createTimeTravelUI();

            // 今天 / 昨天 / 明天按鈕
            ['昨天', '今天', '明天'].forEach((label, i) => {
                const btn = document.createElement('button');
                btn.className = 'dol-btn';
                btn.textContent = label;
                btn.onclick = () => jumpToDay(i - 1);
                ui.quickDayDiv.appendChild(btn);
            });

            // 小時快速跳轉按鈕
            const buttons = [];
            for (let h = 0; h <= 23; h++) {
                const btn = document.createElement('button');
                btn.className = 'dol-btn';
                btn.textContent = `${h}點`;
                btn.onclick = () => jumpToHour(h);
                ui.quickHourDiv.appendChild(btn);
                buttons.push(btn);
            }

            // 統一按鈕寬度
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => {
                    let maxWidth = 0;
                    buttons.forEach(btn => {
                        const w = btn.getBoundingClientRect ? btn.getBoundingClientRect().width : 0;
                        if (w > maxWidth) maxWidth = w;
                    });
                    if (maxWidth > 0) {
                        buttons.forEach(btn => btn.style.width = maxWidth + 'px');
                    }
                });
            }

            // 精準時間輸入欄位
            const curr = TimeTravelAdapter._readCurrentTime() || {
                year: 2020, month: 1, day: 1, hour: 0, minute: 0, second: 0
            };
            const fields = ['年', '月', '日', '時', '分', '秒'];
            const ids = ['tt-year', 'tt-month', 'tt-day', 'tt-hour', 'tt-minute', 'tt-second'];
            const defaults = [curr.year, curr.month, curr.day, curr.hour, curr.minute, curr.second];
            const inputMap = {};
            fields.forEach((label, i) => {
                const l = document.createElement('label');
                l.textContent = label + ': ';
                const input = document.createElement('input');
                input.type = 'number';
                input.id = ids[i];
                input.value = defaults[i];
                input.style.width = '3em';
                inputMap[ids[i]] = input;
                l.appendChild(input);
                ui.targetDiv.appendChild(l);
            });

            // 精準跳轉按鈕
            const btnJump = document.createElement('button');
            btnJump.className = 'dol-btn';
            btnJump.textContent = '跳轉到指定時間';
            btnJump.onclick = () => {
                const vals = ids.map(id => {
                    const el = (typeof document.getElementById === 'function' && document.getElementById(id)) || inputMap[id];
                    return TimeTravelAdapter._parseStrictInt(el?.value);
                });
                if (vals.some(v => v === null)) return;
                jumpToExactTime(...vals);
            };
            ui.targetDiv.appendChild(btnJump);

            // 相對時間輸入欄位（英文 id 對應框架）
            const relIds = ['addYears', 'addMonths', 'addDays', 'addHours', 'addMinutes', 'addSeconds'];
            const relLabels = ['增加年', '增加月', '增加天', '增加時', '增加分', '增加秒'];
            const relInputMap = {};
            relIds.forEach((id, i) => {
                const l = document.createElement('label');
                l.textContent = relLabels[i] + ': ';
                const input = document.createElement('input');
                input.type = 'text';
                input.inputMode = 'numeric';
                input.pattern = '-?[0-9]*';
                input.id = id;
                input.value = 0;
                input.style.width = '3em';
                relInputMap[id] = input;
                l.appendChild(input);
                ui.relativeDiv.appendChild(l);
            });

            // 相對時間執行按鈕
            const btnRel = document.createElement('button');
            btnRel.className = 'dol-btn';
            btnRel.textContent = '增減時間';
            btnRel.onclick = () => {
                const opts = {};
                for (const id of relIds) {
                    const el = (typeof document.getElementById === 'function' && document.getElementById(id)) || relInputMap[id];
                    const raw = String(el?.value ?? '').trim();
                    if (raw === '') continue;
                    const v = TimeTravelAdapter._parseStrictInt(raw);
                    if (v === null) return;
                    if (v !== 0) opts[id] = v;
                }
                if (Object.keys(opts).length === 0) return;
                addRelativeTime(opts);
            };
            ui.relativeDiv.appendChild(btnRel);

            // 將整個 UI 放入 passage
            this.output.appendChild(ui.container);
        }
    });
}