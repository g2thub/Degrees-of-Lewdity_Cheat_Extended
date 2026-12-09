'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createFakeHost, createStorage, readJson } = require('./helpers/fake_host');

const ROOT = path.resolve(__dirname, '..');

function loadModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  delete require.cache[fullPath];
  return require(fullPath);
}

function buildFullDoLHostState() {
  const ledger = readJson('data/yanling/0.5.13.8/audit-5source-ledger.json');
  const namedKeys = ledger.sources.characters_and_antiques.characters
    .filter(c => c.characterType === 'named')
    .map(c => c.npcKey);
  assert.equal(namedKeys.length, 32, 'ledger must have exactly 32 named NPCs');

  const npcList = namedKeys.map((nam, idx) => ({
    nam,
    love: 10 + idx,
    lust: 5 + (idx % 20),
    dom: idx - 5,
    rage: idx % 15,
    trust: 20 + idx,
    jealousy: idx % 10,
    trauma: idx % 8,
    purity: nam === 'Sydney' ? 75 : undefined,
    corruption: nam === 'Sydney' ? 12 : undefined,
  }));

  const cNpc = {};
  namedKeys.forEach((nam, idx) => {
    Object.defineProperty(cNpc, nam, {
      enumerable: true,
      get: () => npcList[idx],
    });
  });

  const host = createFakeHost({
    V: {
      passage: 'Domus Street',
      location: 'town',
      timeStamp: (14 * 3600) + (30 * 60),
      weather: 'lightPrecipitation',
      moonstate: 'evening',
      halloween: 1,
      pain: 45,
      stress: 2500,
      stressmax: 10000,
      trauma: 800,
      traumamax: 5000,
      tiredness: 600,
      arousal: 3200,
      arousalmax: 10000,
      control: 720,
      controlmax: 1000,
      purity: 880,
      awareness: 240,
      drunk: 180,
      drunkmax: 1000,
      drugged: 90,
      hallucinogen: 55,
      oxygen: 960,
      oxygenmax: 1200,
      allure: 4200,
      physique: 12000,
      physiquemax: 20000,
      willpower: 650,
      willpowermax: 1000,
      beauty: 7400,
      beautymax: 10000,
      upperwet: 160,
      lowerwet: 120,
      underupperwet: 80,
      underlowerwet: 40,
      worn: {
        over_upper: { variable: 'naked', name: 'naked', integrity: 0, integrity_max: 0 },
        over_lower: { variable: 'naked', name: 'naked', integrity: 0, integrity_max: 0 },
        upper: { variable: 'hoodie', name: 'hoodie', integrity: 90, integrity_max: 150 },
        lower: { variable: 'jeans', name: 'jeans', integrity: 50, integrity_max: 200 },
        under_upper: { variable: 'bra', name: 'plain bra', integrity: 70, integrity_max: 100 },
        under_lower: { variable: 'panties', name: 'panties', integrity: 60, integrity_max: 80 },
      },
      spray: 2,
      spraymax: 4,
      condoms: 7,
      player: {
        inventory: {
          sextoys: {
            lube: [
              { name: 'lube', uses: 3, carried: true },
              { name: 'lube', uses: 2, carried: true },
            ],
          },
        },
      },
      money: 12345, // £123.45
      rentMoney: 50000, // £500
      rentTime: 3,
      baileyRefusedToPay: 1,
      baileyRefusedToPayTotal: 75000, // £750
      rentThug: {
        anger: 3,
        angerCountdown: 2,
        traps: [{ location: 'domus', endTime: 999999 }],
      },
      NPCName: npcList,
      NPCNameList: namedKeys,
      per_npc: {
        anxious_guard: { name: 'Sam', name_known: 1 },
        hacker: { name: 'Mickey', name_known: 1 },
        manager: { name: 'Morgan', name_known: 1 },
        methodical_guard: { name: 'Alex', name_known: 0 },
        relaxed_guard: { name: 'Pat', name_known: 1 },
        scarred_inmate: { name: 'Rex', name_known: 1 },
        tattooed_inmate: { name: 'Vex', name_known: 0 },
        veteran_guard: { name: 'Cole', name_known: 1 },
      },
      mickeyName: 'Mickey',
      managerLove: 85,
      pubfame: {
        status: 'ready',
        tasksDone: ['river', 'gwylan', 'wren'],
      },
      pub_hack_job: 4,
      angel: 4,
      angelbuild: 75,
      fallenangel: 2,
      fallenbuild: 40,
      demon: 5,
      demonbuild: 90,
      wolfgirl: 6,
      wolfbuild: 100,
      cat: 3,
      catbuild: 55,
      cow: 2,
      cowbuild: 35,
      harpy: 5,
      birdbuild: 88,
      fox: 6,
      foxbuild: 95,
      crime: {
        assault: { current: 500, history: 1200, daily: 100, count: 2, countHistory: 5 },
        coercion: { current: 150, history: 300, daily: 0, count: 1, countHistory: 2 },
        destruction: { current: 200, history: 400, daily: 50, count: 1, countHistory: 3 },
        exposure: { current: 350, history: 700, daily: 0, count: 2, countHistory: 4 },
        obstruction: { current: 100, history: 250, daily: 0, count: 1, countHistory: 1 },
        prostitution: { current: 400, history: 900, daily: 0, count: 3, countHistory: 6 },
        resisting: { current: 250, history: 500, daily: 0, count: 1, countHistory: 2 },
        thievery: { current: 600, history: 1500, daily: 200, count: 4, countHistory: 9 },
        petty: { current: 120, history: 220, daily: 20, count: 2, countHistory: 4 },
        trespassing: { current: 330, history: 630, daily: 0, count: 2, countHistory: 5 },
        events: {},
      },
      farm: {
        beasts: { horses: 18, pigs: -10, cattle: 22, dogs: 15 },
        aggro: 45,
      },
      farm_stage: 9,
      wolfpacktrust: 24,
      wolfpackfear: 8,
      wolfpackharmony: 16,
      wolfpackferocity: 14,
      cool: 280,
      coolmax: 400,
      delinquency: 350,
      detention: 120,
      schoolrep: { crossdress: 3, herm: 2 },
      asylumstatus: 62,
      asylumsuspicion: 28,
      prison: {
        guards: 72,
        inmates: 64,
        hope: 48,
        reb: 35,
        attention: 20,
        anxious: 55,
        methodical: 42,
        relaxed: 68,
        veteran: 31,
        scarred: 77,
        tattooed: 29,
      },
      docks: { hired: 1, status: 58 },
      pirate_rank: 2,
      pirate_status: 66,
      pound: { status: 74 },
      stray_happiness: 82,
      orphan_hope: 32,
      orphan_reb: 19,
      fame: {
        sex: 420,
        prostitution: 310,
        rape: 150,
        bestiality: 80,
        exhibitionism: 640,
        pregnancy: 200,
        impreg: 100,
        scrap: 950,
        good: 1200,
        business: 780,
        pimp: 50,
        social: 890,
        model: 1100,
      },
      earSlime: { growth: 65, corruption: 40 },
      nestedList: ['alpha', 'beta'],
    },
    setup: {
      NPCNameList: namedKeys,
    },
    globals: {
      C: { npc: cNpc },
      Weather: {
        name: 'lightPrecipitation',
        precipitation: 'rain',
        temperature: 16.4,
        bloodMoon: true,
      },
    },
  });

  // Enrich fake Time object with DoL 0.5.13.8 date/season properties
  Object.assign(host.Time, {
    dayState: 'day',
    days: 18,
    year: 2024,
    month: 10,
    monthDay: 31,
    weekDayName: 'Thursday',
    season: 'autumn',
  });
  host.runScript('scripts/CE_locationLabelsZhCN.js');

  return { host, namedKeys, ledger };
}

