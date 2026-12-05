const test = require('node:test');
const assert = require('node:assert/strict');
const tab = require('../scripts/CE_StoryEventsTab.js');
const schema = require('../scripts/CE_StoryRecipeSchema.js');
const policy = require('../scripts/CE_StoryVersionPolicy.js');
const sandboxMod = require('../scripts/CE_StorySandbox.js');
const poolPinMod = require('../scripts/CE_StoryPoolPin.js');
const widgetMod = require('../scripts/CE_StoryWidgetTrigger.js');
const chastityMod = require('../scripts/CE_StoryChastityOverride.js');
const runnerMod = require('../scripts/CE_StoryRecipeRunner.js');
const direct = require('../scripts/CE_StoryDirectEntryAdapter.js');

function browser() {
  const played = [];
  const wikified = [];
  const existing = new Set(['Bedroom', 'Domus Street', 'Fishing Pier Wait', 'Mine', 'Mine Intro', 'Mine Escape']);
  for (const event of tab.EVENT_DEFINITIONS) {
    for (const p of [
      event.storyStart,
      event.entryPassage,
      event.trigger?.passage,
      event.trigger?.entryPassage,
      event.trigger?.poolPassage,
      event.trigger?.storyStart,
      /\s/.test(event.trigger?.pool || '') ? event.trigger.pool : null,
    ]) {
      if (typeof p === 'string' && p.trim()) existing.add(p);
    }
  }
  const variables = {
    passage: 'Bedroom',
    location: 'home',
    timeStamp: 36000,
    money: 1000,
    stress: 0,
    worn: { genitals: { name: 'naked', type: ['naked'], integrity: 0 } },
    mine: { hope: 0, setup: { dust: 0 }, tunnel: {} },
    NPCList: [],
    NPCNameList: [],
  };
  const temporary = {};
  const state = {
    active: { title: 'Bedroom' },
    get passage() { return state.active.title; },
    variables,
    temporary,
  };
  const root = {
    setup: {
      CEStoryVersionPolicy: policy,
      CEStoryRecipeSchema: schema,
      CEStoryDirectEntry: direct,
      CEStoryPoolPin: poolPinMod,
      CEStoryWidgetTrigger: widgetMod,
      CEStoryChastityOverride: chastityMod,
    },
    StartConfig: { version: '0.5.13.8' },
    Story: { has: title => existing.has(title) },
    Engine: {
      play: title => {
        played.push(title);
        state.active.title = title;
        if (variables.eventPoolOverride) {
          temporary.eventpool = [{ name: variables.eventPoolOverride }];
        }
        return true;
      },
    },
    Macro: { has: () => true, get: () => true },
    Wikifier: Object.assign(
      function MockWikifier(_output, expr) {
        wikified.push(expr);
        if (variables.eventPoolOverride) {
          temporary.eventpool = [{ name: variables.eventPoolOverride }];
        }
      },
      {
        wikifyEval: expr => {
          wikified.push(expr);
          if (variables.eventPoolOverride) {
            temporary.eventpool = [{ name: variables.eventPoolOverride }];
          }
        },
      },
    ),
    State: state,
    V: variables,
    T: temporary,
    confirm: () => true,
  };
  root.SugarCube = { Story: root.Story, Engine: root.Engine, State: state, Macro: root.Macro, Wikifier: root.Wikifier };

  const sandbox = sandboxMod.createSandbox(root);
  const runner = runnerMod.createRunner(root, { sandbox });
  root.setup.CEStorySandbox = sandbox;
  root.setup.CEStoryRecipeRunner = runner;

  root.setup.CEStoryMineAdapter = {
    adapterFor: eventId => ({
      inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
      launch: () => {
        const event = tab.EVENT_DEFINITIONS.find(row => row.eventId === eventId);
        const entryPassage = event.title === 'Mines' ? 'Mine Return' : event.storyStart;
        played.push(entryPassage);
        return { ok: true, storyStart: event.storyStart, entryPassage };
      },
    }),
  };
  for (const event of tab.EVENT_DEFINITIONS.filter(item => item.playabilityTier === 'L2' && item.trigger?.kind === 'chain' && item.adapterKey && item.adapterKey !== 'CEStoryMineAdapter' && item.adapterKey !== 'CEStoryDirectEntry')) {
    root.setup[event.adapterKey] = {
      inspect: () => ({ ok: true, diagnostics: [], writes: [] }),
      launch: () => {
        played.push(event.storyStart);
        return { ok: true, storyStart: event.storyStart };
      },
    };
  }
  return { root, played, wikified, sandbox };
}

