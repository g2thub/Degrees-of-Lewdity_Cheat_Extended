const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readScript(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function createFakeDomHarness(options = {}) {
  const listeners = new Map();
  const bodyChildren = [];
  const spectrumState = {
    nextId: 1,
    activeContainers: new Map(),
    initCalls: 0,
    destroyCalls: 0,
    lastOptionsByInput: new Map(),
  };

  class FakeNode {
    constructor(nodeType, tagName = '') {
      this.nodeType = nodeType;
      this.tagName = tagName.toUpperCase();
      this.childNodes = [];
      this.parentNode = null;
      this._textContent = '';
      this._className = '';
      this.style = {};
      this.attributes = new Map();
      this._value = '';
      this.checked = false;
      this.type = '';
      this.title = '';
      this.id = '';
      this.min = undefined;
      this.max = undefined;
      this.step = undefined;
      this._selectedIndex = -1;
      this._data = new Map();
    }

    get children() {
      return this.childNodes.filter(c => c.nodeType === 1);
    }

    get className() {
      return this._className;
    }

    set className(val) {
      this._className = String(val ?? '');
    }

    get textContent() {
      if (this.nodeType === 3) return this._textContent;
      return this.childNodes.map(c => c.textContent).join('');
    }

    set textContent(val) {
      const str = String(val ?? '');
      this._textContent = str;
      if (this.nodeType === 3) {
        this.childNodes = [];
        return;
      }
      if (str === '') {
        this.childNodes = [];
        return;
      }
      const textNode = new FakeNode(3);
      textNode._textContent = str;
      textNode.parentNode = this;
      this.childNodes = [textNode];
    }

    get firstChild() {
      return this.childNodes[0] || null;
    }

    get options() {
      if (this.tagName !== 'SELECT') return [];
      return this.childNodes.filter(c => c.tagName === 'OPTION');
    }

    get selectedIndex() {
      if (this.tagName !== 'SELECT') return -1;
      const opts = this.options;
      if (!opts.length) return -1;
      if (this._selectedIndex >= 0 && this._selectedIndex < opts.length) {
        return this._selectedIndex;
      }
      return 0;
    }

    set selectedIndex(idx) {
      this._selectedIndex = idx;
      const opts = this.options;
      if (idx >= 0 && idx < opts.length) {
        this._value = opts[idx].value;
      } else {
        this._value = '';
      }
    }

    get value() {
      if (this.tagName === 'SELECT') {
        const opts = this.options;
        const idx = this.selectedIndex;
        return idx >= 0 && opts[idx] ? opts[idx].value : '';
      }
      return this._value ?? '';
    }

    set value(v) {
      const str = String(v ?? '');
      if (this.tagName === 'SELECT') {
        const opts = this.options;
        const idx = opts.findIndex(o => o.value === str);
        if (idx >= 0) this._selectedIndex = idx;
        return;
      }
      this._value = str;
    }

    get innerHTML() {
      return this._rawInnerHTML || '';
    }

    set innerHTML(html) {
      const str = String(html ?? '');
      if (str === '') {
        this.childNodes = [];
        this._rawInnerHTML = '';
        this._textContent = '';
        return;
      }
      if (options.rejectUnsafeInnerHTML && /<[^>]+>/.test(str)) {
        this._rawInnerHTML = (this._rawInnerHTML || '') + str;
      }
      if (options.onUnsafeInnerHTML && /<[^>]+>/.test(str)) {
        options.onUnsafeInnerHTML(this, str);
      }
      this._rawInnerHTML = str;
    }

    appendChild(child) {
      if (typeof child === 'string') {
        const textNode = new FakeNode(3);
        textNode._textContent = child;
        textNode.parentNode = this;
        this.childNodes.push(textNode);
        return textNode;
      }
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
      child.parentNode = this;
      this.childNodes.push(child);
      if (this.tagName === 'SELECT' && child.tagName === 'OPTION' && this._selectedIndex < 0) {
        this._selectedIndex = 0;
      }
      return child;
    }

    append(...items) {
      for (const item of items) {
        this.appendChild(item);
      }
    }

    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
        if (this.tagName === 'SELECT') {
          const opts = this.options;
          if (!opts.length) this._selectedIndex = -1;
          else if (this._selectedIndex >= opts.length) this._selectedIndex = opts.length - 1;
        }
      }
      return child;
    }

    remove(index) {
      if (this.tagName === 'SELECT' && typeof index === 'number') {
        const opts = this.options;
        if (index >= 0 && index < opts.length) {
          this.removeChild(opts[index]);
        }
        return;
      }
      if (this.parentNode) {
        this.parentNode.removeChild(this);
      }
    }

    querySelector(selector) {
      if (options.onQuerySelector) {
        options.onQuerySelector(selector);
      }
      // Simulate real DOM querySelector syntax rejection for unescaped quotes/brackets/backslashes
      const m = selector.match(/^option\[value="([^"]*)"\]$/);
      if (!m) {
        const err = new Error(`Failed to execute 'querySelector': '${selector}' is not a valid selector.`);
        err.name = 'SyntaxError';
        throw err;
      }
      return this.options.find(o => o.value === m[1]) || null;
    }

    findAll(predicate) {
      const out = [];
      for (const child of this.childNodes) {
        if (predicate(child)) out.push(child);
        out.push(...child.findAll(predicate));
      }
      return out;
    }
  }

  const documentObj = {
    body: new FakeNode(1, 'BODY'),
    createElement(tag) {
      return new FakeNode(1, tag);
    },
    createTextNode(text) {
      const node = new FakeNode(3);
      node._textContent = String(text ?? '');
      return node;
    },
  };

  function jq(target) {
    return {
      one(ev, fn) {
        listeners.set(`one:${ev}`, fn);
        return this;
      },
      on(ev, fn) {
        listeners.set(`on:${ev}`, fn);
        return this;
      },
      wiki(str) {
        if (options.onJqueryWiki) {
          options.onJqueryWiki(target, str);
        }
        return this;
      },
      append(node) {
        if (target && typeof target.appendChild === 'function') {
          target.appendChild(node);
        }
        return this;
      },
      spectrum(arg) {
        if (arg === 'destroy') {
          const id = target?._data?.get('spectrum.id');
          if (id !== undefined) {
            spectrumState.destroyCalls += 1;
            const container = spectrumState.activeContainers.get(id);
            if (container) container.remove();
            spectrumState.activeContainers.delete(id);
            target._data.delete('spectrum.id');
          }
          return this;
        }
        if (typeof arg === 'string') {
          return this;
        }
        // Re-init on same element destroys old instance first (like real spectrum)
        if (target?._data?.has('spectrum.id')) {
          this.spectrum('destroy');
        }
        const id = spectrumState.nextId++;
        spectrumState.initCalls += 1;
        target._data.set('spectrum.id', id);
        const spContainer = documentObj.createElement('div');
        spContainer.className = 'sp-container';
        documentObj.body.appendChild(spContainer);
        spectrumState.activeContainers.set(id, spContainer);
        spectrumState.lastOptionsByInput.set(target, arg);
        return this;
      },
    };
  }

  return {
    document: documentObj,
    $: jq,
    jq,
    listeners,
    spectrumState,
    createOutput() {
      return documentObj.createElement('div');
    },
  };
}

