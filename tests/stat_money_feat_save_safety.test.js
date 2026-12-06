const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readScript(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function createJqBus() {
  const listeners = [];
  const docWrapper = {
    on(eventName, fn) {
      listeners.push({ eventName, fn, once: false });
      return docWrapper;
    },
    one(eventName, fn) {
      listeners.push({ eventName, fn, once: true });
      return docWrapper;
    },
    off(eventName, fn) {
      for (let i = listeners.length - 1; i >= 0; i -= 1) {
        const entry = listeners[i];
        if (entry.eventName === eventName && (!fn || entry.fn === fn)) {
          listeners.splice(i, 1);
        }
      }
      return docWrapper;
    },
  };

  function $(target) {
    if (target && typeof target === 'object' && !Array.isArray(target) && target.nodeType === undefined && Object.keys(target).length === 0) {
      return docWrapper;
    }
    return docWrapper;
  }

  return {
    $,
    trigger(eventName, ...args) {
      const snapshot = listeners.filter(entry => entry.eventName === eventName);
      for (const entry of snapshot) {
        if (entry.once) {
          const idx = listeners.indexOf(entry);
          if (idx >= 0) listeners.splice(idx, 1);
        }
        entry.fn(...args);
      }
    },
  };
}

function runScript(relPath, sandbox) {
  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;
  new vm.Script(readScript(relPath), { filename: relPath }).runInContext(context);
  return context;
}

test('CE_statControl: boots safely without V/setup/Macro and preserves existing CE_VarHook_enable', () => {
  assert.doesNotThrow(() => {
    runScript('scripts/CE_statControl.js', {
      console: { log() {}, warn() {}, error() {} },
    });
  });

  const bus = createJqBus();
  const V = { CE_VarHook_enable: true, stress: 10 };
  runScript('scripts/CE_statControl.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    V,
    State: { variables: V },
    setup: {},
    Macro: { get: () => null },
  });
  assert.equal(V.CE_VarHook_enable, true);
});

test('CE_statControl VarHook: preserves enumerability, gates on per-stat toggle, clamps DoL bounds, and guards non-finite values', () => {
  const bus = createJqBus();
  const V = {
    CE_VarHook_enable: true,
    pain: 10,
    trauma: 100,
    control: 500,
    stress: 50,
    arousal: 100,
    tiredness: 100,
    angelBanish: 5,
    angelBanishMax: 10,
    oxygen: 500,
    oxygenmax: 1000,
    stressmax: 10000,
    traumamax: 5000,
    controlmax: 1000,
    arousalmax: 10000,
    CE_painCheat: false,
    CE_painMultiplier: 0.2,
    CE_painNegativeMultiplier: 2,
    CE_traumaCheat: false,
    CE_traumaMultiplier: 0.5,
    CE_traumaNegativeMultiplier: 2,
    CE_controlCheat: false,
    CE_controlMultiplier: 3,
    CE_controlNegativeMultiplier: 0.5,
    CE_stressCheat: true,
    CE_stressMultiplier: 0.5,
    CE_stressNegativeMultiplier: 2,
    CE_arousalCheat: false,
    CE_arousalMultiplier: 0.5,
    CE_arousalNegativeMultiplier: 2,
    CE_tiredCheat: false,
    CE_tiredMultiplier: 0.5,
    CE_tiredNegativeMultiplier: 2,
    CE_noAngelBanishLoss: false,
    CE_lockOxygenEnabled: true,
  };

  runScript('scripts/CE_statControl.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    V,
    State: { variables: V },
    setup: {},
    Macro: { get: () => null },
  });

  bus.trigger(':passagestart');

  // 1. Enumerable properties survive JSON serialization & Object.keys
  for (const stat of ['pain', 'trauma', 'control', 'stress', 'arousal', 'tiredness', 'angelBanish', 'oxygen']) {
    const desc = Object.getOwnPropertyDescriptor(V, stat);
    assert.equal(desc.enumerable, true, `${stat} must stay enumerable`);
    assert.equal(desc.configurable, true, `${stat} must stay configurable`);
  }
  const serialized = JSON.parse(JSON.stringify(V));
  assert.equal(serialized.stress, 50);
  assert.equal(serialized.pain, 10);
  assert.equal(serialized.oxygen, 500);

  // 2. Per-stat toggle gating: painCheat is false so pain passes through unmodified even though CE_VarHook_enable is true
  V.pain += 20;
  assert.equal(V.pain, 30);

  // oxygen lock is enabled so negative change is blocked while pain was untouched
  V.oxygen -= 100;
  assert.equal(V.oxygen, 500);

  // stressCheat is true so positive change is multiplied by 0.5
  V.stress += 100;
  assert.equal(V.stress, 100);

  // 3. DoL bounds clamping: lower bound 0 and upper bound DoL max
  V.stress -= 500; // 100 - 500 * 2 = -900 -> clamped to 0
  assert.equal(V.stress, 0);

  V.CE_stressMultiplier = 500;
  V.stress += 100; // 0 + 100 * 500 = 50000 -> clamped to V.stressmax (10000)
  assert.equal(V.stress, 10000);

  V.CE_painCheat = true;
  V.CE_painMultiplier = 10;
  V.pain += 100; // 30 + 1000 -> clamped to DoL pain max 200
  assert.equal(V.pain, 200);

  V.pain = 0;
  V.pain = -25; // setting below 0 while active keeps 0 instead of leaking -25
  assert.equal(V.pain, 0);

  // Non-finite write does not poison stat with NaN
  V.CE_painMultiplier = 1;
  V.pain = 25;
  assert.equal(V.pain, 25);
  V.pain = Number.NaN;
  assert.equal(V.pain, 25);

  // Missing or NaN multiplier falls back cleanly to 1 instead of NaN
  delete V.CE_stressMultiplier;
  V.stress = 100; // currently 10000 -> 100 is -9900 * 2 -> 0
  V.CE_stressMultiplier = Number.NaN;
  V.stress += 50;
  assert.equal(V.stress, 50);
});

