const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CHASTITY_DATA_PATH = path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes', 'chastity-override.json');
const schema = require('../scripts/CE_StoryRecipeSchema.js');

const EXPECTED_SEASONAL_IDS = [
  'winter_anywhere_2',
  'winter_anystreet_1',
  'snow_anyalley_3',
  'snow_park_1',
  'snow_bog_3',
  'rain_anystreet_1',
  'rain_anystreet_2',
  'rain_anyalley_2',
  'rain_park_3',
  'rain_bog_4',
  'autumn_anywhere_3',
  'summer_residentialstreet_1',
];

const FORBIDDEN_WEATHER_FILLERS = [
  'winter_anywhere_1',
  'winter_anywhere_3',
  'winter_anystreet_2',
  'rain_anywhere_1',
  'autumn_anywhere_1',
  'summer_anywhere_1',
];

test('Slice 1: extracted chastity-override.json contains 70 valid standalone v2 recipes (42 + 12 + 16), 313 playerChastityPassages, and audience metadata', () => {
  assert.equal(fs.existsSync(CHASTITY_DATA_PATH), true, 'data/story/0.5.13.8/recipes/chastity-override.json must exist');
  const payload = JSON.parse(fs.readFileSync(CHASTITY_DATA_PATH, 'utf8'));

  assert.equal(payload.schemaVersion, 2);
  assert.equal(payload.gameVersion, '0.5.13.8');
  assert.ok(Array.isArray(payload.events), 'payload.events must be an array');
  assert.equal(payload.events.length, 70);

  const ids = new Set();
  for (const recipe of payload.events) {
    const check = schema.validateRecipe(recipe);
    assert.equal(check.valid, true, `${recipe?.eventId || '<unknown>'}: ${check.errors.join('; ')}`);
    assert.equal(ids.has(recipe.eventId), false, `duplicate eventId: ${recipe.eventId}`);
    ids.add(recipe.eventId);
    assert.equal(recipe.tags.includes('贞操带'), true, `${recipe.eventId} must carry 贞操带 tag`);
  }

  const dedicated = payload.events.filter(e => e.chastitySourceKind === 'dedicated-passage');
  const seasonal = payload.events.filter(e => e.chastitySourceKind === 'seasonal-ambient');
  const nonSeasonal = payload.events.filter(e => e.chastitySourceKind === 'inline-pool');
  assert.equal(dedicated.length, 42);
  assert.equal(seasonal.length, 12);
  assert.equal(nonSeasonal.length, 16);

  // Zero non-chastity weather fillers
  for (const filler of FORBIDDEN_WEATHER_FILLERS) {
    assert.equal(payload.events.some(e => e.trigger?.poolEventId === filler), false, `unexpected non-chastity filler ${filler}`);
  }
  for (const seasonalId of EXPECTED_SEASONAL_IDS) {
    const match = seasonal.find(e => e.trigger?.poolEventId === seasonalId);
    assert.ok(match, `missing seasonal ambient chastity event ${seasonalId}`);
    assert.equal(match.interactionForm, 'time-weather-festival');
    assert.equal(match.trigger.kind, 'pool-pin');
    assert.equal(match.trigger.pool, 'eventAmbient');
  }

  // Dedicated 42 passages use passage trigger and infer device-specific chastity requirements
  assert.equal(dedicated.every(e => e.trigger.kind === 'passage'), true);
  const museumGold = dedicated.find(e => e.trigger.passage === 'Museum Golden Chastity Belt');
  assert.ok(museumGold);
  assert.equal(museumGold.setup?.chastity?.variant, 'gold chastity belt');
  assert.equal(museumGold.setup?.chastity?.origin, 'Underwater Temple');

  const templeShieldRemove = dedicated.find(e => e.trigger.passage === 'Temple Chastity Shield Removal');
  assert.ok(templeShieldRemove);
  assert.equal(templeShieldRemove.setup?.chastity?.origin, 'temple');
  assert.equal(templeShieldRemove.setup?.chastity?.analShield, 1);

  const whitneyPub2 = dedicated.find(e => e.trigger.passage === 'Whitney Pub Chastity 2');
  assert.ok(whitneyPub2);
  assert.equal(whitneyPub2.setup?.chastity?.origin, 'Whitney');

  // 16 non-seasonal inline-pool entries include 3 distinct eventsSchoolChangingRoomsBoys branches + 2 worn.genitals school entries
  assert.equal(nonSeasonal.every(e => e.trigger.kind === 'pool-pin'), true);
  const boysBranches = nonSeasonal.filter(e =>
    e.trigger.pool === 'eventsSchoolChangingRoomsBoys' && e.trigger.poolEventId === 'schoolChangingRoomBoysEvent'
  );
  assert.equal(boysBranches.length, 3);
  assert.equal(new Set(boysBranches.map(e => e.eventId)).size, 3);
  assert.notDeepEqual(boysBranches[0].setup, boysBranches[1].setup);
  assert.notDeepEqual(boysBranches[1].setup, boysBranches[2].setup);

  const girlsComment = nonSeasonal.find(e => e.trigger.poolEventId === 'schoolChangingRoomGirlsComment');
  assert.ok(girlsComment);
  assert.equal(girlsComment.setup?.chastity?.origin, 'Whitney');
  const poolWhitney = nonSeasonal.find(e => e.trigger.poolEventId === 'schoolPoolEntranceWhitney');
  assert.ok(poolWhitney);
  assert.equal(poolWhitney.sourceCommentedOut, true);

  // Audience unnamed "" blocks metadata
  assert.equal(payload.audienceUnnamedBlocks?.chastityCount, 21);
  assert.equal(payload.audienceUnnamedBlocks?.wornGenitalsTotalCount, 26);
  assert.equal(payload.audienceUnnamedBlocks?.file, 'base-combat/audience.twee');
  assert.equal(payload.audienceUnnamedBlocks?.blocks?.length, 21);

  // 313 exact playerChastity( passages + 479 non-debug/non-variable chastity mentions
  assert.equal(Array.isArray(payload.playerChastityPassages), true);
  assert.equal(payload.playerChastityPassages.length, 313);
  assert.equal(new Set(payload.playerChastityPassages).size, 313);
  assert.equal(payload.playerChastityPassages.includes('Temple Chastity'), true);
  assert.equal(payload.playerChastityPassages.includes('School Detention'), true);

  assert.equal(Array.isArray(payload.chastityMentionPassages), true);
  assert.equal(payload.chastityMentionPassages.length, 479);
  assert.equal(new Set(payload.chastityMentionPassages).size, 479);
  assert.equal(payload.chastityMentionPassages.includes('Scene Viewer'), false);
});