function loadScriptInHost(relPath, extraSandbox = {}) {
  const macros = new Map();
  const registeredTabs = [];
  const wikifyCalls = [];
  const domHarness = createFakeDomHarness(extraSandbox.domOptions || {});

  const V = extraSandbox.V || {};
  const setup = extraSandbox.setup || {};
  const sandbox = {
    console: extraSandbox.console || { log() {}, warn() {}, error() {} },
    document: domHarness.document,
    $: domHarness.jq,
    jQuery: domHarness.jq,
    V,
    State: { variables: V },
    setup,
    Save: { onLoad: { add() {} } },
    Macro: {
      add(name, def) {
        macros.set(name, def);
      },
      get(name) {
        return macros.get(name);
      },
    },
    Wikifier: {
      wikifyEval(code) {
        wikifyCalls.push(code);
        if (extraSandbox.onWikifyEval) extraSandbox.onWikifyEval(code);
      },
    },
    CE_TabManager: {
      register(tab) {
        registeredTabs.push(tab);
      },
    },
    CE_renderSettings() {},
    setTimeout: extraSandbox.setTimeout || setTimeout,
    clearTimeout: extraSandbox.clearTimeout || clearTimeout,
    ...extraSandbox.globals,
  };

  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;
  new vm.Script(readScript(relPath), { filename: relPath }).runInContext(context);

  return {
    context,
    macros,
    registeredTabs,
    wikifyCalls,
    domHarness,
    invokeMacro(name, output = domHarness.createOutput()) {
      const def = macros.get(name);
      assert.ok(def, `Macro ${name} should be registered`);
      def.handler.call({ output });
      return output;
    },
  };
}

