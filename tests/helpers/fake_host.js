const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');

function hasOwn(obj, key) {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function readJson(relPath) {
  return JSON.parse(readText(relPath));
}

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...cls) {
      for (const c of cls) set.add(c);
    },
    remove(...cls) {
      for (const c of cls) set.delete(c);
    },
    contains(c) {
      return set.has(c);
    },
    toArray() {
      return [...set];
    },
  };
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName || 'div').toUpperCase();
    this.id = '';
    this.className = '';
    this.classList = createClassList();
    this.textContent = '';
    this.value = '';
    this.type = '';
    this.disabled = false;
    this.onclick = null;
    this.style = {};
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  set innerHTML(value) {
    if (value === '' || value === null || value === undefined) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
    }
  }
}

function findFirst(node, predicate) {
  if (!node) return null;
  if (predicate(node)) return node;
  for (const child of node.children || []) {
    const found = findFirst(child, predicate);
    if (found) return found;
  }
  return null;
}

function createStorage(initialEntries = {}) {
  const store = new Map(
    Object.entries(initialEntries).map(([k, v]) => [String(k), String(v)]),
  );
  return {
    get length() {
      return store.size;
    },
    getItem(key) {
      const k = String(key);
      return store.has(k) ? store.get(k) : null;
    },
    setItem(key, value) {
      store.set(String(key), String(value));
    },
    removeItem(key) {
      store.delete(String(key));
    },
    clear() {
      store.clear();
    },
    key(index) {
      return [...store.keys()][index] ?? null;
    },
  };
}

function createEventBus() {
  const listeners = new Map();

  function parseEvent(eventSpec) {
    const str = String(eventSpec || '');
    const dotIdx = str.indexOf('.');
    return {
      type: dotIdx >= 0 ? str.slice(0, dotIdx) : str,
      ns: dotIdx >= 0 ? str.slice(dotIdx + 1) : '',
    };
  }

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
    off(eventSpec) {
      const { type, ns } = parseEvent(eventSpec);
      for (const [evType, list] of listeners.entries()) {
        if (type && evType !== type) continue;
        listeners.set(
          evType,
          list.filter(entry => !(entry.target === target && (!ns || entry.ns === ns))),
        );
      }
      return this;
    },
    trigger(eventSpec) {
      const { type, ns } = parseEvent(eventSpec);
      const list = listeners.get(type) || [];
      const toRun = list.filter(entry => entry.target === target && (!ns || entry.ns === ns));
      listeners.set(
        type,
        list.filter(entry => !(entry.target === target && entry.once && (!ns || entry.ns === ns))),
      );
      for (const entry of toRun) {
        entry.handler({ type });
      }
      return this;
    },
  });

  return { jq, listeners };
}

/**
 * Create a lightweight reusable SugarCube 2 / DoL fake host VM context for Node tests.
 * Explicitly passing `undefined` for top-level globals (e.g. `{ V: undefined }`) omits
 * them from the VM sandbox so unready-host guards can be exercised directly.
 */
