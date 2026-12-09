'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');
const DOL_GAME_ROOT = '/Users/chen/.gemini/antigravity/brain/19826756-1b7e-439b-bf38-1ad9564b5360/scratch/dol-0.5.13.8/game';
const PRESET_SCRIPT_REL = 'scripts/CE_YanlingPresets_D03.js';
const DOMAIN_JSON_REL = 'data/yanling/0.5.13.8/domains/D03.json';

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function loadDoLPassages() {
  if (!fs.existsSync(DOL_GAME_ROOT)) return null;
  const passages = new Set();
  const stack = [DOL_GAME_ROOT];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.endsWith('.twee')) {
        const text = fs.readFileSync(full, 'utf8');
        const re = /^::\s*([^\r\n\[]+?)(?:\s*\[[^\r\n]*\])?\s*$/gm;
        let match;
        while ((match = re.exec(text)) !== null) {
          passages.add(match[1].trim());
        }
      }
    }
  }
  return passages;
}

function makeClothingItem(slot, overrides = {}) {
  return Object.assign(
    {
      name: `${slot} default`,
      variable: `${slot}_default`,
      type: ['normal'],
      integrity: 100,
      integrity_max: 100,
      cursed: 0,
      colour: 'white',
    },
    overrides,
  );
}

function makeWardrobeSlot(name, unlocked = false, space = 20) {
  return {
    name,
    unlocked,
    shopSend: false,
    transfer: false,
    space,
    upper: [],
    lower: [],
  };
}

