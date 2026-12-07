const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

function runScript(relPath, sandbox) {
  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;
  new vm.Script(readText(relPath), { filename: relPath }).runInContext(context);
  return context;
}

test('boot.json targets MapleBirchFramework >=5.6.3 and valid DoL 0.5.13.8 host patches', () => {
  const boot = readJson('boot.json');
  const mbDep = boot.dependenceInfo.find(dep => dep.modName === 'maplebirch');
  assert.ok(mbDep, 'maplebirch dependency must exist');
  assert.equal(mbDep.version, '>=5.6.3');

  const tr = boot.addonPlugin.find(p => p.modName === 'TweeReplacer').params;
  const rp = boot.addonPlugin.find(p => p.modName === 'ReplacePatcher').params;

  // Every TweeReplacer replaceFile must also be declared in additionFile.
  for (const rule of tr) {
    if (rule.replaceFile) {
      assert.equal(
        boot.additionFile.includes(rule.replaceFile),
        true,
        `additionFile missing replaceFile: ${rule.replaceFile}`,
      );
    }
  }

  // Widgets Bodywriting matches both EN writing and CN writ_cn.
  const bwRule = tr.find(rule => rule.passage === 'Widgets Bodywriting');
  assert.ok(bwRule?.findRegex, 'Widgets Bodywriting rule must use findRegex for EN/CN compatibility');
  const bwRegex = new RegExp(bwRule.findRegex);
  assert.equal(bwRegex.test('"<span class="purple"><<print $skin[_active_bodypart].writing>></span>"'), true);
  assert.equal(bwRegex.test('"<span class="purple"><<print $skin[_active_bodypart].writ_cn>></span>"'), true);

  // Widgets Market uses foodstuff instead of removed plants.
  const marketRule = tr.find(rule => rule.passage === 'Widgets Market' && rule.replaceFile === 'addon-replace/Widgets Market_2.txt');
  assert.equal(marketRule.findString, '\t<<if $stall_amount gte $foodstuff[$stall_foodstuff].amount>>');
  assert.equal(readText('addon-replace/Widgets Market_2.txt').includes('$foodstuff[$stall_foodstuff].amount'), true);

  // Widgets Text anchors specifically on skincolourtext so it does not collide with skintonetext.
  const textRule = tr.find(rule => rule.passage === 'Widgets Text');
  assert.equal(textRule.findString, '<<widget "skincolourtext">>\n\t<<switch Skin.color.natural>>');

  // ReplacePatcher JS targets updated DoL 0.5.13.8 files & anchors.
  const ingameRule = rp.js.find(rule => rule.fileName === 'ingame.js');
  assert.equal(ingameRule.from, '\tif (V.semen_amount < released) released = V.semen_amount;');
  const parasiteRule = rp.js.find(rule => rule.fileName === 'parasite.js');
  assert.ok(parasiteRule, 'maxParasites patch must target parasite.js');
  assert.equal(parasiteRule.from, 'switch (V.sexStats[orifice].pregnancy.motherStatus)');
  assert.equal(rp.js.some(rule => rule.fileName === 'pregnancy-types.js'), false);

  // FeatsUI debug patch matches DoL 0.5.13.8 `<<elseif $debug>>`.
  const debugFeatRule = rp.twee.find(rule => rule.passageName === 'FeatsUI' && rule.from.includes('$debug'));
  assert.equal(debugFeatRule.from, '<<elseif $debug>>');
  assert.equal(debugFeatRule.to, '<<elseif $debug and !$CE_featBypass>>');

  // Machine debug output uses non-wikifying <<- ... >> so _bottom in left_bottom/right_bottom never expands T.bottom.
  const machineRule = rp.twee.find(rule => rule.passageName === 'Machine');
  assert.equal(machineRule.from, 'Tattoo gun use: <<print $machine.tattoo.use>><br>');
  assert.equal(machineRule.to, 'Tattoo gun use: <<- $machine.tattoo.use>><br>');
});

