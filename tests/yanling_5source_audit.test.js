"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const LEDGER_PATH = path.join(REPO_ROOT, "data", "yanling", "0.5.13.8", "audit-5source-ledger.json");
const AUDITOR_PATH = path.join(REPO_ROOT, "tools", "audit_yanling_5source.js");

const auditor = require(AUDITOR_PATH);

function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function createMiniValidLedger() {
    const domains = auditor.CANONICAL_DOMAIN_IDS.map((id, idx) => ({
        id,
        domainNumber: idx < 11 ? idx + 1 : 12,
        ticket: 10 + idx,
        presetFile: `scripts/CE_YanlingPresets_${id}.js`,
        domainBindingFile: `data/yanling/0.5.13.8/domains/${id}.json`,
        title: `Domain ${id}`,
    }));

    const dirs = [
        {
            assetId: "s1:dir:00-framework-tools",
            source: "game_files",
            subSource: "directory",
            status: "excluded",
            domainId: null,
            excludeCategory: "engine_plumbing",
            excludeReason: "Pure framework engine utilities.",
            path: "00-framework-tools",
            fileCount: 1,
        },
        {
            assetId: "s1:dir:overworld-town/scav-residential",
            source: "game_files",
            subSource: "directory",
            status: "excluded",
            domainId: null,
            excludeCategory: "empty_stub",
            excludeReason: "Official DoL 0.5.13.8 empty stub directory.",
            path: "overworld-town/scav-residential",
            fileCount: 1,
        },
    ];

    const files = [
        {
            assetId: "s1:file:00-framework-tools/alias.js",
            source: "game_files",
            subSource: "file",
            status: "excluded",
            domainId: null,
            excludeCategory: "engine_plumbing",
            excludeReason: "Pure framework engine helper.",
            path: "00-framework-tools/alias.js",
            extension: ".js",
        },
        {
            assetId: "s1:file:overworld-town/scav-residential/main.twee",
            source: "game_files",
            subSource: "file",
            status: "excluded",
            domainId: null,
            excludeCategory: "empty_stub",
            excludeReason: "Official blank 0-byte stub file.",
            path: "overworld-town/scav-residential/main.twee",
            extension: ".twee",
        },
    ];

    // Add 1 mapped directory + 1 mapped file for every canonical domain
    for (const id of auditor.CANONICAL_DOMAIN_IDS) {
        dirs.push({
            assetId: `s1:dir:gameplay-${id.toLowerCase()}`,
            source: "game_files",
            subSource: "directory",
            status: "mapped",
            domainId: id,
            secondaryDomainIds: [],
            presetContract: { kinds: ["action", "watcher"], summary: `${id} gameplay dir` },
            path: `gameplay-${id.toLowerCase()}`,
            fileCount: 1,
        });
        files.push({
            assetId: `s1:file:gameplay-${id.toLowerCase()}/main.twee`,
            source: "game_files",
            subSource: "file",
            status: "mapped",
            domainId: id,
            secondaryDomainIds: [],
            presetContract: { kinds: ["action", "guard"], summary: `${id} gameplay file` },
            path: `gameplay-${id.toLowerCase()}/main.twee`,
            extension: ".twee",
        });
    }

    const journalSections = [
        {
            assetId: "s2:journal:time_sensitive",
            source: "journal_and_quests",
            subSource: "journal_section",
            status: "mapped",
            domainId: "D01",
            secondaryDomainIds: [],
            presetContract: { kinds: ["watcher"], summary: "Time-Sensitive journal" },
            title: "Time-Sensitive",
            sectionGroup: "core",
            sourceLine: 91,
        },
    ];

    const questReminders = [
        {
            assetId: "s2:quest:school_day",
            source: "journal_and_quests",
            subSource: "quest_reminder",
            status: "mapped",
            domainId: "D08",
            secondaryDomainIds: [],
            presetContract: { kinds: ["watcher", "guard"], summary: "School day reminder" },
            name: "school day",
            priority: 5,
            startHour: 8,
            endHour: 14,
            isFallback: false,
        },
    ];

    const debugMenuEntries = [
        {
            assetId: "s3:debug:Main:0:home",
            source: "debug_and_cheats",
            subSource: "debug_menu",
            status: "mapped",
            domainId: "D01",
            secondaryDomainIds: [],
            presetContract: { kinds: ["action"], summary: "Return home" },
            menuTab: "Main",
            index: 0,
            label: "Home",
            targetPassage: "Bedroom",
            widgetsSummary: "<<endcombat>>",
        },
        {
            assetId: "s3:debug:Main:1:test",
            source: "debug_and_cheats",
            subSource: "debug_menu",
            status: "excluded",
            domainId: null,
            excludeCategory: "dev_debug_plumbing",
            excludeReason: "Developer test passage.",
            menuTab: "Main",
            index: 1,
            label: "Test",
            targetPassage: "Test",
            widgetsSummary: "",
        },
    ];

    const cheatSections = [
        {
            assetId: "s3:cheat:cheats_characterstats:player_state",
            source: "debug_and_cheats",
            subSource: "cheat_section",
            status: "mapped",
            domainId: "D01",
            secondaryDomainIds: [],
            presetContract: { kinds: ["action", "guard"], summary: "Core state cheats" },
            cheatTab: "cheats-characterStats",
            sectionTitle: "Player",
            subsectionTitle: "State",
            isRegionalReputation: false,
        },
    ];

    const feats = [
        {
            assetId: "s4:feat:locked_in_gold",
            source: "feats",
            subSource: "feat",
            status: "mapped",
            domainId: "D05",
            secondaryDomainIds: ["D03"],
            presetContract: { kinds: ["action", "watcher"], summary: "Gold chastity belt feat" },
            featId: "Locked In Gold",
            title: "Locked In Gold",
            desc: "Won't protect you from frustration.",
            hint: "Hint",
            series: "",
            difficulty: 2,
            filter: ["All"],
            active: true,
        },
        {
            assetId: "s4:feat:broken_dam",
            source: "feats",
            subSource: "feat",
            status: "excluded",
            domainId: null,
            excludeCategory: "empty_stub",
            excludeReason: "Upstream DoL 0.5.13.8 commented-out stub.",
            featId: "Broken Dam",
            title: "Broken Dam",
            desc: "Commented out.",
            hint: "",
            series: "",
            difficulty: 2,
            filter: ["All"],
            active: false,
        },
    ];

    const characters = [
        {
            assetId: "s5:npc:named:robin",
            source: "characters_and_antiques",
            subSource: "named_npc",
            status: "mapped",
            domainId: "D12B",
            secondaryDomainIds: ["D07"],
            presetContract: { kinds: ["action", "watcher", "guard"], summary: "Robin relationship" },
            npcKey: "Robin",
            displayName: "Robin",
            characterType: "named",
            isLoveInterest: true,
            loveAlias: "Love",
            title: "orphan",
            species: "human",
        },
        {
            assetId: "s5:npc:persistent:hacker",
            source: "characters_and_antiques",
            subSource: "persistent_npc",
            status: "mapped",
            domainId: "D12B",
            secondaryDomainIds: ["D10"],
            presetContract: { kinds: ["action", "watcher"], summary: "Mickey hacker" },
            npcKey: "hacker",
            displayName: "Mickey (Hacker)",
            characterType: "persistent",
            isLoveInterest: false,
            loveAlias: "Respect",
            title: "hacker",
            species: "human",
        },
    ];

    const antiques = [
        {
            assetId: "s5:antique:antiquegoldchastitybelt",
            source: "characters_and_antiques",
            subSource: "antique",
            status: "mapped",
            domainId: "D05",
            secondaryDomainIds: ["D03"],
            presetContract: { kinds: ["action", "watcher"], summary: "Golden Chastity Belt" },
            itemKey: "antiquegoldchastitybelt",
            name: "Golden Chastity Belt",
            journalName: "Golden chastity belt",
            icon: "antiques/antique-chastity.png",
            collectibleType: "antique",
        },
    ];

    const paintings = [
        {
            assetId: "s5:painting:paintingsnake",
            source: "characters_and_antiques",
            subSource: "painting",
            status: "mapped",
            domainId: "D05",
            secondaryDomainIds: ["D11"],
            presetContract: { kinds: ["action", "watcher"], summary: "Hopeless Cycle painting" },
            itemKey: "paintingsnake",
            name: "Hopeless Cycle",
            journalName: "Snake painting",
            icon: "painting-snake.png",
            collectibleType: "painting",
        },
    ];

    const all = [
        ...dirs,
        ...files,
        ...journalSections,
        ...questReminders,
        ...debugMenuEntries,
        ...cheatSections,
        ...feats,
        ...characters,
        ...antiques,
        ...paintings,
    ];

    const countStatus = arr => ({
        total: arr.length,
        mapped: arr.filter(x => x.status === "mapped").length,
        excluded: arr.filter(x => x.status === "excluded").length,
    });

    const byDomain = {};
    for (const id of auditor.CANONICAL_DOMAIN_IDS) {
        const domItems = all.filter(x => x.status === "mapped" && x.domainId === id);
        const bySource = {};
        for (const x of domItems) bySource[x.source] = (bySource[x.source] || 0) + 1;
        byDomain[id] = { total: domItems.length, bySource };
    }

    return {
        schemaVersion: 1,
        dolVersion: "0.5.13.8",
        dolCommit: "fa81d94d1d2cdb582e957c9ff40ec7c1a5c343ad",
        generator: "tools/build_yanling_5source_ledger.py",
        domains,
        summary: {
            totalItems: all.length,
            mappedItems: all.filter(x => x.status === "mapped").length,
            excludedItems: all.filter(x => x.status === "excluded").length,
            unregisteredItems: 0,
            bySource: {
                game_files: { directories: countStatus(dirs), files: countStatus(files) },
                journal_and_quests: {
                    journalSections: { ...countStatus(journalSections), coreCount: 1 },
                    questReminders: { ...countStatus(questReminders), timedCount: 1 },
                },
                debug_and_cheats: {
                    debugMenuEntries: countStatus(debugMenuEntries),
                    cheatSections: { ...countStatus(cheatSections), regionalReputationsCount: 0 },
                },
                feats: { ...countStatus(feats), activeCount: 1, commentedOutStubCount: 1 },
                characters_and_antiques: {
                    characters: { ...countStatus(characters), namedCount: 1, persistentCount: 1 },
                    antiques: countStatus(antiques),
                    paintings: countStatus(paintings),
                    totalMuseumCollectibles: antiques.length + paintings.length,
                },
            },
            byDomain,
        },
        sources: {
            game_files: { sourcePath: "game/", directories: dirs, files },
            journal_and_quests: {
                journalSourcePath: "game/base-system/overlays/journal.twee",
                questSourcePath: "game/base-system/questmarkers.js",
                journalSections,
                questReminders,
            },
            debug_and_cheats: {
                debugSourcePath: "game/03-JavaScript/debug-menu.js",
                cheatsSourcePath: "game/base-system/overlays/cheats.twee",
                debugMenuEntries,
                cheatSections,
            },
            feats: { sourcePath: "game/04-Variables/feats.js", items: feats },
            characters_and_antiques: {
                charactersSourcePath: "game/04-Variables/variables-static.twee",
                antiquesSourcePath: "game/overworld-town/loc-museum/museumAntiques.twee",
                characters,
                antiques,
                paintings,
            },
        },
    };
}

