const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { FakeElement, createFakeHost } = require('./helpers/fake_host.js');

class CombatElement extends FakeElement {
  get firstChild() {
    return this.children[0] || null;
  }

  append(...nodes) {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.textContent += node;
      } else {
        this.appendChild(node);
      }
    }
  }

  insertBefore(child, referenceNode) {
    if (!referenceNode) return this.appendChild(child);
    const idx = this.children.indexOf(referenceNode);
    if (idx === -1) return this.appendChild(child);
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.splice(idx, 0, child);
    return child;
  }

  matchesSelector(part) {
    const trimmed = part.trim();
    if (!trimmed) return false;
    const [base, pseudo] = trimmed.split(':');
    let baseMatches = false;
    if (base.startsWith('#')) {
      baseMatches = this.id === base.slice(1);
    } else if (base.startsWith('.')) {
      const cls = base.slice(1);
      baseMatches = this.classList.contains(cls) || this.className.split(/\s+/).includes(cls);
    } else {
      baseMatches = !base || this.tagName === base.toUpperCase();
    }
    if (!baseMatches) return false;
    if (pseudo === 'last-child') {
      const siblings = this.parentNode ? this.parentNode.children : [];
      return siblings[siblings.length - 1] === this;
    }
    return true;
  }

  querySelectorAll(selector) {
    if (selector === ':scope > div') {
      return this.children.filter(c => c.tagName === 'DIV');
    }
    const parts = selector.trim().split(/\s+/);
    const matches = [];
    const walk = (node, depth) => {
      for (const child of node.children) {
        if (child.matchesSelector(parts[depth])) {
          if (depth === parts.length - 1) {
            matches.push(child);
          } else {
            walk(child, depth + 1);
          }
        }
        if (depth === 0) {
          walk(child, 0);
        }
      }
    };
    walk(this, 0);
    return matches;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function createEnemyStateHost(options = {}) {
  const body = new CombatElement('body');
  const passageContent = new CombatElement('div');
  passageContent.id = 'passage-content';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  body.appendChild(passageContent);

  const document = {
    body,
    createElement: tag => new CombatElement(tag),
    getElementById: id => (id === 'passage-content' ? passageContent : body.querySelector(`#${id}`)),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
  };

  const wikifiedMacros = [];
  let hostRef = null;

  function MockWikifier(output, code) {
    wikifiedMacros.push(code);
    const match = String(code).match(/^<<([A-Za-z0-9_]+)>>$/);
    if (match && hostRef) {
      const macro = hostRef.Macro.get(match[1]);
      if (macro && typeof macro.handler === 'function') {
        macro.handler.call({ output });
      }
    }
  }

  const host = createFakeHost({
    V: {
      combat: 1,
      stalk: false,
      CE_EnemyStateEnable: true,
      ...(options.V || {}),
    },
    document,
    Wikifier: MockWikifier,
    globals: {
      requestAnimationFrame: fn => fn(),
      setTimeout: fn => {
        fn();
        return 1;
      },
      clearTimeout: () => {},
      ...(options.globals || {}),
    },
  });
  hostRef = host;
  host.runScript('scripts/CE_EnemyState.js');

  return {
    host,
    body,
    passageContent,
    wikifiedMacros,
  };
}

function findAllByClass(root, className) {
  const out = [];
  const walk = node => {
    if (!node) return;
    const classes = String(node.className || '').split(/\s+/);
    if (classes.includes(className) || node.classList?.contains(className)) {
      out.push(node);
    }
    for (const child of node.children || []) walk(child);
  };
  walk(root);
  return out;
}

test('CE_EnemyState :passagedisplay handles missing/non-array NPCList (tentacle/machine) and sparse NPCList without throwing', () => {
  // Case 1: Tentacle combat with V.NPCList === undefined
  const tentacleCtx = createEnemyStateHost({
    V: {
      NPCList: undefined,
      tentacles: {
        active: 1,
        max: 1,
        0: {
          id: 0,
          fullDesc: 'Slime Tentacle',
          tentaclehealth: 20,
          tentaclehealthstart: 40,
          head: 'vagina',
          shaft: 'waist',
        },
      },
    },
  });

  assert.doesNotThrow(() => tentacleCtx.host.trigger(':passagedisplay'));
  assert.equal(tentacleCtx.wikifiedMacros.includes('<<CE_TentacleState>>'), true);
  assert.equal(tentacleCtx.wikifiedMacros.includes('<<CE_EnemyState>>'), false);

  // Case 2: Machine combat with non-array V.NPCList
  const machineCtx = createEnemyStateHost({
    V: {
      NPCList: {},
      enemytype: 'machine',
    },
  });
  assert.doesNotThrow(() => machineCtx.host.trigger(':passagedisplay'));

  // Case 3: Sparse NPCList with null/undefined slots alongside 2 valid NPCs
  const sparseCtx = createEnemyStateHost({
    V: {
      enemyhealth: 110,
      enemyhealthmax: 200,
      enemyarousal: 20,
      enemyarousalmax: 100,
      enemyanger: 10,
      enemyangermax: 100,
      enemytrust: 50,
      NPCList: [
        null,
        undefined,
        { id: 2, fullDescription: 'Alpha', health: 50, healthmax: 100 },
        { id: 3, fullDescription: 'Beta', health: 60, healthmax: 100 },
      ],
    },
  });

  assert.doesNotThrow(() => sparseCtx.host.trigger(':passagedisplay'));
  assert.equal(sparseCtx.wikifiedMacros.includes('<<CE_NPCHealthBars>>'), true);
  assert.equal(sparseCtx.wikifiedMacros.includes('<<CE_EnemyState>>'), true);
});

test('CE_EnemyState, CE_NPCHealthBars, and CE_TentacleState guard zero/missing/NaN values without emitting NaN or Infinity', () => {
  const { host, passageContent } = createEnemyStateHost({
    V: {
      enemyhealth: 0,
      enemyhealthmax: 0,
      enemyarousal: 50,
      enemyarousalmax: undefined,
      enemyanger: 'invalid',
      enemyangermax: Number.NaN,
      enemytrust: undefined,
      NPCList: [
        { id: 0, fullDescription: 'ZeroMax', health: 0, healthmax: 0 },
        { id: 1, fullDescription: 'NaNHealth', health: 'bad', healthmax: undefined },
      ],
      tentacles: {
        active: 2,
        max: 2,
        0: { id: 0, fullDesc: 'T0', tentaclehealth: 'bad', tentaclehealthstart: 0, head: 0, shaft: 0 },
        1: { id: 1, fullDesc: 'T1', tentaclehealth: 10, tentaclehealthstart: 'bad', head: 0, shaft: 0 },
      },
    },
  });

  host.trigger(':passagedisplay');

  const debugNodes = findAllByClass(passageContent, 'ce-enemy-state-debug');
  assert.equal(debugNodes.length, 8);
  for (const node of debugNodes) {
    assert.equal(node.textContent.includes('NaN'), false, `unexpected NaN in ${node.textContent}`);
    assert.equal(node.textContent.includes('Infinity'), false, `unexpected Infinity in ${node.textContent}`);
  }

  const fills = [
    ...findAllByClass(passageContent, 'ce-enemy-state-fill'),
    ...findAllByClass(passageContent, 'ce-enemy-state-fill-lag'),
  ];
  assert.equal(fills.length, 16);
  for (const fill of fills) {
    assert.match(fill.style.width, /^\d+%$/);
    const pct = Number(fill.style.width.slice(0, -1));
    assert.equal(pct >= 0 && pct <= 100, true, `width out of bounds: ${fill.style.width}`);
  }
});

test('CE_EnemyState renders signed negative enemytrust text while clamping progress bar width to [0, 100]%', () => {
  const negCtx = createEnemyStateHost({
    V: {
      enemyhealth: 100,
      enemyhealthmax: 100,
      enemyarousal: 0,
      enemyarousalmax: 100,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: -45,
      NPCList: [{ id: 0, fullDescription: 'Tester', health: 100, healthmax: 100 }],
    },
  });

  negCtx.host.trigger(':passagedisplay');
  const trustRow = negCtx.passageContent.querySelector('.ce-enemy-state--trust');
  assert.ok(trustRow);
  const debug = trustRow.querySelector('.ce-enemy-state-debug');
  const fill = trustRow.querySelector('.ce-enemy-state-fill');
  const lag = trustRow.querySelector('.ce-enemy-state-fill-lag');
  assert.equal(debug.textContent, ': -45 / 100');
  assert.equal(fill.style.width, '0%');
  assert.equal(lag.style.width, '0%');

  const highCtx = createEnemyStateHost({
    V: {
      enemyhealth: 100,
      enemyhealthmax: 100,
      enemyarousal: 0,
      enemyarousalmax: 100,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 150,
      NPCList: [{ id: 0, fullDescription: 'Tester', health: 100, healthmax: 100 }],
    },
  });
  highCtx.host.trigger(':passagedisplay');
  const highTrustRow = highCtx.passageContent.querySelector('.ce-enemy-state--trust');
  assert.equal(highTrustRow.querySelector('.ce-enemy-state-debug').textContent, ': 150 / 100');
  assert.equal(highTrustRow.querySelector('.ce-enemy-state-fill').style.width, '100%');
});

test('CE_EnemyState cancels and guards stale opening animation timers across rapid page transitions', () => {
  const scheduled = [];
  const clearedIds = [];
  let nextTimerId = 1;

  const { host, body, passageContent } = createEnemyStateHost({
    V: {
      enemyhealth: 100,
      enemyhealthmax: 100,
      enemyarousal: 0,
      enemyarousalmax: 100,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 0,
      NPCList: [{ id: 0, fullDescription: 'Tester', health: 100, healthmax: 100 }],
    },
    globals: {
      requestAnimationFrame: fn => fn(),
      setTimeout: (fn, delay) => {
        const id = nextTimerId++;
        scheduled.push({ id, fn, delay, cancelled: false });
        return id;
      },
      clearTimeout: id => {
        clearedIds.push(id);
        const item = scheduled.find(t => t.id === id);
        if (item) item.cancelled = true;
      },
    },
  });

  // Render Passage 1 (opening animation queues 500ms timers for 100% health)
  host.trigger(':passagedisplay');
  assert.equal(scheduled.length, 4);
  const passage1Timers = [...scheduled];
  const p1HealthRow = passageContent.querySelector('.ce-enemy-state--health');
  const p1HealthFill = p1HealthRow.querySelector('.ce-enemy-state-fill');
  assert.equal(p1HealthFill.style.width, '0%');

  // Rapidly transition to Passage 2 (enemy takes damage to 30%) BEFORE 500ms fires
  host.V.enemyhealth = 30;
  host.V.NPCList[0].health = 30;
  passageContent.innerHTML = '';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');

  // All Passage 1 timers must have been cancelled via clearTimeout
  for (const t of passage1Timers) {
    assert.equal(clearedIds.includes(t.id), true, `timer ${t.id} should be cleared on rapid transition`);
  }

  // Even if a stale Passage 1 callback still fired (simulating browser timer race),
  // it must NOT overwrite Passage 2's bar width or lastPercents (30%) with Passage 1's 100%
  for (const t of passage1Timers) {
    t.fn();
  }

  // Render Passage 3 with 30% unchanged: lastPercent must be 30% (not stale 100% from Passage 1!)
  const rafQueue = [];
  host.context.requestAnimationFrame = fn => { rafQueue.push(fn); };
  passageContent.innerHTML = '';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');

  const p3HealthRow = body.querySelector('.ce-enemy-state--health');
  assert.equal(p3HealthRow.querySelector('.ce-enemy-state-fill').style.width, '30%');
  assert.equal(p3HealthRow.querySelector('.ce-enemy-state-fill-lag').style.width, '30%');
});

test('CE_NPCHealthBars disambiguates generic same-named NPCs without id and filters defeated NPCs', () => {
  const rafQueue = [];
  const { host, passageContent } = createEnemyStateHost({
    V: {
      enemyhealth: 100,
      enemyhealthmax: 200,
      enemyarousal: 0,
      enemyarousalmax: 100,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 0,
      NPCList: [
        { fullDescription: 'Thug', health: 80, healthmax: 100 },
        { fullDescription: 'Thug', health: 20, healthmax: 100 },
      ],
    },
    globals: {
      requestAnimationFrame: fn => { rafQueue.push(fn); },
      setTimeout: fn => { fn(); return 1; },
      clearTimeout: () => {},
    },
  });

  // Opening turn: flush rAF so both generic 'Thug' NPCs record their distinct percentages (80% vs 20%)
  host.trigger(':passagedisplay');
  while (rafQueue.length > 0) rafQueue.shift()();

  // Turn 2: Thug[0] drops from 80% -> 60%, Thug[1] rises/stays 20% -> 20%.
  // Before rAF commits, fill width reflects lastPercent for EACH NPC independently!
  host.V.NPCList[0].health = 60;
  passageContent.innerHTML = '';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');

  const npcRows = passageContent.querySelectorAll('.ce-npc-healthbars-content .ce-enemy-state-row');
  assert.equal(npcRows.length, 2);
  assert.equal(npcRows[0].querySelector('.ce-enemy-state-fill').style.width, '80%');
  assert.equal(npcRows[0].querySelector('.ce-enemy-state-fill-lag').style.width, '80%');
  assert.equal(npcRows[1].querySelector('.ce-enemy-state-fill').style.width, '20%');
  assert.equal(npcRows[1].querySelector('.ce-enemy-state-fill-lag').style.width, '20%');

  while (rafQueue.length > 0) rafQueue.shift()();

  // Defeat Thug[0]: only 1 active NPC remains -> CE_NPCHealthBars must NOT render defeated NPC or 1-NPC foldout
  host.V.NPCList[0].stance = 'defeated';
  host.V.NPCList[0].health = 0;
  passageContent.innerHTML = '';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');
  assert.equal(passageContent.querySelector('#CE_EnemyState_Slot_NPC'), null);
  assert.ok(passageContent.querySelector('#CE_EnemyState_Slot_Global').querySelector('.ce-enemy-state'));

  // Defeat Thug[1] too: 0 active NPCs -> CE_EnemyState must NOT render for all-defeated NPCList
  host.V.NPCList[1].stance = 'defeated';
  host.V.NPCList[1].health = 0;
  passageContent.innerHTML = '';
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));
  passageContent.appendChild(new CombatElement('div'));

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');
  assert.equal(passageContent.querySelector('.ce-enemy-state'), null);
});