function createChastityMockHost(overrides = {}) {
  const passages = new Map();
  for (const item of overrides.passages || ['Bedroom', 'Museum Golden Chastity Belt', 'Temple Chastity Shield Removal']) {
    if (typeof item === 'string') passages.set(item, { title: item, text: '' });
    else passages.set(item.title, { title: item.title, text: item.text || '' });
  }
  const played = [];
  const executedEvents = [];
  const listeners = new Map();
  const variables = structuredClone(overrides.V || {
    passage: 'Bedroom',
    location: 'home',
    bus: 'home',
    weather: 'clear',
    outside: 0,
    inwater: 0,
    timeStamp: 36000,
    daystate: 'day',
    money: 500,
    vaginalchastity: 0,
    analchastity: 0,
    penilechastity: 0,
    penilechastityparasite: 0,
    vaginalchastityparasite: 0,
    analchastityparasite: 0,
    player: { penisExist: false, vaginaExist: true },
    worn: {
      upper: { name: 't-shirt', type: ['normal'], integrity: 100, exposed: 0 },
      lower: { name: 'jeans', type: ['normal'], integrity: 100, exposed: 0 },
      under_upper: { name: 'naked', type: ['naked'], integrity: 0, exposed: 1 },
      under_lower: { name: 'plain panties', type: ['normal'], integrity: 100, exposed: 0 },
      genitals: { name: 'naked', variable: 'naked', type: ['naked'], integrity: 0, integrity_max: 0, cursed: 0 },
    },
    wardrobe: { genitals: [] },
    NPCNameList: ['Gwylan', 'Mason', 'Whitney', 'Winter', 'Jordan', 'Sydney', 'Avery', 'Briar', 'Leighton', 'Doren'],
    NPCName: ['Gwylan', 'Mason', 'Whitney', 'Winter', 'Jordan', 'Sydney', 'Avery', 'Briar', 'Leighton', 'Doren'].map(nam => ({
      nam, description: nam, init: 0, love: 0, lust: 0, rage: 0, dom: 0, chastityKeyCarried: 0,
    })),
    NPCList: [],
    feats: { locked: false, currentSave: {}, allSaves: {} },
  });
  const temporary = structuredClone(overrides.T || {});
  const state = {
    active: { title: variables.passage || 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };
  const C = { npc: {} };
  for (let i = 0; i < variables.NPCName.length; i += 1) {
    const row = variables.NPCName[i];
    Object.defineProperty(C.npc, row.nam, {
      enumerable: true,
      get: () => state.variables.NPCName[i],
      set: val => { state.variables.NPCName[i] = val; },
    });
  }

  const doc = {
    body: { children: [], appendChild() {}, getElementById: () => null },
    head: { appendChild() {} },
    createElement: () => ({
      style: {}, attributes: {}, children: [],
      setAttribute(k, v) { this.attributes[k] = String(v); },
      appendChild(c) { this.children.push(c); return c; },
      remove() {},
    }),
    getElementById: () => null,
  };
  const emit = (evt, payload) => {
    for (const [key, list] of [...listeners.entries()]) {
      if (key === evt || key.startsWith(evt + '.')) {
        for (const fn of [...list]) fn(payload);
      }
    }
  };
  const jQuery = () => ({
    on(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
      return this;
    },
    off(evt, fn) {
      if (!fn) {
        for (const key of [...listeners.keys()]) {
          if (key === evt || key.startsWith(evt + '.')) listeners.delete(key);
        }
      } else if (listeners.has(evt)) {
        listeners.set(evt, listeners.get(evt).filter(f => f !== fn));
      }
      return this;
    },
    wiki(text) {
      if (typeof overrides.onWiki === 'function') overrides.onWiki(text, host);
    },
  });

  const playerChastity = slots => {
    const type = variables.worn?.genitals?.type || [];
    if (!slots) return type.includes('chastity');
    if (String(slots).includes('penis') && variables.player?.penisExist && (type.includes('cage') || type.includes('hidden'))) return true;
    if (String(slots).includes('vagina') && variables.player?.vaginaExist && type.includes('hidden')) return true;
    if (String(slots).includes('anus') && type.includes('chastity') && variables.worn?.genitals?.anal_shield === 1) return true;
    if (String(slots).includes('hidden') && type.includes('hidden')) return true;
    if (String(slots).includes('cage') && type.includes('cage')) return true;
    return false;
  };

  const macros = new Map([
    ['eventAmbient', {
      handler() {
        temporary.eventpool = [{
          name: 'rain_anystreet_1',
          weight: 0.33,
          content: playerChastity() ? 'chastity-protected' : 'soaked',
        }];
      },
    }],
    ['runeventpool', {
      handler() {
        const pool = temporary.eventpool || [];
        const pick = variables.eventPoolOverride !== undefined
          ? pool.find(e => e.name === variables.eventPoolOverride)
          : pool[0];
        delete variables.eventPoolOverride;
        if (!pick) throw new Error('Event pool is empty');
        executedEvents.push(pick);
      },
    }],
  ]);

  const host = {
    document: doc,
    jQuery,
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => passages.has(title), get: title => passages.get(title) },
    Engine: {
      play(title) {
        played.push(title);
        state.active.title = title;
        variables.passage = title;
        for (const key of Object.keys(temporary)) delete temporary[key];
        emit(':passageinit', { passage: { title } });
        return true;
      },
    },
    Wikifier: {
      wikifyEval(text) {
        if (text === '<<eventAmbient>>') {
          macros.get('eventAmbient').handler();
          macros.get('runeventpool').handler();
        }
        return null;
      },
    },
    Macro: {
      has: name => macros.has(name),
      get: name => macros.get(name) || null,
    },
    State: state,
    V: variables,
    T: temporary,
    C,
    playerChastity,
    Time: {
      hour: 10,
      minute: 0,
      weekDay: 1,
      set(ts) {
        if (typeof ts === 'number') variables.timeStamp = ts;
      },
    },
    setup: {
      clothes: overrides.clothes,
      NPCNameList: [...variables.NPCNameList],
    },
    confirm: overrides.confirm,
    confirmChastityEquip: overrides.confirmChastityEquip,
    played,
    executedEvents,
  };
  host.SugarCube = {
    Story: host.Story,
    Engine: host.Engine,
    State: state,
    Macro: host.Macro,
    Wikifier: host.Wikifier,
  };
  return host;
}