function writeDomainFixture(tmpDir, ledger, domainId, { omitAssetId = null, danglingPresetId = null, duplicatePresetId = null, extraAssetId = null } = {}) {
    const domainsDir = path.join(tmpDir, "domains");
    const scriptsDir = path.join(tmpDir, "scripts");
    fs.mkdirSync(domainsDir, { recursive: true });
    fs.mkdirSync(scriptsDir, { recursive: true });

    const all = auditor.collectLedgerItems(ledger);
    const owned = all.filter(item => item.status === "mapped" && item.domainId === domainId);

    const actionId = duplicatePresetId || `yl_${domainId.toLowerCase()}_action_main`;
    const watcherId = `yl_${domainId.toLowerCase()}_watcher_main`;
    const guardId = `yl_${domainId.toLowerCase()}_guard_main`;

    const presets = [
        { id: actionId, domainId, kind: "action", title: `${domainId} action` },
        { id: watcherId, domainId, kind: "watcher", title: `${domainId} watcher` },
        { id: guardId, domainId, kind: "guard", title: `${domainId} guard` },
    ];
    const presetModuleSrc = `"use strict";\nmodule.exports = { domainId: ${JSON.stringify(domainId)}, presets: ${JSON.stringify(presets, null, 2)} };\n`;
    fs.writeFileSync(path.join(scriptsDir, `CE_YanlingPresets_${domainId}.js`), presetModuleSrc, "utf8");

    const bindings = {};
    for (const item of owned) {
        if (omitAssetId && item.assetId === omitAssetId) continue;
        const pids = [];
        const kinds = item.presetContract.kinds;
        if (kinds.includes("action")) pids.push(actionId);
        if (kinds.includes("watcher")) pids.push(watcherId);
        if (kinds.includes("guard")) pids.push(guardId);
        if (danglingPresetId) pids.push(danglingPresetId);
        bindings[item.assetId] = { presetIds: pids, notes: "covered" };
    }
    if (extraAssetId) {
        bindings[extraAssetId] = { presetIds: [actionId], notes: "illegal extra" };
    }

    const domainDoc = {
        schemaVersion: 1,
        dolVersion: "0.5.13.8",
        domainId,
        presetFile: `scripts/CE_YanlingPresets_${domainId}.js`,
        bindings,
    };
    fs.writeFileSync(path.join(domainsDir, `${domainId}.json`), JSON.stringify(domainDoc, null, 2) + "\n", "utf8");
    return { domainsDir, scriptsDir };
}

