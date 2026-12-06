const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createCombatSkillHost(options = {}) {
  const listeners = new Map();
  const registeredActions = [];
  const wikifierCalls = [];
  const consoleErrors = [];
  const consoleWarns = [];
  const consoleLogs = [];
  const consoleTables = [];

  function parseEvent(eventSpec) {
    const dotIdx = eventSpec.indexOf('.');
    return {
      type: dotIdx >= 0 ? eventSpec.slice(0, dotIdx) : eventSpec,
      ns: dotIdx >= 0 ? eventSpec.slice(dotIdx + 1) : '',
    };
  }

  const document = {
    getElementById(id) {
      if (id === 'passage-content' && options.passageContent) {
        return options.passageContent;
      }
      return null;
    },
    createElement(tag) {
      return {
        tagName: tag.toUpperCase(),
        id: '',
        className: '',
        innerHTML: '',
        children: [],
        firstChild: null,
        appendChild(child) {
          this.children.push(child);
          if (!this.firstChild) this.firstChild = child;
          return child;
        },
        insertBefore(child) {
          this.children.unshift(child);
          this.firstChild = child;
          return child;
        },
        querySelector(sel) {
          if (sel && sel.startsWith('#')) {
            const targetId = sel.slice(1);
            const walk = node => {
              for (const child of node.children || []) {
                if (child.id === targetId) return child;
                const nested = walk(child);
                if (nested) return nested;
              }
              return null;
            };
            return walk(this);
          }
          return null;
        },
        querySelectorAll(sel) {
          if (sel === ':scope > div') {
            return this.children.filter(c => c.tagName === 'DIV');
          }
          return [];
        },
      };
    },
  };

  const jq = target => ({
    on(eventSpec, handler) {
      const { type, ns } = parseEvent(eventSpec);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ target, ns, handler, once: false });
      return this;
    },
    one(eventSpec, handler) {
      const { type, ns } = parseEvent(eventSpec);
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push({ target, ns, handler, once: true });
      return this;
    },
    trigger(eventType) {
      const list = listeners.get(eventType) || [];
      const toRun = list.filter(entry => entry.target === target);
      listeners.set(
        eventType,
        list.filter(entry => !(entry.target === target && entry.once)),
      );
      for (const entry of toRun) {
        entry.handler({ type: eventType });
      }
    },
  });

  function Wikifier(output, text) {
    wikifierCalls.push({ output, text });
    if (typeof options.onWikify === 'function') {
      options.onWikify(output, text, context);
    }
  }

  const V = {
    combat: 1,
    debug: 0,
    NPCList: [],
    ...(options.V || {}),
  };

  const sandbox = {
    console: {
      log: (...args) => consoleLogs.push(args),
      warn: (...args) => consoleWarns.push(args),
      error: (...args) => consoleErrors.push(args),
      table: data => consoleTables.push(data),
    },
    document,
    $: jq,
    jQuery: jq,
    V,
    State: {
      passage: options.passage ?? 'Molestation',
      variables: V,
    },
    setup: {},
    maplebirch: {
      combat: {
        CombatAction: {
          reg(def) {
            registeredActions.push(def);
          },
        },
      },
    },
    Wikifier,
    random: options.random ?? (() => 1),
  };

  if (options.omitT !== true) {
    sandbox.T = { ...(options.T || {}) };
  }

  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;

  const src = fs.readFileSync(path.join(ROOT, 'scripts/CE_CombatSkill.js'), 'utf8');
  new vm.Script(src, { filename: 'scripts/CE_CombatSkill.js' }).runInContext(context);

  return {
    context,
    registeredActions,
    wikifierCalls,
    consoleErrors,
    consoleWarns,
    consoleLogs,
    consoleTables,
    trigger(eventName) {
      jq(document).trigger(eventName);
    },
  };
}

test('demonPainTransfer applies high-arousal bonus, damages inserted NPCs, and recovers player stats', () => {
  const npcInserted = {
    fullDescription: 'Robin',
    health: 500,
    healthmax: 500,
    penis: 'vagina',
  };
  const npcNotInserted = {
    fullDescription: 'Bailey',
    health: 500,
    healthmax: 500,
    penis: 0,
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      demonbuild: 50,
      arousal: 8500,
      pain: 100,
      stress: 1000,
      trauma: 500,
      tiredness: 400,
      enemyhealth: 1000,
      enemyanger: 10,
      enemyangermax: 100,
      enemytrust: 80,
      vaginaaction: 'demonPainTransfer',
      vaginatarget: 0,
      NPCList: [npcInserted, npcNotInserted],
    },
  });

  host.trigger(':passagestart');

  // base = 100*1.5 + 1000/100 + 500/50 + 400/20 = 190; *1.25 = 237.5 -> rounded 238
  assert.equal(host.consoleErrors.length, 0);
  assert.equal(npcInserted.health, 500 - 238);
  assert.equal(npcNotInserted.health, 500);
  assert.equal(host.context.V.enemyhealth, 1000 - 238);
  assert.equal(host.context.V.pain, 0);
  assert.equal(host.context.V.stress, 0);
  assert.equal(host.context.V.trauma, 0);
  assert.equal(host.context.V.tiredness, 0);
  assert.equal(host.context.V.arousal, 10000);
  assert.equal(host.context.V.enemyanger, 60);
  assert.equal(host.context.V.enemytrust, 30);
  assert.equal(host.context.setup.myModCombatSkill.once.isUsed('demonPainTransfer'), true);
});

