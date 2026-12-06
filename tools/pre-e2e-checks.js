#!/usr/bin/env node
/** Static pre-flight checks for the full catalog plus mature typed adapters. */
const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");
const PROJECT_ROOT = path.join(__dirname, "..");
const SCRIPTS_DIR = path.join(PROJECT_ROOT, "scripts");
const CATALOG_FILE = path.join(SCRIPTS_DIR, "CE_StoryCatalog.js");
const SCHEMA_FILE = path.join(SCRIPTS_DIR, "CE_StoryRecipeSchema.js");
const NODE_FILES = ["CE_StoryAdapter_B1_DancingLesson.js", "CE_StoryAdapter_D1_HeelLesson.js", "CE_StoryAdapter_B2_YogaClass.js", "CE_StoryAdapter_C1_SoupKitchenMaths.js", "CE_StoryAdapter_D2_StallRent.js", "CE_StoryAdapter_W2MathsProject.js", "CE_StoryMineAdapter.js"];
const PLANNER_FILES = ["CE_StoryPlanner_D1_HeelLesson.js", "CE_StoryPlanner_B2_YogaClass.js", "CE_StoryPlanner_C1_SoupKitchenMaths.js", "CE_StoryPlanner_D2_StallRent.js", "CE_StoryPlanner_W2MathsProject.js"];
const CORE_FILES = ["CE_StoryVersionPolicy.js", "CE_StoryRecipeSchema.js", "CE_StoryRuntime.js", "CE_StorySandbox.js", "CE_StoryPoolPin.js", "CE_StoryWidgetTrigger.js", "CE_StoryChastityOverride.js", "CE_StoryRecipeRunner.js", "CE_StoryEventsTab.js", "CE_StoryCatalog.js", "CE_StoryPlanner.js", "CE_StoryTimeAdapter.js", "CE_StoryClothingAdapter.js", "CE_StoryInventoryAdapter.js"];
const FORBIDDEN_MANIFEST_ENTRIES = [
    "story-events.json",
    "data/story/0.5.13.8/release-profile.json",
    "data/story/0.5.10.12/mvp-release-profile.json",
    "scripts/CE_getTargetWarmth2.js",
    "game/CE_test_widget.twee",
    "game/CE_featUnlocker.twee",
    "scripts/CE_StoryPlanner_C2_RobinHugCuddle.js",
    "scripts/CE_StoryPlanner_E1_Tenyclus.js",
    "scripts/CE_StoryAdapter_C2_RobinHugCuddle.js",
    "scripts/CE_StoryAdapter_E1_Tenyclus.js",
    "scripts/CE_StoryAdapter_Wave2_CombatCaptivity.js",
    "scripts/CE_StoryCombatAdapter.js",
    "scripts/CE_StoryHighRiskAdapter.js",
    "scripts/CE_StoryWave3AContracts.js",
    "scripts/CE_StoryAdapter_Wave3A.js",
    "scripts/CE_StoryLowRiskBulkContracts.js",
    "scripts/CE_StoryAdapter_LowRiskBulk.js",
    "scripts/CE_StoryWave3CContracts.js",
    "scripts/CE_StoryAdapter_Wave3C.js",
    "scripts/CE_StoryNativeLinkRegistry.js",
    "scripts/CE_StoryDirectEntryAdapter.js",
];
const ALL_FILES = [...new Set([...NODE_FILES, ...PLANNER_FILES, ...CORE_FILES])];
const EXPECTED_L2_EVENT_IDS = [
    "dol-0.5.10.12:dance-studio:dancing-lesson",
    "dol-0.5.10.12:dance-studio:heel-lesson",
    "dol-0.5.10.12:dance-studio:yoga-class",
    "dol-0.5.10.12:soup-kitchen:maths-help",
    "dol-0.5.10.12:market:stall-rent",
    "dol-0.5.10.12:school-project:maths",
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro",
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines",
    "dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape",
];
const ADAPTER_KEYS = Object.freeze({
    CEStoryB1DancingLesson: "CE_StoryAdapter_B1_DancingLesson.js", CEStoryD1HeelLesson: "CE_StoryAdapter_D1_HeelLesson.js",
    CEStoryB2YogaClass: "CE_StoryAdapter_B2_YogaClass.js", CEStoryC1SoupKitchenMaths: "CE_StoryAdapter_C1_SoupKitchenMaths.js",
    CEStoryD2StallRent: "CE_StoryAdapter_D2_StallRent.js",
});
const VALID_STATUSES = new Set(["candidate", "condition-planned", "direct-safe", "source-adapted", "verified"]);
function addIssue(issues, severity, file, message) { issues.push({ severity, file, message }); }
function readFile(filename) { const filepath = path.join(SCRIPTS_DIR, filename); return fs.existsSync(filepath) ? fs.readFileSync(filepath, "utf8") : null; }
function checkFiles(issues) { for (const filename of ALL_FILES) if (readFile(filename) === null) addIssue(issues, "CRITICAL", filename, "文件不存在"); }
function checkSyntax(issues) {
    for (const filename of ALL_FILES) {
        if (readFile(filename) === null) continue;
        try { childProcess.execFileSync(process.execPath, ["--check", path.join(SCRIPTS_DIR, filename)], { stdio: "pipe" }); }
        catch (error) { const detail = String(error.stderr || error.stdout || error.message).trim().split("\n").at(-1); addIssue(issues, "CRITICAL", filename, `JavaScript 语法检查失败: ${detail}`); }
    }
}
function loadCatalog(issues) {
    try {
        delete require.cache[require.resolve(CATALOG_FILE)];
        const catalog = require(CATALOG_FILE);
        if (!Array.isArray(catalog.EVENTS)) throw new Error("EVENTS is not an array");
        return catalog;
    }
    catch (error) { addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `无法加载 Catalog: ${error.message}`); return { EVENTS: [] }; }
}
function checkCatalog(issues, catalog) {
    const events = Array.isArray(catalog.EVENTS) ? catalog.EVENTS : [];
    if (catalog.SCHEMA_VERSION !== 2) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `SCHEMA_VERSION 必须为 2，实际为 ${catalog.SCHEMA_VERSION}`);
    const schemaApi = fs.existsSync(SCHEMA_FILE) ? require(SCHEMA_FILE) : null;
    if (schemaApi && typeof schemaApi.validateCatalog === "function") {
        const result = schemaApi.validateCatalog(events);
        if (!result.valid) {
            for (const err of result.errors.slice(0, 5)) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `Schema v2 校验失败: ${err}`);
        }
        const formCounts = Object.fromEntries(schemaApi.INTERACTION_FORM_IDS.map(id => [id, 0]));
        for (const event of events) {
            if (Object.prototype.hasOwnProperty.call(formCounts, event.interactionForm)) formCounts[event.interactionForm] += 1;
        }
        for (const [formId, count] of Object.entries(formCounts)) {
            if (count === 0) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `交互形态为空: ${formId}`);
        }
    }
    if (events.some(e => e.trigger && e.trigger.kind === "pool-pin" && e.trigger.pool === "eventAmbient" && !String(e.eventId || "").startsWith("dol-0.5.13.8:chastity:"))) {
        addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", "存在非贞操带 eventAmbient 环境噪声条目");
    }
    const byId = new Map(events.map(event => [event.eventId, event]));
    for (const l2Id of EXPECTED_L2_EVENT_IDS) {
        const l2Event = byId.get(l2Id);
        if (!l2Event || l2Event.playabilityTier !== "L2" || !l2Event.trigger || l2Event.trigger.kind !== "chain") {
            addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `缺少或损坏的 L2 适配器条目: ${l2Id}`);
        }
    }
    const expected = new Set(Object.keys(ADAPTER_KEYS)); const seen = new Set();
    for (const event of events) {
        if (!expected.has(event.adapterKey)) continue; seen.add(event.adapterKey);
        const startPassage = event.storyStart || event.trigger?.storyStart || event.trigger?.passage;
        const entryPassage = event.entryPassage || event.trigger?.entryPassage || startPassage;
        if (!event.eventId || !event.gameVersion || !entryPassage || !startPassage) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `${event.adapterKey} 缺少启动元数据`);
        if (event.adaptationStatus && !VALID_STATUSES.has(event.adaptationStatus)) addIssue(issues, "MAJOR", "CE_StoryCatalog.js", `${event.adapterKey} 的 adaptationStatus 无效: ${event.adaptationStatus}`);
    }
    for (const adapterKey of expected) if (!seen.has(adapterKey)) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `目录缺少 ${adapterKey}`);
    const duplicateIds = events.map(event => event.eventId).filter((id, index, all) => id && all.indexOf(id) !== index);
    for (const id of new Set(duplicateIds)) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", `eventId 重复: ${id}`);
}
function checkFacade(issues, events) {
    const byKey = new Map(events.map(event => [event.adapterKey, event]));
    for (const [adapterKey, filename] of Object.entries(ADAPTER_KEYS)) {
        const content = readFile(filename); if (!content) continue;
        const facadeStart = content.search(/function\s+createBrowserFacade\s*\([^)]*\)\s*\{/);
        const body = facadeStart < 0 ? "" : content.slice(facadeStart, facadeStart + 4000);
        // A facade may use shorthand (`inspect, launch`) or explicit arrow
        // properties.  The bounded slice avoids matching unrelated helpers.
        if (facadeStart < 0 || (!/\binspect\s*[:(]/.test(body) && !/\binspect\s*,/.test(body))) addIssue(issues, "CRITICAL", filename, "createBrowserFacade 未暴露 inspect 方法");
        if (facadeStart < 0 || (!/\blaunch\s*[:(]/.test(body) && !/\blaunch\s*,/.test(body))) addIssue(issues, "CRITICAL", filename, "createBrowserFacade 未暴露 launch 方法");
        const event = byKey.get(adapterKey);
        if (event && !content.includes(`EVENT_ID = "${event.eventId}"`)) addIssue(issues, "MAJOR", filename, `EVENT_ID 与 Catalog 不一致: ${event.eventId}`);
    }
}
function checkManifestAndCompactCatalog(issues) {
    const bootPath = path.join(PROJECT_ROOT, "boot.json");
    if (!fs.existsSync(bootPath)) {
        addIssue(issues, "CRITICAL", "boot.json", "boot.json 不存在");
    } else {
        const boot = JSON.parse(fs.readFileSync(bootPath, "utf8"));
        const allManifest = new Set([
            ...(boot.styleFileList || []),
            ...(boot.scriptFileList || []),
            ...(boot.tweeFileList || []),
            ...(boot.imgFileList || []),
            ...(boot.scriptFileList_inject_early || []),
            ...(boot.additionFile || []),
        ]);
        for (const filename of ALL_FILES) {
            const rel = `scripts/${filename}`;
            if (!boot.scriptFileList?.includes(rel)) addIssue(issues, "CRITICAL", "boot.json", `boot.json 缺少活跃脚本 ${rel}`);
        }
        for (const forbidden of FORBIDDEN_MANIFEST_ENTRIES) {
            if (allManifest.has(forbidden)) addIssue(issues, "CRITICAL", "boot.json", `boot.json 仍包含已清理条目 ${forbidden}`);
        }
    }
    const catalogSrc = readFile("CE_StoryCatalog.js");
    if (catalogSrc && catalogSrc.includes("deepFreeze")) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", "运行时目录不得包含启动全量 deepFreeze");
    if (catalogSrc && !catalogSrc.includes("Object.freeze(JSON.parse(")) addIssue(issues, "CRITICAL", "CE_StoryCatalog.js", "运行时目录必须采用紧凑 JSON.parse 格式");
}
function checkPlaceholders(issues) { for (const filename of [...NODE_FILES, ...PLANNER_FILES]) { const content = readFile(filename); if (content && /TODO|FIXME|XXX|placeholder/i.test(content)) addIssue(issues, "MAJOR", filename, "源码包含待完成占位标记"); } }
function walkFilesRel(rootDir, dirRel) {
    const start = path.join(rootDir, dirRel);
    if (!fs.existsSync(start)) return [];
    const results = [];
    const walk = curRel => {
        const abs = path.join(rootDir, curRel);
        for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
            const rel = `${curRel}/${entry.name}`;
            if (entry.isDirectory()) walk(rel);
            else if (entry.isFile()) results.push(rel);
        }
    };
    walk(dirRel);
    return results.sort();
}

function existsExactCase(rootDir, relPath) {
    const parts = relPath.split("/").filter(Boolean);
    let cur = rootDir;
    for (const part of parts) {
        if (!fs.existsSync(cur)) return false;
        const entries = fs.readdirSync(cur);
        if (!entries.includes(part)) return false;
        cur = path.join(cur, part);
    }
    return fs.statSync(cur).isFile();
}

function collectAllManifestPaths(boot) {
    const paths = [];
    for (const key of ["styleFileList", "scriptFileList", "tweeFileList", "imgFileList", "scriptFileList_inject_early", "additionFile"]) {
        for (const item of boot[key] || []) if (typeof item === "string") paths.push(item);
    }
    for (const addon of boot.addonPlugin || []) {
        const visit = val => {
            if (!val || typeof val !== "object") return;
            if (typeof val.replaceFile === "string") paths.push(val.replaceFile);
            for (const child of Object.values(val)) visit(child);
        };
        visit(addon?.params);
    }
    return [...new Set(paths)];
}

function auditManifestDiskConsistency(rootDir = PROJECT_ROOT) {
    const issues = [];
    const bootPath = path.join(rootDir, "boot.json");
    if (!fs.existsSync(bootPath)) {
        addIssue(issues, "CRITICAL", "boot.json", "boot.json 不存在");
        return issues;
    }
    const boot = JSON.parse(fs.readFileSync(bootPath, "utf8"));
    const manifestPaths = collectAllManifestPaths(boot);
    const manifestSet = new Set(manifestPaths);
    for (const rel of manifestPaths) {
        if (!existsExactCase(rootDir, rel)) {
            issues.push({ severity: "CRITICAL", code: "manifest-missing-or-case", file: "boot.json", message: `manifest 路径不存在或大小写不匹配: ${rel}` });
        }
    }
    for (const dir of ["scripts", "game", "css", "scriptEarly", "addon-replace"]) {
        for (const rel of walkFilesRel(rootDir, dir)) {
            if (!manifestSet.has(rel)) {
                issues.push({ severity: "CRITICAL", code: "unlisted-disk-file", file: rel, message: `磁盘文件未在 boot.json 中声明: ${rel}` });
            }
        }
    }
    return issues;
}

function stripTweeComments(content) {
    return content
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\/%[\s\S]*?%\//g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "");
}

function auditTweeSource(relPath, content) {
    const issues = [];
    const cleaned = stripTweeComments(content);

    for (const match of cleaned.matchAll(/<<checkbox\b[\s\S]*?>>/g)) {
        if (!/\bautocheck\b/.test(match[0])) {
            issues.push({ severity: "CRITICAL", code: "missing-autocheck", file: relPath, message: `<<checkbox>> 缺少 autocheck: ${match[0].slice(0, 80)}` });
        }
    }
    for (const match of cleaned.matchAll(/<<listbox\b[\s\S]*?>>/g)) {
        if (!/\bautoselect\b/.test(match[0])) {
            issues.push({ severity: "CRITICAL", code: "missing-autoselect", file: relPath, message: `<<listbox>> 缺少 autoselect: ${match[0].slice(0, 80)}` });
        }
    }
    for (const match of cleaned.matchAll(/<<[\s\S]*?>>/g)) {
        const exprOnly = match[0].replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g, '""');
        if (/\bis\s+not\b/.test(exprOnly)) {
            issues.push({ severity: "CRITICAL", code: "illegal-is-not", file: relPath, message: `检测到非法否定写法 "is not"（应为 "isnot"）: ${match[0].slice(0, 80)}` });
        }
    }
    if (/\bsetup\.plants\b/.test(cleaned) || /(?<![A-Za-z0-9_])\$plants(?![A-Za-z0-9_])/.test(cleaned)) {
        issues.push({ severity: "CRITICAL", code: "deprecated-plants", file: relPath, message: "检测到已移除的 setup.plants / $plants 引用" });
    }
    if (relPath.endsWith(".twee")) {
        for (const line of content.split(/\r?\n/)) {
            if (/^::\S|^::\s+\S.*?\S\[[^\]]+\]\s*$/.test(line)) {
                issues.push({ severity: "CRITICAL", code: "missing-widget-header-space", file: relPath, message: `Passage 标签缺少空格: ${line}` });
            }
        }
    }
    if (/<\/?ur>/i.test(cleaned)) {
        issues.push({ severity: "CRITICAL", code: "invalid-html-tag", file: relPath, message: "检测到无效 HTML 标签 <ur>/<\/ur>" });
    }
    return issues;
}

