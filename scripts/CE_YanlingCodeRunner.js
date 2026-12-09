/**
 * Isolated execution engine for Code Yanling (高级代码言灵) and explicit
 * opt-in legacy $cccheat / $cccheat_name save migration.
 *
 * Security boundaries:
 * - JS snippets run inside an isolated strict-mode Function wrapper with controlled host context.
 * - SugarCube compatibility mode runs ONLY on explicit user click inside a detached offscreen DOM container
 *   (NEVER appended to document.body, #CE-yanling-sidebar-root, or #CE-yanling-panel-root).
 * - Code Yanling is strictly barred from Auto-Guard and silent render-time execution.
 * - Legacy $cccheat entries are read-only inspected and migrated only when explicitly checked by the player.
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
            target.setup.CEYanlingCodeRunner = pluginApi;
            installed = true;
            return true;
        };
        if (mount() || !target.document || typeof target.jQuery !== "function") return installed;
        const ns = ".CEYanlingCodeRunnerRegister";
        const retry = () => {
            if (!mount()) return;
            target.jQuery(target.document).off(":storyready" + ns, retry);
        };
        target.jQuery(target.document).off(":storyready" + ns).on(":storyready" + ns, retry);
        return false;
    }
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";

    const CODE_MODES = Object.freeze(["js", "sugarcube"]);
    const CODE_MODE_LABELS = Object.freeze({
        js: "JS 片段",
        sugarcube: "SugarCube 兼容",
    });

    const TWINE_OP_MAP = Object.freeze({
        isnot: "!==",
        is: "===",
        neq: "!==",
        eq: "===",
        not: "!",
        and: "&&",
        or: "||",
        gte: ">=",
        gt: ">",
        lte: "<=",
        lt: "<",
        to: "=",
    });

    const DANGEROUS_HTML_TAG_RE = /(?<!<)<\/?(?:script|iframe|object|embed|svg|img|link|meta|style)\b/i;
    const DANGEROUS_HTML_ATTR_RE = /(?<!<)<[a-z][a-z0-9:-]*(?:\s+[^<>]*?)?\s+on[a-z]+\s*=/i;
    const DANGEROUS_JS_URI_RE = /\bjavascript\s*:/i;

    function resolveHost(host) {
        return host || (typeof window !== "undefined" ? window : globalThis);
    }

    function getHostEngine(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Engine || host.Engine || null;
    }

    function getHostStory(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Story || host.Story || null;
    }

    function getHostState(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.State || host.State || null;
    }

    function getHostWikifier(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Wikifier || host.Wikifier || null;
    }

    function getHostTime(host) {
        if (!host || typeof host !== "object") return null;
        return host.SugarCube?.Time || host.Time || null;
    }

    function getHostSetup(host) {
        if (!host || typeof host !== "object") return null;
        if (host.setup && typeof host.setup === "object") return host.setup;
        if (host.SugarCube?.setup && typeof host.SugarCube.setup === "object") return host.SugarCube.setup;
        return null;
    }

    function getHostVars(host) {
        if (!host || typeof host !== "object") return null;
        const stateObj = getHostState(host);
        if (stateObj && typeof stateObj.variables === "object" && stateObj.variables !== null) {
            return stateObj.variables;
        }
        return host.V && typeof host.V === "object" ? host.V : null;
    }

    function getHostTemp(host) {
        if (!host || typeof host !== "object") return null;
        const stateObj = getHostState(host);
        if (stateObj && typeof stateObj.temporary === "object" && stateObj.temporary !== null) {
            return stateObj.temporary;
        }
        return host.T && typeof host.T === "object" ? host.T : null;
    }

    function formatErrorMessage(err) {
        if (!err) return "未知错误";
        if (typeof err === "string") return err;
        if (typeof err.message === "string" && err.message.trim()) return err.message.trim();
        return String(err);
    }

    function containsDangerousHtml(source) {
        const s = typeof source === "string" ? source : "";
        return DANGEROUS_HTML_TAG_RE.test(s) || DANGEROUS_HTML_ATTR_RE.test(s) || DANGEROUS_JS_URI_RE.test(s);
    }

    function transpileTwineScript(expr) {
        const s = String(expr || "");
        let out = "";
        let i = 0;
        while (i < s.length) {
            const ch = s[i];
            if (ch === "\"" || ch === "'" || ch === "`") {
                const quote = ch;
                let j = i + 1;
                while (j < s.length) {
                    if (s[j] === "\\") {
                        j += 2;
                        continue;
                    }
                    if (s[j] === quote) {
                        j += 1;
                        break;
                    }
                    j += 1;
                }
                out += s.slice(i, j);
                i = j;
                continue;
            }
            if ((ch === "$" || ch === "_") && (i === 0 || !/[A-Za-z0-9_$.]/.test(s[i - 1])) && /[A-Za-z]/.test(s[i + 1] || "")) {
                let j = i + 1;
                while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1;
                out += (ch === "$" ? "V." : "T.") + s.slice(i + 1, j);
                i = j;
                continue;
            }
            if (/[A-Za-z]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$.]/.test(s[i - 1]))) {
                let j = i;
                while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1;
                const word = s.slice(i, j);
                if (Object.prototype.hasOwnProperty.call(TWINE_OP_MAP, word) && s[j] !== ":") {
                    out += TWINE_OP_MAP[word];
                } else {
                    out += word;
                }
                i = j;
                continue;
            }
            out += ch;
            i += 1;
        }
        return out;
    }

    function scanBracketClose(str, openIdx) {
        let depth = 0;
        let i = openIdx;
        while (i < str.length) {
            const ch = str[i];
            if (ch === "\"" || ch === "'" || ch === "`") {
                const quote = ch;
                i += 1;
                while (i < str.length) {
                    if (str[i] === "\\") {
                        i += 2;
                        continue;
                    }
                    if (str[i] === quote) {
                        i += 1;
                        break;
                    }
                    i += 1;
                }
                continue;
            }
            if (ch === "[") {
                depth += 1;
            } else if (ch === "]") {
                depth -= 1;
                if (depth === 0) return i;
            }
            i += 1;
        }
        return -1;
    }

    function splitLinkBody(body) {
        const s = String(body || "").trim();
        let quote = null;
        for (let i = 0; i < s.length; i += 1) {
            const ch = s[i];
            if (quote) {
                if (ch === "\\") { i += 1; continue; }
                if (ch === quote) quote = null;
                continue;
            }
            if (ch === "\"" || ch === "'" || ch === "`") {
                quote = ch;
                continue;
            }
            if (ch === "|") {
                return { label: s.slice(0, i).trim(), targetRaw: s.slice(i + 1).trim() };
            }
            if (ch === "-" && s[i + 1] === ">") {
                return { label: s.slice(0, i).trim(), targetRaw: s.slice(i + 2).trim() };
            }
            if (ch === "<" && s[i + 1] === "-") {
                return { targetRaw: s.slice(0, i).trim(), label: s.slice(i + 2).trim() };
            }
        }
        return { label: s, targetRaw: s };
    }

    function parseSugarCubeLink(source) {
        const s = typeof source === "string" ? source.trim() : "";
        if (!s.startsWith("[[") || !s.endsWith("]]")) return null;
        const firstClose = scanBracketClose(s, 1);
        if (firstClose < 2) return null;

        let setter = "";
        if (firstClose === s.length - 2 && s[s.length - 1] === "]") {
            setter = "";
        } else if (s[firstClose + 1] === "[") {
            const setterClose = scanBracketClose(s, firstClose + 1);
            if (setterClose !== s.length - 2 || s[s.length - 1] !== "]") {
                return null;
            }
            setter = s.slice(firstClose + 2, setterClose).trim();
        } else {
            return null;
        }

        const linkBody = s.slice(2, firstClose).trim();
        if (!linkBody) return null;
        const { label, targetRaw } = splitLinkBody(linkBody);
        if (!targetRaw) return null;
        return { label, targetRaw, setter };
    }

    function disposeOffscreenNode(node) {
        if (!node) return;
        try {
            if (node.parentNode && typeof node.parentNode.removeChild === "function") {
                node.parentNode.removeChild(node);
            }
        } catch (_) { /* ignore */ }
        try {
            while (node.firstChild) {
                node.removeChild(node.firstChild);
            }
            if (Array.isArray(node.children)) {
                while (node.children.length > 0) {
                    node.removeChild(node.children[node.children.length - 1]);
                }
            }
            node.textContent = "";
        } catch (_) { /* ignore */ }
    }

    function walkNodes(root, visitor) {
        if (!root) return;
        const children = Array.isArray(root.children) ? root.children : Array.from(root.children || []);
        for (const child of children) {
            visitor(child);
            walkNodes(child, visitor);
        }
    }

    function hasClassToken(el, token) {
        const cls = String(el?.className || "");
        return cls.split(/\s+/).includes(token);
    }

    function collectOffscreenErrors(container) {
        const errors = [];
        walkNodes(container, node => {
            if (hasClassToken(node, "error-view") || hasClassToken(node, "error")) {
                const txt = String(node.textContent || "").trim();
                if (txt) errors.push(txt);
            }
        });
        return errors;
    }

    function collectOffscreenClickables(container) {
        const found = [];
        walkNodes(container, node => {
            const tag = String(node?.tagName || "").toUpperCase();
            if (
                tag === "A"
                || tag === "BUTTON"
                || hasClassToken(node, "link-internal")
                || hasClassToken(node, "macro-link")
                || hasClassToken(node, "macro-button")
            ) {
                if (typeof node.click === "function") {
                    found.push(node);
                }
            }
        });
        return found;
    }

    function resolveLinkTarget(targetRaw, host) {
        const V = getHostVars(host);
        const T = getHostTemp(host);
        const currentPassage = String(getHostState(host)?.passage ?? V?.passage ?? "");
        const trimmed = String(targetRaw || "").trim();
        if (trimmed === "$passage") {
            return { targetPassage: currentPassage, isSamePassage: true };
        }
        if (/^\$[A-Za-z][A-Za-z0-9_]*$/.test(trimmed)) {
            const key = trimmed.slice(1);
            const resolved = V && V[key] !== undefined && V[key] !== null ? String(V[key]) : "";
            return { targetPassage: resolved, isSamePassage: resolved === currentPassage };
        }
        if (/^_[A-Za-z][A-Za-z0-9_]*$/.test(trimmed)) {
            const key = trimmed.slice(1);
            const resolved = T && T[key] !== undefined && T[key] !== null ? String(T[key]) : "";
            return { targetPassage: resolved, isSamePassage: resolved === currentPassage };
        }
        return { targetPassage: trimmed, isSamePassage: trimmed === currentPassage };
    }

    function executeSugarCubeCompat(source, host) {
        const h = resolveHost(host);
        const raw = typeof source === "string" ? source.trim() : "";
        if (!raw) {
            const msg = "SugarCube 代码内容不能为空";
            return {
                ok: false,
                kind: "code",
                codeMode: "sugarcube",
                undoable: false,
                highRisk: true,
                errorType: "validation",
                error: msg,
                summary: `执行失败：${msg}`,
                timestamp: Date.now(),
            };
        }

        if (containsDangerousHtml(raw)) {
            const msg = "SugarCube 兼容模式已拦截高危原始 HTML 标签或事件属性，请仅使用 [[...]] 链接或 <<...>> 宏语法";
            return {
                ok: false,
                kind: "code",
                codeMode: "sugarcube",
                undoable: false,
                highRisk: true,
                errorType: "security",
                error: msg,
                summary: `执行被拦截：${msg}`,
                timestamp: Date.now(),
            };
        }

        // Strategy A: Classic standalone [[label|Passage][setter]] wikilink
        const parsedLink = parseSugarCubeLink(raw);
        if (parsedLink) {
            const storyObj = getHostStory(h);
            const engineObj = getHostEngine(h);
            const { targetPassage, isSamePassage } = resolveLinkTarget(parsedLink.targetRaw, h);
            if (!isSamePassage && targetPassage && typeof storyObj?.has === "function" && !storyObj.has(targetPassage)) {
                const msg = `目标场景不存在：${targetPassage}`;
                return {
                    ok: false,
                    kind: "code",
                    codeMode: "sugarcube",
                    undoable: false,
                    highRisk: true,
                    errorType: "target",
                    error: msg,
                    summary: `执行失败：${msg}`,
                    timestamp: Date.now(),
                };
            }

            if (parsedLink.setter) {
                const jsSetter = transpileTwineScript(parsedLink.setter);
                const setterRes = executeJsSnippet(jsSetter, h);
                if (!setterRes.ok) {
                    return {
                        ok: false,
                        kind: "code",
                        codeMode: "sugarcube",
                        undoable: false,
                        highRisk: true,
                        errorType: setterRes.errorType || "runtime",
                        error: setterRes.error,
                        summary: `执行失败（链接赋值器）：${setterRes.error}`,
                        timestamp: Date.now(),
                    };
                }
            }

            let navigated = false;
            if (!isSamePassage && targetPassage) {
                if (typeof engineObj?.play !== "function") {
                    const msg = "当前宿主未提供 Engine.play，无法跳转到目标场景";
                    return {
                        ok: false,
                        kind: "code",
                        codeMode: "sugarcube",
                        undoable: false,
                        highRisk: true,
                        errorType: "runtime",
                        error: msg,
                        summary: `执行失败：${msg}`,
                        timestamp: Date.now(),
                    };
                }
                try {
                    engineObj.play(targetPassage);
                    navigated = true;
                } catch (err) {
                    const detail = formatErrorMessage(err);
                    return {
                        ok: false,
                        kind: "code",
                        codeMode: "sugarcube",
                        undoable: false,
                        highRisk: true,
                        errorType: "runtime",
                        error: `场景跳转异常：${detail}`,
                        summary: `执行失败（场景跳转异常）：${detail}`,
                        timestamp: Date.now(),
                    };
                }
            }

            return {
                ok: true,
                kind: "code",
                codeMode: "sugarcube",
                strategy: "wikilink",
                targetPassage,
                navigated,
                undoable: false,
                highRisk: true,
                summary: navigated
                    ? `已执行 SugarCube 链接并跳转至「${targetPassage}」（不支持单步撤销）`
                    : "已执行 SugarCube 兼容链接言灵（不支持单步撤销）",
                timestamp: Date.now(),
            };
        }

        // Require at least one SugarCube macro or wikilink syntax (reject arbitrary plain HTML/text)
        if (!/<<[\s\S]+>>/.test(raw) && !/\[\[[\s\S]+\]\]/.test(raw)) {
            const msg = "未检测到有效的 SugarCube 链接（[[...]]）或宏语法（<<...>>）";
            return {
                ok: false,
                kind: "code",
                codeMode: "sugarcube",
                undoable: false,
                highRisk: true,
                errorType: "security",
                error: msg,
                summary: `执行失败：${msg}`,
                timestamp: Date.now(),
            };
        }

        // Strategy B: Detached offscreen Wikifier execution (NEVER mounted to live document/sidebar)
        const doc = h?.document || (typeof document !== "undefined" ? document : null);
        const WikifierCtor = getHostWikifier(h);
        if (typeof WikifierCtor === "function" && doc && typeof doc.createElement === "function") {
            const offscreen = doc.createElement("div");
            const stateObj = getHostState(h);
            const prevPassage = String(stateObj?.passage ?? getHostVars(h)?.passage ?? "");
            let clickedLink = false;
            const wikifierRefs = [];
            for (const candidate of [WikifierCtor, h?.SugarCube?.Wikifier, h?.Wikifier]) {
                if (candidate && (typeof candidate === "function" || typeof candidate === "object") && !wikifierRefs.includes(candidate)) {
                    wikifierRefs.push(candidate);
                }
            }
            const savedStops = wikifierRefs.map(ref => ({ ref, prevStop: ref.stopWikify }));
            try {
                for (const { ref } of savedStops) {
                    try { ref.stopWikify = 0; } catch (_) { /* ignore non-writable mock */ }
                }
                const safeSourceText = raw;
                new WikifierCtor(offscreen, safeSourceText);

                if (offscreen.parentNode && typeof offscreen.parentNode.removeChild === "function") {
                    offscreen.parentNode.removeChild(offscreen);
                }

                const initialErrors = collectOffscreenErrors(offscreen);
                if (initialErrors.length > 0) {
                    const msg = `SugarCube 宏报错：${initialErrors.join("；")}`;
                    return {
                        ok: false,
                        kind: "code",
                        codeMode: "sugarcube",
                        undoable: false,
                        highRisk: true,
                        errorType: "macro",
                        error: msg,
                        summary: `执行失败（${msg}）`,
                        timestamp: Date.now(),
                    };
                }

                const clickables = collectOffscreenClickables(offscreen);
                if (clickables.length === 1) {
                    clickables[0].click();
                    clickedLink = true;
                    const clickErrors = collectOffscreenErrors(offscreen);
                    if (clickErrors.length > 0) {
                        const msg = `SugarCube 链接执行报错：${clickErrors.join("；")}`;
                        return {
                            ok: false,
                            kind: "code",
                            codeMode: "sugarcube",
                            undoable: false,
                            highRisk: true,
                            errorType: "macro",
                            error: msg,
                            summary: `执行失败（${msg}）`,
                            timestamp: Date.now(),
                        };
                    }
                }

                const nextPassage = String(stateObj?.passage ?? getHostVars(h)?.passage ?? "");
                const navigated = Boolean(nextPassage && nextPassage !== prevPassage);
                return {
                    ok: true,
                    kind: "code",
                    codeMode: "sugarcube",
                    strategy: "offscreen-wikifier",
                    clickedOffscreenLink: clickedLink,
                    targetPassage: nextPassage,
                    navigated,
                    undoable: false,
                    highRisk: true,
                    summary: navigated
                        ? `已在离屏沙箱执行 SugarCube 宏并跳转至「${nextPassage}」（不支持单步撤销）`
                        : "已在离屏沙箱执行 SugarCube 兼容言灵（不支持单步撤销）",
                    timestamp: Date.now(),
                };
            } catch (err) {
                const detail = formatErrorMessage(err);
                const msg = `SugarCube 执行异常：${detail}`;
                return {
                    ok: false,
                    kind: "code",
                    codeMode: "sugarcube",
                    undoable: false,
                    highRisk: true,
                    errorType: "runtime",
                    error: msg,
                    summary: `执行失败（${msg}）`,
                    timestamp: Date.now(),
                };
            } finally {
                for (const { ref, prevStop } of savedStops) {
                    try { ref.stopWikify = prevStop === undefined ? 0 : prevStop; } catch (_) { /* ignore non-writable mock */ }
                }
                disposeOffscreenNode(offscreen);
            }
        }

        // Fallback when host has no constructor Wikifier: support simple <<set>> / <<run>> statements
        const simpleMacroRe = /^(?:\s*<<(set|run)\s+([\s\S]*?)>>\s*)+$/;
        if (simpleMacroRe.test(raw)) {
            const stmtRe = /<<(set|run)\s+([\s\S]*?)>>/g;
            let match;
            while ((match = stmtRe.exec(raw)) !== null) {
                const jsCode = transpileTwineScript(match[2]);
                const stepRes = executeJsSnippet(jsCode, h);
                if (!stepRes.ok) {
                    return {
                        ok: false,
                        kind: "code",
                        codeMode: "sugarcube",
                        undoable: false,
                        highRisk: true,
                        errorType: stepRes.errorType || "runtime",
                        error: stepRes.error,
                        summary: `执行失败：${stepRes.error}`,
                        timestamp: Date.now(),
                    };
                }
            }
            return {
                ok: true,
                kind: "code",
                codeMode: "sugarcube",
                strategy: "fallback-macro",
                navigated: false,
                undoable: false,
                highRisk: true,
                summary: "已执行 SugarCube 兼容宏言灵（不支持单步撤销）",
                timestamp: Date.now(),
            };
        }

        const msg = "当前宿主未提供 SugarCube Wikifier，仅支持经典 [[...]] 链接与 <<set>>/<<run>> 语法";
        return {
            ok: false,
            kind: "code",
            codeMode: "sugarcube",
            undoable: false,
            highRisk: true,
            errorType: "runtime",
            error: msg,
            summary: `执行失败：${msg}`,
            timestamp: Date.now(),
        };
    }

    function executeJsSnippet(source, host) {
        const h = resolveHost(host);
        const raw = typeof source === "string" ? source : "";
        if (!raw.trim()) {
            const msg = "JS 代码片段不能为空";
            return {
                ok: false,
                kind: "code",
                codeMode: "js",
                undoable: false,
                highRisk: true,
                errorType: "validation",
                error: msg,
                summary: `执行失败：${msg}`,
                timestamp: Date.now(),
            };
        }

        let compiledFn = null;
        try {
            compiledFn = new Function(
                "V",
                "T",
                "C",
                "State",
                "Engine",
                "Story",
                "setup",
                "Time",
                `"use strict";\n${raw}\n`,
            );
        } catch (err) {
            const detail = formatErrorMessage(err);
            const msg = `JS 语法错误：${detail}`;
            return {
                ok: false,
                kind: "code",
                codeMode: "js",
                undoable: false,
                highRisk: true,
                errorType: "syntax",
                error: msg,
                summary: `执行失败（${msg}）`,
                timestamp: Date.now(),
            };
        }

        const V = getHostVars(h);
        const T = getHostTemp(h);
        const C = h?.C;
        const State = getHostState(h);
        const Engine = getHostEngine(h);
        const Story = getHostStory(h);
        const setupObj = getHostSetup(h);
        const Time = getHostTime(h);

        try {
            const result = compiledFn.call(undefined, V, T, C, State, Engine, Story, setupObj, Time);
            if (result && typeof result.then === "function" && typeof result.catch === "function") {
                result.catch(() => { /* suppress unhandled async rejection from user snippet */ });
            }
            return {
                ok: true,
                kind: "code",
                codeMode: "js",
                undoable: false,
                highRisk: true,
                result,
                summary: "已执行 JS 高级代码言灵（不支持单步撤销）",
                timestamp: Date.now(),
            };
        } catch (err) {
            const detail = formatErrorMessage(err);
            const msg = `JS 运行时异常：${detail}`;
            return {
                ok: false,
                kind: "code",
                codeMode: "js",
                undoable: false,
                highRisk: true,
                errorType: "runtime",
                error: msg,
                summary: `执行失败（${msg}）`,
                timestamp: Date.now(),
            };
        }
    }

    function executeCodeYanling(item, host, opts = {}) {
        const name = typeof item?.name === "string" && item.name.trim() ? item.name.trim() : "未命名代码言灵";
        const actionId = typeof item?.id === "string" ? item.id : "";

        if (opts && (opts.auto === true || opts.source === "auto-guard" || opts.trigger === "guard" || opts.duringRender === true)) {
            const msg = "高级代码言灵严禁自动执行或挂载到自动守护，仅允许玩家手动点击触发";
            return {
                ok: false,
                kind: "code",
                codeMode: typeof item?.codeMode === "string" ? item.codeMode : "js",
                actionId,
                actionName: name,
                undoable: false,
                highRisk: true,
                errorType: "policy",
                error: msg,
                summary: `执行「${name}」被拦截：${msg}`,
                timestamp: Date.now(),
            };
        }

        if (!item || typeof item !== "object" || item.kind !== "code") {
            const msg = "当前条目不是高级代码言灵";
            return {
                ok: false,
                kind: "code",
                codeMode: "",
                actionId,
                actionName: name,
                undoable: false,
                highRisk: true,
                errorType: "validation",
                error: msg,
                summary: `执行「${name}」失败：${msg}`,
                timestamp: Date.now(),
            };
        }

        const mode = item.codeMode;
        if (mode !== "js" && mode !== "sugarcube") {
            const msg = `不支持的高级代码模式：${String(mode)}`;
            return {
                ok: false,
                kind: "code",
                codeMode: String(mode || ""),
                actionId,
                actionName: name,
                undoable: false,
                highRisk: true,
                errorType: "validation",
                error: msg,
                summary: `执行「${name}」失败：${msg}`,
                timestamp: Date.now(),
            };
        }

        try {
            const res = mode === "sugarcube"
                ? executeSugarCubeCompat(item.source, host)
                : executeJsSnippet(item.source, host);
            const modeLabel = CODE_MODE_LABELS[mode] || mode;
            const summary = res.ok
                ? (res.navigated && res.targetPassage
                    ? `已执行高级代码言灵「${name}」并跳转至「${res.targetPassage}」（高危代码不支持单步撤销）`
                    : `已执行高级代码言灵「${name}」（${modeLabel}，不支持单步撤销）`)
                : `执行「${name}」失败：${res.error}`;
            return Object.assign({}, res, {
                actionId,
                actionName: name,
                summary,
            });
        } catch (err) {
            const detail = formatErrorMessage(err);
            return {
                ok: false,
                kind: "code",
                codeMode: mode,
                actionId,
                actionName: name,
                undoable: false,
                highRisk: true,
                errorType: "runtime",
                error: detail,
                summary: `执行「${name}」失败：${detail}`,
                timestamp: Date.now(),
            };
        }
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

    function isCodeYanling(item) {
        if (!item || typeof item !== "object") return false;
        return item.kind === "code" || item.codeMode !== undefined || item.source !== undefined;
    }

    function canUseInAutoGuard(item) {
        if (!item || typeof item !== "object") return false;
        if (item.kind !== "guard") return false;
        if (isCodeYanling(item) || item.highRisk === true) return false;
        if (Array.isArray(item.steps) && item.steps.some(isForbiddenCodeStep)) return false;
        return true;
    }

    function inferCodeMode(source) {
        const s = typeof source === "string" ? source.trim() : "";
        if (!s) return "sugarcube";
        if (/\[\[[\s\S]+\]\]/.test(s) || /<<[\s\S]+>>/.test(s) || /<[a-z!/]/i.test(s)) {
            return "sugarcube";
        }
        return "js";
    }

    function resolveVarsForLegacy(hostOrV) {
        if (!hostOrV || typeof hostOrV !== "object") {
            return getHostVars(resolveHost(null));
        }
        const stateObj = getHostState(hostOrV);
        if (stateObj && typeof stateObj.variables === "object" && stateObj.variables !== null) {
            return stateObj.variables;
        }
        if (hostOrV.V && typeof hostOrV.V === "object") {
            return hostOrV.V;
        }
        if (Object.prototype.hasOwnProperty.call(hostOrV, "cccheat")) {
            return hostOrV;
        }
        return null;
    }

    function detectLegacyEntries(hostOrV, store) {
        const V = resolveVarsForLegacy(hostOrV);
        if (!V || !Array.isArray(V.cccheat) || V.cccheat.length === 0) {
            return [];
        }
        const names = Array.isArray(V.cccheat_name) ? V.cccheat_name : [];
        const existingItems = store && typeof store.list === "function"
            ? store.list({ kind: "code" })
            : (Array.isArray(store) ? store.filter(i => i && i.kind === "code") : []);
        const existingSourceSet = new Set(
            existingItems.map(item => String(item?.source || "").trim()).filter(Boolean),
        );

        const entries = [];
        for (let i = 0; i < V.cccheat.length; i += 1) {
            const rawVal = V.cccheat[i];
            if (rawVal === null || rawVal === undefined) continue;
            const source = String(rawVal);
            if (!source.trim()) continue;
            const rawName = i < names.length && typeof names[i] === "string" ? names[i].trim() : "";
            const name = (rawName || `言灵NO.${i + 1}`).slice(0, 80);
            const codeMode = inferCodeMode(source);
            entries.push({
                legacyIndex: i,
                name,
                source,
                codeMode,
                alreadyMigrated: existingSourceSet.has(source.trim()),
            });
        }
        return entries;
    }

    function pickUniqueLegacyName(baseName, usedNames) {
        const clean = String(baseName || "旧存档言灵").trim().slice(0, 80) || "旧存档言灵";
        if (!usedNames.has(clean)) return clean;
        let candidate = `${clean.slice(0, 72)} (旧档)`;
        let counter = 2;
        while (usedNames.has(candidate)) {
            const suffix = ` (旧档 ${counter})`;
            candidate = `${clean.slice(0, Math.max(1, 80 - suffix.length))}${suffix}`;
            counter += 1;
        }
        return candidate;
    }

    function importLegacyEntries(selectedEntries, store) {
        if (!store || typeof store.create !== "function") {
            return {
                ok: false,
                importedCount: 0,
                skippedCount: 0,
                imported: [],
                errors: ["言灵全局存储未就绪，无法导入旧存档言灵"],
                summary: "导入失败：言灵全局存储未就绪",
            };
        }
        if (!Array.isArray(selectedEntries) || selectedEntries.length === 0) {
            return {
                ok: true,
                importedCount: 0,
                skippedCount: 0,
                imported: [],
                errors: [],
                summary: "未选择任何需要导入的旧存档言灵",
            };
        }

        const existingList = typeof store.list === "function" ? store.list() : [];
        const usedNames = new Set(existingList.map(item => String(item?.name || "")));
        const imported = [];
        const errors = [];
        let skippedCount = 0;

        for (const entry of selectedEntries) {
            if (!entry || typeof entry !== "object") {
                skippedCount += 1;
                continue;
            }
            const source = typeof entry.source === "string" ? entry.source : "";
            if (!source.trim()) {
                skippedCount += 1;
                continue;
            }
            const fallbackName = typeof entry.legacyIndex === "number"
                ? `言灵NO.${entry.legacyIndex + 1}`
                : "旧存档言灵";
            const uniqueName = pickUniqueLegacyName(entry.name || fallbackName, usedNames);
            const codeMode = CODE_MODES.includes(entry.codeMode) ? entry.codeMode : inferCodeMode(source);

            const payload = {
                name: uniqueName,
                kind: "code",
                codeMode,
                source,
                pinned: false,
                highRisk: true,
                migratedFromLegacy: true,
                description: "从旧存档 $cccheat 手动迁移（高危代码，仅手动点击执行）",
                tags: ["旧存档迁移", "高危代码"],
            };
            if (typeof entry.legacyIndex === "number" && Number.isInteger(entry.legacyIndex) && entry.legacyIndex >= 0) {
                payload.legacyIndex = entry.legacyIndex;
            }

            const res = store.create(payload);
            if (res && res.ok && res.item) {
                usedNames.add(res.item.name);
                imported.push(res.item);
            } else {
                const errText = Array.isArray(res?.errors) && res.errors.length > 0
                    ? res.errors.join("；")
                    : "未知校验错误";
                errors.push(`「${uniqueName}」导入失败：${errText}`);
            }
        }

        const summary = imported.length > 0
            ? `已从旧存档迁入 ${imported.length} 条高级代码言灵至全局库（默认未钉选、未自动执行）`
            : (errors.length > 0 ? `旧存档导入失败：${errors.join("；")}` : "未导入任何旧存档言灵");

        return {
            ok: errors.length === 0,
            importedCount: imported.length,
            skippedCount,
            imported,
            errors,
            summary,
        };
    }

    // =========================================================================
    // Pure Controlled DOM UI Renderers (Advanced Mode, Card Extras, Migration)
    // =========================================================================
    const advancedStates = new WeakMap();
    const migrationStates = new WeakMap();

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

    function renderCodeCardExtras(ctx) {
        if (!ctx || !ctx.doc || !ctx.item || ctx.item.kind !== "code") return false;
        const { doc, item, card, badges } = ctx;

        if (badges) {
            const riskBadge = createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
            riskBadge.setAttribute("data-badge", "high-risk");
            badges.appendChild(riskBadge);

            const modeLabel = CODE_MODE_LABELS[item.codeMode] || String(item.codeMode || "js");
            badges.appendChild(createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-code-mode", modeLabel));

            if (item.migratedFromLegacy) {
                badges.appendChild(createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-legacy", "旧档迁移"));
            }
        }

        if (card) {
            const previewWrap = createEl(doc, "div", "CE-yanling-code-preview");
            previewWrap.setAttribute("data-role", "code-preview");
            previewWrap.setAttribute("data-expanded", "false");

            let expanded = false;
            const previewBody = createEl(doc, "div", "CE-yanling-code-preview-body");
            const toggleBtn = createBtn(
                doc,
                "查看源码",
                "CE-yanling-btn CE-yanling-code-preview-toggle dol-btn tiny",
                { "data-action": "toggle-source-preview", "aria-expanded": "false" },
                () => {
                    expanded = !expanded;
                    previewWrap.setAttribute("data-expanded", expanded ? "true" : "false");
                    toggleBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
                    toggleBtn.textContent = expanded ? "收起源码" : "查看源码";
                    clearEl(previewBody);
                    if (expanded) {
                        previewBody.appendChild(createEl(doc, "pre", "CE-yanling-code-source", String(item.source || "")));
                    }
                },
            );
            previewWrap.appendChild(toggleBtn);
            previewWrap.appendChild(previewBody);
            card.appendChild(previewWrap);
        }
        return true;
    }

    function getAdvancedState(container) {
        let st = advancedStates.get(container);
        if (!st) {
            st = {
                expanded: false,
                editingId: null,
                draft: {
                    name: "",
                    description: "",
                    codeMode: "js",
                    source: "",
                    pinned: false,
                },
                errors: [],
            };
            advancedStates.set(container, st);
        }
        return st;
    }

    function resetAdvancedDraft(st) {
        st.editingId = null;
        st.draft = {
            name: "",
            description: "",
            codeMode: "js",
            source: "",
            pinned: false,
        };
        st.errors = [];
    }

    function renderAdvancedModePanel(ctx) {
        if (!ctx || !ctx.container || !ctx.doc) return false;
        const { container, doc, store, showFeedback, refreshAll } = ctx;
        const st = getAdvancedState(container);

        if (!st.wrapEl || st.wrapEl.parentNode !== container) {
            clearEl(container);
            st.wrapEl = createEl(doc, "div", "CE-yanling-code-advanced");
            st.wrapEl.setAttribute("data-role", "advanced-mode");
            container.appendChild(st.wrapEl);
        }
        const wrap = st.wrapEl;
        wrap.setAttribute("data-expanded", st.expanded ? "true" : "false");
        clearEl(wrap);

        const header = createEl(doc, "div", "CE-yanling-code-advanced-head");
        const toggleLabel = st.expanded
            ? "高级模式（高危代码言灵）▾ 点击收起"
            : "高级模式（高危代码言灵）▸ 点击展开";
        const toggleBtn = createBtn(
            doc,
            toggleLabel,
            "CE-yanling-btn CE-yanling-code-toggle dol-btn",
            { "data-action": "toggle-advanced", "aria-expanded": st.expanded ? "true" : "false" },
            () => {
                st.expanded = !st.expanded;
                renderAdvancedModePanel(ctx);
            },
        );
        header.appendChild(toggleBtn);

        const riskBadge = createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码");
        riskBadge.setAttribute("data-badge", "high-risk");
        header.appendChild(riskBadge);
        wrap.appendChild(header);

        if (st.expanded) {
            const body = createEl(doc, "div", "CE-yanling-code-editor");

            body.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-code-warning",
                    "高危提示：高级代码言灵仅在您手动点击时于隔离作用域 / 离屏容器中执行，严禁挂入自动守护，且不支持单步撤销。",
                ),
            );

            body.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-code-editor-title",
                    st.editingId ? "编辑高级代码言灵" : "新建高级代码言灵",
                ),
            );

            // Name row
            const nameRow = createEl(doc, "div", "CE-yanling-form-row");
            nameRow.appendChild(createEl(doc, "label", "CE-yanling-form-label", "言灵名称"));
            const nameInput = createEl(doc, "input", "CE-yanling-input");
            nameInput.type = "text";
            nameInput.placeholder = "例如：贴吧止痛脚本 / 自定义 JS 捷径";
            nameInput.value = st.draft.name;
            nameInput.setAttribute("data-field", "code-name");
            onEl(nameInput, "input", e => {
                st.draft.name = String(e?.target?.value ?? nameInput.value ?? "");
            });
            nameRow.appendChild(nameInput);
            body.appendChild(nameRow);

            // Mode row
            const modeRow = createEl(doc, "div", "CE-yanling-form-row");
            modeRow.appendChild(createEl(doc, "label", "CE-yanling-form-label", "执行模式"));
            const modeSelect = createEl(doc, "select", "CE-yanling-select");
            modeSelect.setAttribute("data-field", "code-mode");
            const jsOpt = createEl(doc, "option", "", "JS 片段（隔离函数作用域）");
            jsOpt.value = "js";
            const scOpt = createEl(doc, "option", "", "SugarCube 兼容（离屏受控执行，支持 [[...]] 与 <<...>>）");
            scOpt.value = "sugarcube";
            modeSelect.appendChild(jsOpt);
            modeSelect.appendChild(scOpt);
            modeSelect.value = CODE_MODES.includes(st.draft.codeMode) ? st.draft.codeMode : "js";
            onEl(modeSelect, "change", e => {
                const next = String(e?.target?.value ?? modeSelect.value ?? "js");
                st.draft.codeMode = CODE_MODES.includes(next) ? next : "js";
            });
            modeRow.appendChild(modeSelect);
            body.appendChild(modeRow);

            // Description row
            const descRow = createEl(doc, "div", "CE-yanling-form-row");
            descRow.appendChild(createEl(doc, "label", "CE-yanling-form-label", "备注（可选）"));
            const descInput = createEl(doc, "input", "CE-yanling-input");
            descInput.type = "text";
            descInput.placeholder = "说明这段脚本的用途或风险";
            descInput.value = st.draft.description;
            descInput.setAttribute("data-field", "code-description");
            onEl(descInput, "input", e => {
                st.draft.description = String(e?.target?.value ?? descInput.value ?? "");
            });
            descRow.appendChild(descInput);
            body.appendChild(descRow);

            // Source textarea row
            const srcRow = createEl(doc, "div", "CE-yanling-code-source-row");
            srcRow.appendChild(createEl(doc, "label", "CE-yanling-form-label", "脚本源码"));
            const srcArea = createEl(doc, "textarea", "CE-yanling-code-textarea");
            srcArea.placeholder = "JS 模式例：V.pain = 0; V.stress = 0;\nSugarCube 模式例：[[止痛|$passage][$pain = 0]] 或 <<set $pain = 0>>";
            srcArea.value = st.draft.source;
            srcArea.setAttribute("data-field", "code-source");
            onEl(srcArea, "input", e => {
                st.draft.source = String(e?.target?.value ?? srcArea.value ?? "");
            });
            srcRow.appendChild(srcArea);
            body.appendChild(srcRow);

            // Pin checkbox
            const pinLabel = createEl(doc, "label", "CE-yanling-checkbox-label");
            const pinCb = createEl(doc, "input", "CE-yanling-checkbox");
            pinCb.type = "checkbox";
            pinCb.checked = Boolean(st.draft.pinned);
            pinCb.setAttribute("data-field", "code-pinned");
            onEl(pinCb, "change", e => {
                st.draft.pinned = Boolean(e?.target?.checked ?? pinCb.checked);
            });
            pinLabel.appendChild(pinCb);
            pinLabel.appendChild(createEl(doc, "span", "CE-yanling-checkbox-text", "同时钉选到左侧状态栏（仅渲染受控点击按钮，绝不自动运行）"));
            body.appendChild(pinLabel);

            // Errors list
            const errorsEl = createEl(doc, "div", "CE-yanling-code-errors");
            for (const err of st.errors) {
                errorsEl.appendChild(createEl(doc, "div", "CE-yanling-error-item", err));
            }
            body.appendChild(errorsEl);

            // Actions
            const footer = createEl(doc, "div", "CE-yanling-builder-actions");
            footer.appendChild(
                createBtn(
                    doc,
                    st.editingId ? "保存修改" : "保存高级代码言灵",
                    "CE-yanling-btn CE-yanling-btn-danger dol-btn",
                    { "data-action": "save-code" },
                    () => {
                        if (!store) return;
                        const payload = {
                            name: st.draft.name,
                            description: st.draft.description,
                            kind: "code",
                            codeMode: CODE_MODES.includes(st.draft.codeMode) ? st.draft.codeMode : "js",
                            source: st.draft.source,
                            pinned: Boolean(st.draft.pinned),
                            highRisk: true,
                        };
                        const wasEditing = Boolean(st.editingId);
                        const res = st.editingId
                            ? store.update(st.editingId, payload)
                            : store.create(payload);
                        if (!res || !res.ok) {
                            st.errors = Array.isArray(res?.errors) && res.errors.length > 0
                                ? res.errors
                                : ["保存高级代码言灵失败，请检查表单内容"];
                            renderAdvancedModePanel(ctx);
                            return;
                        }
                        resetAdvancedDraft(st);
                        if (typeof showFeedback === "function") {
                            showFeedback({
                                ok: true,
                                kind: "code",
                                undoable: false,
                                summary: wasEditing
                                    ? `已更新高级代码言灵：「${res.item.name}」`
                                    : `已新建高级代码言灵：「${res.item.name}」（仅手动点击隔离执行）`,
                            });
                        }
                        renderAdvancedModePanel(ctx);
                        if (typeof refreshAll === "function") refreshAll();
                    },
                ),
            );
            footer.appendChild(
                createBtn(
                    doc,
                    "重置 / 取消",
                    "CE-yanling-btn dol-btn",
                    { "data-action": "cancel-code" },
                    () => {
                        resetAdvancedDraft(st);
                        renderAdvancedModePanel(ctx);
                    },
                ),
            );
            body.appendChild(footer);
            wrap.appendChild(body);
        }

        return true;
    }

    function openCodeEditor(container, item, ctx) {
        if (!container || !item || item.kind !== "code") return false;
        const st = getAdvancedState(container);
        st.expanded = true;
        st.editingId = item.id || null;
        st.draft = {
            name: String(item.name || ""),
            description: String(item.description || ""),
            codeMode: CODE_MODES.includes(item.codeMode) ? item.codeMode : "js",
            source: String(item.source || ""),
            pinned: Boolean(item.pinned),
        };
        st.errors = [];
        return renderAdvancedModePanel(Object.assign({}, ctx, { container }));
    }

    function notifyItemDeleted(container, deletedId, ctx) {
        if (!container || !deletedId) return;
        const st = advancedStates.get(container);
        if (st && st.editingId === deletedId) {
            resetAdvancedDraft(st);
            if (ctx) renderAdvancedModePanel(Object.assign({}, ctx, { container }));
        }
    }

    function getMigrationState(container) {
        let st = migrationStates.get(container);
        if (!st) {
            st = {
                dismissed: false,
                dismissedFingerprint: "",
                previewOpen: false,
                selectedIndices: new Set(),
                notice: "",
            };
            migrationStates.set(container, st);
        }
        return st;
    }

    function renderLegacyMigrationBanner(ctx) {
        if (!ctx || !ctx.container || !ctx.doc) return false;
        const { container, doc, host, store, showFeedback, refreshAll } = ctx;
        const st = getMigrationState(container);

        const allEntries = detectLegacyEntries(host, store);
        const pendingEntries = allEntries.filter(e => !e.alreadyMigrated);
        const fingerprint = allEntries.map(e => `${e.legacyIndex}:${e.source.length}`).join("|");

        if (st.dismissed && st.dismissedFingerprint !== fingerprint) {
            st.dismissed = false;
            st.previewOpen = false;
            st.selectedIndices.clear();
            st.notice = "";
        }

        clearEl(container);
        if (pendingEntries.length === 0 || st.dismissed) {
            return false;
        }

        // Prune stale selections not in current pending entries
        const pendingIndexSet = new Set(pendingEntries.map(e => e.legacyIndex));
        for (const idx of Array.from(st.selectedIndices)) {
            if (!pendingIndexSet.has(idx)) st.selectedIndices.delete(idx);
        }

        const banner = createEl(doc, "div", "CE-yanling-migration-banner");
        const topRow = createEl(doc, "div", "CE-yanling-migration-top");
        topRow.appendChild(
            createEl(
                doc,
                "span",
                "CE-yanling-migration-text",
                `检测到旧存档的 ${pendingEntries.length} 条言灵（已安全隔离，绝不会自动导入或静默执行）`,
            ),
        );

        const topActions = createEl(doc, "div", "CE-yanling-migration-actions");
        topActions.appendChild(
            createBtn(
                doc,
                st.previewOpen ? "收起预览" : "预览并导入",
                "CE-yanling-btn CE-yanling-btn-primary dol-btn small",
                { "data-action": "legacy-preview" },
                () => {
                    st.previewOpen = !st.previewOpen;
                    st.notice = "";
                    renderLegacyMigrationBanner(ctx);
                },
            ),
        );
        topActions.appendChild(
            createBtn(
                doc,
                "暂不导入",
                "CE-yanling-btn dol-btn small",
                { "data-action": "legacy-dismiss" },
                () => {
                    st.dismissed = true;
                    st.dismissedFingerprint = fingerprint;
                    st.previewOpen = false;
                    st.selectedIndices.clear();
                    st.notice = "";
                    renderLegacyMigrationBanner(ctx);
                },
            ),
        );
        topRow.appendChild(topActions);
        banner.appendChild(topRow);

        if (st.previewOpen) {
            const preview = createEl(doc, "div", "CE-yanling-migration-preview");
            preview.appendChild(
                createEl(
                    doc,
                    "div",
                    "CE-yanling-migration-hint",
                    "以下旧存档条目默认全部不勾选。请逐条审查源码后手动勾选要迁入全局库的条目（原存档 $cccheat 数据不会被修改或删除）：",
                ),
            );

            if (st.notice) {
                preview.appendChild(createEl(doc, "div", "CE-yanling-error-item", st.notice));
            }

            const listEl = createEl(doc, "div", "CE-yanling-migration-list");
            for (const entry of pendingEntries) {
                const row = createEl(doc, "div", "CE-yanling-migration-item");
                row.setAttribute("data-legacy-index", String(entry.legacyIndex));

                const head = createEl(doc, "label", "CE-yanling-migration-item-head");
                const cb = createEl(doc, "input", "CE-yanling-checkbox");
                cb.type = "checkbox";
                cb.checked = st.selectedIndices.has(entry.legacyIndex);
                cb.setAttribute("data-action", "legacy-toggle-entry");
                cb.setAttribute("data-legacy-index", String(entry.legacyIndex));
                onEl(cb, "change", e => {
                    const checked = Boolean(e?.target?.checked ?? cb.checked);
                    if (checked) {
                        st.selectedIndices.add(entry.legacyIndex);
                    } else {
                        st.selectedIndices.delete(entry.legacyIndex);
                    }
                    st.notice = "";
                });

                head.appendChild(cb);
                head.appendChild(createEl(doc, "span", "CE-yanling-migration-name", entry.name));
                head.appendChild(createEl(doc, "span", "CE-yanling-badge CE-yanling-badge-high-risk", "高危代码"));
                head.appendChild(
                    createEl(
                        doc,
                        "span",
                        "CE-yanling-badge CE-yanling-badge-code-mode",
                        CODE_MODE_LABELS[entry.codeMode] || entry.codeMode,
                    ),
                );
                row.appendChild(head);
                row.appendChild(createEl(doc, "pre", "CE-yanling-migration-source", entry.source));
                listEl.appendChild(row);
            }
            preview.appendChild(listEl);

            const footer = createEl(doc, "div", "CE-yanling-migration-footer");
            footer.appendChild(
                createBtn(
                    doc,
                    "导入选中项",
                    "CE-yanling-btn CE-yanling-btn-danger dol-btn small",
                    { "data-action": "legacy-import-selected" },
                    () => {
                        const chosen = pendingEntries.filter(e => st.selectedIndices.has(e.legacyIndex));
                        if (chosen.length === 0) {
                            st.notice = "请先手动勾选至少 1 条要迁入全局库的旧存档言灵";
                            renderLegacyMigrationBanner(ctx);
                            return;
                        }
                        const res = importLegacyEntries(chosen, store);
                        st.selectedIndices.clear();
                        st.notice = "";
                        const remaining = detectLegacyEntries(host, store).filter(e => !e.alreadyMigrated);
                        if (remaining.length === 0) {
                            st.previewOpen = false;
                        }
                        if (typeof showFeedback === "function") {
                            showFeedback({
                                ok: res.ok,
                                kind: "code",
                                undoable: false,
                                summary: res.summary,
                            });
                        }
                        renderLegacyMigrationBanner(ctx);
                        if (typeof refreshAll === "function") refreshAll();
                    },
                ),
            );
            footer.appendChild(
                createBtn(
                    doc,
                    "全选",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "legacy-select-all" },
                    () => {
                        for (const e of pendingEntries) st.selectedIndices.add(e.legacyIndex);
                        st.notice = "";
                        renderLegacyMigrationBanner(ctx);
                    },
                ),
            );
            footer.appendChild(
                createBtn(
                    doc,
                    "清空勾选",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "legacy-select-none" },
                    () => {
                        st.selectedIndices.clear();
                        st.notice = "";
                        renderLegacyMigrationBanner(ctx);
                    },
                ),
            );
            footer.appendChild(
                createBtn(
                    doc,
                    "收起预览",
                    "CE-yanling-btn dol-btn tiny",
                    { "data-action": "legacy-close-preview" },
                    () => {
                        st.previewOpen = false;
                        st.notice = "";
                        renderLegacyMigrationBanner(ctx);
                    },
                ),
            );
            preview.appendChild(footer);
            banner.appendChild(preview);
        }

        container.appendChild(banner);
        return true;
    }

    return {
        CODE_MODES,
        CODE_MODE_LABELS,
        containsDangerousHtml,
        transpileTwineScript,
        parseSugarCubeLink,
        inferCodeMode,
        isCodeYanling,
        canUseInAutoGuard,
        detectLegacyEntries,
        importLegacyEntries,
        executeJsSnippet,
        executeSugarCubeCompat,
        executeCodeYanling,
        renderCodeCardExtras,
        renderAdvancedModePanel,
        openCodeEditor,
        notifyItemDeleted,
        renderLegacyMigrationBanner,
    };
});