test('demonPainTransfer does not consume once-per-combat mark when no valid inserted target exists', () => {
  const npcNotInserted = {
    fullDescription: 'Bailey',
    health: 500,
    healthmax: 500,
    penis: 0,
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      demonbuild: 50,
      arousal: 8500,
      pain: 100,
      stress: 1000,
      trauma: 500,
      tiredness: 400,
      enemyhealth: 500,
      vaginaaction: 'demonPainTransfer',
      vaginatarget: 0,
      NPCList: [npcNotInserted],
    },
  });

  host.trigger(':passagestart');

  assert.equal(host.consoleErrors.length, 0);
  assert.equal(npcNotInserted.health, 500);
  assert.equal(host.context.V.pain, 100);
  assert.equal(host.context.setup.myModCombatSkill.once.isUsed('demonPainTransfer'), false);
});

test('processSkills always logs execution errors via console.error even when debug mode is disabled', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      debug: 0,
      leftaction: 'testThrowingSkill',
      rightaction: 'testFollowingSkill',
    },
  });

  let followingRan = false;
  const thrown = new Error('boom');

  host.context.setup.myModCombatSkill.reg(
    {
      id: 'test.throw',
      actionType: ['leftaction'],
      value: 'testThrowingSkill',
      effect() {
        throw thrown;
      },
    },
    {
      id: 'test.follow',
      actionType: ['rightaction'],
      value: 'testFollowingSkill',
      effect() {
        followingRan = true;
      },
    },
  );

  host.trigger(':passagestart');

  assert.equal(followingRan, true);
  assert.equal(host.consoleErrors.length, 1);
  assert.equal(host.consoleErrors[0].includes('test.throw'), true);
  assert.equal(host.consoleErrors[0].includes(thrown), true);
});

const ONCE_KEYS = [
  'angelPray',
  'angelBarrier',
  'demonPainTransfer',
  'demonTentacleHarvest',
  'catHeat',
  'tightenCrush',
];

const ONCE_SKILL_BUTTON_IDS = {
  angelPray: 'angelTransform.pray.leftaction',
  angelBarrier: 'angelTransform.barrier.vaginaaction',
  demonPainTransfer: 'demonTransform.painTransfer.vaginaaction',
  demonTentacleHarvest: 'demonTransform.tentacle.harvest.vaginaaction',
  catHeat: 'catTransform.heat.vaginaaction',
  tightenCrush: 'instinct.tightenCrush.vaginaaction',
};

function setupEligibleOnceCombatState(V) {
  Object.assign(V, {
    combat: 1,
    angelbuild: 60,
    angelBanish: 2,
    demonbuild: 60,
    catbuild: 60,
    consensual: 0,
    mouthuse: 0,
    leftarm: 0,
    rightarm: 0,
    orgasmdown: 0,
    pain: 0,
    willpowerpain: 1,
    dissociation: 0,
    panicviolence: 0,
    panicparalysis: 0,
    trance: 0,
    possessed: false,
    NPCList: [
      {
        fullDescription: 'Tester',
        active: 'active',
        health: 300,
        healthmax: 300,
        penis: 'vagina',
      },
    ],
    tentacles: {
      max: 1,
      active: 1,
      0: {
        id: 't0',
        head: 'vagina',
        shaft: 'waist',
        tentaclehealth: 30,
        tentaclehealthstart: 30,
        myModDemonTentacleMarked: true,
      },
    },
  });
}

test('once-per-combat flags persist across combat turns and reset when combat ends without T.combatend', () => {
  const host = createCombatSkillHost({
    V: {},
  });
  const { V, setup } = host.context;
  setupEligibleOnceCombatState(V);

  const actionById = new Map(host.registeredActions.map(a => [a.id, a]));

  // Verify all 6 buttons are initially usable in Combat 1
  V.NPCList[0].penis = 'vaginaimminent';
  assert.equal(actionById.get(ONCE_SKILL_BUTTON_IDS.angelBarrier).cond(), true);
  V.NPCList[0].penis = 'vagina';
  for (const key of ['angelPray', 'demonPainTransfer', 'demonTentacleHarvest', 'catHeat', 'tightenCrush']) {
    assert.equal(actionById.get(ONCE_SKILL_BUTTON_IDS[key]).cond(), true, `${key} should initially be usable`);
  }

  // Mark all 6 once-per-combat skills used during combat 1
  for (const key of ONCE_KEYS) {
    setup.myModCombatSkill.once.markUsed(key);
    assert.equal(setup.myModCombatSkill.once.isUsed(key), true);
  }

  // Round 2 in same combat (V.combat === 1, no T.combatend): must stay used
  host.trigger(':passagestart');
  host.trigger(':passagedisplay');

  for (const key of ONCE_KEYS) {
    assert.equal(setup.myModCombatSkill.once.isUsed(key), true, `${key} should stay used in same combat`);
    const action = actionById.get(ONCE_SKILL_BUTTON_IDS[key]);
    assert.ok(action, `missing registered action for ${key}`);
    assert.equal(action.cond(), false, `${key} button should be hidden while used`);
  }

  // Combat ends and SugarCube transitions to post-combat passage (T cleared, V.combat = 0)
  V.combat = 0;
  host.context.T = {};
  host.trigger(':passagestart');

  for (const key of ONCE_KEYS) {
    assert.equal(setup.myModCombatSkill.once.isUsed(key), false, `${key} must reset after combat`);
  }

  // Enter next combat: buttons are available again and skills can be cast again
  V.combat = 1;
  V.NPCList[0].penis = 'vaginaimminent';
  assert.equal(actionById.get(ONCE_SKILL_BUTTON_IDS.angelBarrier).cond(), true);
  V.NPCList[0].penis = 'vagina';
  for (const key of ['angelPray', 'demonPainTransfer', 'demonTentacleHarvest', 'catHeat', 'tightenCrush']) {
    assert.equal(actionById.get(ONCE_SKILL_BUTTON_IDS[key]).cond(), true, `${key} should be usable in next combat`);
  }

  // Re-cast a once-per-combat skill in Combat 2 via :passagestart
  V.pain = 50;
  V.leftaction = 'angelPray';
  host.trigger(':passagestart');
  assert.equal(V.pain, 30);
  assert.equal(setup.myModCombatSkill.once.isUsed('angelPray'), true);
});

