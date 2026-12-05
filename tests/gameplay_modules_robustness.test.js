const test = require('node:test');
const assert = require('node:assert/strict');
const { createFakeHost } = require('./helpers/fake_host.js');

function createPurityHost(vOverrides = {}, { withMacro = true, withStatChange = true } = {}) {
  const macroCalls = [];
  const statChangeCalls = [];
  const V = {
    purity: 900,
    CE_purityControl: true,
    CE_purityMin: 0,
    CE_purityMax: 1000,
    CE_purityAddMultiplier: 1,
    CE_puritySubMultiplier: 1,
    worn: {},
    ...vOverrides,
  };

  const macros = withMacro
    ? {
        purity: {
          handler() {
            const amount = Number(this.args[0]);
            macroCalls.push(amount);
            V.purity += amount;
          },
        },
      }
    : {};

  const statChange = withStatChange
    ? {
        purity(amount) {
          statChangeCalls.push(amount);
          V.purity += amount;
        },
      }
    : undefined;

  const host = createFakeHost({
    V,
    macros,
    globals: statChange !== undefined ? { statChange } : {},
  });

  return { host, macroCalls, statChangeCalls, statChange };
}

test('CE_purityControl preserves 0 multiplier, skips holy boost on losses, guards missing worn/hosts, and avoids double-hooking', () => {
  // 1. SubMultiplier = 0 must remain 0 (immune to purity loss) even across reload and handler runs
  const { host, macroCalls, statChangeCalls } = createPurityHost({
    purity: 800,
    CE_purityControl: true,
    CE_purityAddMultiplier: 2,
    CE_puritySubMultiplier: 0,
    worn: {
      upper: { name: 'holy robe', type: ['holy'] },
      head: { name: 'halo', type: ['holy'] },
      brokenNull: null,
      noType: { name: 'scarf' },
      stringType: { name: 'unholy', type: 'unholy' },
    },
  });

  host.runScript('scripts/CE_purityControl.js');
  assert.equal(host.V.CE_puritySubMultiplier, 0);

  // Purity loss via macro with SubMultiplier = 0 leaves purity unchanged
  host.invokeMacro('purity', [-50]);
  assert.equal(host.V.purity, 800);
  assert.equal(macroCalls.length, 0);

  // Purity loss via statChange with SubMultiplier = 0.5 and 2 holy items must NOT multiply loss by holy mod (3x)
  host.V.CE_puritySubMultiplier = 0.5;
  host.context.statChange.purity(-20);
  assert.equal(host.V.purity, 790); // -20 * 0.5 = -10, NOT -30!
  assert.equal(statChangeCalls.length, 0);

  // Purity gain via statChange with AddMultiplier = 2 and 2 holy items (mod = 3) multiplies gain cleanly
  host.context.statChange.purity(10);
  assert.equal(host.V.purity, 850); // 790 + (10 * 2) * 3 = 850

  // 2. Duplicate script evaluation must NOT wrap macro or statChange.purity twice
  host.runScript('scripts/CE_purityControl.js');
  assert.equal(host.Macro.get('purity')._CE_hooked, true);
  assert.equal(host.context.statChange._CE_purityPatched, true);

  host.V.CE_purityControl = false;
  host.invokeMacro('purity', [-5]);
  host.context.statChange.purity(-5);
  assert.deepEqual(macroCalls, [-5]);
  assert.deepEqual(statChangeCalls, [-5]);
  assert.equal(host.V.purity, 840);

  // 3. Missing V.worn does not throw
  host.V.CE_purityControl = true;
  host.V.worn = undefined;
  host.V.CE_puritySubMultiplier = 1;
  assert.doesNotThrow(() => host.invokeMacro('purity', [-15]));
  assert.equal(host.V.purity, 825);

  // 4. Unready host (missing V, Macro, statChange) survives load cleanly
  const unreadyHost = createFakeHost({
    V: undefined,
    State: undefined,
    Macro: undefined,
  });
  assert.doesNotThrow(() => unreadyHost.runScript('scripts/CE_purityControl.js'));
});