test('Slice 1: Shared Readable Metrics Library covers all verified DoL 0.5.13.8 categories, all 40 NPCs, and safe custom dot-paths', () => {
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');
  const { host, namedKeys, ledger } = buildFullDoLHostState();

  // 1. All metric categories present with Chinese titles
  const categories = Registry.getMetricCategories();
  assert.deepEqual(
    categories.map(c => c.id),
    [
      'core_stats',
      'clothing_items',
      'economy_bailey',
      'npc_relations',
      'transformations',
      'crime',
      'fame_reputation',
      'time_scene',
      'custom',
    ],
  );
  assert.ok(categories.every(c => typeof c.title === 'string' && c.title.length > 0));

  // 2. Core stats & physiology (all 16 stats)
  const expectedCore = [
    ['pain', 45],
    ['stress', 2500],
    ['trauma', 800],
    ['tiredness', 600],
    ['arousal', 3200],
    ['control', 720],
    ['purity', 880],
    ['awareness', 240],
    ['drunk', 180],
    ['drugged', 90],
    ['hallucinogen', 55],
    ['oxygen', 960],
    ['allure', 4200],
    ['physique', 12000],
    ['willpower', 650],
    ['beauty', 7400],
  ];
  for (const [metricId, expectedVal] of expectedCore) {
    const res = Registry.readMetric({ metricId }, host.context);
    assert.equal(res.ok, true, `${metricId} read should succeed`);
    assert.equal(res.missing, false, `${metricId} should not be missing`);
    assert.equal(res.value, expectedVal, `${metricId} raw value mismatch`);
    assert.equal(typeof res.display, 'string');
    assert.ok(res.display.includes(String(expectedVal)), `${metricId} display "${res.display}" should contain value`);
  }

  // 3. Clothing wetness, worn integrity, and portable items
  assert.equal(Registry.readMetric({ metricId: 'upperwet' }, host.context).value, 160);
  assert.equal(Registry.readMetric({ metricId: 'lowerwet' }, host.context).value, 120);
  assert.equal(Registry.readMetric({ metricId: 'underupperwet' }, host.context).value, 80);
  assert.equal(Registry.readMetric({ metricId: 'underlowerwet' }, host.context).value, 40);
  assert.equal(Registry.readMetric({ metricId: 'clothing_wetness_max' }, host.context).value, 160);

  assert.equal(Registry.readMetric({ metricId: 'worn_upper_integrity' }, host.context).value, 90);
  assert.equal(Registry.readMetric({ metricId: 'worn_lower_integrity' }, host.context).value, 50);
  assert.equal(Registry.readMetric({ metricId: 'worn_under_upper_integrity' }, host.context).value, 70);
  assert.equal(Registry.readMetric({ metricId: 'worn_under_lower_integrity' }, host.context).value, 60);
  const lowestIntegrity = Registry.readMetric({ metricId: 'clothing_integrity_min' }, host.context);
  assert.equal(lowestIntegrity.value, 50);
  assert.ok(lowestIntegrity.display.includes('50'));

  const sprayRes = Registry.readMetric({ metricId: 'spray' }, host.context);
  assert.equal(sprayRes.value, 2);
  assert.ok(sprayRes.display.includes('2') && sprayRes.display.includes('4'));

  assert.equal(Registry.readMetric({ metricId: 'condoms' }, host.context).value, 7);
  const lubeRes = Registry.readMetric({ metricId: 'lube' }, host.context);
  assert.equal(lubeRes.value, 2);
  assert.ok(lubeRes.display.includes('2') && lubeRes.display.includes('5'));

  // 4. Economy, Bailey rent, debt & thug anger
  const moneyRes = Registry.readMetric({ metricId: 'money' }, host.context);
  assert.equal(moneyRes.value, 123.45);
  assert.equal(moneyRes.display, '£123.45');

  const rentMoneyRes = Registry.readMetric({ metricId: 'rent_money' }, host.context);
  assert.equal(rentMoneyRes.value, 500);
  assert.equal(rentMoneyRes.display, '£500');

  const rentTimeRes = Registry.readMetric({ metricId: 'rent_time' }, host.context);
  assert.equal(rentTimeRes.value, 3);
  assert.ok(rentTimeRes.display.includes('3'));

  const thugAngerRes = Registry.readMetric({ metricId: 'bailey_thug_anger' }, host.context);
  assert.equal(thugAngerRes.value, 3);
  assert.ok(thugAngerRes.display.includes('3'));

  const debtRes = Registry.readMetric({ metricId: 'bailey_debt_total' }, host.context);
  assert.equal(debtRes.value, 750);
  assert.equal(debtRes.display, '£750');

  assert.equal(Registry.readMetric({ metricId: 'bailey_refused_to_pay' }, host.context).value, 1);

  // 5. All 40 characters (32 named + 8 persistent) verified against 5-source ledger
  const allCharKeys = ledger.sources.characters_and_antiques.characters.map(c => c.npcKey);
  assert.equal(allCharKeys.length, 40);
  const npcMetric = Registry.getMetric('npc_stat');
  assert.ok(npcMetric, 'npc_stat metric must be registered');
  const npcOptionValues = npcMetric.params.find(p => p.key === 'npc').options.map(o => o.value);
  for (const key of allCharKeys) {
    assert.ok(npcOptionValues.includes(key), `npc_stat must cover character "${key}"`);
  }

  // Read every single one of the 32 named NPCs
  namedKeys.forEach((nam, idx) => {
    const r = Registry.readMetric({ metricId: 'npc_stat', params: { npc: nam, stat: 'love' } }, host.context);
    assert.equal(r.ok, true);
    assert.equal(r.missing, false);
    assert.equal(r.value, 10 + idx, `named NPC ${nam} love mismatch`);
  });

  // Read every single one of the 8 persistent semi-named NPCs
  const persistentExpected = [
    ['anxious_guard', 55],
    ['methodical_guard', 42],
    ['relaxed_guard', 68],
    ['veteran_guard', 31],
    ['scarred_inmate', 77],
    ['tattooed_inmate', 29],
    ['manager', 85],
    ['hacker', 3],
  ];
  for (const [pKey, expectedVal] of persistentExpected) {
    const r = Registry.readMetric({ metricId: 'npc_stat', params: { npc: pKey, stat: 'love' } }, host.context);
    assert.equal(r.ok, true, `persistent NPC ${pKey} should read ok`);
    assert.equal(r.missing, false, `persistent NPC ${pKey} should not be missing`);
    assert.equal(r.value, expectedVal, `persistent NPC ${pKey} value mismatch`);
  }

  // Persistent NPC presence & known name
  const anxiousPresence = Registry.readMetric({ metricId: 'persistent_npc_presence', params: { npc: 'anxious_guard' } }, host.context);
  assert.equal(anxiousPresence.value, 1);
  assert.ok(anxiousPresence.display.includes('Sam'));

  // Searchability by Chinese & English names across named + persistent NPCs
  assert.ok(Registry.searchMetrics('罗宾').some(m => m.id === 'npc_stat'));
  assert.ok(Registry.searchMetrics('焦虑狱警').some(m => m.id === 'npc_stat'));
  assert.ok(Registry.searchMetrics('anxious_guard').some(m => m.id === 'npc_stat'));
  assert.ok(Registry.searchMetrics('米奇').some(m => m.id === 'npc_stat'));
  assert.ok(Registry.searchMetrics('办公室经理').some(m => m.id === 'npc_stat'));
  assert.ok(Registry.searchMetrics('象牙幽灵').some(m => m.id === 'npc_stat'));

  // 6. All 8 transformations (level + build points)
  const expectedTransforms = [
    ['transform_angel', 4, 75],
    ['transform_fallenangel', 2, 40],
    ['transform_demon', 5, 90],
    ['transform_wolf', 6, 100],
    ['transform_cat', 3, 55],
    ['transform_cow', 2, 35],
    ['transform_bird', 5, 88],
    ['transform_fox', 6, 95],
  ];
  for (const [metricId, level, build] of expectedTransforms) {
    const r = Registry.readMetric({ metricId }, host.context);
    assert.equal(r.ok, true);
    assert.equal(r.missing, false);
    assert.equal(r.value, level, `${metricId} level mismatch`);
    assert.ok(r.display.includes(String(level)) && r.display.includes(String(build)), `${metricId} display "${r.display}" must show level & build`);
  }
  assert.equal(
    Registry.readMetric({ metricId: 'transform_build_points', params: { transform: 'wolfbuild' } }, host.context).value,
    100,
  );

  // 7. Crimes (totals + individual DoL 0.5.13.8 crime types)
  assert.equal(Registry.readMetric({ metricId: 'crime_total_current' }, host.context).value, 3000);
  assert.equal(Registry.readMetric({ metricId: 'crime_total_history' }, host.context).value, 6600);
  assert.equal(
    Registry.readMetric({ metricId: 'crime_by_type', params: { crimeType: 'thievery', field: 'current' } }, host.context).value,
    600,
  );
  assert.equal(
    Registry.readMetric({ metricId: 'crime_by_type', params: { crimeType: 'assault', field: 'history' } }, host.context).value,
    1200,
  );
  assert.equal(
    Registry.readMetric({ metricId: 'crime_by_type', params: { crimeType: 'prostitution', field: 'count' } }, host.context).value,
    3,
  );

  // 8. All 9 regional reputations + all 13 town fames
  assert.equal(Registry.readMetric({ metricId: 'rep_farm', params: { stat: 'horses' } }, host.context).value, 18);
  assert.equal(Registry.readMetric({ metricId: 'rep_farm', params: { stat: 'aggro' } }, host.context).value, 45);
  assert.equal(Registry.readMetric({ metricId: 'rep_wolfpack', params: { stat: 'trust' } }, host.context).value, 24);
  assert.equal(Registry.readMetric({ metricId: 'rep_wolfpack', params: { stat: 'harmony' } }, host.context).value, 16);
  assert.equal(Registry.readMetric({ metricId: 'rep_school', params: { stat: 'cool' } }, host.context).value, 280);
  assert.equal(Registry.readMetric({ metricId: 'rep_school', params: { stat: 'delinquency' } }, host.context).value, 350);
  assert.equal(Registry.readMetric({ metricId: 'rep_asylum', params: { stat: 'status' } }, host.context).value, 62);
  assert.equal(Registry.readMetric({ metricId: 'rep_asylum', params: { stat: 'suspicion' } }, host.context).value, 28);
  assert.equal(Registry.readMetric({ metricId: 'rep_prison', params: { stat: 'guards' } }, host.context).value, 72);
  assert.equal(Registry.readMetric({ metricId: 'rep_prison', params: { stat: 'inmates' } }, host.context).value, 64);
  assert.equal(Registry.readMetric({ metricId: 'rep_docks', params: { stat: 'status' } }, host.context).value, 58);
  assert.equal(Registry.readMetric({ metricId: 'rep_pirates', params: { stat: 'status' } }, host.context).value, 66);
  assert.equal(Registry.readMetric({ metricId: 'rep_pirates', params: { stat: 'rank' } }, host.context).value, 2);
  assert.equal(Registry.readMetric({ metricId: 'rep_pound', params: { stat: 'status' } }, host.context).value, 74);
  assert.equal(Registry.readMetric({ metricId: 'rep_pound', params: { stat: 'stray_happiness' } }, host.context).value, 82);
  assert.equal(Registry.readMetric({ metricId: 'rep_orphanage', params: { stat: 'hope' } }, host.context).value, 32);
  assert.equal(Registry.readMetric({ metricId: 'rep_orphanage', params: { stat: 'reb' } }, host.context).value, 19);

  assert.equal(Registry.readMetric({ metricId: 'fame_stat', params: { fameType: 'exhibitionism' } }, host.context).value, 640);
  assert.equal(Registry.readMetric({ metricId: 'fame_stat', params: { fameType: 'good' } }, host.context).value, 1200);
  assert.equal(Registry.readMetric({ metricId: 'fame_stat', params: { fameType: 'model' } }, host.context).value, 1100);

  // 9. Time, scene, weather, blood moon & festival
  const passageRes = Registry.readMetric({ metricId: 'scene_passage' }, host.context);
  assert.equal(passageRes.value, 'Domus Street');
  assert.ok(passageRes.display.includes('多姆斯街'));

  const locRes = Registry.readMetric({ metricId: 'scene_location' }, host.context);
  assert.equal(locRes.value, 'town');
  assert.ok(locRes.display.includes('城镇'));

  const clockRes = Registry.readMetric({ metricId: 'game_clock' }, host.context);
  assert.equal(clockRes.value, 14 * 60 + 30);
  assert.ok(clockRes.display.includes('14:30'));

  assert.equal(Registry.readMetric({ metricId: 'game_hour' }, host.context).value, 14);
  const dateRes = Registry.readMetric({ metricId: 'game_date' }, host.context);
  assert.equal(dateRes.value, 18);
  assert.ok(dateRes.display.includes('18') && dateRes.display.includes('10月31日'));

  const seasonRes = Registry.readMetric({ metricId: 'game_season' }, host.context);
  assert.equal(seasonRes.value, 'autumn');
  assert.ok(seasonRes.display.includes('秋'));

  const weatherRes = Registry.readMetric({ metricId: 'game_weather' }, host.context);
  assert.equal(weatherRes.value, 'lightPrecipitation');
  assert.ok(weatherRes.display.includes('16'));

  const bloodMoonRes = Registry.readMetric({ metricId: 'blood_moon_status' }, host.context);
  assert.equal(bloodMoonRes.value, 1);
  assert.ok(bloodMoonRes.display.includes('血月'));

  const festivalRes = Registry.readMetric({ metricId: 'festival_status' }, host.context);
  assert.equal(festivalRes.value, 'halloween');
  assert.ok(festivalRes.display.includes('万圣节'));

  // 10. Safe read-only custom dot-path (valid, missing, and prototype-traversal blocked)
  const customValid1 = Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.earSlime.growth' } }, host.context);
  assert.equal(customValid1.ok, true);
  assert.equal(customValid1.missing, false);
  assert.equal(customValid1.value, 65);
  assert.equal(customValid1.display, '65');

  const customValid2 = Registry.readMetric({ metricId: 'custom_path', params: { path: '$earSlime.corruption' } }, host.context);
  assert.equal(customValid2.ok, true);
  assert.equal(customValid2.value, 40);

  const customValid3 = Registry.readMetric({ metricId: 'custom_path', params: { path: 'nestedList[1]' } }, host.context);
  assert.equal(customValid3.ok, true);
  assert.equal(customValid3.value, 'beta');
  assert.equal(customValid3.display, 'beta');

  // Missing / uninitialized nested path -> graceful "—", never throws
  const customMissing = Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.notInit.deep.value' } }, host.context);
  assert.equal(customMissing.ok, true);
  assert.equal(customMissing.missing, true);
  assert.equal(customMissing.value, undefined);
  assert.equal(customMissing.display, '—');

  // Empty host / completely missing state -> graceful "—" across built-in metrics too
  const emptyHost = createFakeHost({ V: {} });
  const missingPrison = Registry.readMetric({ metricId: 'rep_prison', params: { stat: 'guards' } }, emptyHost.context);
  assert.equal(missingPrison.ok, true);
  assert.equal(missingPrison.missing, true);
  assert.equal(missingPrison.display, '—');
  const missingThug = Registry.readMetric({ metricId: 'bailey_thug_anger' }, emptyHost.context);
  assert.equal(missingThug.ok, true);
  assert.equal(missingThug.missing, true);
  assert.equal(missingThug.display, '—');

  // Prototype traversal strictly blocked!
  const protoAttacks = [
    'V.__proto__.polluted',
    '__proto__',
    'V.earSlime.constructor.prototype',
    'V.constructor',
    'V.earSlime.toString',
    'V.earSlime.hasOwnProperty',
  ];
  for (const badPath of protoAttacks) {
    const r = Registry.readMetric({ metricId: 'custom_path', params: { path: badPath } }, host.context);
    assert.equal(r.missing, true, `prototype path "${badPath}" must not resolve a value`);
    assert.equal(r.value, undefined, `prototype path "${badPath}" must return undefined value`);
    assert.equal(r.display, '—', `prototype path "${badPath}" must display placeholder`);
  }
});

