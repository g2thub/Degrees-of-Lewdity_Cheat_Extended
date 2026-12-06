const test = require('node:test');
const assert = require('node:assert/strict');
const { createFakeHost } = require('./helpers/fake_host');

function makeScheduledTimers() {
  const scheduled = [];
  return {
    scheduled,
    setTimeout(fn, delay) {
      const entry = { id: scheduled.length + 1, fn, delay, cleared: false };
      scheduled.push(entry);
      return entry.id;
    },
    clearTimeout(id) {
      const entry = scheduled.find(t => t.id === id);
      if (entry) entry.cleared = true;
    },
    flush() {
      for (const entry of scheduled.filter(t => !t.cleared)) {
        entry.cleared = true;
        entry.fn();
      }
    },
  };
}

function attachSpectrumSpy($base) {
  const optsByInput = new Map();
  const jq = target => {
    const api = $base(target);
    api.spectrum = arg => {
      if (arg && typeof arg === 'object') {
        optsByInput.set(target, arg);
      }
      return api;
    };
    return api;
  };
  return { jq, optsByInput };
}

function findAll(node, predicate) {
  const out = [];
  if (!node) return out;
  if (predicate(node)) out.push(node);
  for (const child of node.children || []) {
    out.push(...findAll(child, predicate));
  }
  return out;
}