test('CE_statControl macro hooks: avoid NaN after clearCEVars or save load and guard non-finite args', () => {
  const bus = createJqBus();
  const macros = new Map();
  const applied = [];

  for (const name of ['pain', 'masopain', 'trauma', 'control', 'stress', 'arousal', 'tiredness', 'oralskill']) {
    macros.set(name, {
      handler() {
        applied.push({ name, args: [...this.args] });
      },
    });
  }

  const V = { pain: 10, stress: 10, oralskill: 0 };
  const ctx = runScript('scripts/CE_statControl.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    V,
    State: { variables: V },
    setup: {},
    Macro: { get: name => macros.get(name) || null },
  });

  bus.trigger(':passagedisplay');

  // Simulate clearCEVars() deleting multipliers, then user enables CE_painCheat / CE_stressCheat / CE_skillCheat
  delete V.CE_painMultiplier;
  delete V.CE_painNegativeMultiplier;
  V.CE_painCheat = true;

  delete V.CE_stressMultiplier;
  V.CE_stressCheat = true;

  delete V.CE_skillMultiplier;
  V.CE_skillCheat = true;

  macros.get('pain').handler.call({ args: [12] });
  macros.get('pain').handler.call({ args: [-5, 2] });
  macros.get('stress').handler.call({ args: [20] });
  macros.get('oralskill').handler.call({ args: [10] });

  assert.deepEqual(applied[0], { name: 'pain', args: [12, 4] });
  assert.deepEqual(applied[1], { name: 'pain', args: [-5, 2] });
  assert.deepEqual(applied[2], { name: 'stress', args: [20] });
  assert.deepEqual(applied[3], { name: 'oralskill', args: [10] });

  // Simulate loading a save where CE_stressCheat is true and CE_stressMultiplier is NaN
  const loadedV = { CE_stressCheat: true, CE_stressMultiplier: Number.NaN, CE_painCheat: true, CE_painMultiplier: 0.5 };
  ctx.State.variables = loadedV;
  ctx.V = loadedV;
  macros.get('stress').handler.call({ args: [15] });
  assert.deepEqual(applied[4], { name: 'stress', args: [15] });

  // Non-finite arg must not write NaN into args[0]
  macros.get('pain').handler.call({ args: ['not-a-number'] });
  assert.equal(applied[5].args[0], 'not-a-number');
});

test('CE_statControl disables production DEBUG/duplicate-hook log spam unless V.debug == 1', () => {
  const bus = createJqBus();
  const logs = [];
  const warns = [];
  const macros = new Map([
    ['pain', { handler() {} }],
    ['stress', { handler() {} }],
  ]);

  const V = {
    debug: 0,
    CE_VarHook_enable: false,
    CE_painCheat: false,
    pain: 10,
    stress: 20,
  };

  const ctx = runScript('scripts/CE_statControl.js', {
    console: {
      log: (...args) => logs.push(args.join(' ')),
      warn: (...args) => warns.push(args.join(' ')),
      error() {},
    },
    document: {},
    $: bus.$,
    V,
    State: { variables: V },
    setup: {},
    Macro: { get: name => macros.get(name) || null },
  });

  // Trigger multiple passage transitions, stat writes, and macro executions with debug disabled
  bus.trigger(':passagestart');
  bus.trigger(':passagedisplay');
  bus.trigger(':passagestart');
  bus.trigger(':passagedisplay');

  V.pain += 5;
  V.CE_VarHook_enable = true;
  V.stress += 10;
  macros.get('pain').handler.call({ args: [4] });
  macros.get('stress').handler.call({ args: [5] });

  assert.deepEqual(logs, [], 'expected zero console.log spam when V.debug != 1');
  assert.deepEqual(warns, [], 'expected zero duplicate-hook/missing-macro console.warn spam when V.debug != 1');

  // Enabling V.debug = 1 turns VarHook/macroHook debug logging back on
  V.debug = 1;
  V.CE_painCheat = true;
  V.CE_painMultiplier = 2;
  V.pain += 5;
  macros.get('pain').handler.call({ args: [3] });
  assert.equal(logs.length > 0, true, 'expected debug logs when V.debug == 1');
  assert.equal(typeof ctx.VarHook, 'object');
});