test('CE_parasiteControl falls back non-finite multipliers cleanly, survives missing Time/clone/sexStats, and prevents double-hooking', () => {
  const vanillaCalls = [];
  const V = {
    CE_parasiteControl: true,
    CE_parasiteUnlimited: true,
    CE_parasiteMaxVagina: 5,
    CE_parasiteMaxAnus: 3,
    CE_parasiteMultiplierEnable: true,
    CE_parasiteMultiplier: 3,
    // Intentionally omit sexStats initially
  };

  const host = createFakeHost({
    V,
    Time: undefined, // Missing Time global must not abort vanilla handler
    macros: {
      impregnateParasite: {
        handler() {
          vanillaCalls.push([...this.args]);
        },
      },
    },
  });

  host.runScript('scripts/CE_parasiteControl.js');
  // Re-load script to verify duplicate hook guard
  host.runScript('scripts/CE_parasiteControl.js');

  assert.equal(host.Macro.get('impregnateParasite')._CE_hooked, true);

  // 1. Valid multiplier scales once (3x, not 9x) even when Time and clone are absent
  const firstCall = host.invokeMacro('impregnateParasite', ['tentacle', 15, 'vagina', false]);
  assert.deepEqual(firstCall.args, ['tentacle', 45, 'vagina', false]);
  assert.deepEqual(vanillaCalls[0], ['tentacle', 45, 'vagina', false]);
  assert.equal(Array.isArray(host.V.CE_parasiteMultiplierLog), true);
  assert.equal(host.V.CE_parasiteMultiplierLog.length, 1);

  // 2. Corrupt/uninitialized CE_parasiteMultiplier after load or clearCEVars never yields NaN
  for (const badMult of [undefined, null, NaN, Infinity, 'bad', 0, -2]) {
    host.V.CE_parasiteMultiplier = badMult;
    const res = host.invokeMacro('impregnateParasite', ['slime', 20, 'anus']);
    assert.equal(Number.isFinite(res.args[1]), true, `bad multiplier ${String(badMult)} must not produce NaN`);
    assert.equal(res.args[1], 20);
  }

  // 3. Non-finite chance args (true, NaN) pass through untouched without NaN corruption
  host.V.CE_parasiteMultiplier = 4;
  assert.deepEqual(host.invokeMacro('impregnateParasite', ['lurker', true, 'vagina']).args, ['lurker', true, 'vagina']);
  const nanCall = host.invokeMacro('impregnateParasite', ['lurker', NaN, 'vagina']);
  assert.equal(Number.isNaN(nanCall.args[1]), true);
  assert.equal(vanillaCalls.length, 10);

  // 4. CE_parasiteControlLimit survives missing V.sexStats cleanly even in unlimited mode
  assert.equal(host.context.CE_parasiteControlLimit('vagina'), 5);
  assert.equal(host.context.CE_parasiteControlLimit('anus'), 3);
  host.V.sexStats = { vagina: {} };
  assert.equal(host.context.CE_parasiteControlLimit('vagina'), 5);
  host.V.sexStats = { vagina: { pregnancy: { fetus: [{}, {}] } } };
  assert.equal(host.context.CE_parasiteControlLimit('vagina'), 3);

  // 5. Unready host without V or Macro survives cleanly
  const bareHost = createFakeHost({ V: undefined, State: undefined, Macro: undefined });
  assert.doesNotThrow(() => bareHost.runScript('scripts/CE_parasiteControl.js'));
  assert.equal(bareHost.context.CE_parasiteControlLimit('vagina'), 1);
});

