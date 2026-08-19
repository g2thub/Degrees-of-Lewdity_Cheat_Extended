const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const EVIDENCE = path.join(ROOT, 'data/story/0.5.10.12/wave3-existing-safe-verification.json');

// These are deliberately planner-only profiles.  They prove the adapter contract
// accepts four representative save-progress shapes; they do not stand in for a
// host-passage execution matrix, so they cannot promote a node to verified.
const profiles = ['new', 'early', 'mid', 'late'];
const nodes = [
  {
    eventId: 'dol-0.5.10.12:dance-studio:dancing-lesson',
    adapter: require('../scripts/CE_StoryAdapter_B1_DancingLesson.js'),
    state: profile => ({ stress: 100, stressmax: 1000, arousal: 100, arousalmax: 1000,
      exposed: 0, money: 1200, danceskill: profile === 'late' ? 800 : 100,
      danceStudio: { intro: false, jobOffered: false, stage: profile === 'new' ? 0 : 4 },
      openingHours: true, hour: 12, minute: 0 }),
    options: {},
    contractTest: 'tests/story_planner_b1.test.js',
  },
  {
    eventId: 'dol-0.5.10.12:dance-studio:heel-lesson',
    adapter: require('../scripts/CE_StoryAdapter_D1_HeelLesson.js'),
    state: profile => ({ weekDay: profile === 'new' ? 3 : 5, feetType: 'heels', exposed: 0, money: 1200 }),
    options: {},
    contractTest: 'tests/story_adapter_d1.test.js',
  },
  {
    eventId: 'dol-0.5.10.12:dance-studio:yoga-class',
    adapter: require('../scripts/CE_StoryAdapter_B2_YogaClass.js'),
    state: profile => ({ weekDay: profile === 'new' ? 2 : 4, money: 2200 }),
    options: {},
    contractTest: 'tests/story_adapter_b2_yoga.test.js',
  },
  {
    eventId: 'dol-0.5.10.12:soup-kitchen:maths-help',
    adapter: require('../scripts/CE_StoryAdapter_C1_SoupKitchenMaths.js'),
    state: profile => ({ mathsproject: 'ongoing', mathsprojectdays: profile === 'new' ? 0 : 21,
      mathschance: 0, riverHelp: 0, riverExists: true, riverLove: 30,
      soupKitchenInit: 1, sourceOpen: true }),
    options: {},
    contractTest: 'tests/story_adapter_c1.test.js',
  },
  {
    eventId: 'dol-0.5.10.12:market:stall-rent',
    adapter: require('../scripts/CE_StoryAdapter_D2_StallRent.js'),
    state: profile => ({ dayState: 'dawn', stallRented: 0, exposed: 0, gagged: false,
      armsBothBound: false, money: 1500, hasFoodstuff: true, sourcePriorityClear: true,
      progressProfile: profile }),
    options: {},
    contractTest: 'tests/story_adapter_d2.test.js',
  },
];

test('existing safe-node evidence records the actual non-promotion boundary', () => {
  const evidence = JSON.parse(fs.readFileSync(EVIDENCE, 'utf8'));
  assert.equal(evidence.e2ePolicy, 'cancelled');
  assert.equal(evidence.promotionEligible, false);
  assert.equal(evidence.nodes.length, nodes.length);
  for (const node of evidence.nodes) {
    assert.deepEqual(node.fixtures.planner, profiles);
    assert.equal(node.fixtures.sourceStart, 'existing-unit-contract');
    assert.equal(node.fixtures.compensation, 'existing-unit-contract');
    assert.equal(node.verified, false);
    assert.ok(node.gaps.includes('four-fixture source-start-and-compensation matrix absent'));
  }
});

for (const node of nodes) {
  test(`${node.eventId} accepts new/early/mid/late planner fixtures`, () => {
    assert.equal(fs.existsSync(path.join(ROOT, node.contractTest)), true);
    for (const profile of profiles) {
      const result = node.adapter.resolvePlan(node.state(profile), node.options);
      assert.equal(result.ok, true, profile);
      assert.equal(result.eventId, node.eventId);
      assert.equal(result.storyStart, node.adapter.STORY_START);
    }
  });
}