test('CE_statControl macro lock uses re-entrant depth tracking across nested hooked macros', () => {
  const bus = createJqBus();
  const macros = new Map();
  let stressLockInsideOuterAfterInner = null;
  let stressValAfterOuter = null;

  const V = {
    debug: 0,
    CE_VarHook_enable: true,
    CE_painCheat: true,
    CE_painMultiplier: 2,
    CE_stressCheat: true,
    CE_stressMultiplier: 3,
    pain: 10,
    stress: 100,
  };
  const setupObj = {};

  macros.set('pain', {
    handler() {
      V.pain += Number(this.args[0] || 0);
      if (this.args[1] === 'throw') {
        throw new Error('inner macro error');
      }
    },
  });

  macros.set('stress', {
    handler() {
      // Nested hooked macro invocation (simulating a macro calling another hooked macro)
      macros.get('pain').handler.call({ args: [5] });
      stressLockInsideOuterAfterInner = setupObj.CE_macroLock;
      // Because outer <<stress>> is still active, VarHook must STILL see CE_macroLock active
      V.stress += Number(this.args[0] || 0);
      stressValAfterOuter = V.stress;
    },
  });

  runScript('scripts/CE_statControl.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    V,
    State: { variables: V },
    setup: setupObj,
    Macro: { get: name => macros.get(name) || null },
  });

  bus.trigger(':passagestart');
  bus.trigger(':passagedisplay');

  // Outer <<stress 10>> multiplies arg by 3 -> +30 inside handler; VarHook must NOT multiply it again
  macros.get('stress').handler.call({ args: [10] });
  assert.equal(Boolean(stressLockInsideOuterAfterInner), true, 'CE_macroLock must stay active after inner macro finishes');
  assert.equal(stressValAfterOuter, 130, 'VarHook must remain locked during remainder of outer macro');
  assert.equal(V.pain, 20, 'inner <<pain 5>> scaled once by macroHook (5*2)');
  assert.equal(Boolean(setupObj.CE_macroLock), false, 'CE_macroLock must clear after outer macro finishes');

  // Even when inner macro throws, outer lock depth remains true until outer macro unwinds
  let lockDuringCatch = null;
  macros.set('trauma', {
    handler() {
      try {
        macros.get('pain').handler.call({ args: [2, 'throw'] });
      } catch (_err) {
        lockDuringCatch = setupObj.CE_macroLock;
      }
      V.trauma = (V.trauma || 0) + 10;
    },
  });
  V.trauma = 0;
  V.CE_traumaCheat = true;
  V.CE_traumaMultiplier = 5;
  bus.trigger(':passagedisplay');
  macros.get('trauma').handler.call({ args: [1] });
  assert.equal(Boolean(lockDuringCatch), true, 'CE_macroLock must stay active when inner macro throws inside outer macro');
  assert.equal(V.trauma, 10, 'VarHook must remain locked during outer macro after inner throw');
  assert.equal(Boolean(setupObj.CE_macroLock), false);

  // Subsequent direct non-macro stat writes still trigger VarHook normally
  V.stress += 10;
  assert.equal(V.stress, 160);
});

test('CE_MoneyCheat macro hook: outputs finite integer pence, avoids double-hook, and falls back to originalHandler', () => {
  // 1. With global money() absent, falls back to originalHandler and rounds fractional pence
  const V = {
    money: 1000,
    CE_moneyCheat: true,
    CE_moneyInMultiplier: 1.5,
    CE_moneyOutMultiplier: 0.3,
    CE_moneyWatchEnabled: false,
  };
  let originalCalls = 0;
  const macro = {
    handler() {
      originalCalls += 1;
      V.money += Number(this.args[0]);
    },
  };
  const baseEnv = () => ({
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: createJqBus().$,
    V,
    State: { variables: V },
    Macro: { get: name => (name === 'money' ? macro : null) },
    modUtils: {
      getLogger: () => ({ log() {}, error() {} }),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch' } : undefined),
    },
    maplebirch: { dynamic: { regTimeEvent() {} } },
    setInterval: () => 1,
    clearInterval() {},
  });

  runScript('scripts/CE_MoneyCheat.js', baseEnv());
  // Re-running script must not double-hook macro.handler
  runScript('scripts/CE_MoneyCheat.js', baseEnv());

  // 15 * 1.5 = 22.5 -> integer 23; if double-hooked it would be multiplied twice
  macro.handler.call({ args: [15, 'tip'] });
  assert.equal(originalCalls, 1);
  assert.equal(V.money, 1023);

  // -15 * 0.3 = -4.5 -> rounded to integer -4 (not -4.5 or -4.499999999999999)
  macro.handler.call({ args: [-15, 'shop'] });
  assert.equal(originalCalls, 2);
  assert.equal(V.money, 1019);
  assert.equal(Number.isInteger(V.money), true);

  // Missing multiplier after clearCEVars or NaN input must not write NaN to V.money
  delete V.CE_moneyInMultiplier;
  macro.handler.call({ args: [100, 'job'] });
  assert.equal(V.money, 1119);

  macro.handler.call({ args: ['bad-input', 'job'] });
  assert.equal(V.money, 1119);
  assert.equal(Number.isFinite(V.money), true);

  // 2. With global money() present, uses rounded integer pence and calls money()
  const moneyCalls = [];
  const V2 = {
    money: 500,
    CE_moneyCheat: true,
    CE_moneyInMultiplier: 2.5,
    CE_moneyOutMultiplier: 0.1,
    CE_moneyWatchEnabled: true,
    CE_moneyChangeQueue: [],
  };
  const macro2 = {
    handler() {
      throw new Error('should prefer global money() when exposed');
    },
  };
  runScript('scripts/CE_MoneyCheat.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: createJqBus().$,
    V: V2,
    State: { variables: V2 },
    Macro: { get: name => (name === 'money' ? macro2 : null) },
    money(amount, source, optional) {
      moneyCalls.push({ amount, source, optional });
      V2.money += amount;
    },
    modUtils: {
      getLogger: () => ({ log() {}, error() {} }),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch' } : undefined),
    },
    maplebirch: { dynamic: { regTimeEvent() {} } },
    setInterval: () => 1,
    clearInterval() {},
  });

  // 1 * 0.1 = 0.1 -> rounds to 0, -1 * 0.1 = -0.1 -> rounds to 0 (no -0), source preserved
  macro2.handler.call({ args: [-1, 'fee'] });
  assert.equal(Object.is(moneyCalls[0].amount, 0), true);
  assert.equal(moneyCalls[0].source, 'fee');
  assert.equal(V2.money, 500);
  assert.deepEqual(JSON.parse(JSON.stringify(V2.CE_moneyChangeQueue)), [{ delta: 0, source: 'fee' }]);

  // 7 * 2.5 = 17.5 -> 18, original source 'dance_tip' preserved
  macro2.handler.call({ args: [7, 'dance_tip'] });
  assert.equal(moneyCalls[1].amount, 18);
  assert.equal(moneyCalls[1].source, 'dance_tip');
  assert.equal(V2.money, 518);
});