test('Slice 2: sandbox auto-equips belt, cage, gold chastity belt, and parasite and restores worn + wardrobe completely on exit', () => {
  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const payload = JSON.parse(fs.readFileSync(CHASTITY_DATA_PATH, 'utf8'));

  assert.equal(Array.isArray(chastityMod.GENITAL_CHASTITY_ITEMS), true);
  assert.equal(chastityMod.GENITAL_CHASTITY_ITEMS.length, 9);
  assert.equal(chastityMod.GENITAL_CHASTITY_ITEMS[3].name, 'gold chastity belt');
  assert.equal(chastityMod.GENITAL_CHASTITY_ITEMS[8].name, 'chastity parasite');

  // 1) Female PC auto-equips chastity belt; Male PC auto-equips chastity cage
  const femaleHost = createChastityMockHost();
  const femaleRunner = runnerMod.createRunner(femaleHost);
  const beforeFemaleWorn = structuredClone(femaleHost.V.worn.genitals);
  const beforeFemaleWardrobe = structuredClone(femaleHost.V.wardrobe.genitals);

  const shieldRecipe = payload.events.find(e => e.trigger?.passage === 'Temple Chastity Shield Removal');
  const resFemale = femaleRunner.launch(shieldRecipe, { mode: 'sandbox' });
  assert.equal(resFemale.ok, true);
  assert.equal(femaleHost.V.worn.genitals.name, 'chastity belt');
  assert.equal(femaleHost.V.worn.genitals.origin, 'temple');
  assert.equal(femaleHost.V.worn.genitals.anal_shield, 1);
  assert.equal(femaleHost.V.worn.genitals.cursed, 1);
  assert.equal(femaleRunner.getSandbox().exit().ok, true);
  assert.deepEqual(femaleHost.V.worn.genitals, beforeFemaleWorn);
  assert.deepEqual(femaleHost.V.wardrobe.genitals, beforeFemaleWardrobe);

  const maleHost = createChastityMockHost({
    V: {
      ...createChastityMockHost().V,
      player: { penisExist: true, vaginaExist: false },
    },
  });
  const maleRunner = runnerMod.createRunner(maleHost);
  const genericChastityRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:male-chastity-generic',
    title: 'Generic Chastity Test',
    interactionForm: 'storyline',
    groupId: 'story:test',
    tags: ['贞操带'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Bedroom' },
    setup: { chastity: { required: true } },
    allowCommit: true,
  };
  assert.equal(maleRunner.launch(genericChastityRecipe, { mode: 'sandbox' }).ok, true);
  assert.equal(maleHost.V.worn.genitals.name, 'chastity cage');
  assert.equal(maleHost.playerChastity('cage'), true);
  assert.equal(maleRunner.getSandbox().exit().ok, true);
  assert.equal(maleHost.V.worn.genitals.name, 'naked');

  // 2) Gold chastity belt resolved from host.setup.clothes.genitals, backs up existing non-naked worn item, restores both on exit
  const customClothes = {
    genitals: chastityMod.GENITAL_CHASTITY_ITEMS.map(item => ({ ...item, sourceTag: 'host-clothes' })),
  };
  const goldHost = createChastityMockHost({
    clothes: customClothes,
    V: {
      ...createChastityMockHost().V,
      worn: {
        ...createChastityMockHost().V.worn,
        genitals: { name: 'fetish chastity belt', variable: 'chastitybeltfetish', type: ['chastity', 'hidden', 'constricting'], cursed: 0, integrity: 1500 },
      },
      wardrobe: { genitals: [{ name: 'small chastity cage', type: ['chastity', 'cage', 'shrinking'], cursed: 1 }] },
    },
  });
  const beforeGoldWorn = structuredClone(goldHost.V.worn.genitals);
  const beforeGoldWardrobe = structuredClone(goldHost.V.wardrobe.genitals);
  const goldRunner = runnerMod.createRunner(goldHost);
  const museumGoldRecipe = payload.events.find(e => e.trigger?.passage === 'Museum Golden Chastity Belt');
  assert.equal(goldRunner.launch(museumGoldRecipe, { mode: 'sandbox' }).ok, true);
  assert.equal(goldHost.V.worn.genitals.name, 'gold chastity belt');
  assert.equal(goldHost.V.worn.genitals.origin, 'Underwater Temple');
  assert.equal(goldHost.V.worn.genitals.sourceTag, 'host-clothes');
  assert.equal(goldHost.V.wardrobe.genitals.some(i => i.name === 'fetish chastity belt'), true);
  assert.equal(goldRunner.getSandbox().exit().ok, true);
  assert.deepEqual(goldHost.V.worn.genitals, beforeGoldWorn);
  assert.deepEqual(goldHost.V.wardrobe.genitals, beforeGoldWardrobe);

  // 3) Chastity parasite + combat flags + pool-pin seasonal execution
  const parasiteHost = createChastityMockHost();
  const parasiteRunner = runnerMod.createRunner(parasiteHost);
  const parasiteRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:test:parasite-combat',
    title: 'Parasite Combat Chastity',
    interactionForm: 'physiology-supernatural',
    groupId: 'state:parasite',
    tags: ['贞操带'],
    playabilityTier: 'L1',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Bedroom' },
    setup: {
      chastity: { required: true, variant: 'chastity parasite', origin: 'ear slime', combat: true, parasite: 'penis' },
    },
    allowCommit: true,
  };
  assert.equal(parasiteRunner.launch(parasiteRecipe, { mode: 'sandbox' }).ok, true);
  assert.equal(parasiteHost.V.worn.genitals.name, 'chastity parasite');
  assert.equal(parasiteHost.V.worn.genitals.origin, 'ear slime');
  assert.equal(parasiteHost.V.penilechastity, 1);
  assert.equal(parasiteHost.V.penilechastityparasite, 'slime');
  assert.equal(parasiteRunner.getSandbox().exit().ok, true);
  assert.equal(parasiteHost.V.worn.genitals.name, 'naked');
  assert.equal(parasiteHost.V.penilechastity, 0);
  assert.equal(parasiteHost.V.penilechastityparasite, 0);

  // 4) Pool-pin seasonal chastity runs with chastity equipped and restores on exit
  const seasonalRecipe = payload.events.find(e => e.trigger?.poolEventId === 'rain_anystreet_1');
  assert.equal(parasiteRunner.launch(seasonalRecipe, { mode: 'sandbox' }).ok, true);
  assert.equal(parasiteHost.executedEvents.at(-1).content, 'chastity-protected');
  assert.equal(parasiteRunner.getSandbox().exit().ok, true);
  assert.equal(parasiteHost.V.worn.genitals.name, 'naked');
});