function createFakeHost(overrides = {}) {
  const logs = { log: [], warn: [], error: [] };
  const playedPassages = [];
  const wikified = [];
  const onLoadHandlers = [];
  const onSaveHandlers = [];

  let currentV = hasOwn(overrides, 'V')
    ? overrides.V
    : { passage: 'Bedroom', timeStamp: 36000 };
  let currentT = hasOwn(overrides, 'T') ? overrides.T : {};

  const body = new FakeElement('body');
  const defaultDocument = {
    body,
    createElement: tag => new FakeElement(tag),
    getElementById: id => findFirst(body, node => node.id === id),
  };
  const documentObj = hasOwn(overrides, 'document') ? overrides.document : defaultDocument;

  const { jq, listeners } = createEventBus();
  const jqFn = hasOwn(overrides, '$')
    ? overrides.$
    : hasOwn(overrides, 'jQuery')
      ? overrides.jQuery
      : jq;
  const jQueryFn = hasOwn(overrides, 'jQuery') ? overrides.jQuery : jqFn;

  const macros = new Map();
  if (overrides.macros instanceof Map) {
    for (const [name, def] of overrides.macros.entries()) macros.set(name, def);
  } else if (Array.isArray(overrides.macros)) {
    for (const [name, def] of overrides.macros) macros.set(name, def);
  } else if (overrides.macros && typeof overrides.macros === 'object') {
    for (const [name, def] of Object.entries(overrides.macros)) macros.set(name, def);
  }

  const defaultMacro = {
    get(name) {
      return macros.get(name);
    },
    has(name) {
      return macros.has(name);
    },
    add(names, def) {
      const list = Array.isArray(names) ? names : [names];
      for (const name of list) {
        macros.set(name, { name, ...def });
      }
    },
  };
  const MacroObj = hasOwn(overrides, 'Macro') ? overrides.Macro : defaultMacro;

  const defaultSetup = {};
  const setupObj = hasOwn(overrides, 'setup') ? overrides.setup : defaultSetup;

  const defaultState = {
    get passage() {
      return currentV && typeof currentV === 'object' ? currentV.passage : undefined;
    },
    get variables() {
      return currentV;
    },
    set variables(next) {
      currentV = next;
      if (hasOwn(sandbox, 'V')) sandbox.V = next;
    },
    get temporary() {
      return currentT;
    },
    set temporary(next) {
      currentT = next;
      if (hasOwn(sandbox, 'T')) sandbox.T = next;
    },
  };
  const StateObj = hasOwn(overrides, 'State') ? overrides.State : defaultState;

  const passages = new Set(overrides.passages || ['Bedroom', 'Orphanage', 'Pregnancy']);
  const StoryObj = hasOwn(overrides, 'Story')
    ? overrides.Story
    : {
        has: name => passages.has(name),
      };

  const EngineObj = hasOwn(overrides, 'Engine')
    ? overrides.Engine
    : {
        play(target) {
          playedPassages.push(target);
          if (overrides.cloneOnPlay && currentV && typeof currentV === 'object') {
            currentV = structuredClone(currentV);
            if (hasOwn(sandbox, 'V')) sandbox.V = currentV;
          }
          if (currentV && typeof currentV === 'object') {
            currentV.passage = target;
          }
        },
      };

  const WikifierObj = hasOwn(overrides, 'Wikifier')
    ? overrides.Wikifier
    : {
        wikifyEval(code) {
          wikified.push(code);
        },
      };

  const SaveObj = hasOwn(overrides, 'Save')
    ? overrides.Save
    : {
        onLoad: { add: fn => onLoadHandlers.push(fn) },
        onSave: { add: fn => onSaveHandlers.push(fn) },
      };

  const localStorageObj = hasOwn(overrides, 'localStorage')
    ? overrides.localStorage
    : createStorage(overrides.localStorageEntries || {});

  const defaultTime = {
    get hour() {
      const ts = Number(currentV?.timeStamp || 0);
      return Math.floor(ts / 3600) % 24;
    },
    get minute() {
      const ts = Number(currentV?.timeStamp || 0);
      return Math.floor((ts % 3600) / 60);
    },
    set(ts) {
      if (currentV && typeof currentV === 'object') {
        currentV.timeStamp = ts;
      }
    },
    setTime(hour, minute = 0) {
      this.set((hour * 3600) + (minute * 60));
    },
  };
  const TimeObj = hasOwn(overrides, 'Time') ? overrides.Time : defaultTime;

  const consoleObj = hasOwn(overrides, 'console')
    ? overrides.console
    : {
        log: (...args) => logs.log.push(args.map(String).join(' ')),
        warn: (...args) => logs.warn.push(args.map(String).join(' ')),
        error: (...args) => logs.error.push(args.map(String).join(' ')),
      };

  const sandbox = {
    console: consoleObj,
  };

  const optionalGlobals = [
    ['V', currentV],
    ['T', currentT],
    ['State', StateObj],
    ['setup', setupObj],
    ['Macro', MacroObj],
    ['Story', StoryObj],
    ['Engine', EngineObj],
    ['Wikifier', WikifierObj],
    ['Save', SaveObj],
    ['document', documentObj],
    ['$', jqFn],
    ['jQuery', jQueryFn],
    ['Time', TimeObj],
    ['localStorage', localStorageObj],
  ];

  for (const [key, value] of optionalGlobals) {
    if (!hasOwn(overrides, key) || overrides[key] !== undefined) {
      sandbox[key] = value;
    }
  }

  if (overrides.globals && typeof overrides.globals === 'object') {
    for (const [key, value] of Object.entries(overrides.globals)) {
      sandbox[key] = value;
    }
  }

  const context = vm.createContext(sandbox);
  context.window = context;
  context.globalThis = context;

  function runCode(code, filename = 'inline.js') {
    new vm.Script(code, { filename }).runInContext(context);
    return context;
  }

  function runScript(relPath) {
    return runCode(readText(relPath), relPath);
  }

  function trigger(eventSpec, target = documentObj) {
    if (typeof jqFn === 'function') {
      jqFn(target).trigger(eventSpec);
    }
  }

  function invokeMacro(name, args = [], extraCtx = {}) {
    const macro = MacroObj?.get?.(name);
    if (!macro || typeof macro.handler !== 'function') {
      throw new Error(`Macro "${name}" is not registered`);
    }
    const ctx = {
      name,
      args: Array.isArray(args) ? [...args] : args,
      output: new FakeElement('div'),
      ...extraCtx,
    };
    const result = macro.handler.call(ctx);
    return { result, args: ctx.args, ctx };
  }

  return {
    sandbox,
    context,
    get V() {
      return currentV;
    },
    get T() {
      return currentT;
    },
    State: StateObj,
    setup: setupObj,
    Macro: MacroObj,
    Story: StoryObj,
    Engine: EngineObj,
    Wikifier: WikifierObj,
    Save: SaveObj,
    document: documentObj,
    $: jqFn,
    jQuery: jQueryFn,
    Time: TimeObj,
    localStorage: localStorageObj,
    macros,
    listeners,
    logs,
    playedPassages,
    wikified,
    onLoadHandlers,
    onSaveHandlers,
    runCode,
    runScript,
    trigger,
    invokeMacro,
  };
}

module.exports = {
  ROOT,
  FakeElement,
  createStorage,
  createFakeHost,
  readText,
  readJson,
};