test('CE_autoRepairClothes honors 0 ratio, handles missing V.worn on title screen, and preserves reinforced/naked/invalid items', () => {
  const timeEvents = new Map();
  const V = {
    CE_autoRepairClothesEnabled: true,
    CE_autoRepairClothesRatio: 0,
    CE_autoRepairLockEnabled: true,
    // Title screen: V.worn is undefined initially
    worn: undefined,
  };
  const setup = {
    clothes: {
      head: [
        { variable: 'naked', name: 'naked', integrity: 100 },
      ],
      upper: [
        { variable: 'shirt', name: 'shirt', integrity: 100 },
      ],
      over_upper: [
        { variable: 'reinforced_coat', name: 'coat', integrity: 100 },
      ],
      under_upper: [
        { variable: 'shirt', name: 'shirt', integrity: 100 },
      ],
      legs: [
        { variable: 'zero_max', name: 'zero max', integrity: 0 },
      ],
      lower: [
        { variable: 'jeans', name: 'jeans', integrity: 100 },
        { variable: 'shorts', name: 'shorts', integrity: 100 },
      ],
    },
  };

  const host = createFakeHost({
    V,
    setup,
    globals: {
      registerCE_genericTimeEvent(eventType, name, cb) {
        timeEvents.set(`${eventType}:${name}`, cb);
      },
    },
  });

  // Wire Wikifier.wikifyEval to execute <<CE_autoRepairClothes ...>> against Macro registry
  host.context.Wikifier.wikifyEval = code => {
    host.wikified.push(code);
    const match = String(code).match(/^<<CE_autoRepairClothes\s+([^\s>]+)(?:\s+([^\s>]+))?>>$/);
    if (match) {
      const ratioArg = Number(match[1]);
      const slotArg = match[2] ? match[2].replace(/^"|"$/g, '') : undefined;
      const args = slotArg !== undefined ? [ratioArg, slotArg] : [ratioArg];
      host.invokeMacro('CE_autoRepairClothes', args);
    }
  };

  host.runScript('scripts/CE_autoRepairClothes.js');
  const onDay = timeEvents.get('onDay:CE_每日恢復服裝耐久事件');
  assert.equal(typeof onDay, 'function');

  // 1. Title screen (V.worn missing): :passagedisplay and onDay must not throw or lock an empty slot map
  assert.doesNotThrow(() => host.trigger(':passagedisplay'));
  assert.doesNotThrow(() => onDay());
  assert.equal(host.V.CE_autoRepairClothesLockSlots, undefined);

  // 2. Entering game populates V.worn; :passagedisplay now initializes slot lock map cleanly
  host.V.worn = {
    head: { variable: 'naked', name: 'naked', integrity: 10 },
    upper: { variable: 'shirt', name: 'shirt', integrity: 40 },
    over_upper: { variable: 'reinforced_coat', name: 'coat', integrity: 180 },
    under_upper: { variable: 'shirt', name: 'shirt', integrity: null },
    legs: { variable: 'zero_max', name: 'zero max', integrity: 5 },
    lower: { variable: 'jeans', name: 'jeans', integrity: 30 },
    feet: null,
  };

  host.trigger(':passagedisplay');
  assert.equal(typeof host.V.CE_autoRepairClothesLockSlots, 'object');
  assert.equal(host.V.CE_autoRepairClothesLockSlots.upper, false);
  assert.equal(host.V.CE_autoRepairClothesLockSlots.lower, false);

  // 3. Explicit ratio 0 (and "0") must skip repair completely (not fall back to 0.5)
  host.invokeMacro('CE_autoRepairClothes', [0]);
  host.invokeMacro('CE_autoRepairClothes', ['0']);
  onDay();
  assert.equal(host.V.worn.upper.integrity, 40);
  assert.equal(host.V.worn.lower.integrity, 30);
  assert.equal(host.V.worn.over_upper.integrity, 180);

  // 4. Positive ratio repairs damaged shirt, skips reinforced coat (> max), skips naked, null integrity, and max <= 0
  host.V.CE_autoRepairClothesRatio = 0.5;
  host.invokeMacro('CE_autoRepairClothes', [0.25]);
  assert.equal(host.V.worn.upper.integrity, 65); // 40 + ceil(100 * 0.25) = 65
  assert.equal(host.V.worn.lower.integrity, 55); // 30 + 25 = 55
  assert.equal(host.V.worn.over_upper.integrity, 180); // Never downgraded to 100!
  assert.equal(host.V.worn.head.integrity, 10); // naked untouched
  assert.equal(host.V.worn.under_upper.integrity, null); // invalid integrity untouched
  assert.equal(host.V.worn.legs.integrity, 5); // maxIntegrity <= 0 untouched

  // 5. Locked slot repairs on :passagedisplay while unlocked slot repairs on onDay
  host.V.CE_autoRepairClothesLockSlots.lower = true;
  host.trigger(':passagedisplay');
  assert.equal(host.V.worn.lower.integrity, 100);
  assert.equal(host.V.worn.upper.integrity, 65);

  onDay();
  assert.equal(host.V.worn.upper.integrity, 100); // 65 + 50 -> capped at 100
  assert.equal(host.V.worn.over_upper.integrity, 180);
});