test('Slice 2: CE_YanlingSchema validates watcher metrics/custom_path safety and generates readable Chinese summaries', () => {
  const Schema = loadModule('scripts/CE_YanlingSchema.js');
  const Registry = loadModule('scripts/CE_YanlingRegistry.js');

  // Valid built-in & parameterized watchers
  const painWatcher = { name: '疼痛读数', kind: 'watcher', pinned: true, metric: { metricId: 'pain', params: {} } };
  assert.equal(Schema.validateYanling(painWatcher, Registry).ok, true);
  assert.equal(Schema.summarizeYanling(painWatcher, Registry), '实时监控：疼痛');

  const robinWatcher = {
    name: '罗宾好感',
    kind: 'watcher',
    metric: { metricId: 'npc_stat', params: { npc: 'Robin', stat: 'love' } },
  };
  assert.equal(Schema.validateYanling(robinWatcher, Registry).ok, true);
  assert.equal(Schema.summarizeYanling(robinWatcher, Registry), '实时监控：罗宾 · 好感');

  const guardWatcher = {
    name: '焦虑狱警信任',
    kind: 'watcher',
    metric: { metricId: 'npc_stat', params: { npc: 'anxious_guard', stat: 'trust' } },
  };
  assert.equal(Schema.validateYanling(guardWatcher, Registry).ok, true);
  assert.equal(Schema.summarizeYanling(guardWatcher, Registry), '实时监控：焦虑狱警 · 信任');

  const prisonWatcher = {
    name: '狱警好感',
    kind: 'watcher',
    metric: { metricId: 'rep_prison', params: { stat: 'guards' } },
  };
  assert.equal(Schema.validateYanling(prisonWatcher, Registry).ok, true);
  assert.equal(Schema.summarizeYanling(prisonWatcher, Registry), '实时监控：监狱声望 · 狱警好感');

  const customWatcher = {
    name: '耳史莱姆成长',
    kind: 'watcher',
    metric: { metricId: 'custom_path', params: { path: 'V.earSlime.growth' } },
  };
  assert.equal(Schema.validateYanling(customWatcher, Registry).ok, true);
  assert.equal(Schema.summarizeYanling(customWatcher, Registry), '实时监控：自定义路径 (V.earSlime.growth)');

  // Parameterized condition summary works cleanly for Auto-Guard #6 too
  assert.equal(
    Schema.summarizeCondition({ metricId: 'npc_stat', params: { npc: 'Robin', stat: 'love' }, op: '>=', value: 50 }, Registry),
    '罗宾 · 好感 大于等于 50',
  );

  // Rejects unknown metricId, invalid param option, empty custom_path, and prototype-traversal custom_path
  assert.equal(
    Schema.validateYanling({ name: '无效指标', kind: 'watcher', metric: { metricId: 'does_not_exist' } }, Registry).ok,
    false,
  );
  assert.equal(
    Schema.validateYanling({ name: '非法NPC', kind: 'watcher', metric: { metricId: 'npc_stat', params: { npc: 'GhostNpc', stat: 'love' } } }, Registry).ok,
    false,
  );
  assert.equal(
    Schema.validateYanling({ name: '空路径', kind: 'watcher', metric: { metricId: 'custom_path', params: { path: '   ' } } }, Registry).ok,
    false,
  );
  const protoCheck = Schema.validateYanling(
    { name: '原型链注入', kind: 'watcher', metric: { metricId: 'custom_path', params: { path: 'V.__proto__.polluted' } } },
    Registry,
  );
  assert.equal(protoCheck.ok, false);
  assert.ok(protoCheck.errors.some(e => e.includes('原型链')));
});

