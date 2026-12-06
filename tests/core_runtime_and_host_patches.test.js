const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createFakeHost, readJson } = require('./helpers/fake_host.js');

test('clearCEVars removes CE variables while preserving DoL vanilla exam and brothel price variables', () => {
  const V = {
    // DoL vanilla variables that must never be deleted
    history_exam: 95,
    science_exam: 88,
    maths_exam: 90,
    english_exam: 92,
    brothel_basement_price: 1500,
    money: 4200,
    // CE variables that should be deleted
    CE_Toggle: true,
    CE_featBypass: true,
    CE_timePassMultiplier: true,
    CE_timeMultiplier: 2,
    brothel_basement_price_FIX: 5,
    brothel_basement_multiplier: 3,
    brothel_basement_price_base: 500,
    customEye: [{ variable: 'eye1' }],
    myModCombatSkillOnceUsed: { angelPray: true },
    study_hard: 1,
  };
  const host = createFakeHost({ V });
  host.runScript('scripts/clearCEVars.js');

  assert.equal(host.context.clearCEVarsList.includes('brothel_basement_price'), false);
  assert.equal(host.context.clearCEVarsList.includes('history_exam'), false);

  host.context.clearCEVars();

  assert.equal(V.history_exam, 95);
  assert.equal(V.science_exam, 88);
  assert.equal(V.maths_exam, 90);
  assert.equal(V.english_exam, 92);
  assert.equal(V.brothel_basement_price, 1500);
  assert.equal(V.money, 4200);

  for (const ceVar of [
    'CE_Toggle',
    'CE_featBypass',
    'CE_timePassMultiplier',
    'CE_timeMultiplier',
    'brothel_basement_price_FIX',
    'brothel_basement_multiplier',
    'brothel_basement_price_base',
    'customEye',
    'myModCombatSkillOnceUsed',
    'study_hard',
  ]) {
    assert.equal(Object.prototype.hasOwnProperty.call(V, ceVar), false, `expected ${ceVar} to be cleared`);
  }
});

test('clearCEVars exits cleanly when State or State.variables is unavailable', () => {
  const missingStateHost = createFakeHost({ State: undefined, V: undefined });
  missingStateHost.runScript('scripts/clearCEVars.js');
  assert.doesNotThrow(() => missingStateHost.context.clearCEVars());

  const emptyStateHost = createFakeHost({ State: {}, V: undefined });
  emptyStateHost.runScript('scripts/clearCEVars.js');
  assert.doesNotThrow(() => emptyStateHost.context.clearCEVars());
});

test('clearCEVars includes remaining active CE variables (CE_noAngelBanishLoss, CE_menuSortEnable, CE_specialHomesEnabled, CE_storyEventsUI, quick_swich)', () => {
  const remainingActiveVars = [
    'CE_noAngelBanishLoss',
    'CE_menuSortEnable',
    'CE_specialHomesEnabled',
    'CE_storyEventsUI',
    'quick_swich',
    'CE_stallCostBase',
    'CE_stallCostApplied',
  ];
  const V = {
    money: 1000,
    CE_noAngelBanishLoss: true,
    CE_menuSortEnable: true,
    CE_specialHomesEnabled: 1,
    CE_storyEventsUI: { favorites: ['ev1'] },
    quick_swich: ['shortcut1'],
    CE_stallCostBase: 100,
    CE_stallCostApplied: 300,
  };
  const host = createFakeHost({ V });
  host.runScript('scripts/clearCEVars.js');

  for (const name of remainingActiveVars) {
    assert.equal(host.context.clearCEVarsList.includes(name), true, `clearCEVarsList missing ${name}`);
  }

  host.context.clearCEVars();
  assert.equal(V.money, 1000);
  for (const name of remainingActiveVars) {
    assert.equal(Object.prototype.hasOwnProperty.call(V, name), false, `expected ${name} to be deleted`);
  }
});