test('CE_MoneyCheat watch: snaps float drift, resets baseline on Save.onLoad / undo / toggle, and avoids cross-save dupes', () => {
  assert.doesNotThrow(() => {
    runScript('scripts/CE_MoneyCheat.js', {
      console: { log() {}, warn() {}, error() {} },
    });
  });

  const bus = createJqBus();
  const onLoadCallbacks = [];
  let onSecAction = null;
  const wikified = [];

  let saveA = {
    money: 1000,
    CE_moneyCheat: true,
    CE_moneyInMultiplier: 2,
    CE_moneyOutMultiplier: 0.5,
    CE_moneyWatchEnabled: true,
    CE_moneyChangeQueue: [],
  };

  const macro = {
    handler() {
      const amt = Number(this.args[0]);
      ctx.State.variables.money += amt;
    },
  };

  const stateObj = {
    variables: saveA,
    activeIndex: 1,
    turns: 2,
    active: { title: 'Bedroom' },
  };

  const ctx = runScript('scripts/CE_MoneyCheat.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    get V() {
      return stateObj.variables;
    },
    State: stateObj,
    Save: {
      onLoad: {
        add(fn) {
          onLoadCallbacks.push(fn);
        },
      },
    },
    Macro: { get: name => (name === 'money' ? macro : null) },
    Wikifier: {
      wikifyEval(code) {
        wikified.push(code);
        const match = code.match(/^<<money\s+(-?\d+(?:\.\d+)?)/);
        if (match) {
          macro.handler.call({ args: [Number(match[1]), 'unknown'] });
        }
      },
    },
    modUtils: {
      getLogger: () => ({ log() {}, error() {} }),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch' } : undefined),
    },
    maplebirch: {
      dynamic: {
        regTimeEvent(_event, _name, cfg) {
          onSecAction = cfg.action;
        },
      },
    },
    setInterval: () => 1,
    clearInterval() {},
  });

  assert.equal(typeof onSecAction, 'function');

  // 1. Initial tick establishes baseline = 1000, no unexpected delta
  onSecAction();
  assert.equal(saveA.money, 1000);
  assert.equal(wikified.length, 0);

  // Tiny float noise in CE_moneyWatch must not trigger <<money>> loop
  saveA.money = 1000 + 1e-12;
  assert.equal(ctx.CE_moneyWatch(1000), 0);
  onSecAction();
  assert.equal(wikified.length, 0);
  saveA.money = 1000;
  onSecAction();

  // 2. Normal forward passage link ($money += 50 outside macro) is still caught and routed
  stateObj.activeIndex = 2;
  stateObj.turns = 3;
  stateObj.active = { title: 'Cafe' };
  saveA.money = 1050;
  bus.trigger(':passageinit');
  onSecAction();
  assert.equal(wikified.length, 1);
  assert.equal(saveA.money, 1100); // +50 * 2 = +100 -> 1100

  // 3. History undo back to activeIndex = 1 (money = 1000) resets baseline, does NOT deduct money!
  stateObj.activeIndex = 1;
  stateObj.turns = 2;
  stateObj.active = { title: 'Bedroom' };
  saveA.money = 1000;
  bus.trigger(':passageinit');
  onSecAction();
  assert.equal(wikified.length, 1);
  assert.equal(saveA.money, 1000);

  // 4. Save.onLoad resets baseline when loading Save B (money = 250)
  const saveB = {
    money: 250,
    CE_moneyCheat: true,
    CE_moneyInMultiplier: 2,
    CE_moneyOutMultiplier: 0.5,
    CE_moneyWatchEnabled: true,
    CE_moneyChangeQueue: [],
  };
  stateObj.variables = saveB;
  stateObj.activeIndex = 5;
  stateObj.turns = 6;
  stateObj.active = { title: 'Forest' };
  for (const fn of onLoadCallbacks) fn();
  onSecAction();
  assert.equal(wikified.length, 1);
  assert.equal(saveB.money, 250);

  // 5. Toggling CE_moneyWatchEnabled off, changing money, then back on resets baseline (even without a tick while off)
  saveB.CE_moneyWatchEnabled = false;
  saveB.money = 900;
  saveB.CE_moneyWatchEnabled = true;
  onSecAction();
  assert.equal(wikified.length, 1);
  assert.equal(saveB.money, 900);

  // Also test toggling off -> tick -> change money -> toggling on -> tick
  saveB.CE_moneyWatchEnabled = false;
  onSecAction();
  saveB.money = 400;
  saveB.CE_moneyWatchEnabled = true;
  onSecAction();
  assert.equal(wikified.length, 1);
  assert.equal(saveB.money, 400);
});

