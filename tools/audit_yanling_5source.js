#!/usr/bin/env node
"use strict";

/**
 * Automated 5-source zero-omission static auditor for DoL 0.5.13.8 Yanling presets.
 *
 * Modes:
 *   Default / --ledger-only : Verifies audit-5source-ledger.json integrity (0 unregistered items,
 *                             strict exclusion allowlist, valid domains, exact 5-source totals).
 *   --domain DXX            : Verifies data/yanling/0.5.13.8/domains/DXX.json binds 100% of DXX's
 *                             non-excluded ledger assets to real presets in scripts/CE_YanlingPresets_DXX.js.
 *   --strict                : Verifies ALL 13 domains (D01..D11, D12A, D12B) have 100% preset
 *                             coverage with 0 uncovered items, 0 dangling preset IDs, and global
 *                             preset ID uniqueness.
 */

const fs = require("node:fs");
const path = require("node:path");

const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_LEDGER_PATH = path.join(REPO_ROOT, "data", "yanling", "0.5.13.8", "audit-5source-ledger.json");
const DEFAULT_DOMAINS_DIR = path.join(REPO_ROOT, "data", "yanling", "0.5.13.8", "domains");
const DEFAULT_SCRIPTS_DIR = path.join(REPO_ROOT, "scripts");

const CANONICAL_DOMAIN_IDS = Object.freeze([
    "D01",
    "D02",
    "D03",
    "D04",
    "D05",
    "D06",
    "D07",
    "D08",
    "D09",
    "D10",
    "D11",
    "D12A",
    "D12B",
]);

const ALLOWED_EXCLUDE_CATEGORIES = Object.freeze([
    "engine_plumbing",
    "rendering_plumbing",
    "empty_stub",
    "dev_debug_plumbing",
]);

const ALLOWED_PRESET_KINDS = Object.freeze(["action", "watcher", "guard"]);

const ALLOWED_OVERWORLD_EXCLUSIONS = new Set([
    "overworld-town/scav-residential",
    "overworld-town/scav-residential/main.twee",
]);

const PROTECTED_SPECIAL_PREFIXES = [
    "special-dance",
    "special-exhibition",
    "special-fishing",
    "special-masturbation",
];

const OFFICIAL_COUNTS_0_5_13_8 = Object.freeze({
    gameDirectories: 141,
    gameFiles: 930,
    journalSections: 13,
    journalCoreSections: 5,
    questReminders: 19,
    questTimedReminders: 18,
    debugMenuEntries: 356,
    cheatRegionalReputations: 9,
    featsTotal: 263,
    featsActive: 261,
    featsCommentedOutStubs: 2,
    charactersTotal: 40,
    charactersNamed: 32,
    charactersPersistent: 8,
    antiquesTotal: 67,
    paintingsTotal: 2,
});

function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function collectLedgerItems(ledger) {
    if (!isPlainObject(ledger) || !isPlainObject(ledger.sources)) return [];
    const s = ledger.sources;
    return [
        ...(Array.isArray(s.game_files?.directories) ? s.game_files.directories : []),
        ...(Array.isArray(s.game_files?.files) ? s.game_files.files : []),
        ...(Array.isArray(s.journal_and_quests?.journalSections) ? s.journal_and_quests.journalSections : []),
        ...(Array.isArray(s.journal_and_quests?.questReminders) ? s.journal_and_quests.questReminders : []),
        ...(Array.isArray(s.debug_and_cheats?.debugMenuEntries) ? s.debug_and_cheats.debugMenuEntries : []),
        ...(Array.isArray(s.debug_and_cheats?.cheatSections) ? s.debug_and_cheats.cheatSections : []),
        ...(Array.isArray(s.feats?.items) ? s.feats.items : []),
        ...(Array.isArray(s.characters_and_antiques?.characters) ? s.characters_and_antiques.characters : []),
        ...(Array.isArray(s.characters_and_antiques?.antiques) ? s.characters_and_antiques.antiques : []),
        ...(Array.isArray(s.characters_and_antiques?.paintings) ? s.characters_and_antiques.paintings : []),
    ];
}

