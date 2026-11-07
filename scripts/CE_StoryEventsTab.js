/** Story event registry and CE overlay tab for audited launch adapters. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let facade = null;
        const mount = () => {
            if (!target.setup || !Object.isExtensible(target.setup)) return false;
            facade ||= pluginApi.createBrowserFacade(target);
            target.setup.CEStoryEvents = facade;
            pluginApi.installTab(target, facade);
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return;
        const namespace = ".CEStoryEventsRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + namespace, retry);
        };
        target.jQuery(target.document).off(":storyready" + namespace).on(":storyready" + namespace, retry);
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const TAB_ID = "storyEvents";
    const RECENT_LIMIT = 10;
    const STATUS_FILTERS = Object.freeze(["all", "verified", "source-adapted", "direct-safe", "condition-planned", "cataloged", "candidate"]);
    const nodeVersionPolicy = typeof require === "function"
        ? require("./CE_StoryVersionPolicy.js")
        : null;

    function resolveVersionPolicy(dependencies) {
        const supplied = typeof dependencies?.versionPolicy === "function"
            ? dependencies.versionPolicy()
            : dependencies?.versionPolicy;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryVersionPolicy : null)
            || nodeVersionPolicy;
    }

    function catalogApi() {
        if (typeof require === "function") return require("./CE_StoryCatalog.js");
        if (typeof window !== "undefined" && window.setup?.CEStoryCatalog) return window.setup.CEStoryCatalog;
        throw new Error("CEStoryCatalog is unavailable");
    }

    const EVENT_DEFINITIONS = catalogApi().EVENTS;

    const DIAGNOSTIC_LABELS = Object.freeze({
        "transactional-time-adapter-required": "当前时间不满足入口要求，需要可回滚的原生时间调整。",
        "transactional-weekday-adapter-required": "当前星期不满足入口要求，需要可回滚的原生日期调整。",
        "clothing-adapter-required": "当前衣着不满足入口要求，需要可回滚的原生衣柜调整。",
        "native-time-adapter-unavailable": "原生时间适配器尚未加载。",
        "native-time-api-unavailable": "游戏未提供所需的原生时间调整接口。",
        "native-time-compensation-unavailable": "游戏未提供完整恢复日期与时间的接口。",
        "invalid-host-time": "无法读取游戏当前日期与时间。",
        "invalid-host-weekday": "无法读取游戏当前星期。",
        "invalid-target-weekdays": "事件配置的目标星期无效。",
        "native-clothing-adapter-unavailable": "原生衣着适配器尚未加载。",
        "native-clothing-api-unavailable": "游戏未提供所需的原生衣柜接口。",
        "invalid-clothing-state": "无法读取当前穿着状态。",
        "invalid-wardrobe-state": "无法读取衣柜中的可替换衣物。",
        "cursed-clothing-conflict": "受诅咒衣物阻止了可回滚的换装。",
        "no-reversible-conservative-outfit": "衣柜中没有满足入口要求且可完整恢复的衣物组合。",
        "native-clothing-rejected": "游戏拒绝了原生换装操作。",
        "adapter-unavailable": "此事件的启动适配器尚未加载。",
        "event-not-verified": "此事件尚未通过真实游戏验证，正式版本暂不可启动。",
        "event-in-testing": "⚠️ 测试模式：此事件未经完整验证，可能存在问题。请在测试存档上尝试并反馈 bug。",
        "game-version-mismatch": "当前游戏版本不在剧情启动器的宽容支持范围内。",
        "unsupported-catalog-version": "剧情目录并非来自已验证的 0.5.10.12 基线。",
        "version-policy-unavailable": "剧情版本兼容策略尚未加载。",
        "passage-api-unavailable": "游戏剧情索引尚未加载，请等待游戏初始化完成后重试。",
        "story-start-unavailable": "当前游戏版本中找不到该剧情开头。",
        "inspect-failed": "读取当前角色条件时发生错误。",
    });

    function diagnosticText(diagnostic) {
        const code = diagnostic?.code || "unknown-diagnostic";
        if (code === "inspect-failed" && diagnostic?.message) {
            return `${DIAGNOSTIC_LABELS[code]} ${diagnostic.message}`;
        }
        return DIAGNOSTIC_LABELS[code] || diagnostic?.message || code;
    }

    function writeText(write) {
        if (!write || typeof write.path !== "string") return "";
        let value;
        try { value = JSON.stringify(write.value); } catch { value = String(write.value); }
        return `${write.path} -> ${value}`;
    }

    function gameVersionOf(dependencies) {
        return typeof dependencies?.gameVersion === "function"
            ? dependencies.gameVersion()
            : dependencies?.gameVersion;
    }

    function adapterFor(definition, dependencies) {
        if (typeof dependencies?.adapterFor === "function") return dependencies.adapterFor(definition);
        return dependencies?.adapters?.[definition.adapterKey] || null;
    }

    function testingModeEnabled(dependencies) {
        return dependencies?.allowUnverifiedForTesting === true;
    }

    function inspectEvent(definition, dependencies = {}) {
        const actualVersion = gameVersionOf(dependencies);
        const policy = resolveVersionPolicy(dependencies);
        if (!policy || typeof policy.assessHostVersion !== "function") {
            return {
                definition,
                plan: null,
                diagnostics: [{ requirementId: null, code: "version-policy-unavailable" }],
                canLaunch: false,
                versionAssessment: null,
            };
        }
        if (!policy.validateCatalogVersion(definition.gameVersion)) {
            return {
                definition,
                plan: null,
                diagnostics: [{
                    requirementId: null,
                    code: "unsupported-catalog-version",
                    expected: policy.BASELINE_VERSION,
                    actual: definition.gameVersion || null,
                }],
                canLaunch: false,
                versionAssessment: null,
            };
        }
        const versionAssessment = policy.assessHostVersion(actualVersion, definition.gameVersion);
        if (!versionAssessment.supported) {
            const diagnostic = {
                requirementId: null,
                code: "game-version-mismatch",
                reason: versionAssessment.code,
                expected: definition.gameVersion,
                actual: actualVersion || null,
                supportedRange: versionAssessment.range,
            };
            return { definition, plan: null, diagnostics: [diagnostic], canLaunch: false, versionAssessment };
        }
        const adapter = adapterFor(definition, dependencies);
        if (!adapter || typeof adapter.inspect !== "function" || typeof adapter.launch !== "function") {
            return {
                definition,
                plan: null,
                diagnostics: [{ requirementId: null, code: "adapter-unavailable" }],
                canLaunch: false,
                versionAssessment,
            };
        }
        try {
            const plan = adapter.inspect();
            const diagnostics = Array.isArray(plan?.diagnostics) ? [...plan.diagnostics] : [];
            const allowUnverifiedForTesting = testingModeEnabled(dependencies);
            const allowDirectEntry = definition.directEntry === true && dependencies.allowDirectEntry === true;
            if (definition.adaptationStatus !== "verified" && !allowDirectEntry && !allowUnverifiedForTesting) {
                return {
                    definition,
                    plan,
                    diagnostics: [...diagnostics, {
                        requirementId: null,
                        code: "event-not-verified",
                        adaptationStatus: definition.adaptationStatus,
                    }],
                    canLaunch: false,
                    versionAssessment,
                };
            }
            if (definition.adaptationStatus !== "verified" && !allowDirectEntry && allowUnverifiedForTesting) {
                diagnostics.push({
                    requirementId: null,
                    code: "event-in-testing",
                    adaptationStatus: definition.adaptationStatus,
                });
            }
            return { definition, plan, diagnostics, canLaunch: plan?.ok === true, versionAssessment };
        } catch (error) {
            return {
                definition,
                plan: null,
                diagnostics: [{
                    requirementId: null,
                    code: "inspect-failed",
                    message: String(error?.message || error),
                }],
                canLaunch: false,
                versionAssessment,
            };
        }
    }

    function inspectAll(dependencies = {}) {
        return EVENT_DEFINITIONS.map(definition => inspectEvent(definition, dependencies));
    }

    function enabledItems(items) {
        return items.filter(item => item.definition.adaptationStatus === "verified");
    }

    function launchEvent(eventId, dependencies = {}) {
        const definition = EVENT_DEFINITIONS.find(event => event.eventId === eventId);
        if (!definition) return { ok: false, reason: "event-not-found" };
        const inspected = inspectEvent(definition, dependencies);
        if (!inspected.canLaunch) return { ok: false, reason: "conditions-unresolved", inspected };
        if (["R2", "R3"].includes(definition.riskLevel)
            && (typeof dependencies.confirmRisk !== "function" || dependencies.confirmRisk(definition) !== true)) {
            return { ok: false, reason: "confirmation-required", inspected };
        }
        return adapterFor(definition, dependencies).launch();
    }

    function normalizeUiState(value = {}) {
        return {
            query: typeof value.query === "string" ? value.query : "",
            status: STATUS_FILTERS.includes(value.status) ? value.status : "all",
            risk: ["all", "R0", "R1", "R2", "R3"].includes(value.risk) ? value.risk : "all",
            importance: ["all", "major", "minor"].includes(value.importance) ? value.importance : "all",
            view: ["all", "favorites", "recent"].includes(value.view) ? value.view : "all",
            favorites: [...new Set(Array.isArray(value.favorites) ? value.favorites.filter(Boolean) : [])],
            recent: [...new Set(Array.isArray(value.recent) ? value.recent.filter(Boolean) : [])].slice(0, RECENT_LIMIT),
        };
    }

    function filterItems(items, value = {}) {
        const state = normalizeUiState(value);
        const query = state.query.trim().toLocaleLowerCase();
        const ids = state.view === "favorites" ? new Set(state.favorites)
            : state.view === "recent" ? new Set(state.recent) : null;
        const result = items.filter(item => {
            const d = item.definition;
            if (ids && !ids.has(d.eventId)) return false;
            if (state.status !== "all" && d.adaptationStatus !== state.status) return false;
            if (state.risk !== "all" && d.riskLevel !== state.risk) return false;
            if (state.importance !== "all" && d.importance !== state.importance) return false;
            if (!query) return true;
            return [d.eventId, d.seriesId, d.seriesTitle, d.seriesTitleZhCN, d.title, d.titleZhCN,
                d.entryPassage, d.storyStart].filter(Boolean).join(" ").toLocaleLowerCase().includes(query);
        });
        if (state.view === "recent") {
            const order = new Map(state.recent.map((id, index) => [id, index]));
            result.sort((a, b) => order.get(a.definition.eventId) - order.get(b.definition.eventId));
        }
        return result;
    }

    function groupBySeries(items) {
        const groups = new Map();
        for (const item of items) {
            const d = item.definition;
            if (!groups.has(d.seriesId)) groups.set(d.seriesId, { seriesId: d.seriesId, title: d.seriesTitle, titleZhCN: d.seriesTitleZhCN, items: [] });
            groups.get(d.seriesId).items.push(item);
        }
        return [...groups.values()];
    }

    function seriesProgress(group) {
        const statuses = group.items.map(item => item.definition.adaptationStatus);
        return { total: statuses.length, verified: statuses.filter(s => s === "verified").length,
            adapted: statuses.filter(s => ["source-adapted", "verified"].includes(s)).length };
    }

    function toggleFavorite(value, eventId) {
        const state = normalizeUiState(value);
        state.favorites = state.favorites.includes(eventId) ? state.favorites.filter(id => id !== eventId) : [eventId, ...state.favorites];
        return state;
    }

    function recordRecent(value, eventId) {
        const state = normalizeUiState(value);
        state.recent = [eventId, ...state.recent.filter(id => id !== eventId)].slice(0, RECENT_LIMIT);
        return state;
    }

    function element(document, tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function renderEvent(document, item, state, onLaunch, onFavorite) {
        const card = element(document, "section", "dol-section-block CE-story-event");
        card.appendChild(element(
            document,
            "div",
            "dol-desc",
            `剧情系列：${item.definition.seriesTitleZhCN || item.definition.seriesTitle}`
        ));
        const heading = element(document, "div", "dol-label", `${item.definition.titleZhCN} / ${item.definition.title}`);
        const risk = element(document, "span", "dol-red", ` ${item.definition.riskLevel}`);
        heading.appendChild(risk);
        card.appendChild(heading);
        card.appendChild(element(document, "div", "dol-desc",
            `${item.definition.importance === "major" ? "主要剧情" : "次要剧情"} · 风险：${item.definition.riskLevel} · 适配成熟度：${item.definition.adaptationStatus}`));
        if (item.versionAssessment?.status === "ignored") {
            card.appendChild(element(document, "div", "dol-status",
                `宿主版本号已忽略：${item.versionAssessment.actual ?? "未知"}；仅按实际运行能力检查`));
        }
        card.appendChild(element(
            document,
            "div",
            "dol-desc",
            `入口：${item.definition.entryPassage} · 剧情开头：${item.definition.storyStart}`
        ));

        const status = element(
            document,
            "div",
            item.canLaunch ? "dol-green" : "dol-status",
            item.canLaunch ? "当前条件可满足" : "当前条件未满足"
        );
        card.appendChild(status);
        if (item.diagnostics.length) {
            const list = element(document, "ul", "CE-story-diagnostics");
            for (const diagnostic of item.diagnostics) {
                const label = diagnostic.requirementId
                    ? `${diagnostic.requirementId}: ${diagnosticText(diagnostic)}`
                    : diagnosticText(diagnostic);
                list.appendChild(element(document, "li", "", label));
            }
            card.appendChild(list);
        }

        const writes = Array.isArray(item.plan?.writes) ? item.plan.writes : [];
        const summary = element(document, "div", "CE-story-plan", "准备修改");
        if (!writes.length) {
            summary.appendChild(element(
                document,
                "span",
                "dol-desc",
                item.plan?.ok === true
                    ? "无（当前条件已满足）"
                    : "无直接写入（需先解决上述条件）"
            ));
        } else {
            const list = element(document, "ul", "CE-story-writes");
            for (const write of writes) list.appendChild(element(document, "li", "", writeText(write)));
            summary.appendChild(list);
        }
        card.appendChild(summary);

        const favorite = element(document, "button", "dol-btn CE-story-favorite",
            state.favorites.includes(item.definition.eventId) ? "取消收藏" : "收藏");
        favorite.type = "button";
        favorite.onclick = () => onFavorite(item.definition.eventId);
        card.appendChild(favorite);
        const button = element(document, "button", "dol-btn dol-gold-btn CE-story-launch", "进入剧情");
        button.type = "button";
        button.disabled = !item.canLaunch;
        button.onclick = () => onLaunch(item.definition.eventId);
        card.appendChild(button);
        return card;
    }

    function render(document, target, dependencies = {}, suppliedState) {
        if (!document || !target) return false;
        let state = normalizeUiState(suppliedState || dependencies.uiState);
        const update = next => {
            state = normalizeUiState(next);
            if (typeof dependencies.saveUiState === "function") dependencies.saveUiState(state);
            render(document, target, dependencies, state);
        };
        target.innerHTML = "";
        const root = element(document, "div", "dol-shadow CE-story-events");
        const header = element(document, "div", "dol-header");
        header.appendChild(element(document, "span", "dol-title", "剧情事件"));
        root.appendChild(header);
        const body = element(document, "div", "dol-body");
        const progress = catalogApi().counts();
        body.appendChild(element(document, "div", "dol-desc",
            `剧情入口：${progress.total}；成熟适配：${progress.verified}；源码适配：${progress["source-adapted"]}`));
        const controls = element(document, "div", "CE-story-controls");
        const search = element(document, "input", "CE-story-search");
        search.type = "search"; search.value = state.query; search.placeholder = "搜索剧情、系列或入口";
        search.oninput = () => update({ ...state, query: search.value }); controls.appendChild(search);
        const status = element(document, "select", "CE-story-status-filter");
        for (const value of STATUS_FILTERS) {
            const option = element(document, "option", "", value === "all" ? "全部进度" : value);
            option.value = value; option.selected = value === state.status; status.appendChild(option);
        }
        status.value = state.status; status.onchange = () => update({ ...state, status: status.value }); controls.appendChild(status);
        const risk = element(document, "select", "CE-story-risk-filter");
        for (const value of ["all", "R0", "R1", "R2", "R3"]) {
            const option = element(document, "option", "", value === "all" ? "全部风险" : value);
            option.value = value; option.selected = value === state.risk; risk.appendChild(option);
        }
        risk.value = state.risk; risk.onchange = () => update({ ...state, risk: risk.value }); controls.appendChild(risk);
        const importance = element(document, "select", "CE-story-importance-filter");
        for (const [value, label] of [["all", "全部剧情"], ["major", "主要剧情"], ["minor", "次要剧情"]]) {
            const option = element(document, "option", "", label);
            option.value = value; option.selected = value === state.importance; importance.appendChild(option);
        }
        importance.value = state.importance;
        importance.onchange = () => update({ ...state, importance: importance.value });
        controls.appendChild(importance);
        for (const [value, label] of [["all", "全部"], ["favorites", "收藏"], ["recent", "最近"]]) {
            const view = element(document, "button", `dol-btn CE-story-view${state.view === value ? " active" : ""}`, label);
            view.type = "button"; view.onclick = () => update({ ...state, view: value }); controls.appendChild(view);
        }
        body.appendChild(controls);
        const inspected = filterItems(inspectAll(dependencies), state);
        body.appendChild(element(document, "div", "dol-desc", `显示 ${inspected.length}/${progress.total} 个节点`));
        if (!inspected.length) body.appendChild(element(document, "div", "dol-status CE-story-empty", "没有符合条件的剧情节点。"));
        for (const group of groupBySeries(inspected)) {
            const section = element(document, "details", "CE-story-series");
            const p = seriesProgress(group);
            section.open = Boolean(state.query) || state.view !== "all" || state.status !== "all"
                || state.risk !== "all" || state.importance !== "all";
            section.appendChild(element(document, "summary", "dol-label",
                `${group.titleZhCN || group.title} · 已验证 ${p.verified}/${p.total} · 已适配 ${p.adapted}/${p.total}`));
            for (const item of group.items) section.appendChild(renderEvent(document, item, state, eventId => {
                const result = launchEvent(eventId, dependencies);
                if (result?.ok === true) update(recordRecent(state, eventId));
                return result;
            }, eventId => update(toggleFavorite(state, eventId))));
            body.appendChild(section);
        }
        root.appendChild(body);
        target.appendChild(root);
        return true;
    }

    function createBrowserFacade(root) {
        const stateContainer = () => root.State?.variables || root.V || null;
        const loadUiState = () => normalizeUiState(stateContainer()?.CE_storyEventsUI);
        const saveUiState = value => { const container = stateContainer(); if (container) container.CE_storyEventsUI = normalizeUiState(value); };
        const dependencies = {
            gameVersion: () => root.StartConfig?.version || null,
            versionPolicy: () => root.setup?.CEStoryVersionPolicy || null,
            adapterFor: definition => {
                const specialized = root.setup?.[definition.adapterKey];
                if (typeof specialized?.adapterFor === "function") {
                    const adapter = specialized.adapterFor(definition.eventId);
                    if (adapter) return adapter;
                }
                if (specialized && typeof specialized.inspect === "function" && typeof specialized.launch === "function") {
                    return specialized;
                }
                return (definition.directEntry === true && definition.adapterKey === "CEStoryDirectEntry"
                    && typeof root.setup?.CEStoryDirectEntry?.createEventAdapter === "function"
                        ? root.setup.CEStoryDirectEntry.createEventAdapter(root, definition)
                        : null)
                    || root.setup?.CEStoryNativeLinkRegistry?.adapterFor?.(definition.eventId)
                    || null;
            },
            confirmRisk: definition => typeof root.confirm === "function" && root.confirm(
                `${definition.titleZhCN || definition.title} 为 ${definition.riskLevel} 剧情。确认使用当前存档启动？`),
            get uiState() { return loadUiState(); },
            saveUiState,
            allowDirectEntry: true,
            // Legacy typed adapters still honour the test switch. Full catalog direct-entry
            // nodes are intentionally launchable in production by the user's product decision.
            get allowUnverifiedForTesting() {
                return root.CE_ALLOW_UNVERIFIED_STORY_EVENTS === true;
            },
        };
        const facade = {
            list: () => inspectAll(dependencies),
            launch: eventId => launchEvent(eventId, dependencies),
            render: target => render(
                root.document,
                target || root.document?.getElementById?.("CE_settingsDiv") || root.CE_activeSettingsDiv,
                dependencies
            ),
        };
        return Object.freeze(facade);
    }

    function installTab(root, facade) {
        const manager = root.CE_TabManager;
        if (!manager || typeof manager.register !== "function") return false;
        if (Array.isArray(manager.tabs) && manager.tabs.some(tab => tab.id === TAB_ID)) return true;
        manager.register({ id: TAB_ID, title: "剧情事件", onClick: () => facade.render() });
        return true;
    }

    return {
        TAB_ID,
        EVENT_DEFINITIONS,
        DIAGNOSTIC_LABELS,
        diagnosticText,
        writeText,
        testingModeEnabled,
        inspectEvent,
        inspectAll,
        launchEvent,
        normalizeUiState,
        filterItems,
        groupBySeries,
        seriesProgress,
        toggleFavorite,
        recordRecent,
        renderEvent,
        render,
        createBrowserFacade,
        installTab,
        enabledItems,
        resolveVersionPolicy,
    };
});
