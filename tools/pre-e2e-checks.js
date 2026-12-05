#!/usr/bin/env node
/** Static pre-flight checks for the full catalog plus mature typed adapters. */
const fs = require("fs");
const path = require("path");
const childProcess = require("child_process");
const PROJECT_ROOT = path.join(__dirname, "..");
const SCRIPTS_DIR = path.join(PROJECT_ROOT, "scripts");
const CATALOG_FILE = path.join(SCRIPTS_DIR, "CE_StoryCatalog.js");
const SCHEMA_FILE = path.join(SCRIPTS_DIR, "CE_StoryRecipeSchema.js");
const NODE_FILES = ["CE_StoryAdapter_B1_DancingLesson.js", "CE_StoryAdapter_D1_HeelLesson.js", "CE_StoryAdapter_B2_YogaClass.js", "CE_StoryAdapter_C1_SoupKitchenMaths.js", "CE_StoryAdapter_D2_StallRent.js"];
const PLANNER_FILES = ["CE_StoryPlanner_D1_HeelLesson.js", "CE_StoryPlanner_B2_YogaClass.js", "CE_StoryPlanner_C1_SoupKitchenMaths.js", "CE_StoryPlanner_C2_RobinHugCuddle.js", "CE_StoryPlanner_D2_StallRent.js"];
const CORE_FILES = ["CE_StoryRecipeSchema.js", "CE_StoryRuntime.js", "CE_StorySandbox.js", "CE_StoryPoolPin.js", "CE_StoryWidgetTrigger.js", "CE_StoryChastityOverride.js", "CE_StoryRecipeRunner.js", "CE_StoryEventsTab.js", "CE_StoryCatalog.js", "CE_StoryDirectEntryAdapter.js", "CE_StoryPlanner.js", "CE_StoryTimeAdapter.js", "CE_StoryClothingAdapter.js", "CE_StoryInventoryAdapter.js"];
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
function checkPlaceholders(issues) { for (const filename of [...NODE_FILES, ...PLANNER_FILES]) { const content = readFile(filename); if (content && /TODO|FIXME|XXX|placeholder/i.test(content)) addIssue(issues, "MAJOR", filename, "源码包含待完成占位标记"); } }
function runAllChecks({ quiet = false } = {}) {
    const issues = []; if (!quiet) console.log("=== Story Launcher Pre-E2E 静态检查 ===\n");
    checkFiles(issues); checkSyntax(issues); const catalog = loadCatalog(issues); checkCatalog(issues, catalog); checkFacade(issues, catalog.EVENTS); checkPlaceholders(issues);
    const counts = Object.fromEntries(["CRITICAL", "MAJOR", "MINOR"].map(level => [level, issues.filter(item => item.severity === level).length]));
    if (!quiet) { console.log(`CRITICAL: ${counts.CRITICAL}`); console.log(`MAJOR: ${counts.MAJOR}`); console.log(`MINOR: ${counts.MINOR}`); for (const issue of issues) console.log(`  [${issue.severity}] [${issue.file}] ${issue.message}`); console.log(counts.CRITICAL ? "\n❌ 存在阻断问题，暂不进入真实 E2E。" : "\n✅ 静态检查通过，可进入真实 E2E。"); }
    return { ok: counts.CRITICAL === 0, issues, counts };
}
if (require.main === module) process.exit(runAllChecks().ok ? 0 : 1);
module.exports = { runAllChecks, ADAPTER_KEYS };