test('Slice 1: skin and eye sidebar refresh safely handles disabled animations (null/missing/non-callable Renderer.lastAnimation)', () => {
  const skinTimers = makeScheduledTimers();
  const skinHost = createFakeHost({
    V: {
      customSkin: [{ name: 'Custom1', colors: ['#fff1e8', '#8a5a3c'] }],
      player: { skin: { color: 'light', tan: 0 } },
    },
    setup: {
      colours: {
        skin_options: { light: { gradient: ['#ffffff', '#cccccc'] } },
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      CE_renderSettings() {},
      Renderer: {
        lastAnimation: null,
        animateLayersAgain: 'not-a-function',
      },
      setTimeout: skinTimers.setTimeout,
      clearTimeout: skinTimers.clearTimeout,
    },
  });
  const skinJq = attachSpectrumSpy(skinHost.$);
  skinHost.context.$ = skinJq.jq;
  skinHost.context.jQuery = skinJq.jq;
  skinHost.runScript('scripts/CE_customerSkinColor.js');

  const skinOut = skinHost.invokeMacro('skinCustomManager').ctx.output;
  const useSkinBtn = findAll(skinOut, n => n.tagName === 'SPAN' && n.textContent === '使用')[0];
  assert.ok(useSkinBtn);

  assert.doesNotThrow(() => {
    useSkinBtn.onclick();
    skinTimers.flush();
  });
  assert.equal(skinHost.V.player.skin.color, 'Custom1');

  // Also guard non-callable methods on lastAnimation (e.g., partial stub when animation toggled off)
  skinHost.context.Renderer = { lastAnimation: { invalidateCaches: true, redraw: null } };
  assert.doesNotThrow(() => {
    useSkinBtn.onclick();
    skinTimers.flush();
  });

  // Eye color manager with Renderer = undefined and Renderer.lastAnimation = null
  const eyeTimers = makeScheduledTimers();
  const eyeHost = createFakeHost({
    V: {
      customEye: [{ variable: 'eye1', name: 'Neon', canvasfilter: { blend: '#00ff00', brightness: 0 } }],
      leftEyeColour: 'blue',
      rightEyeColour: 'blue',
    },
    setup: {
      colours: {
        eyes: [{ variable: 'blue', name: 'Blue', canvasfilter: { blend: '#0000ff' } }],
        eyes_map: {},
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      buildColourMap() {},
      Renderer: undefined,
      setTimeout: eyeTimers.setTimeout,
      clearTimeout: eyeTimers.clearTimeout,
    },
  });
  const eyeJq = attachSpectrumSpy(eyeHost.$);
  eyeHost.context.$ = eyeJq.jq;
  eyeHost.context.jQuery = eyeJq.jq;
  eyeHost.runScript('scripts/CE_customerEyesColor.js');

  const eyeOut = eyeHost.invokeMacro('eyeCustomManager').ctx.output;
  const setLeftBtn = findAll(eyeOut, n => n.tagName === 'SPAN' && n.textContent === '設定左眼')[0];
  assert.ok(setLeftBtn);

  assert.doesNotThrow(() => {
    setLeftBtn.onclick();
    eyeTimers.flush();
  });
  assert.equal(eyeHost.V.leftEyeColour, 'eye1');

  eyeHost.context.Renderer = { lastAnimation: { invalidateCaches: 123, redraw: false } };
  assert.doesNotThrow(() => {
    setLeftBtn.onclick();
    eyeTimers.flush();
  });
});

test('Slice 2: custom skin/eye palettes sync before first-frame render and clean up Save A entries before Save B', () => {
  // --- Part A: CE_customerSkinColor ---
  const skinHost = createFakeHost({
    V: {
      customSkin: [{ name: 'SaveASkin', colors: ['#224466', '#88aacc'] }],
      player: { skin: { color: 'SaveASkin', tan: 0 } },
    },
    setup: {
      colours: {
        skin_options: {
          light: { gradient: ['#fff1e8', '#e0b090'] },
          dark: { gradient: ['#7a4e32', '#3b2418'] },
        },
        getSkinRgb(opt) {
          return opt?.gradient?.[0] || '#ffffff';
        },
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      CE_renderSettings() {},
    },
  });
  const skinJq = attachSpectrumSpy(skinHost.$);
  skinHost.context.$ = skinJq.jq;
  skinHost.context.jQuery = skinJq.jq;
  skinHost.runScript('scripts/CE_customerSkinColor.js');

  // Fire Save.onLoad and :passageinit ONLY (before :passagedisplay / first-frame render)
  for (const fn of skinHost.onLoadHandlers) {
    fn({ state: { index: 0, history: [{ variables: skinHost.V }] } });
  }
  skinHost.trigger(':passageinit');

  assert.ok(
    Object.prototype.hasOwnProperty.call(skinHost.setup.colours.skin_options, 'SaveASkin'),
    'custom skin must be synced into setup.colours.skin_options before :passagedisplay',
  );
  const frame1SkinOut = skinHost.invokeMacro('skinColourFallback').ctx.output;
  assert.equal(frame1SkinOut.children[0].textContent, 'SaveASkin');
  assert.equal(frame1SkinOut.children[0].style.color, '#88aacc');

  // Switch to Save B with NO customSkin (undefined) -> SaveASkin must be purged
  const saveBSkinV = {
    player: { skin: { color: 'light', tan: 0 } },
  };
  skinHost.State.variables = saveBSkinV;
  for (const fn of skinHost.onLoadHandlers) {
    fn({ state: { index: 0, history: [{ variables: saveBSkinV }] } });
  }
  skinHost.trigger(':passageinit');
  skinHost.trigger(':passagedisplay');

  assert.equal(
    Object.prototype.hasOwnProperty.call(skinHost.setup.colours.skin_options, 'SaveASkin'),
    false,
    'Save A custom skin must be cleaned up when loading Save B without customSkin',
  );
  assert.ok(skinHost.setup.colours.skin_options.light);
  assert.ok(skinHost.setup.colours.skin_options.dark);

  const managerOutB = skinHost.invokeMacro('skinCustomManager').ctx.output;
  assert.equal(
    managerOutB.textContent.includes('SaveASkin'),
    false,
    'Save A skin must not appear in Save B manager or vanilla skin list',
  );

  // Switch to Save C where State.variables updates AFTER Save.onLoad(undefined) -> :passageinit catches it
  const saveCSkinV = {
    customSkin: [{ name: 'SaveCSkin', colors: ['#abcdef', '#123456'] }],
    player: { skin: { color: 'SaveCSkin', tan: 0 } },
  };
  for (const fn of skinHost.onLoadHandlers) fn();
  skinHost.State.variables = saveCSkinV;
  skinHost.trigger(':passageinit');
  assert.ok(Object.prototype.hasOwnProperty.call(skinHost.setup.colours.skin_options, 'SaveCSkin'));

  // --- Part B: CE_customerEyesColor ---
  const vanillaBlue = { variable: 'blue', name: 'Blue', canvasfilter: { blend: '#0000ff' } };
  const eyeHost = createFakeHost({
    V: {
      customEye: [{
        variable: 'eye1',
        name: 'SaveAEye',
        name_cap: 'SaveAEye',
        canvasfilter: { blend: '#123456', brightness: 0 },
      }],
      leftEyeColour: 'eye1',
      rightEyeColour: 'eye1',
      makeup: {},
    },
    setup: {
      colours: {
        eyes: [vanillaBlue],
        eyes_map: { blue: vanillaBlue },
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      buildEyeDetails() {
        return 'VANILLA_EYE_DETAILS';
      },
      buildColourMap(key, customKey) {
        if (key !== 'eyes') return;
        const src = customKey ? eyeHost.V[customKey] : eyeHost.setup.colours.eyes;
        if (!Array.isArray(src)) return;
        for (const entry of src) {
          if (entry && entry.variable) {
            eyeHost.setup.colours.eyes_map[entry.variable] = entry;
          }
        }
      },
    },
  });
  const eyeJq = attachSpectrumSpy(eyeHost.$);
  eyeHost.context.$ = eyeJq.jq;
  eyeHost.context.jQuery = eyeJq.jq;
  eyeHost.runScript('scripts/CE_customerEyesColor.js');

  for (const fn of eyeHost.onLoadHandlers) {
    fn({ state: { index: 0, history: [{ variables: eyeHost.V }] } });
  }
  eyeHost.trigger(':passageinit');

  assert.equal(
    eyeHost.setup.colours.eyes.some(e => e.variable === 'eye1'),
    true,
    'custom eye must be synced into setup.colours.eyes before :passagedisplay',
  );
  assert.ok(
    eyeHost.setup.colours.eyes_map.eye1,
    'custom eye must be synced into setup.colours.eyes_map before :passagedisplay',
  );
  assert.equal(eyeHost.context.window.buildEyeDetails().includes('SaveAEye'), true);

  // Switch to Save B with no customEye, but with vanilla custom_eyecolours
  const saveBEyeV = {
    custom_eyecolours: [{ variable: 'nativeGreen', name: 'NativeGreen' }],
    leftEyeColour: 'blue',
    rightEyeColour: 'blue',
    makeup: {},
  };
  eyeHost.State.variables = saveBEyeV;
  for (const fn of eyeHost.onLoadHandlers) {
    fn({ state: { index: 0, history: [{ variables: saveBEyeV }] } });
  }
  eyeHost.trigger(':passageinit');
  eyeHost.trigger(':passagedisplay');

  assert.equal(
    eyeHost.setup.colours.eyes.some(e => e.variable === 'eye1'),
    false,
    'Save A custom eye must be purged from setup.colours.eyes when loading Save B',
  );
  assert.equal(
    Object.prototype.hasOwnProperty.call(eyeHost.setup.colours.eyes_map, 'eye1'),
    false,
    'Save A custom eye must be purged from setup.colours.eyes_map',
  );
  assert.equal(eyeHost.setup.colours.eyes.some(e => e.variable === 'blue'), true);
  assert.ok(eyeHost.setup.colours.eyes_map.blue);
  assert.ok(eyeHost.setup.colours.eyes_map.nativeGreen);
  assert.equal(eyeHost.context.window.buildEyeDetails(), 'VANILLA_EYE_DETAILS');

  const eyeMgrOutB = eyeHost.invokeMacro('eyeCustomManager').ctx.output;
  assert.equal(eyeMgrOutB.textContent.includes('SaveAEye'), false);
});

test('Slice 3: protects vanilla palette keys, falls back cleanly on deleting equipped custom skin/eye, and generates monotonic unique IDs', () => {
  // --- Part A: CE_customerSkinColor ---
  const skinTimers = makeScheduledTimers();
  const vanillaLight = { gradient: ['#fff1e8', '#e0b090'], blendMode: 'multiply' };
  const vanillaDark = { gradient: ['#7a4e32', '#3b2418'], blendMode: 'multiply' };
  const skinHost = createFakeHost({
    V: {
      customSkin: [
        { name: 'CustomA', colors: ['#ffffff', '#222222'], desaturate: false, alpha: 1 },
        { name: 'light', colors: ['#000000', '#111111'], desaturate: true, alpha: 0.5 },
      ],
      player: { skin: { color: 'CustomA', tan: 0 } },
    },
    setup: {
      colours: {
        skin_options: {
          light: vanillaLight,
          dark: vanillaDark,
        },
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      CE_renderSettings() {},
      setTimeout: skinTimers.setTimeout,
      clearTimeout: skinTimers.clearTimeout,
    },
  });
  const skinJq = attachSpectrumSpy(skinHost.$);
  skinHost.context.$ = skinJq.jq;
  skinHost.context.jQuery = skinJq.jq;
  skinHost.runScript('scripts/CE_customerSkinColor.js');
  skinHost.trigger(':passageinit');

  // 1. Pre-existing custom entry named 'light' must not overwrite vanilla 'light'
  assert.equal(skinHost.setup.colours.skin_options.light, vanillaLight);
  assert.deepEqual(skinHost.setup.colours.skin_options.light.gradient, ['#fff1e8', '#e0b090']);

  let skinOut = skinHost.invokeMacro('skinCustomManager').ctx.output;

  // 2. Trying to rename CustomA -> 'light' or '__proto__' must not overwrite vanilla or pollute prototype
  const nameInputs = findAll(skinOut, n => n.tagName === 'INPUT' && n.type === 'text' && n.style.width === '140px');
  assert.equal(nameInputs.length, 2);
  nameInputs[0].value = 'light';
  nameInputs[0].onchange();
  assert.equal(skinHost.setup.colours.skin_options.light, vanillaLight);
  assert.notEqual(skinHost.V.customSkin[0].name, 'light');

  nameInputs[0].value = '__proto__';
  nameInputs[0].onchange();
  assert.notEqual(skinHost.V.customSkin[0].name, '__proto__');
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'gradient'), false);

  // 3. Delete CustomA (which player is currently wearing) -> falls back to valid vanilla skin & refreshes sidebar
  const delSkinBtns = findAll(skinOut, n => n.tagName === 'SPAN' && n.textContent === '刪除');
  assert.equal(delSkinBtns.length, 2);
  skinHost.wikified.length = 0;
  delSkinBtns[0].onclick();
  skinTimers.flush();

  assert.equal(Object.prototype.hasOwnProperty.call(skinHost.setup.colours.skin_options, 'CustomA'), false);
  assert.ok(
    Object.prototype.hasOwnProperty.call(skinHost.setup.colours.skin_options, skinHost.V.player.skin.color),
    `player skin color "${skinHost.V.player.skin.color}" must fall back to a valid vanilla skin key`,
  );
  assert.equal(skinHost.V.player.skin.color, 'light');
  assert.equal(skinHost.wikified.includes('<<updatesidebarimg true>>'), true);

  // 4. Delete custom entry named 'light' -> must NOT delete vanilla 'light' from setup.colours.skin_options
  const delLightBtns = findAll(skinOut, n => n.tagName === 'SPAN' && n.textContent === '刪除');
  assert.equal(delLightBtns.length, 1);
  delLightBtns[0].onclick();
  assert.equal(skinHost.setup.colours.skin_options.light, vanillaLight);

  // 5. Monotonic ID/name generation: add #1, add #2, delete #1, add #3 -> #3; delete #3, add #4 -> #4
  const clickAddSkin = () => {
    const btn = findAll(skinOut, n => n.tagName === 'DIV' && n.textContent === '＋ 新增膚色')[0];
    assert.ok(btn);
    btn.onclick();
  };
  clickAddSkin();
  clickAddSkin();
  assert.deepEqual(skinHost.V.customSkin.map(s => s.name), ['自訂膚色1', '自訂膚色2']);

  // Delete index 0 (自訂膚色1), then add -> must be 自訂膚色3 (no collision with 自訂膚色2)
  findAll(skinOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[0].onclick();
  clickAddSkin();
  assert.deepEqual(skinHost.V.customSkin.map(s => s.name), ['自訂膚色2', '自訂膚色3']);

  // Delete index 1 (highest: 自訂膚色3), then add -> must be 自訂膚色4 (strictly monotonic)
  findAll(skinOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[1].onclick();
  clickAddSkin();
  assert.deepEqual(skinHost.V.customSkin.map(s => s.name), ['自訂膚色2', '自訂膚色4']);

  // --- Part B: CE_customerEyesColor ---
  const eyeTimers = makeScheduledTimers();
  const vanillaBlue = { variable: 'blue', name: 'Blue', canvasfilter: { blend: '#0000ff' } };
  const eyeHost = createFakeHost({
    V: {
      customEye: [
        { variable: 'blue', name: 'SpoofBlue', canvasfilter: { blend: '#ff0000' } },
      ],
      leftEyeColour: 'blue',
      rightEyeColour: 'blue',
    },
    setup: {
      colours: {
        eyes: [vanillaBlue],
        eyes_map: { blue: vanillaBlue },
      },
    },
    globals: {
      CE_TabManager: { register() {} },
      buildColourMap() {
        for (const e of eyeHost.setup.colours.eyes) {
          if (e && e.variable) eyeHost.setup.colours.eyes_map[e.variable] = e;
        }
      },
      setTimeout: eyeTimers.setTimeout,
      clearTimeout: eyeTimers.clearTimeout,
    },
  });
  const eyeJq = attachSpectrumSpy(eyeHost.$);
  eyeHost.context.$ = eyeJq.jq;
  eyeHost.context.jQuery = eyeJq.jq;
  eyeHost.runScript('scripts/CE_customerEyesColor.js');
  eyeHost.trigger(':passageinit');

  // 1. Pre-existing customEye with vanilla variable 'blue' must NOT overwrite vanillaBlue
  assert.equal(eyeHost.setup.colours.eyes[0], vanillaBlue);
  assert.equal(eyeHost.setup.colours.eyes.filter(e => e.variable === 'blue').length, 1);

  const eyeOut = eyeHost.invokeMacro('eyeCustomManager').ctx.output;

  // 2. Deleting the spoofed 'blue' entry from V.customEye must NOT delete vanillaBlue from setup.colours.eyes
  findAll(eyeOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[0].onclick();
  assert.equal(eyeHost.setup.colours.eyes.some(e => e === vanillaBlue), true);

  // 3. Monotonic ID generation: add eye1, add eye2, delete eye1, add -> eye3; delete eye3, add -> eye4
  const clickAddEye = () => {
    const btn = findAll(eyeOut, n => n.tagName === 'DIV' && n.textContent === '＋ 新增眼色')[0];
    assert.ok(btn);
    btn.onclick();
  };
  clickAddEye();
  clickAddEye();
  assert.deepEqual(eyeHost.V.customEye.map(e => e.variable), ['eye1', 'eye2']);

  findAll(eyeOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[0].onclick();
  clickAddEye();
  assert.deepEqual(eyeHost.V.customEye.map(e => e.variable), ['eye2', 'eye3']);

  findAll(eyeOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[1].onclick();
  clickAddEye();
  assert.deepEqual(eyeHost.V.customEye.map(e => e.variable), ['eye2', 'eye4']);

  // 4. Deleting worn custom eye when setup.colours.eyes has NO vanilla entries does not crash or leave dangling ref
  eyeHost.setup.colours.eyes = eyeHost.setup.colours.eyes.filter(e => e.variable !== 'blue');
  eyeHost.V.leftEyeColour = 'eye2';
  eyeHost.V.rightEyeColour = 'eye4';
  findAll(eyeOut, n => n.tagName === 'SPAN' && n.textContent === '刪除')[0].onclick();
  assert.notEqual(eyeHost.V.leftEyeColour, 'eye2');
  assert.equal(eyeHost.V.rightEyeColour, 'eye4');
});

test('Slice 4: CE_clothTypeManager skips missing/unready setup.shopDetails cleanly and defers auto-completion until ready', () => {
  const host = createFakeHost({
    V: {
      worn: {},
    },
    setup: {
      clothes: {
        upper: [
          { name: 'shirt', type: ['normal', 'custom_trait', '__proto__'] },
        ],
      },
      // shopDetails intentionally omitted/unready on first :passagedisplay
    },
    globals: {
      CE_TabManager: { register() {} },
    },
  });

  host.runScript('scripts/CE_clothTypeManager.js');

  // 1. First :passagedisplay while setup.shopDetails is missing -> must not throw and must not lock fixed flag
  assert.doesNotThrow(() => host.trigger(':passagedisplay'));
  assert.notEqual(host.setup.autoCompleteShopDetailsFixed, true);
  assert.deepEqual(Array.from(host.setup.clothTypeList), []);

  // Also test null and array forms of unready shopDetails
  host.setup.shopDetails = null;
  assert.doesNotThrow(() => host.trigger(':passagedisplay'));
  assert.notEqual(host.setup.autoCompleteShopDetailsFixed, true);

  host.setup.shopDetails = [];
  assert.doesNotThrow(() => host.trigger(':passagedisplay'));
  assert.notEqual(host.setup.autoCompleteShopDetailsFixed, true);

  // 2. Now setup.shopDetails becomes ready -> next :passagedisplay completes traits safely
  host.setup.shopDetails = {
    normal: { name: '普通' },
  };
  assert.doesNotThrow(() => host.trigger(':passagedisplay'));
  assert.equal(host.setup.autoCompleteShopDetailsFixed, true);
  assert.deepEqual(JSON.parse(JSON.stringify(host.setup.shopDetails.custom_trait)), {
    name: 'custom_trait',
    desc: '未定义描述',
    details: '无',
  });
  assert.equal(Object.prototype.hasOwnProperty.call(host.setup.shopDetails, '__proto__'), false);
});

test('Slice 5: CE_addAllClothes lazily resolves colors with safe defaults, excludes genitals/naked, and prevents undefined/macro injection', () => {
  const host = createFakeHost({
    setup: {
      colours: {
        clothes: [], // empty host array at load time
      },
      clothes: {
        upper: [
          { name: 't-shirt', name_cap: 'T-shirt' },
          { name: 'naked', name_cap: 'Naked' },
          { name: 'fake-naked', cn_name_cap: '赤裸' },
          null,
          { name: 'hoodie', name_cap: 'Hoodie' },
        ],
        genitals: [
          { name: 'naked', name_cap: 'Naked' },
          { name: 'chastity belt', name_cap: 'Chastity belt' },
        ],
      },
    },
    globals: {
      random: (min, max) => min,
    },
  });

  host.runScript('scripts/CE_addAllClothes.js');
  const api = host.setup.CEaddAllClotehes;

  // 1. Empty host clothes color array falls back to 9 default colors (never [] or undefined)
  assert.equal(Array.isArray(api.colors), true);
  assert.equal(api.colors.length, 9);
  assert.equal(typeof api.randomColor(), 'string');
  assert.notEqual(api.randomColor(), 'undefined');

  // 2. Populating setup.colours.clothes lazily updates api.colors
  host.setup.colours.clothes = [{ variable: 'crimson' }, { variable: 'gold' }];
  assert.deepEqual(Array.from(api.colors), ['crimson', 'gold']);
  assert.equal(api.randomColor(), 'crimson');

  // Clearing host clothes colors again falls back safely
  host.setup.colours.clothes = [];
  assert.equal(api.colors.length, 9);
  assert.equal(api.randomColor(), 'black');

  // 3. Genitals slot must be rejected from all wardrobe-sending methods
  host.wikified.length = 0;
  assert.equal(api.addOneByName('genitals', 'Chastity belt', 'red', 'blue'), false);
  assert.equal(api.addAll('genitals') || 0, 0);
  assert.equal(api.addByKeyword('genitals', 'chastity', 'red', 'blue'), 0);
  assert.equal(host.wikified.length, 0, 'genitals must never be sent to wardrobe');

  // UI list and dedicated wearGenitalsByName still work
  assert.deepEqual(Array.from(api.getClothesNameList('genitals')), ['Chastity belt']);
  assert.equal(api.wearGenitalsByName('Chastity belt'), true);
  assert.equal(host.wikified.includes('<<genitalswear 1>>'), true);

  // 4. addAll skips naked (including cn_name_cap '赤裸' and null) and includes valid index 0 items
  host.wikified.length = 0;
  api.addAll('upper');
  assert.equal(host.wikified.length, 2);
  assert.equal(host.wikified.some(cmd => cmd.includes('"upper" 4 ')), true);
  assert.equal(host.wikified.some(cmd => cmd.includes('"upper" 0 ')), true);
  assert.equal(host.wikified.some(cmd => cmd.includes('"upper" 1 ')), false);
  assert.equal(host.wikified.some(cmd => cmd.includes('"upper" 2 ')), false);
  assert.equal(host.wikified.some(cmd => cmd.includes('"upper" 3 ')), false);
  assert.equal(host.wikified.some(cmd => cmd.includes('"undefined"')), false);

  // 5. Missing/undefined colors default safely via randomColor() (no "undefined" string)
  host.wikified.length = 0;
  assert.equal(api.addOneByName('upper', 'Hoodie'), true);
  assert.equal(api.addByKeyword('upper', 'hoodie', undefined, 'undefined'), 1);
  assert.equal(host.wikified.length, 2);
  for (const cmd of host.wikified) {
    assert.equal(cmd.includes('undefined'), false, `must not emit undefined in: ${cmd}`);
  }

  // 6. Malicious macro payloads in type / color / accColor cannot inject macros or break quotes
  host.wikified.length = 0;
  assert.equal(api.addOneByName('upper" 0 "red" "red">><<run evil()>>', 'Hoodie', 'red', 'blue'), false);
  assert.equal(api.addAll('constructor') || 0, 0);
  assert.equal(api.addByKeyword('__proto__', 'hoodie', 'red', 'blue'), 0);
  assert.equal(host.wikified.length, 0);

  assert.equal(api.addOneByName('upper', 'Hoodie', 'red">><<run evil()>>', 'blue" onclick="x()'), true);
  assert.equal(api.addByKeyword('upper', 'hoodie', '<<set $x to 1>>', 'black\\n<<run y()>>'), 1);
  assert.equal(host.wikified.length, 2);
  for (const cmd of host.wikified) {
    assert.equal(cmd.includes('<<run'), false, `must block macro injection: ${cmd}`);
    assert.equal(cmd.includes('<<set'), false, `must block macro injection: ${cmd}`);
    assert.equal(cmd.includes('onclick='), false, `must block attribute/quote injection: ${cmd}`);
    assert.match(cmd, /^<<generalSend "wardrobe" "upper" \d+ "[#a-zA-Z0-9 _-]+" "[#a-zA-Z0-9 _-]+">>$/);
  }

  // 7. Re-evaluating script must not throw on defineProperty
  assert.doesNotThrow(() => host.runScript('scripts/CE_addAllClothes.js'));
});