test("real 0.5.13.8 5-source ledger passes integrity audit with exact verified counts", () => {
    const ledger = JSON.parse(fs.readFileSync(LEDGER_PATH, "utf8"));
    const result = auditor.auditLedger(ledger, { enforceOfficialCounts: true });
    assert.equal(result.ok, true, `Unexpected ledger audit errors:\n${result.errors.join("\n")}`);
    assert.equal(result.errors.length, 0);

    // Exact source-verified DoL 0.5.13.8 counts
    const bySource = ledger.summary.bySource;
    assert.equal(bySource.game_files.directories.total, 141);
    assert.equal(bySource.game_files.files.total, 930);
    assert.equal(bySource.journal_and_quests.journalSections.coreCount, 5);
    assert.equal(bySource.journal_and_quests.journalSections.total, 13);
    assert.equal(bySource.journal_and_quests.questReminders.timedCount, 18);
    assert.equal(bySource.journal_and_quests.questReminders.total, 19);
    assert.equal(bySource.debug_and_cheats.debugMenuEntries.total, 356);
    assert.equal(bySource.debug_and_cheats.cheatSections.regionalReputationsCount, 9);
    assert.equal(bySource.feats.total, 263);
    assert.equal(bySource.feats.activeCount, 261);
    assert.equal(bySource.feats.commentedOutStubCount, 2);
    assert.equal(bySource.characters_and_antiques.characters.total, 40);
    assert.equal(bySource.characters_and_antiques.characters.namedCount, 32);
    assert.equal(bySource.characters_and_antiques.characters.persistentCount, 8);
    assert.equal(bySource.characters_and_antiques.antiques.total, 67);
    assert.equal(bySource.characters_and_antiques.paintings.total, 2);
    assert.equal(ledger.summary.unregisteredItems, 0);
});