test('Slice 1: skinColourFallback renders malicious skin names and injected colors via safe DOM textContent without wikify', () => {
  const wikiCalls = [];
  const payload = '<img src=x onerror="window.xss=1"><<run window.macroRan=true>>';
  const host = loadScriptInHost('scripts/CE_customerSkinColor.js', {
    domOptions: {
      onJqueryWiki: (_target, str) => wikiCalls.push(str),
    },
    V: {
      customSkin: [{ name: payload, colors: ['#fff1e8', '#8a5a3c'] }],
      player: { skin: { color: payload, tan: 40 } },
    },
    setup: {
      colours: {
        skin_options: {
          light: { gradient: ['#fff', '#ccc'] },
          [payload]: { gradient: ['#fff1e8', '#8a5a3c'] },
        },
        getSkinRgb() {
          return '#ff0000; background-image: url(evil)';
        },
      },
    },
  });

  const output = host.invokeMacro('skinColourFallback');
  assert.equal(wikiCalls.length, 0, 'skinColourFallback must never call .wiki()');
  assert.equal(output.children.length, 1);
  const span = output.children[0];
  assert.equal(span.tagName, 'SPAN');
  assert.equal(span.textContent, `${payload}，上面有着晒痕`);
  assert.equal(span.children.length, 0, 'must not create nested HTML elements from skin name');
  assert.equal(span.style.color.includes(';'), false, 'must sanitize CSS injection from colorHex');
});

test('Slice 2: skinCustomManager destroys old Spectrum instances on re-render and keeps move drag non-sorting, non-rerendering, and throttled', () => {
  const scheduledTimers = [];
  const fakeSetTimeout = (fn, delay) => {
    const entry = { id: scheduledTimers.length + 1, fn, delay, cleared: false };
    scheduledTimers.push(entry);
    return entry.id;
  };
  const fakeClearTimeout = id => {
    const entry = scheduledTimers.find(t => t.id === id);
    if (entry) entry.cleared = true;
  };

  const host = loadScriptInHost('scripts/CE_customerSkinColor.js', {
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    V: {
      customSkin: [{ name: 'S1', colors: ['#ffffff', '#111111'], desaturate: false, alpha: 1 }],
      player: { skin: { color: 'S1', tan: 0 } },
    },
    setup: {
      colours: {
        skin_options: { light: { gradient: ['#fff', '#ccc'] } },
      },
    },
  });

  const sharedOutput = host.domHarness.createOutput();
  host.invokeMacro('skinCustomManager', sharedOutput);
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 2);
  assert.equal(host.domHarness.spectrumState.destroyCalls, 0);

  // Trigger re-render by clicking "+顏色"
  const addColorBtn = sharedOutput.findAll(n => n.tagName === 'SPAN' && n.textContent === '+顏色')[0];
  assert.ok(addColorBtn, '+顏色 button should exist');
  addColorBtn.onclick();

  assert.equal(host.domHarness.spectrumState.destroyCalls, 2, 'old 2 Spectrum instances must be destroyed on re-render');
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 3, 'no leaked Spectrum containers after re-render');

  // Inspect Spectrum inputs for S1 (3 color inputs)
  const inputs = sharedOutput.findAll(n => n.tagName === 'INPUT' && n.type === 'text' && n.style.width === '70px');
  assert.equal(inputs.length, 3);
  const firstOpts = host.domHarness.spectrumState.lastOptionsByInput.get(inputs[0]);
  assert.equal(typeof firstOpts.move, 'function');
  assert.equal(typeof firstOpts.change, 'function');

  const initBeforeMove = host.domHarness.spectrumState.initCalls;
  const destroyBeforeMove = host.domHarness.spectrumState.destroyCalls;
  scheduledTimers.length = 0;

  // Simulate dragging swatch 0 across luminance boundary (#ffffff -> #010101 -> #020202 -> #dddddd -> #eeeeee)
  for (const hex of ['#010101', '#020202', '#dddddd', '#eeeeee']) {
    firstOpts.move({ toHexString: () => hex });
  }

  const skin = host.context.V.customSkin[0];
  assert.equal(skin.colors[0], '#eeeeee', 'drag move must not sort in-place or jump cidx');
  assert.deepEqual(Array.from(skin.colors.slice(1)), ['#ffffff', '#111111'], 'other swatches must remain untouched during drag');
  assert.equal(inputs[0].value, '#eeeeee', 'lightweight preview updates input value during drag');
  assert.equal(host.domHarness.spectrumState.initCalls, initBeforeMove, 'move must not trigger render()');
  assert.equal(host.domHarness.spectrumState.destroyCalls, destroyBeforeMove, 'move must not destroy active picker');
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 3);

  const activeTimersDuringBurst = scheduledTimers.filter(t => !t.cleared);
  assert.equal(activeTimersDuringBurst.length, 1, 'sidebar refresh during burst move must be throttled to 1 pending timer');
  assert.doesNotThrow(() => activeTimersDuringBurst[0].fn(), 'sidebar refresh must not crash when Renderer is absent');
  assert.equal(host.wikifyCalls.filter(c => c === '<<updatesidebarimg true>>').length, 1);

  // Confirm change with darkest color #000000 -> sorting + re-render should happen now
  firstOpts.change({ toHexString: () => '#000000' });
  assert.deepEqual(Array.from(skin.colors), ['#ffffff', '#111111', '#000000']);
  assert.equal(host.domHarness.spectrumState.destroyCalls, 5, 'change re-render must destroy old 3 Spectrum instances');
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 3);

  // Re-mounting macro into the same output cleans up previous mount's Spectrum instances
  sharedOutput.innerHTML = '';
  host.invokeMacro('skinCustomManager', sharedOutput);
  assert.equal(host.domHarness.spectrumState.destroyCalls, 8);
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 3);
});