function transpileTwineScript(expr, T, V) {
  // Replace SugarCube temporary/story variables outside quotes carefully for test evaluation.
  let out = '';
  let i = 0;
  let quote = null;
  while (i < expr.length) {
    const ch = expr[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < expr.length) {
        out += expr[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    const rest = expr.slice(i);
    const varMatch = rest.match(/^(\$|_)([A-Za-z_][A-Za-z0-9_]*)/);
    if (varMatch && (i === 0 || !/[A-Za-z0-9_$]/.test(expr[i - 1]))) {
      const prefix = varMatch[1] === '$' ? '__V' : '__T';
      out += `${prefix}.${varMatch[2]}`;
      i += varMatch[0].length;
      continue;
    }
    const opMatch = rest.match(/^(isnot|is|lte|gte|lt|gt|and|or|not)\b/);
    if (opMatch && (i === 0 || !/[A-Za-z0-9_$.]/.test(expr[i - 1]))) {
      const map = {
        isnot: '!==',
        is: '===',
        lte: '<=',
        gte: '>=',
        lt: '<',
        gt: '>',
        and: '&&',
        or: '||',
        not: '!',
      };
      out += map[opMatch[1]];
      i += opMatch[0].length;
      continue;
    }
    out += ch;
    i += 1;
  }
  return vm.runInNewContext(out, { __T: T, __V: V, Number, Math, Array, Object });
}

function parseSugarCubeCaseArgs(rawArgs, T, V) {
  const args = [];
  let i = 0;
  const s = rawArgs.trim();
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i += 1;
    if (i >= s.length) break;
    const ch = s[i];
    if (ch === '`') {
      const end = s.indexOf('`', i + 1);
      assert.notEqual(end, -1, `Unterminated backtick expression in <<case ${rawArgs}>>`);
      const inner = s.slice(i + 1, end);
      args.push(transpileTwineScript(inner, T, V));
      i = end + 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let val = '';
      i += 1;
      while (i < s.length && s[i] !== ch) {
        if (s[i] === '\\' && i + 1 < s.length) {
          val += s[i + 1];
          i += 2;
        } else {
          val += s[i];
          i += 1;
        }
      }
      assert.equal(s[i], ch, `Unterminated string literal in <<case ${rawArgs}>>`);
      args.push(val);
      i += 1;
      continue;
    }
    let end = i;
    while (end < s.length && !/\s/.test(s[end])) end += 1;
    const token = s.slice(i, end);
    i = end;
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(token)) {
      args.push(Number(token));
    } else if (token === 'true') {
      args.push(true);
    } else if (token === 'false') {
      args.push(false);
    } else if (token === 'null') {
      args.push(null);
    } else if (token === 'undefined') {
      args.push(undefined);
    } else if (/^(\$|_)[A-Za-z0-9_.\[\]]+$/.test(token)) {
      args.push(transpileTwineScript(token, T, V));
    } else {
      args.push(token);
    }
  }
  return args;
}

function evalPatchedPregnancySwitch(patchedTwee, arg0, V) {
  const T = { args: [arg0] };
  const switchMatch = patchedTwee.match(/<<switch\s+([^>]+)>>([\s\S]*?)<<\/switch>>/);
  assert.ok(switchMatch, 'Expected <<switch ...>> block');
  const switchVal = transpileTwineScript(switchMatch[1].trim(), T, V);
  const body = switchMatch[2];
  const tagRegex = /<<(case|default)(?:\s+([\s\S]*?))?>>/g;
  const segments = [];
  let match;
  while ((match = tagRegex.exec(body)) !== null) {
    segments.push({
      tag: match[1],
      rawArgs: (match[2] || '').trim(),
      start: match.index + match[0].length,
      tagStart: match.index,
    });
  }
  for (let idx = 0; idx < segments.length; idx += 1) {
    const seg = segments[idx];
    const end = idx + 1 < segments.length ? segments[idx + 1].tagStart : body.length;
    const content = body.slice(seg.start, end);
    if (seg.tag === 'case') {
      const vals = parseSugarCubeCaseArgs(seg.rawArgs, T, V);
      if (vals.some(v => v === switchVal)) {
        const ifMatch = content.match(/<<if\s+([^>]+)>>([\s\S]*?)<<\/if>>/);
        if (ifMatch) {
          return transpileTwineScript(ifMatch[1].trim(), T, V) ? 'NUMERIC_SLOT_WITH_FETUS' : 'NUMERIC_SLOT_EMPTY';
        }
        return content.trim();
      }
    } else if (seg.tag === 'default') {
      return content.trim();
    }
  }
  return 'NO_MATCH';
}