function createStrictDom() {
  class StrictEl {
    constructor(tagName) {
      this.tagName = String(tagName || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.attributes = Object.create(null);
      this.children = [];
      this.parentNode = null;
      this._textContent = '';
      this._listeners = new Map();
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.type = '';
      this.placeholder = '';
    }

    get firstChild() {
      return this.children[0] || null;
    }

    get textContent() {
      if (this.children.length > 0) {
        return this.children.map(c => c.textContent).join('');
      }
      return this._textContent;
    }

    set textContent(val) {
      this._textContent = String(val ?? '');
      for (const child of this.children) child.parentNode = null;
      this.children = [];
    }

    get innerHTML() {
      throw new Error('innerHTML read forbidden in strict DOM test');
    }

    set innerHTML(_val) {
      throw new Error('innerHTML write forbidden — CE_YanlingUI must use pure controlled DOM');
    }

    appendChild(child) {
      if (!child) return child;
      if (child.parentNode && child.parentNode !== this) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    }

    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }

    setAttribute(k, v) {
      const key = String(k);
      const val = String(v);
      this.attributes[key] = val;
      if (key === 'id') this.id = val;
      if (key === 'class') this.className = val;
      if (key === 'value') this.value = val;
    }

    getAttribute(k) {
      const key = String(k);
      if (key === 'id' && this.id) return this.id;
      if (key === 'class' && this.className) return this.className;
      return Object.prototype.hasOwnProperty.call(this.attributes, key) ? this.attributes[key] : null;
    }

    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }

    dispatchEvent(ev) {
      const event = Object.assign({ target: this, currentTarget: this, preventDefault() {} }, ev);
      const list = this._listeners.get(event.type) || [];
      for (const fn of list.slice()) fn(event);
      const prop = this[`on${event.type}`];
      if (typeof prop === 'function') prop(event);
    }

    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: 'click' });
    }

    setInput(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'input' });
    }

    setChange(val) {
      this.value = String(val);
      this.dispatchEvent({ type: 'change' });
    }

    setChecked(flag) {
      this.checked = Boolean(flag);
      this.dispatchEvent({ type: 'change' });
    }

    matches(selector) {
      const sel = String(selector || '').trim();
      const parts = sel.match(/^(?:[a-zA-Z0-9_-]+)?(?:#[a-zA-Z0-9_-]+|\.[a-zA-Z0-9_-]+|\[[^\]]+\])*$/);
      if (!parts) return false;
      const tagMatch = sel.match(/^([a-zA-Z0-9_-]+)/);
      if (tagMatch && this.tagName !== tagMatch[1].toUpperCase()) return false;
      const idMatch = sel.match(/#([a-zA-Z0-9_-]+)/);
      if (idMatch && this.id !== idMatch[1]) return false;
      const clsMatches = [...sel.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
      const classSet = new Set(String(this.className || '').split(/\s+/).filter(Boolean));
      for (const m of clsMatches) {
        if (!classSet.has(m[1])) return false;
      }
      const attrMatches = [...sel.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)];
      for (const m of attrMatches) {
        const attrVal = this.getAttribute(m[1]);
        if (m[2] !== undefined) {
          if (attrVal !== m[2]) return false;
        } else if (attrVal === null) {
          return false;
        }
      }
      return true;
    }

    querySelectorAll(selector) {
      const chain = String(selector || '').trim().split(/\s+/).filter(Boolean);
      if (chain.length === 0) return [];
      const findMatching = (roots, singleSel) => {
        const found = [];
        const seen = new Set();
        const walk = node => {
          for (const child of node.children) {
            if (child.matches(singleSel) && !seen.has(child)) {
              seen.add(child);
              found.push(child);
            }
            walk(child);
          }
        };
        for (const r of roots) walk(r);
        return found;
      };
      let current = [this];
      for (const part of chain) {
        current = findMatching(current, part);
      }
      return current;
    }

    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  }

  const body = new StrictEl('body');
  return {
    document: {
      body,
      createElement: tag => new StrictEl(tag),
      getElementById: id => body.querySelector(`#${id}`),
      querySelector: sel => body.querySelector(sel),
      querySelectorAll: sel => body.querySelectorAll(sel),
    },
  };
}

function mountYanlingHostWithStrictDom() {
  const { document: doc } = createStrictDom();
  const { host: baseHost } = buildFullDoLHostState();
  const storage = createStorage();
  const host = createFakeHost({
    document: doc,
    localStorage: storage,
    V: baseHost.V,
    setup: baseHost.setup,
    globals: {
      C: baseHost.context.C,
      Weather: baseHost.context.Weather,
    },
  });
  Object.assign(host.Time, {
    dayState: 'day',
    days: 18,
    year: 2024,
    month: 10,
    monthDay: 31,
    weekDayName: 'Thursday',
    season: 'autumn',
  });
  host.runScript('scripts/CE_locationLabelsZhCN.js');
  host.runScript('scripts/CE_YanlingSchema.js');
  host.runScript('scripts/CE_YanlingRegistry.js');
  host.runScript('scripts/CE_YanlingRuntime.js');
  host.runScript('scripts/CE_YanlingStore.js');
  host.runScript('scripts/CE_YanlingUI.js');
  return { host, doc };
}

test('Slice 3: Main panel supports zero-code State Watcher creation, IME-safe metric search, live preview, custom dot-path, CRUD, and XSS safety', () => {
  const { host, doc } = mountYanlingHostWithStrictDom();

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);
  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);

  // 1. Open State Watcher creator from main panel toolbar
  const newWatcherBtn = panelRoot.querySelector('button[data-action="new-watcher"]');
  assert.ok(newWatcherBtn, '+ 新建状态监控 button must exist in main panel toolbar');
  newWatcherBtn.click();

  // 2. Category filter + IME-safe Chinese search keeps exact input DOM node mounted
  const metricSearch = panelRoot.querySelector('input[data-role="metric-search"]');
  const metricCatSelect = panelRoot.querySelector('select[data-role="metric-category"]');
  assert.ok(metricSearch, 'metric search input must exist');
  assert.ok(metricCatSelect, 'metric category select must exist');

  metricSearch.setInput('焦虑狱警');
  assert.equal(panelRoot.querySelector('input[data-role="metric-search"]'), metricSearch, 'metric search input must stay mounted across typing');
  const selectNpcMetricBtn = panelRoot.querySelector('button[data-action="select-metric"][data-metric-id="npc_stat"]');
  assert.ok(selectNpcMetricBtn, 'searching 焦虑狱警 must surface npc_stat metric');
  selectNpcMetricBtn.click();

  // Live preview immediately displays current real-time reading for anxious_guard (55 / 100)
  const previewBox = panelRoot.querySelector('.CE-yanling-watcher-preview');
  assert.ok(previewBox, 'watcher live preview box must render');
  assert.ok(previewBox.textContent.includes('55'), `live preview should display 55, got: ${previewBox.textContent}`);

  // Change NPC param to Robin -> live preview updates immediately
  const npcSelect = panelRoot.querySelector('select[data-metric-param-key="npc"]');
  assert.ok(npcSelect, 'NPC parameter select must render');
  npcSelect.setChange('Robin');
  assert.ok(previewBox.textContent.includes('罗宾'), `preview should reflect Robin, got: ${previewBox.textContent}`);

  // Fill watcher name (with XSS payload to verify pure textContent escaping) & save
  const xssTitle = '<img src=x onerror="globalThis.__wXss=1">罗宾好感监控';
  panelRoot.querySelector('input[data-field="watcher-name"]').setInput(xssTitle);
  panelRoot.querySelector('button[data-action="save-watcher-builder"]').click();

  // Zero XSS, zero raw Wikifier
  assert.equal(host.wikified.length, 0);
  assert.equal(host.context.__wXss, undefined);
  assert.equal(panelRoot.querySelectorAll('img').length, 0);

  // Watcher card shows 状态监控 badge, Chinese summary, and live real-time value pill
  const cards = panelRoot.querySelectorAll('.CE-yanling-card');
  assert.equal(cards.length, 1);
  assert.equal(cards[0].getAttribute('data-yanling-kind'), 'watcher');
  assert.ok(cards[0].textContent.includes('状态监控'));
  assert.ok(cards[0].textContent.includes('罗宾好感监控'));
  assert.ok(cards[0].querySelector('.CE-yanling-watcher-live-value'), 'watcher card must render live value pill');

  // One-click preview refresh updates feedback bar & card live value after state mutates
  const robinIdx = host.V.NPCNameList.indexOf('Robin');
  host.V.NPCName[robinIdx].love = 99;
  cards[0].querySelector('button[data-action="preview-watcher"]').click();
  assert.ok(panelRoot.querySelector('.CE-yanling-watcher-live-value').textContent.includes('99'));
  assert.ok(panelRoot.querySelector('.CE-yanling-feedback').textContent.includes('99'));

  // 3. Create a custom_path watcher for a missing nested path -> graceful "—", no throw
  panelRoot.querySelector('button[data-action="new-watcher"]').click();
  panelRoot.querySelector('select[data-role="metric-category"]').setChange('custom');
  panelRoot.querySelector('button[data-action="select-metric"][data-metric-id="custom_path"]').click();
  panelRoot.querySelector('input[data-metric-param-key="path"]').setInput('V.uninitializedMod.deepVal');
  assert.ok(panelRoot.querySelector('.CE-yanling-watcher-preview').textContent.includes('—'));
  panelRoot.querySelector('input[data-field="watcher-name"]').setInput('冷门模组监控');
  panelRoot.querySelector('button[data-action="save-watcher-builder"]').click();

  // 4. Reject prototype-traversal path inside the UI form cleanly
  panelRoot.querySelector('button[data-action="new-watcher"]').click();
  panelRoot.querySelector('select[data-role="metric-category"]').setChange('custom');
  panelRoot.querySelector('button[data-action="select-metric"][data-metric-id="custom_path"]').click();
  panelRoot.querySelector('input[data-metric-param-key="path"]').setInput('V.__proto__.polluted');
  panelRoot.querySelector('input[data-field="watcher-name"]').setInput('非法监控');
  panelRoot.querySelector('button[data-action="save-watcher-builder"]').click();
  assert.ok(panelRoot.querySelector('.CE-yanling-errors').textContent.includes('原型链'));
  assert.equal(host.setup.CEYanlingStore.list({ kind: 'watcher' }).length, 2);
  panelRoot.querySelector('button[data-action="cancel-watcher-builder"]').click();

  // 5. Card CRUD: duplicate, reorder (move-up/down), edit, toggle pin, delete
  const cards2 = panelRoot.querySelectorAll('.CE-yanling-card');
  assert.equal(cards2.length, 2);
  cards2[1].querySelector('button[data-action="edit"]').click();
  panelRoot.querySelector('input[data-metric-param-key="path"]').setInput('V.earSlime.growth');
  assert.ok(panelRoot.querySelector('.CE-yanling-watcher-preview').textContent.includes('65'));
  panelRoot.querySelector('button[data-action="save-watcher-builder"]').click();
  assert.ok(panelRoot.querySelectorAll('.CE-yanling-card')[1].textContent.includes('65'));

  panelRoot.querySelectorAll('.CE-yanling-card')[1].querySelector('button[data-action="duplicate"]').click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-card').length, 3);

  panelRoot.querySelectorAll('.CE-yanling-card')[2].querySelector('button[data-action="move-up"]').click();
  assert.ok(panelRoot.querySelectorAll('.CE-yanling-card-title')[1].textContent.includes('副本'));

  panelRoot.querySelectorAll('.CE-yanling-card')[1].querySelector('button[data-action="delete"]').click();
  assert.equal(panelRoot.querySelectorAll('.CE-yanling-card').length, 2);
});