test('once-per-combat flags reset when combat ends mid-passage or when T is undefined', () => {
  // Case 1: <<endcombat>> sets V.combat = 0 between :passagestart and :passagedisplay,
  // followed directly by a new combat on next passage.
  const host = createCombatSkillHost({ V: {} });
  setupEligibleOnceCombatState(host.context.V);
  for (const key of ONCE_KEYS) {
    host.context.setup.myModCombatSkill.once.markUsed(key);
  }

  host.trigger(':passagestart');
  host.context.V.combat = 0;
  host.trigger(':passagedisplay');

  for (const key of ONCE_KEYS) {
    assert.equal(host.context.setup.myModCombatSkill.once.isUsed(key), false, `${key} should reset on :passagedisplay after <<endcombat>>`);
  }

  // Case 2: T is completely undefined (e.g. pre-init or stripped context)
  const hostNoT = createCombatSkillHost({
    omitT: true,
    V: { combat: 0 },
  });
  hostNoT.context.setup.myModCombatSkill.once.markUsed('angelPray');
  assert.doesNotThrow(() => hostNoT.trigger(':passagestart'));
  assert.equal(hostNoT.context.setup.myModCombatSkill.once.isUsed('angelPray'), false);
});

test('angel banishTentacle zeroes target tentacle health, decrements active count, and ends tentacle combat without double-decrementing', () => {
  const t0 = {
    id: 0,
    fullDesc: '黏滑觸手A',
    tentaclehealth: 30,
    tentaclehealthstart: 30,
    shaft: 'waist',
    head: 'vagina',
  };
  const t1 = {
    id: 't1',
    fullDesc: '黏滑觸手B',
    tentaclehealth: 25,
    tentaclehealthstart: 25,
    shaft: 0,
    head: 0,
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 70,
      arousal: 0,
      leftaction: 'angelBanishTentacle',
      leftactionTarget: 0,
      rightaction: 0,
      tentacles: {
        max: 2,
        active: 2,
        0: t0,
        1: t1,
      },
    },
  });

  const { V, setup } = host.context;

  assert.equal(setup.myModCombatSkill.isTentacleCombat(), true);

  // Banish first tentacle (with numeric id 0)
  host.trigger(':passagestart');

  assert.equal(host.consoleErrors.length, 0);
  assert.equal(host.wikifierCalls.some(c => c.text === '<<tentacleadvdisable $tentacles[0]>>'), true);
  assert.equal(t0.tentaclehealth, 0);
  assert.equal(t0.shaft, 'finished');
  assert.equal(t0.head, 'finished');
  assert.equal(V.tentacles.active, 1);
  assert.equal(V.angelbuild, 65);
  assert.equal(V.leftaction, 0);
  assert.equal(setup.myModCombatSkill.isTentacleCombat(), true);

  // Attempting to banish already-finished t0 must not decrement active count again
  V.leftaction = 'angelBanishTentacle';
  V.leftactionTarget = 0;
  host.trigger(':passagestart');
  assert.equal(V.tentacles.active, 1);

  // Banish second (last) tentacle -> active drops to 0 and tentacle combat can end
  V.rightaction = 'angelBanishTentacle';
  V.rightactionTarget = 't1';
  V.leftaction = 0;
  host.trigger(':passagestart');

  assert.equal(host.wikifierCalls.some(c => c.text === '<<tentacleadvdisable $tentacles[1]>>'), true);
  assert.equal(t1.tentaclehealth, 0);
  assert.equal(t1.shaft, 'finished');
  assert.equal(t1.head, 'finished');
  assert.equal(V.tentacles.active, 0);
  assert.equal(setup.myModCombatSkill.getActiveTentacles().length, 0);
  assert.equal(setup.myModCombatSkill.isTentacleCombat(), false);
});