test('CE_MoneyCheat avoids setInterval polling, preserves fallback source, and handles NaN balances cleanly', () => {
  // 1. Unready V at boot must NOT start an unbounded setInterval poll; initializes on :storyready once V appears
  const bus = createJqBus();
  let setIntervalCalls = 0;
  const stateObj = { variables: undefined };
  const origCalls = [];
  const macro = {
    handler() {
      origCalls.push([...this.args]);
      if (stateObj.variables && Number.isFinite(stateObj.variables.money)) {
        stateObj.variables.money += Number(this.args[0]);
      }
    },
  };
  let onSecAction = null;
  const onLoadCallbacks = [];
  const wikified = [];

  const ctx = runScript('scripts/CE_MoneyCheat.js', {
    console: { log() {}, warn() {}, error() {} },
    document: {},
    $: bus.$,
    get V() {
      return stateObj.variables;
    },
    State: stateObj,
    Save: { onLoad: { add: fn => onLoadCallbacks.push(fn) } },
    Macro: { get: name => (name === 'money' ? macro : null) },
    Wikifier: { wikifyEval: code => wikified.push(code) },
    modUtils: {
      getLogger: () => ({ log() {}, error() {} }),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch' } : undefined),
    },
    maplebirch: {
      dynamic: {
        regTimeEvent(_e, _n, cfg) {
          onSecAction = cfg.action;
        },
      },
    },
    setInterval: () => {
      setIntervalCalls += 1;
      return 1;
    },
    clearInterval() {},
  });

  assert.equal(setIntervalCalls, 0, 'CE_MoneyCheat must not spawn setInterval polling when V is unready');

  const lateV = { money: 1000 };
  stateObj.variables = lateV;
  bus.trigger(':storyready');
  assert.equal(lateV.CE_moneyCheat, false);
  assert.equal(lateV.CE_moneyInMultiplier, 2);
  assert.equal(lateV.CE_moneyOutMultiplier, 0.5);
  assert.equal(lateV.CE_moneyWatchEnabled, false);

  // Subsequent :passagestart after clearCEVars must NOT resurrect cleared multipliers
  delete lateV.CE_moneyInMultiplier;
  bus.trigger(':passagestart');
  assert.equal('CE_moneyInMultiplier' in lateV, false);

  // 2. Fallback originalHandler preserves original source name instead of mutating it
  lateV.CE_moneyCheat = true;
  lateV.CE_moneyInMultiplier = 2;
  macro.handler.call({ args: [50, 'stall_rent'] });
  assert.deepEqual(origCalls[0], [100, 'stall_rent']);
  assert.equal(lateV.money, 1100);

  // 3. NaN / Infinity balances are handled cleanly without poisoning V.money or passing NaN to <<money>>
  lateV.CE_moneyWatchEnabled = true;
  assert.equal(ctx.CE_moneyWatch(1100), 0);
  assert.equal(ctx.CE_moneyWatch(Number.NaN), 0);
  onSecAction(); // Establishes finite baseline = 1100
  lateV.money = Number.NaN;
  assert.equal(ctx.CE_moneyWatch(1100), 0);
  onSecAction();
  assert.equal(lateV.money, 1100, 'moneyWatchAction should restore last valid balance when V.money turns NaN');
  assert.equal(wikified.length, 0);

  // Starting watch on a loaded save where V.money is already NaN (lastMoney === null) must not crash or write null
  const nanWatchV = { money: Number.NaN, CE_moneyWatchEnabled: true };
  stateObj.variables = nanWatchV;
  for (const fn of onLoadCallbacks) fn();
  onSecAction();
  assert.equal(Number.isNaN(nanWatchV.money), true);
  assert.equal(wikified.length, 0);
});