function createD03Host(storyPassagesSet, catalogApi) {
  const playedPassages = [];
  const launchedEvents = [];
  let portableWardrobeOpened = 0;
  let sandboxActive = false;

  const namedNpcs = ['Gwylan', 'Sydney', 'Robin', 'Alex', 'Eden', 'Kylar', 'Sirris'];
  const npcList = namedNpcs.map(name => ({
    nam: name,
    init: 0,
    love: 15,
    lust: 5,
    dom: 0,
    rage: 0,
    trust: 10,
    sextoys: {},
  }));
  const cNpc = {};
  for (const npc of npcList) cNpc[npc.nam] = npc;

  const bodyparts = [
    'forehead',
    'left_cheek',
    'right_cheek',
    'left_shoulder',
    'right_shoulder',
    'breasts',
    'back',
    'left_bottom',
    'right_bottom',
    'pubic',
    'left_thigh',
    'right_thigh',
  ];
  const skinObj = {};
  for (const part of bodyparts) {
    skinObj[part] = part === 'forehead' ? { writing: 'Test ink', type: 'text', pen: 'marker', special: 'none' } : {};
  }

  const baseVars = {
    timeStamp: 1725184800, // 2024-09-01 10:00 UTC
    location: 'home',
    outside: 0,
    combat: 0,
    enemyno: 0,
    beauty: 5500,
    allure: 1800,
    physique: 6000,
    physiquesize: 12000,
    bodysize: 2,
    money: 50000,
    overupperwet: 120,
    overlowerwet: 110,
    overupperwetstage: 2,
    overlowerwetstage: 2,
    upperwet: 140,
    lowerwet: 130,
    underupperwet: 90,
    underlowerwet: 80,
    upperwetstage: 2,
    lowerwetstage: 2,
    underupperwetstage: 1,
    underlowerwetstage: 1,
    worn: {
      over_head: makeClothingItem('over_head', { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 }),
      over_upper: makeClothingItem('over_upper', { integrity: 60, integrity_max: 120 }),
      over_lower: makeClothingItem('over_lower', { integrity: 65, integrity_max: 120 }),
      head: makeClothingItem('head', { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 }),
      face: makeClothingItem('face', { name: 'blindfold', variable: 'blindfold', type: ['blindfold'], integrity: 80, integrity_max: 100, cursed: 1 }),
      neck: makeClothingItem('neck', { name: 'collar', variable: 'collar', type: ['fetish'], integrity: 100, integrity_max: 100, cursed: 1 }),
      upper: makeClothingItem('upper', { name: 'school shirt', variable: 'schoolshirt', type: ['school'], integrity: 40, integrity_max: 100 }),
      lower: makeClothingItem('lower', { name: 'school shorts', variable: 'schoolshorts', type: ['school'], integrity: 45, integrity_max: 100 }),
      under_upper: makeClothingItem('under_upper', { name: 'plain bra', variable: 'plainbra', type: ['normal'], integrity: 50, integrity_max: 100 }),
      under_lower: makeClothingItem('under_lower', { name: 'plain panties', variable: 'plainpanties', type: ['normal'], integrity: 55, integrity_max: 100 }),
      hands: makeClothingItem('hands', { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 }),
      legs: makeClothingItem('legs', { name: 'socks', variable: 'socks', type: ['normal'], integrity: 70, integrity_max: 100 }),
      feet: makeClothingItem('feet', { name: 'ankle cuffs', variable: 'anklecuffs', type: ['shackle'], integrity: 100, integrity_max: 100, cursed: 1 }),
      genitals: makeClothingItem('genitals', { name: 'chastity belt', variable: 'chastitybelt', type: ['chastity', 'hidden_in_clothing'], integrity: 200, integrity_max: 200, cursed: 1 }),
      handheld: makeClothingItem('handheld', { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0 }),
    },
    wardrobe: { space: 20, upper: [], lower: [] },
    wardrobes: {
      shopReturn: 'wardrobe',
      wardrobe: { unlocked: true, shopSend: true, transfer: true, name: 'Orphanage' },
      changingRoom: makeWardrobeSlot('Beach changing room', true),
      edensCabin: makeWardrobeSlot("Eden's Cabin", false, 10),
      asylum: makeWardrobeSlot('Asylum', false),
      alexFarm: makeWardrobeSlot("Alex's Farm", false),
      stripClub: makeWardrobeSlot('Strip Club', false),
      brothel: makeWardrobeSlot('Brothel', false),
      schoolBoys: makeWardrobeSlot('School Boys', false),
      schoolGirls: makeWardrobeSlot('School Girls', false),
      prison: makeWardrobeSlot('Prison locker', false),
      avery_mansion: makeWardrobeSlot('Mansion Wardrobe', false, 80),
    },
    clothingrebuy: 0,
    cheatClothes: false,
    clothingShop: { ban: 5, banExtension: true, spotted: true, stolenClothes: 3, totalStolenClothes: 3, banCount: 2, rng: 100 },
    adultShop: { ban: 3, banExtension: true, spotted: true, stolenClothes: 2, totalStolenClothes: 2, banCount: 1, rng: 200 },
    upperschoolswimsuitno: 0,
    lowerschoolswimsuitno: 0,
    schoolswimshortsno: 0,
    specialClothes: [{ name: 'witch dress', unlocked: 0 }],
    specialClothesEffects: {
      bimbo: { progress: 0, total: 0, message: 0 },
      pimp: { progress: 0, total: 0, message: 0 },
    },
    forest_shop_intro: 0,
    gwylanSeen: [],
    portalPanties: {
      toPass: 10,
      totalPassed: 60,
      cooldown: 360,
      state: { mouth: null, anus: null, vagina: null },
      ownPenisOrgasms: { mouth: 0, anus: 0, vagina: 0 },
      portalPenisOrgasms: { mouth: 0, anus: 0, vagina: 0 },
      message: { started: [], continued: [], disappeared: [], finished: [] },
    },
    furniture: {
      bedroom: {
        bed: { id: 'bed' },
        wardrobe: { id: 'wardrobe' },
        desk: { id: 'desk' },
        chair: { id: 'chair' },
      },
    },
    furnitureLog: ['bed', 'wardrobe'],
    adultshopprogress: 4,
    adultshopcontribution: 1,
    adultshopgrandopening: false,
    adultshopunlocked: false,
    adultshopintro: 0,
    adultshopclerk: 0,
    adultshophelped: 1,
    player: {
      breastsize: 2,
      bottomsize: 2,
      penissize: 1,
      gender: 'a',
      gender_body: 'a',
      gender_posture: 'n',
      bodyshape: 'classic',
      inventory: {
        sextoys: {
          lube: [{ index: 8, name: 'lube', namecap: 'Lube', colour: 'pink', worn: false, type: ['lube'], size: 3, carried: true, state: 'removed', state_base: 'worn', uses: 2 }],
        },
      },
      skin: {
        color: 'light',
        layers: [],
        sunscreen: { usesLeft: 1, autoApply: true },
        tanningBonus: 0,
        faceFreckles: true,
        bodyFreckles: 'upper',
      },
    },
    ballssize: 1,
    facestyle: 'default',
    facevariant: 'default',
    dontHide: true,
    mouthsensitivity: 1,
    breastsensitivity: 1,
    genitalsensitivity: 1,
    bottomsensitivity: 1,
    insecurity_penis_small: 350,
    insecurity_penis_big: 250,
    insecurity_breasts_small: 400,
    insecurity_breasts_big: 150,
    insecurity_pregnancy: 300,
    hairlength: 120,
    fringelength: 80,
    naturalhaircolour: 'brown',
    haircolour: 'brown',
    hairfringecolour: 'brown',
    hairColourStyle: 'simple',
    hairFringeColourStyle: 'simple',
    leftEyeColour: 'blue',
    rightEyeColour: 'blue',
    makeup: {
      lipstick: 0,
      eyeshadow: 0,
      blusher: 0,
      mascara: 0,
      mascara_running: 2,
      eyelenses: { left: 0, right: 0 },
    },
    pblevel: 6,
    pbgrowth: 12,
    pblevelballs: 4,
    pbgrowthballs: 8,
    pbstrip: 1,
    options: { tanLines: false },
    settings: { tanningDifficulty: 2 },
    skin: skinObj,
    leftarm: 'bound',
    rightarm: 'bound',
    leftboundcarry: 1,
    rightboundcarry: 1,
    leftleg: 0,
    rightleg: 0,
    feetuse: 0,
    head: 0,
    NPCName: npcList,
    NPCNameList: namedNpcs.slice(),
  };

  const host = createFakeHost({
    V: baseVars,
    passage: 'Bedroom',
  });

  host.C = { npc: cNpc };
  host.Weather = { name: 'overcast', bloodMoon: false };
  host.Time = {
    hour: 10,
    minute: 0,
    weekDay: 2,
    setTime(h, m) {
      this.hour = h;
      this.minute = m;
      const dayStart = Math.floor(host.State.variables.timeStamp / 86400) * 86400;
      host.State.variables.timeStamp = dayStart + h * 3600 + m * 60;
    },
    set(ts) {
      host.State.variables.timeStamp = ts;
    },
  };
  host.Story = {
    has(name) {
      if (storyPassagesSet) return storyPassagesSet.has(name);
      return typeof name === 'string' && name.trim().length > 0;
    },
  };
  host.Engine = {
    play(passage) {
      playedPassages.push(passage);
      host.State.variables.passage = passage;
    },
  };
  host.setup.clothes = {
    genitals: [
      {
        name: 'naked',
        variable: 'naked',
        type: ['naked'],
        integrity: 0,
        integrity_max: 0,
        cursed: 0,
      },
    ],
  };
  host.setup.CEPortableWardrobe = {
    open() {
      portableWardrobeOpened += 1;
    },
  };
  host.setup.CEStoryCatalog = catalogApi;
  host.setup.CEStoryRecipeRunner = {
    launch(entry, opts) {
      launchedEvents.push({ eventId: entry.eventId, mode: opts?.mode || 'live' });
      return {
        ok: true,
        targetPassage: entry?.trigger?.passage || entry?.trigger?.poolPassage || entry.eventId,
      };
    },
  };
  host.setup.CEStorySandbox = {
    isActive() {
      return sandboxActive;
    },
  };

  return {
    host,
    playedPassages,
    launchedEvents,
    getPortableWardrobeOpened: () => portableWardrobeOpened,
    setSandboxActive: flag => {
      sandboxActive = Boolean(flag);
    },
  };
}