test('Slice 3: live mode requires explicit confirmation before mutating worn/wardrobe, cancels cleanly with zero state change, and skips prompt when matching gear is already worn', () => {
  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const payload = JSON.parse(fs.readFileSync(CHASTITY_DATA_PATH, 'utf8'));
  const museumGoldRecipe = payload.events.find(e => e.trigger?.passage === 'Museum Golden Chastity Belt');

  // 1) Declining confirm in live mode cancels with chastity-confirmation-required and zero mutation
  const prompts = [];
  let confirmAnswer = false;
  const host = createChastityMockHost({
    V: {
      ...createChastityMockHost().V,
      worn: {
        ...createChastityMockHost().V.worn,
        genitals: { name: 'chastity belt', variable: 'chastitybelt', type: ['chastity', 'hidden'], cursed: 1, origin: 'temple' },
      },
    },
    confirm(msg) {
      prompts.push(msg);
      return confirmAnswer;
    },
  });
  const beforeVars = structuredClone(host.V);
  const runner = runnerMod.createRunner(host);

  const declined = runner.launch(museumGoldRecipe, { mode: 'live' });
  assert.equal(declined.ok, false);
  assert.equal(declined.reason, 'chastity-confirmation-required');
  assert.equal(declined.rolledBack, true);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /gold chastity belt/);
  assert.deepEqual(host.played, []);
  assert.deepEqual(host.V, beforeVars);

  // 2) Confirming via confirmChastityEquip equips gold chastity belt, backs up previous belt, and navigates
  const confirmPayloads = [];
  const accepted = runner.launch(museumGoldRecipe, {
    mode: 'live',
    confirmChastityEquip(info) {
      confirmPayloads.push(info);
      return true;
    },
  });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.mode, 'live');
  assert.equal(confirmPayloads.length, 1);
  assert.equal(confirmPayloads[0].itemName, 'gold chastity belt');
  assert.equal(confirmPayloads[0].origin, 'Underwater Temple');
  assert.equal(host.V.worn.genitals.name, 'gold chastity belt');
  assert.equal(host.V.worn.genitals.origin, 'Underwater Temple');
  assert.equal(host.V.wardrobe.genitals.some(i => i.name === 'chastity belt' && i.origin === 'temple'), true);
  assert.deepEqual(host.played, ['Museum Golden Chastity Belt']);

  // 3) Re-launching while already wearing matching gold chastity belt skips confirmation prompt
  const noPromptResult = runner.launch(museumGoldRecipe, {
    mode: 'live',
    confirmChastityEquip() {
      throw new Error('should not prompt when matching chastity gear is already worn');
    },
  });
  assert.equal(noPromptResult.ok, true);

  // 4) Deferred :storyready registration installs setup.CEStoryChastityOverride when setup becomes available
  const listeners = new Map();
  const deferredTarget = {
    document: {},
    jQuery: () => ({
      on(evt, fn) { listeners.set(evt, fn); return this; },
      off(evt) { listeners.delete(evt); return this; },
    }),
  };
  assert.equal(chastityMod.register(deferredTarget), false);
  assert.equal(listeners.has(':storyready.CEStoryChastityOverrideRegister'), true);
  deferredTarget.setup = {};
  listeners.get(':storyready.CEStoryChastityOverrideRegister')();
  assert.equal(deferredTarget.setup.CEStoryChastityOverride, chastityMod);
  assert.equal(listeners.has(':storyready.CEStoryChastityOverrideRegister'), false);
});