test('Slice 4: Sidebar compact State Watcher strip auto-refreshes on :passagedisplay, Action execution, and Undo with missing-var resilience & XSS safety', () => {
  const { host, doc } = mountYanlingHostWithStrictDom();

  const panelRoot = doc.createElement('div');
  panelRoot.id = 'CE-yanling-panel-root';
  doc.body.appendChild(panelRoot);

  const sidebarRoot = doc.createElement('div');
  sidebarRoot.id = 'CE-yanling-sidebar-root';
  doc.body.appendChild(sidebarRoot);

  const store = host.setup.CEYanlingStore;
  const runtime = host.setup.CEYanlingRuntime;

  // Create 3 pinned watchers (pain, scene_passage, missing custom_path) + 1 unpinned watcher + 1 pinned action
  const wPain = store.create({
    name: '<script>globalThis.__sbXss=1</script>当前疼痛',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'pain', params: {} },
  });
  const wPassage = store.create({
    name: '当前场景',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'scene_passage', params: {} },
  });
  const wMissing = store.create({
    name: '未初始化变量',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'custom_path', params: { path: 'V.missingSub.nested' } },
  });
  store.create({
    name: '未钉选监控',
    kind: 'watcher',
    pinned: false,
    metric: { metricId: 'money', params: {} },
  });
  const actionPainZero = store.create({
    name: '一键止痛',
    kind: 'action',
    pinned: true,
    steps: [{ blockId: 'core_set_stat', params: { stat: 'pain', mode: 'set', value: 0 } }],
  });
  assert.equal(wPain.ok, true);
  assert.equal(wPassage.ok, true);
  assert.equal(wMissing.ok, true);
  assert.equal(actionPainZero.ok, true);

  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  // 1. Sidebar compact watcher strip displays exactly the 3 pinned watchers in order
  const rows = sidebarRoot.querySelectorAll('.CE-yanling-watcher-row');
  assert.equal(rows.length, 3, 'sidebar strip must render exactly 3 pinned watchers');
  assert.ok(rows[0].querySelector('.CE-yanling-watcher-label').textContent.includes('当前疼痛'));
  assert.ok(rows[0].querySelector('.CE-yanling-watcher-value').textContent.includes('45'));
  assert.ok(rows[1].querySelector('.CE-yanling-watcher-value').textContent.includes('多姆斯街'));
  assert.equal(rows[2].querySelector('.CE-yanling-watcher-value').textContent, '—');

  // Strict XSS & no inline inputs in sidebar
  assert.equal(host.wikified.length, 0);
  assert.equal(host.context.__sbXss, undefined);
  assert.equal(sidebarRoot.querySelectorAll('script').length, 0);
  assert.equal(sidebarRoot.querySelectorAll('input').length, 0);
  assert.equal(sidebarRoot.querySelectorAll('select').length, 0);

  // 2. Passage transition (:passagedisplay) auto-refreshes both sidebar strip and main panel watcher cards
  host.V.pain = 135;
  host.V.passage = 'Bedroom';
  host.V.missingSub = { nested: '已就绪' };
  host.trigger(':passagedisplay');

  const rowsAfterPassage = sidebarRoot.querySelectorAll('.CE-yanling-watcher-row');
  assert.ok(rowsAfterPassage[0].querySelector('.CE-yanling-watcher-value').textContent.includes('135'));
  assert.ok(rowsAfterPassage[1].querySelector('.CE-yanling-watcher-value').textContent.includes('卧室'));
  assert.equal(rowsAfterPassage[2].querySelector('.CE-yanling-watcher-value').textContent, '已就绪');

  const painCardInPanel = panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${wPain.item.id}"]`);
  assert.ok(painCardInPanel.querySelector('.CE-yanling-watcher-live-value').textContent.includes('135'));

  // 3. Clicking pinned Action Yanling in sidebar immediately refreshes pinned State Watchers!
  sidebarRoot.querySelector('button.CE-yanling-sidebar-btn').click();
  assert.equal(host.V.pain, 0);
  assert.ok(
    sidebarRoot.querySelectorAll('.CE-yanling-watcher-row')[0].querySelector('.CE-yanling-watcher-value').textContent.includes('0 / 200'),
    'sidebar pain watcher must immediately refresh to 0 / 200 after executing pain-zero action',
  );
  assert.ok(
    panelRoot.querySelector(`.CE-yanling-card[data-yanling-id="${wPain.item.id}"] .CE-yanling-watcher-live-value`).textContent.includes('0 / 200'),
    'main panel pain watcher card must immediately refresh to 0 / 200',
  );

  // 4. Clicking sidebar quick-Undo immediately refreshes pinned State Watchers back to 135!
  sidebarRoot.querySelector('button[data-action="sidebar-undo"]').click();
  assert.equal(host.V.pain, 135);
  assert.ok(
    sidebarRoot.querySelectorAll('.CE-yanling-watcher-row')[0].querySelector('.CE-yanling-watcher-value').textContent.includes('135'),
    'sidebar pain watcher must immediately refresh back to 135 after Undo',
  );

  // 5. Direct programmatic runtime.executeAction / undoLastAction also auto-refreshes sidebar watchers
  runtime.executeAction(actionPainZero.item, { host: host.context });
  assert.ok(
    sidebarRoot.querySelectorAll('.CE-yanling-watcher-row')[0].querySelector('.CE-yanling-watcher-value').textContent.includes('0 / 200'),
    'programmatic executeAction must refresh pinned watchers',
  );
  runtime.undoLastAction(host.context);
  assert.ok(
    sidebarRoot.querySelectorAll('.CE-yanling-watcher-row')[0].querySelector('.CE-yanling-watcher-value').textContent.includes('135'),
    'programmatic undoLastAction must refresh pinned watchers',
  );

  // 6. When only watchers are pinned (unpin action), sidebar does not show empty placeholder
  store.togglePin(actionPainZero.item.id, false);
  host.setup.CEYanlingUI.refreshSidebars(host.context);
  assert.equal(sidebarRoot.querySelectorAll('.CE-yanling-watcher-row').length, 3);
  assert.equal(sidebarRoot.querySelector('.CE-yanling-sidebar-empty'), null);
});