function assertWornSchemasIntact(V, contextLabel) {
  assert.ok(V && V.worn && typeof V.worn === 'object', `${contextLabel}: V.worn must remain an object`);
  for (const [slot, item] of Object.entries(V.worn)) {
    assert.ok(item && typeof item === 'object' && !Array.isArray(item), `${contextLabel}: V.worn.${slot} must remain an object`);
    assert.equal(typeof item.name, 'string', `${contextLabel}: V.worn.${slot}.name must be a string`);
    assert.ok(Array.isArray(item.type), `${contextLabel}: V.worn.${slot}.type must be an array`);
    assert.equal(typeof item.integrity, 'number', `${contextLabel}: V.worn.${slot}.integrity must be a number`);
  }
}

test('5-source static auditor passes 100% for domain D03 (0 uncovered, 0 dangling, 0 foreign)', () => {
  const auditor = loadModule('tools/audit_yanling_5source.js');
  const ledger = readJson('data/yanling/0.5.13.8/audit-5source-ledger.json');
  const res = auditor.auditDomain(ledger, 'D03');
  assert.equal(res.ok, true, `auditDomain(D03) failed:\n${res.errors.join('\n')}`);
  assert.equal(res.ownedAssetCount, 138, 'D03 must bind all 138 mapped ledger assets');
  assert.equal(res.uncoveredAssetIds.length, 0);
  assert.equal(res.danglingPresetIds.length, 0);
  assert.ok(res.boundPresetCount >= 15, `expected rich D03 preset suite, got ${res.boundPresetCount}`);

  const cliOut = execFileSync(process.execPath, [path.join(ROOT, 'tools/audit_yanling_5source.js'), '--domain', 'D03'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(cliOut, /PASS \[domain D03\]/);
});

test('boot.json loads scripts/CE_YanlingPresets_D03.js after CE_YanlingPresets.js and before CE_YanlingUI.js', () => {
  const boot = readJson('boot.json');
  const list = boot.scriptFileList;
  const presetsIdx = list.indexOf('scripts/CE_YanlingPresets.js');
  const d03Idx = list.indexOf(PRESET_SCRIPT_REL);
  const uiIdx = list.indexOf('scripts/CE_YanlingUI.js');

  assert.ok(presetsIdx >= 0, 'boot.json missing scripts/CE_YanlingPresets.js');
  assert.ok(d03Idx >= 0, `boot.json missing ${PRESET_SCRIPT_REL}`);
  assert.ok(uiIdx >= 0, 'boot.json missing scripts/CE_YanlingUI.js');
  assert.ok(d03Idx > presetsIdx, 'CE_YanlingPresets_D03.js must load after CE_YanlingPresets.js');
  assert.ok(d03Idx < uiIdx, 'CE_YanlingPresets_D03.js must load before CE_YanlingUI.js');
});

test('D03 preset module exports valid UMD contract and supports immediate + :storyready browser registration', () => {
  const mod = loadModule(PRESET_SCRIPT_REL);
  assert.equal(mod.domainId, 'D03');
  assert.ok(Array.isArray(mod.presets) && mod.presets.length > 0);

  const seenIds = new Set();
  for (const preset of mod.presets) {
    assert.match(preset.id, /^yl_d03_[a-z0-9_]+$/, `preset id must use yl_d03_ prefix: ${preset.id}`);
    assert.equal(seenIds.has(preset.id), false, `duplicate preset id: ${preset.id}`);
    seenIds.add(preset.id);
    assert.equal(preset.domainId, 'D03', `preset ${preset.id} must declare domainId "D03"`);
    assert.ok(typeof preset.title === 'string' && /[\u4e00-\u9fff]/.test(preset.title), `preset ${preset.id} needs Simplified Chinese title`);
    assert.ok(typeof preset.description === 'string' && preset.description.trim().length >= 8, `preset ${preset.id} needs descriptive description`);
    assert.ok(Array.isArray(preset.tags) && preset.tags.length >= 2, `preset ${preset.id} needs searchable tags`);
  }

  // Test browser UMD immediate mount and deferred :storyready fallback in isolated VM
  const src = fs.readFileSync(path.join(ROOT, PRESET_SCRIPT_REL), 'utf8');

  // 1) Immediate registration when setup.CEYanlingPresets is already present
  let immediateCalls = [];
  const immWin = {
    setup: {
      CEYanlingPresets: {
        registerDomain(domId, list) {
          immediateCalls.push({ domId, count: list.length });
          return { ok: true, registeredCount: list.length };
        },
      },
    },
  };
  immWin.window = immWin;
  vm.runInNewContext(src, immWin);
  assert.equal(immediateCalls.length, 1);
  assert.equal(immediateCalls[0].domId, 'D03');
  assert.equal(immediateCalls[0].count, mod.presets.length);

  // 2) Deferred registration via :storyready.CEYanlingPresets_D03 when setup.CEYanlingPresets mounts later
  const deferredCalls = [];
  const listeners = new Map();
  const defWin = {
    document: {},
    setup: {},
    jQuery() {
      return {
        off(ev) {
          listeners.delete(ev);
          return this;
        },
        on(ev, fn) {
          listeners.set(ev, fn);
          return this;
        },
      };
    },
  };
  defWin.window = defWin;
  vm.runInNewContext(src, defWin);
  assert.equal(deferredCalls.length, 0);
  assert.ok(listeners.has(':storyready.CEYanlingPresets_D03'), 'must bind :storyready.CEYanlingPresets_D03 fallback');
  defWin.setup.CEYanlingPresets = {
    registerDomain(domId, list) {
      deferredCalls.push({ domId, count: list.length });
      return { ok: true, registeredCount: list.length };
    },
  };
  listeners.get(':storyready.CEYanlingPresets_D03')();
  assert.equal(deferredCalls.length, 1);
  assert.equal(deferredCalls[0].domId, 'D03');
  assert.equal(deferredCalls[0].count, mod.presets.length);
  assert.equal(listeners.has(':storyready.CEYanlingPresets_D03'), false, 'must clean up :storyready listener after mount');
});

test('every D03 preset registers, passes CEYanlingSchema, clones to custom Yanling, and yields Chinese summaries', () => {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const storeMod = loadModule('scripts/CE_YanlingStore.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);

  presetsApi.resetToStarters();
  const regRes = presetsApi.registerDomain('D03', d03.presets, { registry });
  assert.equal(regRes.ok, true, `registerDomain failed: ${JSON.stringify(regRes)}`);
  assert.equal(regRes.registeredCount, d03.presets.length);
  assert.equal(regRes.rejected.length, 0);
  assert.equal(regRes.skippedDuplicates.length, 0);

  const storage = createStorage();
  const store = storeMod.createStore({ storage, schema, registry });
  const fakeHost = { setup: { CEYanlingStore: store, CEYanlingSchema: schema, CEYanlingRegistry: registry } };

  const domainList = presetsApi.byDomain('D03');
  assert.equal(domainList.length, d03.presets.length);

  for (const preset of domainList) {
    assert.notEqual(preset.kind, 'code', `preset ${preset.id} must not be code kind`);

    const payload = presetsApi.toYanlingPayload(preset.id);
    assert.ok(payload, `toYanlingPayload failed for ${preset.id}`);
    const validation = schema.validateYanling(payload, registry);
    assert.equal(validation.ok, true, `validateYanling failed for ${preset.id}: ${validation.errors.join('; ')}`);

    if (preset.kind === 'guard') {
      assert.equal(schema.canUseInAutoGuard(validation.item, registry), true, `guard ${preset.id} must pass canUseInAutoGuard`);
      assert.equal(schema.isSceneJump(validation.item, registry), false, `guard ${preset.id} must not contain scene-jump steps`);
    }

    const summary = presetsApi.summarizePreset(preset, { schema, registry });
    assert.ok(typeof summary === 'string' && summary.trim().length > 0, `preset ${preset.id} summary must be non-empty`);
    assert.match(summary, /[\u4e00-\u9fff]/, `preset ${preset.id} summary must be Chinese: ${summary}`);

    const cloned = presetsApi.cloneToCustomYanling(preset.id, { host: fakeHost, store });
    assert.equal(cloned.ok, true, `cloneToCustomYanling failed for ${preset.id}: ${JSON.stringify(cloned.errors)}`);
    assert.equal(cloned.item.sourcePresetId, preset.id);
    assert.equal(cloned.item.kind, preset.kind);
  }
});

test('every D03 action preset executes cleanly in fake host, preserves $worn schemas, and instant actions Undo cleanly', () => {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const runtimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const dolPassages = loadDoLPassages();

  presetsApi.resetToStarters();
  presetsApi.registerDomain('D03', d03.presets, { registry });
  const actions = presetsApi.byDomain('D03').filter(p => p.kind === 'action');
  assert.ok(actions.length >= 20, 'expected comprehensive D03 action presets');

  for (const preset of actions) {
    const env = createD03Host(dolPassages, catalogApi);
    const runtime = runtimeMod.createRuntime({ host: env.host, registry, schema });
    const V = env.host.State.variables;
    const beforeVarsJson = JSON.stringify(V);
    const beforeNpcJson = JSON.stringify(env.host.C.npc);

    const execRes = runtime.executeAction(preset, env.host);
    assert.equal(execRes.ok, true, `action ${preset.id} failed: ${execRes.error || JSON.stringify(execRes)}`);
    assertWornSchemasIntact(V, preset.id);

    if (preset.executionKind === 'instant') {
      assert.equal(env.playedPassages.length, 0, `instant preset ${preset.id} must not jump passages`);
      assert.equal(env.launchedEvents.length, 0, `instant preset ${preset.id} must not launch scene events`);

      if (preset.id === 'yl_d03_wardrobe_open_portable') {
        assert.equal(env.getPortableWardrobeOpened(), 1, 'portable wardrobe preset must call CEPortableWardrobe.open()');
      } else {
        assert.equal(runtime.canUndo(), true, `mutating instant preset ${preset.id} must be Undoable`);
        const afterVarsJson = JSON.stringify(V);
        const afterNpcJson = JSON.stringify(env.host.C.npc);
        assert.ok(
          afterVarsJson !== beforeVarsJson || afterNpcJson !== beforeNpcJson,
          `instant preset ${preset.id} must mutate state`,
        );

        const undoRes = runtime.undoLastAction();
        assert.equal(undoRes.ok, true, `undo failed for ${preset.id}: ${undoRes.error}`);
        assert.equal(JSON.stringify(V), beforeVarsJson, `undo must restore V cleanly for ${preset.id}`);
        assert.equal(JSON.stringify(env.host.C.npc), beforeNpcJson, `undo must restore C.npc cleanly for ${preset.id}`);
      }
    } else {
      assert.equal(preset.executionKind, 'scene-jump');
      assert.ok(
        env.playedPassages.length > 0 || env.launchedEvents.length > 0,
        `scene-jump preset ${preset.id} must jump a passage or launch a Story Catalog event`,
      );
    }
  }
});

test('deep behavioral invariants for key D03 subsystems (portal panties, 136 forest clothes, 22 sextoys, furniture, adult shop, bodywriting, restraints)', () => {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const runtimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const dolPassages = loadDoLPassages();

  presetsApi.resetToStarters();
  presetsApi.registerDomain('D03', d03.presets, { registry });

  const runPreset = (id, env) => {
    const preset = presetsApi.getById(id);
    assert.ok(preset, `missing expected preset ${id}`);
    const runtime = runtimeMod.createRuntime({ host: env.host, registry, schema });
    const res = runtime.executeAction(preset, env.host);
    assert.equal(res.ok, true, `${id} failed: ${res.error}`);
    return { res, runtime, V: env.host.State.variables };
  };

  // 1) Portal Panties activate + clear preserve $worn.under_lower intact
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_portal_panties_activate', env);
    assert.equal(V.worn.under_lower.name, 'plain panties');
    assert.ok(V.worn.under_lower.type.includes('Portal'));
    assert.equal(V.portalPanties.cooldown, 0);
    assert.deepEqual(V.portalPanties.state, { mouth: null, anus: null, vagina: null });

    runPreset('yl_d03_portal_panties_clear', env);
    assert.equal(V.worn.under_lower.name, 'plain panties');
    assert.equal(V.worn.under_lower.type.includes('Portal'), false);
    assert.equal(V.portalPanties.cooldown, 720);
  }

  // 2) Forest Shop 136 special clothes unlocked to level 3
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_forest_shop_unlock_all_special_clothes', env);
    assert.equal(V.specialClothes.length, 136);
    assert.ok(V.specialClothes.every(item => typeof item.name === 'string' && item.unlocked === 3));
    assert.equal(V.forest_shop_intro, 1);
  }

  // 3) Bedroom deluxe furniture + wardrobe space sync
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_furniture_bedroom_deluxe', env);
    assert.equal(V.furniture.bedroom.bed.id, 'singlebeddeluxe');
    assert.equal(V.furniture.bedroom.wardrobe.id, 'carved');
    assert.equal(V.wardrobe.space, 40);
    assert.ok(V.furnitureLog.includes('singlebeddeluxe'));
    assert.ok(V.furnitureLog.includes('carved'));
  }

  // 4) Adult shop progress & dual Pandora feats readiness
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_adult_shop_unlock_and_progress', env);
    assert.equal(V.adultshopprogress, 22);
    assert.equal(V.adultshopcontribution, 12);
    assert.equal(V.adultshopgrandopening, true);
    assert.equal(V.adultshopunlocked, true);
  }

  // 5) Full 22 sextoys inventory + strap-on gifts for all 6 eligible LIs
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_sextoys_unlock_all', env);
    const keys = Object.keys(V.player.inventory.sextoys);
    assert.equal(keys.length, 22);
    for (const k of keys) {
      const list = V.player.inventory.sextoys[k];
      assert.ok(Array.isArray(list) && list.length === 1, `sextoy ${k} must be 1-element array`);
      assert.equal(list[0].name, k);
      assert.equal(list[0].worn, false);
      assert.equal(list[0].state, 'removed');
      assert.ok(Array.isArray(list[0].type) && list[0].type.length > 0);
    }

    runPreset('yl_d03_strapon_gift_pack_for_lis', env);
    for (const npcName of ['Sydney', 'Robin', 'Alex', 'Eden', 'Kylar', 'Gwylan']) {
      const npc = env.host.C.npc[npcName];
      assert.ok(npc.sextoys && Array.isArray(npc.sextoys['strap-on']), `${npcName} missing strap-on gift`);
      assert.equal(npc.sextoys['strap-on'][0].gift_state, 'held');
    }
  }

  // 6) Bodywriting Billboard & A Living Canvas prep + full clear
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_bodywriting_billboard_and_canvas', env);
    assert.equal(V.skin.breasts.special, 'prostitution');
    assert.equal(V.skin.breasts.key, 'five_pound_whore');
    const canvasParts = ['forehead', 'left_cheek', 'right_cheek', 'left_shoulder', 'right_shoulder', 'breasts', 'back', 'pubic', 'left_thigh', 'right_thigh'];
    for (const part of canvasParts) {
      assert.ok(V.skin[part] && typeof V.skin[part].writing === 'string' && V.skin[part].writing.length > 0, `missing bodywriting on ${part}`);
    }

    runPreset('yl_d03_bodywriting_clear_all', env);
    for (const part of [...canvasParts, 'left_bottom', 'right_bottom']) {
      assert.deepEqual(V.skin[part], {}, `bodypart ${part} must be cleared to {}`);
    }
  }

  // 7) Restraints unbind all safely unlocks chastity & frees bindings without breaking $worn schemas
  {
    const env = createD03Host(dolPassages, catalogApi);
    const { V } = runPreset('yl_d03_restraints_unbind_all', env);
    assert.equal(V.worn.genitals.name, 'naked');
    assert.equal(V.leftarm, 0);
    assert.equal(V.rightarm, 0);
    assert.equal(V.leftleg, 0);
    assert.equal(V.rightleg, 0);
    assert.equal(V.feetuse, 0);
    assert.equal(V.head, 0);
    assert.equal(V.worn.neck.cursed, 0);
    assert.equal(V.worn.face.cursed, 0);
    assert.equal(V.worn.feet.cursed, 0);
    assertWornSchemasIntact(V, 'yl_d03_restraints_unbind_all');
  }
});