function createMinimalDocument() {
  class MiniNode {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.className = '';
      this.textContent = '';
      this.style = {};
      this.attrs = {};
      this.children = [];
      this.listeners = {};
      this.disabled = false;
      this.selected = false;
      this.value = '';
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    }
    addEventListener(ev, fn) {
      if (!this.listeners[ev]) this.listeners[ev] = [];
      this.listeners[ev].push(fn);
    }
    appendChild(child) {
      this.children.push(child);
      return child;
    }
    set innerHTML(val) {
      if (val === '') this.children = [];
    }
    get innerHTML() {
      return '';
    }
    collectText() {
      let out = this.textContent ? [this.textContent] : [];
      for (const child of this.children) {
        if (child && typeof child.collectText === 'function') {
          out = out.concat(child.collectText());
        }
      }
      return out;
    }
    findButtons() {
      let out = this.tagName === 'BUTTON' ? [this] : [];
      for (const child of this.children) {
        if (child && typeof child.findButtons === 'function') {
          out = out.concat(child.findButtons());
        }
      }
      return out;
    }
  }

  return {
    createElement(tag) {
      return new MiniNode(tag);
    },
    MiniNode,
  };
}

test('CE_featUnlocker: excludes metadata and prototype keys from panel list and toggleFeat', () => {
  const storage = new Map();
  const macros = new Map();
  const doc = createMinimalDocument();
  let updated = 0;

  const V = {
    feats: {
      locked: true,
      currentSave: {},
      allSaves: { points: 5, specialClothes: ['set1'], seeds: ['seed1'] },
    },
  };

  const ctx = runScript('scripts/CE_featUnlocker.js', {
    console: { log() {}, warn() {}, error() {} },
    document: doc,
    V,
    State: { variables: V },
    setup: {
      feats: {
        points: 5,
        specialClothes: ['set1'],
        seeds: ['seed1'],
        'Real Feat': { title: 'Real Feat', desc: 'Desc', hint: 'Hint' },
      },
      specialClothesSets: {},
    },
    updateFeats: () => {
      updated += 1;
    },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    Macro: {
      add(name, def) {
        macros.set(name, def);
      },
    },
  });

  // 1. CE_FeatUnlockerPanel must not render points, specialClothes, or seeds as feat entries
  const output = new doc.MiniNode('div');
  macros.get('CE_FeatUnlockerPanel').handler.call({ output });
  const renderedTexts = output.collectText().join('\n');
  assert.equal(renderedTexts.includes('Real Feat'), true);
  assert.equal(renderedTexts.includes('共 1 项'), true);
  assert.equal(renderedTexts.includes('points'), false);
  assert.equal(renderedTexts.includes('specialClothes'), false);
  assert.equal(renderedTexts.includes('seeds'), false);

  // 2. toggleFeat rejects metadata and prototype keys without mutating V.feats or calling updateFeats
  for (const forbidden of ['points', 'specialClothes', 'seeds', '__proto__', 'constructor', 'prototype', '']) {
    assert.equal(ctx.toggleFeat(forbidden, true), false);
    assert.equal(ctx.toggleFeat(forbidden, false), false);
  }
  assert.equal(V.feats.allSaves.points, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(V.feats.allSaves.specialClothes)), ['set1']);
  assert.deepEqual(JSON.parse(JSON.stringify(V.feats.allSaves.seeds)), ['seed1']);
  assert.equal('points' in V.feats.currentSave, false);
  assert.equal(updated, 0);
});