function createBrothelDomDocument() {
  class DomNode {
    constructor(tag) {
      this.tagName = String(tag || 'div').toUpperCase();
      this.id = '';
      this.className = '';
      this.style = {};
      this.children = [];
      this._innerHTML = '';
      this.textContent = '';
      this.value = '';
      this.type = '';
      this.min = '';
      this.max = '';
      this.step = '';
      this.onclick = null;
      this.oninput = null;
    }
    set innerHTML(val) {
      this._innerHTML = String(val ?? '');
    }
    get innerHTML() {
      return this._innerHTML;
    }
    appendChild(child) {
      this.children.push(child);
      return child;
    }
    append(...items) {
      for (const item of items) {
        if (item && typeof item === 'object') this.children.push(item);
      }
    }
    findAll(predicate) {
      const out = predicate(this) ? [this] : [];
      for (const child of this.children) {
        out.push(...child.findAll(predicate));
      }
      return out;
    }
  }
  return {
    DomNode,
    createElement: tag => new DomNode(tag),
  };
}

test('CE_brothelBasementManager unifies pence units across init, reset, onDay, and UI and falls back undefined multiplier to 1', () => {
  const timeEvents = new Map();
  const doc = createBrothelDomDocument();
  let nextRng = 1;

  const V = {};
  const host = createFakeHost({
    V,
    document: doc,
    globals: {
      random: () => nextRng,
      setTimeout: fn => {
        fn();
        return 0;
      },
      registerCE_genericTimeEvent(eventType, name, cb) {
        timeEvents.set(`${eventType}:${name}`, cb);
      },
    },
  });

  host.runScript('scripts/CE_brothelBasementManager.js');
  const onDay = timeEvents.get('onDay:CE_尋歡洞報酬基礎值更新');
  assert.equal(typeof onDay, 'function');

  // 1. onDay with undefined/NaN multiplier while switch=true must fall back multiplier to 1 (never NaN) and output 50000..300000 pence
  host.V.brothel_basement_switch = true;
  host.V.brothel_basement_multiplier = undefined;
  nextRng = 1;
  onDay();
  assert.equal(host.V.brothel_basement_multiplier, 1);
  assert.equal(host.V.brothel_basement_price_base, 50000); // €500 in pence
  assert.equal(host.V.brothel_basement_price, 50000);

  host.V.brothel_basement_multiplier = NaN;
  nextRng = 100;
  onDay();
  assert.equal(host.V.brothel_basement_multiplier, 1);
  assert.equal(host.V.brothel_basement_price_base, 300000); // €3000 in pence
  assert.equal(host.V.brothel_basement_price, 300000);

  // Fractional multiplier rounds to integer pence cleanly
  host.V.brothel_basement_multiplier = 2;
  nextRng = 50;
  onDay();
  assert.equal(Number.isInteger(host.V.brothel_basement_price_base), true);
  assert.equal(Number.isInteger(host.V.brothel_basement_price), true);
  assert.equal(host.V.brothel_basement_price, host.V.brothel_basement_price_base * 2);

  // 2. UI panel init, apply, and reset all use consistent pence units (50000..300000 for €500~€3000)
  const freshV = { rng: 95 };
  host.State.variables = freshV;
  const output = new doc.DomNode('div');
  host.invokeMacro('brothelBasementManager', [], { output });

  assert.equal(freshV.brothel_basement_price, 50000);
  assert.equal(freshV.brothel_basement_price_base, 50000);
  assert.equal(freshV.brothel_basement_multiplier, 1);

  const buttons = output.findAll(n => n.className === 'dol-btn');
  const toggleBtn = buttons.find(b => b.textContent.includes('尋歡洞報酬加倍'));
  const applyBtn = buttons.find(b => b.textContent === '確定');
  const resetBtn = buttons.find(b => b.textContent === '恢復預設');
  const slider = output.findAll(n => n.tagName === 'INPUT')[0];
  assert.ok(toggleBtn && applyBtn && resetBtn && slider);

  // Enable switch, set multiplier to 3, apply
  toggleBtn.onclick();
  slider.value = '3';
  slider.oninput();
  applyBtn.onclick();
  assert.equal(freshV.brothel_basement_multiplier, 3);
  assert.equal(freshV.brothel_basement_price, 150000);

  // Corrupt multiplier then click apply -> falls back to 1 (no NaN)
  freshV.brothel_basement_multiplier = 'bad';
  applyBtn.onclick();
  assert.equal(freshV.brothel_basement_multiplier, 1);
  assert.equal(freshV.brothel_basement_price, 50000);

  // Reset across all rng tiers -> €500 / €1000 / €2000 / €3000 in pence (50000..300000)
  for (const [rngVal, expectedPence] of [[10, 50000], [45, 100000], [85, 200000], [95, 300000]]) {
    freshV.rng = rngVal;
    freshV.brothel_basement_multiplier = 4;
    resetBtn.onclick();
    assert.equal(freshV.brothel_basement_price_base, expectedPence);
    assert.equal(freshV.brothel_basement_price, expectedPence);
    assert.equal(freshV.brothel_basement_multiplier, 1);
  }

  // UI description and <<printmoney>> output align on €500~€3000 (50000..300000 pence)
  const htmlAll = output.findAll(() => true).map(n => n.innerHTML).join('\n');
  assert.equal(htmlAll.includes('€500~€3000'), true);
  assert.equal(host.wikified.some(w => w.includes('<<printmoney $brothel_basement_price>>')), true);
});

