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
    const EVENT_DEFINITIONS = Object.freeze([Object.freeze({
        eventId: "dol-0.5.10.12:dance-studio:dancing-lesson",
        seriesId: "dol-0.5.10.12:dance-studio:courses",
        seriesTitle: "Dance Studio Courses",
        seriesTitleZhCN: "舞蹈工作室课程",
        title: "Dancing Lesson",
        titleZhCN: "舞蹈课程",
        gameVersion: "0.5.10.12",
        entryPassage: "Dance Studio",
        storyStart: "Dancing Lesson",
        riskLevel: "R1",
        adaptationStatus: "source-adapted",
        adapterKey: "CEStoryB1DancingLesson",
        requirements: Object.freeze([
            Object.freeze({ id: "stress", action: "set-below" }),
            Object.freeze({ id: "arousal-guard", action: "set-below" }),
            Object.freeze({ id: "money", action: "set-boundary" }),
            Object.freeze({ id: "exposure", action: "unsupported" }),
            Object.freeze({ id: "opening-hours", action: "unsupported" }),
        ]),
    })]);

    const DIAGNOSTIC_LABELS = Object.freeze({
        "transactional-time-adapter-required": "当前时间不在营业时段（07:00 至 20:59），事务时间调整尚未实现。",
        "clothing-adapter-required": "当前衣着的暴露度不满足入口要求，衣着适配尚未实现。",
        "adapter-unavailable": "此事件的启动适配器尚未加载。",
        "event-not-verified": "此事件尚未通过真实游戏验证，正式版本暂不可启动。",
        "game-version-mismatch": "当前游戏版本与事件适配版本不一致。",
        "inspect-failed": "读取当前角色条件时发生错误。",
    });

    function diagnosticText(diagnostic) {
        const code = diagnostic?.code || "unknown-diagnostic";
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

    function inspectEvent(definition, dependencies = {}) {
        const actualVersion = gameVersionOf(dependencies);
        if (actualVersion !== definition.gameVersion) {
            const diagnostic = {
                requirementId: null,
                code: "game-version-mismatch",
                expected: definition.gameVersion,
                actual: actualVersion || null,
            };
            return { definition, plan: null, diagnostics: [diagnostic], canLaunch: false };
        }
        const adapter = adapterFor(definition, dependencies);
        if (!adapter || typeof adapter.inspect !== "function" || typeof adapter.launch !== "function") {
            return {
                definition,
                plan: null,
                diagnostics: [{ requirementId: null, code: "adapter-unavailable" }],
                canLaunch: false,
            };
        }
        try {
            const plan = adapter.inspect();
            const diagnostics = Array.isArray(plan?.diagnostics) ? plan.diagnostics : [];
            if (definition.adaptationStatus !== "verified") {
                return {
                    definition,
                    plan,
                    diagnostics: [...diagnostics, {
                        requirementId: null,
                        code: "event-not-verified",
                        adaptationStatus: definition.adaptationStatus,
                    }],
                    canLaunch: false,
                };
            }
            return { definition, plan, diagnostics, canLaunch: plan?.ok === true };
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
            };
        }
    }

    function inspectAll(dependencies = {}) {
        return EVENT_DEFINITIONS.map(definition => inspectEvent(definition, dependencies));
    }

    function launchEvent(eventId, dependencies = {}) {
        const definition = EVENT_DEFINITIONS.find(event => event.eventId === eventId);
        if (!definition) return { ok: false, reason: "event-not-found" };
        const inspected = inspectEvent(definition, dependencies);
        if (!inspected.canLaunch) return { ok: false, reason: "conditions-unresolved", inspected };
        return adapterFor(definition, dependencies).launch();
    }

    function element(document, tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function renderEvent(document, item, onLaunch) {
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
            summary.appendChild(element(document, "span", "dol-desc", "无（当前条件已满足）"));
        } else {
            const list = element(document, "ul", "CE-story-writes");
            for (const write of writes) list.appendChild(element(document, "li", "", writeText(write)));
            summary.appendChild(list);
        }
        card.appendChild(summary);

        const button = element(document, "button", "dol-btn dol-gold-btn", "进入剧情");
        button.type = "button";
        button.disabled = !item.canLaunch;
        button.onclick = () => onLaunch(item.definition.eventId);
        card.appendChild(button);
        return card;
    }

    function render(document, target, dependencies = {}) {
        if (!document || !target) return false;
        target.innerHTML = "";
        const root = element(document, "div", "dol-shadow CE-story-events");
        const header = element(document, "div", "dol-header");
        header.appendChild(element(document, "span", "dol-title", "剧情事件"));
        root.appendChild(header);
        const body = element(document, "div", "dol-body");
        for (const item of inspectAll(dependencies)) {
            body.appendChild(renderEvent(document, item, eventId => launchEvent(eventId, dependencies)));
        }
        root.appendChild(body);
        target.appendChild(root);
        return true;
    }

    function createBrowserFacade(root) {
        const dependencies = {
            gameVersion: () => root.StartConfig?.version || null,
            adapterFor: definition => root.setup?.[definition.adapterKey] || null,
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
        inspectEvent,
        inspectAll,
        launchEvent,
        renderEvent,
        render,
        createBrowserFacade,
        installTab,
    };
});