test('boot.json Pregnancy TweeReplacer patch uses valid SugarCube <<case>> semantics for numeric, string, and default branches', () => {
  const boot = readJson('boot.json');
  const tr = boot.addonPlugin.find(p => p.modName === 'TweeReplacer').params;
  const caseRule = tr.find(r => r.passage === 'Pregnancy' && r.findString === '<<case 0 1 2 3>>');
  const lteRule = tr.find(r => r.passage === 'Pregnancy' && r.findString === '_args[0] lte 3');

  assert.ok(caseRule, 'Pregnancy <<case 0 1 2 3>> rule must exist');
  assert.equal(caseRule.all, true);
  assert.ok(lteRule, 'Pregnancy _args[0] lte 3 rule must exist');
  assert.match(caseRule.replace, /^<<case\s+[\s\S]+>>$/);
  assert.equal(caseRule.replace.slice(2, -2).includes('>>'), false, 'replacement args must not contain nested >>');

  const samplePregnancy = [
    '<<switch _args[0]>>',
    '\t<<case 0 1 2 3>>',
    '\t\t<<if _args[0] lte 3>>',
    '\t\t\tNUMERIC_SLOT',
    '\t\t<</if>>',
    '\t<<case "human" "wolf">>',
    '\t\tNAMED_TYPE',
    '\t<<default>>',
    '\t\tDEFAULT_BRANCH',
    '<</switch>>',
  ].join('\n');

  const patched = samplePregnancy
    .replaceAll(caseRule.findString, caseRule.replace)
    .replaceAll(lteRule.findString, lteRule.replace);

  const V = {
    _pregnancy: {
      fetus: [{ type: 'tentacle' }, { type: 'slime' }, { type: 'lurker' }, { type: 'tentacle' }, { type: 'slime' }, { type: 'lurker' }],
    },
  };

  for (const idx of [0, 1, 2, 3, 4, 5]) {
    assert.equal(evalPatchedPregnancySwitch(patched, idx, V), 'NUMERIC_SLOT_WITH_FETUS', `index ${idx}`);
  }
  assert.equal(evalPatchedPregnancySwitch(patched, 6, V), 'NUMERIC_SLOT_EMPTY');

  assert.equal(evalPatchedPregnancySwitch(patched, 'human', V), 'NAMED_TYPE');
  assert.equal(evalPatchedPregnancySwitch(patched, 'wolf', V), 'NAMED_TYPE');

  for (const fallbackVal of ['unknown', '0', '', null, undefined, NaN, Infinity, -1, true, false, {}]) {
    assert.equal(
      evalPatchedPregnancySwitch(patched, fallbackVal, V),
      'DEFAULT_BRANCH',
      `expected default branch for ${String(fallbackVal)}`,
    );
  }
});