test('CE_featBypass backs up and restores V.feats.locked even on exception and guards missing V.feats/Macro', () => {
  const earned = [];
  let shouldThrow = false;
  let sandboxActive = false;

  const V = {
    CE_featBypass: true,
    feats: { locked: true, currentSave: {} },
    cheatsEnabled: true,
    debug: 1,
    statFreeze: true,
    settings: { allureModifier: 0.25 },
  };

  const earnFeatMacro = {
    handler() {
      const featName = this.args[0];
      if (shouldThrow) {
        throw new Error('simulated earnFeat failure');
      }
      if (!V.feats || V.feats.locked || V.cheatsEnabled || V.debug || V.statFreeze || V.settings?.allureModifier < 1) {
        return false;
      }
      V.feats.currentSave[featName] = true;
      earned.push(featName);
      return true;
    },
  };

  const host = createFakeHost({
    V,
    setup: { CEStorySandbox: { isActive: () => sandboxActive } },
    macros: { earnFeat: earnFeatMacro },
  });

  host.runScript('scripts/CE_featBypass.js');

  // 1. With CE_featBypass=true, feat succeeds AND V.feats.locked is restored to true afterward
  assert.equal(host.invokeMacro('earnFeat', ['Bypassed Feat']).result, true);
  assert.deepEqual(earned, ['Bypassed Feat']);
  assert.equal(V.feats.locked, true);
  assert.equal(V.cheatsEnabled, true);
  assert.equal(V.debug, 1);
  assert.equal(V.statFreeze, true);
  assert.equal(V.settings.allureModifier, 0.25);

  // 2. Disabling CE_featBypass respects the restored V.feats.locked === true
  V.CE_featBypass = false;
  assert.equal(host.invokeMacro('earnFeat', ['Blocked Feat']).result, false);
  assert.deepEqual(earned, ['Bypassed Feat']);
  assert.equal(V.feats.locked, true);

  // 3. Exception thrown inside originalHandler still restores V.feats.locked in finally
  V.CE_featBypass = true;
  shouldThrow = true;
  assert.throws(() => host.invokeMacro('earnFeat', ['Crash Feat']), /simulated earnFeat failure/);
  assert.equal(V.feats.locked, true);
  assert.equal(V.cheatsEnabled, true);
  assert.equal(V.settings.allureModifier, 0.25);
  shouldThrow = false;

  // 4. Sandbox active suppresses earnFeat completely without touching V.feats.locked
  sandboxActive = true;
  host.invokeMacro('earnFeat', ['Sandbox Feat']);
  assert.deepEqual(earned, ['Bypassed Feat']);
  assert.equal(V.feats.locked, true);
  sandboxActive = false;

  // 5. Missing V.feats or missing Macro does not throw
  V.feats = undefined;
  assert.doesNotThrow(() => host.invokeMacro('earnFeat', ['No Feats Obj']));
  const bareHost = createFakeHost({ Macro: undefined, V: undefined, State: undefined });
  assert.doesNotThrow(() => bareHost.runScript('scripts/CE_featBypass.js'));
});