function createCombatRestraintHost(options = {}) {
  const body = new CombatElement('body');
  const passages = new CombatElement('div');
  passages.id = 'passages';
  const outgoing = new CombatElement('div');
  outgoing.className = 'passage';
  outgoing.id = 'outgoing-passage';
  passages.appendChild(outgoing);
  body.appendChild(passages);

  const document = {
    body,
    createElement: tag => new CombatElement(tag),
    getElementById: id => body.querySelector(`#${id}`),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
  };

  const wikified = [];
  const host = createFakeHost({
    V: {
      combat: 1,
      enemytype: 'man',
      NPCList: [{ active: 'active', type: 'man', health: 100 }],
      worn: {
        face: { name: 'naked' },
        feet: { name: 'naked' },
        genitals: { name: 'naked' },
        butt_plug: { name: 'naked' },
      },
      player: { inventory: { sextoys: {} } },
      CE_combatRestraintConfig: {
        enabled: true,
        baseChance: { human: 100 },
        categoryEnabled: { toy: false, face: false, hands: true, feet: false, chastity: false },
        overrides: { human: { hands: 100 } },
        locale: 'zh-CN',
      },
      ...(options.V || {}),
    },
    setup: {
      clothes: { face: [], feet: [], genitals: [] },
      sextoys: [],
    },
    document,
    Wikifier: {
      wikifyEval(code) {
        wikified.push(code);
      },
    },
  });

  host.runScript('scripts/CE_combatRestraint.js');

  return { host, body, passages, outgoing, wikified };
}

