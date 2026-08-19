const test = require('node:test');
const assert = require('node:assert/strict');

const runtimeApi = require('../scripts/CE_StoryRuntime.js');
const adapters = [
  require('../scripts/CE_StoryAdapter_B1_DancingLesson.js'),
  require('../scripts/CE_StoryAdapter_D1_HeelLesson.js'),
  require('../scripts/CE_StoryAdapter_B2_YogaClass.js'),
  require('../scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js'),
  require('../scripts/CE_StoryAdapter_D2_StallRent.js'),
];

const profiles = ['new', 'early', 'mid', 'late'];

function makeRuntime(V, entry, start) {
  const handlers = new Map();
  const runtime = runtimeApi.createRuntime({
    roots: { V: () => V, T: () => ({}) }, gameVersion: () => '0.5.10.12',
    passageExists: name => [entry, start].includes(name), play() {}, passageTitle: value => value,
    on(event, handler) { handlers.set(event, handler); },
    off(event, handler) { if (handlers.get(event) === handler) handlers.delete(event); },
  });
  return { runtime, emit: (event, passage) => handlers.get(event)?.(passage) };
}

// These are host-shaped unit fixtures.  They intentionally invoke each public
// adapter.launch method with CE_StoryRuntime, so trigger snapshots and registered
// transaction compensation are exercised together rather than mocked separately.
function fixture(adapter, profile) {
  const mark = profiles.indexOf(profile) + 1;
  if (adapter.EVENT_ID.includes('dancing-lesson')) {
    const V = { stress: 100, stressmax: 1000, arousal: 100, arousalmax: 1000, exposed: 0,
      money: 1200, danceskill: 100 + mark, phase: 7, danceStudio: { intro: false, jobOffered: false, stage: 4 } };
    const time = { hour: 21, minute: mark };
    const { runtime, emit } = makeRuntime(V, adapter.ENTRY_PASSAGE, adapter.STORY_START);
    return { V, runtime, emit, adapter: {
      getV: () => V, time: () => time, openingHours: () => time.hour === 7,
      timeTransaction: () => ({ ok: true, changed: true, apply() { time.hour = 7; }, compensate() { time.hour = 21; } }),
      chargeMoney(amount) { V.money += amount; }, followPassageLink() { V.phase = 0; return true; },
    }};
  }
  if (adapter.EVENT_ID.includes('heel-lesson')) {
    const V = { phase: 7, money: 1100 + mark, exposed: 1, worn: { feet: { type: 'boots' } } };
    const time = { weekDay: 1, minute: mark };
    const { runtime, emit } = makeRuntime(V, adapter.ENTRY_PASSAGE, adapter.STORY_START);
    return { V, runtime, emit, adapter: {
      getV: () => V, absoluteTime: () => time, worn: () => V.worn, exposure: () => V.exposed,
      timeTransaction: () => ({ ok: true, changed: true, apply() { time.weekDay = 3; }, compensate() { time.weekDay = 1; } }),
      clothingTransaction: () => ({ ok: true, changed: true, apply() { V.exposed = 0; V.worn.feet.type = 'heels'; }, compensate() { V.exposed = 1; V.worn.feet.type = 'boots'; } }),
      sourceTimeCompensate: () => () => { time.minute = mark; }, chargeMoney(amount) { V.money += amount; },
      followPassageLink() { V.phase = 0; V.money -= 1200; time.minute += 30; return true; },
    }};
  }
  if (adapter.EVENT_ID.includes('yoga-class')) {
    const V = { money: 2000 + mark };
    const time = { weekDay: 1, marker: mark };
    const { runtime, emit } = makeRuntime(V, adapter.ENTRY_PASSAGE, adapter.STORY_START);
    return { V, runtime, emit, adapter: {
      getV: () => V, absoluteTime: () => time,
      timeTransaction: () => ({ ok: true, changed: true, apply() { time.weekDay = 2; }, compensate() { time.weekDay = 1; } }),
      followPassageLink: () => true,
    }};
  }
  if (adapter.EVENT_ID.includes('soup-kitchen')) {
    const V = { mathsproject: 'ongoing', mathsprojectdays: mark, mathschance: mark, river_help: 0,
      soup_kitchen_init: 1, phase: 8, phase2: 4, phaselast: 2, molestavoid: 0 };
    const River = { love: 10 };
    const { runtime, emit } = makeRuntime(V, adapter.ENTRY_PASSAGE, adapter.STORY_START);
    return { V, runtime, emit, adapter: {
      getV: () => V, river: () => River, sourceOpen: () => true,
      relationshipTransaction: () => ({ ok: true, changed: true, apply() { River.love = 30; }, compensate() { River.love = 10; } }),
      followPassageLink() { V.molestavoid = 1; V.phaselast = V.phase; V.phase = 0; V.phase2 = 0; return true; },
    }};
  }
  const V = { money: 1200 + mark, exposed: 1, daily: { stallRented: 0 }, foodstuff: { apple: { amount: 1 } } };
  const time = { marker: mark };
  const { runtime, emit } = makeRuntime(V, adapter.ENTRY_PASSAGE, adapter.STORY_START);
  return { V, runtime, emit, adapter: {
    getV: () => V, dayState: () => time.dawn ? 'dawn' : 'day', gagged: () => false, armsBothBound: () => false,
    hasFoodstuff: () => true, sourcePriorityClear: () => true,
    timeTransaction: () => ({ ok: true, changed: true, apply() { time.dawn = true; }, compensate() { delete time.dawn; } }),
    clothingTransaction: () => ({ ok: true, changed: true, apply() { V.exposed = 0; }, compensate() { V.exposed = 1; } }),
    inventoryTransaction: () => ({ ok: true, changed: false, readOnly: true, selected: { key: 'apple' }, apply() {}, compensate() {} }),
    chargeMoney(amount) { V.money += amount; },
    followPassageLink() { V.money -= 1500; V.daily.stallRented = 1; V.stall_money = 0; V.stall_stats = {}; return true; },
  }};
}

for (const adapter of adapters) {
  for (const profile of profiles) {
    test(`${adapter.EVENT_ID} ${profile}: source start commits and failed target compensates`, () => {
      const success = fixture(adapter, profile);
      assert.equal(adapter.launch({ runtime: success.runtime, adapter: success.adapter }).ok, true);
      success.emit(':passageinit', adapter.ENTRY_PASSAGE);
      success.emit(':passagestart', adapter.ENTRY_PASSAGE);
      assert.equal(success.emit(':passagedisplay', adapter.ENTRY_PASSAGE).status, 'triggered');
      assert.equal(success.emit(':passagedisplay', adapter.STORY_START).status, 'committed');

      const failure = fixture(adapter, profile);
      const before = structuredClone(failure.V);
      assert.equal(adapter.launch({ runtime: failure.runtime, adapter: failure.adapter }).ok, true);
      failure.emit(':passageinit', adapter.ENTRY_PASSAGE);
      failure.emit(':passagestart', adapter.ENTRY_PASSAGE);
      assert.equal(failure.emit(':passagedisplay', adapter.ENTRY_PASSAGE).status, 'triggered');
      failure.runtime.cancel('matrix-target-not-reached');
      assert.deepEqual(failure.V, before);
      assert.equal(failure.runtime.getPending(), null);
    });
  }
}