test('CE_featUnlocker invokes <<displayFeat ...>> with safe JSON-quoted feat names containing spaces, quotes, and backticks', () => {
  const wikiCalls = [];
  let updateCalls = 0;
  const V = {
    feats: {
      locked: true,
      currentSave: {},
      allSaves: { points: 0, specialClothes: [], seeds: [] },
    },
  };

  const host = createFakeHost({
    V,
    setup: {
      feats: {
        'feat with space': { title: 'Feat With Space' },
        'feat "quoted" `tick`': { title: 'Quoted Feat' },
      },
      specialClothesSets: {},
    },
    globals: {
      updateFeats: () => {
        updateCalls += 1;
      },
    },
  });

  // Attach $.wiki on fake host jQuery function without defining global displayFeat
  host.context.$.wiki = code => wikiCalls.push(code);

  host.runScript('scripts/CE_featUnlocker.js');

  assert.equal(host.context.toggleFeat('feat with space', true), true);
  assert.equal(wikiCalls[0], '<<displayFeat "feat with space">>');
  assert.ok(V.feats.currentSave['feat with space']);

  assert.equal(host.context.toggleFeat('feat "quoted" `tick`', true), true);
  assert.equal(wikiCalls[1], '<<displayFeat "feat \\"quoted\\" `tick`">>');
  assert.ok(V.feats.currentSave['feat "quoted" `tick`']);

  assert.equal(updateCalls, 2);
  const stored = JSON.parse(host.localStorage.getItem('dolFeats'));
  assert.ok(stored['feat with space']);
  assert.ok(stored['feat "quoted" `tick`']);
});

test('CE_nectarKeeper exits with zero side effects when disabled and guards missing or non-array V.backgroundTraits', () => {
  const timeEvents = new Map();
  const V = {
    CE_nectarKeeperEnabled: false,
    // Intentionally omit backgroundTraits and set non-finite nectar_timer to verify zero side effects when disabled
    nectar_timer: undefined,
  };

  const host = createFakeHost({
    V,
    globals: {
      registerCE_genericTimeEvent(eventType, name, cb) {
        timeEvents.set(`${eventType}:${name}`, cb);
      },
    },
  });

  host.runScript('scripts/CE_nectarKeeper.js');
  const onDay = timeEvents.get('onDay:CE_蜜飲者特質鎖定');
  assert.equal(typeof onDay, 'function');

  // 1. Disabled (false) with missing backgroundTraits does not throw and does not touch nectar_timer
  assert.doesNotThrow(() => onDay());
  assert.equal(V.nectar_timer, undefined);
  assert.equal(V.CE_nectarKeeperEnabled, false);

  // Disabled (false) even WITH plantlover does not mutate nectar_timer
  V.backgroundTraits = ['plantlover'];
  V.nectar_timer = 7;
  onDay();
  assert.equal(V.nectar_timer, 7);

  // Unset (undefined) leaves V untouched with zero side effects
  delete V.CE_nectarKeeperEnabled;
  delete V.nectar_timer;
  onDay();
  assert.equal(Object.prototype.hasOwnProperty.call(V, 'nectar_timer'), false);

  // 2. Enabled with missing or non-array backgroundTraits (including string "plantlover") does not throw or mutate
  V.CE_nectarKeeperEnabled = true;
  for (const badTraits of [undefined, null, {}, 'plantlover']) {
    V.backgroundTraits = badTraits;
    V.nectar_timer = 4;
    assert.doesNotThrow(() => onDay());
    assert.equal(V.nectar_timer, 4);
  }

  // 3. Enabled without plantlover leaves nectar_timer untouched
  V.backgroundTraits = ['lustful'];
  V.nectar_timer = 4;
  onDay();
  assert.equal(V.nectar_timer, 4);

  // 4. Enabled with plantlover increments finite nectar_timer and normalizes non-finite/negative timer
  V.backgroundTraits = ['plantlover'];
  V.nectar_timer = 4;
  onDay();
  assert.equal(V.nectar_timer, 5);

  V.nectar_timer = NaN;
  onDay();
  assert.equal(V.nectar_timer, 1);

  V.nectar_timer = -5;
  onDay();
  assert.equal(V.nectar_timer, 0);

  // 5. Missing registerCE_genericTimeEvent or missing V survives cleanly
  const bareHost = createFakeHost({ V: undefined, State: undefined });
  assert.doesNotThrow(() => bareHost.runScript('scripts/CE_nectarKeeper.js'));
});