test('CE_combatRestraint mounts restraint notifications on :passagedisplay into the rendered passage instead of outgoing :passageinit DOM', () => {
  const ctx = createCombatRestraintHost();
  const { host, passages, outgoing, wikified } = ctx;

  // Step 1: :passageinit fires while outgoing passage is still in #passages
  host.trigger(':passageinit');

  // Restraints are decided/applied in :passageinit, but notice must NOT mount on outgoing passage
  assert.equal(wikified.includes('<<bind>>'), true);
  assert.equal(outgoing.querySelector('.CE-combat-restraint-notice'), null);

  // Step 2: SugarCube swaps #passages to incoming passage and fires :passagedisplay
  passages.removeChild(outgoing);
  const incoming = new CombatElement('div');
  incoming.className = 'passage';
  incoming.id = 'incoming-passage';
  passages.appendChild(incoming);

  host.trigger(':passagedisplay');

  const notice = incoming.querySelector('.CE-combat-restraint-notice');
  assert.ok(notice, 'notice must be mounted on rendered incoming passage after :passagedisplay');
  assert.equal(notice.textContent.includes('战斗束缚'), true);

  // Firing :passagedisplay a second time must not duplicate notice
  host.trigger(':passagedisplay');
  assert.equal(incoming.querySelectorAll('.CE-combat-restraint-notice').length, 1);

  // Step 3: Leaving combat before :passagedisplay discards any pending notice
  host.V.combat = 0;
  host.trigger(':passageinit');
  host.V.combat = 1;
  delete host.V.CE_combatRestraintState;
  host.trigger(':passageinit'); // queues new pending notice
  host.V.combat = 0; // combat aborted before display
  const postCombat = new CombatElement('div');
  postCombat.className = 'passage';
  passages.removeChild(incoming);
  passages.appendChild(postCombat);
  host.trigger(':passagedisplay');

  assert.equal(postCombat.querySelector('.CE-combat-restraint-notice'), null);
});

