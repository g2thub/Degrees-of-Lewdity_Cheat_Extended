/**
 * Portable versioned share code export/import, security review preview,
 * conflict resolution (suffix/overwrite), and local library reset module
 * for the declarative Yanling (言灵) system.
 */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => register(target, api);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);

    function register(target, pluginApi) {
        let installed = false;
        let uiAttached = false;

        const attachUi = uiApi => {
            if (!uiApi || typeof uiApi !== "object") return false;
            pluginApi.attachToUI(uiApi);
            uiAttached = true;
            return true;
        };

        const watchUiMount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return;
            if (target.setup.CEYanlingUI) {
                attachUi(target.setup.CEYanlingUI);
                return;
            }
            if (!Object.isExtensible(target.setup)) return;
            const existingDesc = Object.getOwnPropertyDescriptor(target.setup, "CEYanlingUI");
            if (existingDesc && !existingDesc.configurable) return;
            let currentUi = undefined;
            Object.defineProperty(target.setup, "CEYanlingUI", {
                configurable: true,
                enumerable: false,
                get() {
                    return currentUi;
                },
                set(nextUi) {
                    currentUi = nextUi;
                    Object.defineProperty(target.setup, "CEYanlingUI", {
                        value: nextUi,
                        writable: true,
                        enumerable: true,
                        configurable: true,
                    });
                    attachUi(nextUi);
                },
            });
        };

        const mount = () => {
            if (!target.setup || (typeof target.setup !== "object" && typeof target.setup !== "function")) return false;
            if (!Object.isExtensible(target.setup)) return false;
            target.setup.CEYanlingShare = pluginApi;
            installed = true;
            watchUiMount();
            return true;
        };

        if (mount()) {
            if (!uiAttached && target.document && typeof target.jQuery === "function") {
                const nsUi = ".CEYanlingShareUiAttach";
                const retryUi = () => {
                    if (target.setup?.CEYanlingUI) {
                        attachUi(target.setup.CEYanlingUI);
                        target.jQuery(target.document).off(":storyready" + nsUi, retryUi);
                    }
                };
                target.jQuery(target.document).off(":storyready" + nsUi).on(":storyready" + nsUi, retryUi);
            }
            return installed;
        }
        if (!target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingShareRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const SHARE_PREFIX = "CEYL1:";
    const SHARE_FORMAT = "CE_YANLING_SHARE";
    const SHARE_VERSION = 1;
    const CONFLICT_STRATEGIES = Object.freeze(["suffix", "overwrite"]);
    const MAX_SHARE_CODE_LENGTH = 512 * 1024;
    const MAX_SHARE_ITEMS = 500;

    const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const BASE64_LOOKUP = (() => {
        const table = new Int16Array(128);
        table.fill(-1);
        for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
            table[BASE64_ALPHABET.charCodeAt(i)] = i;
        }
        return table;
    })();

    const FORBIDDEN_KEYS = new Set([
        "__proto__",
        "constructor",
        "prototype",
        "__defineGetter__",
        "__defineSetter__",
        "__lookupGetter__",
        "__lookupSetter__",
    ]);

    function resolveDeps(opts = {}) {
        const g = typeof window !== "undefined" ? window : globalThis;
        const setupObj = opts?.host?.setup || g?.setup || {};
        return {
            schema: opts?.schema || setupObj.CEYanlingSchema || null,
            registry: opts?.registry || setupObj.CEYanlingRegistry || null,
            codeRunner: opts?.codeRunner || setupObj.CEYanlingCodeRunner || null,
        };
    }

    function utf8ToBytes(str) {
        const text = String(str);
        if (typeof TextEncoder === "function") {
            return new TextEncoder().encode(text);
        }
        const out = [];
        for (let i = 0; i < text.length; i += 1) {
            let cp = text.charCodeAt(i);
            if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < text.length) {
                const low = text.charCodeAt(i + 1);
                if (low >= 0xdc00 && low <= 0xdfff) {
                    cp = 0x10000 + ((cp - 0xd800) << 10) + (low - 0xdc00);
                    i += 1;
                }
            }
            if (cp <= 0x7f) {
                out.push(cp);
            } else if (cp <= 0x7ff) {
                out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
            } else if (cp <= 0xffff) {
                out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
            } else {
                out.push(
                    0xf0 | (cp >> 18),
                    0x80 | ((cp >> 12) & 0x3f),
                    0x80 | ((cp >> 6) & 0x3f),
                    0x80 | (cp & 0x3f),
                );
            }
        }
        return new Uint8Array(out);
    }

    function bytesToUtf8(bytes) {
        if (typeof TextDecoder === "function") {
            return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        }
        let out = "";
        let i = 0;
        while (i < bytes.length) {
            const b0 = bytes[i];
            if (b0 <= 0x7f) {
                out += String.fromCharCode(b0);
                i += 1;
            } else if ((b0 & 0xe0) === 0xc0) {
                if (i + 1 >= bytes.length) throw new Error("Invalid UTF-8: truncated 2-byte sequence");
                const b1 = bytes[i + 1];
                if ((b1 & 0xc0) !== 0x80) throw new Error("Invalid UTF-8 continuation byte");
                const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f);
                if (cp < 0x80) throw new Error("Invalid UTF-8 overlong 2-byte sequence");
                out += String.fromCharCode(cp);
                i += 2;
            } else if ((b0 & 0xf0) === 0xe0) {
                if (i + 2 >= bytes.length) throw new Error("Invalid UTF-8: truncated 3-byte sequence");
                const b1 = bytes[i + 1];
                const b2 = bytes[i + 2];
                if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80) throw new Error("Invalid UTF-8 continuation byte");
                const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f);
                if (cp < 0x800 || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error("Invalid UTF-8 3-byte code point");
                out += String.fromCharCode(cp);
                i += 3;
            } else if ((b0 & 0xf8) === 0xf0) {
                if (i + 3 >= bytes.length) throw new Error("Invalid UTF-8: truncated 4-byte sequence");
                const b1 = bytes[i + 1];
                const b2 = bytes[i + 2];
                const b3 = bytes[i + 3];
                if ((b1 & 0xc0) !== 0x80 || (b2 & 0xc0) !== 0x80 || (b3 & 0xc0) !== 0x80) {
                    throw new Error("Invalid UTF-8 continuation byte");
                }
                const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
                if (cp < 0x10000 || cp > 0x10ffff) throw new Error("Invalid UTF-8 4-byte code point");
                const adj = cp - 0x10000;
                out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
                i += 4;
            } else {
                throw new Error("Invalid UTF-8 leading byte");
            }
        }
        return out;
    }

    function bytesToBase64(bytes) {
        let out = "";
        for (let i = 0; i < bytes.length; i += 3) {
            const b0 = bytes[i];
            const has1 = i + 1 < bytes.length;
            const has2 = i + 2 < bytes.length;
            const b1 = has1 ? bytes[i + 1] : 0;
            const b2 = has2 ? bytes[i + 2] : 0;
            const triple = (b0 << 16) | (b1 << 8) | b2;
            out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
            out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
            out += has1 ? BASE64_ALPHABET[(triple >> 6) & 0x3f] : "=";
            out += has2 ? BASE64_ALPHABET[triple & 0x3f] : "=";
        }
        return out;
    }

    function base64ToBytes(b64) {
        if (typeof b64 !== "string" || b64.length === 0 || b64.length % 4 !== 0) {
            throw new Error("Invalid Base64 length");
        }
        let padding = 0;
        if (b64.endsWith("==")) padding = 2;
        else if (b64.endsWith("=")) padding = 1;

        const outLen = (b64.length / 4) * 3 - padding;
        const out = new Uint8Array(outLen);
        let outIdx = 0;

        for (let i = 0; i < b64.length; i += 4) {
            const isLast = i + 4 === b64.length;
            const c0 = b64.charCodeAt(i);
            const c1 = b64.charCodeAt(i + 1);
            const c2 = b64.charCodeAt(i + 2);
            const c3 = b64.charCodeAt(i + 3);

            const v0 = c0 < 128 ? BASE64_LOOKUP[c0] : -1;
            const v1 = c1 < 128 ? BASE64_LOOKUP[c1] : -1;
            if (v0 < 0 || v1 < 0) throw new Error("Invalid Base64 character");

            const pad2 = isLast && c2 === 61 && c3 === 61;
            const pad1 = isLast && c2 !== 61 && c3 === 61;

            const v2 = pad2 ? 0 : (c2 < 128 ? BASE64_LOOKUP[c2] : -1);
            const v3 = (pad2 || pad1) ? 0 : (c3 < 128 ? BASE64_LOOKUP[c3] : -1);
            if (v2 < 0 || v3 < 0) throw new Error("Invalid Base64 character or misplaced padding");

            const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
            out[outIdx++] = (triple >> 16) & 0xff;
            if (!pad2) out[outIdx++] = (triple >> 8) & 0xff;
            if (!pad2 && !pad1) out[outIdx++] = triple & 0xff;
        }
        return out;
    }

    function encodeBase64Utf8(text) {
        return bytesToBase64(utf8ToBytes(text));
    }

    function decodeBase64Utf8(b64) {
        return bytesToUtf8(base64ToBytes(b64));
    }

    function clonePlain(value) {
        if (value === null || value === undefined || typeof value !== "object") return value;
        return JSON.parse(JSON.stringify(value));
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

    function hasTamperedGuardCode(item, schema, registry, codeRunner) {
        if (!item || typeof item !== "object" || item.kind !== "guard") return false;
        if (item.source !== undefined || item.codeMode !== undefined || item.highRisk === true) return true;
        if (Array.isArray(item.steps) && item.steps.some(isForbiddenCodeStep)) return true;
        if (Array.isArray(item.conditions) && item.conditions.some(c => c && (c.kind === "code" || c.source !== undefined || c.codeMode !== undefined || c.highRisk === true))) {
            return true;
        }
        if (codeRunner && typeof codeRunner.canUseInAutoGuard === "function" && !codeRunner.canUseInAutoGuard(item)) {
            return true;
        }
        if (schema && typeof schema.canUseInAutoGuard === "function" && !schema.canUseInAutoGuard(item, registry)) {
            return true;
        }
        return false;
    }

    function isCodeEntry(item, codeRunner) {
        if (!item || typeof item !== "object") return false;
        if (item.kind === "code" || item.codeMode !== undefined || item.source !== undefined || item.highRisk === true) {
            return true;
        }
        return Boolean(codeRunner && typeof codeRunner.isCodeYanling === "function" && codeRunner.isCodeYanling(item));
    }

    function toPortableItem(validatedItem) {
        const out = {
            name: validatedItem.name,
            kind: validatedItem.kind,
            pinned: Boolean(validatedItem.pinned),
            enabled: validatedItem.enabled === undefined ? true : Boolean(validatedItem.enabled),
        };
        if (validatedItem.description) out.description = validatedItem.description;
        if (Array.isArray(validatedItem.tags) && validatedItem.tags.length > 0) {
            out.tags = validatedItem.tags.slice();
        }
        if (validatedItem.sourcePresetId) {
            out.sourcePresetId = validatedItem.sourcePresetId;
        }
        if (validatedItem.kind === "action") {
            out.steps = clonePlain(validatedItem.steps || []);
        } else if (validatedItem.kind === "watcher") {
            out.metric = clonePlain(validatedItem.metric || { metricId: "", params: {} });
        } else if (validatedItem.kind === "guard") {
            out.trigger = validatedItem.trigger === "day" ? "day" : "passage";
            out.logic = validatedItem.logic === "or" ? "or" : "and";
            out.conditions = clonePlain(validatedItem.conditions || []);
            out.steps = clonePlain(validatedItem.steps || []);
        } else if (validatedItem.kind === "code") {
            out.codeMode = validatedItem.codeMode === "sugarcube" ? "sugarcube" : "js";
            out.source = String(validatedItem.source || "");
            out.highRisk = true;
            if (validatedItem.migratedFromLegacy) {
                out.migratedFromLegacy = true;
            }
        }
        return out;
    }

    function normalizeExportInput(rawInput) {
        if (!rawInput) return [];
        if (Array.isArray(rawInput)) return rawInput;
        if (typeof rawInput === "object") {
            if (typeof rawInput.list === "function" && !rawInput.kind) {
                const listed = rawInput.list();
                return Array.isArray(listed) ? listed : [];
            }
            return [rawInput];
        }
        return [];
    }

    function exportItems(rawInput, opts = {}) {
        const deps = resolveDeps(opts);
        const list = normalizeExportInput(rawInput);
        if (list.length === 0) {
            return {
                ok: false,
                shareCode: "",
                count: 0,
                hasHighRisk: false,
                error: "请至少选择 1 条言灵再导出分享码",
            };
        }
        if (list.length > MAX_SHARE_ITEMS) {
            return {
                ok: false,
                shareCode: "",
                count: 0,
                hasHighRisk: false,
                error: `单次导出条目数量超过上限（最多 ${MAX_SHARE_ITEMS} 条）`,
            };
        }

        const portableItems = [];
        let hasHighRisk = false;
        for (let i = 0; i < list.length; i += 1) {
            const rawItem = list[i];
            if (!rawItem || typeof rawItem !== "object") {
                return {
                    ok: false,
                    shareCode: "",
                    count: 0,
                    hasHighRisk: false,
                    error: `第 ${i + 1} 条待导出言灵数据无效`,
                };
            }
            if (hasTamperedGuardCode(rawItem, deps.schema, deps.registry, deps.codeRunner)) {
                return {
                    ok: false,
                    shareCode: "",
                    count: 0,
                    hasHighRisk: false,
                    error: `第 ${i + 1} 条自动守护「${String(rawItem.name || "未命名")}」包含非法高级代码或场景跳转，已禁止导出`,
                };
            }
            let validated = rawItem;
            if (deps.schema && typeof deps.schema.validateYanling === "function") {
                const check = deps.schema.validateYanling(rawItem, deps.registry);
                if (!check.ok) {
                    return {
                        ok: false,
                        shareCode: "",
                        count: 0,
                        hasHighRisk: false,
                        error: `第 ${i + 1} 条言灵「${String(rawItem.name || "未命名")}」校验失败：${check.errors.join("；")}`,
                    };
                }
                validated = check.item;
            }
            if (isCodeEntry(validated, deps.codeRunner)) {
                hasHighRisk = true;
            }
            portableItems.push(toPortableItem(validated));
        }

        const exportedAt = typeof opts.exportedAt === "string" && opts.exportedAt.trim()
            ? opts.exportedAt.trim()
            : new Date().toISOString();

        const envelope = {
            format: SHARE_FORMAT,
            version: SHARE_VERSION,
            exportedAt,
            items: portableItems,
        };

        const shareCode = SHARE_PREFIX + encodeBase64Utf8(JSON.stringify(envelope));
        return {
            ok: true,
            shareCode,
            count: portableItems.length,
            hasHighRisk,
            version: SHARE_VERSION,
            exportedAt,
        };
    }

    function hasForbiddenKeyDeep(value, depth = 0) {
        if (depth > 16 || !value || typeof value !== "object") return false;
        if (Array.isArray(value)) {
            return value.some(el => hasForbiddenKeyDeep(el, depth + 1));
        }
        const keys = Object.keys(value);
        for (const key of keys) {
            if (FORBIDDEN_KEYS.has(key)) return true;
            if (hasForbiddenKeyDeep(value[key], depth + 1)) return true;
        }
        return false;
    }

    function resolveParseArgs(registryOrOpts, extraOpts) {
        let registry = null;
        let opts = extraOpts && typeof extraOpts === "object" ? Object.assign({}, extraOpts) : {};
        if (registryOrOpts && typeof registryOrOpts === "object") {
            if (typeof registryOrOpts.getActionBlock === "function" || typeof registryOrOpts.getMetric === "function") {
                registry = registryOrOpts;
            } else {
                opts = Object.assign({}, registryOrOpts, opts);
                if (opts.registry) registry = opts.registry;
            }
        }
        const deps = resolveDeps(opts);
        return {
            schema: deps.schema,
            registry: registry || deps.registry,
            codeRunner: deps.codeRunner,
        };
    }

    function parseShareCode(rawText, registryOrOpts, extraOpts) {
        const fail = (error, errorCode) => ({
            ok: false,
            items: [],
            count: 0,
            hasHighRisk: false,
            error,
            errorCode,
        });

        if (typeof rawText !== "string" || !rawText.trim()) {
            return fail("请输入要导入的言灵分享码", "empty");
        }
        const trimmed = rawText.trim();
        if (trimmed.length > MAX_SHARE_CODE_LENGTH) {
            return fail("分享码体积过大，已拒绝解析", "size");
        }

        if (!trimmed.startsWith(SHARE_PREFIX)) {
            const verMatch = trimmed.match(/^CEYL(\d+):/);
            if (verMatch) {
                return fail(
                    `不支持的分享码版本（检测到 CEYL${verMatch[1]}，当前仅支持 CEYL${SHARE_VERSION}），请更新模组后重试`,
                    "version",
                );
            }
            return fail(`无效的分享码格式：必须以 ${SHARE_PREFIX} 开头`, "prefix");
        }

        const payloadB64 = trimmed.slice(SHARE_PREFIX.length);
        if (!payloadB64) {
            return fail("分享码内容不完整（缺少编码数据），可能已被截断", "corrupted");
        }

        let jsonText = "";
        try {
            jsonText = decodeBase64Utf8(payloadB64);
        } catch (_) {
            return fail("分享码已损坏或被截断，无法解码（请确认已完整复制）", "corrupted");
        }

        let envelope = null;
        try {
            envelope = JSON.parse(jsonText);
        } catch (_) {
            return fail("分享码数据损坏或已被截断，无法解析为有效的 JSON 内容", "corrupted");
        }

        if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
            return fail("分享码结构无效，不是有效的言灵分享包", "corrupted");
        }
        if (hasForbiddenKeyDeep(envelope)) {
            return fail("分享码包含非法原型链键名，已出于安全原因拦截", "security");
        }
        if (envelope.format !== SHARE_FORMAT) {
            return fail("分享码格式标识不匹配，不是有效的 Cheat Extended 言灵分享码", "format");
        }
        if (envelope.version !== SHARE_VERSION) {
            if (typeof envelope.version === "number" && envelope.version > SHARE_VERSION) {
                return fail(`分享码版本过新（v${envelope.version}），当前仅支持 v${SHARE_VERSION}，请更新模组后重试`, "version");
            }
            return fail(`不支持的分享码版本（${String(envelope.version)}），当前仅支持 v${SHARE_VERSION}`, "version");
        }
        if (!Array.isArray(envelope.items) || envelope.items.length === 0) {
            return fail("分享码中不包含任何言灵条目", "empty");
        }
        if (envelope.items.length > MAX_SHARE_ITEMS) {
            return fail(`分享码条目数量超过上限（最多 ${MAX_SHARE_ITEMS} 条），已拒绝导入`, "size");
        }

        const deps = resolveParseArgs(registryOrOpts, extraOpts);
        const validatedItems = [];
        let hasHighRisk = false;

        for (let i = 0; i < envelope.items.length; i += 1) {
            const rawItem = envelope.items[i];
            if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) {
                return fail(`第 ${i + 1} 条言灵数据格式无效`, "schema");
            }
            const cleanRaw = clonePlain(rawItem);
            delete cleanRaw.id;
            delete cleanRaw.order;
            delete cleanRaw.createdAt;
            delete cleanRaw.updatedAt;
            delete cleanRaw.legacyIndex;

            if (hasTamperedGuardCode(cleanRaw, deps.schema, deps.registry, deps.codeRunner)) {
                const label = typeof cleanRaw.name === "string" && cleanRaw.name.trim()
                    ? `「${cleanRaw.name.trim()}」`
                    : "";
                return fail(`第 ${i + 1} 条自动守护${label}被篡改包含高级代码或非法步骤，已严格拦截`, "security");
            }
            let item = cleanRaw;
            if (deps.schema && typeof deps.schema.validateYanling === "function") {
                const check = deps.schema.validateYanling(cleanRaw, deps.registry);
                if (!check.ok) {
                    const label = typeof cleanRaw.name === "string" && cleanRaw.name.trim()
                        ? `「${cleanRaw.name.trim()}」`
                        : "";
                    return fail(`第 ${i + 1} 条言灵${label}校验失败：${check.errors.join("；")}`, "schema");
                }
                item = check.item;
            }
            if (isCodeEntry(item, deps.codeRunner)) {
                hasHighRisk = true;
            }
            validatedItems.push(item);
        }

        return {
            ok: true,
            format: SHARE_FORMAT,
            version: SHARE_VERSION,
            exportedAt: typeof envelope.exportedAt === "string" ? envelope.exportedAt : null,
            items: validatedItems,
            count: validatedItems.length,
            hasHighRisk,
            error: null,
        };
    }

    const MAX_NAME_LENGTH = 80;
    const KIND_LABELS_FALLBACK = Object.freeze({
        action: "动作言灵",
        watcher: "状态监控",
        guard: "自动守护",
        code: "高级代码言灵",
    });
    const CODE_MODE_LABELS_FALLBACK = Object.freeze({
        js: "JS 片段",
        sugarcube: "SugarCube 兼容",
    });

    function resolveSuffixName(baseName, usedNames) {
        const clean = String(baseName || "导入言灵").trim().slice(0, MAX_NAME_LENGTH) || "导入言灵";
        if (!usedNames.has(clean)) {
            usedNames.add(clean);
            return clean;
        }
        const firstSuffix = " (导入)";
        let candidate = `${clean.slice(0, Math.max(1, MAX_NAME_LENGTH - firstSuffix.length))}${firstSuffix}`;
        let counter = 2;
        while (usedNames.has(candidate)) {
            const suffix = ` (导入 ${counter})`;
            candidate = `${clean.slice(0, Math.max(1, MAX_NAME_LENGTH - suffix.length))}${suffix}`;
            counter += 1;
        }
        usedNames.add(candidate);
        return candidate;
    }

    function normalizeExistingItems(existingItems) {
        if (!existingItems) return [];
        if (Array.isArray(existingItems)) return existingItems.filter(i => i && typeof i === "object");
        if (typeof existingItems === "object" && typeof existingItems.list === "function") {
            const listed = existingItems.list();
            return Array.isArray(listed) ? listed.filter(i => i && typeof i === "object") : [];
        }
        return [];
    }

    function buildImportPreview(parsed, existingItems, registryOrOpts, extraOpts) {
        const rawItems = Array.isArray(parsed)
            ? parsed
            : (parsed && typeof parsed === "object" && Array.isArray(parsed.items) ? parsed.items : null);

        if (!rawItems || rawItems.length === 0) {
            return {
                ok: false,
                version: parsed?.version || SHARE_VERSION,
                exportedAt: parsed?.exportedAt || null,
                totalCount: 0,
                highRiskCount: 0,
                conflictCount: 0,
                hasHighRisk: false,
                entries: [],
                error: parsed?.error || "没有可供预览导入的言灵条目",
            };
        }

        const deps = resolveParseArgs(registryOrOpts, extraOpts);
        const existingList = normalizeExistingItems(existingItems);
        const existingByName = new Map();
        const reservedNames = new Set();
        for (const ex of existingList) {
            const exName = String(ex.name || "").trim();
            if (!exName) continue;
            if (!existingByName.has(exName)) existingByName.set(exName, ex);
            reservedNames.add(exName);
        }

        const entries = [];
        let highRiskCount = 0;
        let conflictCount = 0;

        for (let i = 0; i < rawItems.length; i += 1) {
            const rawItem = rawItems[i];
            if (!rawItem || typeof rawItem !== "object") continue;
            const item = clonePlain(rawItem);
            const name = String(item.name || "未命名言灵").trim();
            const kind = String(item.kind || "action");
            const isHighRisk = isCodeEntry(item, deps.codeRunner);
            if (isHighRisk) highRiskCount += 1;

            const kindLabel = deps.schema?.KIND_LABELS?.[kind] || KIND_LABELS_FALLBACK[kind] || kind;
            const summary = (deps.schema && typeof deps.schema.summarizeYanling === "function"
                ? deps.schema.summarizeYanling(item, deps.registry)
                : "") || item.description || kindLabel;
            const sourcePreview = isHighRisk ? String(item.source || "") : null;
            const codeModeLabel = isHighRisk
                ? (deps.codeRunner?.CODE_MODE_LABELS?.[item.codeMode]
                    || CODE_MODE_LABELS_FALLBACK[item.codeMode]
                    || String(item.codeMode || "js"))
                : null;
            const executionKind = kind === "action"
                ? (deps.schema?.getExecutionKind?.(item, deps.registry) || "instant")
                : null;

            const existingMatch = existingByName.get(name) || null;
            const hasNameConflict = Boolean(existingMatch);
            if (hasNameConflict) conflictCount += 1;

            const resolvedSuffixName = resolveSuffixName(name, reservedNames);

            entries.push({
                index: i,
                item,
                name,
                kind,
                kindLabel,
                summary,
                executionKind,
                isHighRisk,
                defaultSelected: !isHighRisk,
                sourcePreview,
                codeModeLabel,
                hasNameConflict,
                existingId: existingMatch ? existingMatch.id : null,
                existingKind: existingMatch ? existingMatch.kind : null,
                resolvedSuffixName,
            });
        }

        return {
            ok: true,
            version: parsed?.version || SHARE_VERSION,
            exportedAt: typeof parsed?.exportedAt === "string" ? parsed.exportedAt : null,
            totalCount: entries.length,
            highRiskCount,
            conflictCount,
            hasHighRisk: highRiskCount > 0,
            entries,
        };
    }

    function isEntrySelected(selectionMap, entry) {
        if (selectionMap === null || selectionMap === undefined) {
            return Boolean(entry.defaultSelected);
        }
        if (selectionMap instanceof Set) {
            return selectionMap.has(entry.index);
        }
        if (selectionMap instanceof Map) {
            return Boolean(selectionMap.get(entry.index));
        }
        if (Array.isArray(selectionMap)) {
            if (selectionMap.length > 0 && selectionMap.every(v => typeof v === "boolean")) {
                return Boolean(selectionMap[entry.index]);
            }
            return selectionMap.includes(entry.index);
        }
        if (typeof selectionMap === "object") {
            return Boolean(selectionMap[entry.index]);
        }
        return false;
    }

    function applyImport(preview, selectionMap, options = {}) {
        const store = options?.store || null;
        if (!store || typeof store.create !== "function" || typeof store.list !== "function") {
            return {
                ok: false,
                importedCount: 0,
                overwrittenCount: 0,
                skippedCount: 0,
                importedIds: [],
                importedItems: [],
                errors: ["言灵全局存储未就绪，无法执行导入"],
                summary: "导入失败：言灵全局存储未就绪",
            };
        }
        if (!preview || !Array.isArray(preview.entries) || preview.entries.length === 0) {
            return {
                ok: false,
                importedCount: 0,
                overwrittenCount: 0,
                skippedCount: 0,
                importedIds: [],
                importedItems: [],
                errors: ["没有可导入的预览条目"],
                summary: "导入失败：没有可导入的预览条目",
            };
        }

        const deps = resolveDeps(options);
        const conflictStrategy = options.conflictStrategy === "overwrite" ? "overwrite" : "suffix";
        const currentList = store.list();
        const existingByName = new Map();
        const usedNames = new Set();
        for (const ex of currentList) {
            const exName = String(ex?.name || "").trim();
            if (!exName) continue;
            if (!existingByName.has(exName)) existingByName.set(exName, ex);
            usedNames.add(exName);
        }

        let importedCount = 0;
        let overwrittenCount = 0;
        let skippedCount = 0;
        const importedIds = [];
        const importedItems = [];
        const errors = [];

        for (const entry of preview.entries) {
            if (!entry || !entry.item) {
                skippedCount += 1;
                continue;
            }
            if (!isEntrySelected(selectionMap, entry)) {
                skippedCount += 1;
                continue;
            }

            const rawItem = clonePlain(entry.item);
            delete rawItem.id;
            delete rawItem.order;
            delete rawItem.createdAt;
            delete rawItem.updatedAt;
            delete rawItem.legacyIndex;

            if (hasTamperedGuardCode(rawItem, deps.schema, deps.registry, deps.codeRunner)) {
                errors.push(`「${String(rawItem.name || entry.name || "未命名")}」为非法篡改的自动守护，已拒绝导入`);
                continue;
            }

            let validated = rawItem;
            if (deps.schema && typeof deps.schema.validateYanling === "function") {
                const check = deps.schema.validateYanling(rawItem, deps.registry);
                if (!check.ok) {
                    errors.push(`「${String(rawItem.name || entry.name || "未命名")}」校验失败：${check.errors.join("；")}`);
                    continue;
                }
                validated = check.item;
            }

            const payload = toPortableItem(validated);
            const existing = existingByName.get(payload.name) || null;

            if (conflictStrategy === "overwrite" && existing) {
                if (existing.kind === payload.kind && typeof store.update === "function") {
                    const upd = store.update(existing.id, payload);
                    if (!upd || !upd.ok || !upd.item) {
                        const errMsg = Array.isArray(upd?.errors) && upd.errors.length > 0
                            ? upd.errors.join("；")
                            : "覆盖保存失败";
                        errors.push(`覆盖「${payload.name}」失败：${errMsg}`);
                        continue;
                    }
                    overwrittenCount += 1;
                    importedIds.push(upd.item.id);
                    importedItems.push(upd.item);
                    existingByName.set(upd.item.name, upd.item);
                } else {
                    // Cross-kind overwrite: preserve exact list position while cleanly stripping old kind-specific fields
                    const beforeList = store.list();
                    const targetIdx = beforeList.findIndex(it => it.id === existing.id);
                    const removed = typeof store.remove === "function" ? store.remove(existing.id) : { ok: false };
                    if (!removed || !removed.ok) {
                        errors.push(`覆盖「${payload.name}」失败：无法替换原有条目`);
                        continue;
                    }
                    const created = store.create(payload);
                    if (!created || !created.ok || !created.item) {
                        // Restore previous item on unexpected create failure
                        store.create(toPortableItem(existing));
                        const errMsg = Array.isArray(created?.errors) && created.errors.length > 0
                            ? created.errors.join("；")
                            : "创建替换条目失败";
                        errors.push(`覆盖「${payload.name}」失败：${errMsg}`);
                        continue;
                    }
                    if (targetIdx >= 0 && typeof store.moveUp === "function") {
                        let curIdx = store.list().findIndex(it => it.id === created.item.id);
                        while (curIdx > targetIdx) {
                            const mv = store.moveUp(created.item.id);
                            if (!mv || !mv.moved) break;
                            curIdx -= 1;
                        }
                    }
                    const finalItem = typeof store.get === "function" ? (store.get(created.item.id) || created.item) : created.item;
                    overwrittenCount += 1;
                    importedIds.push(finalItem.id);
                    importedItems.push(finalItem);
                    existingByName.set(finalItem.name, finalItem);
                }
            } else {
                payload.name = resolveSuffixName(payload.name, usedNames);
                const created = store.create(payload);
                if (!created || !created.ok || !created.item) {
                    const errMsg = Array.isArray(created?.errors) && created.errors.length > 0
                        ? created.errors.join("；")
                        : "导入保存失败";
                    errors.push(`导入「${payload.name}」失败：${errMsg}`);
                    continue;
                }
                importedCount += 1;
                importedIds.push(created.item.id);
                importedItems.push(created.item);
                existingByName.set(created.item.name, created.item);
            }
        }

        const totalApplied = importedCount + overwrittenCount;
        let summary = "";
        if (totalApplied > 0) {
            const parts = [];
            if (importedCount > 0) parts.push(`新增 ${importedCount} 条`);
            if (overwrittenCount > 0) parts.push(`覆盖 ${overwrittenCount} 条`);
            if (skippedCount > 0) parts.push(`跳过 ${skippedCount} 条`);
            summary = `已导入 ${totalApplied} 条言灵（${parts.join("，")}）`;
        } else if (errors.length > 0) {
            summary = `导入失败：${errors.join("；")}`;
        } else {
            summary = "未选择任何需要导入的言灵条目";
        }

        return {
            ok: errors.length === 0,
            importedCount,
            overwrittenCount,
            skippedCount,
            importedIds,
            importedItems,
            errors,
            summary,
        };
    }

    // =========================================================================
    // Pure Controlled DOM UI Renderers (Share View + Quick Bar + Library Reset)
    // =========================================================================
    const shareViewStates = new WeakMap();
    const quickBarStates = new WeakMap();

    function clearEl(el) {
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

    function onEl(el, type, handler) {
        if (!el || typeof handler !== "function") return;
        if (typeof el.addEventListener === "function") {
            el.addEventListener(type, handler);
        } else {
            el[`on${type}`] = handler;
        }
    }

    function createEl(doc, tag, className, text) {
        const el = doc.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function createBtn(doc, text, className, attrs, onClick) {
        const btn = createEl(doc, "button", className || "CE-yanling-btn dol-btn", text);
        btn.type = "button";
        if (attrs && typeof attrs === "object") {
            for (const [k, v] of Object.entries(attrs)) {
                if (v !== undefined && v !== null) btn.setAttribute(k, String(v));
            }
        }
        if (typeof onClick === "function") {
            onEl(btn, "click", onClick);
        }
        return btn;
    }

    function copyTextWithFallback(text, host, outputEl, onStatus) {
        if (outputEl && typeof outputEl.select === "function") {
            try { outputEl.select(); } catch (_) { /* ignore */ }
        }
        const nav = host?.navigator || (typeof navigator !== "undefined" ? navigator : null);
        const clip = nav && nav.clipboard;
        if (clip && typeof clip.writeText === "function") {
            try {
                const maybePromise = clip.writeText(String(text || ""));
                if (maybePromise && typeof maybePromise.then === "function") {
                    maybePromise.then(
                        () => onStatus(true, "已复制分享码到剪贴板"),
                        () => onStatus(false, "自动复制受限，请手动全选上方文本框复制分享码"),
                    );
                }
                onStatus(true, "已复制分享码到剪贴板");
                return true;
            } catch (_) {
                onStatus(false, "自动复制受限，请手动全选上方文本框复制分享码");
                return false;
            }
        }
        onStatus(false, "当前环境不支持自动剪贴板，请手动全选上方文本框复制分享码");
        return false;
    }

    function performLibraryReset(ctx, afterReset) {
        const store = ctx?.store;
        if (!store || typeof store.resetAll !== "function") return false;
        store.resetAll();
        if (ctx?.runtime && typeof ctx.runtime.clearUndo === "function") {
            ctx.runtime.clearUndo();
        }
        if (typeof afterReset === "function") {
            afterReset();
        }
        if (typeof ctx?.showFeedback === "function") {
            ctx.showFeedback({
                ok: true,
                executionKind: "instant",
                undoable: false,
                summary: "已清空本地言灵库，恢复初始空状态引导。",
            });
        }
        if (typeof ctx?.refreshAll === "function") {
            ctx.refreshAll();
        } else {
            if (typeof ctx?.refresh === "function") ctx.refresh();
            ctx?.host?.setup?.CEYanlingUI?.refreshSidebars?.(ctx.host);
        }
        if (typeof ctx?.switchView === "function") {
            ctx.switchView("mine");
        }
        return true;
    }

    function buildResetConfirmPanel(doc, itemCount, onConfirm, onCancel) {
        const panel = createEl(doc, "div", "CE-yanling-reset-confirm");
        panel.setAttribute("data-role", "reset-confirm-panel");
        const warnText = itemCount > 0
            ? `危险操作二次确认：即将清空本地全部 ${itemCount} 条言灵（含钉选状态与偏好设置）并恢复初始空状态引导，此操作不可撤销。确定继续吗？`
            : "危险操作二次确认：确定重置本地言灵库配置并恢复初始空状态引导吗？";
        panel.appendChild(createEl(doc, "div", "CE-yanling-reset-confirm-text", warnText));

        const btns = createEl(doc, "div", "CE-yanling-reset-confirm-actions");
        btns.appendChild(
            createBtn(
                doc,
                "确认清空全部本地言灵",
                "CE-yanling-btn CE-yanling-btn-danger dol-btn small",
                { "data-action": "reset-library-confirm" },
                onConfirm,
            ),
        );
        btns.appendChild(
            createBtn(
                doc,
                "取消",
                "CE-yanling-btn dol-btn small",
                { "data-action": "reset-library-cancel" },
                onCancel,
            ),
        );
        panel.appendChild(btns);
        return panel;
    }

    function getShareViewState(container, doc) {
        let st = shareViewStates.get(container);
        if (!st) {
            st = {
                initializedSelection: false,
                exportSelectedIds: new Set(),
                exportCode: "",
                exportStatus: "",
                exportIsError: false,
                importText: "",
                importError: "",
                preview: null,
                importSelection: {},
                conflictStrategy: "suffix",
                resetConfirmOpen: false,
                lastCtx: null,
                // Persistent DOM shell elements so <textarea> never unmounts (preserves focus, selection & IME)
                rootEl: null,
                exportToolbarEl: null,
                exportListEl: null,
                outputArea: null,
                exportFooterEl: null,
                importInput: null,
                importToolbarEl: null,
                importErrorSlot: null,
                importPreviewSlot: null,
                resetBodySlot: null,
            };
            shareViewStates.set(container, st);
        }
        if (doc && (!st.rootEl || st.rootEl.parentNode !== container)) {
            st.rootEl = createEl(doc, "div", "CE-yanling-share-view");

            // Section 1 shell: Export
            const exportSection = createEl(doc, "div", "CE-yanling-share-section CE-yanling-share-export");
            exportSection.appendChild(createEl(doc, "div", "CE-yanling-share-section-title", "1. 导出言灵分享码（跨设备迁移 / 社区分享）"));
            exportSection.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-share-hint",
                    "可单条导出、勾选多条导出，或一键导出整套本地言灵库（涵盖动作言灵、状态监控、自动守护与高级代码言灵）。",
                ),
            );
            st.exportToolbarEl = createEl(doc, "div", "CE-yanling-share-toolbar");
            st.exportListEl = createEl(doc, "div", "CE-yanling-share-export-list");
            st.outputArea = createEl(doc, "textarea", "CE-yanling-share-textarea");
            st.outputArea.setAttribute("data-role", "share-export-output");
            st.outputArea.setAttribute("readonly", "readonly");
            st.outputArea.readOnly = true;
            st.outputArea.placeholder = "点击上方「生成分享码」或单条「仅导出此条」后，便携分享码将显示在此处…";
            st.exportFooterEl = createEl(doc, "div", "CE-yanling-share-export-footer");

            exportSection.appendChild(st.exportToolbarEl);
            exportSection.appendChild(st.exportListEl);
            exportSection.appendChild(st.outputArea);
            exportSection.appendChild(st.exportFooterEl);

            // Section 2 shell: Import
            const importSection = createEl(doc, "div", "CE-yanling-share-section CE-yanling-share-import");
            importSection.appendChild(createEl(doc, "div", "CE-yanling-share-section-title", "2. 导入言灵分享码（先审查中文预览再导入）"));
            importSection.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-share-hint",
                    "粘贴以 CEYL1: 开头的分享码并点击「解析预览」。所有高级代码言灵默认取消勾选、标红警示并展开完整源码，仅在您显式勾选后才会导入。",
                ),
            );
            st.importInput = createEl(doc, "textarea", "CE-yanling-share-textarea");
            st.importInput.setAttribute("data-role", "share-import-input");
            st.importInput.placeholder = "在此粘贴 CEYL1:... 分享码";
            onEl(st.importInput, "input", e => {
                st.importText = String(e?.target?.value ?? st.importInput.value ?? "");
            });
            st.importToolbarEl = createEl(doc, "div", "CE-yanling-share-toolbar");
            st.importErrorSlot = createEl(doc, "div", "CE-yanling-share-error-slot");
            st.importPreviewSlot = createEl(doc, "div", "CE-yanling-share-preview-slot");

            importSection.appendChild(st.importInput);
            importSection.appendChild(st.importToolbarEl);
            importSection.appendChild(st.importErrorSlot);
            importSection.appendChild(st.importPreviewSlot);

            // Section 3 shell: Local Library Reset
            const resetSection = createEl(doc, "div", "CE-yanling-share-section CE-yanling-reset-section");
            resetSection.appendChild(createEl(doc, "div", "CE-yanling-share-section-title", "3. 重置 / 清空本地言灵库"));
            resetSection.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-share-hint",
                    "安全清空保存在浏览器本地的全部言灵、侧边栏钉选与偏好并恢复空状态引导。不会修改当前游戏存档内的任何角色数据。",
                ),
            );
            st.resetBodySlot = createEl(doc, "div", "CE-yanling-reset-body");
            resetSection.appendChild(st.resetBodySlot);

            st.rootEl.appendChild(exportSection);
            st.rootEl.appendChild(importSection);
            st.rootEl.appendChild(resetSection);

            clearEl(container);
            container.appendChild(st.rootEl);
        }
        return st;
    }

    function renderShareView(ctx) {
        if (!ctx || !ctx.container || !ctx.doc) return false;
        const { container, doc, host, store, schema, registry, showFeedback, refreshAll } = ctx;
        const codeRunner = host?.setup?.CEYanlingCodeRunner || null;
        const st = getShareViewState(container, doc);
        st.lastCtx = ctx;

        const items = store && typeof store.list === "function" ? store.list() : [];
        const validIdSet = new Set(items.map(it => it.id));
        for (const id of Array.from(st.exportSelectedIds)) {
            if (!validIdSet.has(id)) st.exportSelectedIds.delete(id);
        }
        if (!st.initializedSelection && items.length > 0) {
            for (const it of items) st.exportSelectedIds.add(it.id);
            st.initializedSelection = true;
        } else if (items.length === 0) {
            st.initializedSelection = false;
        }

        // =====================================================================
        // Section 1: Export Portable Versioned Share Code
        // =====================================================================
        clearEl(st.exportToolbarEl);
        const selectAllBtn = createBtn(
            doc,
            "全选",
            "CE-yanling-btn dol-btn small",
            { "data-action": "share-select-all" },
            () => {
                for (const it of items) st.exportSelectedIds.add(it.id);
                st.initializedSelection = true;
                renderShareView(ctx);
            },
        );
        selectAllBtn.disabled = items.length === 0;

        const selectNoneBtn = createBtn(
            doc,
            "取消全选",
            "CE-yanling-btn dol-btn small",
            { "data-action": "share-select-none" },
            () => {
                st.exportSelectedIds.clear();
                st.initializedSelection = true;
                renderShareView(ctx);
            },
        );
        selectNoneBtn.disabled = items.length === 0;

        const generateSelectedBtn = createBtn(
            doc,
            "生成分享码",
            "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
            { "data-action": "share-generate-code" },
            () => {
                const chosen = items.filter(it => st.exportSelectedIds.has(it.id));
                const exp = exportItems(chosen, { schema, registry, codeRunner, host });
                if (!exp.ok) {
                    st.exportCode = "";
                    st.exportIsError = true;
                    st.exportStatus = exp.error || "生成分享码失败";
                } else {
                    st.exportCode = exp.shareCode;
                    st.exportIsError = false;
                    st.exportStatus = exp.hasHighRisk
                        ? `已生成包含 ${exp.count} 条言灵的便携分享码（内含高危代码言灵，接收方导入时将默认拦截审查）。`
                        : `已生成包含 ${exp.count} 条言灵的便携分享码。`;
                }
                renderShareView(ctx);
            },
        );
        generateSelectedBtn.disabled = items.length === 0;

        const exportAllBtn = createBtn(
            doc,
            "导出整套言灵库",
            "CE-yanling-btn dol-btn small",
            { "data-action": "share-export-all" },
            () => {
                st.exportSelectedIds.clear();
                for (const it of items) st.exportSelectedIds.add(it.id);
                st.initializedSelection = true;
                const exp = exportItems(items, { schema, registry, codeRunner, host });
                if (!exp.ok) {
                    st.exportCode = "";
                    st.exportIsError = true;
                    st.exportStatus = exp.error || "导出整套言灵库失败";
                } else {
                    st.exportCode = exp.shareCode;
                    st.exportIsError = false;
                    st.exportStatus = exp.hasHighRisk
                        ? `已导出整套言灵库（共 ${exp.count} 条，含高危代码言灵）。`
                        : `已导出整套言灵库（共 ${exp.count} 条）。`;
                }
                renderShareView(ctx);
            },
        );
        exportAllBtn.disabled = items.length === 0;

        st.exportToolbarEl.appendChild(selectAllBtn);
        st.exportToolbarEl.appendChild(selectNoneBtn);
        st.exportToolbarEl.appendChild(generateSelectedBtn);
        st.exportToolbarEl.appendChild(exportAllBtn);

        clearEl(st.exportListEl);
        if (items.length === 0) {
            st.exportListEl.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-share-empty",
                    "当前本地言灵库为空。可先在「我的言灵」新建言灵，或直接在下方粘贴社区分享码导入。",
                ),
            );
        } else {
            for (const item of items) {
                const row = createEl(doc, "div", "CE-yanling-share-export-item");
                row.setAttribute("data-yanling-id", item.id);
                row.setAttribute("data-yanling-kind", item.kind);

                const left = createEl(doc, "label", "CE-yanling-share-item-check");
                const cb = createEl(doc, "input", "CE-yanling-checkbox");
                cb.type = "checkbox";
                cb.checked = st.exportSelectedIds.has(item.id);
                cb.setAttribute("data-action", "share-toggle-export-item");
                cb.setAttribute("data-yanling-id", item.id);
                onEl(cb, "change", e => {
                    const checked = Boolean(e?.target?.checked ?? cb.checked);
                    if (checked) st.exportSelectedIds.add(item.id);
                    else st.exportSelectedIds.delete(item.id);
                    st.initializedSelection = true;
                });

                const info = createEl(doc, "div", "CE-yanling-share-item-info");
                const head = createEl(doc, "div", "CE-yanling-share-item-head");
                head.appendChild(createEl(doc, "span", "CE-yanling-share-item-name", item.name));
                const kindLabel = schema?.KIND_LABELS?.[item.kind] || KIND_LABELS_FALLBACK[item.kind] || item.kind;
                head.appendChild(createEl(doc, "span", `CE-yanling-badge CE-yanling-badge-kind-${item.kind}`, kindLabel));
                if (isCodeEntry(item, codeRunner)) {
                    const riskBadge = createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
                    riskBadge.setAttribute("data-badge", "high-risk");
                    head.appendChild(riskBadge);
                }
                info.appendChild(head);
                const summaryText = schema?.summarizeYanling?.(item, registry) || item.description || kindLabel;
                info.appendChild(createEl(doc, "div", "CE-yanling-share-item-summary", summaryText));

                left.appendChild(cb);
                left.appendChild(info);
                row.appendChild(left);

                row.appendChild(
                    createBtn(
                        doc,
                        "仅导出此条",
                        "CE-yanling-btn dol-btn tiny",
                        { "data-action": "share-export-single", "data-yanling-id": item.id },
                        () => {
                            st.exportSelectedIds.clear();
                            st.exportSelectedIds.add(item.id);
                            st.initializedSelection = true;
                            const exp = exportItems(item, { schema, registry, codeRunner, host });
                            if (!exp.ok) {
                                st.exportCode = "";
                                st.exportIsError = true;
                                st.exportStatus = exp.error || "导出单条言灵失败";
                            } else {
                                st.exportCode = exp.shareCode;
                                st.exportIsError = false;
                                st.exportStatus = `已生成单条言灵「${item.name}」的便携分享码。`;
                            }
                            renderShareView(ctx);
                        },
                    ),
                );
                st.exportListEl.appendChild(row);
            }
        }

        st.outputArea.value = st.exportCode;

        clearEl(st.exportFooterEl);
        const copyBtn = createBtn(
            doc,
            "复制分享码",
            "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
            { "data-action": "share-copy-code" },
            () => {
                if (!st.exportCode) {
                    st.exportIsError = true;
                    st.exportStatus = "尚未生成分享码，请先点击「生成分享码」";
                    renderShareView(ctx);
                    return;
                }
                copyTextWithFallback(st.exportCode, host, st.outputArea, (ok, msg) => {
                    st.exportIsError = !ok;
                    st.exportStatus = msg;
                    if (typeof showFeedback === "function") {
                        showFeedback({ ok, executionKind: "instant", undoable: false, summary: msg });
                    }
                    renderShareView(ctx);
                });
            },
        );
        copyBtn.disabled = !st.exportCode;
        st.exportFooterEl.appendChild(copyBtn);

        if (st.exportStatus) {
            st.exportFooterEl.appendChild(
                createEl(
                    doc,
                    "span",
                    st.exportIsError ? "CE-yanling-share-status CE-yanling-share-status-error" : "CE-yanling-share-status",
                    st.exportStatus,
                ),
            );
        }

        // =====================================================================
        // Section 2: Import Share Code with Controlled Chinese Security Preview
        // =====================================================================
        if (st.importInput.value !== st.importText) {
            st.importInput.value = st.importText;
        }

        clearEl(st.importToolbarEl);
        st.importToolbarEl.appendChild(
            createBtn(
                doc,
                "解析预览",
                "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
                { "data-action": "share-parse-preview" },
                () => {
                    const rawCode = String(st.importInput.value ?? st.importText ?? "");
                    st.importText = rawCode;
                    const parsed = parseShareCode(rawCode, registry, { schema, codeRunner, host });
                    if (!parsed.ok) {
                        st.preview = null;
                        st.importSelection = {};
                        st.importError = parsed.error || "分享码解析失败";
                        renderShareView(ctx);
                        return;
                    }
                    const preview = buildImportPreview(parsed, items, registry, { schema, codeRunner, host });
                    if (!preview.ok) {
                        st.preview = null;
                        st.importSelection = {};
                        st.importError = preview.error || "无法构建导入预览";
                        renderShareView(ctx);
                        return;
                    }
                    st.preview = preview;
                    st.importError = "";
                    st.importSelection = {};
                    for (const entry of preview.entries) {
                        st.importSelection[entry.index] = Boolean(entry.defaultSelected);
                    }
                    renderShareView(ctx);
                },
            ),
        );
        st.importToolbarEl.appendChild(
            createBtn(
                doc,
                "清空输入",
                "CE-yanling-btn dol-btn small",
                { "data-action": "share-clear-import" },
                () => {
                    st.importText = "";
                    st.importInput.value = "";
                    st.importError = "";
                    st.preview = null;
                    st.importSelection = {};
                    renderShareView(ctx);
                },
            ),
        );

        clearEl(st.importErrorSlot);
        if (st.importError) {
            const errEl = createEl(doc, "div", "CE-yanling-share-error", st.importError);
            errEl.setAttribute("data-role", "share-import-error");
            st.importErrorSlot.appendChild(errEl);
        }

        clearEl(st.importPreviewSlot);
        if (st.preview && Array.isArray(st.preview.entries) && st.preview.entries.length > 0) {
            const previewBox = createEl(doc, "div", "CE-yanling-share-preview");
            previewBox.setAttribute("data-role", "share-import-preview");

            const previewHead = createEl(doc, "div", "CE-yanling-share-preview-head");
            const summaryLine = st.preview.hasHighRisk
                ? `解析成功：共 ${st.preview.totalCount} 条言灵（含 ${st.preview.highRiskCount} 条高危代码言灵，已默认取消勾选并标红展开完整源码，请逐条审查）。`
                : `解析成功：共 ${st.preview.totalCount} 条安全声明式言灵，请确认勾选要导入的条目。`;
            previewHead.appendChild(
                createEl(
                    doc,
                    "div",
                    st.preview.hasHighRisk ? "CE-yanling-share-preview-summary-warn" : "CE-yanling-share-preview-summary-ok",
                    summaryLine,
                ),
            );

            // Conflict resolution strategy control
            const conflictRow = createEl(doc, "div", "CE-yanling-share-conflict-control");
            conflictRow.appendChild(createEl(doc, "label", "CE-yanling-form-label", "同名冲突策略"));
            const strategySelect = createEl(doc, "select", "CE-yanling-select");
            strategySelect.setAttribute("data-field", "share-conflict-strategy");
            const optSuffix = createEl(doc, "option", "", "重名自动加后缀保留双方（推荐默认）");
            optSuffix.value = "suffix";
            const optOverwrite = createEl(doc, "option", "", "覆盖本地同名言灵（原地替换）");
            optOverwrite.value = "overwrite";
            strategySelect.appendChild(optSuffix);
            strategySelect.appendChild(optOverwrite);
            strategySelect.value = st.conflictStrategy === "overwrite" ? "overwrite" : "suffix";
            conflictRow.appendChild(strategySelect);
            previewHead.appendChild(conflictRow);
            previewBox.appendChild(previewHead);

            const listWrap = createEl(doc, "div", "CE-yanling-share-preview-list");
            const renderPreviewEntries = () => {
                clearEl(listWrap);
                for (const entry of st.preview.entries) {
                    const rowCls = entry.isHighRisk
                        ? "CE-yanling-share-preview-item CE-yanling-share-high-risk"
                        : "CE-yanling-share-preview-item";
                    const row = createEl(doc, "div", rowCls);
                    row.setAttribute("data-preview-index", String(entry.index));
                    row.setAttribute("data-yanling-kind", entry.kind);
                    row.setAttribute("data-high-risk", entry.isHighRisk ? "true" : "false");

                    const header = createEl(doc, "label", "CE-yanling-share-preview-item-head");
                    const cb = createEl(doc, "input", "CE-yanling-checkbox");
                    cb.type = "checkbox";
                    cb.checked = Boolean(st.importSelection[entry.index]);
                    cb.setAttribute("data-action", "share-toggle-import-item");
                    cb.setAttribute("data-preview-index", String(entry.index));
                    onEl(cb, "change", e => {
                        st.importSelection[entry.index] = Boolean(e?.target?.checked ?? cb.checked);
                        st.importError = "";
                    });

                    header.appendChild(cb);
                    header.appendChild(createEl(doc, "span", "CE-yanling-share-preview-name", entry.name));
                    header.appendChild(
                        createEl(doc, "span", `CE-yanling-badge CE-yanling-badge-kind-${entry.kind}`, entry.kindLabel),
                    );
                    if (entry.kind === "action" && entry.executionKind) {
                        const isJump = entry.executionKind === "scene-jump";
                        header.appendChild(
                            createEl(
                                doc,
                                "span",
                                isJump ? "CE-yanling-badge CE-yanling-badge-scene-jump" : "CE-yanling-badge CE-yanling-badge-instant",
                                isJump ? "触发场景" : "即时生效",
                            ),
                        );
                    }
                    if (entry.isHighRisk) {
                        const riskBadge = createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
                        riskBadge.setAttribute("data-badge", "high-risk");
                        header.appendChild(riskBadge);
                        if (entry.codeModeLabel) {
                            header.appendChild(createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-code-mode", entry.codeModeLabel));
                        }
                    }
                    row.appendChild(header);

                    row.appendChild(createEl(doc, "div", "CE-yanling-share-preview-summary", entry.summary));

                    if (entry.hasNameConflict) {
                        const conflictMsg = st.conflictStrategy === "overwrite"
                            ? `覆盖警告：本地已存在同名言灵「${entry.name}」，确认后将原地覆盖原有条目。`
                            : `重名提示：本地已存在同名言灵「${entry.name}」，将自动重命名为「${entry.resolvedSuffixName}」以保留双方。`;
                        const conflictEl = createEl(
                            doc,
                            "div",
                            st.conflictStrategy === "overwrite"
                                ? "CE-yanling-share-conflict-notice CE-yanling-share-conflict-overwrite"
                                : "CE-yanling-share-conflict-notice",
                            conflictMsg,
                        );
                        conflictEl.setAttribute("data-role", "share-conflict-notice");
                        row.appendChild(conflictEl);
                    }

                    if (entry.isHighRisk) {
                        row.appendChild(
                            createEl(
                                doc,
                                "div",
                                "CE-yanling-share-high-risk-warning",
                                "高危警示：此条目为高级代码言灵，默认取消勾选。请务必仔细审查下方完整源码，确认安全后再手动勾选导入！",
                            ),
                        );
                        const sourcePre = createEl(doc, "pre", "CE-yanling-share-source", entry.sourcePreview ?? "");
                        sourcePre.setAttribute("data-role", "share-source-code");
                        row.appendChild(sourcePre);
                    }

                    listWrap.appendChild(row);
                }
            };
            onEl(strategySelect, "change", e => {
                const next = String(e?.target?.value ?? strategySelect.value ?? "suffix");
                st.conflictStrategy = next === "overwrite" ? "overwrite" : "suffix";
                renderPreviewEntries();
            });
            renderPreviewEntries();
            previewBox.appendChild(listWrap);

            const previewFooter = createEl(doc, "div", "CE-yanling-share-preview-footer");
            previewFooter.appendChild(
                createBtn(
                    doc,
                    "确认导入选中项",
                    "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
                    { "data-action": "share-confirm-import" },
                    () => {
                        const selectedCount = st.preview.entries.filter(e => Boolean(st.importSelection[e.index])).length;
                        if (selectedCount === 0) {
                            st.importError = "请先勾选至少 1 条要导入的言灵条目";
                            renderShareView(ctx);
                            return;
                        }
                        const res = applyImport(st.preview, st.importSelection, {
                            store,
                            conflictStrategy: st.conflictStrategy,
                            schema,
                            registry,
                            codeRunner,
                            host,
                        });
                        if (!res.ok && res.importedCount === 0 && res.overwrittenCount === 0) {
                            st.importError = res.errors.join("；") || res.summary;
                            renderShareView(ctx);
                            return;
                        }
                        st.preview = null;
                        st.importSelection = {};
                        st.importText = "";
                        st.importInput.value = "";
                        st.importError = res.errors.length > 0 ? res.errors.join("；") : "";
                        st.initializedSelection = false;
                        if (typeof showFeedback === "function") {
                            showFeedback({
                                ok: res.ok,
                                executionKind: "instant",
                                undoable: false,
                                summary: res.summary,
                            });
                        }
                        if (typeof refreshAll === "function") {
                            refreshAll();
                        }
                        renderShareView(ctx);
                    },
                ),
            );
            previewFooter.appendChild(
                createBtn(
                    doc,
                    "仅全选安全项",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "share-select-safe" },
                    () => {
                        for (const entry of st.preview.entries) {
                            st.importSelection[entry.index] = !entry.isHighRisk;
                        }
                        st.importError = "";
                        renderShareView(ctx);
                    },
                ),
            );
            previewFooter.appendChild(
                createBtn(
                    doc,
                    "取消预览",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "share-cancel-preview" },
                    () => {
                        st.preview = null;
                        st.importSelection = {};
                        st.importError = "";
                        renderShareView(ctx);
                    },
                ),
            );
            previewBox.appendChild(previewFooter);
            st.importPreviewSlot.appendChild(previewBox);
        }

        // =====================================================================
        // Section 3: Local Library Reset with Explicit Two-Step Inline Confirm
        // =====================================================================
        clearEl(st.resetBodySlot);
        const resetBtn = createBtn(
            doc,
            "重置/清空本地言灵库",
            "CE-yanling-btn CE-yanling-btn-danger dol-btn small",
            { "data-action": "reset-library" },
            () => {
                st.resetConfirmOpen = true;
                renderShareView(ctx);
            },
        );
        st.resetBodySlot.appendChild(resetBtn);

        if (st.resetConfirmOpen) {
            st.resetBodySlot.appendChild(
                buildResetConfirmPanel(
                    doc,
                    items.length,
                    () => {
                        performLibraryReset(ctx, () => {
                            st.initializedSelection = false;
                            st.exportSelectedIds.clear();
                            st.exportCode = "";
                            st.exportStatus = "";
                            st.exportIsError = false;
                            st.importText = "";
                            st.importInput.value = "";
                            st.importError = "";
                            st.preview = null;
                            st.importSelection = {};
                            st.conflictStrategy = "suffix";
                            st.resetConfirmOpen = false;
                        });
                        if (typeof ctx.switchView !== "function") {
                            renderShareView(ctx);
                        }
                    },
                    () => {
                        st.resetConfirmOpen = false;
                        renderShareView(ctx);
                    },
                ),
            );
        }

        return true;
    }

    function getQuickBarState(container) {
        let st = quickBarStates.get(container);
        if (!st) {
            st = {
                selectedId: "",
                quickCode: "",
                quickStatus: "",
                quickIsError: false,
                resetConfirmOpen: false,
                subscribedStore: null,
                unsubscribe: null,
                lastCtx: null,
            };
            quickBarStates.set(container, st);
        }
        return st;
    }

    function renderMineQuickBar(ctx) {
        if (!ctx || !ctx.container || !ctx.doc || !ctx.store) return false;
        const { container, doc, host, store, schema, registry, showFeedback } = ctx;
        const codeRunner = host?.setup?.CEYanlingCodeRunner || null;
        const st = getQuickBarState(container);
        st.lastCtx = ctx;

        if (typeof store.subscribe === "function" && st.subscribedStore !== store) {
            if (typeof st.unsubscribe === "function") {
                try { st.unsubscribe(); } catch (_) { /* ignore */ }
            }
            st.subscribedStore = store;
            st.unsubscribe = store.subscribe(() => {
                if (!container.parentNode) return;
                if (st.lastCtx) renderMineQuickBar(st.lastCtx);
            });
        }

        const items = typeof store.list === "function" ? store.list() : [];
        clearEl(container);

        if (items.length === 0) {
            st.selectedId = "";
            st.quickCode = "";
            st.quickStatus = "";
            st.resetConfirmOpen = false;
            return false;
        }

        if (!items.some(it => it.id === st.selectedId)) {
            st.selectedId = items[0].id;
        }

        const bar = createEl(doc, "div", "CE-yanling-share-quickbar");
        const row = createEl(doc, "div", "CE-yanling-share-quickbar-row");

        const quickSelect = createEl(doc, "select", "CE-yanling-select CE-yanling-share-quick-select");
        quickSelect.setAttribute("data-role", "quick-export-select");
        for (const it of items) {
            const opt = createEl(doc, "option", "", it.name);
            opt.value = it.id;
            quickSelect.appendChild(opt);
        }
        quickSelect.value = st.selectedId;
        onEl(quickSelect, "change", e => {
            st.selectedId = String(e?.target?.value ?? quickSelect.value ?? items[0].id);
        });
        row.appendChild(quickSelect);

        row.appendChild(
            createBtn(
                doc,
                "导出单条分享码",
                "CE-yanling-btn dol-btn tiny",
                { "data-action": "quick-export-single" },
                () => {
                    const target = items.find(it => it.id === st.selectedId) || items[0];
                    if (!target) return;
                    const exp = exportItems(target, { schema, registry, codeRunner, host });
                    if (!exp.ok) {
                        st.quickCode = "";
                        st.quickIsError = true;
                        st.quickStatus = exp.error || "导出分享码失败";
                    } else {
                        st.quickCode = exp.shareCode;
                        st.quickIsError = false;
                        st.quickStatus = `已生成「${target.name}」的单条分享码`;
                    }
                    renderMineQuickBar(ctx);
                },
            ),
        );

        row.appendChild(
            createBtn(
                doc,
                "重置/清空本地言灵库",
                "CE-yanling-btn CE-yanling-btn-danger dol-btn tiny",
                { "data-action": "reset-library" },
                () => {
                    st.resetConfirmOpen = true;
                    renderMineQuickBar(ctx);
                },
            ),
        );
        bar.appendChild(row);

        if (st.quickCode || st.quickStatus) {
            const outWrap = createEl(doc, "div", "CE-yanling-share-quick-output");
            if (st.quickCode) {
                const ta = createEl(doc, "textarea", "CE-yanling-share-textarea CE-yanling-share-quick-textarea");
                ta.setAttribute("data-role", "quick-export-output");
                ta.setAttribute("readonly", "readonly");
                ta.readOnly = true;
                ta.value = st.quickCode;
                outWrap.appendChild(ta);

                const outActions = createEl(doc, "div", "CE-yanling-share-export-footer");
                outActions.appendChild(
                    createBtn(
                        doc,
                        "复制分享码",
                        "CE-yanling-btn CE-yanling-btn-primary dol-btn tiny",
                        { "data-action": "quick-copy-code" },
                        () => {
                            copyTextWithFallback(st.quickCode, host, ta, (ok, msg) => {
                                st.quickIsError = !ok;
                                st.quickStatus = msg;
                                if (typeof showFeedback === "function") {
                                    showFeedback({ ok, executionKind: "instant", undoable: false, summary: msg });
                                }
                                renderMineQuickBar(ctx);
                            });
                        },
                    ),
                );
                outActions.appendChild(
                    createBtn(
                        doc,
                        "收起",
                        "CE-yanling-btn dol-btn tiny",
                        { "data-action": "quick-close-code" },
                        () => {
                            st.quickCode = "";
                            st.quickStatus = "";
                            st.quickIsError = false;
                            renderMineQuickBar(ctx);
                        },
                    ),
                );
                if (st.quickStatus) {
                    outActions.appendChild(
                        createEl(
                            doc,
                            "span",
                            st.quickIsError ? "CE-yanling-share-status CE-yanling-share-status-error" : "CE-yanling-share-status",
                            st.quickStatus,
                        ),
                    );
                }
                outWrap.appendChild(outActions);
            } else if (st.quickStatus) {
                outWrap.appendChild(createEl(doc, "div", "CE-yanling-share-error", st.quickStatus));
            }
            bar.appendChild(outWrap);
        }

        if (st.resetConfirmOpen) {
            bar.appendChild(
                buildResetConfirmPanel(
                    doc,
                    items.length,
                    () => {
                        performLibraryReset(ctx, () => {
                            st.selectedId = "";
                            st.quickCode = "";
                            st.quickStatus = "";
                            st.quickIsError = false;
                            st.resetConfirmOpen = false;
                        });
                    },
                    () => {
                        st.resetConfirmOpen = false;
                        renderMineQuickBar(ctx);
                    },
                ),
            );
        }

        container.appendChild(bar);
        return true;
    }

    function attachToUI(uiApi) {
        if (!uiApi || typeof uiApi !== "object") return false;
        if (typeof uiApi.registerView === "function") {
            uiApi.registerView("share", renderShareView);
        }
        if (typeof uiApi.registerMainPanelHook === "function") {
            uiApi.registerMainPanelHook("share-quick-bar", renderMineQuickBar);
        }
        return true;
    }

    return {
        SHARE_PREFIX,
        SHARE_FORMAT,
        SHARE_VERSION,
        CONFLICT_STRATEGIES,
        encodeBase64Utf8,
        decodeBase64Utf8,
        exportItems,
        parseShareCode,
        buildImportPreview,
        applyImport,
        renderShareView,
        renderMineQuickBar,
        attachToUI,
    };
});