test('multi-NPC body-part actions and debugCombatTargets resolve vanilla NPCList indices despite empty/invalid slots', () => {
  const npcA = { fullDescription: 'Slot2_A', active: 'active', health: 100, healthmax: 100, penis: 0 };
  const npcB = { fullDescription: 'Slot4_B', active: 'active', health: 100, healthmax: 100, penis: 'vagina' };
  const npcC = { fullDescription: 'Slot5_C', active: 'active', health: 100, healthmax: 100, penis: 'anus' };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      consensual: 0,
      catbuild: 60,
      enemyhealth: 300,
      NPCList: [
        null,
        { fullDescription: 'GhostSlot', health: null },
        npcA,
        undefined,
        npcB,
        npcC,
      ],
      leftaction: 'testAllParts',
      lefttarget: 2,
      rightaction: 'testAllParts',
      righttarget: 4,
      feetaction: 'testAllParts',
      feettarget: 5,
      mouthaction: 'testAllParts',
      mouthtarget: 4,
      chestaction: 'testAllParts',
      chesttarget: 2,
      thighaction: 'testAllParts',
      thightarget: 5,
      vaginaaction: 'testAllParts',
      vaginatarget: 4,
      anusaction: 'testAllParts',
      anustarget: 5,
    },
  });

  let capturedCtx = null;
  host.context.setup.myModCombatSkill.reg({
    id: 'test.allParts',
    actionType: [
      'leftaction',
      'rightaction',
      'feetaction',
      'mouthaction',
      'chestaction',
      'thighaction',
      'vaginaaction',
      'anusaction',
    ],
    value: 'testAllParts',
    effect(ctx) {
      capturedCtx = ctx;
    },
  });

  host.trigger(':passagestart');

  assert.ok(capturedCtx);
  assert.equal(capturedCtx.target.left, npcA);
  assert.equal(capturedCtx.target.right, npcB);
  assert.equal(capturedCtx.target.feet, npcC);
  assert.equal(capturedCtx.target.mouth, npcB);
  assert.equal(capturedCtx.target.chest, npcA);
  assert.equal(capturedCtx.target.thigh, npcC);
  assert.equal(capturedCtx.target.vagina, npcB);
  assert.equal(capturedCtx.target.anus, npcC);
  assert.equal(capturedCtx.targets.length, 8);

  // Verify debugCombatTargets resolves original slots too
  host.context.setup.debugCombatTargets();
  const mappingTable = host.consoleTables[1];
  assert.ok(Array.isArray(mappingTable));
  assert.equal(mappingTable.find(r => r.part === 'left').targetName, 'Slot2_A');
  assert.equal(mappingTable.find(r => r.part === 'right').targetName, 'Slot4_B');
  assert.equal(mappingTable.find(r => r.part === 'feet').targetName, 'Slot5_C');
  assert.equal(mappingTable.find(r => r.part === 'vagina').targetName, 'Slot4_B');
  assert.equal(mappingTable.find(r => r.part === 'anus').targetName, 'Slot5_C');

  // Built-in skill damages only the intended sparse NPCList slot (e.g. Slot4_B at index 4)
  const { V } = host.context;
  V.leftaction = 'myModCatClaw';
  V.lefttarget = 4;
  V.rightaction = 0;
  V.feetaction = 0;
  V.mouthaction = 0;
  V.chestaction = 0;
  V.thighaction = 0;
  V.vaginaaction = 0;
  V.anusaction = 0;

  host.trigger(':passagestart');
  assert.equal(npcB.health < 100, true, 'Slot4_B should take catClaw damage');
  assert.equal(npcA.health, 100, 'Slot2_A should remain untouched');
  assert.equal(npcC.health, 100, 'Slot5_C should remain untouched');

  // Pointing at empty/invalid slots (0, 1, 3, whitespace, negative) resolves to undefined and hits nothing,
  // while numeric string indices ('4') still resolve to the exact NPCList slot
  capturedCtx = null;
  V.leftaction = 'testAllParts';
  V.lefttarget = 0;
  V.rightaction = 'testAllParts';
  V.righttarget = 1;
  V.mouthaction = 'testAllParts';
  V.mouthtarget = 3;
  V.feetaction = 'testAllParts';
  V.feettarget = '   ';
  V.chestaction = 'testAllParts';
  V.chesttarget = -1;
  V.vaginaaction = 'testAllParts';
  V.vaginatarget = '4';
  host.trigger(':passagestart');

  assert.equal(capturedCtx.target.left, undefined);
  assert.equal(capturedCtx.target.right, undefined);
  assert.equal(capturedCtx.target.mouth, undefined);
  assert.equal(capturedCtx.target.feet, undefined);
  assert.equal(capturedCtx.target.chest, undefined);
  assert.equal(capturedCtx.target.vagina, npcB);
  assert.equal(capturedCtx.targets.length, 1);
});

test('catTransform.lick is selectable when mouth is inserted despite V.mouthuse being occupied', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      catbuild: 60,
      mouthuse: 'penis',
      orgasmdown: 0,
      pain: 0,
      willpowerpain: 1,
      dissociation: 0,
      panicviolence: 0,
      panicparalysis: 0,
      trance: 0,
      possessed: false,
      NPCList: [
        {
          fullDescription: 'Robin',
          active: 'active',
          health: 200,
          healthmax: 200,
          penis: 'mouth',
        },
      ],
    },
  });

  const lickAction = host.registeredActions.find(a => a.id === 'catTransform.lick.mouthaction');
  assert.ok(lickAction, 'catTransform.lick.mouthaction must be registered');
  assert.equal(lickAction.cond(), true);

  host.context.V.NPCList[0].penis = 0;
  host.context.V.mouthuse = 0;
  assert.equal(lickAction.cond(), false);
});

test('demonTransform.corrupt and demonTransform.corruptMouth use distinct values so dual selection does not double-settle targets', () => {
  const npcLower = {
    fullDescription: 'LowerNPC',
    active: 'active',
    health: 1000,
    healthmax: 1000,
    penis: 'vagina',
    penisdesc: 'penis',
  };
  const npcMouth = {
    fullDescription: 'MouthNPC',
    active: 'active',
    health: 1000,
    healthmax: 1000,
    penis: 'mouth',
    penisdesc: 'penis',
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      demonbuild: 60,
      purity: 500,
      arousal: 1000,
      enemyhealth: 2000,
      enemyarousal: 0,
      enemyarousalmax: 1000,
      vaginatarget: 0,
      mouthtarget: 1,
      NPCList: [npcLower, npcMouth],
    },
  });

  const lowerAction = host.registeredActions.find(a => a.id === 'demonTransform.corrupt.vaginaaction');
  const mouthAction = host.registeredActions.find(a => a.id === 'demonTransform.corruptMouth.mouthaction');
  assert.ok(lowerAction && mouthAction);
  assert.notEqual(lowerAction.value(), mouthAction.value());

  const { V, setup } = host.context;
  V.vaginaaction = lowerAction.value();
  V.mouthaction = mouthAction.value();

  host.trigger(':passagestart');

  assert.equal(npcLower.health, 990);
  assert.equal(npcMouth.health, 990);
  assert.equal(V.enemyhealth, 1980);
  assert.equal(V.purity, 450);
  assert.equal(V.enemyarousal, 300);
  assert.equal(setup.myModCombatSkill.messageQueue.length, 2);
  assert.equal(setup.myModCombatSkill.messageQueue[0].includes('LowerNPC'), true);
  assert.equal(setup.myModCombatSkill.messageQueue[0].includes('MouthNPC'), false);
  assert.equal(setup.myModCombatSkill.messageQueue[1].includes('MouthNPC'), true);
  assert.equal(setup.myModCombatSkill.messageQueue[1].includes('LowerNPC'), false);
});