function auditLedger(ledger, options = {}) {
    const enforceOfficialCounts = Boolean(options.enforceOfficialCounts);
    const errors = [];

    if (!isPlainObject(ledger)) {
        return { ok: false, errors: ["Ledger root must be a JSON object."], stats: null };
    }
    if (ledger.schemaVersion !== 1) {
        errors.push(`Expected schemaVersion === 1, got ${JSON.stringify(ledger.schemaVersion)}.`);
    }
    if (ledger.dolVersion !== "0.5.13.8") {
        errors.push(`Expected dolVersion === "0.5.13.8", got ${JSON.stringify(ledger.dolVersion)}.`);
    }
    if (typeof ledger.dolCommit !== "string" || !/^[0-9a-f]{40}$/.test(ledger.dolCommit)) {
        errors.push(`Invalid dolCommit SHA: ${JSON.stringify(ledger.dolCommit)}.`);
    }

    // Validate canonical 13 domains table
    const domainSet = new Set(CANONICAL_DOMAIN_IDS);
    if (!Array.isArray(ledger.domains) || ledger.domains.length !== CANONICAL_DOMAIN_IDS.length) {
        errors.push(`domains must list all ${CANONICAL_DOMAIN_IDS.length} canonical domains.`);
    } else {
        const listed = ledger.domains.map(d => d && d.id);
        for (const id of CANONICAL_DOMAIN_IDS) {
            if (!listed.includes(id)) errors.push(`domains missing canonical domainId ${id}.`);
        }
    }

    // Validate required 5 source sections exist
    const s = ledger.sources;
    if (!isPlainObject(s)) {
        return { ok: false, errors: [...errors, "Missing ledger.sources object."], stats: null };
    }
    const requiredArrays = [
        ["game_files", "directories", s.game_files?.directories],
        ["game_files", "files", s.game_files?.files],
        ["journal_and_quests", "journalSections", s.journal_and_quests?.journalSections],
        ["journal_and_quests", "questReminders", s.journal_and_quests?.questReminders],
        ["debug_and_cheats", "debugMenuEntries", s.debug_and_cheats?.debugMenuEntries],
        ["debug_and_cheats", "cheatSections", s.debug_and_cheats?.cheatSections],
        ["feats", "items", s.feats?.items],
        ["characters_and_antiques", "characters", s.characters_and_antiques?.characters],
        ["characters_and_antiques", "antiques", s.characters_and_antiques?.antiques],
        ["characters_and_antiques", "paintings", s.characters_and_antiques?.paintings],
    ];
    for (const [srcKey, subKey, arr] of requiredArrays) {
        if (!Array.isArray(arr)) {
            errors.push(`Missing array ledger.sources.${srcKey}.${subKey}.`);
        }
    }

    const allItems = collectLedgerItems(ledger);
    const seenIds = new Set();
    const excludeCatSet = new Set(ALLOWED_EXCLUDE_CATEGORIES);
    const kindSet = new Set(ALLOWED_PRESET_KINDS);

    let mappedCount = 0;
    let excludedCount = 0;
    let unregisteredCount = 0;
    const domainCounts = Object.fromEntries(CANONICAL_DOMAIN_IDS.map(id => [id, 0]));

    for (const item of allItems) {
        if (!isPlainObject(item)) {
            errors.push("Encountered non-object item in ledger sources.");
            unregisteredCount++;
            continue;
        }
        const aid = item.assetId;
        if (typeof aid !== "string" || aid.trim().length === 0) {
            errors.push(`Item missing non-empty assetId: ${JSON.stringify(item).slice(0, 120)}`);
            unregisteredCount++;
            continue;
        }
        if (seenIds.has(aid)) {
            errors.push(`Duplicate assetId across 5 sources: ${aid}`);
        } else {
            seenIds.add(aid);
        }

        if (item.status === "mapped") {
            mappedCount++;
            if (!domainSet.has(item.domainId)) {
                errors.push(`${aid}: invalid domainId ${JSON.stringify(item.domainId)}.`);
            } else {
                domainCounts[item.domainId]++;
            }
            if (item.secondaryDomainIds !== undefined) {
                if (!Array.isArray(item.secondaryDomainIds)) {
                    errors.push(`${aid}: secondaryDomainIds must be an array.`);
                } else {
                    for (const sec of item.secondaryDomainIds) {
                        if (!domainSet.has(sec)) {
                            errors.push(`${aid}: invalid secondaryDomainId ${JSON.stringify(sec)}.`);
                        } else if (sec === item.domainId) {
                            errors.push(`${aid}: secondaryDomainIds duplicates primary domainId ${sec}.`);
                        }
                    }
                }
            }
            const contract = item.presetContract;
            if (!isPlainObject(contract)) {
                errors.push(`${aid}: mapped item missing presetContract object.`);
            } else {
                if (!Array.isArray(contract.kinds) || contract.kinds.length === 0) {
                    errors.push(`${aid}: presetContract.kinds must be a non-empty array.`);
                } else {
                    for (const k of contract.kinds) {
                        if (!kindSet.has(k)) {
                            errors.push(`${aid}: invalid presetContract kind ${JSON.stringify(k)}.`);
                        }
                    }
                }
                if (typeof contract.summary !== "string" || contract.summary.trim().length < 4) {
                    errors.push(`${aid}: presetContract.summary must be a descriptive string.`);
                }
            }
        } else if (item.status === "excluded") {
            excludedCount++;
            if (item.domainId !== null) {
                errors.push(`${aid}: excluded item must have domainId === null.`);
            }
            if (!excludeCatSet.has(item.excludeCategory)) {
                errors.push(`${aid}: invalid excludeCategory ${JSON.stringify(item.excludeCategory)}.`);
            }
            if (typeof item.excludeReason !== "string" || item.excludeReason.trim().length < 8) {
                errors.push(`${aid}: excluded item must have a descriptive excludeReason (>= 8 chars).`);
            }

            // Strict zero-gameplay-leakage guardrails
            if (item.source === "game_files") {
                const rel = String(item.path || "");
                if (rel.startsWith("overworld-") && !ALLOWED_OVERWORLD_EXCLUSIONS.has(rel)) {
                    errors.push(`${aid}: playable overworld asset "${rel}" cannot be excluded (only overworld-town/scav-residential is an official empty stub).`);
                }
                for (const prefix of PROTECTED_SPECIAL_PREFIXES) {
                    if (rel === prefix || rel.startsWith(prefix + "/")) {
                        errors.push(`${aid}: playable special gameplay asset "${rel}" cannot be excluded.`);
                    }
                }
            } else if (item.source === "characters_and_antiques") {
                errors.push(`${aid}: characters_and_antiques assets cannot be excluded.`);
            } else if (item.source === "journal_and_quests") {
                errors.push(`${aid}: journal_and_quests assets cannot be excluded.`);
            } else if (item.source === "feats") {
                if (item.excludeCategory !== "empty_stub" || item.active !== false) {
                    errors.push(`${aid}: only inactive upstream commented-out feat stubs (empty_stub) may be excluded in feats.`);
                }
            }
        } else {
            unregisteredCount++;
            errors.push(`${aid}: unregistered or invalid status ${JSON.stringify(item.status)}.`);
        }
    }

    // Every one of the 13 domains must own >= 1 mapped asset
    for (const id of CANONICAL_DOMAIN_IDS) {
        if (domainCounts[id] === 0) {
            errors.push(`Domain ${id} has 0 mapped assets in ledger.`);
        }
    }

    // Verify summary matches actual computed counts
    const sum = ledger.summary;
    if (!isPlainObject(sum)) {
        errors.push("Missing ledger.summary object.");
    } else {
        if (sum.totalItems !== allItems.length) {
            errors.push(`summary.totalItems (${sum.totalItems}) !== actual item count (${allItems.length}).`);
        }
        if (sum.mappedItems !== mappedCount) {
            errors.push(`summary.mappedItems (${sum.mappedItems}) !== actual mapped count (${mappedCount}).`);
        }
        if (sum.excludedItems !== excludedCount) {
            errors.push(`summary.excludedItems (${sum.excludedItems}) !== actual excluded count (${excludedCount}).`);
        }
        if (sum.unregisteredItems !== 0 || unregisteredCount !== 0) {
            errors.push(`Unregistered items must be 0 (summary=${sum.unregisteredItems}, actual=${unregisteredCount}).`);
        }
        if (isPlainObject(sum.byDomain)) {
            for (const id of CANONICAL_DOMAIN_IDS) {
                const declared = sum.byDomain[id]?.total;
                if (declared !== domainCounts[id]) {
                    errors.push(`summary.byDomain.${id}.total (${declared}) !== actual (${domainCounts[id]}).`);
                }
            }
        } else {
            errors.push("Missing summary.byDomain.");
        }
    }

    // Optional strict official DoL 0.5.13.8 ground-truth source totals check
    if (enforceOfficialCounts && isPlainObject(s)) {
        const dirs = s.game_files?.directories || [];
        const files = s.game_files?.files || [];
        const jSecs = s.journal_and_quests?.journalSections || [];
        const qRems = s.journal_and_quests?.questReminders || [];
        const dbg = s.debug_and_cheats?.debugMenuEntries || [];
        const cheats = s.debug_and_cheats?.cheatSections || [];
        const feats = s.feats?.items || [];
        const chars = s.characters_and_antiques?.characters || [];
        const ants = s.characters_and_antiques?.antiques || [];
        const paints = s.characters_and_antiques?.paintings || [];

        const checkEq = (label, actual, expected) => {
            if (actual !== expected) {
                errors.push(`Official DoL 0.5.13.8 count mismatch for ${label}: expected ${expected}, got ${actual}.`);
            }
        };

        checkEq("game_files.directories", dirs.length, OFFICIAL_COUNTS_0_5_13_8.gameDirectories);
        checkEq("game_files.files", files.length, OFFICIAL_COUNTS_0_5_13_8.gameFiles);
        checkEq("journalSections.total", jSecs.length, OFFICIAL_COUNTS_0_5_13_8.journalSections);
        checkEq("journalSections.coreCount", jSecs.filter(x => x.sectionGroup === "core").length, OFFICIAL_COUNTS_0_5_13_8.journalCoreSections);
        checkEq("questReminders.total", qRems.length, OFFICIAL_COUNTS_0_5_13_8.questReminders);
        checkEq("questReminders.timedCount", qRems.filter(x => !x.isFallback).length, OFFICIAL_COUNTS_0_5_13_8.questTimedReminders);
        checkEq("debugMenuEntries.total", dbg.length, OFFICIAL_COUNTS_0_5_13_8.debugMenuEntries);
        checkEq("cheatSections.regionalReputationsCount", cheats.filter(x => x.isRegionalReputation).length, OFFICIAL_COUNTS_0_5_13_8.cheatRegionalReputations);
        checkEq("feats.total", feats.length, OFFICIAL_COUNTS_0_5_13_8.featsTotal);
        checkEq("feats.activeCount", feats.filter(x => x.active).length, OFFICIAL_COUNTS_0_5_13_8.featsActive);
        checkEq("feats.commentedOutStubCount", feats.filter(x => !x.active).length, OFFICIAL_COUNTS_0_5_13_8.featsCommentedOutStubs);
        checkEq("characters.total", chars.length, OFFICIAL_COUNTS_0_5_13_8.charactersTotal);
        checkEq("characters.namedCount", chars.filter(x => x.characterType === "named").length, OFFICIAL_COUNTS_0_5_13_8.charactersNamed);
        checkEq("characters.persistentCount", chars.filter(x => x.characterType === "persistent").length, OFFICIAL_COUNTS_0_5_13_8.charactersPersistent);
        checkEq("antiques.total", ants.length, OFFICIAL_COUNTS_0_5_13_8.antiquesTotal);
        checkEq("paintings.total", paints.length, OFFICIAL_COUNTS_0_5_13_8.paintingsTotal);
    }

    return {
        ok: errors.length === 0,
        errors,
        stats: {
            totalItems: allItems.length,
            mappedItems: mappedCount,
            excludedItems: excludedCount,
            unregisteredItems: unregisteredCount,
            domainCounts,
        },
    };
}