test('Slice 3: eyeCustomManager destroys old Spectrum instances on re-render and throttles move drag without leaking', () => {
  const scheduledTimers = [];
  const fakeSetTimeout = (fn, delay) => {
    const entry = { id: scheduledTimers.length + 1, fn, delay, cleared: false };
    scheduledTimers.push(entry);
    return entry.id;
  };
  const fakeClearTimeout = id => {
    const entry = scheduledTimers.find(t => t.id === id);
    if (entry) entry.cleared = true;
  };

  const host = loadScriptInHost('scripts/CE_customerEyesColor.js', {
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    V: {
      customEye: [{
        variable: 'eye1',
        name: 'Neon',
        natural: true,
        lens: true,
        canvasfilter: { blend: '#00ff00', brightness: 0 },
      }],
      leftEyeColour: 'eye1',
      rightEyeColour: 'eye1',
    },
    setup: {
      colours: {
        eyes: [{ variable: 'blue', name: 'Blue', canvasfilter: { blend: '#0000ff' } }],
        eyes_map: {},
      },
    },
    globals: {
      buildColourMap() {},
    },
  });

  const sharedOutput = host.domHarness.createOutput();
  host.invokeMacro('eyeCustomManager', sharedOutput);
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 1);
  assert.equal(host.domHarness.spectrumState.destroyCalls, 0);

  const titleSpan = sharedOutput.findAll(n => n.tagName === 'SPAN' && n.className === 'dol-title')[0];
  assert.ok(titleSpan, 'title span should be constructed as a real DOM node');
  assert.equal(titleSpan.textContent, '自訂眼睛顏色管理器');

  // Add second custom eye -> triggers re-render
  const addEyeBtn = sharedOutput.findAll(n => n.tagName === 'DIV' && n.textContent === '＋ 新增眼色')[0];
  assert.ok(addEyeBtn);
  addEyeBtn.onclick();

  assert.equal(host.domHarness.spectrumState.destroyCalls, 1, 'old Spectrum instance destroyed on add re-render');
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 2);

  const colorInputs = sharedOutput.findAll(n => n.tagName === 'INPUT' && n.type === 'text' && n.style.width === '70px');
  assert.equal(colorInputs.length, 2);
  const firstOpts = host.domHarness.spectrumState.lastOptionsByInput.get(colorInputs[0]);
  assert.equal(typeof firstOpts.move, 'function', 'eye picker should define move handler for throttled live preview');

  const initBeforeMove = host.domHarness.spectrumState.initCalls;
  const destroyBeforeMove = host.domHarness.spectrumState.destroyCalls;
  scheduledTimers.length = 0;

  for (const hex of ['#112233', '#445566', '#778899']) {
    firstOpts.move({ toHexString: () => hex });
  }

  assert.equal(host.context.V.customEye[0].canvasfilter.blend, '#778899');
  assert.equal(colorInputs[0].value, '#778899');
  assert.equal(host.domHarness.spectrumState.initCalls, initBeforeMove, 'move must not re-render');
  assert.equal(host.domHarness.spectrumState.destroyCalls, destroyBeforeMove, 'move must not destroy picker');
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 2);

  const activeTimers = scheduledTimers.filter(t => !t.cleared);
  assert.equal(activeTimers.length, 1, 'eye sidebar refresh during drag must be throttled');
  assert.doesNotThrow(() => activeTimers[0].fn(), 'eye sidebar refresh must not crash without Renderer');
  assert.equal(host.wikifyCalls.filter(c => c === '<<updatesidebarimg true>>').length, 1);

  // Confirm change -> re-renders cleanly destroying old 2 instances
  firstOpts.change({ toHexString: () => '#abcdef' });
  assert.equal(host.context.V.customEye[0].canvasfilter.blend, '#abcdef');
  assert.equal(host.domHarness.spectrumState.destroyCalls, 3);
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 2);

  // Re-mount into same output -> destroys previous 2 instances
  sharedOutput.innerHTML = '';
  host.invokeMacro('eyeCustomManager', sharedOutput);
  assert.equal(host.domHarness.spectrumState.destroyCalls, 5);
  assert.equal(host.domHarness.spectrumState.activeContainers.size, 2);
});