test('holyLight queues and flushes defeated NPCs when reducing health to zero in single and multi-NPC combat', () => {
  const singleNpc = { fullDescription: 'Solo', health: 1, healthmax: 100 };
  const singleHost = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 60,
      angelBanish: 2,
      enemyhealth: 1,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 50,
      leftaction: 'myModAngelHolyLight',
      NPCList: [singleNpc],
    },
    onWikify(output, text, ctx) {
      const m = text.match(/<<defeatnpc (\d+)>>/);
      if (m) {
        const idx = Number(m[1]);
        if (ctx.V.NPCList[idx]) ctx.V.NPCList[idx].stance = 'defeated';
      }
    },
  });

  singleHost.trigger(':passagestart');
  assert.equal(singleNpc.health, 0);
  assert.equal(singleHost.context.V.enemyhealth, 0);
  assert.equal(singleNpc.stance, 'defeated');
  assert.equal(
    singleHost.wikifierCalls.some(c => c.text === '<<set _thedamage to 1>><<defeatnpc 0>>'),
    true,
  );

  const npc0 = { fullDescription: 'LowA', health: 1, healthmax: 100 };
  const npc1 = { fullDescription: 'TankB', health: 30, healthmax: 100 };
  const npc2 = { fullDescription: 'LowC', health: 1, healthmax: 100 };
  const multiHost = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 60,
      angelBanish: 2,
      enemyhealth: 32,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 50,
      leftaction: 'myModAngelHolyLight',
      NPCList: [npc0, npc1, npc2],
    },
    onWikify(output, text, ctx) {
      const m = text.match(/<<defeatnpc (\d+)>>/);
      if (m) {
        const idx = Number(m[1]);
        if (ctx.V.NPCList[idx]) ctx.V.NPCList[idx].stance = 'defeated';
      }
    },
  });

  multiHost.trigger(':passagestart');
  assert.equal(npc0.health, 0);
  assert.equal(npc0.stance, 'defeated');
  assert.equal(npc1.health, 20);
  assert.notEqual(npc1.stance, 'defeated');
  assert.equal(npc2.health, 0);
  assert.equal(npc2.stance, 'defeated');
  assert.equal(multiHost.context.V.enemyhealth, 20);
  assert.equal(
    multiHost.wikifierCalls.some(c => c.text === '<<set _thedamage to 1>><<defeatnpc 0>>'),
    true,
  );
  assert.equal(
    multiHost.wikifierCalls.some(c => c.text === '<<set _thedamage to 1>><<defeatnpc 2>>'),
    true,
  );
});

test('processSkills does not execute skills or queue messages outside combat when V.combat != 1', () => {
  const npc = { fullDescription: 'Townsman', health: 200, healthmax: 200, penis: 'vagina', penisdesc: 'penis' };
  const host = createCombatSkillHost({
    V: {
      combat: 0,
      purity: 500,
      enemyhealth: 200,
      leftaction: 'myModCatClaw',
      lefttarget: 0,
      vaginaaction: 'demonCorrupt',
      vaginatarget: 0,
      NPCList: [npc],
    },
  });

  host.trigger(':passagestart');

  assert.equal(npc.health, 200);
  assert.equal(host.context.V.enemyhealth, 200);
  assert.equal(host.context.V.purity, 500);
  assert.equal(host.context.setup.myModCombatSkill.messageQueue.length, 0);

  host.context.V.combat = undefined;
  host.trigger(':passagestart');
  assert.equal(npc.health, 200);
  assert.equal(host.context.setup.myModCombatSkill.messageQueue.length, 0);
});

