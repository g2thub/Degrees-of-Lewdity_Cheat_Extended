/**
 * Schema v1 definitions, normalization, validation, and human-readable Chinese
 * summary generators for the declarative Yanling (言灵) system.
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
            target.setup.CEYanlingSchema = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingSchemaRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const SCHEMA_VERSION = 1;
    const YANLING_KINDS = Object.freeze(["action", "watcher", "guard", "code"]);
    const EXECUTION_KINDS = Object.freeze(["instant", "scene-jump"]);
    const CONDITION_OPERATORS = Object.freeze([">", ">=", "<", "<=", "=", "!="]);
    const LOGIC_MODES = Object.freeze(["and", "or"]);
    const GUARD_TRIGGERS = Object.freeze(["passage", "day"]);
    const CODE_MODES = Object.freeze(["js", "sugarcube"]);

    const FORBIDDEN_KEYS = new Set([
        "__proto__",
        "constructor",
        "prototype",
        "__defineGetter__",
        "__defineSetter__",
        "__lookupGetter__",
        "__lookupSetter__",
    ]);
    const MAX_NAME_LENGTH = 80;
    const MAX_DESC_LENGTH = 240;

    const KIND_LABELS = Object.freeze({
        action: "动作言灵",
        watcher: "状态监控",
        guard: "自动守护",
        code: "高级代码言灵",
    });

    const EXECUTION_KIND_LABELS = Object.freeze({
        instant: "即时生效",
        "scene-jump": "触发场景",
    });

    const OPERATOR_LABELS = Object.freeze({
        ">": "大于",
        ">=": "大于等于",
        "<": "小于",
        "<=": "小于等于",
        "=": "等于",
        "!=": "不等于",
    });

    const OPERATOR_DISPLAY_SYMBOLS = Object.freeze({
        ">": ">",
        ">=": ">=",
        "<": "<",
        "<=": "<=",
        "=": "=",
        "!=": "≠",
    });

    const OPERATOR_ALIASES = Object.freeze({
        "==": "=",
        "===": "=",
        "≠": "!=",
        "!==": "!=",
        "<>": "!=",
        "≥": ">=",
        "≤": "<=",
    });

    const TRIGGER_LABELS = Object.freeze({
        passage: "每次过场检查",
        day: "每日检查",
    });

    const LOGIC_LABELS = Object.freeze({
        and: "全部满足 (AND)",
        or: "任一满足 (OR)",
    });

    let idCounter = 0;

    function isPlainObject(value) {
        if (!value || typeof value !== "object" || Array.isArray(value)) return false;
        const proto = Object.getPrototypeOf(value);
        return proto === null || Object.getPrototypeOf(proto) === null;
    }

    function sanitizePlainValue(value, depth) {
        if (depth > 8) return undefined;
        if (value === null || value === undefined) return value;
        const type = typeof value;
        if (type === "string" || type === "boolean") return value;
        if (type === "number") return Number.isFinite(value) ? value : 0;
        if (Array.isArray(value)) {
            return value.map(item => sanitizePlainValue(item, depth + 1)).filter(v => v !== undefined);
        }
        if (isPlainObject(value)) {
            const out = {};
            for (const key of Object.keys(value)) {
                if (FORBIDDEN_KEYS.has(key)) continue;
                const clean = sanitizePlainValue(value[key], depth + 1);
                if (clean !== undefined) out[key] = clean;
            }
            return out;
        }
        return undefined;
    }

    function sanitizeParams(rawParams) {
        if (!isPlainObject(rawParams)) return {};
        return sanitizePlainValue(rawParams, 0) || {};
    }

    function generateId(prefix = "yl") {
        idCounter += 1;
        const timePart = Date.now().toString(36);
        const randPart = Math.floor(Math.random() * 0x100000).toString(36);
        return `${prefix}_${timePart}_${idCounter.toString(36)}_${randPart}`;
    }

    function isForbiddenCodeStep(step) {
        if (!step || typeof step !== "object") return false;
        if (step.kind === "code" || step.codeMode !== undefined || step.source !== undefined || step.highRisk === true) return true;
        const blockId = typeof step.blockId === "string" ? step.blockId.trim().toLowerCase() : "";
        if (!blockId) return false;
        return blockId === "code"
            || blockId.startsWith("code_")
            || blockId.startsWith("code:")
            || blockId.includes("eval")
            || blockId.startsWith("sugarcube")
            || blockId.startsWith("script_")
            || blockId === "script"
            || blockId === "run_code";
    }

    function canUseInAutoGuard(item, registry) {
        if (!item || typeof item !== "object") return false;
        if (item.kind === "code") return false;
        if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) return false;
        if (Array.isArray(item.steps)) {
            if (item.steps.some(isForbiddenCodeStep)) return false;
            const reg = resolveRegistry(registry);
            if (reg && item.steps.some(step => isStepSceneJump(step, reg))) return false;
        }
        return item.kind === "guard";
    }

    function resolveRegistry(registry) {
        if (registry && typeof registry === "object") return registry;
        if (typeof window !== "undefined" && window.setup?.CEYanlingRegistry) {
            return window.setup.CEYanlingRegistry;
        }
        if (typeof globalThis !== "undefined" && globalThis.setup?.CEYanlingRegistry) {
            return globalThis.setup.CEYanlingRegistry;
        }
        return null;
    }

    function normalizeStep(rawStep) {
        if (!rawStep || typeof rawStep !== "object") {
            return { blockId: "", params: {} };
        }
        const blockId = typeof rawStep.blockId === "string" ? rawStep.blockId.trim() : "";
        const params = sanitizeParams(rawStep.params);
        const step = { blockId, params };
        // Preserve markers so validation can explicitly reject disallowed code fields
        if (rawStep.kind === "code") step.kind = "code";
        if (rawStep.codeMode !== undefined) step.codeMode = rawStep.codeMode;
        if (rawStep.source !== undefined) step.source = rawStep.source;
        return step;
    }

    function validateStep(rawStep, registry) {
        const errors = [];
        const step = normalizeStep(rawStep);
        if (!step.blockId) {
            errors.push("动作步骤缺少积木类型 (blockId)");
        }
        if (isForbiddenCodeStep(step)) {
            errors.push("声明式动作步骤禁止包含高级代码片段");
        }
        const reg = resolveRegistry(registry);
        if (reg && typeof reg.getActionBlock === "function" && step.blockId) {
            const block = reg.getActionBlock(step.blockId);
            if (!block) {
                errors.push(`未注册的动作积木：${step.blockId}`);
            } else if (Array.isArray(block.params)) {
                for (const paramDef of block.params) {
                    const val = step.params[paramDef.key];
                    if (val === undefined || val === null || val === "") {
                        if (paramDef.required) {
                            errors.push(`积木「${block.title}」缺少必填参数「${paramDef.label}」`);
                        }
                        continue;
                    }
                    if (paramDef.type === "number") {
                        const num = Number(val);
                        if (!Number.isFinite(num)) {
                            errors.push(`参数「${paramDef.label}」必须是有效数字`);
                        } else {
                            if (typeof paramDef.min === "number" && num < paramDef.min) {
                                errors.push(`参数「${paramDef.label}」不能小于 ${paramDef.min}`);
                            }
                            if (typeof paramDef.max === "number" && num > paramDef.max) {
                                errors.push(`参数「${paramDef.label}」不能大于 ${paramDef.max}`);
                            }
                        }
                    } else if (paramDef.type === "select" && Array.isArray(paramDef.options) && paramDef.options.length > 0) {
                        const allowed = paramDef.options.map(opt => (typeof opt === "object" ? opt.value : opt));
                        if (!allowed.includes(val)) {
                            errors.push(`参数「${paramDef.label}」取值无效：${String(val)}`);
                        }
                    } else if (paramDef.type === "boolean" && typeof val !== "boolean") {
                        errors.push(`参数「${paramDef.label}」必须是布尔值`);
                    }
                }
            }
        }
        return {
            ok: errors.length === 0,
            errors,
            step: { blockId: step.blockId, params: step.params },
        };
    }

    function normalizeConditionOperator(rawOp) {
        if (typeof rawOp !== "string") return "";
        const trimmed = rawOp.trim();
        if (!trimmed) return "";
        const mapped = Object.prototype.hasOwnProperty.call(OPERATOR_ALIASES, trimmed)
            ? OPERATOR_ALIASES[trimmed]
            : trimmed;
        return CONDITION_OPERATORS.includes(mapped) ? mapped : "";
    }

    function extractConditionMetricRef(rawCond) {
        if (!rawCond || typeof rawCond !== "object") {
            return { metricId: "", params: {} };
        }
        if (rawCond.metric && typeof rawCond.metric === "object") {
            return normalizeMetricRef(rawCond.metric);
        }
        if (typeof rawCond.metric === "string" && rawCond.metric.trim()) {
            return {
                metricId: rawCond.metric.trim(),
                params: sanitizeParams(rawCond.params),
            };
        }
        return {
            metricId: typeof rawCond.metricId === "string" ? rawCond.metricId.trim() : "",
            params: sanitizeParams(rawCond.params),
        };
    }

    function normalizeCondition(rawCond) {
        if (!rawCond || typeof rawCond !== "object") {
            return { metricId: "", params: {}, op: ">=", value: 0 };
        }
        const metricRef = extractConditionMetricRef(rawCond);
        const op = normalizeConditionOperator(rawCond.op) || ">=";
        let value = rawCond.value;
        if (typeof value === "number") {
            if (!Number.isFinite(value)) value = 0;
        } else if (typeof value === "string") {
            value = value.trim();
        } else if (typeof value !== "boolean") {
            value = 0;
        }
        return {
            metricId: metricRef.metricId,
            params: metricRef.params,
            op,
            value,
        };
    }

    function validateCondition(rawCond, registry) {
        const errors = [];
        if (!rawCond || typeof rawCond !== "object") {
            return { ok: false, errors: ["条件配置必须是有效对象"], condition: normalizeCondition(null) };
        }
        if (rawCond.kind === "code" || rawCond.source !== undefined || rawCond.codeMode !== undefined || rawCond.highRisk === true) {
            errors.push("自动守护条件禁止包含脚本代码");
        }
        const metricRef = extractConditionMetricRef(rawCond);
        if (!metricRef.metricId) {
            errors.push("缺少监控指标");
        } else {
            const metricCheck = validateMetricRef(metricRef, registry);
            if (!metricCheck.ok) {
                metricCheck.errors.forEach(err => errors.push(err));
            }
        }
        const op = rawCond.op === undefined ? ">=" : normalizeConditionOperator(rawCond.op);
        if (!op) {
            errors.push(`比较符无效：${String(rawCond.op)}`);
        }
        const rawVal = rawCond.value;
        const validValue = (typeof rawVal === "number" && Number.isFinite(rawVal))
            || typeof rawVal === "boolean"
            || (typeof rawVal === "string" && rawVal.trim() !== "");
        if (!validValue) {
            errors.push("条件阈值不能为空且必须是有效数字或文本");
        }
        const condition = normalizeCondition(rawCond);
        if (op) condition.op = op;
        return {
            ok: errors.length === 0,
            errors,
            condition,
        };
    }

    function normalizeMetricRef(rawMetric) {
        if (typeof rawMetric === "string") {
            return { metricId: rawMetric.trim(), params: {} };
        }
        if (!rawMetric || typeof rawMetric !== "object") {
            return { metricId: "", params: {} };
        }
        return {
            metricId: typeof rawMetric.metricId === "string" ? rawMetric.metricId.trim() : "",
            params: sanitizeParams(rawMetric.params),
        };
    }

    function validateCustomMetricPath(rawPath) {
        if (typeof rawPath !== "string" || !rawPath.trim()) {
            return "自定义变量路径不能为空";
        }
        let cleaned = rawPath.trim();
        if (cleaned.startsWith("V.")) cleaned = cleaned.slice(2);
        else if (cleaned.startsWith("$")) cleaned = cleaned.slice(1);
        if (!cleaned || /\s/.test(cleaned)) {
            return "自定义变量路径格式无效";
        }
        const normalized = cleaned.replace(/\[(?:'([^']+)'|"([^"]+)"|(\d+))\]/g, (_, sq, dq, idx) => `.${sq ?? dq ?? idx}`);
        if (normalized.includes("[") || normalized.includes("]")) {
            return "自定义变量路径不支持复杂括号表达式";
        }
        const segments = normalized.split(".");
        if (segments.length === 0 || segments.some(seg => !seg)) {
            return "自定义变量路径包含空片段";
        }
        if (segments.some(seg => FORBIDDEN_KEYS.has(seg))) {
            return "自定义变量路径禁止访问原型链属性";
        }
        if (segments.some(seg => !/^[A-Za-z0-9_$-]+$/.test(seg))) {
            return "自定义变量路径包含非法字符";
        }
        return null;
    }

    function validateMetricRef(rawMetric, registry) {
        const errors = [];
        const metric = normalizeMetricRef(rawMetric);
        if (!metric.metricId) {
            errors.push("状态监控必须选择一个可读指标");
            return { ok: false, errors, metric };
        }
        if (metric.metricId === "custom_path") {
            const pathErr = validateCustomMetricPath(metric.params?.path);
            if (pathErr) errors.push(pathErr);
        }
        const reg = resolveRegistry(registry);
        if (reg && typeof reg.getMetric === "function") {
            const def = reg.getMetric(metric.metricId);
            if (!def) {
                errors.push(`未注册的监控指标：${metric.metricId}`);
            } else if (Array.isArray(def.params)) {
                for (const paramDef of def.params) {
                    const val = metric.params[paramDef.key];
                    if (val === undefined || val === null || val === "") {
                        if (paramDef.required && metric.metricId !== "custom_path") {
                            errors.push(`指标「${def.label}」缺少必填参数「${paramDef.label}」`);
                        }
                        continue;
                    }
                    if (paramDef.type === "number") {
                        const num = Number(val);
                        if (!Number.isFinite(num)) {
                            errors.push(`指标参数「${paramDef.label}」必须是有效数字`);
                        }
                    } else if (paramDef.type === "select" && Array.isArray(paramDef.options) && paramDef.options.length > 0) {
                        const allowed = paramDef.options.map(opt => (typeof opt === "object" ? opt.value : opt));
                        if (!allowed.includes(val)) {
                            errors.push(`指标参数「${paramDef.label}」取值无效：${String(val)}`);
                        }
                    } else if (paramDef.type === "boolean" && typeof val !== "boolean") {
                        errors.push(`指标参数「${paramDef.label}」必须是布尔值`);
                    }
                }
            }
        }
        return { ok: errors.length === 0, errors, metric };
    }

    function normalizeYanling(rawItem) {
        const src = rawItem && typeof rawItem === "object" ? rawItem : {};
        const now = Date.now();
        const kind = typeof src.kind === "string" && YANLING_KINDS.includes(src.kind.trim())
            ? src.kind.trim()
            : "action";
        const name = typeof src.name === "string" ? src.name.trim().slice(0, MAX_NAME_LENGTH) : "";
        const description = typeof src.description === "string" ? src.description.trim().slice(0, MAX_DESC_LENGTH) : "";
        const id = typeof src.id === "string" && src.id.trim() ? src.id.trim() : generateId("yl");
        const order = typeof src.order === "number" && Number.isFinite(src.order) && src.order >= 0
            ? Math.trunc(src.order)
            : 0;
        const createdAt = typeof src.createdAt === "number" && Number.isFinite(src.createdAt) ? src.createdAt : now;
        const updatedAt = typeof src.updatedAt === "number" && Number.isFinite(src.updatedAt) ? src.updatedAt : now;
        const tags = Array.isArray(src.tags)
            ? src.tags.map(t => String(t || "").trim()).filter(Boolean).slice(0, 12)
            : [];

        const base = {
            schemaVersion: SCHEMA_VERSION,
            id,
            name,
            kind,
            description,
            pinned: Boolean(src.pinned),
            enabled: src.enabled === undefined ? true : Boolean(src.enabled),
            order,
            createdAt,
            updatedAt,
            sourcePresetId: typeof src.sourcePresetId === "string" && src.sourcePresetId.trim()
                ? src.sourcePresetId.trim()
                : null,
            tags,
        };

        if (kind === "action") {
            base.steps = Array.isArray(src.steps) ? src.steps.map(normalizeStep) : [];
        } else if (kind === "watcher") {
            base.metric = normalizeMetricRef(src.metric);
        } else if (kind === "guard") {
            base.trigger = GUARD_TRIGGERS.includes(src.trigger) ? src.trigger : "passage";
            base.logic = LOGIC_MODES.includes(src.logic) ? src.logic : "and";
            base.conditions = Array.isArray(src.conditions) ? src.conditions.map(normalizeCondition) : [];
            base.steps = Array.isArray(src.steps) ? src.steps.map(normalizeStep) : [];
            // Preserve invalid code markers for explicit rejection in validateYanling
            if (src.source !== undefined) base.source = src.source;
            if (src.codeMode !== undefined) base.codeMode = src.codeMode;
            if (src.highRisk === true) base.highRisk = true;
        } else if (kind === "code") {
            base.codeMode = CODE_MODES.includes(src.codeMode) ? src.codeMode : "js";
            base.source = typeof src.source === "string" ? src.source : "";
            base.highRisk = true;
            base.migratedFromLegacy = Boolean(src.migratedFromLegacy);
            if (typeof src.legacyIndex === "number" && Number.isInteger(src.legacyIndex) && src.legacyIndex >= 0) {
                base.legacyIndex = src.legacyIndex;
            }
        }

        return base;
    }

    function validateYanling(rawItem, registry) {
        const errors = [];
        if (!rawItem || typeof rawItem !== "object") {
            return { ok: false, errors: ["言灵配置必须是有效对象"], item: null };
        }
        const rawKind = rawItem.kind === undefined ? "action" : rawItem.kind;
        if (typeof rawKind !== "string" || !YANLING_KINDS.includes(rawKind.trim())) {
            errors.push(`未知的言灵形态：${String(rawKind)}`);
        }

        const item = normalizeYanling(rawItem);
        if (!item.name) {
            errors.push("言灵名称不能为空");
        }

        if (item.kind === "action") {
            if (rawItem.source !== undefined || rawItem.codeMode !== undefined) {
                errors.push("动作言灵仅支持声明式积木步骤，禁止包含脚本源码");
            }
            if (!Array.isArray(item.steps) || item.steps.length === 0) {
                errors.push("动作言灵至少需要包含 1 个动作步骤");
            } else {
                const cleanSteps = [];
                item.steps.forEach((step, idx) => {
                    const stepCheck = validateStep(step, registry);
                    if (!stepCheck.ok) {
                        stepCheck.errors.forEach(err => errors.push(`步骤 ${idx + 1}：${err}`));
                    }
                    cleanSteps.push(stepCheck.step);
                });
                item.steps = cleanSteps;
            }
        } else if (item.kind === "watcher") {
            const metricCheck = validateMetricRef(item.metric, registry);
            if (!metricCheck.ok) {
                metricCheck.errors.forEach(err => errors.push(err));
            }
            item.metric = metricCheck.metric;
        } else if (item.kind === "guard") {
            if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) {
                errors.push("自动守护禁止挂载高级代码言灵或脚本源码");
            }
            if (rawItem.trigger !== undefined && !GUARD_TRIGGERS.includes(rawItem.trigger)) {
                errors.push(`不支持的自动守护触发时机：${String(rawItem.trigger)}`);
            }
            if (rawItem.logic !== undefined && !LOGIC_MODES.includes(rawItem.logic)) {
                errors.push(`不支持的条件逻辑组合：${String(rawItem.logic)}`);
            }
            const rawConditions = Array.isArray(rawItem.conditions) ? rawItem.conditions : [];
            if (rawConditions.length === 0) {
                errors.push("自动守护至少需要 1 条触发条件");
            } else {
                const cleanConditions = [];
                rawConditions.forEach((rawCond, idx) => {
                    const condCheck = validateCondition(rawCond, registry);
                    if (!condCheck.ok) {
                        condCheck.errors.forEach(err => errors.push(`条件 ${idx + 1}：${err}`));
                    }
                    cleanConditions.push(condCheck.condition);
                });
                item.conditions = cleanConditions;
            }
            if (!Array.isArray(item.steps) || item.steps.length === 0) {
                errors.push("自动守护至少需要 1 个声明式动作步骤");
            } else {
                const cleanSteps = [];
                item.steps.forEach((step, idx) => {
                    if (isForbiddenCodeStep(step)) {
                        errors.push(`自动守护步骤 ${idx + 1} 禁止包含高级代码`);
                    }
                    const stepCheck = validateStep(step, registry);
                    if (!stepCheck.ok) {
                        stepCheck.errors.forEach(err => errors.push(`守护步骤 ${idx + 1}：${err}`));
                    }
                    if (isStepSceneJump(step, registry)) {
                        errors.push(`守护步骤 ${idx + 1}：自动守护仅支持「即时生效」声明式动作，不支持触发场景跳转`);
                    }
                    cleanSteps.push(stepCheck.step);
                });
                item.steps = cleanSteps;
            }
            delete item.source;
            delete item.codeMode;
            delete item.highRisk;
        } else if (item.kind === "code") {
            if (rawItem.codeMode !== undefined && !CODE_MODES.includes(rawItem.codeMode)) {
                errors.push(`不支持的代码模式：${String(rawItem.codeMode)}`);
            }
            if (!item.source || !item.source.trim()) {
                errors.push("高级代码言灵源码不能为空");
            }
        }

        return {
            ok: errors.length === 0,
            errors,
            item,
        };
    }

    function isStepSceneJump(step, registry) {
        if (!step || typeof step !== "object") return false;
        const reg = resolveRegistry(registry);
        const block = reg?.getActionBlock?.(step.blockId);
        if (!block) return false;
        if (typeof block.isSceneJump === "function") {
            return Boolean(block.isSceneJump(step));
        }
        return block.executionKind === "scene-jump";
    }

    function isSceneJump(item, registry) {
        if (!item || typeof item !== "object") return false;
        if (item.kind === "watcher" || item.kind === "code") return false;
        const steps = Array.isArray(item.steps) ? item.steps : [];
        return steps.some(step => isStepSceneJump(step, registry));
    }

    function getExecutionKind(item, registry) {
        return isSceneJump(item, registry) ? "scene-jump" : "instant";
    }

    function summarizeStep(step, registry) {
        if (!step || typeof step !== "object") return "未配置步骤";
        const reg = resolveRegistry(registry);
        if (reg) {
            if (typeof reg.summarizeStep === "function") {
                return reg.summarizeStep(step);
            }
            const block = typeof reg.getActionBlock === "function" ? reg.getActionBlock(step.blockId) : null;
            if (block && typeof block.summarize === "function") {
                return block.summarize(step);
            }
            if (block && block.title) {
                return block.title;
            }
        }
        return step.blockId ? `执行动作（${step.blockId}）` : "未配置步骤";
    }

    function summarizeMetricLabel(metricRef, registry) {
        const reg = resolveRegistry(registry);
        const metricId = typeof metricRef === "string" ? metricRef : metricRef?.metricId || "";
        if (reg && typeof reg.summarizeMetric === "function" && metricId) {
            return reg.summarizeMetric(metricRef);
        }
        const metric = reg?.getMetric?.(metricId);
        return metric?.label || metricId || "指标";
    }

    function summarizeCondition(cond, registry) {
        if (!cond || typeof cond !== "object") return "未配置条件";
        const metricRef = extractConditionMetricRef(cond);
        const metricLabel = summarizeMetricLabel(metricRef, registry);
        const normOp = normalizeConditionOperator(cond.op) || cond.op || "=";
        const opLabel = OPERATOR_LABELS[normOp] || normOp || "=";
        return `${metricLabel} ${opLabel} ${cond.value}`;
    }

    function summarizeYanling(item, registry) {
        if (!item || typeof item !== "object") return "";
        if (item.kind === "action") {
            const steps = Array.isArray(item.steps) ? item.steps : [];
            if (steps.length === 0) return "尚未添加动作步骤";
            return steps.map(step => summarizeStep(step, registry)).join(" → ");
        }
        if (item.kind === "watcher") {
            const metricId = item.metric?.metricId || "";
            if (!metricId) return "实时监控：未选择指标";
            return `实时监控：${summarizeMetricLabel(item.metric, registry)}`;
        }
        if (item.kind === "guard") {
            const triggerLabel = item.trigger === "day" ? "每日检查" : "每次过场";
            const joiner = item.logic === "or" ? " 或 " : " 且 ";
            const condText = (item.conditions || []).map(c => summarizeCondition(c, registry)).join(joiner) || "未配置条件";
            const stepText = (item.steps || []).map(s => summarizeStep(s, registry)).join(" → ") || "未配置动作";
            return `【${triggerLabel}】当 ${condText} 时：${stepText}`;
        }
        if (item.kind === "code") {
            const modeLabel = item.codeMode === "sugarcube" ? "SugarCube 兼容脚本" : "JS 脚本";
            return `高危自定义代码（${modeLabel}，仅手动点击隔离执行）`;
        }
        return "";
    }

    return {
        SCHEMA_VERSION,
        YANLING_KINDS,
        EXECUTION_KINDS,
        CONDITION_OPERATORS,
        LOGIC_MODES,
        GUARD_TRIGGERS,
        CODE_MODES,
        KIND_LABELS,
        EXECUTION_KIND_LABELS,
        OPERATOR_LABELS,
        OPERATOR_DISPLAY_SYMBOLS,
        TRIGGER_LABELS,
        LOGIC_LABELS,
        generateId,
        sanitizeParams,
        isForbiddenCodeStep,
        normalizeStep,
        validateStep,
        normalizeConditionOperator,
        extractConditionMetricRef,
        normalizeCondition,
        validateCondition,
        normalizeMetricRef,
        validateMetricRef,
        normalizeYanling,
        validateYanling,
        canUseInAutoGuard,
        isStepSceneJump,
        isSceneJump,
        getExecutionKind,
        summarizeStep,
        summarizeCondition,
        summarizeYanling,
    };
});