test('Slice 4: buildEyeDetails delegates to original vanilla function when custom eyes are inactive and guards missing V.makeup', () => {
  let originalCalls = 0;
  const host = loadScriptInHost('scripts/CE_customerEyesColor.js', {
    V: {
      leftEyeColour: 'blue',
      rightEyeColour: 'blue',
    },
    setup: {
      colours: {
        eyes: [{ variable: 'blue', name: 'blue', canvasfilter: { blend: '#3366ff' } }],
        eyes_map: {
          blue: { variable: 'blue', name: 'blue', canvasfilter: { blend: '#3366ff' } },
          eye1: { variable: 'eye1', name: 'Neon', canvasfilter: { blend: '#00ff00' } },
        },
      },
    },
    globals: {
      buildColourMap() {},
      buildEyeDetails(arg) {
        originalCalls += 1;
        return `You have ${this?.prefix || ''}blue eyes.${arg || ''}`;
      },
    },
  });

  // 1. No V.customEye and V.makeup missing -> delegates cleanly
  assert.equal(
    host.context.window.buildEyeDetails.call({ prefix: 'bright ' }, '!'),
    'You have bright blue eyes.!',
  );
  assert.equal(originalCalls, 1);

  // 2. V.customEye exists, but neither eyes nor lenses use custom eye, V.makeup is null -> delegates
  host.context.V.customEye = [{ variable: 'eye1', name: 'Neon', canvasfilter: { blend: '#00ff00' } }];
  host.context.V.makeup = null;
  assert.equal(host.context.window.buildEyeDetails(), 'You have blue eyes.');
  assert.equal(originalCalls, 2);

  // 3. Custom eye active with V.makeup undefined -> CE handles safely without TypeError
  host.context.V.makeup = undefined;
  host.context.V.leftEyeColour = 'eye1';
  host.context.V.rightEyeColour = 'eye1';
  const customOut = host.context.window.buildEyeDetails();
  assert.equal(originalCalls, 2, 'must not call original when custom eye is active');
  assert.equal(customOut.includes('Neon'), true);

  // 4. Custom lens active while eye colours are vanilla -> CE handles safely
  host.context.V.leftEyeColour = 'blue';
  host.context.V.rightEyeColour = 'blue';
  host.context.V.makeup = { eyelenses: { left: 'eye1', right: null } };
  const lensOut = host.context.window.buildEyeDetails();
  assert.equal(originalCalls, 2, 'must not call original when custom lens is worn');
  assert.equal(lensOut.includes('Neon'), true);
});