test('Widgets_5.txt and Widgets_6.txt coexist with MapleBirch 5.6.3 defiance companion damage in both orders', () => {
  const baseDefiance = [
    '<<widget "defiance">>',
    '\t<<if _args[0]>>',
    '\t\t<<set _thedamage to (2 * _defiance * ($physique / 4000))>>',
    '\t\t<<if $enemyno gte 2>>',
    '\t\t\t<<npcdamage _args[1]>>',
    '\t\t<</if>>',
    '\t\t<<set $enemyhealth -= _thedamage>>',
    '\t<</if>>',
    '<</widget>>',
  ].join('\n');
  const w5 = readText('addon-replace/Widgets_5.txt');
  const w6 = readText('addon-replace/Widgets_6.txt');
  const mbRegex = /<<widget "defiance">>(?:(?!<<\/widget>>)[\s\S])*?^[\t ]*<<set _thedamage to [^\r\n]*>>[\t ]*$/m;
  const mbAfter = '\n\t\t<<set _thedamage to maplebirch.combat.companions.damage(_thedamage)>>';

  const applyCE = src => src
    .replace('\t\t<<set _thedamage to (2 * _defiance * ($physique / 4000))>>', w5)
    .replace('\t\t<<set $enemyhealth -= _thedamage>>', w6);
  const applyMB = src => {
    const matches = [...src.matchAll(new RegExp(mbRegex.source, 'gm'))];
    assert.equal(matches.length, 1, 'MapleBirch defiance patch expects exactly 1 match');
    return src.replace(mbRegex, match => match + mbAfter);
  };

  for (const patched of [applyMB(applyCE(baseDefiance)), applyCE(applyMB(baseDefiance))]) {
    assert.equal(patched.includes('maplebirch.combat.companions.damage(_thedamage)'), true);
    assert.equal(patched.includes('$CE_damageMultiplier'), true);
    assert.equal(patched.includes('_ce_npc_health_before'), true);
    assert.equal(patched.includes('_actualdamage'), false);
  }
});

test('CERegist registers MapleBirch 5.6.3 zones before patch phase without pushUnique or alias confusion', async () => {
  let hooks = null;
  const zones = [];
  const sfZones = [];
  const modList = [];
  const logs = [];
  const mbMod = { name: 'maplebirch', version: '5.6.3' };

  runScript('scriptEarly/CERegist.js', {
    console,
    modSC2DataManager: {
      getModLoadController: () => ({
        addLifeTimeCircleHook: (_name, h) => { hooks = h; },
      }),
    },
    modUtils: {
      getLogger: () => ({ log: m => logs.push(['log', m]), error: m => logs.push(['error', m]) }),
      getMod: name => (name === 'maplebirch' || name === 'Simple Frameworks' ? mbMod : undefined),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
    },
    maplebirch: {
      modList,
      tool: { addTo: (zone, widget) => zones.push([zone, widget]) },
    },
    simpleFrameworks: {
      addto: (zone, widget) => sfZones.push([zone, widget]),
    },
  });

  assert.equal(typeof hooks.afterRegisterMod2Addon, 'function');
  assert.equal(typeof hooks.ModLoaderLoadEnd, 'function');

  await hooks.afterRegisterMod2Addon();
  await hooks.ModLoaderLoadEnd(); // Must remain idempotent.

  assert.deepEqual(modList, ['cheat extended']);
  assert.deepEqual(sfZones, []);
  assert.deepEqual(zones, [
    ['Cheats', 'cheat_extended'],
    ['MenuBig', 'CE_originalCheatButton'],
    ['CaptionAfterDescription', 'CEstatebox'],
    ['Options', 'CE_options'],
    ['HintMobile', 'CE_sideBarIcon'],
    ['Footer', 'CE_CheatExtendedVersion'],
  ]);
  assert.equal(logs.some(([level]) => level === 'error'), false);
});