test('Slice 4: 贞操带 quick-filter surfaces standalone + tagged general entries in CEStoryEventsTab, forwards live confirmation, and boot/pre-e2e wiring is valid', () => {
  const boot = JSON.parse(fs.readFileSync(path.join(ROOT, 'boot.json'), 'utf8'));
  const overrideIdx = boot.scriptFileList.indexOf('scripts/CE_StoryChastityOverride.js');
  const runnerIdx = boot.scriptFileList.indexOf('scripts/CE_StoryRecipeRunner.js');
  assert.ok(overrideIdx >= 0, 'boot.json must register scripts/CE_StoryChastityOverride.js');
  assert.ok(overrideIdx < runnerIdx, 'CE_StoryChastityOverride.js must load before CE_StoryRecipeRunner.js');

  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
  const schema = require('../scripts/CE_StoryRecipeSchema.js');
  const policy = require('../scripts/CE_StoryVersionPolicy.js');
  const sandboxMod = require('../scripts/CE_StorySandbox.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
  const tab = require('../scripts/CE_StoryEventsTab.js');
  const payload = JSON.parse(fs.readFileSync(CHASTITY_DATA_PATH, 'utf8'));

  // General catalog entries: one tagged 贞操带 (with playerChastity branch), one untagged
  const generalTagged = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:general:street-police-branch',
    title: 'Street Inspection',
    titleZhCN: '街头一般盘查（含贞操带分支）',
    interactionForm: 'random-encounter',
    groupId: 'encounter:street',
    groupTitleZhCN: '街头随机事件',
    tags: ['street', '贞操带'],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Bedroom' },
    setup: {},
    allowCommit: true,
  };
  const generalUntagged = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:general:cafe-shift',
    title: 'Cafe Shift',
    titleZhCN: '咖啡馆打工',
    interactionForm: 'occupation-activity',
    groupId: 'occupation:cafe',
    groupTitleZhCN: '咖啡馆',
    tags: ['cafe'],
    playabilityTier: 'L1',
    defaultMode: 'live',
    riskLevel: 'R0',
    gameVersion: '0.5.13.8',
    trigger: { kind: 'passage', passage: 'Bedroom' },
    setup: {},
    allowCommit: true,
  };

  const mixedCatalog = [...payload.events, generalTagged, generalUntagged];
  assert.equal(chastityMod.isChastityEntry(generalTagged), true);
  assert.equal(chastityMod.isChastityEntry(generalUntagged), false);
  assert.equal(chastityMod.matchesChastityFilter(generalTagged), true);
  assert.equal(chastityMod.matchesChastityFilter(generalUntagged), false);

  const filteredByTag = tab.filterItems(
    mixedCatalog.map(definition => ({ definition })),
    { tag: '贞操带' }
  );
  assert.equal(filteredByTag.length, 71);
  assert.equal(filteredByTag.some(x => x.definition.eventId === generalTagged.eventId), true);
  assert.equal(filteredByTag.some(x => x.definition.eventId === generalUntagged.eventId), false);

  // Small catalog UI test via CEStoryEventsTab.createBrowserFacade: click 贞操带 quick-filter -> surfaces standalone + tagged general, live confirmation works
  const container = {
    id: 'CE_settingsDiv',
    tagName: 'DIV',
    children: [],
    set innerHTML(v) { this.children = []; },
    appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
    removeChild(child) { this.children = this.children.filter(c => c !== child); },
  };
  const makeEl = tag => ({
    tagName: tag.toUpperCase(),
    className: '',
    textContent: '',
    attributes: {},
    children: [],
    style: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); },
    remove() {},
  });
  const doc = {
    body: { children: [], appendChild() {} },
    head: { appendChild() {} },
    createElement: makeEl,
    getElementById: id => (id === 'CE_settingsDiv' ? container : null),
  };
  const findAll = (node, pred) => {
    const out = pred(node) ? [node] : [];
    for (const c of node.children || []) out.push(...findAll(c, pred));
    return out;
  };
  const hasClass = (node, cls) => String(node?.className || '').split(/\s+/).includes(cls);

  const standaloneSample = payload.events.find(e => e.trigger?.passage === 'Museum Golden Chastity Belt');
  const host = createChastityMockHost();
  host.document = doc;
  let uiConfirmCalls = 0;
  let uiConfirmAnswer = false;
  host.confirmChastityEquip = () => {
    uiConfirmCalls += 1;
    return uiConfirmAnswer;
  };
  host.setup = {
    ...host.setup,
    CEStoryVersionPolicy: policy,
    CEStoryRecipeSchema: schema,
    CEStorySandbox: sandboxMod.createSandbox(host),
    CEStoryChastityOverride: chastityMod,
    CEStoryCatalog: { EVENTS: [standaloneSample, generalTagged, generalUntagged] },
  };
  host.setup.CEStoryRecipeRunner = runnerMod.createRunner(host);

  const facade = tab.createBrowserFacade(host);
  assert.equal(facade.render(container), true);

  // Click 贞操带 quick-filter button -> renders standalone + tagged general (2 <= 24 auto-expanded)
  findAll(container, n => hasClass(n, 'CE-story-chastity-filter'))[0].onclick();
  const cards = findAll(container, n => hasClass(n, 'CE-story-event'));
  assert.equal(cards.length, 2);
  assert.equal(cards.some(c => c.attributes['data-event-id'] === standaloneSample.eventId), true);
  assert.equal(cards.some(c => c.attributes['data-event-id'] === generalTagged.eventId), true);

  // Live launch via facade forwards confirmChastityEquip cleanly (decline -> cancel, accept -> equip)
  const declined = facade.launch(standaloneSample.eventId, { mode: 'live' });
  assert.equal(declined.ok, false);
  assert.equal(declined.reason, 'chastity-confirmation-required');
  assert.equal(uiConfirmCalls, 1);
  assert.equal(host.V.worn.genitals.name, 'naked');

  uiConfirmAnswer = true;
  const accepted = facade.launch(standaloneSample.eventId, { mode: 'live' });
  assert.equal(accepted.ok, true);
  assert.equal(uiConfirmCalls, 2);
  assert.equal(host.V.worn.genitals.name, 'gold chastity belt');
});