test('Slice 5: buildEyeDetails escapes HTML/SugarCube macros, parses non-hex colors without black fallback, and rounds RGB channels to integers', () => {
  const host = loadScriptInHost('scripts/CE_customerEyesColor.js', {
    V: {
      customEye: [
        {
          variable: 'eye1',
          name: '<script>alert(1)</script><<run bad()>>',
          canvasfilter: { blend: '#6496c8', brightness: 0.15 },
        },
        {
          variable: 'eye_bad_blend',
          name: 'InjectedBlend',
          canvasfilter: { blend: '#00ff00" onclick="alert(1)', brightness: 0 },
        },
      ],
      leftEyeColour: 'eye1',
      rightEyeColour: 'vanilla_rgb',
      makeup: {
        eyelenses: {
          left: '<img src=x onerror="evil()">',
          right: 'evil_lens',
        },
      },
    },
    setup: {
      colours: {
        eyes: [],
        eyes_map: {
          eye1: {
            variable: 'eye1',
            name: '<script>alert(1)</script><<run bad()>>',
            canvasfilter: { blend: '#6496c8', brightness: 0.15 },
          },
          eye_bad_blend: {
            variable: 'eye_bad_blend',
            name: 'InjectedBlend',
            canvasfilter: { blend: '#00ff00" onclick="alert(1)', brightness: 0 },
          },
          evil_lens: {
            variable: 'evil_lens',
            name: '<<set $x to 1>>',
          },
          vanilla_rgb: {
            variable: 'vanilla_rgb',
            name: 'SkyRGB',
            canvasfilter: { blend: 'rgb(80, 120, 200)', brightness: 0.1 },
          },
          vanilla_hsl: {
            variable: 'vanilla_hsl',
            name: 'AzureHSL',
            canvasfilter: { blend: 'hsl(210, 100%, 50%)', brightness: 0 },
          },
          vanilla_named: {
            variable: 'vanilla_named',
            name: 'CrimsonNamed',
            canvasfilter: { blend: 'crimson', brightness: 0.1 },
          },
          vanilla_short_hex: {
            variable: 'vanilla_short_hex',
            name: 'SilverShort',
            canvasfilter: { blend: '#fff', brightness: -0.25 },
          },
        },
      },
    },
    globals: {
      buildColourMap() {},
      buildEyeDetails() {
        return 'vanilla';
      },
    },
  });

  const out1 = host.context.window.buildEyeDetails();
  assert.equal(out1.includes('<script'), false, 'must escape <script>');
  assert.equal(out1.includes('<img'), false, 'must escape <img>');
  assert.equal(out1.includes('<<'), false, 'must neutralize SugarCube <<...>> macros');
  assert.equal(out1.includes('&lt;script&gt;alert(1)&lt;/script&gt;&lt;&lt;run bad()&gt;&gt;'), true);
  assert.equal(out1.includes('&lt;img src=x onerror=&quot;evil()&quot;&gt;'), true);
  assert.equal(out1.includes('&lt;&lt;set $x to 1&gt;&gt;'), true);
  // Check rounded integer channels for #6496c8 * 1.15 -> rgb(115,173,230) and rgb(80,120,200) * 1.1 -> rgb(88,132,220)
  assert.equal(out1.includes('color:rgb(115,173,230)'), true, `unexpected left eye color in: ${out1}`);
  assert.equal(out1.includes('color:rgb(88,132,220)'), true, `unexpected right rgb color in: ${out1}`);

  // Test HSL, named CSS color, short hex rounding, and malicious blend rejection
  host.context.V.makeup = {};
  host.context.V.rightEyeColour = 'vanilla_hsl';
  const outHsl = host.context.window.buildEyeDetails();
  assert.equal(outHsl.includes('color:rgb(0,128,255)'), true, `HSL must not default to black: ${outHsl}`);

  host.context.V.rightEyeColour = 'vanilla_named';
  const outNamed = host.context.window.buildEyeDetails();
  assert.equal(outNamed.includes('color:rgb(242,22,66)'), true, `CSS named color must not default to black: ${outNamed}`);

  host.context.V.rightEyeColour = 'vanilla_short_hex';
  const outShort = host.context.window.buildEyeDetails();
  assert.equal(outShort.includes('color:rgb(191,191,191)'), true, `3-digit hex must round channels: ${outShort}`);

  host.context.V.leftEyeColour = 'eye_bad_blend';
  const outBadBlend = host.context.window.buildEyeDetails();
  assert.equal(outBadBlend.includes('onclick='), false, 'malicious blend string must not inject attributes');

  // Re-evaluating skin and eyes scripts in same VM context must not throw
  assert.doesNotThrow(() => {
    new vm.Script(readScript('scripts/CE_customerEyesColor.js'), { filename: 'scripts/CE_customerEyesColor.js' })
      .runInContext(host.context);
  });
});