test('framework_detector accepts MapleBirch 5.6.3 and alerts on older versions', async () => {
  async function runDetector(mbVersion) {
    let plugin = null;
    const alerts = [];
    const mbMod = { name: 'maplebirch', version: mbVersion };
    runScript('scriptEarly/framework_detector.js', {
      console,
      modSC2DataManager: {
        getAddonPluginManager: () => ({
          registerAddonPlugin: (_mod, _addon, p) => { plugin = p; },
        }),
      },
      modUtils: {
        getLogger: () => ({ log() {}, warn() {}, error() {} }),
        getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
        getMod: () => mbMod,
      },
      modSweetAlert2Mod: {
        fire: cfg => { alerts.push(cfg); cfg.willClose?.(); },
      },
    });
    await plugin.afterInjectEarlyLoad();
    return alerts;
  }

  assert.equal((await runDetector('5.6.3')).length, 0);
  const oldAlerts = await runDetector('4.1.14');
  assert.equal(oldAlerts.length, 1);
  assert.equal(oldAlerts[0].html.includes('v5.6.3'), true);
});

test('framework_detector settles cleanly without hanging when modSweetAlert2Mod.fire rejects, throws, or skips willClose', async () => {
  async function runWithFire(fireImpl) {
    let plugin = null;
    const warns = [];
    runScript('scriptEarly/framework_detector.js', {
      console,
      modSC2DataManager: {
        getAddonPluginManager: () => ({
          registerAddonPlugin: (_mod, _addon, p) => { plugin = p; },
        }),
      },
      modUtils: {
        getLogger: () => ({ log() {}, warn: (...a) => warns.push(a), error() {} }),
        getAnyModByNameNoAlias: () => undefined,
        getMod: () => undefined,
      },
      modSweetAlert2Mod: { fire: fireImpl },
    });

    const raceResult = await Promise.race([
      plugin.afterInjectEarlyLoad().then(() => 'settled'),
      new Promise(resolve => setTimeout(() => resolve('hung'), 50)),
    ]);
    return { raceResult, warns };
  }

  const rejected = await runWithFire(() => Promise.reject(new Error('swal rejected')));
  assert.equal(rejected.raceResult, 'settled');
  assert.equal(rejected.warns.length > 0, true);

  const syncThrow = await runWithFire(() => { throw new Error('swal threw synchronously'); });
  assert.equal(syncThrow.raceResult, 'settled');
  assert.equal(syncThrow.warns.length > 0, true);

  const resolvedNoHook = await runWithFire(() => Promise.resolve({ isConfirmed: true }));
  assert.equal(resolvedNoHook.raceResult, 'settled');
});

test('CE_tattoo uses maplebirch.tool.patch.bodywriting.add under MapleBirch 5.6.3', () => {
  const added = [];
  let applied = 0;
  let intervalCalls = 0;
  const mbMod = { name: 'maplebirch', version: '5.6.3' };

  runScript('scripts/CE_tattoo.js', {
    console: { log() {}, error() {}, warn() {} },
    setInterval: () => { intervalCalls++; return 1; },
    clearInterval: () => {},
    setup: { bodywriting: { existing: { index: 0 } }, bodywriting_namebyindex: ['existing'] },
    modUtils: {
      getLogger: () => ({ log() {}, error() {} }),
      getAnyModByNameNoAlias: name => (name === 'maplebirch' ? mbMod : undefined),
    },
    maplebirch: {
      tool: {
        patch: {
          bodywriting: {
            add: (key, config) => added.push([key, config]),
            apply: () => { applied++; },
          },
        },
      },
    },
  });

  assert.equal(intervalCalls, 0);
  assert.equal(added.length, 13);
  assert.equal(added[0][0], 'tattoo_CE0');
  assert.equal(added[12][0], 'tattoo_CE12');
  assert.equal(added[0][1].featSkip, true);
  assert.equal(applied, 1);

  const tattooWidget = readText('game/CE_tattoo_widget.twee');
  assert.equal(tattooWidget.includes('setup.bodywriting.tattoo_CE0.index'), true);
  assert.equal(tattooWidget.includes('$skin[_bodyPartSelected].writing to _CE_tattoo_text'), true);
  assert.equal(tattooWidget.includes('startsWith("tattoo_CE")'), true);
  assert.equal(tattooWidget.includes('<<<<genitals'), false);
});