function auditTweeStaticGates(rootDir = PROJECT_ROOT) {
    const issues = [];
    for (const rel of walkFilesRel(rootDir, "game")) {
        if (rel.endsWith(".twee")) issues.push(...auditTweeSource(rel, fs.readFileSync(path.join(rootDir, rel), "utf8")));
    }
    for (const rel of walkFilesRel(rootDir, "addon-replace")) {
        if (rel.endsWith(".txt")) issues.push(...auditTweeSource(rel, fs.readFileSync(path.join(rootDir, rel), "utf8")));
    }
    for (const dir of ["scripts", "scriptEarly"]) {
        for (const rel of walkFilesRel(rootDir, dir)) {
            if (!rel.endsWith(".js") || rel === "scriptEarly/Utils/spectrum.js") continue;
            const stripped = stripJsComments(fs.readFileSync(path.join(rootDir, rel), "utf8"));
            if (/\bsetup\.plants\b/.test(stripped) || /(?<![A-Za-z0-9_])\$plants(?![A-Za-z0-9_])/.test(stripped)) {
                issues.push({ severity: "CRITICAL", code: "deprecated-plants", file: rel, message: "检测到已移除的 setup.plants / $plants 引用" });
            }
        }
    }
    return issues;
}

function extractCssRuleSelectors(cssText) {
    const stripped = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
    const selectors = [];
    const walk = block => {
        let idx = 0;
        while (idx < block.length) {
            const brace = block.indexOf("{", idx);
            if (brace < 0) break;
            const header = block.slice(idx, brace).trim();
            let depth = 1;
            let pos = brace + 1;
            while (pos < block.length && depth > 0) {
                if (block[pos] === "{") depth += 1;
                else if (block[pos] === "}") depth -= 1;
                pos += 1;
            }
            const inner = block.slice(brace + 1, pos - 1);
            if (/^@(?:media|supports|document)\b/i.test(header)) {
                walk(inner);
            } else if (!header.startsWith("@")) {
                for (const part of header.split(",")) {
                    const trimmed = part.trim();
                    if (trimmed) selectors.push(trimmed);
                }
            }
            idx = pos;
        }
    };
    walk(stripped);
    return selectors;
}