test('boot.json earnHourlyFeats patch preserves vanilla locks unless CE_featBypass is active outside Scene Sandbox', () => {
  const boot = readJson('boot.json');
  const rp = boot.addonPlugin.find(p => p.modName === 'ReplacePatcher').params.js;
  const hourlyRule = rp.find(r => r.fileName === 'feats.js' && r.from.includes('V.feats.locked'));

  assert.ok(hourlyRule, 'earnHourlyFeats ReplacePatcher rule must exist');

  const vanillaBody = [
    'function earnHourlyFeats() {',
    `    ${hourlyRule.from}`,
    '    return true;',
    '}',
  ].join('\n');
  const patchedBody = vanillaBody.replace(hourlyRule.from, hourlyRule.to);
  assert.notEqual(patchedBody, vanillaBody, 'ReplacePatcher rule must match vanilla anchor');

  function runHourly(vOverrides = {}, hostSetupMode = 'normal') {
    const V = {
      feats: { locked: false },
      cheatsEnabled: false,
      debug: 0,
      gamemode: 'normal',
      settings: { allureModifier: 1 },
      replayScene: false,
      CE_featBypass: false,
      ...vOverrides,
    };
    const sandboxCtx = { V };
    if (hostSetupMode === 'sandbox-setup') {
      sandboxCtx.setup = { CEStorySandbox: { isActive: () => true } };
    } else if (hostSetupMode === 'sandbox-inactive') {
      sandboxCtx.setup = { CEStorySandbox: { isActive: () => false } };
    } else if (hostSetupMode === 'sandbox-window') {
      sandboxCtx.window = { setup: { CEStorySandbox: { isActive: () => true } } };
    } else if (hostSetupMode === 'sandbox-globalThis') {
      sandboxCtx.globalThis = { setup: { CEStorySandbox: { isActive: () => true } } };
    } else if (hostSetupMode === 'normal') {
      sandboxCtx.setup = { CEStorySandbox: { isActive: () => false } };
    }
    // For 'no-setup' mode, leave setup/window/globalThis absent to test readiness guards.
    const ctx = vm.createContext(sandboxCtx);
    return vm.runInContext(`${patchedBody}\nearnHourlyFeats();`, ctx);
  }

  // 1. Default (CE_featBypass disabled, sandbox inactive): vanilla locks must hold
  assert.equal(runHourly({}), true);
  assert.equal(runHourly({ feats: { locked: true } }), false);
  assert.equal(runHourly({ cheatsEnabled: true }), false);
  assert.equal(runHourly({ debug: 1 }), false);
  assert.equal(runHourly({ settings: { allureModifier: 0.5 } }), false);
  assert.equal(runHourly({ gamemode: 'soft' }), false);
  assert.equal(runHourly({ replayScene: true }), false);

  // 2. CE_featBypass enabled outside sandbox: unlocks vanilla cheat/lock/debug/allure checks, keeps soft & replayScene locked
  assert.equal(runHourly({ CE_featBypass: true, feats: { locked: true }, cheatsEnabled: true, debug: 1, settings: { allureModifier: 0.2 } }), true);
  assert.equal(runHourly({ CE_featBypass: true, gamemode: 'soft' }), false);
  assert.equal(runHourly({ CE_featBypass: true, replayScene: true }), false);

  // 3. Inside Scene Sandbox: blocked unconditionally regardless of CE_featBypass and regardless of how setup is exposed
  for (const mode of ['sandbox-setup', 'sandbox-window', 'sandbox-globalThis']) {
    assert.equal(runHourly({ CE_featBypass: false }, mode), false, `expected false for ${mode} without bypass`);
    assert.equal(runHourly({ CE_featBypass: true }, mode), false, `expected false for ${mode} with bypass`);
  }

  // 4. Missing setup/window/globalThis does not throw
  assert.equal(runHourly({ CE_featBypass: false }, 'no-setup'), true);
  assert.equal(runHourly({ CE_featBypass: false, feats: { locked: true } }, 'no-setup'), false);
  assert.equal(runHourly({ CE_featBypass: true, feats: { locked: true } }, 'no-setup'), true);
});

