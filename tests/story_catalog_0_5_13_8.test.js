const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const childProcess = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const schema = require('../scripts/CE_StoryRecipeSchema.js');

test('Slice 2: build_story_catalog_0_5_13_8.py --extract-from extracts deterministically on synthetic DoL fixture', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-catalog-extract-'));
  try {
    const gameDir = path.join(tmpDir, 'game');
    for (const dir of [
      '04-Variables',
      'base-debug',
      'base-system',
      'flavour-text-generators',
      'overworld-town/loc-temple',
      'overworld-town/loc-museum',
      'overworld-town/loc-street',
      'overworld-town/special-nightmares',
      'special-fishing/pier',
    ]) {
      fs.mkdirSync(path.join(gameDir, dir), { recursive: true });
    }

    fs.writeFileSync(path.join(gameDir, '04-Variables', 'variables-static.twee'), [
      ':: Variables Static',
      '<<set setup.NPCNameList to ["Robin", "Whitney"]>>',
      '<<set setup.perName to ["hacker", "manager"]>>',
      ':: Debug Ignored Vars',
      'should be ignored',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'base-debug', 'scene.twee'), [
      ':: Scene Viewer',
      'debug passage must be excluded',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'flavour-text-generators', 'seasonal-events.twee'), [
      ':: Ambient Weather And Seasonal Event Widgets [widget]',
      '<<widget "eventAmbient">>',
      '<<addinlineevent "rain_anywhere_1">>plain drizzle<</addinlineevent>>',
      '<<addinlineevent "rain_anystreet_1" 0.33>><<if !playerChastity()>>chastity check<</if>><</addinlineevent>>',
      '<</widget>>',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'overworld-town', 'loc-temple', 'main.twee'), [
      ':: Temple Chastity Removal',
      'owned by chastity-override, must be skipped in base-l1-catalog',
      ':: Temple Scriptorium',
      '<<set $location to "temple">><<if playerChastity()>>chastity branch<</if>>',
      ':: Temple Scriptorium 2',
      'pure continuation suffix must be skipped',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'overworld-town', 'loc-museum', 'painting-snake.twee'), [
      ':: Hopeless Cycle Ending S [ending]',
      'final ending passage must keep sandbox + allowCommit false',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'overworld-town', 'special-nightmares', 'main.twee'), [
      ':: Nightmare Test',
      'debug nightmare skipped',
      ':: Nightmare Eden',
      '<<nightmareStart>><<npc Eden>>',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'overworld-town', 'loc-street', 'widgets.twee'), [
      ':: Widgets Events Street [widget]',
      '<<widget "eventsstreet">>',
      '<<addevent "thugAmbush" 1>>',
      '<</widget>>',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'special-fishing', 'pier', 'main.twee'), [
      ':: Fishing Pier Wait',
      '<<set $location to "pier">>[[Wait|Fishing Pier Wait Loop]]',
      ':: Fishing Pier Wait Loop',
      '<<addinlineevent "whitneyBet" 1>><<npc Whitney>>[[Bet|Fishing Whitney Pier Bet]]<</addinlineevent>>',
      '<<addinlineevent "wait" 1>>nothing happens<</addinlineevent>>',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'base-system', 'sleep.twee'), [
      ':: Widgets Sleep [widget]',
      '<<widget "setSlimeSleepEvents">>ok<</widget>>',
    ].join('\n'), 'utf8');

    fs.writeFileSync(path.join(gameDir, 'base-system', 'transformations.twee'), [
      ':: Transformation Widgets [widget]',
      '<<widget "angelTransform">>ok<</widget>>',
    ].join('\n'), 'utf8');

    const outA = path.join(tmpDir, 'base-a.json');
    const outB = path.join(tmpDir, 'base-b.json');
    for (const outPath of [outA, outB]) {
      childProcess.execFileSync('python3', [
        path.join(ROOT, 'tools', 'build_story_catalog_0_5_13_8.py'),
        '--extract-from', tmpDir,
        '--output', outPath,
      ], { stdio: 'pipe' });
    }
    assert.equal(fs.readFileSync(outA, 'utf8'), fs.readFileSync(outB, 'utf8'));

    const catalog = JSON.parse(fs.readFileSync(outA, 'utf8'));
    assert.equal(catalog.schemaVersion, 2);
    assert.equal(catalog.gameVersion, '0.5.13.8');
    const validation = schema.validateCatalog(catalog.events);
    assert.equal(validation.valid, true, JSON.stringify(validation.errors));

    const passages = new Set(catalog.events.map(e => e.trigger?.passage).filter(Boolean));
    assert.equal(passages.has('Temple Scriptorium'), true);
    assert.equal(passages.has('Temple Scriptorium 2'), false);
    assert.equal(passages.has('Temple Chastity Removal'), false);
    assert.equal(passages.has('Scene Viewer'), false);
    assert.equal(passages.has('Variables Static'), false);
    assert.equal(passages.has('Nightmare Test'), false);
    assert.equal(passages.has('Nightmare Eden'), true);

    const scriptorium = catalog.events.find(e => e.trigger?.passage === 'Temple Scriptorium');
    assert.equal(scriptorium.tags.includes('贞操带'), true);

    const ending = catalog.events.find(e => e.trigger?.passage === 'Hopeless Cycle Ending S');
    assert.ok(ending);
    assert.equal(ending.interactionForm, 'captivity-ending');
    assert.equal(ending.defaultMode, 'sandbox');
    assert.equal(ending.allowCommit, false);

    assert.equal(
      catalog.events.some(e => e.trigger?.kind === 'pool-pin' && e.trigger?.pool === 'eventAmbient'),
      false,
    );
    assert.equal(
      catalog.events.some(e => e.trigger?.kind === 'pool-pin' && e.trigger?.poolEventId === 'wait'),
      false,
    );
    assert.equal(
      catalog.events.some(e => e.trigger?.kind === 'pool-pin' && e.trigger?.pool === 'eventsstreet' && e.trigger?.poolEventId === 'thugAmbush'),
      true,
    );
    assert.equal(
      catalog.events.some(e => e.trigger?.kind === 'pool-pin' && e.trigger?.pool === 'Fishing Pier Wait Loop' && e.trigger?.poolEventId === 'whitneyBet'),
      true,
    );
    assert.equal(
      catalog.events.some(e => e.trigger?.kind === 'widget' && e.trigger?.widget === 'setSlimeSleepEvents'),
      true,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Slice 3: composed story-events.json and CE_StoryCatalog.js meet full 0.5.13.8 coverage, curation, and offline --check guarantees', () => {
  const registryPath = path.join(ROOT, 'story-events.json');
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  assert.equal(registry.schemaVersion, 2);
  assert.equal(registry.gameVersion, '0.5.13.8');

  const events = registry.events;
  assert.ok(events.length >= 1000 && events.length <= 2000, `expected 1000..2000 curated entries, got ${events.length}`);

  const validation = schema.validateCatalog(events);
  assert.equal(validation.valid, true, JSON.stringify(validation.errors));

  const seenIds = new Set();
  for (const event of events) {
    assert.equal(seenIds.has(event.eventId), false, `duplicate eventId: ${event.eventId}`);
    seenIds.add(event.eventId);
  }

  // All 7 canonical interaction forms must be populated
  const byForm = new Map();
  for (const form of schema.INTERACTION_FORM_IDS) {
    byForm.set(form, []);
  }
  for (const event of events) {
    assert.ok(byForm.has(event.interactionForm), `unexpected interactionForm: ${event.interactionForm}`);
    byForm.get(event.interactionForm).push(event);
  }
  for (const form of schema.INTERACTION_FORM_IDS) {
    assert.ok(byForm.get(form).length > 0, `interactionForm empty: ${form}`);
  }

  // All 32 Named NPCs + 8 Persistent NPCs + 8 creature archetypes covered
  const npcSet = new Set();
  const tagSet = new Set();
  for (const event of events) {
    const rawNpcs = event.setup?.npcs;
    const npcs = Array.isArray(rawNpcs)
      ? rawNpcs
      : (rawNpcs && typeof rawNpcs === 'object' ? Object.keys(rawNpcs) : []);
    for (const npc of npcs) npcSet.add(npc);
    for (const tag of event.tags || []) tagSet.add(tag);
  }
  const expectedNamedNpcs = [
    'Robin', 'Whitney', 'Kylar', 'Sydney', 'Avery', 'Gwylan', 'Eden', 'Alex',
    'Black Wolf', 'Great Hawk', 'Bailey', 'Leighton', 'Doren', 'River', 'Sirris',
    'Winter', 'Mason', 'Sam', 'Briar', 'Charlie', 'Darryl', 'Niki', 'Quinn',
    'Jordan', 'Harper', 'Landry', 'Remy', 'Wren', 'Morgan', 'Ivory Wraith',
    'Zephyr', 'Night Monster',
  ];
  for (const npc of expectedNamedNpcs) {
    assert.equal(npcSet.has(npc), true, `missing named NPC coverage: ${npc}`);
  }
  const expectedPersistentNpcs = [
    'hacker', 'manager', 'anxious_guard', 'methodical_guard',
    'relaxed_guard', 'veteran_guard', 'scarred_inmate', 'tattooed_inmate',
  ];
  for (const npc of expectedPersistentNpcs) {
    assert.equal(npcSet.has(npc), true, `missing persistent NPC coverage: ${npc}`);
  }
  for (const creatureTag of ['wraith', 'lurker', 'stray-dog', 'stray-cat', 'stray-fox', 'tentacle', 'plant-person', 'slime']) {
    assert.equal(tagSet.has(creatureTag), true, `missing creature tag coverage: ${creatureTag}`);
  }

  // Key 0.5.11 - 0.5.13.8 additions + 10 Nightmares + 8 Transformations + Pregnancy/Birth + Ear Slime + Captivity + 27 Endings
  const passages = new Set(events.map(e => e.trigger?.passage).filter(Boolean));
  const widgets = new Set(events.map(e => e.trigger?.widget).filter(Boolean));
  for (const reqPassage of [
    'Fishing Pier Wait', 'Fishing Beach Wait', 'Fishing Coast Path Wait',
    'Fishing Forest Lake Wait', 'Fishing Moor Wait', 'Bait Shop', 'Fishing Whitney Pier Bet',
    'Mine Job Mining', 'Mine Job Minecarts', 'Mine Job Cleaning', 'Mine Night', 'Mine Revolt',
    'Temple Scriptorium', 'Temple Calligraphy',
    'Park Pumpkin Practise', 'Park Pumpkin Competition',
    'Bus Thug Inspection Leave', 'Bus Thug Shakedown Leave', 'Bus Thug Extreme 2',
    'Manor Garden', 'Manor Hall', 'Manor Parents Room', 'Manor Tape',
    'Photo', 'Photo High Start',
    'Town Hall', 'Town Hall Ask',
    'GiveBirth', 'Pregnancy Birth Hospital', 'Childrens Home',
    'SleepSlimeEventObey', 'Prison Intro', 'Asylum Intro', 'Underground Intro',
    'Livestock Intro', 'Sewers Intro', 'Pirate Intro', 'Island', 'Tentacle World Intro',
    'Nightmare Eden', 'Nightmare Wraith', 'Nightmare Bird', 'Nightmare Harper',
    'Nightmare Corrupt Sydney', 'Nightmare Alex', 'Nightmare Witch',
    'Nightmare Gwylan', 'Nightmare Office', 'Nightmare Mine',
    'Nude Masturbation', 'Bath Masturbation',
  ]) {
    assert.equal(passages.has(reqPassage), true, `missing required passage entry: ${reqPassage}`);
  }
  for (const reqWidget of [
    'angelTransform', 'fallenTransform', 'demonTransform', 'wolfTransform',
    'catTransform', 'cowTransform', 'harpyTransform', 'foxTransform',
    'setSlimeSleepEvents', 'classRoomEarSlime', 'halloweenkylar',
  ]) {
    assert.equal(widgets.has(reqWidget), true, `missing required widget entry: ${reqWidget}`);
  }
  assert.equal(events.some(e => e.eventId === 'dol-0.5.13.8:passage:kylar-halloween-start'), false);
  const kylarHalloween = events.find(e => e.eventId === 'dol-0.5.13.8:widget:halloweenkylar');
  assert.ok(kylarHalloween, 'missing dol-0.5.13.8:widget:halloweenkylar');
  assert.deepEqual(kylarHalloween.trigger, { kind: 'widget', widget: 'halloweenkylar' });

  const endings = events.filter(e => String(e.trigger?.passage || '').startsWith('Hopeless Cycle Ending'));
  assert.equal(endings.length, 27, `expected exactly 27 Hopeless Cycle Endings, got ${endings.length}`);
  for (const ending of endings) {
    assert.equal(ending.interactionForm, 'captivity-ending');
    assert.equal(ending.defaultMode, 'sandbox');
    assert.equal(ending.allowCommit, false);
  }

  // Chastity override (70 standalone) + general tagged entries
  const standaloneChastity = events.filter(e => e.eventId.startsWith('dol-0.5.13.8:chastity:'));
  assert.equal(standaloneChastity.length, 70, `expected 70 standalone chastity entries, got ${standaloneChastity.length}`);
  const chastityTaggedGeneral = events.filter(
    e => !e.eventId.startsWith('dol-0.5.13.8:chastity:') && Array.isArray(e.tags) && e.tags.includes('贞操带'),
  );
  assert.ok(chastityTaggedGeneral.length >= 80, `expected >= 80 chastity-tagged general entries, got ${chastityTaggedGeneral.length}`);

  // All 9 legacy L2 adapters preserved intact
  const legacyPairs = [
    ['dol-0.5.10.12:dance-studio:dancing-lesson', 'CEStoryB1DancingLesson'],
    ['dol-0.5.10.12:dance-studio:heel-lesson', 'CEStoryD1HeelLesson'],
    ['dol-0.5.10.12:dance-studio:yoga-class', 'CEStoryB2YogaClass'],
    ['dol-0.5.10.12:soup-kitchen:maths-help', 'CEStoryC1SoupKitchenMaths'],
    ['dol-0.5.10.12:market:stall-rent', 'CEStoryD2StallRent'],
    ['dol-0.5.10.12:school-project:maths', 'CEStoryW2MathsProject'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-intro', 'CEStoryMineAdapter'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines', 'CEStoryMineAdapter'],
    ['dol-0.5.10.12:underground-entry-caves-mines-and-sewers:mines-escape', 'CEStoryMineAdapter'],
  ];
  const l2Events = events.filter(e => e.playabilityTier === 'L2');
  assert.ok(l2Events.length >= 9);
  for (const [id, adapterKey] of legacyPairs) {
    const match = l2Events.find(e => e.eventId === id);
    assert.ok(match, `missing legacy L2 event: ${id}`);
    assert.equal(match.trigger.kind, 'chain');
    assert.equal(match.adapterKey, adapterKey);
    assert.equal(match.trigger.adapterKey, adapterKey);
  }

  // Zero junk: no non-chastity eventAmbient fillers, no debug/template/var files, no encounter:misc leftovers
  assert.equal(
    events.some(
      e => e.trigger?.kind === 'pool-pin'
        && e.trigger?.pool === 'eventAmbient'
        && !e.eventId.startsWith('dol-0.5.13.8:chastity:'),
    ),
    false,
  );
  assert.equal(
    events.some(e => /^(?:base-debug|04-Variables|special-templates)\//.test(String(e.sourceFile || ''))),
    false,
  );
  assert.equal(
    events.some(e => e.groupId === 'encounter:misc'),
    false,
  );

  // CE_StoryCatalog.js API parity
  global.window = {};
  delete require.cache[require.resolve('../scripts/CE_StoryCatalog.js')];
  const catalogApi = require('../scripts/CE_StoryCatalog.js');
  assert.equal(catalogApi.SCHEMA_VERSION, 2);
  assert.equal(catalogApi.EVENTS.length, events.length);
  assert.equal(catalogApi.counts().total, events.length);
  assert.equal(catalogApi.tierCounts().L2, l2Events.length);
  assert.ok(catalogApi.tierCounts().L2 >= 9);
  assert.equal(catalogApi.enabledEvents().length, events.length);
  const progress = catalogApi.interactionFormProgress();
  assert.equal(Object.keys(progress).length, 7);
  assert.equal(Object.values(progress).reduce((sum, item) => sum + item.total, 0), events.length);
  delete global.window;

  // Deterministic offline verification check must exit 0
  childProcess.execFileSync('python3', [path.join(ROOT, 'tools', 'build_story_catalog.py'), '--check'], {
    cwd: ROOT,
    stdio: 'pipe',
  });
});