test('CE_combatRestraint.simulate safely clones minimal fields under circular references without mutating original V', () => {
  const restraint = require('../scripts/CE_combatRestraint.js');
  const npc0 = { active: 'active', type: 'wolf', enemytype: 'beast' };
  const originalState = { active: true, decided: true, type: 'other' };
  const config = {
    enabled: false,
    baseChance: { animal: 100 },
    categoryEnabled: { toy: true, face: true, hands: true, feet: true, chastity: true },
    overrides: { animal: { hands: 100 } },
    whitelist: { toy: { 'butt plug': true } },
    locale: 'zh-CN',
  };
  const V = {
    combat: 1,
    enemytype: 'beast',
    tentacles: { active: 0 },
    NPCList: [null, npc0],
    CE_combatRestraintConfig: config,
    CE_combatRestraintState: originalState,
  };
  V.self = V;
  npc0.self = npc0;
  npc0.world = V;
  config.circular = V;

  const result = restraint.simulate(V, () => 0.1);

  assert.equal(result.status, 'decided');
  assert.equal(result.state.type, 'animal');
  assert.equal(result.state.actorIndex, 1);
  assert.equal(result.state.totalHit, true);
  assert.equal(result.state.categories.hands.hit, true);

  // Original V and nested config/state must remain untouched
  assert.equal(V.CE_combatRestraintConfig.enabled, false);
  assert.equal(V.CE_combatRestraintState, originalState);
});