function createPassMacroHost(vOverrides = {}, hostOverrides = {}) {
  const receivedCalls = [];
  const V = {
    passage: 'Bedroom',
    timeStamp: 36000,
    ...vOverrides,
  };
  const passMacro = {
    handler() {
      receivedCalls.push([...this.args]);
      if (this.args.length === 0) {
        // Vanilla <<pass>> default increment when called without arguments
        V.timeStamp += 60;
        return;
      }
      const mins = Number(this.args[0]);
      if (Number.isFinite(mins)) {
        V.timeStamp += mins * 60;
      } else {
        V.timeStamp = NaN;
      }
    },
  };
  const host = createFakeHost({
    V,
    macros: { pass: passMacro },
    ...hostOverrides,
  });
  return { host, receivedCalls, passMacro };
}

test('CE_timeMultiplier survives unready host/state without throwing', () => {
  const noMacroHost = createFakeHost({ Macro: undefined, V: undefined, State: undefined });
  assert.doesNotThrow(() => noMacroHost.runScript('scripts/CE_timeMultiplier.js'));
  assert.doesNotThrow(() => noMacroHost.trigger(':storyready'));

  const missingPassMacroHost = createFakeHost({ macros: {} });
  assert.doesNotThrow(() => missingPassMacroHost.runScript('scripts/CE_timeMultiplier.js'));

  const { host: noVHost, receivedCalls } = createPassMacroHost({}, { V: undefined, State: undefined });
  assert.doesNotThrow(() => noVHost.runScript('scripts/CE_timeMultiplier.js'));
  const callResult = noVHost.invokeMacro('pass', [5]);
  assert.deepEqual(callResult.args, [5]);
  assert.deepEqual(receivedCalls, [[5]]);

  // Deferred Macro readiness via :storyready
  const deferredHost = createFakeHost({ Macro: undefined, V: undefined, State: undefined });
  assert.doesNotThrow(() => deferredHost.runScript('scripts/CE_timeMultiplier.js'));
  const lateV = { CE_timePassMultiplier: true, CE_timeMultiplier: 0.25, timeStamp: 36000 };
  const lateMacro = {
    handler() {
      lateV.timeStamp += Number(this.args[0]) * 60;
    },
  };
  deferredHost.context.V = lateV;
  deferredHost.context.State = { variables: lateV };
  deferredHost.context.Macro = {
    get: name => (name === 'pass' ? lateMacro : undefined),
  };
  deferredHost.trigger(':storyready');
  assert.equal(lateMacro._CE_hooked, true);
  const ctx = { args: [8] };
  lateMacro.handler.call(ctx);
  assert.deepEqual(ctx.args, [2]);
  assert.equal(lateV.timeStamp, 36120);
});

test('CE_timeMultiplier prevents double-hooking on repeated script loads', () => {
  const { host, receivedCalls } = createPassMacroHost({
    CE_timePassMultiplier: true,
    CE_timeMultiplier: 3,
  });
  host.runScript('scripts/CE_timeMultiplier.js');
  host.V.CE_timePassMultiplier = true;
  host.V.CE_timeMultiplier = 3;
  host.runScript('scripts/CE_timeMultiplier.js');

  const res = host.invokeMacro('pass', [10]);
  assert.deepEqual(res.args, [30]);
  assert.deepEqual(receivedCalls, [[30]]);
  assert.equal(host.V.timeStamp, 36000 + 30 * 60);
  assert.equal(host.Macro.get('pass')._CE_hooked, true);
});