function loadPresetModuleFresh(presetPath) {
    const resolved = require.resolve(path.resolve(presetPath));
    delete require.cache[resolved];
    return require(resolved);
}

function auditDomain(ledger, domainId, options = {}) {
    const domainsDir = options.domainsDir || DEFAULT_DOMAINS_DIR;
    const scriptsDir = options.scriptsDir || DEFAULT_SCRIPTS_DIR;
    const skipLedgerAudit = Boolean(options.skipLedgerAudit);
    const errors = [];
    const uncoveredAssetIds = [];
    const danglingPresetIds = [];
    const exportedPresetIds = [];

    if (!CANONICAL_DOMAIN_IDS.includes(domainId)) {
        return {
            ok: false,
            domainId,
            errors: [`Invalid domainId "${domainId}". Expected one of: ${CANONICAL_DOMAIN_IDS.join(", ")}.`],
            uncoveredAssetIds,
            danglingPresetIds,
            exportedPresetIds,
        };
    }

    if (!skipLedgerAudit) {
        const ledgerRes = auditLedger(ledger, { enforceOfficialCounts: Boolean(options.enforceOfficialCounts) });
        if (!ledgerRes.ok) {
            return {
                ok: false,
                domainId,
                errors: ledgerRes.errors.map(e => `[ledger] ${e}`),
                uncoveredAssetIds,
                danglingPresetIds,
                exportedPresetIds,
            };
        }
    }

    const domainFile = path.join(domainsDir, `${domainId}.json`);
    const presetFile = path.join(scriptsDir, `CE_YanlingPresets_${domainId}.js`);

    if (!fs.existsSync(domainFile)) {
        errors.push(`[${domainId}] Missing domain binding file: ${domainFile}`);
    }
    if (!fs.existsSync(presetFile)) {
        errors.push(`[${domainId}] Missing preset module file: ${presetFile}`);
    }
    if (errors.length > 0) {
        return { ok: false, domainId, errors, uncoveredAssetIds, danglingPresetIds, exportedPresetIds };
    }

    // Load and validate domain binding JSON
    let bindingDoc;
    try {
        bindingDoc = JSON.parse(fs.readFileSync(domainFile, "utf8"));
    } catch (err) {
        errors.push(`[${domainId}] Failed to parse ${domainFile}: ${err.message}`);
        return { ok: false, domainId, errors, uncoveredAssetIds, danglingPresetIds, exportedPresetIds };
    }

    if (!isPlainObject(bindingDoc) || bindingDoc.schemaVersion !== 1 || bindingDoc.domainId !== domainId) {
        errors.push(`[${domainId}] Binding file must have schemaVersion === 1 and domainId === "${domainId}".`);
    }
    if (!isPlainObject(bindingDoc.bindings)) {
        errors.push(`[${domainId}] Binding file missing "bindings" object.`);
        return { ok: false, domainId, errors, uncoveredAssetIds, danglingPresetIds, exportedPresetIds };
    }

    // Load and validate preset module JS
    let presetMod;
    try {
        presetMod = loadPresetModuleFresh(presetFile);
    } catch (err) {
        errors.push(`[${domainId}] Failed to load preset module ${presetFile}: ${err.message}`);
        return { ok: false, domainId, errors, uncoveredAssetIds, danglingPresetIds, exportedPresetIds };
    }

    if (!isPlainObject(presetMod) || presetMod.domainId !== domainId || !Array.isArray(presetMod.presets)) {
        errors.push(`[${domainId}] Preset module ${presetFile} must export { domainId: "${domainId}", presets: [...] }.`);
        return { ok: false, domainId, errors, uncoveredAssetIds, danglingPresetIds, exportedPresetIds };
    }

    const presetById = new Map();
    const implementedKinds = new Set();
    const kindSet = new Set(ALLOWED_PRESET_KINDS);

    for (const preset of presetMod.presets) {
        if (!isPlainObject(preset) || typeof preset.id !== "string" || !preset.id.trim()) {
            errors.push(`[${domainId}] Preset entry missing non-empty id.`);
            continue;
        }
        if (presetById.has(preset.id)) {
            errors.push(`[${domainId}] Duplicate preset id "${preset.id}" inside ${presetFile}.`);
            continue;
        }
        if (!kindSet.has(preset.kind)) {
            errors.push(`[${domainId}] Preset "${preset.id}" has invalid kind ${JSON.stringify(preset.kind)}.`);
        } else {
            implementedKinds.add(preset.kind);
        }
        presetById.set(preset.id, preset);
        exportedPresetIds.push(preset.id);
    }

    // Collect all non-excluded ledger items owned by domainId
    const ownedItems = collectLedgerItems(ledger).filter(
        item => item.status === "mapped" && item.domainId === domainId
    );
    const ownedById = new Map(ownedItems.map(item => [item.assetId, item]));
    const requiredDomainKinds = new Set();
    for (const item of ownedItems) {
        for (const k of item.presetContract?.kinds || []) {
            requiredDomainKinds.add(k);
        }
    }

    // 1. Check 100% coverage of owned ledger assets
    for (const item of ownedItems) {
        const binding = bindingDoc.bindings[item.assetId];
        if (!binding) {
            uncoveredAssetIds.push(item.assetId);
            errors.push(`[${domainId}] Uncovered ledger assetId: ${item.assetId}`);
            continue;
        }
        const presetIds = Array.isArray(binding) ? binding : binding.presetIds;
        if (!Array.isArray(presetIds) || presetIds.length === 0) {
            uncoveredAssetIds.push(item.assetId);
            errors.push(`[${domainId}] Asset ${item.assetId} has empty presetIds binding.`);
            continue;
        }
        for (const pid of presetIds) {
            if (typeof pid !== "string" || !presetById.has(pid)) {
                if (!danglingPresetIds.includes(String(pid))) danglingPresetIds.push(String(pid));
                errors.push(`[${domainId}] Asset ${item.assetId} references dangling preset ID "${pid}" not exported by ${presetFile}.`);
            }
        }
    }

    // 2. Reject unknown, excluded, or foreign-domain asset IDs in bindings
    for (const boundAssetId of Object.keys(bindingDoc.bindings)) {
        if (!ownedById.has(boundAssetId)) {
            errors.push(`[${domainId}] Binding references unknown or non-owned assetId "${boundAssetId}".`);
        }
    }

    // 3. Verify every preset kind requested by the domain's ledger contract is implemented
    for (const reqKind of requiredDomainKinds) {
        if (!implementedKinds.has(reqKind)) {
            errors.push(`[${domainId}] Domain ledger contracts require at least one "${reqKind}" preset in ${presetFile}.`);
        }
    }

    return {
        ok: errors.length === 0,
        domainId,
        ownedAssetCount: ownedItems.length,
        boundPresetCount: presetById.size,
        uncoveredAssetIds,
        danglingPresetIds,
        exportedPresetIds,
        errors,
    };
}