test('real Story tab facade exposes all Schema v2 0.5.13.8 catalog entries across 7 forms', () => {
  const { root } = browser();
  const facade = tab.createBrowserFacade(root);
  const listed = facade.list();
  assert.equal(listed.length, tab.EVENT_DEFINITIONS.length);
  assert.ok(listed.length >= 1000 && listed.length <= 2000);
  assert.equal(listed.every(item => item.canLaunch), true);
  assert.equal(new Set(listed.map(item => item.definition.interactionForm)).size, 7);
});

test('real Story tab click path launches passage, pool-pin, widget, chain, and chastity entries', () => {
  const { root, played, wikified, sandbox } = browser();
  const facade = tab.createBrowserFacade(root);

  const passageR0 = tab.EVENT_DEFINITIONS.find(e => e.trigger.kind === 'passage' && ['R0', 'R1'].includes(e.riskLevel) && e.defaultMode === 'live');
  const poolPin = tab.EVENT_DEFINITIONS.find(e => e.trigger.kind === 'pool-pin' && ['R0', 'R1'].includes(e.riskLevel));
  const widget = tab.EVENT_DEFINITIONS.find(e => e.trigger.kind === 'widget');
  const chainL2 = tab.EVENT_DEFINITIONS.find(e => e.playabilityTier === 'L2' && e.adapterKey === 'CEStoryB1DancingLesson');
  const chastity = tab.EVENT_DEFINITIONS.find(e => e.eventId.startsWith('dol-0.5.13.8:chastity:') && e.setup?.chastity?.required === true);
  assert.ok(passageR0 && poolPin && widget && chainL2 && chastity);

  assert.equal(facade.launch(passageR0.eventId).ok, true);
  assert.equal(played.includes(passageR0.trigger.passage), true);

  assert.equal(facade.launch(poolPin.eventId).ok, true);
  if (sandbox.isActive()) sandbox.exit();

  assert.equal(facade.launch(widget.eventId).ok, true);
  assert.equal(wikified.some(expr => expr.includes(widget.trigger.widget)), true);
  if (sandbox.isActive()) sandbox.exit();

  assert.equal(facade.launch(chainL2.eventId).ok, true);
  assert.equal(played.includes(chainL2.storyStart), true);
  if (sandbox.isActive()) sandbox.exit();

  const chRes = facade.launch(chastity.eventId, { confirmChastityEquip: () => true });
  assert.equal(chRes.ok, true);
  if (sandbox.isActive()) sandbox.exit();
});

test('R2/R3 live launch confirms before executing and declined confirmation never navigates', () => {
  const { root, played } = browser();
  let confirmations = 0;
  root.confirm = () => { confirmations += 1; return false; };
  const facade = tab.createBrowserFacade(root);
  const r3 = tab.EVENT_DEFINITIONS.find(item => item.riskLevel === 'R3' && item.trigger.kind === 'passage');
  assert.ok(r3);

  const declined = facade.launch(r3.eventId, { mode: 'live' });
  assert.equal(declined.ok, false);
  assert.equal(declined.reason, 'confirmation-required');
  assert.equal(confirmations, 1);
  assert.deepEqual(played, []);

  root.confirm = () => { confirmations += 1; return true; };
  const accepted = facade.launch(r3.eventId, { mode: 'live' });
  assert.equal(accepted.ok, true);
  assert.equal(confirmations, 2);
  assert.deepEqual(played, [r3.trigger.passage]);
});