test('clearSelectedAction and processSkills clear all 8 selected action slots and actiondefaults uniformly', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 60,
      angelBanish: 2,
      demonbuild: 60,
      purity: 500,
      arousal: 1000,
      enemyhealth: 500,
      enemyarousal: 0,
      enemyarousalmax: 1000,
      NPCList: [{ fullDescription: 'Dummy', health: 500, healthmax: 500, penis: 'vagina', penisdesc: 'penis' }],
      leftaction: 'testEightSlotSkill',
      leftactiondefault: 'testEightSlotSkill',
      rightaction: 'vanillaPunch',
      rightactiondefault: 'vanillaPunch',
      feetaction: 'testEightSlotSkill',
      feetactiondefault: 'testEightSlotSkill',
      mouthaction: 'testEightSlotSkill',
      mouthactiondefault: 'testEightSlotSkill',
      chestaction: 'testEightSlotSkill',
      chestactiondefault: 'testEightSlotSkill',
      thighaction: 'testEightSlotSkill',
      thighactiondefault: 'testEightSlotSkill',
      vaginaaction: 'testEightSlotSkill',
      vaginaactiondefault: 'testEightSlotSkill',
      anusaction: 'testEightSlotSkill',
      anusactiondefault: 'testEightSlotSkill',
    },
  });

  host.context.setup.myModCombatSkill.reg({
    id: 'test.eightSlots',
    actionType: [
      'leftaction',
      'rightaction',
      'feetaction',
      'mouthaction',
      'chestaction',
      'thighaction',
      'vaginaaction',
      'anusaction',
    ],
    value: 'testEightSlotSkill',
    effect() {},
  });

  host.trigger(':passagestart');

  const { V } = host.context;
  for (const part of ['left', 'feet', 'mouth', 'chest', 'thigh', 'vagina', 'anus']) {
    assert.equal(V[`${part}action`], 0, `${part}action should reset to 0`);
    assert.equal(V[`${part}actiondefault`], 'rest', `${part}actiondefault should reset to rest`);
  }
  assert.equal(V.rightaction, 'vanillaPunch', 'unmatched vanilla slot must stay untouched');
  assert.equal(V.rightactiondefault, 'vanillaPunch');

  // Also verify built-in non-tentacle and tentacle skills clear their selected slots
  V.leftaction = 'myModAngelHolyLight';
  V.leftactiondefault = 'myModAngelHolyLight';
  V.vaginaaction = 'demonCorrupt';
  V.vaginaactiondefault = 'demonCorrupt';
  V.vaginatarget = 0;
  host.trigger(':passagestart');

  assert.equal(V.leftaction, 0);
  assert.equal(V.leftactiondefault, 'rest');
  assert.equal(V.vaginaaction, 0);
  assert.equal(V.vaginaactiondefault, 'rest');

  // pushAwayTentacle on mouthaction and angelPrayer on rightaction (even when no tentacle entrance threat matches)
  V.tentacles = { max: 1, active: 1, 0: { id: 0, head: 0, shaft: 0 } };
  V.mouthaction = 'tentaclePushAway';
  V.mouthactiondefault = 'tentaclePushAway';
  V.rightaction = 'angelPrayer';
  V.rightactiondefault = 'angelPrayer';
  host.trigger(':passagestart');

  assert.equal(V.mouthaction, 0);
  assert.equal(V.mouthactiondefault, 'rest');
  assert.equal(V.rightaction, 0);
  assert.equal(V.rightactiondefault, 'rest');
});

test('demonTentacleTransfer initializes missing tentaclehealthstart and tentaclehealth without producing NaN', () => {
  const inserted = {
    id: 0,
    fullDesc: 'InsertedT',
    head: 'vagina',
    shaft: 'waist',
    tentaclehealth: 20,
    // tentaclehealthstart intentionally omitted
  };
  const freeNoStart = {
    id: 1,
    fullDesc: 'FreeNoStart',
    head: 0,
    shaft: 0,
    tentaclehealth: 15,
    // tentaclehealthstart intentionally omitted
  };
  const freeNoHealth = {
    id: 2,
    fullDesc: 'FreeNoHealth',
    head: 0,
    shaft: 0,
    // both tentaclehealth and tentaclehealthstart omitted
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      demonbuild: 60,
      pain: 0,
      vaginaaction: 'demonTentacleTransfer',
      tentacles: {
        max: 3,
        active: 3,
        0: inserted,
        1: freeNoStart,
        2: freeNoHealth,
      },
    },
  });

  host.trigger(':passagestart');

  assert.equal(inserted.tentaclehealth, 0);
  // totalMaxHealth = 20, gainPerTentacle = 20 / 2 = 10
  assert.equal(Number.isFinite(freeNoStart.tentaclehealth), true);
  assert.equal(Number.isFinite(freeNoStart.tentaclehealthstart), true);
  assert.equal(freeNoStart.tentaclehealth, 25);
  assert.equal(freeNoStart.tentaclehealthstart, 25);

  assert.equal(Number.isFinite(freeNoHealth.tentaclehealth), true);
  assert.equal(Number.isFinite(freeNoHealth.tentaclehealthstart), true);
  assert.equal(freeNoHealth.tentaclehealth, 10);
  assert.equal(freeNoHealth.tentaclehealthstart, 25);
});