test('CE_Pregnancy.twee uses DoL 0.5.13.8 sceneInseminate and clearPlayerPregnancies APIs', () => {
  const preg = readText('game/CE_Pregnancy.twee');
  assert.equal(preg.includes('Macro.has("sceneInseminate")'), true);
  assert.equal(preg.includes('<<sceneInseminate _pregGenital _spermSource _pregType "deep">>'), true);
  assert.equal(preg.includes('typeof clearPlayerPregnancies is "function"'), true);
  assert.equal(preg.includes('<<run clearPlayerPregnancies()>>'), true);
  assert.equal(preg.includes('$cumLoads to { vagina: [], anus: [] }'), true);
  assert.equal(preg.includes('$pendingPregnancies to { vagina: null, anus: null }'), true);
  assert.equal(preg.includes('"wolfboy"'), true);
});

test('CE_featUnlocker excludes seeds and initializes seeds array for DoL 0.5.13.8', () => {
  const storage = new Map();
  let updated = 0;
  const ctx = runScript('scripts/CE_featUnlocker.js', {
    console: { log() {}, error() {}, warn() {} },
    V: { feats: { locked: true, currentSave: {}, allSaves: {} } },
    setup: {
      feats: {
        points: {},
        specialClothes: {},
        seeds: {},
        'First Feat': { title: 'First Feat' },
      },
      specialClothesSets: {},
    },
    updateFeats: () => { updated++; },
    localStorage: {
      getItem: k => storage.get(k) ?? null,
      setItem: (k, v) => storage.set(k, v),
    },
    Macro: { add() {} },
  });

  ctx.unlockAllFeats();
  assert.equal('First Feat' in ctx.V.feats.currentSave, true);
  assert.equal('seeds' in ctx.V.feats.currentSave, false);
  assert.deepEqual(Array.from(ctx.V.feats.allSaves.seeds), []);

  ctx.resetAllFeats();
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.V.feats.allSaves)), { points: 0, specialClothes: [], seeds: [] });
  assert.equal(updated, 2);
  assert.equal(readText('scripts/CE_featUnlocker.js').includes('<<CE_featUnlockerPanel>>'), false);
});

test('CE_customerEyesColor initializes from V.customEye without V.customSkin and preserves V.custom_eyecolours', () => {
  const listeners = new Map();
  const buildCalls = [];
  const jq = () => ({
    one: (ev, fn) => listeners.set(`one:${ev}`, fn),
    on: (ev, fn) => listeners.set(`on:${ev}`, fn),
  });

  const ctx = runScript('scripts/CE_customerEyesColor.js', {
    console: { log() {}, error() {}, warn() {} },
    document: {},
    $: jq,
    Save: { onLoad: { add() {} } },
    Macro: { add() {} },
    CE_TabManager: { register() {} },
    V: {
      customEye: [{ variable: 'eye1', name: 'Neon', canvasfilter: { blend: '#00ff00' } }],
      custom_eyecolours: [{ variable: 'nativeCustom', name: 'NativeCustom' }],
      makeup: {},
    },
    setup: {
      colours: {
        eyes: [{ variable: 'blue', name: 'Blue' }],
        eyes_map: {},
      },
    },
    buildColourMap: (name, mode) => {
      buildCalls.push([name, mode || null]);
    },
  });

  listeners.get('one::passageinit')();
  listeners.get('on::passagedisplay')();

  assert.equal(ctx.setup.colours.eyes.some(e => e.variable === 'eye1'), true);
  assert.deepEqual(buildCalls, [['eyes', null], ['eyes', 'custom_eyecolours']]);
});