test('Slice 6: CE_clothTypeManager defines configurable/enumerable properties, eliminates HTML/macro injection, rejects prototype keys, and deletes presets by selectedIndex', () => {
  const unsafeHtmlWrites = [];
  const querySelectorCalls = [];
  const promptQueue = [];
  const partKey = 'upper<img src=x onerror=1>';
  const badClothName = '<<run bad()>><script>alert(1)</script>';
  const badTraitKey = 'trait<svg onload=1><<macro>>';
  const badTraitName = '<b>evil</b><<run x()>>';

  const V = {
    worn: {
      [partKey]: {
        name: 'shirt',
        cn_name_cap: badClothName,
        type: ['normal'],
      },
    },
    clothTypePresets: {},
  };
  const setup = {
    shopDetails: {
      normal: { name: '普通' },
      [badTraitKey]: { name: badTraitName },
    },
    clothes: {
      [partKey]: [
        { name: 'shirt', type: ['normal'] },
      ],
    },
  };

  const host = loadScriptInHost('scripts/CE_clothTypeManager.js', {
    domOptions: {
      onUnsafeInnerHTML: (_node, html) => unsafeHtmlWrites.push(html),
      onQuerySelector: sel => querySelectorCalls.push(sel),
    },
    V,
    setup,
    globals: {
      prompt: () => promptQueue.shift() ?? null,
    },
  });

  // 1. Re-evaluating script on same setup must succeed and properties must be configurable + enumerable
  assert.doesNotThrow(() => {
    new vm.Script(readScript('scripts/CE_clothTypeManager.js'), { filename: 'scripts/CE_clothTypeManager.js' })
      .runInContext(host.context);
  }, 're-evaluating CE_clothTypeManager.js must not throw on defineProperty');
  assert.equal(Object.keys(setup).includes('clothTypeList'), true);
  assert.equal(Object.keys(setup).includes('clothTypeNameMap'), true);
  assert.equal(Object.getOwnPropertyDescriptor(setup, 'clothTypeList').configurable, true);
  assert.equal(Object.getOwnPropertyDescriptor(setup, 'clothTypeList').enumerable, true);
  assert.equal(Object.getOwnPropertyDescriptor(setup, 'clothTypeNameMap').configurable, true);
  assert.equal(Object.getOwnPropertyDescriptor(setup, 'clothTypeNameMap').enumerable, true);

  // 2. Render clothTypeManager UI and verify zero unsafe innerHTML and zero wikifyCalls
  const output = host.invokeMacro('clothTypeManager');
  assert.deepEqual(unsafeHtmlWrites, [], 'clothTypeManager UI must not use raw innerHTML HTML concatenation');
  assert.equal(host.wikifyCalls.length, 0);
  assert.equal(output.textContent.includes(partKey), true);
  assert.equal(output.textContent.includes(badClothName), true);
  assert.equal(output.textContent.includes(badTraitName), true);
  assert.equal(output.findAll(n => ['IMG', 'SCRIPT', 'SVG', 'B'].includes(n.tagName)).length, 0);

  // Toggle the malicious trait checkbox, click 套用, then click 還原
  const checkboxes = output.findAll(n => n.tagName === 'INPUT' && n.type === 'checkbox');
  const traitCheckbox = checkboxes.find(cb => cb.parentNode?.textContent.includes(badTraitName));
  assert.ok(traitCheckbox);
  traitCheckbox.checked = true;
  traitCheckbox.onchange();

  const applyBtn = output.findAll(n => n.tagName === 'SPAN' && n.textContent === '套用')[0];
  const restoreBtn = output.findAll(n => n.tagName === 'SPAN' && n.textContent === '還原')[0];
  const statusDiv = output.findAll(n => n.id === 'clothStatus')[0];
  assert.ok(applyBtn && restoreBtn && statusDiv);

  applyBtn.onclick();
  assert.equal(host.wikifyCalls.length, 0, 'Apply status must update DOM directly without Wikifier.wikifyEval');
  assert.equal(statusDiv.textContent.includes(partKey), true);
  assert.equal(statusDiv.textContent.includes(badTraitKey), true);
  assert.equal(statusDiv.findAll(n => ['IMG', 'SCRIPT', 'SVG'].includes(n.tagName)).length, 0);

  restoreBtn.onclick();
  assert.equal(host.wikifyCalls.length, 0, 'Restore status must update DOM directly without Wikifier.wikifyEval');
  assert.equal(statusDiv.textContent.includes(partKey), true);
  assert.equal(statusDiv.textContent.includes(badTraitKey), true);

  // 3. Prototype-pollution key rejection + safe preset deletion by selectedIndex
  const presetSelect = output.findAll(n => n.tagName === 'SELECT')[0];
  const savePresetBtn = output.findAll(n => n.tagName === 'SPAN' && n.textContent === '保存新預設')[0];
  const deletePresetBtn = output.findAll(n => n.tagName === 'SPAN' && n.textContent === '刪除預設')[0];
  assert.ok(presetSelect && savePresetBtn && deletePresetBtn);

  // Reject dangerous prototype keys and whitespace-only names
  for (const badKey of ['__proto__', 'constructor', 'prototype', '   ', '']) {
    promptQueue.push(badKey);
    savePresetBtn.onclick();
  }
  assert.equal(presetSelect.options.length, 0, 'dangerous/empty preset keys must not be added');
  assert.equal(Object.keys(V.clothTypePresets).length, 0);
  assert.equal(({}).hasOwnProperty.call(Object.prototype, partKey), false);

  // Save presets containing quotes, brackets, and backslashes, then delete by selectedIndex
  const tricky1 = 'quote"and[bracket]\\slash';
  const tricky2 = "single'quote";
  const tricky3 = 'third[item]';
  promptQueue.push(tricky1, tricky2, tricky3, tricky2);
  savePresetBtn.onclick();
  savePresetBtn.onclick();
  savePresetBtn.onclick();
  // Re-saving tricky2 must update in-place without duplicating <option>
  savePresetBtn.onclick();
  assert.equal(presetSelect.options.length, 3);
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky1), true);
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky2), true);
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky3), true);

  // Delete middle option by selectedIndex (index 1: single'quote)
  presetSelect.selectedIndex = 1;
  assert.doesNotThrow(() => deletePresetBtn.onclick());
  assert.deepEqual(querySelectorCalls, [], 'delete preset must not call querySelector with interpolated string');
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky2), false);
  assert.deepEqual(presetSelect.options.map(o => o.value), [tricky1, tricky3]);

  presetSelect.selectedIndex = 0;
  assert.doesNotThrow(() => deletePresetBtn.onclick());
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky1), false);
  assert.deepEqual(presetSelect.options.map(o => o.value), [tricky3]);

  presetSelect.selectedIndex = 0;
  assert.doesNotThrow(() => deletePresetBtn.onclick());
  assert.equal(Object.prototype.hasOwnProperty.call(V.clothTypePresets, tricky3), false);
  assert.equal(presetSelect.options.length, 0);

  // autoApplyClothTypePreset safely ignores prototype property names
  V.clothTypeAutoApply = true;
  V.clothTypeLastPreset = 'toString';
  assert.doesNotThrow(() => setup.autoApplyClothTypePreset());
  V.clothTypeLastPreset = 'constructor';
  assert.doesNotThrow(() => setup.autoApplyClothTypePreset());
});