function auditStrict(ledger, options = {}) {
    const ledgerRes = auditLedger(ledger, { enforceOfficialCounts: Boolean(options.enforceOfficialCounts) });
    const errors = [...ledgerRes.errors];
    const domainResults = {};
    const globalPresetOwner = new Map();

    for (const domainId of CANONICAL_DOMAIN_IDS) {
        const res = auditDomain(ledger, domainId, {
            domainsDir: options.domainsDir,
            scriptsDir: options.scriptsDir,
            skipLedgerAudit: true,
        });
        domainResults[domainId] = res;
        for (const err of res.errors) errors.push(err);
        for (const pid of res.exportedPresetIds) {
            if (globalPresetOwner.has(pid)) {
                errors.push(`Duplicate preset ID across domains: "${pid}" exported by both ${globalPresetOwner.get(pid)} and ${domainId}.`);
            } else {
                globalPresetOwner.set(pid, domainId);
            }
        }
    }

    return {
        ok: errors.length === 0,
        domainsChecked: CANONICAL_DOMAIN_IDS.length,
        totalUniquePresets: globalPresetOwner.size,
        domainResults,
        errors,
    };
}

function parseArgs(argv) {
    const opts = {
        mode: "ledger-only",
        domainId: null,
        ledgerPath: DEFAULT_LEDGER_PATH,
        domainsDir: DEFAULT_DOMAINS_DIR,
        scriptsDir: DEFAULT_SCRIPTS_DIR,
        enforceOfficialCounts: true,
    };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--ledger-only") {
            opts.mode = "ledger-only";
        } else if (arg === "--strict") {
            opts.mode = "strict";
        } else if (arg === "--domain") {
            opts.mode = "domain";
            opts.domainId = argv[++i];
        } else if (arg === "--ledger") {
            opts.ledgerPath = path.resolve(argv[++i]);
        } else if (arg === "--domains-dir") {
            opts.domainsDir = path.resolve(argv[++i]);
        } else if (arg === "--scripts-dir") {
            opts.scriptsDir = path.resolve(argv[++i]);
        } else if (arg === "--no-official-counts") {
            opts.enforceOfficialCounts = false;
        } else {
            throw new Error(`Unknown argument: ${arg}`);
        }
    }
    return opts;
}