test('CE_addAllClothes supports English DoL 0.5.13.8 clothing definitions without cn_name_cap', () => {
  const wikified = [];
  const ctx = runScript('scripts/CE_addAllClothes.js', {
    setup: {
      colours: { clothes: [{ variable: 'red' }, { variable: 'blue' }] },
      clothes: {
        upper: [
          { name: 'naked', name_cap: 'Naked' },
          { name: 't-shirt', name_cap: 'T-shirt' },
          { name: 'school shirt', name_cap: 'School shirt', cn_name_cap: '校服衬衫' },
        ],
        genitals: [
          { name: 'naked', name_cap: 'Naked' },
          { name: 'chastity belt', name_cap: 'Chastity belt' },
        ],
      },
    },
    random: () => 0,
    Wikifier: { wikifyEval: code => wikified.push(code) },
  });

  assert.deepEqual(ctx.setup.CEaddAllClotehes.getClothesNameList('upper'), ['T-shirt', '校服衬衫']);
  assert.equal(ctx.setup.CEaddAllClotehes.addOneByName('upper', 'T-shirt', 'red', 'blue'), true);
  assert.equal(ctx.setup.CEaddAllClotehes.addByKeyword('upper', 'school shirt', 'red', 'blue'), 1);
  assert.equal(ctx.setup.CEaddAllClotehes.wearGenitalsByName('Chastity belt'), true);
  assert.equal(wikified.includes('<<generalSend "wardrobe" "upper" 1 "red" "blue">>'), true);
  assert.equal(wikified.includes('<<generalSend "wardrobe" "upper" 2 "red" "blue">>'), true);
  assert.equal(wikified.includes('<<genitalswear 1>>'), true);
});

test('CE_statControl VarHook emits event callbacks with adjustedDiff and CE_parasiteControl exports global helper', () => {
  const listeners = new Map();
  const jq = () => ({
    one: (ev, fn) => listeners.set(`one:${ev}`, fn),
    on: (ev, fn) => listeners.set(`on:${ev}`, fn),
  });
  const V = {
    CE_VarHook_enable: true,
    stress: 10,
    CE_stressMultiplier: 2,
    CE_stressNegativeMultiplier: 1,
  };
  const ctx = runScript('scripts/CE_statControl.js', {
    console: { log() {}, warn() {}, error: (...args) => { throw new Error(args.join(' ')); } },
    document: {},
    $: jq,
    V,
    State: { variables: V },
    setup: {},
    Macro: { get: () => null },
  });

  const received = [];
  V.CE_VarHook_enable = true;
  ctx.VarHook.register('stress', 'CE_stressMultiplier', 'CE_stressNegativeMultiplier');
  ctx.VarHook.on('stress', (oldVal, newVal, diff) => received.push([oldVal, newVal, diff]));
  ctx.VarHook.installAll();
  V.stress = 20;
  assert.equal(V.stress, 30);
  assert.deepEqual(received, [[10, 30, 20]]);

  const pV = {
    CE_parasiteControl: true,
    CE_parasiteUnlimited: false,
    CE_parasiteMaxVagina: 6,
    CE_parasiteMaxAnus: 3,
    sexStats: { vagina: { pregnancy: { fetus: [{}, {}] } }, anus: { pregnancy: { fetus: [] } } },
  };
  const pCtx = runScript('scripts/CE_parasiteControl.js', {
    console: { log() {}, warn() {}, error() {} },
    V: pV,
    Macro: { get: () => null },
  });
  assert.equal(typeof pCtx.CE_parasiteControlLimit, 'function');
  assert.equal(pCtx.CE_parasiteControlLimit('vagina'), 6);
  assert.equal(pCtx.CE_parasiteControlLimit('anus'), 3);
  pV.CE_parasiteUnlimited = true;
  assert.equal(pCtx.CE_parasiteControlLimit('vagina'), 3);
});

test('CE_hostLocationCatalog and CE_locationLabelsZhCN stay aligned with DoL 0.5.13.8', () => {
  const catalog = require('../scripts/CE_hostLocationCatalog.js');
  const labels = require('../scripts/CE_locationLabelsZhCN.js');

  assert.equal(catalog.hostVersionHint, '0.5.13.8');
  assert.equal(catalog.cheatsTeleport.some(item => item.label === 'Lake: Shore' && item.passage === 'Lake Shore'), true);
  for (const dest of ['Caught Fish Prop Debug', 'Sky Testing', 'Avery Date Sex', 'Avery Hotel Sex', 'Avery Walk Rape', 'Bait Shop Request']) {
    assert.equal(catalog.debugDestinations.includes(dest), true, `missing debugDestination: ${dest}`);
    assert.equal(typeof labels.labels[dest], 'string', `missing zh-CN label for ${dest}`);
  }
  assert.equal(typeof labels.labels['Lake: Shore'], 'string');
});