test("auditLedger rejects duplicate assetId, bad domainId, stale summary, and illegal gameplay exclusions", () => {
    const base = createMiniValidLedger();
    assert.equal(auditor.auditLedger(base).ok, true);

    // 1. Duplicate assetId
    {
        const bad = clone(base);
        bad.sources.game_files.files.push(clone(bad.sources.game_files.files[0]));
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /duplicate assetId/i.test(e)));
    }

    // 2. Invalid domainId
    {
        const bad = clone(base);
        bad.sources.journal_and_quests.journalSections[0].domainId = "D99";
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /invalid domainId/i.test(e)));
    }

    // 3. Illegal exclusion of a playable overworld location (anything other than scav-residential)
    {
        const bad = clone(base);
        bad.sources.game_files.files.push({
            assetId: "s1:file:overworld-forest/loc-lake/underwater.twee",
            source: "game_files",
            subSource: "file",
            status: "excluded",
            domainId: null,
            excludeCategory: "engine_plumbing",
            excludeReason: "Trying to lazily exclude gameplay location",
            path: "overworld-forest/loc-lake/underwater.twee",
            extension: ".twee",
        });
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /overworld/i.test(e) && /cannot be excluded/i.test(e)));
    }

    // 4. Illegal exclusion of a character or museum antique
    {
        const bad = clone(base);
        bad.sources.characters_and_antiques.antiques[0] = {
            ...bad.sources.characters_and_antiques.antiques[0],
            status: "excluded",
            domainId: null,
            excludeCategory: "empty_stub",
            excludeReason: "Should never be excluded",
        };
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /characters_and_antiques/i.test(e) && /cannot be excluded/i.test(e)));
    }

    // 5. Missing excludeReason or invalid excludeCategory
    {
        const bad = clone(base);
        bad.sources.game_files.directories[0].excludeCategory = "too_hard";
        bad.sources.game_files.directories[0].excludeReason = "";
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /excludeCategory/i.test(e)));
        assert.ok(res.errors.some(e => /excludeReason/i.test(e)));
    }

    // 6. Stale summary totalItems
    {
        const bad = clone(base);
        bad.summary.totalItems += 5;
        const res = auditor.auditLedger(bad);
        assert.equal(res.ok, false);
        assert.ok(res.errors.some(e => /summary\.totalItems/i.test(e)));
    }
});