function auditCssSource(relPath, content) {
    const issues = [];
    const ceScopeRe = /(\.dol-|\.CE|\.ce-|#CE|#ce-|#mobileStats\b|#customOverlay\[data-overlay="CE)/;
    const formTagRe = /(?:^|[\s>+~])(?:select|input|textarea)(?=$|[\s>+~.:#\[])/i;
    for (const sel of extractCssRuleSelectors(content)) {
        if (formTagRe.test(sel) && !ceScopeRe.test(sel)) {
            issues.push({ severity: "CRITICAL", code: "unscoped-form-css", file: relPath, message: `检测到未限定作用域的全局表单选择器: ${sel}` });
        }
    }
    return issues;
}

function auditCssStaticGates(rootDir = PROJECT_ROOT) {
    const issues = [];
    for (const rel of walkFilesRel(rootDir, "css")) {
        if (rel.endsWith(".css")) issues.push(...auditCssSource(rel, fs.readFileSync(path.join(rootDir, rel), "utf8")));
    }
    return issues;
}

function stripJsComments(source) {
    let out = "";
    let i = 0;
    const len = source.length;
    const stack = [];
    while (i < len) {
        const ch = source[i];
        const next = source[i + 1];
        const mode = stack[stack.length - 1] || "code";
        if (mode === "code" || mode === "tmpl-expr") {
            if (ch === "/" && next === "/") {
                while (i < len && source[i] !== "\n") i += 1;
                continue;
            }
            if (ch === "/" && next === "*") {
                i += 2;
                while (i < len && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
                i += 2;
                out += " ";
                continue;
            }
            if (ch === "'" || ch === '"') {
                stack.push(ch);
                out += ch;
                i += 1;
                continue;
            }
            if (ch === "`") {
                stack.push("`");
                out += ch;
                i += 1;
                continue;
            }
            if (mode === "tmpl-expr") {
                if (ch === "{") stack.push("{");
                else if (ch === "}") stack.pop();
            }
            out += ch;
            i += 1;
        } else if (mode === "{") {
            if (ch === "'" || ch === '"' || ch === "`") stack.push(ch);
            else if (ch === "{") stack.push("{");
            else if (ch === "}") stack.pop();
            out += ch;
            i += 1;
        } else if (mode === "'" || mode === '"') {
            out += ch;
            if (ch === "\\") {
                out += source[i + 1] || "";
                i += 2;
            } else {
                if (ch === mode) stack.pop();
                i += 1;
            }
        } else if (mode === "`") {
            if (ch === "\\") {
                out += ch + (source[i + 1] || "");
                i += 2;
            } else if (ch === "$" && next === "{") {
                out += "${";
                stack.push("tmpl-expr");
                i += 2;
            } else {
                out += ch;
                if (ch === "`") stack.pop();
                i += 1;
            }
        }
    }
    return out;
}

function splitTopLevelArgs(argSource) {
    const args = [];
    let cur = "";
    let depth = 0;
    const stack = [];
    for (let i = 0; i < argSource.length; i += 1) {
        const ch = argSource[i];
        const mode = stack[stack.length - 1] || "code";
        if (mode === "'" || mode === '"' || mode === "`") {
            cur += ch;
            if (ch === "\\") { cur += argSource[i + 1] || ""; i += 1; }
            else if (mode === "`" && ch === "$" && argSource[i + 1] === "{") { cur += "{"; stack.push("tmpl-expr"); i += 1; }
            else if (ch === mode) stack.pop();
            continue;
        }
        if (ch === "'" || ch === '"' || ch === "`") { stack.push(ch); cur += ch; continue; }
        if (mode === "tmpl-expr") {
            if (ch === "{") stack.push("{");
            else if (ch === "}") stack.pop();
            cur += ch;
            continue;
        }
        if (ch === "(" || ch === "[" || ch === "{") depth += 1;
        else if (ch === ")" || ch === "]" || ch === "}") depth -= 1;
        else if (ch === "," && depth === 0) {
            args.push(cur.trim());
            cur = "";
            continue;
        }
        cur += ch;
    }
    if (cur.trim()) args.push(cur.trim());
    return args;
}

function extractTemplateInterpolations(expr) {
    const parts = [];
    let i = 0;
    while (i < expr.length) {
        const ch = expr[i];
        if (ch === "'" || ch === '"') {
            i += 1;
            while (i < expr.length) {
                if (expr[i] === "\\") i += 2;
                else if (expr[i] === ch) { i += 1; break; }
                else i += 1;
            }
            continue;
        }
        if (ch === "`") {
            i += 1;
            let literalText = "";
            const interps = [];
            while (i < expr.length) {
                if (expr[i] === "\\") { literalText += expr.slice(i, i + 2); i += 2; }
                else if (expr[i] === "$" && expr[i + 1] === "{") {
                    i += 2;
                    let depth = 1;
                    let body = "";
                    while (i < expr.length && depth > 0) {
                        if (expr[i] === "{") depth += 1;
                        else if (expr[i] === "}") { depth -= 1; if (depth === 0) { i += 1; break; } }
                        body += expr[i];
                        i += 1;
                    }
                    interps.push(body.trim());
                } else if (expr[i] === "`") { i += 1; break; }
                else { literalText += expr[i]; i += 1; }
            }
            parts.push({ literalText, interps });
            continue;
        }
        i += 1;
    }
    return parts;
}

const SAFE_INTERP_CALL_RE = /^(?:JSON\.stringify|Number|Math\.trunc|parseInt|Number\.parseInt|safeNum|safeInt|safeSliderVar|formatSlotArg|sanitizeCombatMessageHtml|normalizeMultiplier|shared\.formatWidgetCall)\s*\(/;

function auditScriptSource(relPath, content) {
    const issues = [];
    const cleaned = stripJsComments(content);
    const callRe = /(?:new\s+Wikifier|\.\s*wikifyEval|\.\s*wiki|\.\s*wikify|\bshared\s*\.\s*wikifyText)\s*\(/g;
    let match;
    while ((match = callRe.exec(cleaned)) !== null) {
        const isTwoArg = /^new\s+Wikifier|shared\s*\.\s*wikifyText/.test(match[0]);
        let pos = match.index + match[0].length;
        let depth = 1;
        const stack = [];
        while (pos < cleaned.length && depth > 0) {
            const ch = cleaned[pos];
            const mode = stack[stack.length - 1] || "code";
            if (mode === "'" || mode === '"' || mode === "`") {
                if (ch === "\\") pos += 2;
                else if (mode === "`" && ch === "$" && cleaned[pos + 1] === "{") { stack.push("tmpl-expr"); pos += 2; }
                else { if (ch === mode) stack.pop(); pos += 1; }
                continue;
            }
            if (ch === "'" || ch === '"' || ch === "`") { stack.push(ch); pos += 1; continue; }
            if (mode === "tmpl-expr") {
                if (ch === "{") stack.push("{");
                else if (ch === "}") stack.pop();
                pos += 1;
                continue;
            }
            if (ch === "(") depth += 1;
            else if (ch === ")") depth -= 1;
            pos += 1;
        }
        const argsRaw = cleaned.slice(match.index + match[0].length, pos - 1);
        const args = splitTopLevelArgs(argsRaw);
        const codeArg = isTwoArg ? args[1] : args[0];
        if (!codeArg) continue;

        const tmplParts = extractTemplateInterpolations(codeArg);
        const hasMacroOrHtmlTmpl = tmplParts.some(p => p.interps.length > 0 && /</.test(p.literalText));
        if (hasMacroOrHtmlTmpl) {
            for (const part of tmplParts) {
                for (const expr of part.interps) {
                    if (!SAFE_INTERP_CALL_RE.test(expr)) {
                        issues.push({
                            severity: "CRITICAL",
                            code: "unsafe-wikifier-interpolation",
                            file: relPath,
                            message: `Wikifier/wiki 模板存在未显式安全包装的插值: ${expr}`,
                        });
                    }
                }
            }
        }

        // Also check '+' string concatenation with macro text like '<<displayFeat `' + featName + '`>>'
        if (/\+/.test(codeArg) && /<<|</.test(codeArg)) {
            const concatParts = splitTopLevelPlus(codeArg);
            if (concatParts.length > 1) {
                for (const part of concatParts) {
                    const trimmed = part.trim();
                    if (/^['"`]/.test(trimmed)) continue;
                    if (!SAFE_INTERP_CALL_RE.test(trimmed)) {
                        issues.push({
                            severity: "CRITICAL",
                            code: "unsafe-wikifier-concat",
                            file: relPath,
                            message: `Wikifier/wiki 字符串拼接存在未显式安全包装的表达式: ${trimmed}`,
                        });
                    }
                }
            }
        }
    }
    return issues;
}

function splitTopLevelPlus(expr) {
    const parts = [];
    let cur = "";
    let depth = 0;
    const stack = [];
    for (let i = 0; i < expr.length; i += 1) {
        const ch = expr[i];
        const mode = stack[stack.length - 1] || "code";
        if (mode === "'" || mode === '"' || mode === "`") {
            cur += ch;
            if (ch === "\\") { cur += expr[i + 1] || ""; i += 1; }
            else if (ch === mode) stack.pop();
            continue;
        }
        if (ch === "'" || ch === '"' || ch === "`") { stack.push(ch); cur += ch; continue; }
        if (ch === "(" || ch === "[" || ch === "{") depth += 1;
        else if (ch === ")" || ch === "]" || ch === "}") depth -= 1;
        else if (ch === "+" && depth === 0) {
            parts.push(cur);
            cur = "";
            continue;
        }
        cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    return parts;
}

function auditScriptMacroInterpolation(rootDir = PROJECT_ROOT) {
    const issues = [];
    for (const dir of ["scripts", "scriptEarly"]) {
        for (const rel of walkFilesRel(rootDir, dir)) {
            if (!rel.endsWith(".js") || rel === "scriptEarly/Utils/spectrum.js") continue;
            issues.push(...auditScriptSource(rel, fs.readFileSync(path.join(rootDir, rel), "utf8")));
        }
    }
    return issues;
}

function runAllChecks({ quiet = false } = {}) {
    const issues = []; if (!quiet) console.log("=== Story Launcher Pre-E2E 静态检查 ===\n");
    checkFiles(issues); checkSyntax(issues); checkManifestAndCompactCatalog(issues); const catalog = loadCatalog(issues); checkCatalog(issues, catalog); checkFacade(issues, catalog.EVENTS); checkPlaceholders(issues);
    issues.push(...auditManifestDiskConsistency(PROJECT_ROOT), ...auditTweeStaticGates(PROJECT_ROOT), ...auditCssStaticGates(PROJECT_ROOT), ...auditScriptMacroInterpolation(PROJECT_ROOT));
    const counts = Object.fromEntries(["CRITICAL", "MAJOR", "MINOR"].map(level => [level, issues.filter(item => item.severity === level).length]));
    if (!quiet) { console.log(`CRITICAL: ${counts.CRITICAL}`); console.log(`MAJOR: ${counts.MAJOR}`); console.log(`MINOR: ${counts.MINOR}`); for (const issue of issues) console.log(`  [${issue.severity}] [${issue.file}] ${issue.message}`); console.log(counts.CRITICAL ? "\n❌ 存在阻断问题，暂不进入真实 E2E。" : "\n✅ 静态检查通过，可进入真实 E2E。"); }
    return { ok: counts.CRITICAL === 0, issues, counts };
}
if (require.main === module) process.exit(runAllChecks().ok ? 0 : 1);
module.exports = {
    runAllChecks,
    ADAPTER_KEYS,
    auditTweeSource,
    auditTweeStaticGates,
    auditCssSource,
    auditCssStaticGates,
    auditScriptSource,
    auditScriptMacroInterpolation,
    auditManifestDiskConsistency,
};