test('combat skill messages never emit literal undefined from empty targets, missing metadata, or queue noise', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      demonbuild: 60,
      catbuild: 60,
      purity: 500,
      arousal: 1000,
      enemyarousal: 0,
      enemyarousalmax: 1000,
      vaginaaction: 'demonCorrupt',
      vaginatarget: 99, // missing target -> empty targets
      mouthaction: 'demonCorruptMouth',
      mouthtarget: 99,
      NPCList: [
        { health: 100, healthmax: 100, penis: 'vagina' }, // missing fullDescription & penisdesc
      ],
      tentacles: {
        max: 2,
        active: 2,
        0: { id: 0, head: 'vagina', shaft: 'waist', tentaclehealth: 20, tentaclehealthstart: 20 },
        1: { id: 1, head: 0, shaft: 0, tentaclehealth: 15, tentaclehealthstart: 15 }, // missing fullDesc
      },
    },
  });

  const { V, setup } = host.context;

  // 1. Empty targets on demonCorrupt & demonCorruptMouth must queue non-empty strings without "undefined"
  host.trigger(':passagestart');
  assert.equal(setup.myModCombatSkill.messageQueue.length, 2);
  for (const msg of setup.myModCombatSkill.messageQueue) {
    assert.equal(typeof msg, 'string');
    assert.equal(msg.includes('undefined'), false, `unexpected undefined in message: ${msg}`);
  }

  // 2. Missing fullDescription / penisdesc on targets in catLick & catHeat must use fallbacks
  setup.myModCombatSkill.messageQueue = [];
  V.mouthaction = 'catLick';
  V.mouthtarget = 0;
  V.anusaction = 'catHeat';
  V.anustarget = 0;
  host.trigger(':passagestart');
  assert.equal(setup.myModCombatSkill.messageQueue.length, 2);
  for (const msg of setup.myModCombatSkill.messageQueue) {
    assert.equal(msg.includes('undefined'), false, `unexpected undefined in target message: ${msg}`);
  }

  // 3. Empty targets on catLick & catHeat must not produce undefined
  setup.myModCombatSkill.messageQueue = [];
  V.mouthaction = 'catLick';
  V.mouthtarget = 99;
  V.anusaction = 'catHeat';
  V.anustarget = 99;
  host.trigger(':passagestart');
  assert.equal(setup.myModCombatSkill.messageQueue.length, 2);
  for (const msg of setup.myModCombatSkill.messageQueue) {
    assert.equal(typeof msg, 'string');
    assert.equal(msg.includes('undefined'), false);
  }

  // 4. demonTentacleTransfer with missing tentacle.fullDesc must not set "被惡魔標記的undefined"
  setup.myModCombatSkill.messageQueue = [];
  V.vaginaaction = 'demonTentacleTransfer';
  host.trigger(':passagestart');
  assert.equal(V.tentacles[1].fullDesc.includes('undefined'), false, `got ${V.tentacles[1].fullDesc}`);
  assert.equal(setup.myModCombatSkill.messageQueue.every(m => typeof m === 'string' && !m.includes('undefined')), true);

  // 5. Custom skill returning undefined or null/undefined entries in messageQueue must never wikify "undefined"
  const passageContent = host.context.document.createElement('div');
  passageContent.id = 'passage-content';
  passageContent.appendChild(host.context.document.createElement('div'));
  const renderHost = createCombatSkillHost({
    passageContent,
    V: { combat: 1, leftaction: 'testUndefMsg' },
  });
  renderHost.context.setup.myModCombatSkill.reg({
    id: 'test.undefMsg',
    actionType: ['leftaction'],
    value: 'testUndefMsg',
    effect() {},
    message() { return undefined; },
  });
  renderHost.trigger(':passagestart');
  renderHost.context.setup.myModCombatSkill.messageQueue.push(undefined, null, '   ', 'ok');
  renderHost.trigger(':passagedisplay');
  assert.equal(renderHost.wikifierCalls.length, 1);
  assert.equal(renderHost.wikifierCalls[0].text.includes('ok'), true);
  assert.equal(renderHost.wikifierCalls[0].text.includes('undefined'), false);
});

test('combat skill flushes and clears defeatQueue and messageQueue in finally even on insertion failure or Wikifier throw', () => {
  // 1. Missing #passage-content (!slot) still clears messageQueue so stale messages do not replay
  const noSlotHost = createCombatSkillHost({
    V: { combat: 1 },
  });
  noSlotHost.context.setup.myModCombatSkill.messageQueue.push('stale message');
  noSlotHost.trigger(':passagedisplay');
  assert.equal(noSlotHost.context.setup.myModCombatSkill.messageQueue.length, 0);

  // 2. Throwing Wikifier during displayMessages still clears messageQueue in finally
  const passageContent = noSlotHost.context.document.createElement('div');
  passageContent.id = 'passage-content';
  passageContent.appendChild(noSlotHost.context.document.createElement('div'));
  const throwRenderHost = createCombatSkillHost({
    passageContent,
    V: { combat: 1 },
    onWikify() {
      throw new Error('wikify failed');
    },
  });
  throwRenderHost.context.setup.myModCombatSkill.messageQueue.push('boom message');
  assert.doesNotThrow(() => throwRenderHost.trigger(':passagedisplay'));
  assert.equal(throwRenderHost.context.setup.myModCombatSkill.messageQueue.length, 0);
  assert.equal(throwRenderHost.consoleErrors.length > 0, true);

  // 3. Throwing mid-effect after queueDefeatNPC and throwing inside flushDefeatedNPCs clear defeatQueue/defeatDamageMap
  const npc = { fullDescription: 'Target', health: 10, healthmax: 100 };
  const defeatThrowHost = createCombatSkillHost({
    V: {
      combat: 1,
      leftaction: 'testQueueAndThrow',
      lefttarget: 0,
      NPCList: [npc],
    },
    onWikify(output, text) {
      if (text.includes('<<defeatnpc')) {
        throw new Error('defeatnpc failed');
      }
    },
  });
  defeatThrowHost.context.setup.myModCombatSkill.reg({
    id: 'test.queueAndThrow',
    actionType: ['leftaction'],
    value: 'testQueueAndThrow',
    effect(ctx) {
      ctx.skill;
      defeatThrowHost.context.setup.myModCombatSkill.damageTarget(npc, 10);
      throw new Error('effect failed after queuing defeat');
    },
  });
  defeatThrowHost.trigger(':passagestart');
  assert.deepEqual(Array.from(defeatThrowHost.context.setup.myModCombatSkill.defeatQueue), []);
  assert.deepEqual(JSON.parse(JSON.stringify(defeatThrowHost.context.setup.myModCombatSkill.defeatDamageMap)), {});

  // Direct flushDefeatedNPCs throw also clears queues in finally
  defeatThrowHost.context.setup.myModCombatSkill.queueDefeatNPC(npc, 10);
  assert.throws(() => defeatThrowHost.context.setup.myModCombatSkill.flushDefeatedNPCs(), /defeatnpc failed/);
  assert.deepEqual(Array.from(defeatThrowHost.context.setup.myModCombatSkill.defeatQueue), []);
  assert.deepEqual(JSON.parse(JSON.stringify(defeatThrowHost.context.setup.myModCombatSkill.defeatDamageMap)), {});
});