test('CE_featUnlocker: safely parses malformed dolFeats and merges rather than overwrites global feats', () => {
  const storage = new Map();
  const wikiCalls = [];
  const doc = createMinimalDocument();
  let updated = 0;

  const makeCtx = V => runScript('scripts/CE_featUnlocker.js', {
    console: { log() {}, warn() {}, error() {} },
    document: doc,
    $: Object.assign(() => ({}), { wiki: code => wikiCalls.push(code) }),
    V,
    State: { variables: V },
    setup: {
      feats: {
        points: 0,
        specialClothes: [],
        seeds: [],
        'First Feat': { title: 'First Feat' },
        'Second Feat': { title: 'Second Feat' },
      },
      specialClothesSets: {
        'newSet': { feat: 'First Feat' },
      },
    },
    updateFeats: () => {
      updated += 1;
    },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    Macro: { add() {} },
  });

  // 1. Corrupt/non-object dolFeats must not crash toggleFeat(..., false)
  for (const malformed of ['{broken-json', 'null', '[1,2,3]', '"just-a-string"', '42']) {
    storage.set('dolFeats', malformed);
    const V = {
      feats: {
        locked: false,
        currentSave: { 'First Feat': '2026-01-01T00:00:00.000Z' },
        allSaves: { points: 10, specialClothes: [], seeds: [], 'First Feat': '2026-01-01T00:00:00.000Z' },
      },
    };
    const ctx = makeCtx(V);
    assert.doesNotThrow(() => ctx.toggleFeat('First Feat', false));
    assert.equal('First Feat' in V.feats.currentSave, false);
  }

  // 2. toggleFeat(name, true) and toggleFeat(name, false) preserve other saves' global feats
  storage.set('dolFeats', JSON.stringify({
    points: 25,
    specialClothes: ['saveASet'],
    seeds: ['seedA'],
    'Other Save Feat': '2025-12-01T00:00:00.000Z',
    'Temp Feat': '2025-12-02T00:00:00.000Z',
  }));
  const V2 = {
    feats: {
      locked: true,
      currentSave: { 'Temp Feat': '2025-12-02T00:00:00.000Z' },
      allSaves: { points: 0, specialClothes: [], seeds: [] },
    },
  };
  const ctx2 = makeCtx(V2);

  ctx2.toggleFeat('First Feat', true);
  assert.equal(wikiCalls[0], '<<displayFeat "First Feat">>');
  let stored = JSON.parse(storage.get('dolFeats'));
  assert.equal(stored['Other Save Feat'], '2025-12-01T00:00:00.000Z');
  assert.ok(stored['First Feat']);
  assert.deepEqual(stored.specialClothes, ['saveASet']);
  assert.deepEqual(stored.seeds, ['seedA']);
  assert.equal(stored.points, 25);

  ctx2.toggleFeat('Temp Feat', false);
  stored = JSON.parse(storage.get('dolFeats'));
  assert.equal('Temp Feat' in stored, false);
  assert.equal(stored['Other Save Feat'], '2025-12-01T00:00:00.000Z');
  assert.ok(stored['First Feat']);

  // 3. unlockAllFeats() merges existing global feats rather than clobbering them
  storage.set('dolFeats', JSON.stringify({
    points: 30,
    specialClothes: ['saveASet'],
    seeds: ['seedA'],
    'Other Save Feat': '2025-12-01T00:00:00.000Z',
  }));
  const V3 = {
    feats: {
      locked: true,
      currentSave: {},
      allSaves: { points: 0, specialClothes: ['localSet'], seeds: [] },
    },
  };
  const ctx3 = makeCtx(V3);
  ctx3.unlockAllFeats();
  stored = JSON.parse(storage.get('dolFeats'));
  assert.equal(stored['Other Save Feat'], '2025-12-01T00:00:00.000Z');
  assert.ok(stored['First Feat']);
  assert.ok(stored['Second Feat']);
  assert.deepEqual(stored.specialClothes.sort(), ['localSet', 'newSet', 'saveASet']);
  assert.deepEqual(stored.seeds, ['seedA']);
  assert.equal(stored.points, 30);
});

test('CE_featUnlocker: blocks all feat and dolFeats writes while CEStorySandbox is active', () => {
  const storage = new Map();
  const initialDolFeats = JSON.stringify({
    points: 10,
    specialClothes: ['keptSet'],
    seeds: [],
    'Existing Feat': '2026-01-01T00:00:00.000Z',
  });
  storage.set('dolFeats', initialDolFeats);

  const macros = new Map();
  const doc = createMinimalDocument();
  let updated = 0;
  let displayCalls = 0;
  let sandboxActive = true;

  const V = {
    feats: {
      locked: true,
      currentSave: { 'Existing Feat': '2026-01-01T00:00:00.000Z' },
      allSaves: { points: 10, specialClothes: ['keptSet'], seeds: [], 'Existing Feat': '2026-01-01T00:00:00.000Z' },
    },
  };

  const ctx = runScript('scripts/CE_featUnlocker.js', {
    console: { log() {}, warn() {}, error() {} },
    document: doc,
    V,
    State: { variables: V },
    setup: {
      CEStorySandbox: {
        isActive: () => sandboxActive,
      },
      feats: {
        points: 0,
        specialClothes: [],
        seeds: [],
        'Existing Feat': { title: 'Existing Feat' },
        'Sandbox Feat': { title: 'Sandbox Feat' },
      },
      specialClothesSets: {
        sandboxSet: { feat: 'Sandbox Feat' },
      },
    },
    updateFeats: () => {
      updated += 1;
    },
    displayFeat: () => {
      displayCalls += 1;
    },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    Macro: {
      add(name, def) {
        macros.set(name, def);
      },
    },
  });

  // 1. Direct API calls refuse to write while sandbox is active
  assert.equal(ctx.unlockAllFeats(), false);
  assert.equal(ctx.resetAllFeats(), false);
  assert.equal(ctx.toggleFeat('Sandbox Feat', true), false);
  assert.equal(ctx.toggleFeat('Existing Feat', false), false);

  assert.equal(V.feats.locked, true);
  assert.equal('Sandbox Feat' in V.feats.currentSave, false);
  assert.equal('Existing Feat' in V.feats.currentSave, true);
  assert.equal(storage.get('dolFeats'), initialDolFeats);
  assert.equal(updated, 0);
  assert.equal(displayCalls, 0);

  // 2. UI panel disables write action buttons while sandbox is active
  const output = new doc.MiniNode('div');
  macros.get('CE_FeatUnlockerPanel').handler.call({ output });
  const buttons = output.findButtons();
  const actionButtons = buttons.filter(b => /Unlock|Lock|Unlock All|Reset All/.test(b.textContent));
  assert.ok(actionButtons.length >= 4);
  assert.equal(actionButtons.every(b => b.disabled === true), true);

  // 3. Exiting sandbox restores normal write ability
  sandboxActive = false;
  assert.equal(ctx.toggleFeat('Sandbox Feat', true), true);
  assert.equal('Sandbox Feat' in V.feats.currentSave, true);
  assert.equal(updated, 1);
  assert.equal(displayCalls, 1);
});