test('every D03 watcher reads cleanly on both populated and empty hosts without throwing', () => {
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const dolPassages = loadDoLPassages();

  presetsApi.resetToStarters();
  presetsApi.registerDomain('D03', d03.presets, { registry });
  const watchers = presetsApi.byDomain('D03').filter(p => p.kind === 'watcher');
  assert.ok(watchers.length >= 6, 'expected multiple D03 state watchers');

  const populatedEnv = createD03Host(dolPassages, catalogApi);
  const emptyHost = { State: { variables: {} } };

  for (const watcher of watchers) {
    const popReading = registry.readMetric(watcher.metric, populatedEnv.host);
    assert.ok(!popReading.error, `watcher ${watcher.id} errored on populated host: ${popReading.error}`);
    assert.equal(popReading.missing, false, `watcher ${watcher.id} should read value on populated host`);
    assert.ok(typeof popReading.display === 'string' && popReading.display.length > 0);

    const emptyReading = registry.readMetric(watcher.metric, emptyHost);
    assert.ok(!emptyReading.error, `watcher ${watcher.id} must not error on empty host`);
  }
});

test('every D03 auto-guard evaluates, triggers cleanly, preserves manual Undo, and pauses in sandbox mode', () => {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const runtimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const storeMod = loadModule('scripts/CE_YanlingStore.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const dolPassages = loadDoLPassages();

  presetsApi.resetToStarters();
  presetsApi.registerDomain('D03', d03.presets, { registry });
  const guards = presetsApi.byDomain('D03').filter(p => p.kind === 'guard');
  assert.ok(guards.length >= 3, 'expected at least 3 D03 auto-guards');

  for (const guard of guards) {
    const env = createD03Host(dolPassages, catalogApi);
    const storage = createStorage();
    const store = storeMod.createStore({ storage, schema, registry });
    const created = store.create(presetsApi.toYanlingPayload(guard.id, { enabled: true }));
    assert.equal(created.ok, true, `guard ${guard.id} failed store.create: ${JSON.stringify(created.errors)}`);

    const runtime = runtimeMod.createRuntime({ host: env.host, registry, schema, store });

    // Record a manual Undo entry first to verify guard firing NEVER clobbers manual Undo
    const manualRes = runtime.executeAction(
      {
        id: 'manual_money_probe',
        name: '手动加钱探针',
        kind: 'action',
        steps: [{ blockId: 'economy_money', params: { mode: 'add', pounds: 5 } }],
      },
      env.host,
    );
    assert.equal(manualRes.ok, true);
    assert.equal(runtime.canUndo(), true);
    const undoMetaBefore = runtime.getUndoMeta();

    // Triggered state (default createD03Host starts wet/damaged, insecure, and bound!)
    const evalTriggered = runtime.evaluateGuard(created.item, env.host);
    assert.equal(evalTriggered.matched, true, `guard ${guard.id} should match initial triggered state`);

    // Sandbox pause check
    env.setSandboxActive(true);
    const pausedRun = runtime.runGuards('passage', { host: env.host });
    assert.equal(pausedRun.skipped, true, `guard ${guard.id} must skip in sandbox mode`);
    assert.equal(pausedRun.reason, 'sandbox_paused', `guard ${guard.id} must report sandbox_paused`);
    assert.equal(pausedRun.fired.length, 0);
    env.setSandboxActive(false);

    // Fire guard on passage
    const runRes = runtime.runGuards('passage', { host: env.host });
    assert.equal(runRes.ok, true);
    assert.ok(runRes.fired.length >= 1, `guard ${guard.id} must fire when condition matches`);
    assertWornSchemasIntact(env.host.State.variables, `guard:${guard.id}`);

    // Manual Undo must still belong to manual_money_probe
    assert.equal(runtime.canUndo(), true, `guard ${guard.id} must not clear manual Undo`);
    assert.equal(runtime.getUndoMeta().actionId, undoMetaBefore.actionId, `guard ${guard.id} must not overwrite manual Undo`);

    // After firing, guard condition should now be resolved (healthy state)
    const evalAfter = runtime.evaluateGuard(created.item, env.host);
    assert.equal(evalAfter.matched, false, `guard ${guard.id} should resolve its own trigger condition`);
  }
});

test('every play_scene_passage exists verbatim in DoL 0.5.13.8 and every trigger_event_entry exists verbatim in CE_StoryCatalog', () => {
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const catalogIds = new Set(catalogApi.EVENTS.map(e => e.eventId));
  const dolPassages = loadDoLPassages();

  let passageCheckCount = 0;
  let eventCheckCount = 0;

  for (const preset of d03.presets) {
    if (!Array.isArray(preset.steps)) continue;
    for (const step of preset.steps) {
      if (step.blockId === 'play_scene_passage') {
        const passage = String(step.params?.passage || '').trim();
        assert.ok(passage.length > 0, `${preset.id} play_scene_passage missing passage`);
        if (dolPassages) {
          assert.equal(
            dolPassages.has(passage),
            true,
            `${preset.id} references non-existent DoL 0.5.13.8 passage "${passage}"`,
          );
        }
        passageCheckCount += 1;
      } else if (step.blockId === 'trigger_event_entry') {
        const eventId = String(step.params?.eventId || '').trim();
        assert.ok(eventId.length > 0, `${preset.id} trigger_event_entry missing eventId`);
        assert.equal(
          catalogIds.has(eventId),
          true,
          `${preset.id} references unknown CE_StoryCatalog eventId "${eventId}"`,
        );
        eventCheckCount += 1;
      }
    }
  }

  assert.ok(passageCheckCount > 0, 'D03 should exercise verified DoL play_scene_passage presets');
  assert.ok(eventCheckCount > 0, 'D03 should exercise verified CE_StoryCatalog trigger_event_entry presets');
});

test('D03 presets support 1-click executeOrEnablePreset and pinPresetToSidebar across action, watcher, and guard kinds', () => {
  const schema = loadModule('scripts/CE_YanlingSchema.js');
  const registry = loadModule('scripts/CE_YanlingRegistry.js');
  const runtimeMod = loadModule('scripts/CE_YanlingRuntime.js');
  const storeMod = loadModule('scripts/CE_YanlingStore.js');
  const presetsApi = loadModule('scripts/CE_YanlingPresets.js');
  const catalogApi = loadModule('scripts/CE_StoryCatalog.js');
  const d03 = loadModule(PRESET_SCRIPT_REL);
  const dolPassages = loadDoLPassages();

  presetsApi.resetToStarters();
  presetsApi.registerDomain('D03', d03.presets, { registry });

  const env = createD03Host(dolPassages, catalogApi);
  const storage = createStorage();
  const store = storeMod.createStore({ storage, schema, registry });
  const runtime = runtimeMod.createRuntime({ host: env.host, registry, schema, store });
  env.host.setup.CEYanlingSchema = schema;
  env.host.setup.CEYanlingRegistry = registry;
  env.host.setup.CEYanlingStore = store;
  env.host.setup.CEYanlingRuntime = runtime;

  // 1) Action: 1-click execute + pin to sidebar
  const actRes = presetsApi.executeOrEnablePreset('yl_d03_clothes_dry_and_repair', { host: env.host, store, runtime });
  assert.equal(actRes.ok, true, `executeOrEnablePreset(action) failed: ${JSON.stringify(actRes)}`);
  assert.equal(env.host.State.variables.upperwet, 0);

  const pinAct = presetsApi.pinPresetToSidebar('yl_d03_clothes_dry_and_repair', { host: env.host, store });
  assert.equal(pinAct.ok, true, `pinPresetToSidebar(action) failed: ${JSON.stringify(pinAct)}`);
  assert.equal(pinAct.item.pinned, true);

  // 2) Watcher: 1-click enable/pin to sidebar
  const watchRes = presetsApi.executeOrEnablePreset('yl_d03_watcher_portal_panties_cooldown', { host: env.host, store, runtime });
  assert.equal(watchRes.ok, true, `executeOrEnablePreset(watcher) failed: ${JSON.stringify(watchRes)}`);
  const pinWatch = presetsApi.pinPresetToSidebar('yl_d03_watcher_portal_panties_cooldown', { host: env.host, store });
  assert.equal(pinWatch.ok, true, `pinPresetToSidebar(watcher) failed: ${JSON.stringify(pinWatch)}`);
  assert.equal(pinWatch.item.pinned, true);

  // 3) Guard: 1-click enable
  const guardRes = presetsApi.executeOrEnablePreset('yl_d03_guard_auto_unbind_and_unlock_chastity', { host: env.host, store, runtime });
  assert.equal(guardRes.ok, true, `executeOrEnablePreset(guard) failed: ${JSON.stringify(guardRes)}`);
  assert.equal(guardRes.item.enabled, true);
});

test('D03 preset script obeys repo hygiene (no deprecated $plants/setup.plants, no Wikifier/innerHTML)', () => {
  const src = fs.readFileSync(path.join(ROOT, PRESET_SCRIPT_REL), 'utf8');
  assert.equal(/\$plants\b|setup\.plants\b/.test(src), false, 'must not reference deprecated $plants or setup.plants');
  assert.equal(/\bWikifier\b|\binnerHTML\b/.test(src), false, 'must not use raw Wikifier or innerHTML');
  assert.ok(fs.existsSync(path.join(ROOT, DOMAIN_JSON_REL)), `${DOMAIN_JSON_REL} must exist`);
});
