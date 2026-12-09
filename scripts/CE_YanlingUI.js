/**
 * Controlled pure-DOM UI renderer for the unified Yanling (言灵) main panel
 * and sidebar light view. Never uses raw innerHTML or Wikifier on user data.
 * Uses WeakMap view state to keep search inputs mounted (preserving focus & IME).
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            target.setup.CEYanlingUI = pluginApi;
            pluginApi.installPassageSync(target);
            if (target.setup.CEYanlingPresets && typeof target.setup.CEYanlingPresets.installUI === "function") {
                target.setup.CEYanlingPresets.installUI(pluginApi);
            }
            if (target.setup.CEYanlingShare && typeof target.setup.CEYanlingShare.attachToUI === "function") {
                target.setup.CEYanlingShare.attachToUI(pluginApi);
            }
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingUIRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const MAIN_PANEL_VIEWS = Object.freeze([
        { id: "mine", title: "我的言灵" },
        { id: "presets", title: "预设言灵库" },
        { id: "share", title: "导入 / 导出" },
    ]);

    const mainPanelStates = new WeakMap();
    const sidebarStates = new WeakMap();
    const mountedMainContainers = new Set();
    const mountedSidebarContainers = new Set();

    const customViews = new Map();
    const customMainPanelHooks = new Map();
    const customSidebarSections = new Map();
    const subscribedRuntimes = new WeakSet();

    function getHostState(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.State || host.State || null;
    }

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        const stateObj = getHostState(host);
        if (stateObj && typeof stateObj.variables === "object" && stateObj.variables !== null) {
            return stateObj.variables;
        }
        return host.V && typeof host.V === "object" ? host.V : null;
    }

    function resolveHost(host) {
        return host || (typeof window !== "undefined" ? window : globalThis);
    }

    function resolveDeps(host) {
        const h = resolveHost(host);
        const setupObj = h?.setup || {};
        return {
            host: h,
            doc: h?.document || (typeof document !== "undefined" ? document : null),
            schema: setupObj.CEYanlingSchema || null,
            registry: setupObj.CEYanlingRegistry || null,
            codeRunner: setupObj.CEYanlingCodeRunner || null,
            runtime: setupObj.CEYanlingRuntime || null,
            store: setupObj.CEYanlingStore || null,
            presets: setupObj.CEYanlingPresets || null,
        };
    }

    function clearChildren(el) {
        if (!el) return;
        while (el.firstChild) {
            el.removeChild(el.firstChild);
        }
        if (Array.isArray(el.children) && el.children.length > 0) {
            while (el.children.length > 0) {
                el.removeChild(el.children[el.children.length - 1]);
            }
        }
        el.textContent = "";
    }

    function bindEvent(el, type, handler) {
        if (!el || typeof handler !== "function") return;
        if (typeof el.addEventListener === "function") {
            el.addEventListener(type, handler);
        } else {
            el[`on${type}`] = handler;
        }
    }

    function makeEl(doc, tag, className, text) {
        const el = doc.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function makeButton(doc, text, className, attrs, onClick) {
        const btn = makeEl(doc, "button", className || "CE-yanling-btn dol-btn", text);
        btn.type = "button";
        if (attrs && typeof attrs === "object") {
            for (const [k, v] of Object.entries(attrs)) {
                if (v !== undefined && v !== null) btn.setAttribute(k, String(v));
            }
        }
        if (typeof onClick === "function") {
            bindEvent(btn, "click", onClick);
        }
        return btn;
    }

    function hasClass(el, cls) {
        if (!el) return false;
        const raw = String(el.className || "");
        return raw.split(/\s+/).includes(cls);
    }

    function hasSiblingManageActions(container) {
        const parent = container?.parentNode;
        if (!parent) return false;
        if (hasClass(parent, "CE-yanling-sidebar")) return true;
        const siblings = Array.isArray(parent.children) ? parent.children : Array.from(parent.children || []);
        return siblings.some(node => node !== container && hasClass(node, "CE-yanling-sidebar-actions"));
    }

    function openMainPanelFromSidebar(host) {
        const V = getHostVars(host);
        if (V) V.CE_LastTab = "yanling";
        if (typeof host?.CEiconClicked === "function") {
            host.CEiconClicked();
        }
    }

    function cloneSteps(steps) {
        if (!Array.isArray(steps)) return [];
        return steps.map(s => ({
            blockId: String(s?.blockId || ""),
            params: s?.params && typeof s.params === "object" ? Object.assign({}, s.params) : {},
        }));
    }

    function cloneConditions(conditions) {
        if (!Array.isArray(conditions)) return [];
        return conditions.map(c => {
            const metricId = typeof c?.metric?.metricId === "string"
                ? c.metric.metricId
                : (typeof c?.metricId === "string" ? c.metricId : "pain");
            const rawParams = c?.metric?.params && typeof c.metric.params === "object"
                ? c.metric.params
                : (c?.params && typeof c.params === "object" ? c.params : {});
            return {
                metricId: String(metricId || "pain"),
                params: Object.assign({}, rawParams),
                op: String(c?.op || ">="),
                value: c?.value !== undefined && c?.value !== null ? c.value : 0,
            };
        });
    }

    function parseGuardThresholdInput(raw) {
        const trimmed = String(raw ?? "").trim();
        if (!trimmed) return "";
        const num = Number(trimmed);
        return Number.isFinite(num) ? num : trimmed;
    }

    function isGuardAllowedBlock(block, schema) {
        if (!block || typeof block !== "object" || !block.id) return false;
        if (block.executionKind === "scene-jump") return false;
        if (schema && typeof schema.isForbiddenCodeStep === "function" && schema.isForbiddenCodeStep({ blockId: block.id })) {
            return false;
        }
        const id = String(block.id).trim().toLowerCase();
        if (
            id === "code"
            || id.startsWith("code_")
            || id.startsWith("code:")
            || id.includes("eval")
            || id.startsWith("sugarcube")
            || id.startsWith("script_")
            || id === "script"
            || id === "run_code"
        ) {
            return false;
        }
        return true;
    }

    function computeGuardStatus(deps) {
        const { host, store, runtime } = deps || {};
        if (runtime && typeof runtime.getGuardStatus === "function") {
            return runtime.getGuardStatus(host, store);
        }
        const sandboxPaused = Boolean(host?.setup?.CEStorySandbox?.isActive?.());
        const globalPaused = Boolean(store?.isGlobalGuardPaused?.());
        const guards = store?.list?.({ kind: "guard" }) || [];
        const total = guards.length;
        const enabled = guards.filter(g => g.enabled !== false).length;
        const active = (sandboxPaused || globalPaused) ? 0 : enabled;
        let state = "idle";
        if (sandboxPaused) state = "sandbox_paused";
        else if (globalPaused) state = "global_paused";
        else if (enabled > 0) state = "active";
        return {
            total,
            enabled,
            active,
            globalPaused,
            sandboxPaused,
            state,
            lastFired: null,
        };
    }

    const GUARD_OPERATOR_OPTIONS = Object.freeze([
        { value: ">", label: "> 大于" },
        { value: ">=", label: ">= 大于等于" },
        { value: "<", label: "< 小于" },
        { value: "<=", label: "<= 小于等于" },
        { value: "=", label: "= 等于" },
        { value: "!=", label: "≠ 不等于" },
    ]);

    function registerView(viewId, rendererFn) {
        if (typeof viewId === "string" && viewId.trim() && typeof rendererFn === "function") {
            customViews.set(viewId.trim(), rendererFn);
        }
    }

    function registerMainPanelHook(hookId, rendererFn) {
        if (typeof hookId === "string" && hookId.trim() && typeof rendererFn === "function") {
            customMainPanelHooks.set(hookId.trim(), rendererFn);
        }
    }

    function registerSidebarSection(sectionId, rendererFn) {
        if (typeof sectionId === "string" && sectionId.trim() && typeof rendererFn === "function") {
            customSidebarSections.set(sectionId.trim(), rendererFn);
        }
    }

    // =========================================================================
    // Main Panel Renderer
    // =========================================================================
    function createMainPanelViewState(container, deps) {
        const { doc, store } = deps;
        const initialPrefs = store?.getPrefs?.() || {};
        const initialView = initialPrefs.activeView || "mine";
        const initialBuilderCategory = typeof initialPrefs.builderCategory === "string" && initialPrefs.builderCategory.trim()
            ? initialPrefs.builderCategory.trim()
            : "all";

        const state = {
            host: deps.host,
            activeView: MAIN_PANEL_VIEWS.some(v => v.id === initialView) ? initialView : "mine",
            listQuery: "",
            listComposing: false,
            builderOpen: false,
            builderMode: "action",
            editingId: null,
            draft: {
                name: "",
                description: "",
                pinned: false,
                steps: [],
            },
            watcherDraft: {
                name: "",
                description: "",
                pinned: true,
                metric: { metricId: "pain", params: {} },
            },
            watcherNameTouched: false,
            guardDraft: {
                name: "",
                description: "",
                trigger: "passage",
                logic: "and",
                enabled: true,
                conditions: [{ metricId: "pain", params: {}, op: ">=", value: 50 }],
                steps: [],
            },
            builderCategory: initialBuilderCategory,
            blockQuery: "",
            blockComposing: false,
            guardBlockCategory: "all",
            guardBlockQuery: "",
            guardBlockComposing: false,
            metricCategory: "all",
            metricQuery: "",
            metricComposing: false,
            builderErrors: [],
            feedback: null,
            pendingConfirm: null,
            renderedOtherViewId: null,
            // Persistent shell elements
            rootEl: makeEl(doc, "div", "CE-yanling-workbench"),
            navEl: makeEl(doc, "div", "CE-yanling-nav"),
            healthEl: makeEl(doc, "div", "CE-yanling-health-slot"),
            migrationEl: makeEl(doc, "div", "CE-yanling-migration-slot"),
            feedbackEl: makeEl(doc, "div", "CE-yanling-feedback-slot"),
            bodyEl: makeEl(doc, "div", "CE-yanling-view-body"),
            // Persistent "mine" view sections so search inputs never unmount
            mineRootEl: makeEl(doc, "div", "CE-yanling-mine"),
            guardStatusEl: makeEl(doc, "div", "CE-yanling-guard-status-slot"),
            mineToolbarEl: makeEl(doc, "div", "CE-yanling-toolbar"),
            mineHooksEl: makeEl(doc, "div", "CE-yanling-hooks-slot"),
            listSearchInput: makeEl(doc, "input", "CE-yanling-search"),
            builderWrapEl: makeEl(doc, "div", "CE-yanling-builder-slot"),
            // Action builder shell
            builderShellEl: makeEl(doc, "div", "CE-yanling-builder"),
            builderHeaderEl: makeEl(doc, "div", "CE-yanling-builder-header"),
            builderMetaEl: makeEl(doc, "div", "CE-yanling-builder-meta"),
            nameInput: makeEl(doc, "input", "CE-yanling-input"),
            descInput: makeEl(doc, "input", "CE-yanling-input"),
            pinnedCheckbox: makeEl(doc, "input", "CE-yanling-checkbox"),
            pickerBarEl: makeEl(doc, "div", "CE-yanling-picker-controls"),
            categorySelect: makeEl(doc, "select", "CE-yanling-select"),
            blockSearchInput: makeEl(doc, "input", "CE-yanling-search"),
            blockListEl: makeEl(doc, "div", "CE-yanling-block-list"),
            stepsWrapEl: makeEl(doc, "div", "CE-yanling-steps"),
            summaryPreviewEl: makeEl(doc, "div", "CE-yanling-summary-preview"),
            builderErrorsEl: makeEl(doc, "div", "CE-yanling-errors"),
            builderFooterEl: makeEl(doc, "div", "CE-yanling-builder-actions"),
            // State Watcher builder shell (persistent inputs for IME safety)
            watcherShellEl: makeEl(doc, "div", "CE-yanling-builder CE-yanling-watcher-builder"),
            watcherHeaderEl: makeEl(doc, "div", "CE-yanling-builder-header"),
            watcherMetaEl: makeEl(doc, "div", "CE-yanling-builder-meta"),
            watcherNameInput: makeEl(doc, "input", "CE-yanling-input"),
            watcherDescInput: makeEl(doc, "input", "CE-yanling-input"),
            watcherPinnedCheckbox: makeEl(doc, "input", "CE-yanling-checkbox"),
            watcherPickerBarEl: makeEl(doc, "div", "CE-yanling-picker-controls"),
            metricCategorySelect: makeEl(doc, "select", "CE-yanling-select"),
            metricSearchInput: makeEl(doc, "input", "CE-yanling-search"),
            metricListEl: makeEl(doc, "div", "CE-yanling-watcher-metric-list"),
            watcherParamsEl: makeEl(doc, "div", "CE-yanling-watcher-params"),
            watcherPreviewEl: makeEl(doc, "div", "CE-yanling-watcher-preview"),
            watcherErrorsEl: makeEl(doc, "div", "CE-yanling-errors"),
            watcherFooterEl: makeEl(doc, "div", "CE-yanling-builder-actions"),
            // Auto-Guard Condition Builder shell (persistent inputs for IME safety)
            guardShellEl: makeEl(doc, "div", "CE-yanling-builder CE-yanling-guard-builder"),
            guardHeaderEl: makeEl(doc, "div", "CE-yanling-builder-header"),
            guardMetaEl: makeEl(doc, "div", "CE-yanling-builder-meta"),
            guardNameInput: makeEl(doc, "input", "CE-yanling-input"),
            guardDescInput: makeEl(doc, "input", "CE-yanling-input"),
            guardTriggerSelect: makeEl(doc, "select", "CE-yanling-select"),
            guardLogicSelect: makeEl(doc, "select", "CE-yanling-select"),
            guardEnabledCheckbox: makeEl(doc, "input", "CE-yanling-checkbox"),
            guardConditionsWrapEl: makeEl(doc, "div", "CE-yanling-guard-cond-list"),
            guardPickerBarEl: makeEl(doc, "div", "CE-yanling-picker-controls"),
            guardCategorySelect: makeEl(doc, "select", "CE-yanling-select"),
            guardBlockSearchInput: makeEl(doc, "input", "CE-yanling-search"),
            guardBlockListEl: makeEl(doc, "div", "CE-yanling-block-list"),
            guardStepsWrapEl: makeEl(doc, "div", "CE-yanling-steps"),
            guardSummaryPreviewEl: makeEl(doc, "div", "CE-yanling-summary-preview"),
            guardErrorsEl: makeEl(doc, "div", "CE-yanling-errors"),
            guardFooterEl: makeEl(doc, "div", "CE-yanling-builder-actions"),
            cardsWrapEl: makeEl(doc, "div", "CE-yanling-cards"),
            advancedEl: makeEl(doc, "div", "CE-yanling-advanced-slot"),
            // Placeholder/custom view container
            otherViewEl: makeEl(doc, "div", "CE-yanling-other-view"),
        };

        // Configure persistent inputs
        state.listSearchInput.type = "text";
        state.listSearchInput.placeholder = "搜索我的言灵名称或摘要…";
        state.listSearchInput.setAttribute("data-role", "list-search");
        bindEvent(state.listSearchInput, "compositionstart", () => { state.listComposing = true; });
        bindEvent(state.listSearchInput, "compositionend", e => {
            state.listComposing = false;
            state.listQuery = String(e?.target?.value ?? state.listSearchInput.value ?? "");
            renderCardsList(state);
        });
        bindEvent(state.listSearchInput, "input", e => {
            state.listQuery = String(e?.target?.value ?? state.listSearchInput.value ?? "");
            if (!state.listComposing) renderCardsList(state);
        });

        state.nameInput.type = "text";
        state.nameInput.placeholder = "给这条言灵起个中文名称（例如：战前一键整备）";
        state.nameInput.setAttribute("data-field", "name");
        bindEvent(state.nameInput, "input", e => {
            state.draft.name = String(e?.target?.value ?? state.nameInput.value ?? "");
            renderSummaryPreview(state);
        });

        state.descInput.type = "text";
        state.descInput.placeholder = "可选备注说明";
        state.descInput.setAttribute("data-field", "description");
        bindEvent(state.descInput, "input", e => {
            state.draft.description = String(e?.target?.value ?? state.descInput.value ?? "");
        });

        state.pinnedCheckbox.type = "checkbox";
        state.pinnedCheckbox.setAttribute("data-field", "pinned");
        bindEvent(state.pinnedCheckbox, "change", e => {
            state.draft.pinned = Boolean(e?.target?.checked ?? state.pinnedCheckbox.checked);
        });

        state.categorySelect.setAttribute("data-role", "block-category");
        bindEvent(state.categorySelect, "change", e => {
            state.builderCategory = String(e?.target?.value ?? state.categorySelect.value ?? "all");
            resolveDeps(state.host).store?.setPrefs?.({ builderCategory: state.builderCategory });
            renderBlockPickerList(state);
        });

        state.blockSearchInput.type = "text";
        state.blockSearchInput.placeholder = "中文关键词搜索积木（如：疼痛、烘干、喷雾、房租、罗宾、贞操、卧室）";
        state.blockSearchInput.setAttribute("data-role", "block-search");
        bindEvent(state.blockSearchInput, "compositionstart", () => { state.blockComposing = true; });
        bindEvent(state.blockSearchInput, "compositionend", e => {
            state.blockComposing = false;
            state.blockQuery = String(e?.target?.value ?? state.blockSearchInput.value ?? "");
            renderBlockPickerList(state);
        });
        bindEvent(state.blockSearchInput, "input", e => {
            state.blockQuery = String(e?.target?.value ?? state.blockSearchInput.value ?? "");
            if (!state.blockComposing) renderBlockPickerList(state);
        });

        // Assemble builder persistent DOM shell
        const nameRow = makeEl(doc, "div", "CE-yanling-form-row");
        nameRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "言灵名称"));
        nameRow.appendChild(state.nameInput);

        const descRow = makeEl(doc, "div", "CE-yanling-form-row");
        descRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "备注（可选）"));
        descRow.appendChild(state.descInput);

        const pinRow = makeEl(doc, "label", "CE-yanling-checkbox-label");
        pinRow.appendChild(state.pinnedCheckbox);
        pinRow.appendChild(makeEl(doc, "span", "CE-yanling-checkbox-text", "同时钉选到左侧状态栏"));

        state.builderMetaEl.appendChild(nameRow);
        state.builderMetaEl.appendChild(descRow);
        state.builderMetaEl.appendChild(pinRow);

        state.pickerBarEl.appendChild(state.categorySelect);
        state.pickerBarEl.appendChild(state.blockSearchInput);

        const pickerSection = makeEl(doc, "div", "CE-yanling-block-picker");
        pickerSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "1. 选择并添加动作积木（支持多步连招）"));
        pickerSection.appendChild(state.pickerBarEl);
        pickerSection.appendChild(state.blockListEl);

        const stepsSection = makeEl(doc, "div", "CE-yanling-steps-section");
        stepsSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "2. 已添加的有序步骤"));
        stepsSection.appendChild(state.stepsWrapEl);

        const previewSection = makeEl(doc, "div", "CE-yanling-preview-section");
        previewSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "3. 中文人话摘要实时预览"));
        previewSection.appendChild(state.summaryPreviewEl);

        state.builderShellEl.appendChild(state.builderHeaderEl);
        state.builderShellEl.appendChild(state.builderMetaEl);
        state.builderShellEl.appendChild(pickerSection);
        state.builderShellEl.appendChild(stepsSection);
        state.builderShellEl.appendChild(previewSection);
        state.builderShellEl.appendChild(state.builderErrorsEl);
        state.builderShellEl.appendChild(state.builderFooterEl);

        // Configure persistent State Watcher builder inputs & DOM shell
        state.watcherNameInput.type = "text";
        state.watcherNameInput.placeholder = "监控显示名称（例如：贝利打手怒火、罗宾好感）";
        state.watcherNameInput.setAttribute("data-field", "watcher-name");
        bindEvent(state.watcherNameInput, "input", e => {
            state.watcherNameTouched = true;
            state.watcherDraft.name = String(e?.target?.value ?? state.watcherNameInput.value ?? "");
        });

        state.watcherDescInput.type = "text";
        state.watcherDescInput.placeholder = "可选备注说明";
        state.watcherDescInput.setAttribute("data-field", "watcher-description");
        bindEvent(state.watcherDescInput, "input", e => {
            state.watcherDraft.description = String(e?.target?.value ?? state.watcherDescInput.value ?? "");
        });

        state.watcherPinnedCheckbox.type = "checkbox";
        state.watcherPinnedCheckbox.setAttribute("data-field", "watcher-pinned");
        bindEvent(state.watcherPinnedCheckbox, "change", e => {
            state.watcherDraft.pinned = Boolean(e?.target?.checked ?? state.watcherPinnedCheckbox.checked);
        });

        state.metricCategorySelect.setAttribute("data-role", "metric-category");
        bindEvent(state.metricCategorySelect, "change", e => {
            state.metricCategory = String(e?.target?.value ?? state.metricCategorySelect.value ?? "all");
            renderMetricPickerList(state);
        });

        state.metricSearchInput.type = "text";
        state.metricSearchInput.placeholder = "中文或英文搜索指标（如：疼痛、湿度、房租、打手、罗宾、焦虑狱警、天使、犯罪、孤儿院、血月）";
        state.metricSearchInput.setAttribute("data-role", "metric-search");
        bindEvent(state.metricSearchInput, "compositionstart", () => { state.metricComposing = true; });
        bindEvent(state.metricSearchInput, "compositionend", e => {
            state.metricComposing = false;
            state.metricQuery = String(e?.target?.value ?? state.metricSearchInput.value ?? "");
            renderMetricPickerList(state);
        });
        bindEvent(state.metricSearchInput, "input", e => {
            state.metricQuery = String(e?.target?.value ?? state.metricSearchInput.value ?? "");
            if (!state.metricComposing) renderMetricPickerList(state);
        });

        const wNameRow = makeEl(doc, "div", "CE-yanling-form-row");
        wNameRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "监控名称"));
        wNameRow.appendChild(state.watcherNameInput);

        const wDescRow = makeEl(doc, "div", "CE-yanling-form-row");
        wDescRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "备注（可选）"));
        wDescRow.appendChild(state.watcherDescInput);

        const wPinRow = makeEl(doc, "label", "CE-yanling-checkbox-label");
        wPinRow.appendChild(state.watcherPinnedCheckbox);
        wPinRow.appendChild(makeEl(doc, "span", "CE-yanling-checkbox-text", "钉选到左侧状态栏紧凑监控区"));

        state.watcherMetaEl.appendChild(wNameRow);
        state.watcherMetaEl.appendChild(wDescRow);
        state.watcherMetaEl.appendChild(wPinRow);

        state.watcherPickerBarEl.appendChild(state.metricCategorySelect);
        state.watcherPickerBarEl.appendChild(state.metricSearchInput);

        const metricPickerSection = makeEl(doc, "div", "CE-yanling-watcher-picker");
        metricPickerSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "1. 从共享中文指标库选择监控项（或选「自定义变量路径」）"));
        metricPickerSection.appendChild(state.watcherPickerBarEl);
        metricPickerSection.appendChild(state.metricListEl);

        const metricParamsSection = makeEl(doc, "div", "CE-yanling-watcher-params-section");
        metricParamsSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "2. 配置监控参数"));
        metricParamsSection.appendChild(state.watcherParamsEl);

        const watcherPreviewSection = makeEl(doc, "div", "CE-yanling-watcher-preview-section");
        watcherPreviewSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "3. 实时读数预览"));
        watcherPreviewSection.appendChild(state.watcherPreviewEl);

        state.watcherShellEl.appendChild(state.watcherHeaderEl);
        state.watcherShellEl.appendChild(state.watcherMetaEl);
        state.watcherShellEl.appendChild(metricPickerSection);
        state.watcherShellEl.appendChild(metricParamsSection);
        state.watcherShellEl.appendChild(watcherPreviewSection);
        state.watcherShellEl.appendChild(state.watcherErrorsEl);
        state.watcherShellEl.appendChild(state.watcherFooterEl);

        // Configure persistent Auto-Guard Condition Builder inputs & DOM shell
        state.guardNameInput.type = "text";
        state.guardNameInput.placeholder = "给这条自动守护起个名称（例如：高痛自动止痛、湿身自动烘干）";
        state.guardNameInput.setAttribute("data-field", "guard-name");
        bindEvent(state.guardNameInput, "input", e => {
            state.guardDraft.name = String(e?.target?.value ?? state.guardNameInput.value ?? "");
            renderGuardSummaryPreview(state);
        });

        state.guardDescInput.type = "text";
        state.guardDescInput.placeholder = "可选备注说明";
        state.guardDescInput.setAttribute("data-field", "guard-description");
        bindEvent(state.guardDescInput, "input", e => {
            state.guardDraft.description = String(e?.target?.value ?? state.guardDescInput.value ?? "");
        });

        state.guardTriggerSelect.setAttribute("data-field", "guard-trigger");
        for (const [val, label] of [
            ["passage", "每次过场检查"],
            ["day", "每日检查（新的一天）"],
        ]) {
            const opt = makeEl(doc, "option", "", label);
            opt.value = val;
            state.guardTriggerSelect.appendChild(opt);
        }
        state.guardTriggerSelect.value = "passage";
        bindEvent(state.guardTriggerSelect, "change", e => {
            state.guardDraft.trigger = String(e?.target?.value ?? state.guardTriggerSelect.value ?? "passage");
            renderGuardSummaryPreview(state);
        });

        state.guardLogicSelect.setAttribute("data-field", "guard-logic");
        for (const [val, label] of [
            ["and", "全部条件满足 (AND)"],
            ["or", "任一条件满足 (OR)"],
        ]) {
            const opt = makeEl(doc, "option", "", label);
            opt.value = val;
            state.guardLogicSelect.appendChild(opt);
        }
        state.guardLogicSelect.value = "and";
        bindEvent(state.guardLogicSelect, "change", e => {
            state.guardDraft.logic = String(e?.target?.value ?? state.guardLogicSelect.value ?? "and");
            renderGuardSummaryPreview(state);
        });

        state.guardEnabledCheckbox.type = "checkbox";
        state.guardEnabledCheckbox.checked = true;
        state.guardEnabledCheckbox.setAttribute("data-field", "guard-enabled");
        bindEvent(state.guardEnabledCheckbox, "change", e => {
            state.guardDraft.enabled = Boolean(e?.target?.checked ?? state.guardEnabledCheckbox.checked);
        });

        state.guardCategorySelect.setAttribute("data-role", "guard-block-category");
        bindEvent(state.guardCategorySelect, "change", e => {
            state.guardBlockCategory = String(e?.target?.value ?? state.guardCategorySelect.value ?? "all");
            renderGuardBlockPickerList(state);
        });

        state.guardBlockSearchInput.type = "text";
        state.guardBlockSearchInput.placeholder = "搜索声明式即时动作积木（如：疼痛、烘干、修复、喷雾；不含高危代码与传送）";
        state.guardBlockSearchInput.setAttribute("data-role", "guard-block-search");
        bindEvent(state.guardBlockSearchInput, "compositionstart", () => { state.guardBlockComposing = true; });
        bindEvent(state.guardBlockSearchInput, "compositionend", e => {
            state.guardBlockComposing = false;
            state.guardBlockQuery = String(e?.target?.value ?? state.guardBlockSearchInput.value ?? "");
            renderGuardBlockPickerList(state);
        });
        bindEvent(state.guardBlockSearchInput, "input", e => {
            state.guardBlockQuery = String(e?.target?.value ?? state.guardBlockSearchInput.value ?? "");
            if (!state.guardBlockComposing) renderGuardBlockPickerList(state);
        });

        const gNameRow = makeEl(doc, "div", "CE-yanling-form-row");
        gNameRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "守护名称"));
        gNameRow.appendChild(state.guardNameInput);

        const gDescRow = makeEl(doc, "div", "CE-yanling-form-row");
        gDescRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "备注（可选）"));
        gDescRow.appendChild(state.guardDescInput);

        const gTriggerRow = makeEl(doc, "div", "CE-yanling-form-row");
        gTriggerRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "触发时机"));
        gTriggerRow.appendChild(state.guardTriggerSelect);
        gTriggerRow.appendChild(makeEl(doc, "label", "CE-yanling-form-label", "条件逻辑"));
        gTriggerRow.appendChild(state.guardLogicSelect);

        const gEnabledRow = makeEl(doc, "label", "CE-yanling-checkbox-label");
        gEnabledRow.appendChild(state.guardEnabledCheckbox);
        gEnabledRow.appendChild(makeEl(doc, "span", "CE-yanling-checkbox-text", "保存后立即启用此自动守护（沙盒试玩期间自动暂停）"));

        state.guardMetaEl.appendChild(gNameRow);
        state.guardMetaEl.appendChild(gDescRow);
        state.guardMetaEl.appendChild(gTriggerRow);
        state.guardMetaEl.appendChild(gEnabledRow);

        const guardCondsSection = makeEl(doc, "div", "CE-yanling-guard-conds-section");
        const guardCondsHead = makeEl(doc, "div", "CE-yanling-guard-section-head");
        guardCondsHead.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "1. 配置触发条件（复用共享可读指标库，支持 6 种比较符）"));
        guardCondsHead.appendChild(
            makeButton(
                doc,
                "+ 添加条件",
                "CE-yanling-btn dol-btn tiny",
                { "data-action": "guard-add-condition" },
                () => {
                    state.guardDraft.conditions.push({ metricId: "pain", params: {}, op: ">=", value: 50 });
                    state.builderErrors = [];
                    renderGuardConditionsList(state);
                    renderGuardSummaryPreview(state);
                    renderGuardErrors(state);
                },
            ),
        );
        guardCondsSection.appendChild(guardCondsHead);
        guardCondsSection.appendChild(state.guardConditionsWrapEl);

        state.guardPickerBarEl.appendChild(state.guardCategorySelect);
        state.guardPickerBarEl.appendChild(state.guardBlockSearchInput);

        const guardPickerSection = makeEl(doc, "div", "CE-yanling-block-picker");
        guardPickerSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "2. 选择满足条件后执行的声明式动作步骤（严格禁止高级代码）"));
        guardPickerSection.appendChild(state.guardPickerBarEl);
        guardPickerSection.appendChild(state.guardBlockListEl);

        const guardStepsSection = makeEl(doc, "div", "CE-yanling-steps-section");
        guardStepsSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "3. 已添加的守护动作步骤"));
        guardStepsSection.appendChild(state.guardStepsWrapEl);

        const guardPreviewSection = makeEl(doc, "div", "CE-yanling-preview-section");
        guardPreviewSection.appendChild(makeEl(doc, "div", "CE-yanling-section-title", "4. 中文人话规则摘要实时预览"));
        guardPreviewSection.appendChild(state.guardSummaryPreviewEl);

        state.guardShellEl.appendChild(state.guardHeaderEl);
        state.guardShellEl.appendChild(
            makeEl(
                doc,
                "div",
                "CE-yanling-guard-policy-hint",
                "安全边界：自动守护仅支持声明式即时动作，禁止挂载高级代码言灵；单次过场每条至多执行一次以防死循环，沙盒试玩期间自动暂停。",
            ),
        );
        state.guardShellEl.appendChild(state.guardMetaEl);
        state.guardShellEl.appendChild(guardCondsSection);
        state.guardShellEl.appendChild(guardPickerSection);
        state.guardShellEl.appendChild(guardStepsSection);
        state.guardShellEl.appendChild(guardPreviewSection);
        state.guardShellEl.appendChild(state.guardErrorsEl);
        state.guardShellEl.appendChild(state.guardFooterEl);

        // Assemble toolbar & mine root
        const newBtn = makeButton(
            doc,
            "+ 新建动作言灵",
            "CE-yanling-btn CE-yanling-btn-primary dol-btn",
            { "data-action": "new-action" },
            () => openBuilderForNew(state),
        );
        const newWatcherBtn = makeButton(
            doc,
            "+ 新建状态监控",
            "CE-yanling-btn CE-yanling-btn-watcher dol-btn",
            { "data-action": "new-watcher" },
            () => openWatcherBuilderForNew(state),
        );
        const newGuardBtn = makeButton(
            doc,
            "+ 新建自动守护",
            "CE-yanling-btn CE-yanling-btn-guard dol-btn",
            { "data-action": "new-guard" },
            () => openGuardBuilderForNew(state),
        );
        state.mineToolbarEl.appendChild(newBtn);
        state.mineToolbarEl.appendChild(newWatcherBtn);
        state.mineToolbarEl.appendChild(newGuardBtn);
        state.mineToolbarEl.appendChild(state.listSearchInput);

        state.mineRootEl.appendChild(state.guardStatusEl);
        state.mineRootEl.appendChild(state.mineToolbarEl);
        state.mineRootEl.appendChild(state.mineHooksEl);
        state.mineRootEl.appendChild(state.builderWrapEl);
        state.mineRootEl.appendChild(state.cardsWrapEl);
        state.mineRootEl.appendChild(state.advancedEl);

        state.rootEl.appendChild(state.navEl);
        state.rootEl.appendChild(state.healthEl);
        state.rootEl.appendChild(state.migrationEl);
        state.rootEl.appendChild(state.feedbackEl);
        state.rootEl.appendChild(state.bodyEl);

        clearChildren(container);
        container.appendChild(state.rootEl);
        return state;
    }

    function openBuilderForNew(state) {
        state.builderOpen = true;
        state.builderMode = "action";
        state.editingId = null;
        state.draft = {
            name: "",
            description: "",
            pinned: false,
            steps: [],
        };
        state.builderErrors = [];
        state.nameInput.value = "";
        state.descInput.value = "";
        state.pinnedCheckbox.checked = false;
        renderBuilderSection(state);
    }

    function openBuilderForEdit(state, item) {
        if (!item) return;
        if (item.kind === "watcher") {
            openWatcherBuilderForEdit(state, item);
            return;
        }
        if (item.kind === "guard") {
            openGuardBuilderForEdit(state, item);
            return;
        }
        state.builderOpen = true;
        state.builderMode = "action";
        state.editingId = item.id;
        state.draft = {
            name: item.name || "",
            description: item.description || "",
            pinned: Boolean(item.pinned),
            steps: cloneSteps(item.steps),
        };
        state.builderErrors = [];
        state.nameInput.value = state.draft.name;
        state.descInput.value = state.draft.description;
        state.pinnedCheckbox.checked = state.draft.pinned;
        renderBuilderSection(state);
    }

    function openWatcherBuilderForNew(state) {
        const deps = resolveDeps(state.host);
        const defaultParams = deps.registry?.getDefaultMetricParams?.("pain") || {};
        state.builderOpen = true;
        state.builderMode = "watcher";
        state.editingId = null;
        state.watcherNameTouched = false;
        state.metricCategory = "all";
        state.metricQuery = "";
        state.metricSearchInput.value = "";
        state.watcherDraft = {
            name: "",
            description: "",
            pinned: true,
            metric: { metricId: "pain", params: defaultParams },
        };
        state.builderErrors = [];
        state.watcherNameInput.value = "";
        state.watcherDescInput.value = "";
        state.watcherPinnedCheckbox.checked = true;
        renderBuilderSection(state);
    }

    function openWatcherBuilderForEdit(state, item) {
        if (!item) return;
        const metricId = String(item.metric?.metricId || "pain");
        const params = item.metric?.params && typeof item.metric.params === "object"
            ? Object.assign({}, item.metric.params)
            : {};
        state.builderOpen = true;
        state.builderMode = "watcher";
        state.editingId = item.id;
        state.watcherNameTouched = true;
        state.watcherDraft = {
            name: item.name || "",
            description: item.description || "",
            pinned: Boolean(item.pinned),
            metric: { metricId, params },
        };
        state.builderErrors = [];
        state.watcherNameInput.value = state.watcherDraft.name;
        state.watcherDescInput.value = state.watcherDraft.description;
        state.watcherPinnedCheckbox.checked = state.watcherDraft.pinned;
        renderBuilderSection(state);
    }

    function openGuardBuilderForNew(state) {
        state.builderOpen = true;
        state.builderMode = "guard";
        state.editingId = null;
        state.guardBlockCategory = "all";
        state.guardBlockQuery = "";
        state.guardBlockSearchInput.value = "";
        state.guardDraft = {
            name: "",
            description: "",
            trigger: "passage",
            logic: "and",
            enabled: true,
            conditions: [{ metricId: "pain", params: {}, op: ">=", value: 50 }],
            steps: [],
        };
        state.builderErrors = [];
        state.guardNameInput.value = "";
        state.guardDescInput.value = "";
        state.guardTriggerSelect.value = "passage";
        state.guardLogicSelect.value = "and";
        state.guardEnabledCheckbox.checked = true;
        renderBuilderSection(state);
    }

    function openGuardBuilderForEdit(state, item) {
        if (!item) return;
        const clonedConds = cloneConditions(item.conditions);
        state.builderOpen = true;
        state.builderMode = "guard";
        state.editingId = item.id;
        state.guardBlockCategory = "all";
        state.guardBlockQuery = "";
        state.guardBlockSearchInput.value = "";
        state.guardDraft = {
            name: item.name || "",
            description: item.description || "",
            trigger: item.trigger === "day" ? "day" : "passage",
            logic: item.logic === "or" ? "or" : "and",
            enabled: item.enabled !== false,
            conditions: clonedConds.length > 0 ? clonedConds : [{ metricId: "pain", params: {}, op: ">=", value: 50 }],
            steps: cloneSteps(item.steps),
        };
        state.builderErrors = [];
        state.guardNameInput.value = state.guardDraft.name;
        state.guardDescInput.value = state.guardDraft.description;
        state.guardTriggerSelect.value = state.guardDraft.trigger;
        state.guardLogicSelect.value = state.guardDraft.logic;
        state.guardEnabledCheckbox.checked = state.guardDraft.enabled;
        renderBuilderSection(state);
    }

    function closeBuilder(state) {
        state.builderOpen = false;
        state.editingId = null;
        state.builderErrors = [];
        renderBuilderSection(state);
    }

    function renderNav(state) {
        const deps = resolveDeps(state.host);
        const { doc, store } = deps;
        clearChildren(state.navEl);
        for (const view of MAIN_PANEL_VIEWS) {
            const isActive = state.activeView === view.id;
            const cls = isActive ? "CE-yanling-nav-btn active dol-btn" : "CE-yanling-nav-btn dol-btn";
            const btn = makeButton(
                doc,
                view.title,
                cls,
                { "data-view": view.id },
                () => {
                    state.activeView = view.id;
                    store?.setPrefs?.({ activeView: view.id });
                    renderNav(state);
                    renderActiveView(state);
                },
            );
            state.navEl.appendChild(btn);
        }
    }

    function renderHealthNotice(state) {
        const deps = resolveDeps(state.host);
        const { doc, store } = deps;
        clearChildren(state.healthEl);
        const status = store?.getStatus?.();
        if (!status) return;
        if (status.storageMode === "memory-fallback") {
            const notice = makeEl(
                doc,
                "div",
                "CE-yanling-notice CE-yanling-notice-warn",
                "浏览器本地存储受限，当前言灵暂以内存模式运行（刷新页面后可能重置）。",
            );
            state.healthEl.appendChild(notice);
        } else if (status.recoveredFromCorruption) {
            const notice = makeEl(
                doc,
                "div",
                "CE-yanling-notice CE-yanling-notice-warn",
                status.lastError || "检测到本地言灵存储数据异常，已自动容错恢复。",
            );
            state.healthEl.appendChild(notice);
        }
    }

    function renderFeedbackBar(state) {
        const deps = resolveDeps(state.host);
        const { doc, runtime } = deps;
        clearChildren(state.feedbackEl);

        if (state.pendingConfirm) {
            const pending = state.pendingConfirm;
            const confirmBox = makeEl(doc, "div", "CE-yanling-confirm-banner");
            confirmBox.setAttribute("data-role", "scene-jump-confirm");
            if (pending.confirmReason) confirmBox.setAttribute("data-confirm-reason", pending.confirmReason);
            confirmBox.appendChild(
                makeEl(
                    doc,
                    "div",
                    "CE-yanling-confirm-text",
                    pending.confirmMessage || "当前处于高风险状态，触发场景跳转将无法单步撤销，是否继续？",
                ),
            );
            const btnRow = makeEl(doc, "div", "CE-yanling-confirm-actions");
            btnRow.appendChild(
                makeButton(
                    doc,
                    "确认触发场景",
                    "CE-yanling-btn CE-yanling-btn-danger dol-btn small",
                    { "data-action": "confirm-scene-jump" },
                    () => {
                        const actionToRun = state.pendingConfirm;
                        state.pendingConfirm = null;
                        if (actionToRun && typeof actionToRun.onConfirm === "function") {
                            actionToRun.onConfirm();
                        }
                    },
                ),
            );
            btnRow.appendChild(
                makeButton(
                    doc,
                    "取消",
                    "CE-yanling-btn dol-btn small",
                    { "data-action": "cancel-scene-jump" },
                    () => {
                        const cancelledName = state.pendingConfirm?.itemName || "场景跳转";
                        state.pendingConfirm = null;
                        state.feedback = {
                            ok: false,
                            cancelled: true,
                            executionKind: "scene-jump",
                            summary: `已取消触发「${cancelledName}」`,
                        };
                        renderFeedbackBar(state);
                    },
                ),
            );
            confirmBox.appendChild(btnRow);
            state.feedbackEl.appendChild(confirmBox);
        }

        const res = state.feedback || runtime?.getLastResult?.();
        if (!res) return;

        const boxCls = res.ok === false
            ? "CE-yanling-feedback CE-yanling-feedback-error"
            : (res.executionKind === "scene-jump"
                ? "CE-yanling-feedback CE-yanling-feedback-jump"
                : "CE-yanling-feedback CE-yanling-feedback-ok");
        const box = makeEl(doc, "div", boxCls);
        box.appendChild(makeEl(doc, "span", "CE-yanling-feedback-text", res.summary || ""));

        if (runtime?.canUndo?.()) {
            const undoBtn = makeButton(
                doc,
                "撤销上次言灵",
                "CE-yanling-btn CE-yanling-btn-undo dol-btn small",
                { "data-action": "undo" },
                () => {
                    const undoRes = runtime.undoLastAction(state.host);
                    state.feedback = undoRes;
                    renderFeedbackBar(state);
                    renderCardsList(state);
                    if (state.builderOpen && state.builderMode === "watcher") renderWatcherPreview(state);
                    refreshSidebars(state.host);
                },
            );
            box.appendChild(undoBtn);
        }
        state.feedbackEl.appendChild(box);
    }

    function syncCategorySelectOptions(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.categorySelect);
        const allOpt = makeEl(doc, "option", "", "全部常用分类");
        allOpt.value = "all";
        state.categorySelect.appendChild(allOpt);
        const cats = registry?.getActionCategories?.() || [];
        const validIds = new Set(["all"]);
        for (const cat of cats) {
            const opt = makeEl(doc, "option", "", cat.title);
            opt.value = cat.id;
            validIds.add(cat.id);
            state.categorySelect.appendChild(opt);
        }
        if (!validIds.has(state.builderCategory)) {
            state.builderCategory = "all";
        }
        state.categorySelect.value = state.builderCategory;
    }

    function renderBlockPickerList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.blockListEl);
        if (!registry) {
            state.blockListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "积木注册表未就绪"));
            return;
        }
        const trimmedQuery = String(state.blockQuery || "").trim();
        let blocks = registry.searchActionBlocks(state.blockQuery, { categoryId: state.builderCategory });
        if (state.builderCategory === "all" && !trimmedQuery) {
            blocks = blocks.filter(b => b.category !== "deep_primitives");
        }
        if (blocks.length === 0) {
            state.blockListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "未匹配到符合关键词的动作积木"));
            return;
        }
        const catTitleById = new Map((registry.getActionCategories() || []).map(c => [c.id, c.title]));
        for (const block of blocks) {
            const row = makeEl(doc, "div", "CE-yanling-block-item");
            const info = makeEl(doc, "div", "CE-yanling-block-info");

            const titleLine = makeEl(doc, "div", "CE-yanling-block-title-row");
            titleLine.appendChild(makeEl(doc, "span", "CE-yanling-block-title", block.title));
            const catBadge = makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-cat", catTitleById.get(block.category) || block.category);
            titleLine.appendChild(catBadge);
            const execBadge = makeEl(
                doc,
                "span",
                block.executionKind === "scene-jump"
                    ? "CE-yanling-badge CE-yanling-badge-scene-jump"
                    : "CE-yanling-badge CE-yanling-badge-instant",
                block.executionKind === "scene-jump" ? "触发场景" : "即时生效",
            );
            titleLine.appendChild(execBadge);
            info.appendChild(titleLine);

            if (block.description) {
                info.appendChild(makeEl(doc, "div", "CE-yanling-block-desc", block.description));
            }
            row.appendChild(info);

            const addBtn = makeButton(
                doc,
                "+ 添加步骤",
                "CE-yanling-btn dol-btn small",
                { "data-action": "add-step", "data-block-id": block.id },
                () => {
                    const defaultParams = registry.getDefaultParams ? registry.getDefaultParams(block.id) : {};
                    state.draft.steps.push({ blockId: block.id, params: defaultParams });
                    state.builderErrors = [];
                    renderStepsList(state);
                    renderSummaryPreview(state);
                    renderBuilderErrors(state);
                },
            );
            row.appendChild(addBtn);
            state.blockListEl.appendChild(row);
        }
    }

    const EVENT_TRIGGER_KIND_LABELS = Object.freeze({
        "pool-pin": "池内点播",
        passage: "直达场景",
        widget: "组件触发",
        chain: "连环剧情",
    });

    function renderEventEntryControl(doc, paramDef, step, onUpdated, deps) {
        const host = deps?.host;
        const registry = deps?.registry;
        const wrap = makeEl(doc, "div", "CE-yanling-param-field CE-yanling-event-picker");
        wrap.appendChild(makeEl(doc, "span", "CE-yanling-param-label", paramDef.label));

        const currentVal = step.params[paramDef.key] !== undefined ? String(step.params[paramDef.key] || "") : "";
        const selectedHint = makeEl(
            doc,
            "div",
            "CE-yanling-event-picker-selected",
            currentVal ? `当前已选：${step.params.label || currentVal}` : "尚未选择剧情事件入口",
        );
        wrap.appendChild(selectedHint);

        const directInput = makeEl(doc, "input", "CE-yanling-input");
        directInput.type = "text";
        directInput.placeholder = paramDef.placeholder || "输入或通过下方搜索选择 eventId";
        directInput.value = currentVal;
        directInput.setAttribute("data-param-key", paramDef.key);
        bindEvent(directInput, "input", e => {
            const val = String(e?.target?.value ?? directInput.value ?? "").trim();
            step.params[paramDef.key] = val;
            selectedHint.textContent = val ? `当前已选：${step.params.label || val}` : "尚未选择剧情事件入口";
            onUpdated();
        });
        wrap.appendChild(directInput);

        const hasCatalog = Boolean(Array.isArray(host?.setup?.CEStoryCatalog?.EVENTS) && host.setup.CEStoryCatalog.EVENTS.length > 0);
        if (!hasCatalog || typeof registry?.searchStoryEventEntries !== "function") {
            wrap.appendChild(
                makeEl(
                    doc,
                    "div",
                    "CE-yanling-event-picker-hint",
                    "剧情事件启动器目录未挂载，可直接填写事件入口 ID；启动器就绪后将自动提供全目录中文搜索。",
                ),
            );
            return wrap;
        }

        const searchInput = makeEl(doc, "input", "CE-yanling-search CE-yanling-event-picker-search");
        searchInput.type = "text";
        searchInput.placeholder = "搜索剧情事件启动器目录（中文名、角色名、池内点播或 eventId）";
        searchInput.setAttribute("data-role", "event-entry-search");
        const resultsEl = makeEl(doc, "div", "CE-yanling-event-picker-results");
        let composing = false;

        const renderMatches = queryText => {
            clearChildren(resultsEl);
            const matches = registry.searchStoryEventEntries(host, queryText, { limit: 8 });
            if (matches.length === 0) {
                resultsEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "未找到匹配的剧情事件入口"));
                return;
            }
            for (const ev of matches) {
                const row = makeEl(doc, "div", "CE-yanling-event-picker-row");
                const info = makeEl(doc, "div", "CE-yanling-event-picker-info");
                const title = ev.titleZhCN || ev.title || ev.eventId;
                info.appendChild(makeEl(doc, "span", "CE-yanling-event-picker-title", title));
                const trigKind = ev.trigger?.kind || "passage";
                info.appendChild(
                    makeEl(
                        doc,
                        "span",
                        "CE-yanling-badge CE-yanling-badge-cat",
                        EVENT_TRIGGER_KIND_LABELS[trigKind] || trigKind,
                    ),
                );
                row.appendChild(info);
                row.appendChild(
                    makeButton(
                        doc,
                        step.params[paramDef.key] === ev.eventId ? "已选" : "选择",
                        step.params[paramDef.key] === ev.eventId
                            ? "CE-yanling-btn CE-yanling-btn-primary dol-btn tiny"
                            : "CE-yanling-btn dol-btn tiny",
                        { "data-action": "pick-event-entry", "data-event-id": ev.eventId },
                        () => {
                            step.params[paramDef.key] = ev.eventId;
                            step.params.label = title;
                            directInput.value = ev.eventId;
                            selectedHint.textContent = `当前已选：${title}`;
                            renderMatches(searchInput.value);
                            onUpdated();
                        },
                    ),
                );
                resultsEl.appendChild(row);
            }
        };

        bindEvent(searchInput, "compositionstart", () => { composing = true; });
        bindEvent(searchInput, "compositionend", e => {
            composing = false;
            renderMatches(String(e?.target?.value ?? searchInput.value ?? ""));
        });
        bindEvent(searchInput, "input", e => {
            if (!composing) renderMatches(String(e?.target?.value ?? searchInput.value ?? ""));
        });

        wrap.appendChild(searchInput);
        wrap.appendChild(resultsEl);
        renderMatches(currentVal ? "" : "");
        return wrap;
    }

    function renderParamControl(doc, paramDef, step, onUpdated, deps) {
        if (paramDef.type === "event_entry") {
            return renderEventEntryControl(doc, paramDef, step, onUpdated, deps);
        }

        const wrap = makeEl(doc, "label", "CE-yanling-param-field");
        wrap.appendChild(makeEl(doc, "span", "CE-yanling-param-label", paramDef.label));

        const currentVal = step.params[paramDef.key] !== undefined ? step.params[paramDef.key] : paramDef.default;

        if (paramDef.type === "select") {
            const sel = makeEl(doc, "select", "CE-yanling-select");
            sel.setAttribute("data-param-key", paramDef.key);
            const opts = Array.isArray(paramDef.options) ? paramDef.options : [];
            for (const optDef of opts) {
                const opt = makeEl(doc, "option", "", typeof optDef === "object" ? optDef.label : String(optDef));
                opt.value = typeof optDef === "object" ? String(optDef.value) : String(optDef);
                sel.appendChild(opt);
            }
            sel.value = currentVal !== undefined ? String(currentVal) : "";
            bindEvent(sel, "change", e => {
                step.params[paramDef.key] = String(e?.target?.value ?? sel.value ?? "");
                onUpdated();
            });
            wrap.appendChild(sel);
        } else if (paramDef.type === "boolean") {
            const cb = makeEl(doc, "input", "CE-yanling-checkbox");
            cb.type = "checkbox";
            cb.checked = Boolean(currentVal);
            cb.setAttribute("data-param-key", paramDef.key);
            bindEvent(cb, "change", e => {
                step.params[paramDef.key] = Boolean(e?.target?.checked ?? cb.checked);
                onUpdated();
            });
            wrap.appendChild(cb);
        } else if (paramDef.type === "number") {
            const inp = makeEl(doc, "input", "CE-yanling-number-input");
            inp.type = "number";
            if (paramDef.min !== undefined) inp.setAttribute("min", String(paramDef.min));
            if (paramDef.max !== undefined) inp.setAttribute("max", String(paramDef.max));
            if (paramDef.step !== undefined) inp.setAttribute("step", String(paramDef.step));
            inp.value = currentVal !== undefined ? String(currentVal) : "0";
            inp.setAttribute("data-param-key", paramDef.key);
            const syncNumber = e => {
                const raw = String(e?.target?.value ?? inp.value ?? "").trim();
                if (!raw) return;
                const num = Number(raw);
                if (Number.isFinite(num)) {
                    step.params[paramDef.key] = num;
                    onUpdated();
                }
            };
            bindEvent(inp, "input", syncNumber);
            bindEvent(inp, "change", syncNumber);
            wrap.appendChild(inp);
        } else if (paramDef.type === "json") {
            const inp = makeEl(doc, "input", "CE-yanling-input");
            inp.type = "text";
            inp.value = currentVal === undefined
                ? ""
                : (typeof currentVal === "string" ? currentVal : JSON.stringify(currentVal));
            inp.setAttribute("data-param-key", paramDef.key);
            const syncJson = e => {
                const raw = String(e?.target?.value ?? inp.value ?? "");
                const trimmed = raw.trim();
                if (!trimmed) {
                    if (paramDef.key === "value" || paramDef.key === "item") step.params[paramDef.key] = "";
                    else delete step.params[paramDef.key];
                    onUpdated();
                    return;
                }
                try {
                    step.params[paramDef.key] = JSON.parse(trimmed);
                    onUpdated();
                } catch (_) {
                    if (paramDef.key === "value" || paramDef.key === "item") {
                        step.params[paramDef.key] = raw;
                        onUpdated();
                    }
                }
            };
            bindEvent(inp, "input", syncJson);
            bindEvent(inp, "change", syncJson);
            wrap.appendChild(inp);
        } else {
            const inp = makeEl(doc, "input", "CE-yanling-input");
            inp.type = "text";
            if (paramDef.placeholder) inp.placeholder = paramDef.placeholder;
            inp.value = currentVal !== undefined ? String(currentVal) : "";
            inp.setAttribute("data-param-key", paramDef.key);
            bindEvent(inp, "input", e => {
                step.params[paramDef.key] = String(e?.target?.value ?? inp.value ?? "");
                onUpdated();
            });
            wrap.appendChild(inp);
        }

        return wrap;
    }

    function renderStepsList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.stepsWrapEl);

        if (state.draft.steps.length === 0) {
            state.stepsWrapEl.appendChild(
                makeEl(doc, "div", "CE-yanling-empty", "尚未添加动作步骤，请在上方积木库中点击「+ 添加步骤」。"),
            );
            return;
        }

        state.draft.steps.forEach((step, idx) => {
            const block = registry?.getActionBlock?.(step.blockId);
            const row = makeEl(doc, "div", "CE-yanling-step-card");
            row.setAttribute("data-step-index", String(idx));

            const head = makeEl(doc, "div", "CE-yanling-step-head");
            head.appendChild(makeEl(doc, "span", "CE-yanling-step-index", `步骤 ${idx + 1}`));
            head.appendChild(makeEl(doc, "span", "CE-yanling-step-title", block?.title || step.blockId));

            const controls = makeEl(doc, "div", "CE-yanling-step-controls");
            const upBtn = makeButton(doc, "上移", "CE-yanling-btn dol-btn tiny", { "data-action": "step-up" }, () => {
                if (idx <= 0) return;
                const tmp = state.draft.steps[idx - 1];
                state.draft.steps[idx - 1] = state.draft.steps[idx];
                state.draft.steps[idx] = tmp;
                renderStepsList(state);
                renderSummaryPreview(state);
            });
            upBtn.disabled = idx === 0;

            const downBtn = makeButton(doc, "下移", "CE-yanling-btn dol-btn tiny", { "data-action": "step-down" }, () => {
                if (idx >= state.draft.steps.length - 1) return;
                const tmp = state.draft.steps[idx + 1];
                state.draft.steps[idx + 1] = state.draft.steps[idx];
                state.draft.steps[idx] = tmp;
                renderStepsList(state);
                renderSummaryPreview(state);
            });
            downBtn.disabled = idx === state.draft.steps.length - 1;

            const delBtn = makeButton(doc, "移除", "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny", { "data-action": "step-remove" }, () => {
                state.draft.steps.splice(idx, 1);
                renderStepsList(state);
                renderSummaryPreview(state);
            });

            controls.appendChild(upBtn);
            controls.appendChild(downBtn);
            controls.appendChild(delBtn);
            head.appendChild(controls);
            row.appendChild(head);

            if (block && Array.isArray(block.params) && block.params.length > 0) {
                const paramsRow = makeEl(doc, "div", "CE-yanling-step-params");
                for (const paramDef of block.params) {
                    paramsRow.appendChild(renderParamControl(doc, paramDef, step, () => renderSummaryPreview(state), deps));
                }
                row.appendChild(paramsRow);
            }

            state.stepsWrapEl.appendChild(row);
        });
    }

    function renderSummaryPreview(state) {
        const deps = resolveDeps(state.host);
        const { doc, schema, registry } = deps;
        clearChildren(state.summaryPreviewEl);

        const draftItem = {
            kind: "action",
            name: state.draft.name,
            steps: state.draft.steps,
        };
        const isJump = schema?.isSceneJump?.(draftItem, registry) === true;
        const badge = makeEl(
            doc,
            "span",
            isJump ? "CE-yanling-badge CE-yanling-badge-scene-jump" : "CE-yanling-badge CE-yanling-badge-instant",
            isJump ? "触发场景" : "即时生效",
        );
        badge.setAttribute("data-badge", isJump ? "scene-jump" : "instant");
        const text = schema?.summarizeYanling
            ? schema.summarizeYanling(draftItem, registry)
            : state.draft.steps.map(s => registry?.summarizeStep?.(s) || s.blockId).join(" → ");

        state.summaryPreviewEl.appendChild(badge);
        state.summaryPreviewEl.appendChild(makeEl(doc, "span", "CE-yanling-summary-text", text || "尚未添加动作步骤"));
    }

    function renderBuilderErrors(state) {
        const deps = resolveDeps(state.host);
        const { doc } = deps;
        clearChildren(state.builderErrorsEl);
        if (!state.builderErrors || state.builderErrors.length === 0) return;
        for (const err of state.builderErrors) {
            state.builderErrorsEl.appendChild(makeEl(doc, "div", "CE-yanling-error-item", err));
        }
    }

    function saveDraft(state) {
        const deps = resolveDeps(state.host);
        const { store } = deps;
        if (!store) return;

        const payload = {
            name: state.draft.name,
            description: state.draft.description,
            kind: "action",
            pinned: state.draft.pinned,
            steps: cloneSteps(state.draft.steps),
        };
        const res = state.editingId
            ? store.update(state.editingId, payload)
            : store.create(payload);

        if (!res.ok) {
            state.builderErrors = Array.isArray(res.errors) && res.errors.length > 0 ? res.errors : ["保存失败，请检查表单"];
            renderBuilderErrors(state);
            return;
        }

        state.feedback = {
            ok: true,
            executionKind: "instant",
            summary: state.editingId ? `已保存修改：「${res.item.name}」` : `已新建动作言灵：「${res.item.name}」`,
        };
        closeBuilder(state);
        renderFeedbackBar(state);
        renderCardsList(state);
        refreshSidebars(state.host);
    }

    function syncMetricCategoryOptions(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.metricCategorySelect);
        const allOpt = makeEl(doc, "option", "", "全部指标分类");
        allOpt.value = "all";
        state.metricCategorySelect.appendChild(allOpt);
        const cats = registry?.getMetricCategories?.() || [];
        for (const cat of cats) {
            const opt = makeEl(doc, "option", "", cat.title);
            opt.value = cat.id;
            state.metricCategorySelect.appendChild(opt);
        }
        state.metricCategorySelect.value = state.metricCategory;
    }

    function applySmartSearchParamMatch(metricDef, params, query) {
        const q = String(query || "").trim().toLowerCase();
        if (!q || !metricDef || !Array.isArray(metricDef.params)) return params;
        const next = Object.assign({}, params);
        for (const pDef of metricDef.params) {
            if (pDef.type !== "select" || !Array.isArray(pDef.options)) continue;
            const matched = pDef.options.find(opt => {
                const hay = (typeof opt === "object" ? `${opt.label} ${opt.value}` : String(opt)).toLowerCase();
                return hay.includes(q);
            });
            if (matched) {
                next[pDef.key] = typeof matched === "object" ? matched.value : matched;
            }
        }
        return next;
    }

    function selectMetricInDraft(state, metricId) {
        const deps = resolveDeps(state.host);
        const { registry } = deps;
        const def = registry?.getMetric?.(metricId);
        const defaults = registry?.getDefaultMetricParams?.(metricId) || {};
        const params = applySmartSearchParamMatch(def, defaults, state.metricQuery);
        state.watcherDraft.metric = { metricId, params };
        state.builderErrors = [];
        if (!state.watcherNameTouched && registry?.summarizeMetric) {
            const suggested = registry.summarizeMetric(state.watcherDraft.metric);
            if (suggested && metricId !== "custom_path") {
                state.watcherDraft.name = suggested;
                state.watcherNameInput.value = suggested;
            }
        }
        renderMetricPickerList(state);
        renderWatcherParams(state);
        renderWatcherPreview(state);
        renderWatcherErrors(state);
    }

    function renderMetricPickerList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.metricListEl);
        if (!registry || typeof registry.searchMetrics !== "function") {
            state.metricListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "共享可读指标库未就绪"));
            return;
        }
        const metrics = registry.searchMetrics(state.metricQuery, { categoryId: state.metricCategory });
        if (metrics.length === 0) {
            state.metricListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "未匹配到符合关键词的监控指标"));
            return;
        }
        const catTitleById = new Map((registry.getMetricCategories?.() || []).map(c => [c.id, c.title]));
        const selectedId = state.watcherDraft.metric?.metricId || "";

        for (const metric of metrics) {
            const isSelected = metric.id === selectedId;
            const row = makeEl(
                doc,
                "div",
                isSelected ? "CE-yanling-block-item CE-yanling-watcher-metric-selected" : "CE-yanling-block-item",
            );
            const info = makeEl(doc, "div", "CE-yanling-block-info");

            const titleLine = makeEl(doc, "div", "CE-yanling-block-title-row");
            titleLine.appendChild(makeEl(doc, "span", "CE-yanling-block-title", metric.label));
            titleLine.appendChild(
                makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-cat", catTitleById.get(metric.category) || metric.category),
            );
            if (metric.id !== "custom_path") {
                const sampleParams = isSelected
                    ? state.watcherDraft.metric.params
                    : (registry.getDefaultMetricParams?.(metric.id) || {});
                const sample = registry.readMetric?.({ metricId: metric.id, params: sampleParams }, state.host);
                if (sample) {
                    titleLine.appendChild(
                        makeEl(
                            doc,
                            "span",
                            sample.missing
                                ? "CE-yanling-watcher-chip CE-yanling-watcher-value-missing"
                                : "CE-yanling-watcher-chip",
                            sample.display,
                        ),
                    );
                }
            }
            info.appendChild(titleLine);

            if (metric.description) {
                info.appendChild(makeEl(doc, "div", "CE-yanling-block-desc", metric.description));
            }
            row.appendChild(info);

            const pickBtn = makeButton(
                doc,
                isSelected ? "已选择" : "选择指标",
                isSelected ? "CE-yanling-btn CE-yanling-btn-primary dol-btn small" : "CE-yanling-btn dol-btn small",
                { "data-action": "select-metric", "data-metric-id": metric.id },
                () => selectMetricInDraft(state, metric.id),
            );
            row.appendChild(pickBtn);
            state.metricListEl.appendChild(row);
        }
    }

    function renderMetricParamControl(doc, paramDef, metricRef, onUpdated) {
        const wrap = makeEl(doc, "label", "CE-yanling-param-field");
        wrap.appendChild(makeEl(doc, "span", "CE-yanling-param-label", paramDef.label));

        const currentVal = metricRef.params[paramDef.key] !== undefined ? metricRef.params[paramDef.key] : paramDef.default;

        if (paramDef.type === "select") {
            const sel = makeEl(doc, "select", "CE-yanling-select");
            sel.setAttribute("data-metric-param-key", paramDef.key);
            const opts = Array.isArray(paramDef.options) ? paramDef.options : [];
            for (const optDef of opts) {
                const opt = makeEl(doc, "option", "", typeof optDef === "object" ? optDef.label : String(optDef));
                opt.value = typeof optDef === "object" ? String(optDef.value) : String(optDef);
                sel.appendChild(opt);
            }
            sel.value = currentVal !== undefined ? String(currentVal) : "";
            bindEvent(sel, "change", e => {
                metricRef.params[paramDef.key] = String(e?.target?.value ?? sel.value ?? "");
                onUpdated();
            });
            wrap.appendChild(sel);
        } else if (paramDef.type === "boolean") {
            const cb = makeEl(doc, "input", "CE-yanling-checkbox");
            cb.type = "checkbox";
            cb.checked = Boolean(currentVal);
            cb.setAttribute("data-metric-param-key", paramDef.key);
            bindEvent(cb, "change", e => {
                metricRef.params[paramDef.key] = Boolean(e?.target?.checked ?? cb.checked);
                onUpdated();
            });
            wrap.appendChild(cb);
        } else if (paramDef.type === "number") {
            const inp = makeEl(doc, "input", "CE-yanling-number-input");
            inp.type = "number";
            inp.value = currentVal !== undefined ? String(currentVal) : "0";
            inp.setAttribute("data-metric-param-key", paramDef.key);
            const syncNum = e => {
                const raw = String(e?.target?.value ?? inp.value ?? "").trim();
                if (!raw) return;
                const num = Number(raw);
                if (Number.isFinite(num)) {
                    metricRef.params[paramDef.key] = num;
                    onUpdated();
                }
            };
            bindEvent(inp, "input", syncNum);
            bindEvent(inp, "change", syncNum);
            wrap.appendChild(inp);
        } else {
            const inp = makeEl(doc, "input", "CE-yanling-input");
            inp.type = "text";
            if (paramDef.placeholder) inp.placeholder = paramDef.placeholder;
            inp.value = currentVal !== undefined ? String(currentVal) : "";
            inp.setAttribute("data-metric-param-key", paramDef.key);
            bindEvent(inp, "input", e => {
                metricRef.params[paramDef.key] = String(e?.target?.value ?? inp.value ?? "");
                onUpdated();
            });
            wrap.appendChild(inp);
        }
        return wrap;
    }

    function renderWatcherParams(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.watcherParamsEl);

        const metricRef = state.watcherDraft.metric;
        const def = registry?.getMetric?.(metricRef?.metricId);
        if (!def) {
            state.watcherParamsEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "请先在上方选择一个监控指标。"));
            return;
        }
        if (!Array.isArray(def.params) || def.params.length === 0) {
            state.watcherParamsEl.appendChild(
                makeEl(doc, "div", "CE-yanling-watcher-no-params", `已选指标「${def.label}」无需额外参数，可直接保存。`),
            );
            return;
        }

        const paramsRow = makeEl(doc, "div", "CE-yanling-step-params");
        for (const pDef of def.params) {
            paramsRow.appendChild(
                renderMetricParamControl(doc, pDef, metricRef, () => {
                    state.builderErrors = [];
                    if (!state.watcherNameTouched && metricRef.metricId !== "custom_path" && registry?.summarizeMetric) {
                        const suggested = registry.summarizeMetric(metricRef);
                        if (suggested) {
                            state.watcherDraft.name = suggested;
                            state.watcherNameInput.value = suggested;
                        }
                    }
                    renderWatcherPreview(state);
                    renderWatcherErrors(state);
                }),
            );
        }
        state.watcherParamsEl.appendChild(paramsRow);
    }

    function renderWatcherPreview(state) {
        const deps = resolveDeps(state.host);
        const { doc, schema, registry } = deps;
        clearChildren(state.watcherPreviewEl);

        const draftItem = {
            kind: "watcher",
            name: state.watcherDraft.name,
            metric: state.watcherDraft.metric,
        };
        const summary = schema?.summarizeYanling?.(draftItem, registry)
            || `实时监控：${registry?.summarizeMetric?.(state.watcherDraft.metric) || "未选择指标"}`;
        const reading = registry?.readMetric?.(state.watcherDraft.metric, state.host) || {
            ok: false,
            missing: true,
            value: undefined,
            display: "—",
        };

        const summaryLine = makeEl(doc, "div", "CE-yanling-watcher-preview-line");
        summaryLine.appendChild(makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-kind-watcher", "状态监控"));
        summaryLine.appendChild(makeEl(doc, "span", "CE-yanling-summary-text", summary));
        state.watcherPreviewEl.appendChild(summaryLine);

        const valLine = makeEl(doc, "div", "CE-yanling-watcher-preview-reading");
        valLine.appendChild(makeEl(doc, "span", "CE-yanling-watcher-preview-label", "当前实时读数："));
        valLine.appendChild(
            makeEl(
                doc,
                "span",
                reading.missing
                    ? "CE-yanling-watcher-live-value CE-yanling-watcher-value-missing"
                    : "CE-yanling-watcher-live-value",
                reading.display,
            ),
        );
        if (reading.ok === false && reading.error) {
            valLine.appendChild(makeEl(doc, "span", "CE-yanling-watcher-preview-hint CE-yanling-error-item", `（${reading.error}）`));
        } else if (reading.missing) {
            valLine.appendChild(makeEl(doc, "span", "CE-yanling-watcher-preview-hint", "（目标变量尚未初始化或当前场景不可用，将安全显示占位符）"));
        }
        valLine.appendChild(
            makeButton(
                doc,
                "刷新预览",
                "CE-yanling-btn dol-btn tiny",
                { "data-action": "refresh-watcher-preview" },
                () => renderWatcherPreview(state),
            ),
        );
        state.watcherPreviewEl.appendChild(valLine);
    }

    function renderWatcherErrors(state) {
        const deps = resolveDeps(state.host);
        const { doc } = deps;
        clearChildren(state.watcherErrorsEl);
        if (!state.builderErrors || state.builderErrors.length === 0) return;
        for (const err of state.builderErrors) {
            state.watcherErrorsEl.appendChild(makeEl(doc, "div", "CE-yanling-error-item", err));
        }
    }

    function saveWatcherDraft(state) {
        const deps = resolveDeps(state.host);
        const { store } = deps;
        if (!store) return;

        const payload = {
            name: state.watcherDraft.name,
            description: state.watcherDraft.description,
            kind: "watcher",
            pinned: state.watcherDraft.pinned,
            metric: {
                metricId: String(state.watcherDraft.metric?.metricId || ""),
                params: Object.assign({}, state.watcherDraft.metric?.params || {}),
            },
        };
        const res = state.editingId
            ? store.update(state.editingId, payload)
            : store.create(payload);

        if (!res.ok) {
            state.builderErrors = Array.isArray(res.errors) && res.errors.length > 0 ? res.errors : ["保存失败，请检查监控配置"];
            renderWatcherErrors(state);
            return;
        }

        state.feedback = {
            ok: true,
            executionKind: "instant",
            summary: state.editingId ? `已保存状态监控修改：「${res.item.name}」` : `已新建状态监控：「${res.item.name}」`,
        };
        closeBuilder(state);
        renderFeedbackBar(state);
        renderCardsList(state);
        refreshSidebars(state.host);
    }

    function renderGuardStatusBar(state) {
        const deps = resolveDeps(state.host);
        const { doc, store } = deps;
        clearChildren(state.guardStatusEl);

        const status = computeGuardStatus(deps);
        const bar = makeEl(
            doc,
            "div",
            `CE-yanling-guard-status-bar CE-yanling-guard-status-${status.state}`,
        );
        bar.setAttribute("data-role", "guard-status-capsule");
        bar.setAttribute("data-guard-state", status.state);

        let statusText = "";
        if (status.state === "sandbox_paused") {
            statusText = status.total > 0
                ? `自动守护：沙盒试玩中已自动暂停（已启用 ${status.enabled}/${status.total} 条，退出沙盒后自动恢复）`
                : "自动守护：沙盒试玩中已自动暂停";
        } else if (status.state === "global_paused") {
            statusText = status.total > 0
                ? `自动守护：已全局暂停（已启用 ${status.enabled}/${status.total} 条）`
                : "自动守护：已全局暂停";
        } else if (status.state === "active") {
            statusText = `自动守护：运行中 (${status.active}/${status.total})`;
        } else {
            statusText = status.total > 0
                ? `自动守护：待机中 (0/${status.total})`
                : "自动守护：未配置 (0/0)";
        }

        const left = makeEl(doc, "div", "CE-yanling-guard-status-info");
        left.appendChild(makeEl(doc, "span", "CE-yanling-guard-status-text", statusText));
        bar.appendChild(left);

        const controls = makeEl(doc, "div", "CE-yanling-guard-status-actions");
        controls.appendChild(
            makeButton(
                doc,
                status.globalPaused ? "恢复全部守护" : "暂停全部守护",
                status.globalPaused
                    ? "CE-yanling-btn CE-yanling-btn-guard dol-btn small"
                    : "CE-yanling-btn dol-btn small",
                { "data-action": "toggle-global-guard-pause" },
                () => {
                    if (!store || typeof store.setGlobalGuardPaused !== "function") return;
                    const nextPaused = !store.isGlobalGuardPaused();
                    store.setGlobalGuardPaused(nextPaused);
                    state.feedback = {
                        ok: true,
                        executionKind: "instant",
                        summary: nextPaused ? "已全局暂停全部自动守护" : "已恢复自动守护运行",
                    };
                    renderGuardStatusBar(state);
                    renderFeedbackBar(state);
                    renderCardsList(state);
                    refreshSidebars(state.host);
                },
            ),
        );
        bar.appendChild(controls);
        state.guardStatusEl.appendChild(bar);
    }

    function renderGuardConditionsList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.guardConditionsWrapEl);

        const metrics = registry?.getMetrics?.() || [];
        const catTitleById = new Map((registry?.getMetricCategories?.() || []).map(c => [c.id, c.title]));

        if (state.guardDraft.conditions.length === 0) {
            state.guardConditionsWrapEl.appendChild(
                makeEl(doc, "div", "CE-yanling-empty", "尚未添加条件，请点击「+ 添加条件」。"),
            );
            return;
        }

        state.guardDraft.conditions.forEach((cond, idx) => {
            const row = makeEl(doc, "div", "CE-yanling-guard-cond-row");
            row.setAttribute("data-cond-index", String(idx));

            const mainLine = makeEl(doc, "div", "CE-yanling-guard-cond-main");
            mainLine.appendChild(makeEl(doc, "span", "CE-yanling-step-index", `条件 ${idx + 1}`));

            const metricSel = makeEl(doc, "select", "CE-yanling-select CE-yanling-guard-metric-select");
            metricSel.setAttribute("data-cond-field", "metricId");
            for (const m of metrics) {
                const catName = catTitleById.get(m.category);
                const label = catName ? `[${catName}] ${m.label}` : m.label;
                const opt = makeEl(doc, "option", "", label);
                opt.value = m.id;
                metricSel.appendChild(opt);
            }
            metricSel.value = cond.metricId || (metrics[0]?.id || "pain");
            bindEvent(metricSel, "change", e => {
                const nextId = String(e?.target?.value ?? metricSel.value ?? "pain");
                cond.metricId = nextId;
                cond.params = registry?.getDefaultMetricParams?.(nextId) || {};
                state.builderErrors = [];
                renderGuardConditionsList(state);
                renderGuardSummaryPreview(state);
                renderGuardErrors(state);
            });
            mainLine.appendChild(metricSel);

            const opSel = makeEl(doc, "select", "CE-yanling-select CE-yanling-guard-op-select");
            opSel.setAttribute("data-cond-field", "op");
            for (const optDef of GUARD_OPERATOR_OPTIONS) {
                const opt = makeEl(doc, "option", "", optDef.label);
                opt.value = optDef.value;
                opSel.appendChild(opt);
            }
            opSel.value = GUARD_OPERATOR_OPTIONS.some(o => o.value === cond.op) ? cond.op : ">=";
            bindEvent(opSel, "change", e => {
                cond.op = String(e?.target?.value ?? opSel.value ?? ">=");
                state.builderErrors = [];
                renderGuardSummaryPreview(state);
                renderGuardErrors(state);
            });
            mainLine.appendChild(opSel);

            const valInput = makeEl(doc, "input", "CE-yanling-input CE-yanling-guard-val-input");
            valInput.type = "text";
            valInput.placeholder = "阈值（数字或文本）";
            valInput.value = cond.value !== undefined && cond.value !== null ? String(cond.value) : "";
            valInput.setAttribute("data-cond-field", "value");
            const syncVal = e => {
                const raw = String(e?.target?.value ?? valInput.value ?? "");
                cond.value = parseGuardThresholdInput(raw);
                state.builderErrors = [];
                renderGuardSummaryPreview(state);
                renderGuardErrors(state);
            };
            bindEvent(valInput, "input", syncVal);
            bindEvent(valInput, "change", syncVal);
            mainLine.appendChild(valInput);

            const delBtn = makeButton(
                doc,
                "删除",
                "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny",
                { "data-action": "guard-remove-condition" },
                () => {
                    if (state.guardDraft.conditions.length <= 1) return;
                    state.guardDraft.conditions.splice(idx, 1);
                    renderGuardConditionsList(state);
                    renderGuardSummaryPreview(state);
                },
            );
            delBtn.disabled = state.guardDraft.conditions.length <= 1;
            mainLine.appendChild(delBtn);

            row.appendChild(mainLine);

            // Render metric parameter controls if selected metric takes params (e.g. NPC, fame, custom_path)
            const metricDef = registry?.getMetric?.(cond.metricId);
            if (metricDef && Array.isArray(metricDef.params) && metricDef.params.length > 0) {
                const paramsRow = makeEl(doc, "div", "CE-yanling-step-params CE-yanling-guard-cond-params");
                for (const pDef of metricDef.params) {
                    paramsRow.appendChild(
                        renderMetricParamControl(doc, pDef, cond, () => {
                            state.builderErrors = [];
                            renderGuardSummaryPreview(state);
                            renderGuardErrors(state);
                        }),
                    );
                }
                row.appendChild(paramsRow);
            }

            state.guardConditionsWrapEl.appendChild(row);
        });
    }

    function syncGuardCategoryOptions(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry, schema } = deps;
        clearChildren(state.guardCategorySelect);
        const allOpt = makeEl(doc, "option", "", "全部即时动作分类");
        allOpt.value = "all";
        state.guardCategorySelect.appendChild(allOpt);
        const cats = registry?.getActionCategories?.() || [];
        for (const cat of cats) {
            const catBlocks = (registry?.getActionBlocksByCategory?.(cat.id) || []).filter(b => isGuardAllowedBlock(b, schema));
            if (catBlocks.length === 0) continue;
            const opt = makeEl(doc, "option", "", cat.title);
            opt.value = cat.id;
            state.guardCategorySelect.appendChild(opt);
        }
        state.guardCategorySelect.value = state.guardBlockCategory;
    }

    function renderGuardBlockPickerList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry, schema } = deps;
        clearChildren(state.guardBlockListEl);
        if (!registry) {
            state.guardBlockListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "积木注册表未就绪"));
            return;
        }
        const trimmedGuardQuery = String(state.guardBlockQuery || "").trim();
        const blocks = (registry.searchActionBlocks(state.guardBlockQuery, { categoryId: state.guardBlockCategory }) || [])
            .filter(b => isGuardAllowedBlock(b, schema))
            .filter(b => !(state.guardBlockCategory === "all" && !trimmedGuardQuery && b.category === "deep_primitives"));
        if (blocks.length === 0) {
            state.guardBlockListEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "未匹配到可用于自动守护的声明式即时动作积木"));
            return;
        }
        const catTitleById = new Map((registry.getActionCategories() || []).map(c => [c.id, c.title]));
        for (const block of blocks) {
            const row = makeEl(doc, "div", "CE-yanling-block-item");
            const info = makeEl(doc, "div", "CE-yanling-block-info");

            const titleLine = makeEl(doc, "div", "CE-yanling-block-title-row");
            titleLine.appendChild(makeEl(doc, "span", "CE-yanling-block-title", block.title));
            titleLine.appendChild(makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-cat", catTitleById.get(block.category) || block.category));
            titleLine.appendChild(makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-instant", "即时生效"));
            info.appendChild(titleLine);

            if (block.description) {
                info.appendChild(makeEl(doc, "div", "CE-yanling-block-desc", block.description));
            }
            row.appendChild(info);

            row.appendChild(
                makeButton(
                    doc,
                    "+ 添加步骤",
                    "CE-yanling-btn dol-btn small",
                    { "data-action": "guard-add-step", "data-block-id": block.id },
                    () => {
                        const defaultParams = registry.getDefaultParams ? registry.getDefaultParams(block.id) : {};
                        state.guardDraft.steps.push({ blockId: block.id, params: defaultParams });
                        state.builderErrors = [];
                        renderGuardStepsList(state);
                        renderGuardSummaryPreview(state);
                        renderGuardErrors(state);
                    },
                ),
            );
            state.guardBlockListEl.appendChild(row);
        }
    }

    function renderGuardStepsList(state) {
        const deps = resolveDeps(state.host);
        const { doc, registry } = deps;
        clearChildren(state.guardStepsWrapEl);

        if (state.guardDraft.steps.length === 0) {
            state.guardStepsWrapEl.appendChild(
                makeEl(doc, "div", "CE-yanling-empty", "尚未添加守护动作步骤，请在上方积木库中点击「+ 添加步骤」。"),
            );
            return;
        }

        state.guardDraft.steps.forEach((step, idx) => {
            const block = registry?.getActionBlock?.(step.blockId);
            const row = makeEl(doc, "div", "CE-yanling-step-card");
            row.setAttribute("data-guard-step-index", String(idx));

            const head = makeEl(doc, "div", "CE-yanling-step-head");
            head.appendChild(makeEl(doc, "span", "CE-yanling-step-index", `步骤 ${idx + 1}`));
            head.appendChild(makeEl(doc, "span", "CE-yanling-step-title", block?.title || step.blockId));

            const controls = makeEl(doc, "div", "CE-yanling-step-controls");
            const upBtn = makeButton(doc, "上移", "CE-yanling-btn dol-btn tiny", { "data-action": "guard-step-up" }, () => {
                if (idx <= 0) return;
                const tmp = state.guardDraft.steps[idx - 1];
                state.guardDraft.steps[idx - 1] = state.guardDraft.steps[idx];
                state.guardDraft.steps[idx] = tmp;
                renderGuardStepsList(state);
                renderGuardSummaryPreview(state);
            });
            upBtn.disabled = idx === 0;

            const downBtn = makeButton(doc, "下移", "CE-yanling-btn dol-btn tiny", { "data-action": "guard-step-down" }, () => {
                if (idx >= state.guardDraft.steps.length - 1) return;
                const tmp = state.guardDraft.steps[idx + 1];
                state.guardDraft.steps[idx + 1] = state.guardDraft.steps[idx];
                state.guardDraft.steps[idx] = tmp;
                renderGuardStepsList(state);
                renderGuardSummaryPreview(state);
            });
            downBtn.disabled = idx === state.guardDraft.steps.length - 1;

            const delBtn = makeButton(doc, "移除", "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny", { "data-action": "guard-step-remove" }, () => {
                state.guardDraft.steps.splice(idx, 1);
                renderGuardStepsList(state);
                renderGuardSummaryPreview(state);
            });

            controls.appendChild(upBtn);
            controls.appendChild(downBtn);
            controls.appendChild(delBtn);
            head.appendChild(controls);
            row.appendChild(head);

            if (block && Array.isArray(block.params) && block.params.length > 0) {
                const paramsRow = makeEl(doc, "div", "CE-yanling-step-params");
                for (const paramDef of block.params) {
                    paramsRow.appendChild(renderParamControl(doc, paramDef, step, () => renderGuardSummaryPreview(state), deps));
                }
                row.appendChild(paramsRow);
            }

            state.guardStepsWrapEl.appendChild(row);
        });
    }

    function renderGuardSummaryPreview(state) {
        const deps = resolveDeps(state.host);
        const { doc, schema, registry } = deps;
        clearChildren(state.guardSummaryPreviewEl);

        const draftGuard = {
            kind: "guard",
            name: state.guardDraft.name,
            trigger: state.guardDraft.trigger,
            logic: state.guardDraft.logic,
            conditions: state.guardDraft.conditions,
            steps: state.guardDraft.steps,
        };
        const badge = makeEl(
            doc,
            "span",
            "CE-yanling-badge CE-yanling-badge-kind-guard",
            state.guardDraft.trigger === "day" ? "每日检查" : "每次过场",
        );
        const text = schema?.summarizeYanling
            ? schema.summarizeYanling(draftGuard, registry)
            : "尚未配置完整规则";

        state.guardSummaryPreviewEl.appendChild(badge);
        state.guardSummaryPreviewEl.appendChild(makeEl(doc, "span", "CE-yanling-summary-text", text));
    }

    function renderGuardErrors(state) {
        const deps = resolveDeps(state.host);
        const { doc } = deps;
        clearChildren(state.guardErrorsEl);
        if (!state.builderErrors || state.builderErrors.length === 0) return;
        for (const err of state.builderErrors) {
            state.guardErrorsEl.appendChild(makeEl(doc, "div", "CE-yanling-error-item", err));
        }
    }

    function saveGuardDraft(state) {
        const deps = resolveDeps(state.host);
        const { store } = deps;
        if (!store) return;

        const payload = {
            name: state.guardDraft.name,
            description: state.guardDraft.description,
            kind: "guard",
            pinned: false,
            enabled: Boolean(state.guardDraft.enabled),
            trigger: state.guardDraft.trigger === "day" ? "day" : "passage",
            logic: state.guardDraft.logic === "or" ? "or" : "and",
            conditions: cloneConditions(state.guardDraft.conditions),
            steps: cloneSteps(state.guardDraft.steps),
        };
        const res = state.editingId
            ? store.update(state.editingId, payload)
            : store.create(payload);

        if (!res.ok) {
            state.builderErrors = Array.isArray(res.errors) && res.errors.length > 0 ? res.errors : ["保存失败，请检查自动守护规则"];
            renderGuardErrors(state);
            return;
        }

        state.feedback = {
            ok: true,
            executionKind: "instant",
            summary: state.editingId ? `已保存自动守护修改：「${res.item.name}」` : `已新建自动守护：「${res.item.name}」`,
        };
        closeBuilder(state);
        renderGuardStatusBar(state);
        renderFeedbackBar(state);
        renderCardsList(state);
        refreshSidebars(state.host);
    }

    function renderBuilderSection(state) {
        const deps = resolveDeps(state.host);
        const { doc } = deps;
        clearChildren(state.builderWrapEl);
        if (!state.builderOpen) return;

        if (state.builderMode === "watcher") {
            clearChildren(state.watcherHeaderEl);
            state.watcherHeaderEl.appendChild(
                makeEl(doc, "span", "CE-yanling-builder-title", state.editingId ? "编辑状态监控" : "新建状态监控（共享中文指标库）"),
            );

            clearChildren(state.watcherFooterEl);
            state.watcherFooterEl.appendChild(
                makeButton(
                    doc,
                    state.editingId ? "保存修改" : "保存监控",
                    "CE-yanling-btn CE-yanling-btn-primary dol-btn",
                    { "data-action": "save-watcher-builder" },
                    () => saveWatcherDraft(state),
                ),
            );
            state.watcherFooterEl.appendChild(
                makeButton(
                    doc,
                    "取消",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "cancel-watcher-builder" },
                    () => closeBuilder(state),
                ),
            );

            syncMetricCategoryOptions(state);
            renderMetricPickerList(state);
            renderWatcherParams(state);
            renderWatcherPreview(state);
            renderWatcherErrors(state);

            state.builderWrapEl.appendChild(state.watcherShellEl);
            return;
        }

        if (state.builderMode === "guard") {
            clearChildren(state.guardHeaderEl);
            state.guardHeaderEl.appendChild(
                makeEl(doc, "span", "CE-yanling-builder-title", state.editingId ? "编辑自动守护" : "新建自动守护（零代码条件构建器）"),
            );

            clearChildren(state.guardFooterEl);
            state.guardFooterEl.appendChild(
                makeButton(
                    doc,
                    state.editingId ? "保存修改" : "保存守护",
                    "CE-yanling-btn CE-yanling-btn-guard dol-btn",
                    { "data-action": "save-guard-builder" },
                    () => saveGuardDraft(state),
                ),
            );
            state.guardFooterEl.appendChild(
                makeButton(
                    doc,
                    "取消",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "cancel-guard-builder" },
                    () => closeBuilder(state),
                ),
            );

            renderGuardConditionsList(state);
            syncGuardCategoryOptions(state);
            renderGuardBlockPickerList(state);
            renderGuardStepsList(state);
            renderGuardSummaryPreview(state);
            renderGuardErrors(state);

            state.builderWrapEl.appendChild(state.guardShellEl);
            return;
        }

        clearChildren(state.builderHeaderEl);
        state.builderHeaderEl.appendChild(
            makeEl(doc, "span", "CE-yanling-builder-title", state.editingId ? "编辑动作言灵" : "新建动作言灵（零代码积木构建器）"),
        );

        clearChildren(state.builderFooterEl);
        state.builderFooterEl.appendChild(
            makeButton(
                doc,
                state.editingId ? "保存修改" : "保存言灵",
                "CE-yanling-btn CE-yanling-btn-primary dol-btn",
                { "data-action": "save-builder" },
                () => saveDraft(state),
            ),
        );
        state.builderFooterEl.appendChild(
            makeButton(
                doc,
                "取消",
                "CE-yanling-btn dol-btn",
                { "data-action": "cancel-builder" },
                () => closeBuilder(state),
            ),
        );

        syncCategorySelectOptions(state);
        renderBlockPickerList(state);
        renderStepsList(state);
        renderSummaryPreview(state);
        renderBuilderErrors(state);

        state.builderWrapEl.appendChild(state.builderShellEl);
    }

    function buildCodePanelCtx(state, container) {
        const deps = resolveDeps(state.host);
        return {
            container,
            host: deps.host,
            doc: deps.doc,
            store: deps.store,
            runtime: deps.runtime,
            schema: deps.schema,
            registry: deps.registry,
            showFeedback: res => {
                state.feedback = res;
                renderFeedbackBar(state);
            },
            refreshAll: () => refreshAll(state.host),
        };
    }

    function renderMigrationBanner(state) {
        const deps = resolveDeps(state.host);
        if (!deps.codeRunner || typeof deps.codeRunner.renderLegacyMigrationBanner !== "function") {
            clearChildren(state.migrationEl);
            return;
        }
        deps.codeRunner.renderLegacyMigrationBanner(buildCodePanelCtx(state, state.migrationEl));
    }

    function renderAdvancedSection(state) {
        const deps = resolveDeps(state.host);
        if (!deps.codeRunner || typeof deps.codeRunner.renderAdvancedModePanel !== "function") {
            clearChildren(state.advancedEl);
            return;
        }
        deps.codeRunner.renderAdvancedModePanel(buildCodePanelCtx(state, state.advancedEl));
    }

    function executeCardCode(state, item) {
        const deps = resolveDeps(state.host);
        const { runtime, codeRunner } = deps;
        let res = null;
        if (runtime && typeof runtime.executeCode === "function") {
            res = runtime.executeCode(item, { host: state.host });
        } else if (codeRunner && typeof codeRunner.executeCodeYanling === "function") {
            res = codeRunner.executeCodeYanling(item, state.host);
        }
        if (!res) return;
        state.feedback = res;
        renderFeedbackBar(state);
        refreshSidebars(state.host);
    }

    function executeCardAction(state, item, opts = {}) {
        const deps = resolveDeps(state.host);
        const { runtime } = deps;
        if (!runtime) return null;
        const res = runtime.executeAction(item, { host: state.host, confirmed: opts.confirmed === true });
        if (res && res.needsConfirmation === true && opts.confirmed !== true) {
            state.pendingConfirm = {
                itemName: item?.name || "未命名言灵",
                confirmReason: res.confirmReason || "combat",
                confirmMessage: res.confirmMessage,
                onConfirm: () => executeCardAction(state, item, { confirmed: true }),
            };
            renderFeedbackBar(state);
            return res;
        }
        state.pendingConfirm = null;
        state.feedback = res;
        renderFeedbackBar(state);
        if (state.activeView === "mine") {
            renderCardsList(state);
            if (state.builderOpen && state.builderMode === "watcher") renderWatcherPreview(state);
        }
        refreshSidebars(state.host);
        return res;
    }

    function renderCardsList(state) {
        const deps = resolveDeps(state.host);
        const { doc, store, schema, registry } = deps;
        clearChildren(state.cardsWrapEl);

        const allItems = store?.list?.() || [];
        const q = String(state.listQuery || "").trim().toLowerCase();
        const filtered = q
            ? allItems.filter(item => {
                const summary = schema?.summarizeYanling?.(item, registry) || "";
                const hay = `${item.name} ${item.description || ""} ${summary}`.toLowerCase();
                return hay.includes(q);
            })
            : allItems;

        if (allItems.length === 0) {
            if (deps.presets && typeof deps.presets.renderOnboardingHero === "function") {
                deps.presets.renderOnboardingHero({
                    container: state.cardsWrapEl,
                    host: deps.host,
                    doc,
                    store,
                    runtime: deps.runtime,
                    schema,
                    registry,
                    switchView: nextView => {
                        state.activeView = nextView;
                        store?.setPrefs?.({ activeView: nextView });
                        renderNav(state);
                        renderActiveView(state);
                    },
                    requestSceneJumpConfirm: pending => {
                        state.pendingConfirm = pending;
                        renderFeedbackBar(state);
                    },
                    showFeedback: res => {
                        state.pendingConfirm = null;
                        state.feedback = res;
                        renderFeedbackBar(state);
                        refreshSidebars(state.host);
                    },
                    refreshAll: () => refreshAll(state.host),
                    openNewAction: () => openBuilderForNew(state),
                    openNewWatcher: () => openWatcherBuilderForNew(state),
                    openNewGuard: () => openGuardBuilderForNew(state),
                });
                return;
            }
            const emptyBox = makeEl(doc, "div", "CE-yanling-empty-onboarding");
            emptyBox.appendChild(makeEl(doc, "div", "CE-yanling-empty-title", "还没有自定义言灵"));
            emptyBox.appendChild(
                makeEl(
                    doc,
                    "div",
                    "CE-yanling-empty-desc",
                    "言灵是跨存档保存的一键指令：无需编写任何代码，选择积木即可组合成多步连招，并可钉选到左侧状态栏随时触发。",
                ),
            );
            const emptyActions = makeEl(doc, "div", "CE-yanling-card-actions");
            emptyActions.appendChild(
                makeButton(
                    doc,
                    "+ 新建第一条动作言灵",
                    "CE-yanling-btn CE-yanling-btn-primary dol-btn",
                    { "data-action": "new-action-empty" },
                    () => openBuilderForNew(state),
                ),
            );
            emptyActions.appendChild(
                makeButton(
                    doc,
                    "+ 新建第一条状态监控",
                    "CE-yanling-btn CE-yanling-btn-watcher dol-btn",
                    { "data-action": "new-watcher-empty" },
                    () => openWatcherBuilderForNew(state),
                ),
            );
            emptyActions.appendChild(
                makeButton(
                    doc,
                    "+ 新建第一条自动守护",
                    "CE-yanling-btn CE-yanling-btn-guard dol-btn",
                    { "data-action": "new-guard-empty" },
                    () => openGuardBuilderForNew(state),
                ),
            );
            emptyBox.appendChild(emptyActions);
            state.cardsWrapEl.appendChild(emptyBox);
            return;
        }

        if (filtered.length === 0) {
            state.cardsWrapEl.appendChild(makeEl(doc, "div", "CE-yanling-empty", "没有匹配当前搜索词的言灵。"));
            return;
        }

        const guardStatus = computeGuardStatus(deps);

        filtered.forEach((item, visibleIdx) => {
            const cardCls = item.kind === "guard" && item.enabled === false
                ? "CE-yanling-card CE-yanling-card-disabled"
                : "CE-yanling-card";
            const card = makeEl(doc, "div", cardCls);
            card.setAttribute("data-yanling-id", item.id);
            card.setAttribute("data-yanling-kind", item.kind);

            const top = makeEl(doc, "div", "CE-yanling-card-head");
            top.appendChild(makeEl(doc, "span", "CE-yanling-card-title", item.name));

            const badges = makeEl(doc, "div", "CE-yanling-badges");
            const kindLabel = schema?.KIND_LABELS?.[item.kind] || "动作言灵";
            badges.appendChild(makeEl(doc, "span", `CE-yanling-badge CE-yanling-badge-kind-${item.kind}`, kindLabel));

            if (item.kind === "action") {
                const isJump = schema?.isSceneJump?.(item, registry) === true;
                const execBadge = makeEl(
                    doc,
                    "span",
                    isJump ? "CE-yanling-badge CE-yanling-badge-scene-jump" : "CE-yanling-badge CE-yanling-badge-instant",
                    isJump ? "触发场景" : "即时生效",
                );
                execBadge.setAttribute("data-badge", isJump ? "scene-jump" : "instant");
                badges.appendChild(execBadge);
            } else if (item.kind === "guard") {
                const triggerBadge = makeEl(
                    doc,
                    "span",
                    "CE-yanling-badge CE-yanling-badge-guard-trigger",
                    item.trigger === "day" ? "每日" : "过场",
                );
                triggerBadge.setAttribute("data-badge", "guard-trigger");
                badges.appendChild(triggerBadge);

                let stateLabel = "运行中";
                let stateCls = "CE-yanling-badge CE-yanling-badge-guard-running";
                if (item.enabled === false) {
                    stateLabel = "已停用";
                    stateCls = "CE-yanling-badge CE-yanling-badge-guard-disabled";
                } else if (guardStatus.sandboxPaused) {
                    stateLabel = "沙盒暂停";
                    stateCls = "CE-yanling-badge CE-yanling-badge-guard-paused";
                } else if (guardStatus.globalPaused) {
                    stateLabel = "全局暂停";
                    stateCls = "CE-yanling-badge CE-yanling-badge-guard-paused";
                }
                badges.appendChild(makeEl(doc, "span", stateCls, stateLabel));
            }
            if (item.pinned && item.kind !== "guard") {
                badges.appendChild(makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-pinned", "已钉选"));
            }
            top.appendChild(badges);
            card.appendChild(top);

            const summaryText = schema?.summarizeYanling?.(item, registry) || "";
            card.appendChild(makeEl(doc, "div", "CE-yanling-card-summary", summaryText));

            if (item.kind === "watcher") {
                const reading = registry?.readMetric?.(item.metric, state.host) || {
                    ok: false,
                    missing: true,
                    display: "—",
                };
                const liveRow = makeEl(doc, "div", "CE-yanling-watcher-card-reading");
                liveRow.appendChild(makeEl(doc, "span", "CE-yanling-watcher-card-reading-label", "当前实时值："));
                liveRow.appendChild(
                    makeEl(
                        doc,
                        "span",
                        reading.missing
                            ? "CE-yanling-watcher-live-value CE-yanling-watcher-value-missing"
                            : "CE-yanling-watcher-live-value",
                        reading.display,
                    ),
                );
                card.appendChild(liveRow);
            }

            if (item.description) {
                card.appendChild(makeEl(doc, "div", "CE-yanling-card-desc", item.description));
            }

            if (item.kind === "code") {
                if (deps.codeRunner && typeof deps.codeRunner.renderCodeCardExtras === "function") {
                    deps.codeRunner.renderCodeCardExtras({ card, badges, item, doc });
                } else {
                    const riskBadge = makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
                    riskBadge.setAttribute("data-badge", "high-risk");
                    badges.appendChild(riskBadge);
                }
            }

            const actions = makeEl(doc, "div", "CE-yanling-card-actions");

            if (item.kind === "action") {
                actions.appendChild(
                    makeButton(
                        doc,
                        "执行",
                        "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
                        { "data-action": "execute" },
                        () => executeCardAction(state, item),
                    ),
                );
            } else if (item.kind === "watcher") {
                actions.appendChild(
                    makeButton(
                        doc,
                        "刷新读数",
                        "CE-yanling-btn CE-yanling-btn-watcher dol-btn small",
                        { "data-action": "preview-watcher" },
                        () => {
                            const latest = registry?.readMetric?.(item.metric, state.host) || {
                                ok: false,
                                missing: true,
                                display: "—",
                            };
                            state.feedback = {
                                ok: latest.ok !== false,
                                executionKind: "instant",
                                summary: `「${item.name}」当前实时值：${latest.display}`,
                            };
                            renderFeedbackBar(state);
                            renderCardsList(state);
                            refreshSidebars(state.host);
                        },
                    ),
                );
            } else if (item.kind === "guard") {
                actions.appendChild(
                    makeButton(
                        doc,
                        item.enabled === false ? "启用" : "停用",
                        item.enabled === false
                            ? "CE-yanling-btn CE-yanling-btn-guard dol-btn small"
                            : "CE-yanling-btn dol-btn small",
                        { "data-action": "toggle-enabled" },
                        () => {
                            store.toggleEnabled(item.id);
                            renderGuardStatusBar(state);
                            renderCardsList(state);
                            refreshSidebars(state.host);
                        },
                    ),
                );
            } else if (item.kind === "code") {
                actions.appendChild(
                    makeButton(
                        doc,
                        "执行",
                        "CE-yanling-btn CE-yanling-btn-danger dol-btn small",
                        { "data-action": "execute" },
                        () => executeCardCode(state, item),
                    ),
                );
            }

            if (item.kind !== "guard") {
                actions.appendChild(
                    makeButton(
                        doc,
                        item.pinned ? "取消钉选" : "钉选到侧边栏",
                        "CE-yanling-btn dol-btn small",
                        { "data-action": "toggle-pin" },
                        () => {
                            store.togglePin(item.id);
                            renderCardsList(state);
                            refreshSidebars(state.host);
                        },
                    ),
                );
            }

            const upBtn = makeButton(
                doc,
                "上移",
                "CE-yanling-btn dol-btn tiny",
                { "data-action": "move-up" },
                () => {
                    store.moveUp(item.id);
                    renderCardsList(state);
                    refreshSidebars(state.host);
                },
            );
            upBtn.disabled = !q && visibleIdx === 0;
            actions.appendChild(upBtn);

            const downBtn = makeButton(
                doc,
                "下移",
                "CE-yanling-btn dol-btn tiny",
                { "data-action": "move-down" },
                () => {
                    store.moveDown(item.id);
                    renderCardsList(state);
                    refreshSidebars(state.host);
                },
            );
            downBtn.disabled = !q && visibleIdx === filtered.length - 1;
            actions.appendChild(downBtn);

            actions.appendChild(
                makeButton(
                    doc,
                    "复制",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "duplicate" },
                    () => {
                        store.duplicate(item.id);
                        renderGuardStatusBar(state);
                        renderCardsList(state);
                        refreshSidebars(state.host);
                    },
                ),
            );

            if (item.kind === "action" || item.kind === "watcher" || item.kind === "guard") {
                actions.appendChild(
                    makeButton(
                        doc,
                        "编辑",
                        "CE-yanling-btn dol-btn tiny",
                        { "data-action": "edit" },
                        () => openBuilderForEdit(state, item),
                    ),
                );
            } else if (item.kind === "code" && deps.codeRunner && typeof deps.codeRunner.openCodeEditor === "function") {
                actions.appendChild(
                    makeButton(
                        doc,
                        "编辑",
                        "CE-yanling-btn dol-btn tiny",
                        { "data-action": "edit" },
                        () => deps.codeRunner.openCodeEditor(state.advancedEl, item, buildCodePanelCtx(state, state.advancedEl)),
                    ),
                );
            }

            actions.appendChild(
                makeButton(
                    doc,
                    "删除",
                    "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny",
                    { "data-action": "delete" },
                    () => {
                        if (state.editingId === item.id) closeBuilder(state);
                        store.remove(item.id);
                        if (item.kind === "code") {
                            deps.codeRunner?.notifyItemDeleted?.(state.advancedEl, item.id, buildCodePanelCtx(state, state.advancedEl));
                        }
                        renderGuardStatusBar(state);
                        renderCardsList(state);
                        renderMigrationBanner(state);
                        refreshSidebars(state.host);
                    },
                ),
            );

            card.appendChild(actions);
            state.cardsWrapEl.appendChild(card);
        });
    }

    function renderMainPanelHooks(state) {
        const deps = resolveDeps(state.host);
        clearChildren(state.mineHooksEl);
        for (const [, hookFn] of customMainPanelHooks.entries()) {
            try {
                hookFn({
                    container: state.mineHooksEl,
                    host: deps.host,
                    doc: deps.doc,
                    store: deps.store,
                    runtime: deps.runtime,
                    schema: deps.schema,
                    registry: deps.registry,
                    refresh: () => renderActiveView(state),
                    showFeedback: res => {
                        state.feedback = res;
                        renderFeedbackBar(state);
                    },
                });
            } catch (_) { /* isolate hook errors */ }
        }
    }

    function renderActiveView(state) {
        const deps = resolveDeps(state.host);
        const { doc } = deps;

        if (state.activeView === "mine") {
            if (state.bodyEl.firstChild !== state.mineRootEl) {
                clearChildren(state.bodyEl);
                state.bodyEl.appendChild(state.mineRootEl);
            }
            renderGuardStatusBar(state);
            renderMainPanelHooks(state);
            renderBuilderSection(state);
            renderCardsList(state);
            renderAdvancedSection(state);
            return;
        }

        if (state.bodyEl.firstChild !== state.otherViewEl) {
            clearChildren(state.bodyEl);
            state.bodyEl.appendChild(state.otherViewEl);
        }
        if (state.renderedOtherViewId !== state.activeView) {
            clearChildren(state.otherViewEl);
            state.renderedOtherViewId = state.activeView;
        }

        const customRenderer = customViews.get(state.activeView)
            || (state.activeView === "presets" ? deps.presets?.renderPresetsView : null);
        if (typeof customRenderer === "function") {
            customRenderer({
                container: state.otherViewEl,
                host: deps.host,
                doc: deps.doc,
                store: deps.store,
                runtime: deps.runtime,
                schema: deps.schema,
                registry: deps.registry,
                presets: deps.presets,
                switchView: nextView => {
                    state.activeView = nextView;
                    deps.store?.setPrefs?.({ activeView: nextView });
                    renderNav(state);
                    renderActiveView(state);
                },
                openItemEditor: item => {
                    state.activeView = "mine";
                    deps.store?.setPrefs?.({ activeView: "mine" });
                    openBuilderForEdit(state, item);
                    renderNav(state);
                    renderActiveView(state);
                },
                requestSceneJumpConfirm: pending => {
                    state.pendingConfirm = pending;
                    renderFeedbackBar(state);
                },
                showFeedback: res => {
                    state.pendingConfirm = null;
                    state.feedback = res;
                    renderFeedbackBar(state);
                    refreshSidebars(state.host);
                },
                refreshAll: () => refreshAll(state.host),
            });
            return;
        }

        clearChildren(state.otherViewEl);
        const placeholderTitle = state.activeView === "presets"
            ? "预设言灵库（12 大全游戏玩法领域）"
            : "言灵导入 / 导出分享码";
        const placeholderDesc = state.activeView === "presets"
            ? "预设言灵库模块尚未加载。加载后可按 12 大玩法领域搜索、一键执行、钉选或复制为自定义言灵。"
            : "分享码模块尚未加载。加载后可安全导出与预览导入单条或整套言灵库。";

        const box = makeEl(doc, "div", "CE-yanling-placeholder");
        box.appendChild(makeEl(doc, "div", "CE-yanling-placeholder-title", placeholderTitle));
        box.appendChild(makeEl(doc, "div", "CE-yanling-placeholder-desc", placeholderDesc));
        state.otherViewEl.appendChild(box);
    }

    function renderMainPanel(container, host) {
        const deps = resolveDeps(host);
        if (!container || !deps.doc) return false;
        ensureRuntimeSync(deps.host);
        let state = mainPanelStates.get(container);
        if (!state || state.rootEl.parentNode !== container) {
            state = createMainPanelViewState(container, deps);
            mainPanelStates.set(container, state);
        } else {
            state.host = deps.host;
        }
        for (const prev of Array.from(mountedMainContainers)) {
            if (!prev || !prev.parentNode) mountedMainContainers.delete(prev);
        }
        mountedMainContainers.add(container);

        renderNav(state);
        renderHealthNotice(state);
        renderMigrationBanner(state);
        renderFeedbackBar(state);
        renderActiveView(state);
        return true;
    }

    // =========================================================================
    // Built-in Sidebar Section: Compact Pinned State Watchers Strip (Ticket #5)
    // =========================================================================
    function renderPinnedWatchersSidebarSection(ctx) {
        const { container, host, doc, store, schema, registry } = ctx || {};
        if (!container || !doc || !store) return false;
        const pinnedWatchers = store.list?.({ kind: "watcher", pinned: true }) || [];
        if (pinnedWatchers.length === 0) return false;

        const strip = makeEl(doc, "div", "CE-yanling-watcher-strip");
        for (const item of pinnedWatchers) {
            const reading = registry?.readMetric?.(item.metric, host) || {
                ok: false,
                missing: true,
                display: "—",
            };
            const row = makeEl(doc, "div", "CE-yanling-watcher-row");
            row.setAttribute("data-yanling-id", item.id);
            row.setAttribute("data-metric-id", String(item.metric?.metricId || ""));
            row.setAttribute("title", schema?.summarizeYanling?.(item, registry) || item.name);

            row.appendChild(makeEl(doc, "span", "CE-yanling-watcher-label", item.name));
            row.appendChild(
                makeEl(
                    doc,
                    "span",
                    reading.missing
                        ? "CE-yanling-watcher-value CE-yanling-watcher-value-missing"
                        : "CE-yanling-watcher-value",
                    reading.display,
                ),
            );
            strip.appendChild(row);
        }
        container.appendChild(strip);
        return true;
    }

    registerSidebarSection("watchers", renderPinnedWatchersSidebarSection);

    // =========================================================================
    // Built-in Sidebar Section: Compact Auto-Guard Status Capsule (Ticket #6)
    // =========================================================================
    function renderAutoGuardSidebarSection(ctx) {
        const { container, host, doc, store, runtime } = ctx || {};
        if (!container || !doc || !store) return false;

        const status = computeGuardStatus({ host, store, runtime });
        if (status.total === 0 && !status.globalPaused) return false;

        const capsule = makeEl(
            doc,
            "div",
            `CE-yanling-guard-capsule CE-yanling-guard-capsule-${status.state}`,
        );
        capsule.setAttribute("data-role", "sidebar-guard-capsule");
        capsule.setAttribute("data-guard-state", status.state);

        let text = "";
        if (status.state === "sandbox_paused") {
            text = "自动守护：沙盒试玩自动暂停";
        } else if (status.state === "global_paused") {
            text = `自动守护：已暂停 (${status.enabled}/${status.total})`;
        } else if (status.state === "active") {
            text = `自动守护：运行中 (${status.active}/${status.total})`;
        } else {
            text = `自动守护：已停用 (0/${status.total})`;
        }

        capsule.appendChild(makeEl(doc, "span", "CE-yanling-guard-capsule-text", text));
        capsule.appendChild(
            makeButton(
                doc,
                status.globalPaused ? "恢复" : "暂停",
                status.globalPaused
                    ? "CE-yanling-guard-capsule-btn CE-yanling-btn-guard dol-btn tiny"
                    : "CE-yanling-guard-capsule-btn dol-btn tiny",
                { "data-action": "sidebar-toggle-global-guard-pause" },
                () => {
                    if (typeof store.setGlobalGuardPaused !== "function") return;
                    store.setGlobalGuardPaused(!store.isGlobalGuardPaused());
                    refreshAll(host);
                },
            ),
        );
        container.appendChild(capsule);
        return true;
    }

    registerSidebarSection("guards", renderAutoGuardSidebarSection);

    function ensureRuntimeSync(host) {
        const h = resolveHost(host);
        const runtime = h?.setup?.CEYanlingRuntime;
        if (!runtime || typeof runtime.subscribe !== "function" || subscribedRuntimes.has(runtime)) {
            return false;
        }
        subscribedRuntimes.add(runtime);
        runtime.subscribe(ev => {
            if (ev && ev.result) {
                for (const container of Array.from(mountedSidebarContainers)) {
                    const sState = sidebarStates.get(container);
                    if (sState) sState.feedback = ev.result;
                }
                for (const container of Array.from(mountedMainContainers)) {
                    const mState = mainPanelStates.get(container);
                    if (mState) mState.feedback = ev.result;
                }
            }
            refreshAll(h);
        });
        return true;
    }

    // =========================================================================
    // Sidebar Light View Renderer
    // =========================================================================
    function renderSidebar(container, host) {
        const deps = resolveDeps(host);
        const { doc, store, runtime, schema, registry } = deps;
        if (!container || !doc) return false;
        ensureRuntimeSync(deps.host);

        let sState = sidebarStates.get(container);
        if (!sState) {
            sState = { host: deps.host, feedback: null, pendingConfirm: null };
            sidebarStates.set(container, sState);
        } else {
            sState.host = deps.host;
        }
        for (const prev of Array.from(mountedSidebarContainers)) {
            if (!prev || !prev.parentNode) mountedSidebarContainers.delete(prev);
        }
        mountedSidebarContainers.add(container);

        clearChildren(container);

        // Extension hook sections for #5 (pinned watchers) & #6 (auto-guard status capsule)
        let renderedSectionsCount = 0;
        for (const [sectionId, sectionFn] of customSidebarSections.entries()) {
            const slot = makeEl(doc, "div", `CE-yanling-sidebar-section CE-yanling-sidebar-section-${sectionId}`);
            try {
                const rendered = sectionFn({
                    container: slot,
                    host: deps.host,
                    doc,
                    store,
                    runtime,
                    schema,
                    registry,
                    refreshSidebar: () => renderSidebar(container, deps.host),
                });
                if (rendered !== false && slot.children.length > 0) {
                    container.appendChild(slot);
                    renderedSectionsCount += 1;
                }
            } catch (_) { /* isolate section errors */ }
        }

        // Pinned Action & Code Yanling clickable buttons (strictly controlled UI, zero auto-exec)
        const pinnedActions = (store?.list?.({ pinned: true }) || []).filter(
            item => item.kind === "action" || item.kind === "code",
        );
        const listWrap = makeEl(doc, "div", "CE-yanling-sidebar-list");

        if (pinnedActions.length === 0) {
            if (renderedSectionsCount === 0) {
                listWrap.appendChild(
                    makeEl(
                        doc,
                        "div",
                        "CE-yanling-sidebar-empty small-description",
                        "暂无已钉选的言灵，点击「管理言灵」前往主面板配置。",
                    ),
                );
                container.appendChild(listWrap);
            }
        } else {
            for (const item of pinnedActions) {
                if (item.kind === "code") {
                    const btn = makeButton(
                        doc,
                        "",
                        "CE-yanling-sidebar-btn CE-yanling-sidebar-btn-code dol-btn fit",
                        {
                            "data-yanling-id": item.id,
                            "data-yanling-kind": "code",
                            "data-code-mode": item.codeMode || "js",
                            title: schema?.summarizeYanling?.(item, registry) || item.name,
                        },
                        () => {
                            let res = null;
                            if (runtime && typeof runtime.executeCode === "function") {
                                res = runtime.executeCode(item, { host: deps.host });
                            } else if (deps.codeRunner && typeof deps.codeRunner.executeCodeYanling === "function") {
                                res = deps.codeRunner.executeCodeYanling(item, deps.host);
                            }
                            if (!res) return;
                            sState.feedback = res;
                            renderSidebar(container, deps.host);
                            refreshMainPanels(deps.host);
                        },
                    );
                    btn.appendChild(makeEl(doc, "span", "CE-yanling-sidebar-btn-label", item.name));
                    const riskBadge = makeEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
                    riskBadge.setAttribute("data-badge", "high-risk");
                    btn.appendChild(riskBadge);
                    listWrap.appendChild(btn);
                    continue;
                }
                const isJump = schema?.isSceneJump?.(item, registry) === true;
                const btn = makeButton(
                    doc,
                    "",
                    isJump
                        ? "CE-yanling-sidebar-btn CE-yanling-sidebar-btn-jump dol-btn fit"
                        : "CE-yanling-sidebar-btn dol-btn fit",
                    {
                        "data-yanling-id": item.id,
                        "data-execution-kind": isJump ? "scene-jump" : "instant",
                        title: schema?.summarizeYanling?.(item, registry) || item.name,
                    },
                    () => {
                        if (!runtime) return;
                        const res = runtime.executeAction(item, { host: deps.host });
                        if (res && res.needsConfirmation === true) {
                            sState.pendingConfirm = {
                                item,
                                confirmReason: res.confirmReason || "combat",
                                confirmMessage: res.confirmMessage,
                            };
                            renderSidebar(container, deps.host);
                            return;
                        }
                        sState.pendingConfirm = null;
                        sState.feedback = res;
                        renderSidebar(container, deps.host);
                        refreshMainPanels(deps.host);
                    },
                );
                btn.appendChild(makeEl(doc, "span", "CE-yanling-sidebar-btn-label", item.name));
                const execBadge = makeEl(
                    doc,
                    "span",
                    isJump ? "CE-yanling-badge CE-yanling-badge-scene-jump" : "CE-yanling-badge CE-yanling-badge-instant",
                    isJump ? "触发场景" : "即时生效",
                );
                execBadge.setAttribute("data-badge", isJump ? "scene-jump" : "instant");
                btn.appendChild(execBadge);
                listWrap.appendChild(btn);
            }
            container.appendChild(listWrap);
        }

        // Inline controlled confirmation banner for high-risk sidebar scene-jump
        if (sState.pendingConfirm) {
            const pending = sState.pendingConfirm;
            const confirmBox = makeEl(doc, "div", "CE-yanling-confirm-banner CE-yanling-sidebar-confirm");
            confirmBox.setAttribute("data-role", "sidebar-scene-jump-confirm");
            if (pending.confirmReason) confirmBox.setAttribute("data-confirm-reason", pending.confirmReason);
            confirmBox.appendChild(
                makeEl(
                    doc,
                    "div",
                    "CE-yanling-confirm-text",
                    pending.confirmMessage || "当前处于战斗或沙盒状态，触发场景跳转无法单步撤销，是否继续？",
                ),
            );
            const btnRow = makeEl(doc, "div", "CE-yanling-confirm-actions");
            btnRow.appendChild(
                makeButton(
                    doc,
                    "确认触发场景",
                    "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny",
                    { "data-action": "sidebar-confirm-scene-jump" },
                    () => {
                        const targetItem = sState.pendingConfirm?.item;
                        sState.pendingConfirm = null;
                        if (targetItem && runtime) {
                            const res = runtime.executeAction(targetItem, { host: deps.host, confirmed: true });
                            sState.feedback = res;
                        }
                        renderSidebar(container, deps.host);
                        refreshMainPanels(deps.host);
                    },
                ),
            );
            btnRow.appendChild(
                makeButton(
                    doc,
                    "取消",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "sidebar-cancel-scene-jump" },
                    () => {
                        const itemName = sState.pendingConfirm?.item?.name || "场景跳转";
                        sState.pendingConfirm = null;
                        sState.feedback = {
                            ok: false,
                            cancelled: true,
                            executionKind: "scene-jump",
                            summary: `已取消触发「${itemName}」`,
                        };
                        renderSidebar(container, deps.host);
                    },
                ),
            );
            confirmBox.appendChild(btnRow);
            container.appendChild(confirmBox);
        }

        // Compact sidebar execution feedback + quick Undo
        const lastFeedback = sState.feedback || runtime?.getLastResult?.();
        if (lastFeedback && lastFeedback.summary) {
            const fb = makeEl(
                doc,
                "div",
                lastFeedback.ok === false
                    ? "CE-yanling-sidebar-feedback CE-yanling-feedback-error"
                    : "CE-yanling-sidebar-feedback",
            );
            fb.appendChild(makeEl(doc, "div", "CE-yanling-sidebar-feedback-text", lastFeedback.summary));
            if (runtime?.canUndo?.()) {
                fb.appendChild(
                    makeButton(
                        doc,
                        "撤销上次言灵",
                        "CE-yanling-btn CE-yanling-btn-undo dol-btn tiny",
                        { "data-action": "sidebar-undo" },
                        () => {
                            const undoRes = runtime.undoLastAction(deps.host);
                            sState.feedback = undoRes;
                            renderSidebar(container, deps.host);
                            refreshMainPanels(deps.host);
                        },
                    ),
                );
            }
            container.appendChild(fb);
        }

        // Render standalone 管理言灵 button ONLY when CE_yanling.twee sibling actions wrapper is absent
        if (!hasSiblingManageActions(container)) {
            const actionsWrap = makeEl(doc, "div", "CE-yanling-sidebar-actions dol-btn fit");
            actionsWrap.appendChild(
                makeButton(
                    doc,
                    "管理言灵",
                    "CE-yanling-manage-btn",
                    { "data-action": "open-yanling-manager" },
                    () => openMainPanelFromSidebar(deps.host),
                ),
            );
            container.appendChild(actionsWrap);
        }

        return true;
    }

    function refreshSidebars(host) {
        const h = resolveHost(host);
        const doc = h?.document;
        const refreshed = new Set();
        for (const container of Array.from(mountedSidebarContainers)) {
            if (!container || !container.parentNode) {
                mountedSidebarContainers.delete(container);
                continue;
            }
            renderSidebar(container, h);
            refreshed.add(container);
        }
        const byId = doc?.getElementById?.("CE-yanling-sidebar-root");
        if (byId && !refreshed.has(byId)) {
            renderSidebar(byId, h);
        }
    }

    function refreshMainPanels(host) {
        const h = resolveHost(host);
        for (const container of Array.from(mountedMainContainers)) {
            if (!container || !container.parentNode) {
                mountedMainContainers.delete(container);
                continue;
            }
            const state = mainPanelStates.get(container);
            if (!state) continue;
            state.host = h;
            renderMigrationBanner(state);
            renderFeedbackBar(state);
            if (state.activeView === "mine") {
                renderGuardStatusBar(state);
                renderCardsList(state);
                if (state.builderOpen && state.builderMode === "watcher") {
                    renderWatcherPreview(state);
                }
                renderAdvancedSection(state);
            }
        }
    }

    function refreshAll(host) {
        refreshMainPanels(host);
        refreshSidebars(host);
    }

    function installPassageSync(host) {
        const h = resolveHost(host);
        ensureRuntimeSync(h);
        if (!h || !h.document || typeof h.jQuery !== "function") return false;
        const ns = ".CEYanlingUI";
        h.jQuery(h.document)
            .off(":passagedisplay" + ns)
            .on(":passagedisplay" + ns, () => {
                refreshAll(h);
            });
        return true;
    }

    return {
        MAIN_PANEL_VIEWS,
        renderMainPanel,
        renderSidebar,
        registerView,
        registerMainPanelHook,
        registerSidebarSection,
        refreshAll,
        refreshSidebars,
        refreshMainPanels,
        installPassageSync,
    };
});