test('CE_featUnlocker (#57 AC1): keeps search input persistently mounted outside results container and handles Chinese IME composition and debounce', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const storage = new Map();
  const macros = new Map();
  const doc = createMinimalDocument();
  const findAll = (node, pred) => {
    if (!node) return [];
    const out = pred(node) ? [node] : [];
    for (const child of node.children || []) out.push(...findAll(child, pred));
    return out;
  };
  const dispatch = (node, eventName, eventObj = {}) => {
    for (const fn of [...(node.listeners[eventName] || [])]) {
      fn.call(node, { type: eventName, ...eventObj });
    }
  };

  const V = {
    feats: {
      locked: false,
      currentSave: {},
      allSaves: { points: 0, specialClothes: [], seeds: [] },
    },
  };

  const ctx = runScript('scripts/CE_featUnlocker.js', {
    console: { log() {}, warn() {}, error() {} },
    document: doc,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: id => clearTimeout(id),
    V,
    State: { variables: V },
    setup: {
      feats: {
        points: 0,
        specialClothes: [],
        seeds: [],
        featA: { title: '成就甲', desc: '测试成就一', hint: '' },
        featB: { title: 'Bravo', desc: 'Second feat', hint: '' },
        featC: { title: 'Charlie', desc: 'Third feat', hint: '' },
      },
      specialClothesSets: {},
    },
    updateFeats: () => {},
    displayFeat: () => {},
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    Macro: {
      add(name, def) {
        macros.set(name, def);
      },
    },
  });

  const output = new doc.MiniNode('div');
  macros.get('CE_FeatUnlockerPanel').handler.call({ output });

  const initialInputs = findAll(output, n => n.tagName === 'INPUT');
  assert.equal(initialInputs.length, 1);
  const searchInput = initialInputs[0];
  const resultsEl = findAll(output, n => String(n.className || '').split(/\s+/).includes('CE-feat-results'))[0];
  assert.ok(resultsEl, 'CE-feat-results dynamic container must exist');
  assert.equal(findAll(resultsEl, n => n === searchInput).length, 0, 'search input must stay outside CE-feat-results');

  // 1) IME composition skips premature renders on intermediate pinyin inputs
  dispatch(searchInput, 'compositionstart');
  searchInput.value = 'cheng';
  dispatch(searchInput, 'input', { isComposing: true });
  searchInput.value = 'chengjiu';
  dispatch(searchInput, 'input', { isComposing: true });
  t.mock.timers.tick(500);
  assert.equal(ctx.CE_FeatUnlockerState.search, '');
  assert.equal(output.collectText().join('\n').includes('共 3 项'), true);
  assert.equal(findAll(output, n => n.tagName === 'INPUT')[0], searchInput);

  // Composition end commits Chinese query immediately without recreating input
  searchInput.value = '成就甲';
  dispatch(searchInput, 'compositionend');
  assert.equal(ctx.CE_FeatUnlockerState.search, '成就甲');
  assert.equal(output.collectText().join('\n').includes('共 1 项'), true);
  assert.equal(output.collectText().join('\n').includes('成就甲'), true);
  assert.equal(findAll(output, n => n.tagName === 'INPUT')[0], searchInput);

  // 2) Debounce coalesces rapid English keystrokes and preserves input across unlock & filter updates
  searchInput.value = '';
  dispatch(searchInput, 'input');
  t.mock.timers.tick(300);
  assert.equal(output.collectText().join('\n').includes('共 3 项'), true);

  searchInput.value = 'B';
  dispatch(searchInput, 'input');
  t.mock.timers.tick(40);
  assert.equal(ctx.CE_FeatUnlockerState.search, '');

  searchInput.value = 'Br';
  dispatch(searchInput, 'input');
  t.mock.timers.tick(40);
  assert.equal(ctx.CE_FeatUnlockerState.search, '');

  searchInput.value = 'Bravo';
  dispatch(searchInput, 'input');
  t.mock.timers.tick(300);
  assert.equal(ctx.CE_FeatUnlockerState.search, 'Bravo');
  assert.equal(output.collectText().join('\n').includes('共 1 项'), true);
  assert.equal(findAll(output, n => n.tagName === 'INPUT')[0], searchInput);

  // Clicking unlock button & changing filter keep exact same searchInput DOM node
  const unlockBtn = output.findButtons().find(b => b.textContent.includes('解锁 (Unlock)'));
  assert.ok(unlockBtn);
  dispatch(unlockBtn, 'click');
  assert.equal(findAll(output, n => n.tagName === 'INPUT')[0], searchInput);
  assert.equal(Boolean(V.feats.currentSave.featB), true);

  const filterSelect = findAll(output, n => n.tagName === 'SELECT')[0];
  filterSelect.value = 'unlocked';
  dispatch(filterSelect, 'change');
  assert.equal(findAll(output, n => n.tagName === 'INPUT')[0], searchInput);
  assert.equal(output.collectText().join('\n').includes('Bravo'), true);
});