test('CE_timeMultiplier handles no-arg <<pass>>, non-numeric args, and invalid multiplier without writing NaN', () => {
  const { host, receivedCalls } = createPassMacroHost({
    CE_timePassMultiplier: true,
    CE_timeMultiplier: 2,
  });
  host.runScript('scripts/CE_timeMultiplier.js');
  host.V.CE_timePassMultiplier = true;
  host.V.CE_timeMultiplier = 2;

  // No-arg <<pass>> must preserve args.length === 0
  const emptyRes = host.invokeMacro('pass', []);
  assert.equal(emptyRes.args.length, 0);
  assert.deepEqual(receivedCalls[0], []);
  assert.equal(host.V.timeStamp, 36060);

  // Non-numeric arguments must never become NaN or mutate args[0] to 0
  for (const badArg of ['abc', '', '   ', null, undefined, NaN, Infinity, true]) {
    const beforeTs = host.V.timeStamp;
    const beforeCalls = receivedCalls.length;
    // Override vanilla handler temporarily to observe untouched arg without poisoning timeStamp
    const res = host.invokeMacro('pass', [badArg]);
    assert.equal(receivedCalls.length, beforeCalls + 1);
    if (Number.isNaN(badArg)) {
      assert.equal(Number.isNaN(res.args[0]), true);
    } else {
      assert.equal(res.args[0], badArg, `expected arg ${String(badArg)} to remain untouched`);
      // For non-numeric strings/NaN/Infinity, vanilla receives original badArg (never CE-produced NaN)
    }
    host.V.timeStamp = beforeTs;
  }

  // Numeric string argument scales cleanly and never becomes NaN under corrupt multipliers
  host.V.CE_timeMultiplier = 2;
  assert.deepEqual(host.invokeMacro('pass', ['5']).args, [10]);

  // Corrupt/uninitialized CE_timeMultiplier values must not produce NaN or negative minutes
  for (const badMult of [undefined, null, NaN, Infinity, -5, 'bad']) {
    const beforeTs = host.V.timeStamp;
    host.V.CE_timeMultiplier = badMult;
    const res = host.invokeMacro('pass', [5]);
    assert.equal(Number.isFinite(res.args[0]), true, `multiplier ${String(badMult)} must not produce non-finite arg`);
    assert.equal(res.args[0], 5);
    assert.equal(host.V.timeStamp, beforeTs + 5 * 60);
    const strRes = host.invokeMacro('pass', ['5']);
    assert.equal(strRes.args[0], 5);
  }
});

test('CE_timeMultiplier prevents low-multiplier time freeze on positive durations while honoring 0 (The World!)', () => {
  const { host } = createPassMacroHost();
  host.runScript('scripts/CE_timeMultiplier.js');

  // Disabled cheat keeps vanilla duration
  host.V.CE_timePassMultiplier = false;
  host.V.CE_timeMultiplier = 10;
  assert.deepEqual(host.invokeMacro('pass', [5]).args, [5]);
  assert.equal(host.V.timeStamp, 36000 + 300);

  // Low positive multipliers must not freeze positive <<pass 1>> or <<pass 2>> to 0
  host.V.CE_timePassMultiplier = true;
  host.V.CE_timeMultiplier = 0.1;
  const low1 = host.invokeMacro('pass', [1]);
  assert.equal(low1.args[0] >= 1, true, `expected <<pass 1>> at 0.1x to advance >= 1, got ${low1.args[0]}`);
  assert.equal(host.V.timeStamp > 36300, true);

  host.V.CE_timeMultiplier = 0.4;
  assert.deepEqual(host.invokeMacro('pass', [1]).args, [1]);
  assert.deepEqual(host.invokeMacro('pass', [10]).args, [4]);

  // High fractional multiplier scales accurately
  host.V.CE_timeMultiplier = 2.5;
  assert.deepEqual(host.invokeMacro('pass', [4, 'extra']).args, [10, 'extra']);

  // Zero-time <<pass 0>> stays 0
  assert.deepEqual(host.invokeMacro('pass', [0]).args, [0]);

  // Explicit 0 multiplier (The World!) pauses positive durations to 0
  const tsBeforeFreeze = host.V.timeStamp;
  host.V.CE_timeMultiplier = 0;
  assert.deepEqual(host.invokeMacro('pass', [5]).args, [0]);
  assert.equal(host.V.timeStamp, tsBeforeFreeze);
});