test('CE_combatRestraint createHostAdapter safely returns false when auto-buying a sex toy fails to generate a valid unworn inventory entry', () => {
  const restraint = require('../scripts/CE_combatRestraint.js');

  function makeEnv(initialInventory, onBuy) {
    const wearCalls = [];
    const env = {
      V: {
        worn: { butt_plug: { name: 'naked' } },
        player: {
          inventory: {
            sextoys: initialInventory,
          },
        },
      },
      setup: {
        clothes: {},
        sextoys: [
          { index: 7, name: 'butt plug', category: 'butt_plug', wearable: 1 },
        ],
      },
      wikify() {},
      buy(index, a, b, c) {
        onBuy(env, index, a, b, c);
      },
      wear(index, name) {
        wearCalls.push({ index, name });
        env.V.worn.butt_plug = { name };
        if (env.V.player.inventory.sextoys[name]?.[index]) {
          env.V.player.inventory.sextoys[name][index].worn = true;
        }
      },
    };
    return { env, wearCalls, adapter: restraint.createHostAdapter(env) };
  }

  // Case 1: buy fails and leaves inventory key undefined
  const undefCase = makeEnv({}, () => {});
  assert.equal(undefCase.adapter.apply('toy', 'butt plug'), false);
  assert.equal(undefCase.wearCalls.length, 0);

  // Case 2: buy fails and leaves empty array []
  const emptyCase = makeEnv({ 'butt plug': [] }, () => {});
  assert.equal(emptyCase.adapter.apply('toy', 'butt plug'), false);
  assert.equal(emptyCase.wearCalls.length, 0);

  // Case 3: buy fails when all existing entries are already worn
  const allWornCase = makeEnv({ 'butt plug': [{ name: 'butt plug', worn: true }] }, () => {});
  assert.equal(allWornCase.adapter.apply('toy', 'butt plug'), false);
  assert.equal(allWornCase.wearCalls.length, 0);

  // Case 4: buy succeeds and creates an unworn entry
  const okCase = makeEnv({}, env => {
    env.V.player.inventory.sextoys['butt plug'] = [{ name: 'butt plug', worn: false }];
  });
  assert.equal(okCase.adapter.apply('toy', 'butt plug'), true);
  assert.deepEqual(okCase.wearCalls, [{ index: 0, name: 'butt plug' }]);
});