function main(argv = process.argv.slice(2)) {
    let opts;
    try {
        opts = parseArgs(argv);
    } catch (err) {
        console.error(`ERROR: ${err.message}`);
        return 2;
    }

    let ledger;
    try {
        ledger = JSON.parse(fs.readFileSync(opts.ledgerPath, "utf8"));
    } catch (err) {
        console.error(`ERROR: Failed to read ledger at ${opts.ledgerPath}: ${err.message}`);
        return 1;
    }

    if (opts.mode === "ledger-only") {
        const res = auditLedger(ledger, { enforceOfficialCounts: opts.enforceOfficialCounts });
        if (!res.ok) {
            console.error(`FAIL [ledger-only]: ${res.errors.length} error(s):`);
            for (const err of res.errors) console.error(`  - ${err}`);
            return 1;
        }
        console.log(
            `PASS [ledger-only]: ${opts.ledgerPath} verified — ` +
                `${res.stats.totalItems} items (${res.stats.mappedItems} mapped, ${res.stats.excludedItems} excluded, 0 unregistered)`
        );
        return 0;
    }

    if (opts.mode === "domain") {
        const res = auditDomain(ledger, opts.domainId, {
            domainsDir: opts.domainsDir,
            scriptsDir: opts.scriptsDir,
            enforceOfficialCounts: opts.enforceOfficialCounts,
        });
        if (!res.ok) {
            console.error(`FAIL [domain ${opts.domainId}]: ${res.errors.length} error(s):`);
            for (const err of res.errors.slice(0, 50)) console.error(`  - ${err}`);
            if (res.errors.length > 50) console.error(`  ... and ${res.errors.length - 50} more`);
            return 1;
        }
        console.log(
            `PASS [domain ${opts.domainId}]: 100% coverage (${res.ownedAssetCount} assets -> ${res.boundPresetCount} presets)`
        );
        return 0;
    }

    if (opts.mode === "strict") {
        const res = auditStrict(ledger, {
            domainsDir: opts.domainsDir,
            scriptsDir: opts.scriptsDir,
            enforceOfficialCounts: opts.enforceOfficialCounts,
        });
        if (!res.ok) {
            console.error(`FAIL [strict 100%]: ${res.errors.length} error(s) across 13 domains:`);
            for (const err of res.errors.slice(0, 50)) console.error(`  - ${err}`);
            if (res.errors.length > 50) console.error(`  ... and ${res.errors.length - 50} more`);
            return 1;
        }
        console.log(
            `PASS [strict 100%]: all ${res.domainsChecked} domains covered (0 uncovered assets, ${res.totalUniquePresets} unique presets)`
        );
        return 0;
    }

    return 2;
}

module.exports = {
    CANONICAL_DOMAIN_IDS,
    ALLOWED_EXCLUDE_CATEGORIES,
    ALLOWED_PRESET_KINDS,
    OFFICIAL_COUNTS_0_5_13_8,
    collectLedgerItems,
    auditLedger,
    auditDomain,
    auditStrict,
    parseArgs,
    main,
};

if (require.main === module) {
    process.exitCode = main();
}