test('isValidNPC and combat skills exclude already defeated NPCs from targeting, damaging, and healing', () => {
  const defeatedNpc = {
    fullDescription: 'DefeatedThug',
    stance: 'defeated',
    active: 'active',
    health: 20,
    healthmax: 100,
    penis: 'mouth',
  };
  const activeNpc = {
    fullDescription: 'ActiveThug',
    stance: 0,
    active: 'active',
    health: 50,
    healthmax: 100,
    penis: 0,
  };

  const host = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 60,
      angelBanish: 3,
      angelBanishMax: 3,
      catbuild: 60,
      enemyhealth: 50,
      enemyhealthmax: 200,
      enemyarousal: 100,
      enemyanger: 0,
      enemyangermax: 100,
      enemytrust: 50,
      NPCList: [defeatedNpc, activeNpc],
    },
  });

  const { V, setup } = host.context;

  assert.equal(setup.myModCombatSkill.isValidNPC(defeatedNpc), false);
  assert.equal(setup.myModCombatSkill.isValidNPC(activeNpc), true);
  assert.equal(setup.myModCombatSkill.getValidNPCByIndex(0), undefined);
  assert.equal(setup.myModCombatSkill.getValidNPCByIndex(1), activeNpc);
  assert.equal(setup.myModCombatSkill.hasMouthInsertion(), false);
  assert.equal(setup.myModCombatSkill.damageTarget(defeatedNpc, 10), 0);
  assert.equal(defeatedNpc.health, 20);

  // angelPray must NOT heal defeatedNpc or add defeatedNpc's heal to V.enemyhealth
  V.leftaction = 'angelPray';
  host.trigger(':passagestart');
  assert.equal(defeatedNpc.health, 20);
  assert.equal(activeNpc.health, 55); // +5% of 100
  assert.equal(V.enemyhealth, 55); // only activeNpc's +5, not +10

  // holyLight must NOT damage defeatedNpc (even if only defeated NPC is targeted directly or in group)
  V.leftaction = 'myModAngelHolyLight';
  host.trigger(':passagestart');
  assert.equal(defeatedNpc.health, 20);
  assert.equal(activeNpc.health < 55, true);
});

test('catPurrTentacle tooltip and message prompt align with actual stat delta direction', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      catbuild: 60,
      stress: 2000,
      pain: 50,
      arousal: 1000,
      mouthuse: 0,
      mouthaction: 'catPurrTentacle',
      tentacles: {
        max: 1,
        active: 1,
        0: { id: 0, fullDesc: 'TentacleA', head: 0, shaft: 0, tentaclehealth: 20, tentaclehealthstart: 20 },
      },
    },
  });

  const action = host.registeredActions.find(a => a.id === 'catTransform.tentacle.purr.mouthaction');
  assert.ok(action);
  const diffText = action.difficulty();

  host.trigger(':passagestart');
  const { V, setup } = host.context;
  const msgText = setup.myModCombatSkill.messageQueue[0] || '';

  // Actual deltas: stress decreases, pain decreases, arousal increases (+200)
  assert.equal(V.stress < 2000, true);
  assert.equal(V.pain < 50, true);
  assert.equal(V.arousal > 1000, true);

  // Prompt must NOT falsely claim arousal is reduced, and must indicate arousal increase alongside stress/pain reduction
  assert.equal(diffText.includes('疼痛與性奮'), false, `tooltip falsely claims reducing arousal: ${diffText}`);
  assert.equal(diffText.includes('提升性奮') || diffText.includes('增加性奮'), true, `tooltip must state arousal increase: ${diffText}`);
  assert.equal(msgText.includes('燥熱') || msgText.includes('性奮'), true, `message should align with arousal increase: ${msgText}`);
});

test('combat skill messages escape malicious NPC/tentacle descriptions and neutralize raw macro tags before Wikifier', () => {
  const host = createCombatSkillHost({
    V: {
      combat: 1,
      angelbuild: 100,
      vaginastate: 'entrance',
      vaginaaction: 'angelBarrier',
      vaginatarget: 0,
      NPCList: [
        { fullDescription: '<<run pwned()>><img src=x onerror=alert(1)>', health: 100, healthmax: 100, penis: 'vaginaentrance' },
      ],
    },
  });
  const passageContent = host.context.document.createElement('div');
  passageContent.id = 'passage-content';
  passageContent.appendChild(host.context.document.createElement('div'));
  host.context.document.getElementById = id => (id === 'passage-content' ? passageContent : null);

  host.trigger(':passagestart');
  host.trigger(':passagedisplay');
  assert.equal(host.wikifierCalls.length, 1);
  const rendered = host.wikifierCalls[0].text;
  assert.equal(rendered.includes('<<run'), false, `raw macro leaked into Wikifier: ${rendered}`);
  assert.equal(rendered.includes('<img'), false, `raw HTML tag leaked into Wikifier: ${rendered}`);
  assert.equal(rendered.includes('&lt;&lt;run'), true, `expected escaped macro text: ${rendered}`);

  // Also neutralize raw <<...>> pushed directly into messageQueue on next passage while keeping benign <span> markup
  const passageContent2 = host.context.document.createElement('div');
  passageContent2.id = 'passage-content';
  passageContent2.appendChild(host.context.document.createElement('div'));
  host.context.document.getElementById = id => (id === 'passage-content' ? passageContent2 : null);
  host.context.setup.myModCombatSkill.messageQueue.push('<span class="yellow">OK</span><<run evil()>><script>alert(1)</script>');
  host.trigger(':passagedisplay');
  assert.equal(host.wikifierCalls.length, 2);
  const rendered2 = host.wikifierCalls[1].text;
  assert.equal(rendered2.includes('<span class="yellow">OK</span>'), true);
  assert.equal(rendered2.includes('<<run'), false);
  assert.equal(rendered2.includes('<script'), false);
});