test('CE_combatRestraint guards non-extensible setup, filters empty/defeated NPCs, and avoids invalid node.style reassignment', () => {
  const restraint = require('../scripts/CE_combatRestraint.js');

  // 1. Non-extensible/frozen setup must return false without throwing
  const frozenTarget = { setup: Object.freeze({}) };
  assert.equal(restraint.register(frozenTarget), false);
  assert.equal('CECombatRestraint' in frozenTarget.setup, false);

  // 2. Empty {} slots and defeated NPCs must be ignored by classifyCombat, chooseActor, and simulate
  const vWithGhosts = {
    combat: 1,
    enemytype: '',
    NPCList: [
      {},
      { active: 0, type: 'wolf', enemytype: 'beast' },
      { active: 'active', stance: 'defeated', type: 'man', health: 0 },
      { active: 'active', type: 'wolf', enemytype: 'beast', health: 50 },
    ],
    CE_combatRestraintConfig: {
      enabled: true,
      baseChance: { animal: 100, human: 100, other: 100 },
      categoryEnabled: { toy: false, face: false, hands: true, feet: false, chastity: false },
      overrides: { animal: { hands: 100 } },
    },
  };
  assert.equal(restraint.classifyCombat(vWithGhosts), 'animal');
  assert.equal(restraint.chooseActor(vWithGhosts, () => 0), 3);
  const simResult = restraint.simulate(vWithGhosts, () => 0);
  assert.equal(simResult.state.type, 'animal');
  assert.equal(simResult.state.actorIndex, 3);

  // Only empty / defeated slots left -> classifyCombat falls back to 'other' and chooseActor returns null
  const vOnlyDefeated = {
    combat: 1,
    enemytype: '',
    NPCList: [
      {},
      { active: 'active', stance: 'defeated', type: 'man', health: 0 },
    ],
  };
  assert.equal(restraint.classifyCombat(vOnlyDefeated), 'other');
  assert.equal(restraint.chooseActor(vOnlyDefeated, () => 0), null);

  // 3. Real-DOM-like getter-only node.style must not fail with TypeError on node.style = ...
  const createdNodes = [];
  const strictBody = new CombatElement('body');
  const strictDoc = {
    body: strictBody,
    getElementById: id => strictBody.querySelector(`#${id}`),
    createElement(tag) {
      const el = new CombatElement(tag);
      const styleObj = { cssText: '', display: '' };
      Object.defineProperty(el, 'style', {
        enumerable: true,
        configurable: true,
        get() {
          return styleObj;
        },
        set() {
          throw new TypeError('Cannot assign read-only style property');
        },
      });
      createdNodes.push(el);
      return el;
    },
  };
  let wore = false;
  const strictEnv = {
    document: strictDoc,
    V: {
      worn: { butt_plug: { name: 'naked' } },
      player: {
        inventory: {
          sextoys: { 'butt plug': [{ name: 'butt plug', worn: false }] },
        },
      },
    },
    setup: {
      clothes: {},
      sextoys: [{ index: 7, name: 'butt plug', category: 'butt_plug', wearable: 1 }],
    },
    wikify() {},
    buy() {},
    wear(index, name) {
      wore = true;
      strictEnv.V.worn.butt_plug = { name };
      strictEnv.V.player.inventory.sextoys[name][index].worn = true;
    },
  };
  const strictAdapter = restraint.createHostAdapter(strictEnv);
  assert.equal(strictAdapter.apply('toy', 'butt plug'), true);
  assert.equal(wore, true);
  assert.equal(createdNodes.length > 0, true);
  assert.equal(createdNodes.every(node => node.style.display === 'none'), true);
});

test('CE_combatRestraint createHostAdapter safely JSON-stringifies candidate names containing quotes or macro syntax', () => {
  const restraint = require('../scripts/CE_combatRestraint.js');
  const candidate = 'gag" <<run globalThis.__pwned = true>>';
  const wikified = [];
  const env = {
    V: { worn: { face: { name: 'naked' } }, player: { inventory: { sextoys: {} } } },
    setup: { clothes: { face: [{ name: candidate }] }, sextoys: [] },
    wikify(code) {
      wikified.push(code);
      env.V.worn.face = { name: candidate };
    },
    buy() {},
    wear() {},
  };
  const adapter = restraint.createHostAdapter(env);
  assert.equal(adapter.apply('face', candidate), true);
  assert.deepEqual(wikified, [`<<facewear ${JSON.stringify(candidate)}>>`]);
});