test('Slice 5: extractor --dol-root works deterministically on isolated synthetic .twee fixture and composes via build_story_catalog.py', () => {
  const os = require('node:os');
  const childProcess = require('node:child_process');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-chastity-fixture-'));
  try {
    const gameDir = path.join(tmpDir, 'game');
    fs.mkdirSync(path.join(gameDir, 'flavour-text-generators'), { recursive: true });
    fs.mkdirSync(path.join(gameDir, 'base-combat'), { recursive: true });
    fs.mkdirSync(path.join(gameDir, 'overworld-town', 'loc-temple'), { recursive: true });
    fs.mkdirSync(path.join(gameDir, 'base-debug'), { recursive: true });

    fs.writeFileSync(path.join(gameDir, 'overworld-town', 'loc-temple', 'main.twee'), [
      ':: Temple Chastity Removal',
      '<<set $location to "temple">><<if $worn.genitals.origin is "temple">>ok<</if>>',
      ':: Temple General Branch',
      '<<if playerChastity()>>guarded<</if>>',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(gameDir, 'flavour-text-generators', 'seasonal-events.twee'), [
      ':: Ambient Weather And Seasonal Event Widgets [widget]',
      '<<widget "eventAmbient">>',
      '<<addinlineevent "rain_anystreet_1" 0.33>><<if !playerChastity()>><<underlowerwet 200>><</if>><</addinlineevent>>',
      '<<addinlineevent "rain_anywhere_1">>gentle drizzle falls<</addinlineevent>>',
      '<</widget>>',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(gameDir, 'base-combat', 'audience.twee'), [
      ':: Widgets Audience [widget]',
      '<<widget "audiencecamera">>',
      '<<addinlineevent "" 3>><<if !playerChastity("hidden","vagina")>>hi<</if>><</addinlineevent>>',
      '<</widget>>',
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(gameDir, 'base-debug', 'scene.twee'), [
      ':: Debug Chastity Skip',
      'chastity mention in debug should be excluded from chastityMentionPassages',
    ].join('\n'), 'utf8');

    const outJson = path.join(tmpDir, 'out.json');
    childProcess.execFileSync('python3', [
      path.join(ROOT, 'tools', 'extract_chastity_override_0_5_13_8.py'),
      '--dol-root', tmpDir,
      '--output', outJson,
    ], { stdio: 'pipe' });
    childProcess.execFileSync('python3', [
      path.join(ROOT, 'tools', 'extract_chastity_override_0_5_13_8.py'),
      '--dol-root', tmpDir,
      '--output', outJson,
      '--check',
    ], { stdio: 'pipe' });

    const extracted = JSON.parse(fs.readFileSync(outJson, 'utf8'));
    assert.equal(extracted.counts.dedicatedPassages, 1);
    assert.equal(extracted.counts.seasonalAmbient, 1);
    assert.equal(extracted.counts.totalStandalone, 2);
    assert.equal(extracted.audienceUnnamedBlocks.chastityCount, 1);
    assert.deepEqual(extracted.playerChastityPassages, ['Ambient Weather And Seasonal Event Widgets', 'Temple General Branch', 'Widgets Audience']);
    assert.equal(extracted.chastityMentionPassages.includes('Debug Chastity Skip'), false);

    // Verify committed data/story/0.5.13.8/recipes composes cleanly via build_story_catalog.py
    const composedOut = path.join(tmpDir, 'CE_StoryCatalog_composed.js');
    childProcess.execFileSync('python3', [
      path.join(ROOT, 'tools', 'build_story_catalog.py'),
      '--registry', path.join(ROOT, 'story-events.json'),
      '--recipes-dir', path.join(ROOT, 'data', 'story', '0.5.13.8', 'recipes'),
      '--output', composedOut,
    ], { stdio: 'pipe' });
    const composedCatalog = require(composedOut);
    assert.equal(composedCatalog.SCHEMA_VERSION, 2);
    assert.equal(composedCatalog.validate().valid, true);
    assert.ok(composedCatalog.counts().chastity >= 70);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 4 (#52): isolates C.npc.* writes, supports upperChastity equipping, and strictly verifies damaged integrity', () => {
  const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
  const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');

  // Case A: C.npc.* key writes to C.npc.* without polluting V.C and previews C.npc.* path
  const npcHost = createChastityMockHost({ passages: ['Bedroom', 'Mason Chastity Pond'] });
  const npcRunner = runnerMod.createRunner(npcHost);
  const npcRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:chastity:test-mason-key',
    title: 'Mason Chastity Key Test',
    interactionForm: 'named-npc',
    groupId: 'chastity:test',
    tags: ['贞操带'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    chastityOverride: true,
    trigger: { kind: 'passage', passage: 'Mason Chastity Pond' },
    setup: {
      chastity: {
        required: true,
        keys: {
          'C.npc.Mason.chastityKeyCarried': 1,
          masonTestFlag: 2,
        },
      },
    },
    allowCommit: true,
  };
  const npcInspect = npcRunner.inspect(npcRecipe, { mode: 'sandbox' });
  assert.equal(npcInspect.ok, true);
  assert.equal(npcInspect.writes.some(w => w.path === 'C.npc.Mason.chastityKeyCarried' && w.value === 1), true);
  assert.equal(npcInspect.writes.some(w => w.path.startsWith('V.C.')), false);
  assert.equal(npcInspect.writes.some(w => w.path === 'V.masonTestFlag' && w.value === 2), true);

  const npcRes = npcRunner.launch(npcRecipe, { mode: 'sandbox' });
  assert.equal(npcRes.ok, true);
  assert.equal(npcHost.C.npc.Mason.chastityKeyCarried, 1);
  assert.equal(npcHost.V.masonTestFlag, 2);
  assert.equal(Object.hasOwn(npcHost.V, 'C'), false, 'V.C must never be created when writing C.npc.*');
  assert.equal(npcRunner.getSandbox().exit().ok, true);
  assert.equal(npcHost.C.npc.Mason.chastityKeyCarried, 0);
  assert.equal(Object.hasOwn(npcHost.V, 'C'), false);

  // Case B: upperChastity equips V.worn.under_upper chastity bra, backs up wardrobe.under_upper, prompts live, and restores on exit
  const upperHost = createChastityMockHost({ passages: ['Bedroom'] });
  upperHost.V.worn.genitals = {
    name: 'chastity belt',
    variable: 'chastitybelt',
    type: ['chastity', 'hidden'],
    integrity: 2000,
    integrity_max: 2000,
    cursed: 1,
  };
  upperHost.V.worn.under_upper = {
    name: 'lace camisole',
    variable: 'lacecamisole',
    type: ['normal'],
    integrity: 100,
    exposed: 0,
  };
  upperHost.V.wardrobe.under_upper = [];
  const beforeUpperWorn = structuredClone(upperHost.V.worn.under_upper);
  const beforeUpperWardrobe = structuredClone(upperHost.V.wardrobe.under_upper);

  const upperRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:chastity:test-upper-chastity',
    title: 'Upper Chastity Test',
    interactionForm: 'time-weather-festival',
    groupId: 'chastity:test',
    tags: ['贞操带'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    chastityOverride: true,
    trigger: { kind: 'pool-pin', pool: 'eventAmbient', poolEventId: 'rain_anystreet_1' },
    setup: {
      chastity: {
        required: true,
        upperChastity: true,
      },
    },
    allowCommit: true,
  };
  const upperRunner = runnerMod.createRunner(upperHost);
  const upperInspect = upperRunner.inspect(upperRecipe, { mode: 'sandbox' });
  assert.equal(upperInspect.ok, true);
  assert.equal(upperInspect.writes.some(w => w.path === 'V.worn.under_upper'), true);

  // Live confirmation must still trigger when genitals are already chastity but under_upper is not
  let upperConfirmCount = 0;
  const upperDenied = upperRunner.launch(upperRecipe, {
    mode: 'live',
    confirmChastityEquip: () => { upperConfirmCount += 1; return false; },
  });
  assert.equal(upperDenied.ok, false);
  assert.equal(upperDenied.reason, 'chastity-confirmation-required');
  assert.equal(upperConfirmCount, 1);

  // Sandbox equips upper chastity & restores on exit
  const upperLaunch = upperRunner.launch(upperRecipe, { mode: 'sandbox' });
  assert.equal(upperLaunch.ok, true);
  assert.equal(Array.isArray(upperHost.V.worn.under_upper?.type), true);
  assert.equal(upperHost.V.worn.under_upper.type.includes('chastity'), true);
  assert.equal(upperHost.V.wardrobe.under_upper.some(item => item?.name === 'lace camisole'), true);
  assert.equal(upperRunner.getSandbox().exit().ok, true);
  assert.deepEqual(upperHost.V.worn.under_upper, beforeUpperWorn);
  assert.deepEqual(upperHost.V.wardrobe.under_upper, beforeUpperWardrobe);

  // Case C: strict "damaged" integrity check
  const fullGoldBelt = {
    name: 'gold chastity belt',
    variable: 'goldchastitybelt',
    type: ['chastity', 'hidden'],
    integrity: 2000,
    integrity_max: 2000,
    cursed: 1,
  };
  const damagedGoldBelt = chastityMod.resolveChastityItem(upperHost, upperHost.V, {
    variant: 'gold chastity belt',
    integrity: 'damaged',
  });
  const damagedReq = { required: true, variant: 'gold chastity belt', integrity: 'damaged' };
  assert.equal(chastityMod.hasMatchingChastityEquipped({ worn: { genitals: fullGoldBelt } }, damagedReq), false);
  assert.equal(chastityMod.hasMatchingChastityEquipped({ worn: { genitals: { ...fullGoldBelt, integrity: 0 } } }, damagedReq), false);
  assert.equal(chastityMod.hasMatchingChastityEquipped({ worn: { genitals: { ...fullGoldBelt, integrity: undefined } } }, damagedReq), false);
  assert.equal(chastityMod.hasMatchingChastityEquipped({ worn: { genitals: damagedGoldBelt } }, damagedReq), true);

  const damagedHost = createChastityMockHost({ passages: ['Bedroom', 'Museum Golden Chastity Belt'] });
  damagedHost.V.worn.genitals = structuredClone(fullGoldBelt);
  const damagedRunner = runnerMod.createRunner(damagedHost);
  const damagedRecipe = {
    schemaVersion: 2,
    eventId: 'dol-0.5.13.8:chastity:test-damaged-belt',
    title: 'Damaged Gold Belt Test',
    interactionForm: 'storyline',
    groupId: 'chastity:test',
    tags: ['贞操带'],
    playabilityTier: 'L2',
    defaultMode: 'sandbox',
    riskLevel: 'R1',
    gameVersion: '0.5.13.8',
    chastityOverride: true,
    trigger: { kind: 'passage', passage: 'Museum Golden Chastity Belt' },
    setup: {
      chastity: {
        required: true,
        variant: 'gold chastity belt',
        integrity: 'damaged',
      },
    },
    allowCommit: true,
  };
  const damagedInspect = damagedRunner.inspect(damagedRecipe, { mode: 'sandbox' });
  assert.equal(damagedInspect.writes.some(w => w.path === 'V.worn.genitals'), true);
  const damagedLaunch = damagedRunner.launch(damagedRecipe, { mode: 'sandbox' });
  assert.equal(damagedLaunch.ok, true);
  assert.equal(damagedHost.V.worn.genitals.integrity < damagedHost.V.worn.genitals.integrity_max, true);
  assert.equal(damagedRunner.getSandbox().exit().ok, true);
  assert.equal(damagedHost.V.worn.genitals.integrity, 2000);
});
