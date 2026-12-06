/** Story event registry and CE overlay tab for 0.5.13.8 interaction forms & launch recipes. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let facade = null;
        let setupMounted = false;
        let tabInstalled = false;
        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            if (!setupMounted || target.setup.CEStoryEvents !== facade) {
                facade ||= pluginApi.createBrowserFacade(target);
                target.setup.CEStoryEvents = facade;
                setupMounted = true;
            }
            if (!tabInstalled) {
                tabInstalled = pluginApi.installTab(target, facade) === true;
            }
            return setupMounted && tabInstalled;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return setupMounted && tabInstalled;
        const namespace = ".CEStoryEventsRegister";
        const retry = () => {
            if (!mount()) return;
            const jq = target.jQuery(target.document);
            jq.off(":storyready" + namespace, retry);
            jq.off(":passagedisplay" + namespace, retry);
        };
        const jq = target.jQuery(target.document);
        jq.off(":storyready" + namespace).on(":storyready" + namespace, retry);
        jq.off(":passagedisplay" + namespace).on(":passagedisplay" + namespace, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const TAB_ID = "storyEvents";
    const RECENT_LIMIT = 10;
    const DEFAULT_SLICE_LIMIT = 50;
    const AUTO_EXPAND_MAX_ITEMS = 24;
    const PLAYABILITY_TIER_FILTERS = Object.freeze(["all", "L1", "L2"]);
    const MODE_FILTERS = Object.freeze(["all", "sandbox", "live"]);
    const RISK_FILTERS = Object.freeze(["all", "R0", "R1", "R2", "R3"]);
    const VIEW_FILTERS = Object.freeze(["all", "favorites", "recent"]);

    const MODE_LABELS = Object.freeze({
        sandbox: "沙盒试玩",
        live: "就地触发",
    });

    const VERIFICATION_MODE_LABELS = Object.freeze({
        "simulated-host": "模拟宿主多步测试",
        "browser-smoke": "实机浏览器冒烟",
    });

    const DEFAULT_INTERACTION_FORMS = Object.freeze([
        Object.freeze({ id: "named-npc", titleZhCN: "具名 NPC", title: "Named NPC", order: 1 }),
        Object.freeze({ id: "random-encounter", titleZhCN: "随机与异种遭遇", title: "Random Encounter", order: 2 }),
        Object.freeze({ id: "storyline", titleZhCN: "故事线", title: "Storyline", order: 3 }),
        Object.freeze({ id: "occupation-activity", titleZhCN: "职业活动", title: "Occupation & Activity", order: 4 }),
        Object.freeze({ id: "physiology-supernatural", titleZhCN: "生理心理与超自然", title: "Physiology & Supernatural", order: 5 }),
        Object.freeze({ id: "time-weather-festival", titleZhCN: "时间天气与节日", title: "Time, Weather & Festival", order: 6 }),
        Object.freeze({ id: "captivity-ending", titleZhCN: "囚禁与结局", title: "Captivity & Ending", order: 7 }),
    ]);

    const nodeVersionPolicy = typeof require === "function"
        ? require("./CE_StoryVersionPolicy.js")
        : null;
    const nodeRecipeSchema = typeof require === "function"
        ? require("./CE_StoryRecipeSchema.js")
        : null;
    const nodeChastityOverride = typeof require === "function"
        ? require("./CE_StoryChastityOverride.js")
        : null;

    const DEFAULT_SEARCH_DEBOUNCE_MS = 120;
    const normalizedCache = new WeakMap();
    const frozenHaystackCache = new WeakMap();
    const mountedViews = new WeakMap();

    function resolveVersionPolicy(dependencies) {
        const supplied = typeof dependencies?.versionPolicy === "function"
            ? dependencies.versionPolicy()
            : dependencies?.versionPolicy;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryVersionPolicy : null)
            || nodeVersionPolicy;
    }

    function resolveRecipeSchema(dependencies) {
        const supplied = typeof dependencies?.recipeSchema === "function"
            ? dependencies.recipeSchema()
            : dependencies?.recipeSchema;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryRecipeSchema : null)
            || nodeRecipeSchema;
    }

    function resolveRecipeRunner(dependencies) {
        const supplied = typeof dependencies?.recipeRunner === "function"
            ? dependencies.recipeRunner()
            : dependencies?.recipeRunner;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryRecipeRunner : null)
            || null;
    }

    function resolveSandbox(dependencies) {
        const supplied = typeof dependencies?.sandbox === "function"
            ? dependencies.sandbox()
            : dependencies?.sandbox;
        return supplied
            || resolveRecipeRunner(dependencies)?.getSandbox?.()
            || (typeof window !== "undefined" ? window.setup?.CEStorySandbox : null)
            || null;
    }

    function catalogApi(targetRoot) {
        const win = targetRoot || (typeof window !== "undefined" ? window : null);
        if (win?.setup?.CEStoryCatalog) return win.setup.CEStoryCatalog;
        if (typeof require === "function") return require("./CE_StoryCatalog.js");
        return null;
    }

    function defaultEventDefinitions(targetRoot) {
        const events = catalogApi(targetRoot)?.EVENTS;
        return Array.isArray(events) ? events : [];
    }

    const DIAGNOSTIC_LABELS = Object.freeze({
        "transactional-time-adapter-required": "当前时间不满足入口要求，需要可回滚的原生时间调整。",
        "transactional-weekday-adapter-required": "当前星期不满足入口要求，需要可回滚的原生日期调整。",
        "transactional-dawn-adapter-required": "当前不是清晨时段，需要可回滚的原生清晨时间调整。",
        "clothing-adapter-required": "当前衣着不满足入口要求，需要可回滚的原生衣柜调整。",
        "native-time-adapter-unavailable": "原生时间适配器尚未加载。",
        "native-time-api-unavailable": "游戏未提供所需的原生时间调整接口。",
        "native-time-compensation-unavailable": "游戏未提供完整恢复日期与时间的接口。",
        "invalid-host-time": "无法读取游戏当前日期与时间。",
        "invalid-host-weekday": "无法读取游戏当前星期。",
        "invalid-target-weekdays": "启动配方的目标星期无效。",
        "native-clothing-adapter-unavailable": "原生衣着适配器尚未加载。",
        "native-clothing-api-unavailable": "游戏未提供所需的原生衣柜接口。",
        "native-exposure-api-unavailable": "游戏未提供所需的原生暴露度计算接口。",
        "invalid-clothing-state": "无法读取当前穿着状态。",
        "invalid-wardrobe-state": "无法读取衣柜中的可替换衣物。",
        "cursed-clothing-conflict": "受诅咒衣物阻止了可回滚的换装。",
        "no-reversible-conservative-outfit": "衣柜中没有满足入口要求且可完整恢复的衣物组合。",
        "native-clothing-rejected": "游戏拒绝了原生换装操作。",
        "wardrobe-item-changed": "换装过程中衣柜衣物列表发生变化，已中止并回滚。",
        "exposure-recheck-failed": "换装后的暴露度复检未通过要求，已中止并回滚。",
        "clothing-transaction-already-applied": "衣着调整事务已应用，请勿重复执行。",
        "invalid-native-wear-request": "原生衣柜换装请求的槽位或索引无效。",
        "adapter-unavailable": "此事件入口的启动适配器尚未加载。",
        "event-not-verified": "此事件入口尚未通过真实游戏验证，正式版本暂不可启动。",
        "event-in-testing": "⚠️ 测试模式：此事件入口未经完整验证，可能存在问题。请在测试存档上尝试并反馈 bug。",
        "game-version-mismatch": "当前游戏版本不在剧情启动器的宽容支持范围内。",
        "unsupported-catalog-version": "剧情目录并非来自受支持的基线版本（0.5.10.12 / 0.5.13.8）。",
        "version-policy-unavailable": "剧情版本兼容策略尚未加载。",
        "passage-api-unavailable": "游戏剧情索引尚未加载，请等待游戏初始化完成后重试。",
        "story-start-unavailable": "当前游戏版本中找不到该剧情开头。",
        "entry-passage-unavailable": "当前游戏版本中找不到该入口页面。",
        "mine-continuation-unavailable": "当前游戏版本中缺少矿井后续推进页面。",
        "mine-context-unavailable": "当前不在矿井运行时上下文中（缺少矿井状态或守卫列表），请使用沙盒试玩或先进入矿井。",
        "event-not-found": "在当前事件目录中找不到对应的事件入口。",
        "inspect-failed": "读取当前角色条件时发生错误。",
        "recipe-schema-unavailable": "启动配方 Schema 模块尚未加载。",
        "invalid-recipe": "启动配方格式校验未通过。",
        "invalid-launch-mode": "无效的体验模式（仅支持沙盒试玩或就地触发）。",
        "trigger-handler-unavailable": "该启动配方的触发执行器尚未就绪。",
        "native-navigation-unavailable": "游戏原生剧情导航接口不可用。",
        "native-navigation-error": "调用游戏原生剧情跳转时发生异常。",
        "sandbox-unavailable": "沙盒试玩管理器尚未加载。",
        "sandbox-already-active": "当前已处于沙盒试玩中，请先退出并还原原档后再启动新事件。",
        "sandbox-not-active": "当前未处于沙盒试玩状态。",
        "state-unavailable": "游戏状态对象尚未就绪。",
        "commit-not-allowed": "该事件入口不允许将沙盒试玩结果保留到真实存档。",
        "commit-confirmation-required": "保留沙盒试玩状态需要玩家确认。",
        "sandbox-begin-failed": "沙盒试玩初始化失败。",
        "pool-pin-miss": "池内点播未命中目标事件，已中止并输出缺失前置条件诊断。",
        "pool-pin-target-absent": "池内点播未命中目标事件，已中止并输出缺失前置条件诊断。",
        "pool-pin-target-missing": "池内点播缺少目标事件标识（pinId / poolEventId）。",
        "pool-container-missing": "池内点播缺少所属随机事件池容器名称。",
        "pool-container-unavailable": "当前游戏版本中找不到该池内点播容器。",
        "pool-pin-busy": "当前已有进行中的池内点播会话，请稍后重试。",
        "wikifier-unavailable": "游戏原生 Wikifier 渲染接口不可用。",
        "macro-api-unavailable": "游戏原生 Macro 宏系统尚未加载或不可用。",
        "widget-target-missing": "组件触发缺少目标 Widget 名称。",
        "invalid-widget-name": "组件触发包含不安全的 Widget 名称。",
        "invalid-widget-args": "组件触发的参数格式不安全或不受支持。",
        "widget-unavailable": "当前游戏版本中找不到目标 Widget。",
        "container-passage-unavailable": "找不到组件触发所需的容器页面。",
        "follow-passage-unavailable": "找不到组件触发后的目标续页。",
        "navigation-rejected": "游戏原生剧情导航被拒绝，已自动回滚。",
        "confirmation-required": "高风险就地触发未获确认，已取消执行。",
        "pre-launch-rejected": "前置守卫拒绝执行该启动配方，已回滚。",
        "post-launch-verify-failed": "进入剧情后的状态校验未通过，已回滚。",
        "passage-init-setup-failed": "进入剧情时准备状态失败，已回滚原档。",
        "launch-failed": "进入剧情失败，已恢复触发前状态。",
        "chastity-confirmation-required": "此事件入口的就地触发需要为当前存档临时佩戴贞操装备，未获确认已取消。",
        "task-stage-not-eligible": "任务阶段尚未达到此事件入口要求。",
        "task-stage-not-initialized": "前置任务进度变量尚未初始化。",
        "event-already-completed": "该事件或当日阶段已完成，无法重复触发。",
        "named-npc-unavailable": "目标具名 NPC 状态不可用。",
        "relationship-transaction-required": "NPC 好感度不满足入口要求，需要可回滚的关系调整。",
        "native-relationship-adapter-unavailable": "原生 NPC 关系调整接口不可用。",
        "source-introduction-required": "尚未完成前置初次见面或场景引导。",
        "source-hours-not-eligible": "当前开放时段不满足入口条件。",
        "source-session-already-seen": "本阶段校园课题辅导已触发过，无法重复进入。",
        "source-session-active": "当前已处于该校园课题辅导会话中，无法再次启动。",
        "school-hours-not-eligible": "当前不是学校开放日或上课与午休时段。",
        "gag-removal-required": "当前处于口塞状态，需先移除口塞后才可进入。",
        "arm-restraint-removal-required": "双臂均被束缚，需先解除手臂束缚后才可进入。",
        "inventory-adapter-required": "缺少已持有的可用食材样本，需要只读库存事务校验。",
        "natural-source-preempted": "当前入口被更高优先级的原生状态或危机剧情抢占。",
        "native-inventory-adapter-unavailable": "原生库存事务适配器尚未加载。",
        "native-inventory-api-unavailable": "游戏未提供所需的原生食材库存读取接口。",
        "foodstuff-inventory-unavailable": "无法读取游戏当前食材库存。",
        "foodstuff-catalog-unavailable": "无法读取游戏食材目录定义。",
        "foodstuff-catalog-entry-unavailable": "食材目录中缺少所选食材的定义条目。",
        "foodstuff-sample-unavailable": "当前背包中没有可用于摆摊试吃的食材样本。",
        "invalid-requirement": "启动配方的条件定义格式无效。",
        "remedy-does-not-satisfy": "自动补齐后仍无法满足前置条件。",
        "invalid-operand": "条件规则中的操作数配置无效。",
        "missing-state": "缺少判断条件所需的游戏状态字段。",
        "unsupported-condition": "包含当前规划器不支持的条件判断类型。",
        "invalid-number": "条件所需的数值状态未初始化或不是有效数字。",
        "invalid-set": "条件集合配置无效。",
        "invalid-collection": "条件待检集合类型无效（需为字符串或数组）。",
        "invalid-boundary": "自动补齐边界值配置无效。",
        "unsupported-remedy": "该前置条件无法安全自动补齐，需在游戏内手动满足。",
        "path-not-allowlisted": "自动补齐路径不在允许修改的安全白名单内。",
        "conflicting-remedy": "多个前置条件对同一变量产生了冲突的修改请求。",
        "conditions-unresolved": "尚有未满足的前置条件，无法启动该事件入口。",
        "runtime-adapter-unavailable": "剧情事务运行时或适配器尚未就绪。",
        "stale-transaction": "启动事务已过期或被取消。",
        "post-apply-validation": "前置状态写入后的校验未通过，已自动回滚。",
        "entry-trigger-rejected": "入口触发动作未通过安全校验，已自动回滚。",
        "passage-display-trigger-rejected": "目标页面展示时的状态触发失败，已自动回滚。",
        "entry-display-trigger-rejected": "入口展示钩子执行失败，已自动回滚。",
        "story-start-validation": "进入目标剧情开头后的状态校验未通过，已自动回滚。",
        "unknown-lifecycle-phase": "未知的剧情启动生命周期阶段。",
        "lifecycle-error": "剧情启动生命周期执行出错，已自动回滚。",
        "launch-timeout": "等待进入目标剧情超时，已自动回滚。",
        "transaction-pending": "当前已有正在进行的启动事务，请勿重复触发。",
        "invalid-plan": "启动计划结构无效。",
        "pre-navigation-rejected": "导航前前置校验未通过，已自动回滚。",
        "transaction-terminated": "启动事务已被终止。",
        "navigation-error": "执行剧情跳转时发生错误，已自动回滚。",
        "unknown-diagnostic": "发生未知诊断错误。",
        "already-met": "条件已满足。",
    });

    function diagnosticText(diagnostic) {
        const code = diagnostic?.code || "unknown-diagnostic";
        const base = DIAGNOSTIC_LABELS[code];
        if (code === "inspect-failed" && diagnostic?.message) {
            return `${base} ${diagnostic.message}`;
        }
        if (code === "pool-pin-target-absent" && (diagnostic?.pinId || Array.isArray(diagnostic?.availablePoolIds))) {
            const available = Array.isArray(diagnostic.availablePoolIds) && diagnostic.availablePoolIds.length
                ? diagnostic.availablePoolIds.join(", ")
                : "空";
            return `${base}（目标：${diagnostic.pinId || "未知"}；当前候选池：${available}）`;
        }
        if (base && diagnostic?.passage && [
            "story-start-unavailable",
            "entry-passage-unavailable",
            "mine-continuation-unavailable",
            "container-passage-unavailable",
            "follow-passage-unavailable",
        ].includes(code)) {
            return `${base}（页面：${diagnostic.passage}）`;
        }
        if (base && code === "foodstuff-catalog-entry-unavailable" && diagnostic?.key) {
            return `${base}（食材：${diagnostic.key}）`;
        }
        if (base) return base;
        if (typeof diagnostic?.message === "string" && diagnostic.message.trim()) {
            return diagnostic.message.trim();
        }
        return "存在未满足的前置条件或运行环境限制，请检查相关状态后重试。";
    }

    function writeText(write) {
        const schema = resolveRecipeSchema();
        if (typeof schema?.formatWriteEntry === "function") return schema.formatWriteEntry(write);
        if (!write || typeof write.path !== "string") return "";
        let value;
        try { value = JSON.stringify(write.value); } catch { value = String(write.value); }
        return `${write.path} -> ${value}`;
    }

    function summarizeWritesForConfirm(writes, dependencies, limit = 8) {
        const schema = resolveRecipeSchema(dependencies);
        if (typeof schema?.formatWriteSummary === "function") return schema.formatWriteSummary(writes, limit);
        if (!Array.isArray(writes) || writes.length === 0) return "";
        return writes.slice(0, limit).map(write => `- ${writeText(write)}`).filter(Boolean).join("\n");
    }

    function resolveTrigger(def, recipe, dependencies) {
        const schema = resolveRecipeSchema(dependencies);
        if (schema && typeof schema.resolveTriggerTarget === "function") {
            return schema.resolveTriggerTarget({ ...def, ...recipe, trigger: recipe?.trigger || def?.trigger });
        }
        const trigger = recipe?.trigger || {};
        const kind = trigger.kind || "passage";
        if (kind === "pool-pin") {
            return {
                kind,
                pool: trigger.pool || trigger.poolName || trigger.poolPassage || trigger.poolWidget || trigger.entryPassage || def?.entryPassage || "",
                pinId: trigger.pinId || trigger.poolEventId || trigger.event || trigger.target || trigger.eventId || "",
            };
        }
        if (kind === "widget") {
            return {
                kind,
                widget: trigger.widgetName || trigger.widget || trigger.target || "",
            };
        }
        const entryPassage = trigger.entryPassage || def?.entryPassage || trigger.passage || trigger.target || "";
        const storyStart = trigger.storyStart || def?.storyStart || trigger.passage || trigger.target || "";
        return { kind, entryPassage, storyStart };
    }

    function buildLaunchFailureNotice(def, recipe, result) {
        const title = def?.titleZhCN || def?.title || def?.eventId || "当前事件入口";
        const rawDiagnostics = [];
        if (Array.isArray(result?.diagnostics) && result.diagnostics.length) {
            rawDiagnostics.push(...result.diagnostics);
        } else if (result?.diagnostic) {
            rawDiagnostics.push(result.diagnostic);
        } else if (Array.isArray(result?.inspected?.diagnostics) && result.inspected.diagnostics.length) {
            rawDiagnostics.push(...result.inspected.diagnostics);
        } else {
            const fallbackCode = result?.detailReason || result?.reason || "launch-failed";
            rawDiagnostics.push({ code: fallbackCode, message: result?.error });
        }
        const messages = rawDiagnostics.map(diagnosticText).filter(Boolean);
        return {
            eventId: def?.eventId || recipe?.eventId || null,
            title,
            messages: messages.length ? messages : ["进入剧情失败。"],
            rolledBack: result?.rolledBack === true,
        };
    }

    function interactionFormsList(dependencies) {
        const schema = resolveRecipeSchema(dependencies);
        return Array.isArray(schema?.INTERACTION_FORMS) && schema.INTERACTION_FORMS.length
            ? schema.INTERACTION_FORMS
            : DEFAULT_INTERACTION_FORMS;
    }

    function interactionFormMap(dependencies) {
        return new Map(interactionFormsList(dependencies).map(form => [form.id, form]));
    }

    function isPlainObject(value) {
        return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }

    function isNativeV2Recipe(entry) {
        return Boolean(entry && (entry.schemaVersion === 2 || (isPlainObject(entry.trigger) && typeof entry.playabilityTier === "string")));
    }

    function normalizeEntry(entry, dependencies) {
        if (!entry || typeof entry !== "object") return entry;
        if (Object.isFrozen(entry) && normalizedCache.has(entry)) {
            return normalizedCache.get(entry);
        }
        const schema = resolveRecipeSchema(dependencies);
        const normalized = schema && typeof schema.normalizeRecipe === "function"
            ? schema.normalizeRecipe(entry)
            : entry;
        if (Object.isFrozen(entry)) {
            normalizedCache.set(entry, normalized);
        }
        return normalized;
    }

    function rawDefinitions(dependencies) {
        if (Array.isArray(dependencies?.events)) return dependencies.events;
        if (Array.isArray(dependencies?.recipes)) return dependencies.recipes;
        if (Array.isArray(dependencies?.catalog?.EVENTS)) return dependencies.catalog.EVENTS;
        if (typeof window !== "undefined" && Array.isArray(window.setup?.CEStoryCatalog?.EVENTS)
            && window.setup.CEStoryCatalog.EVENTS.length > 0) {
            return window.setup.CEStoryCatalog.EVENTS;
        }
        return defaultEventDefinitions();
    }

    function resolveChastityOverride(dependencies) {
        const supplied = typeof dependencies?.chastityOverride === "function"
            ? dependencies.chastityOverride()
            : dependencies?.chastityOverride;
        return supplied
            || (typeof window !== "undefined" ? window.setup?.CEStoryChastityOverride : null)
            || nodeChastityOverride;
    }

    function isChastityEntry(entry, dependencies) {
        const helper = resolveChastityOverride(dependencies);
        if (helper && typeof helper.isChastityEntry === "function") {
            return helper.isChastityEntry(entry);
        }
        if (!entry || typeof entry !== "object") return false;
        const tags = Array.isArray(entry.tags) ? entry.tags : [];
        if (tags.some(tag => {
            const lower = String(tag || "").trim().toLocaleLowerCase();
            return lower === "chastity" || tag === "贞操带";
        })) {
            return true;
        }
        return Boolean(entry.setup?.chastity);
    }

    function displayTags(entry) {
        const rawTags = Array.isArray(entry?.tags) ? entry.tags : [];
        const labels = [];
        const seen = new Set();
        const pushLabel = label => {
            if (!label || seen.has(label)) return;
            seen.add(label);
            labels.push(label);
        };
        for (const tag of rawTags) {
            const trimmed = String(tag || "").trim();
            if (!trimmed) continue;
            if (trimmed.toLocaleLowerCase() === "chastity") pushLabel("贞操带");
            else pushLabel(trimmed);
        }
        if (entry?.setup?.chastity && !seen.has("贞操带")) {
            pushLabel("贞操带");
        }
        return labels;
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

    function shouldUseRecipeRunner(rawDefinition, recipe, dependencies, mode) {
        const runner = resolveRecipeRunner(dependencies);
        if (!runner || typeof runner.inspect !== "function" || typeof runner.launch !== "function") {
            return false;
        }
        if (isNativeV2Recipe(rawDefinition)) return true;
        if (mode === "sandbox") return true;
        const hasLegacy = Boolean(adapterFor(rawDefinition, dependencies));
        return !hasLegacy;
    }

    function inspectViaRunner(rawDefinition, recipe, runner, mode) {
        try {
            const plan = runner.inspect(recipe, { mode });
            const diagnostics = Array.isArray(plan?.diagnostics) ? [...plan.diagnostics] : [];
            return {
                definition: rawDefinition,
                recipe,
                mode: plan?.mode || mode,
                plan,
                diagnostics,
                canLaunch: plan?.ok === true,
                versionAssessment: plan?.versionAssessment || null,
            };
        } catch (error) {
            return {
                definition: rawDefinition,
                recipe,
                mode,
                plan: null,
                diagnostics: [{
                    requirementId: null,
                    code: "inspect-failed",
                    message: String(error?.message || error),
                }],
                canLaunch: false,
                versionAssessment: null,
            };
        }
    }

    function inspectEvent(definition, dependencies = {}, options = {}) {
        const recipe = normalizeEntry(definition, dependencies);
        const mode = options.mode || dependencies.mode || recipe?.defaultMode || "live";
        if (shouldUseRecipeRunner(definition, recipe, dependencies, mode)) {
            return inspectViaRunner(definition, recipe, resolveRecipeRunner(dependencies), mode);
        }

        const actualVersion = gameVersionOf(dependencies);
        const policy = resolveVersionPolicy(dependencies);
        if (!policy || typeof policy.assessHostVersion !== "function") {
            return {
                definition,
                recipe,
                mode,
                plan: null,
                diagnostics: [{ requirementId: null, code: "version-policy-unavailable" }],
                canLaunch: false,
                versionAssessment: null,
            };
        }
        const catalogVersion = definition.gameVersion || recipe?.gameVersion || policy.BASELINE_VERSION;
        if (!policy.validateCatalogVersion(catalogVersion)) {
            return {
                definition,
                recipe,
                mode,
                plan: null,
                diagnostics: [{
                    requirementId: null,
                    code: "unsupported-catalog-version",
                    expected: policy.BASELINE_VERSION,
                    actual: catalogVersion || null,
                }],
                canLaunch: false,
                versionAssessment: null,
            };
        }
        const versionAssessment = policy.assessHostVersion(actualVersion, catalogVersion);
        if (!versionAssessment.supported) {
            const diagnostic = {
                requirementId: null,
                code: "game-version-mismatch",
                reason: versionAssessment.code,
                expected: catalogVersion,
                actual: actualVersion || null,
                supportedRange: versionAssessment.range,
            };
            return { definition, recipe, mode, plan: null, diagnostics: [diagnostic], canLaunch: false, versionAssessment };
        }
        const adapter = adapterFor(definition, dependencies);
        if (!adapter || typeof adapter.inspect !== "function" || typeof adapter.launch !== "function") {
            return {
                definition,
                recipe,
                mode,
                plan: null,
                diagnostics: [{ requirementId: null, code: "adapter-unavailable" }],
                canLaunch: false,
                versionAssessment,
            };
        }
        try {
            const plan = adapter.inspect();
            const diagnostics = Array.isArray(plan?.diagnostics) ? [...plan.diagnostics] : [];
            if (!isNativeV2Recipe(definition)) {
                const allowUnverifiedForTesting = testingModeEnabled(dependencies);
                const allowDirectEntry = definition.directEntry === true && dependencies.allowDirectEntry === true;
                if (definition.adaptationStatus !== "verified" && !allowDirectEntry && !allowUnverifiedForTesting) {
                    return {
                        definition,
                        recipe,
                        mode,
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
            }
            return { definition, recipe, mode, plan, diagnostics, canLaunch: plan?.ok === true, versionAssessment };
        } catch (error) {
            return {
                definition,
                recipe,
                mode,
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
        return rawDefinitions(dependencies).map(definition => inspectEvent(definition, dependencies));
    }

    function findDefinitionByEventId(definitions, eventId) {
        const exact = definitions.find(event => event.eventId === eventId);
        if (exact) return exact;
        return definitions.find(event =>
            event.legacyEventId === eventId
            || (Array.isArray(event.legacyEventIds) && event.legacyEventIds.includes(eventId))
            || (Array.isArray(event.aliases) && event.aliases.includes(eventId))
        ) || null;
    }

    function launchEvent(eventId, dependencies = {}, options = {}) {
        const definitions = rawDefinitions(dependencies);
        const definition = findDefinitionByEventId(definitions, eventId);
        if (!definition) return { ok: false, reason: "event-not-found" };

        const recipe = normalizeEntry(definition, dependencies);
        const mode = options.mode || dependencies.mode || recipe?.defaultMode || "live";
        const inspected = inspectEvent(definition, dependencies, { mode });
        if (!inspected.canLaunch) return { ok: false, reason: "conditions-unresolved", inspected };

        if (shouldUseRecipeRunner(definition, recipe, dependencies, mode)) {
            const runner = resolveRecipeRunner(dependencies);
            return runner.launch(recipe, {
                mode,
                confirmRisk: dependencies.confirmRisk,
                confirmChastityEquip: options.confirmChastityEquip ?? dependencies.confirmChastityEquip,
                verify: options.verify,
            });
        }

        if (["R2", "R3"].includes(definition.riskLevel)
            && (typeof dependencies.confirmRisk !== "function"
                || dependencies.confirmRisk(definition, { writes: inspected.plan?.writes || [], mode }) !== true)) {
            return { ok: false, reason: "confirmation-required", inspected };
        }
        return adapterFor(definition, dependencies).launch();
    }

    function uniqueStrings(list) {
        if (!Array.isArray(list)) return [];
        const out = [];
        const seen = new Set();
        for (const value of list) {
            if (typeof value !== "string") continue;
            const trimmed = value.trim();
            if (!trimmed || seen.has(trimmed)) continue;
            seen.add(trimmed);
            out.push(trimmed);
        }
        return out;
    }

    function normalizeEntryModes(raw) {
        if (!isPlainObject(raw)) return {};
        const out = {};
        for (const [eventId, mode] of Object.entries(raw)) {
            if (eventId && (mode === "sandbox" || mode === "live")) {
                out[eventId] = mode;
            }
        }
        return out;
    }

    function normalizeUiState(value = {}) {
        const src = isPlainObject(value) ? value : {};
        const formIds = DEFAULT_INTERACTION_FORMS.map(form => form.id);
        const rawTag = typeof src.tag === "string" && src.tag.trim() ? src.tag.trim() : "all";
        const chastityFlag = src.chastityOnly === true
            || src.chastity === true
            || rawTag === "贞操带"
            || rawTag.toLocaleLowerCase() === "chastity";
        const sliceLimit = Number.isInteger(src.sliceLimit) && src.sliceLimit > 0
            ? src.sliceLimit
            : DEFAULT_SLICE_LIMIT;

        return {
            uiVersion: 2,
            query: typeof src.query === "string" ? src.query : "",
            interactionForm: src.interactionForm === "all" || formIds.includes(src.interactionForm)
                ? src.interactionForm
                : "all",
            playabilityTier: PLAYABILITY_TIER_FILTERS.includes(src.playabilityTier)
                ? src.playabilityTier
                : "all",
            mode: MODE_FILTERS.includes(src.mode) ? src.mode : "all",
            risk: RISK_FILTERS.includes(src.risk) ? src.risk : "all",
            tag: chastityFlag && rawTag.toLocaleLowerCase() === "chastity" ? "贞操带" : rawTag,
            chastityOnly: chastityFlag,
            view: VIEW_FILTERS.includes(src.view) ? src.view : "all",
            favorites: uniqueStrings(src.favorites),
            recent: uniqueStrings(src.recent).slice(0, RECENT_LIMIT),
            expandedForms: uniqueStrings(src.expandedForms).filter(id => formIds.includes(id)),
            expandedGroups: uniqueStrings(src.expandedGroups),
            collapsedForms: uniqueStrings(src.collapsedForms).filter(id => formIds.includes(id)),
            collapsedGroups: uniqueStrings(src.collapsedGroups),
            entryModes: normalizeEntryModes(src.entryModes),
            sliceLimit,
        };
    }

    function buildLegacyAliasMap(definitions) {
        const aliasMap = new Map();
        if (!Array.isArray(definitions)) return aliasMap;
        for (const entry of definitions) {
            if (!entry || typeof entry.eventId !== "string") continue;
            if (typeof entry.legacyEventId === "string" && entry.legacyEventId.trim()) {
                aliasMap.set(entry.legacyEventId.trim(), entry.eventId);
            }
            if (Array.isArray(entry.legacyEventIds)) {
                for (const alias of entry.legacyEventIds) {
                    if (typeof alias === "string" && alias.trim()) {
                        aliasMap.set(alias.trim(), entry.eventId);
                    }
                }
            }
            if (Array.isArray(entry.aliases)) {
                for (const alias of entry.aliases) {
                    if (typeof alias === "string" && alias.trim()) {
                        aliasMap.set(alias.trim(), entry.eventId);
                    }
                }
            }
        }
        return aliasMap;
    }

    function migrateUiState(value = {}, definitions = defaultEventDefinitions()) {
        const src = isPlainObject(value) ? value : {};
        const normalized = normalizeUiState(src);
        const aliasMap = buildLegacyAliasMap(definitions);
        const mapIds = list => uniqueStrings(list.map(id => aliasMap.get(id) || id));

        normalized.favorites = mapIds(normalized.favorites);
        normalized.recent = mapIds(normalized.recent).slice(0, RECENT_LIMIT);
        if (Object.keys(normalized.entryModes).length > 0) {
            const mappedModes = {};
            for (const [id, mode] of Object.entries(normalized.entryModes)) {
                mappedModes[aliasMap.get(id) || id] = mode;
            }
            normalized.entryModes = mappedModes;
        }

        return normalized;
    }

    function definitionOf(item) {
        if (!item || typeof item !== "object") return null;
        return item.definition || item.recipe || item;
    }

    function recipeOf(item, dependencies) {
        if (!item || typeof item !== "object") return null;
        if (item.recipe && item.recipe.schemaVersion === 2) return item.recipe;
        const def = definitionOf(item);
        return normalizeEntry(def, dependencies);
    }

    function extractNpcSearchTokens(npcs, visited = new Set()) {
        if (!npcs) return [];
        if (typeof npcs === "string") return npcs.trim() ? [npcs] : [];
        if (typeof npcs !== "object") return [];
        if (visited.has(npcs)) return [];
        visited.add(npcs);
        if (Array.isArray(npcs)) {
            return npcs.flatMap(entry => extractNpcSearchTokens(entry, visited));
        }
        const out = [];
        for (const [key, value] of Object.entries(npcs)) {
            if (key === "NPCList") {
                out.push(...extractNpcSearchTokens(value, visited));
                continue;
            }
            if (key && !/^\d+$/.test(key)) out.push(key);
            if (typeof value === "string" && value.trim()) {
                out.push(value);
            } else if (isPlainObject(value)) {
                for (const field of ["name", "nam", "title", "description", "fullDescription", "type"]) {
                    if (typeof value[field] === "string" && value[field].trim()) {
                        out.push(value[field]);
                    }
                }
                if (value.NPCList) out.push(...extractNpcSearchTokens(value.NPCList, visited));
            }
        }
        return out;
    }

    function extractLocationSearchTokens(location, visited = new Set()) {
        if (!location) return [];
        if (typeof location === "string") return location.trim() ? [location] : [];
        if (typeof location !== "object") return [];
        if (visited.has(location)) return [];
        visited.add(location);
        if (Array.isArray(location)) {
            return location.flatMap(entry => extractLocationSearchTokens(entry, visited));
        }
        const out = [];
        for (const [key, value] of Object.entries(location)) {
            if (typeof value === "string" && value.trim()) {
                out.push(value);
            } else if ((value === true || value === 1) && key) {
                out.push(key);
            } else if (value && typeof value === "object") {
                out.push(...extractLocationSearchTokens(value, visited));
            }
        }
        return out;
    }

    function entrySearchHaystack(def, recipe, dependencies) {
        const formInfo = interactionFormMap(dependencies).get(recipe.interactionForm);
        const resolved = resolveTrigger(def, recipe, dependencies);
        const npcs = [
            ...extractNpcSearchTokens(recipe.setup?.npcs),
            ...extractNpcSearchTokens(def.npcs),
            ...extractNpcSearchTokens(def.npc),
        ];
        const locations = [
            ...extractLocationSearchTokens(recipe.setup?.location),
            ...extractLocationSearchTokens(def.location),
        ];
        const parts = [
            def.eventId,
            def.legacyEventId,
            ...(Array.isArray(def.legacyEventIds) ? def.legacyEventIds : []),
            def.seriesId,
            def.seriesTitle,
            def.seriesTitleZhCN,
            recipe.interactionForm,
            formInfo?.title,
            formInfo?.titleZhCN,
            recipe.groupId,
            recipe.groupTitle,
            recipe.groupTitleZhCN,
            def.title,
            def.titleZhCN,
            def.entryPassage,
            def.storyStart,
            resolved.pool,
            resolved.pinId,
            resolved.widget,
            resolved.entryPassage,
            resolved.storyStart,
            recipe.trigger?.passage,
            recipe.trigger?.pool,
            recipe.trigger?.poolPassage,
            recipe.trigger?.poolWidget,
            recipe.trigger?.pinId,
            recipe.trigger?.poolEventId,
            recipe.trigger?.widget,
            recipe.trigger?.widgetName,
            recipe.trigger?.entryPassage,
            recipe.trigger?.storyStart,
            ...locations,
            ...npcs,
            ...displayTags(recipe),
            ...(Array.isArray(recipe.tags) ? recipe.tags : []),
        ];
        return parts
            .filter(part => typeof part === "string" || (typeof part === "number" && Number.isFinite(part)))
            .map(part => String(part))
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase();
    }

    function cachedEntrySearchHaystack(def, recipe, dependencies) {
        const schema = resolveRecipeSchema(dependencies) || null;
        const localCache = dependencies?._haystackCache;
        if (localCache instanceof WeakMap && localCache.has(def)) {
            const cached = localCache.get(def);
            if (cached && cached.recipe === recipe && cached.schema === schema) {
                return cached.haystack;
            }
        }
        if (Object.isFrozen(def)) {
            const cached = frozenHaystackCache.get(def);
            if (cached && cached.recipe === recipe && cached.schema === schema) {
                return cached.haystack;
            }
        }
        const haystack = entrySearchHaystack(def, recipe, dependencies);
        if (localCache instanceof WeakMap) {
            localCache.set(def, { recipe, schema, haystack });
        }
        if (Object.isFrozen(def)) {
            frozenHaystackCache.set(def, { recipe, schema, haystack });
        }
        return haystack;
    }

    function filterItems(items, value = {}, dependencies = {}) {
        const state = normalizeUiState(value);
        const query = state.query.trim().toLocaleLowerCase();
        const ids = state.view === "favorites" ? new Set(state.favorites)
            : state.view === "recent" ? new Set(state.recent) : null;

        const result = items.filter(item => {
            const def = definitionOf(item);
            const recipe = recipeOf(item, dependencies);
            if (!def || !recipe) return false;
            const effectiveMode = state.entryModes[def.eventId] || recipe.defaultMode;

            if (ids && !ids.has(def.eventId)) return false;
            if (state.interactionForm !== "all" && recipe.interactionForm !== state.interactionForm) return false;
            if (state.playabilityTier !== "all" && recipe.playabilityTier !== state.playabilityTier) return false;
            if (state.mode !== "all" && effectiveMode !== state.mode) return false;
            if (state.risk !== "all" && def.riskLevel !== state.risk) return false;
            if (state.chastityOnly && !isChastityEntry(recipe, dependencies)) return false;
            if (state.tag !== "all") {
                if (state.tag === "贞操带" || state.tag.toLocaleLowerCase() === "chastity") {
                    if (!isChastityEntry(recipe, dependencies)) return false;
                } else if (!(Array.isArray(recipe.tags) && recipe.tags.includes(state.tag))) {
                    return false;
                }
            }
            if (!query) return true;
            return cachedEntrySearchHaystack(def, recipe, dependencies).includes(query);
        });

        if (state.view === "recent") {
            const order = new Map(state.recent.map((id, index) => [id, index]));
            result.sort((a, b) => order.get(definitionOf(a).eventId) - order.get(definitionOf(b).eventId));
        }
        return result;
    }

    function groupBySeries(items) {
        const groups = new Map();
        for (const item of items) {
            const d = definitionOf(item);
            if (!d) continue;
            const seriesId = d.seriesId || d.groupId;
            if (!groups.has(seriesId)) {
                groups.set(seriesId, {
                    seriesId,
                    title: d.seriesTitle || d.groupTitle || seriesId,
                    titleZhCN: d.seriesTitleZhCN || d.groupTitleZhCN || d.seriesTitle || seriesId,
                    items: [],
                });
            }
            groups.get(seriesId).items.push(item);
        }
        return [...groups.values()];
    }

    function groupByInteractionForm(items, dependencies = {}) {
        const forms = interactionFormsList(dependencies);
        const buckets = new Map(forms.map(form => [form.id, {
            interactionForm: form.id,
            title: form.title,
            titleZhCN: form.titleZhCN,
            order: form.order,
            total: 0,
            l2Count: 0,
            l1Count: 0,
            groupMap: new Map(),
            items: [],
        }]));

        for (const item of items) {
            const recipe = recipeOf(item, dependencies);
            if (!recipe) continue;
            const formId = buckets.has(recipe.interactionForm) ? recipe.interactionForm : "random-encounter";
            const bucket = buckets.get(formId);
            bucket.items.push(item);
            bucket.total += 1;
            if (recipe.playabilityTier === "L2") bucket.l2Count += 1;
            else bucket.l1Count += 1;

            const groupId = recipe.groupId || recipe.seriesId || "default";
            if (!bucket.groupMap.has(groupId)) {
                bucket.groupMap.set(groupId, {
                    groupId,
                    groupTitle: recipe.groupTitle || recipe.seriesTitle || groupId,
                    groupTitleZhCN: recipe.groupTitleZhCN || recipe.seriesTitleZhCN || recipe.groupTitle || groupId,
                    interactionForm: formId,
                    total: 0,
                    l2Count: 0,
                    l1Count: 0,
                    items: [],
                });
            }
            const group = bucket.groupMap.get(groupId);
            group.items.push(item);
            group.total += 1;
            if (recipe.playabilityTier === "L2") group.l2Count += 1;
            else group.l1Count += 1;
        }

        return [...buckets.values()].map(bucket => ({
            interactionForm: bucket.interactionForm,
            title: bucket.title,
            titleZhCN: bucket.titleZhCN,
            order: bucket.order,
            total: bucket.total,
            l2Count: bucket.l2Count,
            l1Count: bucket.l1Count,
            groups: [...bucket.groupMap.values()],
            items: bucket.items,
        }));
    }

    function toggleFavorite(value, eventId) {
        const state = normalizeUiState(value);
        state.favorites = state.favorites.includes(eventId)
            ? state.favorites.filter(id => id !== eventId)
            : [eventId, ...state.favorites];
        return state;
    }

    function recordRecent(value, eventId) {
        const state = normalizeUiState(value);
        state.recent = [eventId, ...state.recent.filter(id => id !== eventId)].slice(0, RECENT_LIMIT);
        return state;
    }

    function toggleEntryMode(value, eventId, defaultMode = "live") {
        const state = normalizeUiState(value);
        const current = state.entryModes[eventId] || defaultMode;
        const next = current === "sandbox" ? "live" : "sandbox";
        state.entryModes = { ...state.entryModes, [eventId]: next };
        return state;
    }

    function toggleListId(list, id) {
        return list.includes(id) ? list.filter(item => item !== id) : [...list, id];
    }

    function hasAutoExpandCondition(state) {
        return Boolean(
            state.query.trim().length > 0
            || state.view !== "all"
            || state.chastityOnly
        );
    }

    function toggleExpandCollapse(expandedList, collapsedList, id, currentlyOpen, canAutoOpen) {
        if (currentlyOpen) {
            return {
                expanded: expandedList.filter(item => item !== id),
                collapsed: canAutoOpen
                    ? uniqueStrings([...collapsedList, id])
                    : collapsedList.filter(item => item !== id),
            };
        }
        return {
            expanded: !canAutoOpen
                ? uniqueStrings([...expandedList, id])
                : expandedList,
            collapsed: collapsedList.filter(item => item !== id),
        };
    }

    function element(document, tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text != null) node.textContent = text;
        return node;
    }

    function setAttr(node, name, value) {
        if (node && typeof node.setAttribute === "function") {
            node.setAttribute(name, String(value));
        }
    }

    function triggerSummaryText(def, recipe, dependencies) {
        const resolved = resolveTrigger(def, recipe, dependencies);
        if (resolved.kind === "pool-pin") {
            return `池内点播：${resolved.pool} -> ${resolved.pinId}`;
        }
        if (resolved.kind === "widget") {
            return `组件触发：${resolved.widget}`;
        }
        return `入口：${resolved.entryPassage} · 剧情开头：${resolved.storyStart}`;
    }

    function renderEvent(document, item, state, onLaunch, onFavorite, onToggleMode, dependencies = {}, launchFailure = null) {
        const def = item.definition;
        const recipe = item.recipe || normalizeEntry(def, dependencies);
        const effectiveMode = item.mode || state.entryModes?.[def.eventId] || recipe.defaultMode || "live";
        const formInfo = interactionFormMap(dependencies).get(recipe.interactionForm);

        const card = element(document, "section", "dol-section-block CE-story-event");
        setAttr(card, "data-event-id", def.eventId);

        card.appendChild(element(
            document,
            "div",
            "dol-desc CE-story-entry-meta",
            `交互形态：${formInfo?.titleZhCN || recipe.interactionForm} · 分组：${recipe.groupTitleZhCN || recipe.groupTitle || recipe.groupId}`
        ));

        const heading = element(document, "div", "dol-label CE-story-entry-heading");
        const titleText = def.titleZhCN && def.title && def.titleZhCN !== def.title
            ? `${def.titleZhCN} / ${def.title}`
            : (def.titleZhCN || def.title || def.eventId);
        heading.appendChild(element(document, "span", "CE-story-entry-title", titleText));
        card.appendChild(heading);

        const badges = element(document, "div", "CE-story-badges");
        badges.appendChild(element(
            document,
            "span",
            `CE-story-badge CE-story-tier-badge CE-story-tier-${recipe.playabilityTier}`,
            `体验等级 ${recipe.playabilityTier}`
        ));
        if (recipe.playabilityTier === "L2") {
            const verificationMode = recipe.verificationMode || "simulated-host";
            const verificationLabel = VERIFICATION_MODE_LABELS[verificationMode] || VERIFICATION_MODE_LABELS["simulated-host"];
            badges.appendChild(element(
                document,
                "span",
                `CE-story-badge CE-story-verification-badge CE-story-verification-${verificationMode}`,
                verificationLabel
            ));
        }
        badges.appendChild(element(
            document,
            "span",
            `CE-story-badge CE-story-mode-badge CE-story-mode-${effectiveMode}`,
            MODE_LABELS[effectiveMode] || effectiveMode
        ));
        badges.appendChild(element(
            document,
            "span",
            `CE-story-badge CE-story-risk-badge CE-story-risk-${def.riskLevel} dol-red`,
            def.riskLevel
        ));
        for (const tagLabel of displayTags(recipe)) {
            badges.appendChild(element(
                document,
                "span",
                `CE-story-badge CE-story-tag-badge${tagLabel === "贞操带" ? " CE-story-tag-chastity" : ""}`,
                tagLabel
            ));
        }
        card.appendChild(badges);

        if (item.versionAssessment?.status === "ignored") {
            card.appendChild(element(document, "div", "dol-status",
                `宿主版本号已忽略：${item.versionAssessment.actual ?? "未知"}；仅按实际运行能力检查`));
        }

        card.appendChild(element(
            document,
            "div",
            "dol-desc CE-story-trigger-info",
            triggerSummaryText(def, recipe, dependencies)
        ));

        card.appendChild(element(
            document,
            "div",
            item.canLaunch ? "dol-green" : "dol-status",
            item.canLaunch ? "当前条件可满足" : "当前条件未满足"
        ));

        if (Array.isArray(item.diagnostics) && item.diagnostics.length) {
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

        const actions = element(document, "div", "CE-story-event-actions");
        if (typeof onToggleMode === "function") {
            const nextMode = effectiveMode === "sandbox" ? "live" : "sandbox";
            const modeBtn = element(
                document,
                "button",
                "dol-btn small CE-story-mode-toggle",
                `切换为${MODE_LABELS[nextMode]}`
            );
            modeBtn.type = "button";
            setAttr(modeBtn, "data-mode", effectiveMode);
            modeBtn.onclick = () => onToggleMode(def.eventId, recipe.defaultMode);
            actions.appendChild(modeBtn);
        }

        const favorite = element(document, "button", "dol-btn small CE-story-favorite",
            state.favorites.includes(def.eventId) ? "取消收藏" : "收藏");
        favorite.type = "button";
        favorite.onclick = () => onFavorite(def.eventId);
        actions.appendChild(favorite);

        const button = element(document, "button", "dol-btn dol-gold-btn CE-story-launch", "进入剧情");
        button.type = "button";
        button.disabled = !item.canLaunch;
        button.onclick = () => onLaunch(def.eventId, effectiveMode);
        actions.appendChild(button);

        card.appendChild(actions);

        if (launchFailure && launchFailure.eventId === def.eventId) {
            const suffix = launchFailure.rolledBack ? "（状态已自动回滚）" : "";
            card.appendChild(element(
                document,
                "div",
                "dol-red CE-story-launch-error",
                `启动失败：${launchFailure.messages.join("；")}${suffix}`
            ));
        }

        return card;
    }

    function renderLaunchFailureBanner(document, body, launchFailure) {
        if (!launchFailure || !Array.isArray(launchFailure.messages) || !launchFailure.messages.length) return;
        const suffix = launchFailure.rolledBack ? "（已自动回滚状态）" : "";
        const banner = element(document, "div", "dol-section dol-red CE-story-launch-status");
        banner.appendChild(element(
            document,
            "div",
            "CE-story-launch-status-title",
            `「${launchFailure.title}」启动失败：${launchFailure.messages.join("；")}${suffix}`
        ));
        body.appendChild(banner);
    }

    function renderSandboxBanner(document, body, dependencies, rerender) {
        const sandbox = resolveSandbox(dependencies);
        if (!sandbox || typeof sandbox.isActive !== "function" || !sandbox.isActive()) return;

        const info = typeof sandbox.getState === "function" ? sandbox.getState() : {};
        const banner = element(document, "div", "dol-section CE-story-sandbox-status");
        banner.appendChild(element(
            document,
            "div",
            "dol-gold CE-story-sandbox-status-title",
            `沙盒试玩中 · ${info.title || info.eventId || "当前事件入口"}`
        ));
        banner.appendChild(element(
            document,
            "div",
            "dol-desc CE-story-sandbox-status-notice",
            "成就写入已屏蔽；请勿在沙盒试玩期间覆盖正常存档，退出即可完整还原原档。"
        ));

        const actions = element(document, "div", "CE-story-sandbox-status-actions");
        const exitBtn = element(document, "button", "dol-btn dol-gold-btn small CE-story-sandbox-exit-btn", "退出并还原原档");
        exitBtn.type = "button";
        exitBtn.onclick = () => {
            const beforeExitUi = typeof dependencies.saveUiState === "function" && dependencies.uiState !== undefined
                ? migrateUiState(dependencies.uiState, rawDefinitions(dependencies))
                : null;
            if (typeof sandbox.exit === "function") sandbox.exit();
            if (beforeExitUi && typeof dependencies.saveUiState === "function") {
                const afterExitUi = migrateUiState(dependencies.uiState, rawDefinitions(dependencies));
                dependencies.saveUiState({
                    ...afterExitUi,
                    favorites: beforeExitUi.favorites,
                    recent: beforeExitUi.recent,
                    entryModes: beforeExitUi.entryModes,
                });
            }
            rerender();
        };
        actions.appendChild(exitBtn);

        if (info.allowCommit === true && typeof sandbox.commit === "function") {
            const commitBtn = element(document, "button", "dol-btn small CE-story-sandbox-commit-btn", "解除沙盒并保留当前状态");
            commitBtn.type = "button";
            commitBtn.onclick = () => {
                sandbox.commit();
                rerender();
            };
            actions.appendChild(commitBtn);
        }

        banner.appendChild(actions);
        body.appendChild(banner);

        if (typeof sandbox.renderBar === "function") {
            const barId = sandbox.BAR_ID || "CE-story-sandbox-bar";
            const existing = typeof document.getElementById === "function" ? document.getElementById(barId) : null;
            if (!existing) sandbox.renderBar();
        }
    }

    function computeAutoExpanded(filteredForms, totalMatched, state) {
        const autoForms = new Set();
        const autoGroups = new Set();
        let autoTruncated = false;
        const hasQuery = state.query.trim().length > 0;
        const smallViewMatch = (state.view !== "all" || state.chastityOnly) && totalMatched > 0 && totalMatched <= AUTO_EXPAND_MAX_ITEMS;

        if (!hasQuery && !smallViewMatch) {
            return { autoForms, autoGroups, autoTruncated };
        }

        let budget = state.sliceLimit;
        for (const form of filteredForms) {
            if (state.interactionForm !== "all" && form.interactionForm !== state.interactionForm) continue;
            for (const group of form.groups) {
                if (budget <= 0) {
                    autoTruncated = true;
                    break;
                }
                autoForms.add(form.interactionForm);
                autoGroups.add(group.groupId);
                budget -= group.items.length;
                if (budget < 0) autoTruncated = true;
            }
            if (autoTruncated) break;
        }
        return { autoForms, autoGroups, autoTruncated };
    }

    function createSelect(document, className, options, currentValue, onChange) {
        const select = element(document, "select", className);
        for (const [value, label] of options) {
            const option = element(document, "option", "", label);
            option.value = value;
            option.selected = value === currentValue;
            select.appendChild(option);
        }
        select.value = currentValue;
        select.onchange = () => onChange(select.value);
        return select;
    }

    function syncSelectValue(select, currentValue) {
        if (!select) return;
        select.value = currentValue;
        for (const child of select.children || []) {
            child.selected = child.value === currentValue;
        }
    }

    function isMountedInTarget(target, root) {
        if (!target || !root) return false;
        if (typeof target.contains === "function") {
            try {
                if (target.contains(root)) return true;
            } catch {
                // Fall through to children check for minimal fake DOM nodes.
            }
        }
        if (Array.isArray(target.children) && target.children.includes(root)) return true;
        return root.parentNode === target;
    }

    function createControlsView(document, view) {
        const controls = element(document, "div", "CE-story-controls");

        const search = element(document, "input", "CE-story-search");
        search.type = "search";
        search.value = view.state.query;
        search.placeholder = "搜索事件入口、ID、NPC 或地点";

        const scheduleSearch = () => {
            const rawDelay = view.dependencies?.searchDebounceMs;
            const delay = (typeof rawDelay === "number" && Number.isFinite(rawDelay) && rawDelay >= 0)
                ? rawDelay
                : DEFAULT_SEARCH_DEBOUNCE_MS;
            if (delay === 0 || typeof setTimeout !== "function") {
                view.clearSearchTimer();
                if (search.value !== view.state.query) {
                    view.update({ ...view.state, query: search.value }, { fromSearch: true });
                }
                return;
            }
            view.clearSearchTimer();
            view.hasPendingSearch = true;
            view.searchTimer = setTimeout(() => {
                view.searchTimer = null;
                if (!view.hasPendingSearch || view.isComposing || !isMountedInTarget(view.target, view.root)) return;
                view.hasPendingSearch = false;
                if (search.value !== view.state.query) {
                    view.update({ ...view.state, query: search.value }, { fromSearch: true });
                }
            }, delay);
        };

        const commitSearchNow = () => {
            view.clearSearchTimer();
            if (search.value !== view.state.query) {
                view.update({ ...view.state, query: search.value }, { fromSearch: true });
            }
        };

        search.oncompositionstart = () => {
            view.isComposing = true;
            view.clearSearchTimer();
        };
        search.oncompositionend = () => {
            view.isComposing = false;
            commitSearchNow();
        };
        search.oninput = event => {
            if (view.isComposing || event?.isComposing === true) return;
            scheduleSearch();
        };
        search.onchange = () => {
            if (!view.isComposing) commitSearchNow();
        };
        search.onsearch = () => {
            if (!view.isComposing) commitSearchNow();
        };
        controls.appendChild(search);

        const tierSelect = createSelect(
            document,
            "CE-story-tier-filter",
            [["all", "全部体验等级"], ["L2", "L2 完整闭环"], ["L1", "L1 可进入体验"]],
            view.state.playabilityTier,
            playabilityTier => view.update({ ...view.state, playabilityTier })
        );
        controls.appendChild(tierSelect);

        const modeSelect = createSelect(
            document,
            "CE-story-mode-filter",
            [["all", "全部模式"], ["sandbox", "沙盒试玩"], ["live", "就地触发"]],
            view.state.mode,
            mode => view.update({ ...view.state, mode })
        );
        controls.appendChild(modeSelect);

        const riskSelect = createSelect(
            document,
            "CE-story-risk-filter",
            RISK_FILTERS.map(value => [value, value === "all" ? "全部风险" : value]),
            view.state.risk,
            risk => view.update({ ...view.state, risk })
        );
        controls.appendChild(riskSelect);

        const chastityBtn = element(
            document,
            "button",
            `dol-btn small CE-story-chastity-filter${view.state.chastityOnly ? " active" : ""}`,
            "贞操带"
        );
        chastityBtn.type = "button";
        chastityBtn.onclick = () => view.update({
            ...view.state,
            chastityOnly: !view.state.chastityOnly,
            tag: !view.state.chastityOnly ? "贞操带" : "all",
        });
        controls.appendChild(chastityBtn);

        const viewButtons = [];
        for (const [value, label] of [["all", "全部"], ["favorites", "收藏"], ["recent", "最近"]]) {
            const viewBtn = element(
                document,
                "button",
                `dol-btn small CE-story-view${view.state.view === value ? " active" : ""}`,
                label
            );
            viewBtn.type = "button";
            viewBtn.onclick = () => view.update({ ...view.state, view: value });
            controls.appendChild(viewBtn);
            viewButtons.push({ value, node: viewBtn });
        }

        return {
            controlsEl: controls,
            searchInput: search,
            sync(state) {
                if (!view.isComposing && search.value !== state.query) {
                    search.value = state.query;
                }
                syncSelectValue(tierSelect, state.playabilityTier);
                syncSelectValue(modeSelect, state.mode);
                syncSelectValue(riskSelect, state.risk);
                chastityBtn.className = `dol-btn small CE-story-chastity-filter${state.chastityOnly ? " active" : ""}`;
                for (const item of viewButtons) {
                    item.node.className = `dol-btn small CE-story-view${state.view === item.value ? " active" : ""}`;
                }
            },
        };
    }

    function renderFormNavigationInto(document, navEl, allFormBuckets, state, update) {
        navEl.innerHTML = "";
        const totalL2 = allFormBuckets.reduce((sum, bucket) => sum + bucket.l2Count, 0);
        const totalAll = allFormBuckets.reduce((sum, bucket) => sum + bucket.total, 0);

        const allBtn = element(
            document,
            "button",
            `dol-btn small CE-story-form-tab${state.interactionForm === "all" ? " active" : ""}`,
            `全部形态 (${totalL2} / ${totalAll})`
        );
        allBtn.type = "button";
        setAttr(allBtn, "data-interaction-form", "all");
        allBtn.onclick = () => update({ ...state, interactionForm: "all" });
        navEl.appendChild(allBtn);

        for (const form of allFormBuckets) {
            const btn = element(
                document,
                "button",
                `dol-btn small CE-story-form-tab${state.interactionForm === form.interactionForm ? " active" : ""}`,
                `${form.titleZhCN} (${form.l2Count} / ${form.total})`
            );
            btn.type = "button";
            setAttr(btn, "data-interaction-form", form.interactionForm);
            btn.onclick = () => update({
                ...state,
                interactionForm: form.interactionForm,
                collapsedForms: state.collapsedForms.filter(id => id !== form.interactionForm),
            });
            navEl.appendChild(btn);
        }
    }

    function render(document, target, dependencies = {}, suppliedState, transientFailure = null) {
        if (!document || !target) return false;
        const definitions = rawDefinitions(dependencies);
        const resolveState = () => (suppliedState !== undefined
            ? normalizeUiState(suppliedState)
            : migrateUiState(dependencies.uiState, definitions));

        let view = mountedViews.get(target);
        if (!view || view.document !== document || !isMountedInTarget(target, view.root)) {
            if (view) view.clearSearchTimer();
            target.innerHTML = "";

            const root = element(document, "div", "dol-shadow CE-story-events");
            const header = element(document, "div", "dol-header");
            header.appendChild(element(document, "span", "dol-title", "剧情事件"));
            root.appendChild(header);

            const body = element(document, "div", "dol-body");
            const summaryEl = element(document, "div", "dol-desc CE-story-summary");
            const bannersEl = element(document, "div", "CE-story-banners");
            const navEl = element(document, "div", "CE-story-form-nav");
            const resultsEl = element(document, "div", "CE-story-results");

            view = {
                document,
                target,
                root,
                summaryEl,
                bannersEl,
                navEl,
                resultsEl,
                dependencies,
                state: resolveState(),
                transientFailure,
                hasExplicitSuppliedState: suppliedState !== undefined,
                isComposing: false,
                hasPendingSearch: false,
                searchTimer: null,
                localHaystackCache: new WeakMap(),
                lastDefinitions: null,
                lastDefinitionsLen: -1,
                controls: null,
                clearSearchTimer() {
                    if (view.searchTimer != null && typeof clearTimeout === "function") {
                        clearTimeout(view.searchTimer);
                    }
                    view.searchTimer = null;
                    view.hasPendingSearch = false;
                },
                update(next, options = {}) {
                    let nextState = next;
                    if (!options.fromSearch && view.hasPendingSearch && !view.isComposing && view.controls?.searchInput) {
                        view.clearSearchTimer();
                        nextState = { ...nextState, query: view.controls.searchInput.value };
                    }
                    const prevHadAuto = hasAutoExpandCondition(view.state);
                    view.state = normalizeUiState(nextState);
                    if (prevHadAuto && !hasAutoExpandCondition(view.state) && view.state.interactionForm === "all") {
                        view.state.collapsedForms = [];
                        view.state.collapsedGroups = [];
                    }
                    if (typeof view.dependencies.saveUiState === "function") {
                        view.dependencies.saveUiState(view.state);
                    }
                    view.transientFailure = null;
                    view.controls.sync(view.state);
                    view.renderDynamic();
                },
                rerender(nextFailure = null) {
                    if (!view.hasExplicitSuppliedState && view.dependencies.uiState !== undefined) {
                        const defs = rawDefinitions(view.dependencies);
                        view.state = migrateUiState(view.dependencies.uiState, defs);
                    }
                    view.transientFailure = nextFailure;
                    view.controls.sync(view.state);
                    view.renderDynamic();
                },
                renderDynamic() {
                    const currentDeps = view.dependencies;
                    const currentDefs = rawDefinitions(currentDeps);
                    if (view.lastDefinitions !== currentDefs || view.lastDefinitionsLen !== currentDefs.length) {
                        view.localHaystackCache = new WeakMap();
                        view.lastDefinitions = currentDefs;
                        view.lastDefinitionsLen = currentDefs.length;
                    }
                    const filterDeps = { ...currentDeps, _haystackCache: view.localHaystackCache };
                    const state = view.state;

                    const allItems = currentDefs.map(definition => ({
                        definition,
                        recipe: normalizeEntry(definition, currentDeps),
                    }));
                    const allFormBuckets = groupByInteractionForm(allItems, currentDeps);
                    const totalL2 = allFormBuckets.reduce((sum, row) => sum + row.l2Count, 0);
                    const totalL1 = allFormBuckets.reduce((sum, row) => sum + row.l1Count, 0);
                    const totalChastity = allItems.filter(item => isChastityEntry(item.recipe, currentDeps)).length;
                    view.summaryEl.textContent = `事件入口：${allItems.length} · 体验等级 L2：${totalL2} · L1：${totalL1} · 贞操带专题：${totalChastity}`;

                    view.bannersEl.innerHTML = "";
                    renderSandboxBanner(document, view.bannersEl, currentDeps, view.rerender);
                    renderLaunchFailureBanner(document, view.bannersEl, view.transientFailure);

                    renderFormNavigationInto(document, view.navEl, allFormBuckets, state, view.update);

                    const matchedItems = filterItems(allItems, state, filterDeps);
                    const filteredForms = groupByInteractionForm(matchedItems, currentDeps);

                    view.resultsEl.innerHTML = "";
                    view.resultsEl.appendChild(element(
                        document,
                        "div",
                        "dol-desc CE-story-match-count",
                        `匹配 ${matchedItems.length} / ${allItems.length} 个事件入口`
                    ));

                    if (!matchedItems.length) {
                        view.resultsEl.appendChild(element(document, "div", "dol-status CE-story-empty", "没有符合条件的事件入口。"));
                        return;
                    }

                    const { autoForms, autoGroups, autoTruncated } = computeAutoExpanded(filteredForms, matchedItems.length, state);
                    const expandedFormsSet = new Set(state.expandedForms);
                    const expandedGroupsSet = new Set(state.expandedGroups);
                    const collapsedFormsSet = new Set(state.collapsedForms);
                    const collapsedGroupsSet = new Set(state.collapsedGroups);
                    const tree = element(document, "div", "CE-story-tree");

                    let remainingBudget = state.sliceLimit;
                    let hasTruncated = autoTruncated;

                    for (const form of filteredForms) {
                        if (state.interactionForm !== "all" && form.interactionForm !== state.interactionForm) continue;
                        if (!form.total) continue;

                        const canAutoOpenForm = state.interactionForm !== "all" || autoForms.has(form.interactionForm);
                        const formOpen = !collapsedFormsSet.has(form.interactionForm)
                            && (canAutoOpenForm || expandedFormsSet.has(form.interactionForm));

                        const formSection = element(document, "details", "CE-story-form");
                        formSection.open = formOpen;
                        setAttr(formSection, "data-interaction-form", form.interactionForm);

                        const formSummary = element(
                            document,
                            "summary",
                            "dol-label CE-story-form-summary",
                            `${form.titleZhCN} · L2 ${form.l2Count} / 总数 ${form.total}`
                        );
                        formSummary.onclick = event => {
                            event?.preventDefault?.();
                            const toggled = toggleExpandCollapse(
                                state.expandedForms,
                                state.collapsedForms,
                                form.interactionForm,
                                formOpen,
                                canAutoOpenForm
                            );
                            view.update({
                                ...state,
                                expandedForms: toggled.expanded,
                                collapsedForms: toggled.collapsed,
                            });
                        };
                        formSection.appendChild(formSummary);

                        if (formOpen) {
                            for (const group of form.groups) {
                                const canAutoOpenGroup = autoGroups.has(group.groupId);
                                const groupOpen = !collapsedGroupsSet.has(group.groupId)
                                    && (canAutoOpenGroup || expandedGroupsSet.has(group.groupId));
                                const groupSection = element(document, "details", "CE-story-group CE-story-series");
                                groupSection.open = groupOpen;
                                setAttr(groupSection, "data-group-id", group.groupId);

                                const groupSummary = element(
                                    document,
                                    "summary",
                                    "dol-label CE-story-group-summary",
                                    `${group.groupTitleZhCN || group.groupTitle || group.groupId} · L2 ${group.l2Count} / 总数 ${group.total}`
                                );
                                groupSummary.onclick = event => {
                                    event?.preventDefault?.();
                                    const toggled = toggleExpandCollapse(
                                        state.expandedGroups,
                                        state.collapsedGroups,
                                        group.groupId,
                                        groupOpen,
                                        canAutoOpenGroup
                                    );
                                    view.update({
                                        ...state,
                                        expandedGroups: toggled.expanded,
                                        collapsedGroups: toggled.collapsed,
                                    });
                                };
                                groupSection.appendChild(groupSummary);

                                if (groupOpen) {
                                    const visibleCount = Math.min(group.items.length, Math.max(0, remainingBudget));
                                    for (let idx = 0; idx < visibleCount; idx += 1) {
                                        const entry = group.items[idx];
                                        const effectiveMode = state.entryModes[entry.definition.eventId] || entry.recipe.defaultMode;
                                        const inspected = inspectEvent(entry.definition, currentDeps, { mode: effectiveMode });
                                        groupSection.appendChild(renderEvent(
                                            document,
                                            inspected,
                                            state,
                                            (eventId, mode) => {
                                                const result = launchEvent(eventId, currentDeps, { mode });
                                                if (result?.ok === true) {
                                                    view.update(recordRecent(state, eventId));
                                                } else {
                                                    view.rerender(buildLaunchFailureNotice(entry.definition, entry.recipe, result));
                                                }
                                                return result;
                                            },
                                            eventId => view.update(toggleFavorite(state, eventId)),
                                            (eventId, defaultMode) => view.update(toggleEntryMode(state, eventId, defaultMode)),
                                            currentDeps,
                                            view.transientFailure
                                        ));
                                    }
                                    remainingBudget -= visibleCount;
                                    if (visibleCount < group.items.length) {
                                        hasTruncated = true;
                                    }
                                }

                                formSection.appendChild(groupSection);
                            }
                        }

                        tree.appendChild(formSection);
                    }

                    if (hasTruncated) {
                        const loadMore = element(
                            document,
                            "button",
                            "dol-btn small CE-story-load-more",
                            `显示更多事件入口（当前上限 ${state.sliceLimit}）`
                        );
                        loadMore.type = "button";
                        loadMore.onclick = () => view.update({ ...state, sliceLimit: state.sliceLimit + DEFAULT_SLICE_LIMIT });
                        tree.appendChild(loadMore);
                    }

                    view.resultsEl.appendChild(tree);
                },
            };

            view.controls = createControlsView(document, view);
            body.appendChild(summaryEl);
            body.appendChild(bannersEl);
            body.appendChild(view.controls.controlsEl);
            body.appendChild(navEl);
            body.appendChild(resultsEl);
            root.appendChild(body);
            target.appendChild(root);
            mountedViews.set(target, view);
            view.renderDynamic();
            return true;
        }

        view.clearSearchTimer();
        view.isComposing = false;
        view.dependencies = dependencies;
        view.hasExplicitSuppliedState = suppliedState !== undefined;
        view.state = resolveState();
        view.transientFailure = transientFailure;
        view.localHaystackCache = new WeakMap();
        view.controls.sync(view.state);
        view.renderDynamic();
        return true;
    }

    function createBrowserFacade(root) {
        const stateContainer = () => root.State?.variables || root.V || null;
        const catalogEvents = () => {
            if (Array.isArray(root?.setup?.CEStoryCatalog?.EVENTS) && root.setup.CEStoryCatalog.EVENTS.length > 0) {
                return root.setup.CEStoryCatalog.EVENTS;
            }
            return defaultEventDefinitions(root);
        };
        const loadUiState = () => migrateUiState(stateContainer()?.CE_storyEventsUI, catalogEvents());
        const saveUiState = value => {
            const container = stateContainer();
            if (container) container.CE_storyEventsUI = normalizeUiState(value);
        };
        const dependencies = {
            get events() { return catalogEvents(); },
            gameVersion: () => root.StartConfig?.version || null,
            versionPolicy: () => root.setup?.CEStoryVersionPolicy || null,
            recipeSchema: () => root.setup?.CEStoryRecipeSchema || null,
            chastityOverride: () => root.setup?.CEStoryChastityOverride || null,
            recipeRunner: () => root.setup?.CEStoryRecipeRunner || null,
            sandbox: () => root.setup?.CEStorySandbox || root.setup?.CEStoryRecipeRunner?.getSandbox?.() || null,
            adapterFor: definition => {
                const specialized = root.setup?.[definition.adapterKey];
                if (typeof specialized?.adapterFor === "function") {
                    const adapter = specialized.adapterFor(definition.eventId);
                    if (adapter) return adapter;
                }
                if (specialized && typeof specialized.inspect === "function" && typeof specialized.launch === "function") {
                    return specialized;
                }
                return null;
            },
            confirmRisk: (definition, context = {}) => {
                if (typeof root.confirm !== "function") return false;
                const writes = Array.isArray(context?.writes) ? context.writes : [];
                const summary = summarizeWritesForConfirm(writes, dependencies);
                const writesBlock = summary ? `\n\n准备修改：\n${summary}` : "";
                return root.confirm(
                    `${definition.titleZhCN || definition.title} 为 ${definition.riskLevel} 高风险事件入口，就地触发会直接修改当前存档。确认继续？${writesBlock}`
                );
            },
            confirmChastityEquip: info => {
                if (typeof root.confirmChastityEquip === "function") return root.confirmChastityEquip(info) === true;
                if (typeof root.confirm === "function") {
                    const label = info?.title || info?.eventId || "当前事件入口";
                    const originSuffix = info?.origin ? `，来源：${info.origin}` : "";
                    return root.confirm(
                        `事件入口「${label}」受贞操带优先覆盖规则约束，在就地触发前需为当前存档临时佩戴匹配贞操装备（${info?.itemName || "贞操带"}${originSuffix}），这会改动当前穿戴与衣柜中的对应装备。确认继续？`
                    ) === true;
                }
                return false;
            },
            get uiState() { return loadUiState(); },
            saveUiState,
            allowDirectEntry: true,
            // Legacy typed adapters still honour the test switch.
            get allowUnverifiedForTesting() {
                return root.CE_ALLOW_UNVERIFIED_STORY_EVENTS === true;
            },
        };
        const facade = {
            list: () => inspectAll(dependencies),
            launch: (eventId, options = {}) => {
                const uiState = loadUiState();
                const mode = options.mode || uiState.entryModes?.[eventId];
                return launchEvent(eventId, dependencies, { ...options, mode });
            },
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
        RECENT_LIMIT,
        get EVENT_DEFINITIONS() {
            return defaultEventDefinitions();
        },
        DIAGNOSTIC_LABELS,
        MODE_LABELS,
        VERIFICATION_MODE_LABELS,
        diagnosticText,
        writeText,
        testingModeEnabled,
        inspectEvent,
        inspectAll,
        launchEvent,
        normalizeUiState,
        migrateUiState,
        filterItems,
        groupBySeries,
        groupByInteractionForm,
        toggleFavorite,
        recordRecent,
        toggleEntryMode,
        isChastityEntry,
        displayTags,
        renderEvent,
        render,
        createBrowserFacade,
        installTab,
        resolveVersionPolicy,
    };
});