test('Slice 5: Edge-case resilience (overdue rent, naked slots, persistent fallback, throwing metric, custom_path types & value-level XSS)', () => {
  const { host, doc } = mountYanlingHostWithStrictDom();
  const Registry = host.setup.CEYanlingRegistry;

  // Overdue rent, normal moon, non-festival, naked worn slots, boolean/object/function custom vars, XSS value
  host.V.rentTime = -4;
  host.V.moonstate = 0;
  host.context.Weather.bloodMoon = false;
  delete host.V.halloween;
  host.V.worn = {
    upper: { variable: 'naked', name: 'naked', integrity: 0 },
    lower: { variable: 'naked', name: 'naked', integrity: 0 },
  };
  host.V.flagTrue = true;
  host.V.flagFalse = false;
  host.V.fnSecret = () => 'should-never-run';
  host.V.xssValue = '<img src=x onerror="globalThis.__valXss=1">危险值';

  const overdueRes = Registry.readMetric({ metricId: 'rent_time' }, host.context);
  assert.equal(overdueRes.value, -4);
  assert.ok(overdueRes.display.includes('逾期') && overdueRes.display.includes('4'));

  const normalMoon = Registry.readMetric({ metricId: 'blood_moon_status' }, host.context);
  assert.equal(normalMoon.value, 0);
  assert.equal(normalMoon.display, '正常月相');

  const noFest = Registry.readMetric({ metricId: 'festival_status' }, host.context);
  assert.equal(noFest.value, 'none');
  assert.equal(noFest.display, '非节日');

  const nakedMin = Registry.readMetric({ metricId: 'clothing_integrity_min' }, host.context);
  assert.equal(nakedMin.ok, true);
  assert.equal(nakedMin.missing, true);
  assert.equal(nakedMin.display, '—');

  // Persistent NPC falls back cleanly to V.per_npc when V.prison is absent
  delete host.V.prison;
  host.V.per_npc.anxious_guard.trust = 37;
  const fallbackGuard = Registry.readMetric({ metricId: 'npc_stat', params: { npc: 'anxious_guard', stat: 'trust' } }, host.context);
  assert.equal(fallbackGuard.ok, true);
  assert.equal(fallbackGuard.missing, false);
  assert.equal(fallbackGuard.value, 37);

  // custom_path boolean, function-blocked, empty, out-of-bounds array index
  assert.equal(Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.flagTrue' } }, host.context).display, '是');
  assert.equal(Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.flagFalse' } }, host.context).display, '否');
  const fnRes = Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.fnSecret' } }, host.context);
  assert.equal(fnRes.ok, false);
  assert.equal(fnRes.blocked, true);
  assert.equal(fnRes.display, '—');
  assert.equal(Registry.readMetric({ metricId: 'custom_path', params: { path: '' } }, host.context).ok, false);
  assert.equal(Registry.readMetric({ metricId: 'custom_path', params: { path: 'V.nestedList[99]' } }, host.context).missing, true);

  // Throwing custom metric is caught gracefully and never crashes callers
  Registry.registerMetric({
    id: 'test_throwing_metric',
    category: 'custom',
    label: '异常测试指标',
    read() {
      throw new Error('boom');
    },
  });
  const errReading = Registry.readMetric({ metricId: 'test_throwing_metric' }, host.context);
  assert.equal(errReading.ok, false);
  assert.equal(errReading.missing, true);
  assert.equal(errReading.display, '—');
  assert.ok(errReading.error.includes('boom'));
  Registry.unregisterMetric('test_throwing_metric');

  // Value-level XSS payload read via custom_path renders safely in both panel and sidebar
  host.setup.CEYanlingStore.create({
    name: '值注入测试',
    kind: 'watcher',
    pinned: true,
    metric: { metricId: 'custom_path', params: { path: 'V.xssValue' } },
  });
  const panelRoot = doc.createElement('div');
  const sidebarRoot = doc.createElement('div');
  doc.body.appendChild(panelRoot);
  doc.body.appendChild(sidebarRoot);
  host.setup.CEYanlingUI.renderMainPanel(panelRoot, host.context);
  host.setup.CEYanlingUI.renderSidebar(sidebarRoot, host.context);

  assert.equal(host.context.__valXss, undefined);
  assert.equal(panelRoot.querySelectorAll('img').length, 0);
  assert.equal(sidebarRoot.querySelectorAll('img').length, 0);
  assert.ok(sidebarRoot.querySelector('.CE-yanling-watcher-value').textContent.includes('危险值'));
});