test("auditDomain validates 100% per-domain binding coverage and rejects uncovered or dangling preset IDs", () => {
    const ledger = createMiniValidLedger();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ce-yanling-domain-audit-"));
    try {
        // Happy path for D01
        const { domainsDir, scriptsDir } = writeDomainFixture(tmpDir, ledger, "D01");
        const okRes = auditor.auditDomain(ledger, "D01", { domainsDir, scriptsDir });
        assert.equal(okRes.ok, true, `Unexpected domain errors:\n${okRes.errors.join("\n")}`);
        assert.equal(okRes.uncoveredAssetIds.length, 0);
        assert.equal(okRes.danglingPresetIds.length, 0);

        // Uncovered asset ID
        const omitDir = path.join(tmpDir, "omit");
        const f1 = writeDomainFixture(omitDir, ledger, "D01", { omitAssetId: "s2:journal:time_sensitive" });
        const omitRes = auditor.auditDomain(ledger, "D01", f1);
        assert.equal(omitRes.ok, false);
        assert.deepEqual(omitRes.uncoveredAssetIds, ["s2:journal:time_sensitive"]);

        // Dangling preset ID
        const dangDir = path.join(tmpDir, "dangling");
        const f2 = writeDomainFixture(dangDir, ledger, "D01", { danglingPresetId: "yl_d01_ghost_preset" });
        const dangRes = auditor.auditDomain(ledger, "D01", f2);
        assert.equal(dangRes.ok, false);
        assert.ok(dangRes.danglingPresetIds.includes("yl_d01_ghost_preset"));

        // Binding an excluded or foreign asset ID
        const foreignDir = path.join(tmpDir, "foreign");
        const f3 = writeDomainFixture(foreignDir, ledger, "D01", { extraAssetId: "s1:dir:00-framework-tools" });
        const foreignRes = auditor.auditDomain(ledger, "D01", f3);
        assert.equal(foreignRes.ok, false);
        assert.ok(foreignRes.errors.some(e => /unknown or non-owned/i.test(e)));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("auditStrict enforces 100% coverage across all 13 domains and global preset ID uniqueness", () => {
    const ledger = createMiniValidLedger();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ce-yanling-strict-audit-"));
    try {
        let dirs;
        for (const id of auditor.CANONICAL_DOMAIN_IDS) {
            dirs = writeDomainFixture(tmpDir, ledger, id);
        }
        const okRes = auditor.auditStrict(ledger, dirs);
        assert.equal(okRes.ok, true, `Unexpected strict errors:\n${okRes.errors.join("\n")}`);
        assert.equal(okRes.domainsChecked, 13);

        // Introduce a cross-domain duplicate preset ID in D02 matching D01
        writeDomainFixture(tmpDir, ledger, "D02", { duplicatePresetId: "yl_d01_action_main" });
        const dupRes = auditor.auditStrict(ledger, dirs);
        assert.equal(dupRes.ok, false);
        assert.ok(dupRes.errors.some(e => /duplicate preset id across domains/i.test(e)));
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test("real 0.5.13.8 repository passes global 100% strict 5-source audit across all 13 domains and 778 presets", () => {
    const ledger = JSON.parse(fs.readFileSync(LEDGER_PATH, "utf8"));
    const strictRes = auditor.auditStrict(ledger, { enforceOfficialCounts: true });
    assert.equal(strictRes.ok, true, `Unexpected strict audit errors:\n${strictRes.errors.join("\n")}`);
    assert.equal(strictRes.errors.length, 0);
    assert.equal(strictRes.domainsChecked, 13);
    assert.equal(strictRes.totalUniquePresets, 778);

    for (const domainId of auditor.CANONICAL_DOMAIN_IDS) {
        const domRes = strictRes.domainResults[domainId];
        assert.ok(domRes, `Missing domain result for ${domainId}`);
        assert.equal(domRes.ok, true, `Domain ${domainId} failed strict audit: ${domRes.errors.join("; ")}`);
        assert.equal(domRes.uncoveredAssetIds.length, 0, `${domainId} has uncovered assets`);
        assert.equal(domRes.danglingPresetIds.length, 0, `${domainId} has dangling preset IDs`);
        assert.ok(domRes.ownedAssetCount > 0, `${domainId} must own >= 1 ledger asset`);
        assert.ok(domRes.boundPresetCount > 0, `${domainId} must export >= 1 preset`);
    }

    const cliStrictOut = execFileSync(process.execPath, [AUDITOR_PATH, "--strict"], { encoding: "utf8" });
    assert.match(
        cliStrictOut,
        /PASS \[strict 100%\]: all 13 domains covered \(0 uncovered assets, 778 unique presets\)/,
    );

    // Cross-check runtime preset registry matches strict audit preset count with zero duplicates or rejections
    const presetsApi = require(path.join(REPO_ROOT, "scripts", "CE_YanlingPresets.js"));
    presetsApi.resetToStarters();
    const loaded = presetsApi.loadRegisteredDomainsFromDisk({ scriptsDir: path.join(REPO_ROOT, "scripts") });
    assert.equal(loaded.length, 13);
    for (const entry of loaded) {
        assert.equal(entry.ok, true, `${entry.file} failed registration: ${JSON.stringify(entry)}`);
        assert.deepEqual(entry.skippedDuplicates, []);
        assert.deepEqual(entry.rejected, []);
    }
    const domainPresets = presetsApi.getAll().filter(p => !p.isStarter);
    assert.equal(domainPresets.length, strictRes.totalUniquePresets);
});

test("CLI supports default --ledger-only mode (passes), --domain mode, --strict mode on real repo, and --strict fail-closed on missing domains", () => {
    const passOut = execFileSync(process.execPath, [AUDITOR_PATH], { encoding: "utf8" });
    assert.match(passOut, /PASS.*ledger/i);

    const realD01Out = execFileSync(process.execPath, [AUDITOR_PATH, "--domain", "D01"], { encoding: "utf8" });
    assert.match(realD01Out, /PASS \[domain D01\]: 100% coverage/);

    const realStrictOut = execFileSync(process.execPath, [AUDITOR_PATH, "--strict"], { encoding: "utf8" });
    assert.match(realStrictOut, /PASS \[strict 100%\]: all 13 domains covered \(0 uncovered assets, 778 unique presets\)/);

    const ledger = createMiniValidLedger();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ce-yanling-cli-domain-"));
    try {
        // Verify CLI --strict mode fails in an isolated fixture with missing domains
        const emptyDomainsDir = path.join(tmpDir, "empty-domains");
        const emptyScriptsDir = path.join(tmpDir, "empty-scripts");
        fs.mkdirSync(emptyDomainsDir, { recursive: true });
        fs.mkdirSync(emptyScriptsDir, { recursive: true });
        const strictProc = spawnSync(
            process.execPath,
            [
                AUDITOR_PATH,
                "--strict",
                "--domains-dir",
                emptyDomainsDir,
                "--scripts-dir",
                emptyScriptsDir,
            ],
            { encoding: "utf8" }
        );
        assert.notEqual(strictProc.status, 0);
        assert.match(strictProc.stdout + strictProc.stderr, /D01/);
        assert.match(strictProc.stdout + strictProc.stderr, /D12B/);

        // Verify CLI --domain mode passes against a valid temporary domain fixture
        const tmpLedgerPath = path.join(tmpDir, "ledger.json");
        fs.writeFileSync(tmpLedgerPath, JSON.stringify(ledger, null, 2) + "\n", "utf8");
        const { domainsDir, scriptsDir } = writeDomainFixture(tmpDir, ledger, "D05");
        const domOut = execFileSync(
            process.execPath,
            [
                AUDITOR_PATH,
                "--domain",
                "D05",
                "--ledger",
                tmpLedgerPath,
                "--domains-dir",
                domainsDir,
                "--scripts-dir",
                scriptsDir,
                "--no-official-counts",
            ],
            { encoding: "utf8" }
        );
        assert.match(domOut, /PASS \[domain D05\]: 100% coverage/);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});
