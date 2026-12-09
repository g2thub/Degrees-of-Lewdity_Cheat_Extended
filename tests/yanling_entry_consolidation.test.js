const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createFakeHost, FakeElement, readText } = require('./helpers/fake_host.js');

function patchFakeEl(el) {
  el.dataset = el.dataset || {};
  el.click = () => el.onclick?.();
  el.append = (...items) => {
    for (const item of items) {
      if (item && typeof item === 'object') el.appendChild(item);
    }
  };
  return el;
}

function createSideBarHost(overrides = {}) {
  const renderedWidgets = [];
  const host = createFakeHost({
    V: overrides.V ?? {},
    globals: {
      Dialog: {
        setup() {},
        wiki() {},
        body: () => patchFakeEl(new FakeElement('div')),
        open() {},
        close() {},
      },
      requestAnimationFrame: cb => cb(),
      setTimeout: fn => { fn(); return 0; },
      Wikifier: function MockWikifier(_target, wiki) {
        renderedWidgets.push(wiki);
      },
      ...(overrides.globals || {}),
    },
  });
  const origCreate = host.document.createElement;
  host.document.createElement = tag => patchFakeEl(origCreate(tag));
  const settingsDiv = patchFakeEl(new FakeElement('div'));
  settingsDiv.id = 'CE_settingsDiv';
  host.document.body.appendChild(settingsDiv);
  return { host, renderedWidgets, settingsDiv };
}

/**
 * Faithful SugarCube 2 Twee widget evaluator for entry consolidation & XSS isolation tests.
 * - `<<checkbox>>` honors `autocheck` (defaults unchecked without it)
 * - `<<script>>` exposes `output` and never wikifies DOM `.textContent`
 * - Bare `$var`/`_var` and `<<print>>`/`<<=>>` re-wikify (catches raw wikify leaks)
 * - HTML `on*` event attributes execute & record into `xssTriggers`
 * - Unclosed HTML tags are recorded in `unclosedHtmlTags`
 */
function createWidgetHarness(options = {}) {
  const alerts = [];
  const xssTriggers = [];
  const unclosedHtmlTags = [];
  const wikiLinks = [];

  class Node {
    constructor(nodeType) {
      this.nodeType = nodeType;
      this.parentNode = null;
      this.childNodes = [];
    }
    get children() {
      return this.childNodes.filter(c => c.nodeType === 1);
    }
    appendChild(child) {
      if (child.nodeType === 11) {
        for (const grand of child.childNodes.slice()) this.appendChild(grand);
        return child;
      }
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    append(...items) {
      for (const item of items) {
        if (typeof item === 'string') this.appendChild(new TextNode(item));
        else if (item) this.appendChild(item);
      }
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    get textContent() {
      return this.childNodes.map(c => c.textContent).join('');
    }
    set textContent(val) {
      this.childNodes = [];
      if (val !== '' && val !== null && val !== undefined) {
        this.appendChild(new TextNode(String(val)));
      }
    }
  }

  class TextNode extends Node {
    constructor(data) {
      super(3);
      this.data = String(data);
    }
    get textContent() {
      return this.data;
    }
    set textContent(val) {
      this.data = String(val);
    }
  }

  class Element extends Node {
    constructor(tagName) {
      super(1);
      this.tagName = String(tagName).toLowerCase();
      this.attrs = new Map();
      this.style = {};
      this.dataset = {};
      this.checked = false;
      this._value = '';
      this._clickHandler = null;
      this._changeHandler = null;
    }
    get id() { return this.attrs.get('id') || ''; }
    set id(v) { this.setAttribute('id', v); }
    get className() { return this.attrs.get('class') || ''; }
    set className(v) { this.setAttribute('class', v); }
    get classList() {
      const getSet = () => new Set(this.className.split(/\s+/).filter(Boolean));
      return {
        contains: cls => getSet().has(cls),
        add: (...cls) => {
          const s = getSet();
          cls.forEach(c => s.add(c));
          this.className = [...s].join(' ');
        },
        remove: (...cls) => {
          const s = getSet();
          cls.forEach(c => s.delete(c));
          this.className = [...s].join(' ');
        },
      };
    }
    get value() { return this._value; }
    set value(v) {
      this._value = v === undefined || v === null ? '' : String(v);
      this.attrs.set('value', this._value);
    }
    getAttribute(name) {
      const k = String(name).toLowerCase();
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    setAttribute(name, val) {
      const k = String(name).toLowerCase();
      const str = String(val);
      this.attrs.set(k, str);
      if (k === 'value') this._value = str;
    }
    querySelectorAll(selector) {
      const results = [];
      const match = el => {
        if (selector.startsWith('#')) return el.id === selector.slice(1);
        if (selector.startsWith('.')) return el.classList.contains(selector.slice(1));
        const attrMatch = selector.match(/^([a-z0-9_-]+)\[([^=\]]+)="([^"]*)"\]$/i);
        if (attrMatch) {
          return el.tagName === attrMatch[1].toLowerCase() && el.getAttribute(attrMatch[2]) === attrMatch[3];
        }
        return el.tagName === selector.toLowerCase();
      };
      const walk = node => {
        for (const child of node.children) {
          if (match(child)) results.push(child);
          walk(child);
        }
      };
      walk(this);
      return results;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    click() {
      if (typeof this._clickHandler === 'function') return this._clickHandler();
      if (typeof this.onclick === 'function') return this.onclick();
      return undefined;
    }
    setChecked(val) {
      this.checked = Boolean(val);
      if (typeof this._changeHandler === 'function') this._changeHandler();
    }
  }

  class Fragment extends Node {
    constructor() { super(11); }
  }

  const rootDocEl = new Element('div');
  rootDocEl.id = 'document-root';
  const documentObj = {
    body: rootDocEl,
    createElement: tag => new Element(tag),
    createTextNode: text => new TextNode(text),
    createDocumentFragment: () => new Fragment(),
    getElementById: id => rootDocEl.querySelector('#' + id),
    querySelector: sel => rootDocEl.querySelector(sel),
    querySelectorAll: sel => rootDocEl.querySelectorAll(sel),
  };

  const stateVars = options.V || {};
  const tempVars = options.T || {};
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    alert: msg => alerts.push(String(msg)),
    confirm: () => true,
    Math, Number, String, Boolean, Array, Object, JSON, parseInt, parseFloat, isNaN, RegExp, Error, TypeError,
    document: documentObj,
    setup: options.setup || {},
    State: { variables: stateVars, temporary: tempVars },
    V: stateVars,
    T: tempVars,
    window: null,
    globalThis: null,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  if (options.globals) Object.assign(sandbox, options.globals);
  const vmCtx = vm.createContext(sandbox);

  const widgets = new Map();

  function twineToJs(expr) {
    let out = '';
    let i = 0;
    const s = String(expr);
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"' || ch === "'" || ch === '`') {
        const quote = ch;
        let j = i + 1;
        while (j < s.length) {
          if (s[j] === '\\') { j += 2; continue; }
          if (s[j] === quote) { j += 1; break; }
          j += 1;
        }
        out += s.slice(i, j);
        i = j;
        continue;
      }
      if ((ch === '$' || ch === '_') && (i === 0 || !/[A-Za-z0-9_$.]/.test(s[i - 1])) && /[A-Za-z]/.test(s[i + 1] || '')) {
        let j = i + 1;
        while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        out += (ch === '$' ? 'State.variables.' : 'State.temporary.') + s.slice(i + 1, j);
        i = j;
        continue;
      }
      if (/[A-Za-z]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$.]/.test(s[i - 1]))) {
        let j = i;
        while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        const word = s.slice(i, j);
        const opMap = { isnot: '!==', is: '===', not: '!', and: '&&', or: '||', gte: '>=', gt: '>', lte: '<=', lt: '<', to: '=' };
        if (Object.prototype.hasOwnProperty.call(opMap, word) && s[j] !== ':') {
          out += opMap[word];
          i = j;
          continue;
        }
        out += word;
        i = j;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  function evalTwine(expr) {
    return vm.runInContext(twineToJs(expr), vmCtx);
  }

  function evalScript(code, outputEl) {
    vmCtx.__ce_output = outputEl;
    try {
      return vm.runInContext(`(function(output){\n${code}\n})(__ce_output)`, vmCtx);
    } finally {
      delete vmCtx.__ce_output;
    }
  }

  function parseMacroArgs(argStr) {
    const args = [];
    let i = 0;
    const s = argStr.trim();
    while (i < s.length) {
      while (i < s.length && /\s/.test(s[i])) i++;
      if (i >= s.length) break;
      const ch = s[i];
      if (ch === '"' || ch === "'" || ch === '`') {
        const quote = ch;
        let j = i + 1;
        let val = '';
        while (j < s.length) {
          if (s[j] === '\\') { val += s[j + 1] || ''; j += 2; continue; }
          if (s[j] === quote) { j++; break; }
          val += s[j++];
        }
        args.push(quote === '`' ? { kind: 'expr', raw: val } : { kind: 'string', value: val });
        i = j;
      } else {
        let j = i;
        while (j < s.length && !/\s/.test(s[j])) j++;
        const tok = s.slice(i, j);
        if (tok === 'true') args.push({ kind: 'value', value: true });
        else if (tok === 'false') args.push({ kind: 'value', value: false });
        else if (tok === 'null') args.push({ kind: 'value', value: null });
        else if (tok === 'undefined') args.push({ kind: 'value', value: undefined });
        else if (/^-?\d+(?:\.\d+)?$/.test(tok)) args.push({ kind: 'value', value: Number(tok) });
        else if (/^[A-Za-z#][A-Za-z0-9_#-]*$/.test(tok) && !tok.includes('.')) {
          args.push({ kind: tok === 'autocheck' || tok === 'autoselect' ? 'keyword' : 'string', raw: tok, value: tok });
        } else args.push({ kind: 'expr', raw: tok });
        i = j;
      }
    }
    return args;
  }

  function resolveArg(arg) {
    if (!arg) return undefined;
    if (arg.kind === 'string' || arg.kind === 'value') return arg.value;
    return evalTwine(arg.raw);
  }

  function findMacroTagEnd(src, startAfterOpen) {
    let i = startAfterOpen;
    let quote = null;
    while (i < src.length) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') { quote = ch; i++; continue; }
      if (src.startsWith('>>', i)) return i;
      i++;
    }
    return -1;
  }

  function findMatchingCloseMacro(src, startIdx, name) {
    const openRe = new RegExp(`<<${name}(?:\\s|>|$)`);
    let depth = 1;
    let i = startIdx;
    while (i < src.length) {
      if (src.startsWith('<<', i)) {
        const end = findMacroTagEnd(src, i + 2);
        if (end < 0) break;
        const inner = src.slice(i + 2, end).trim();
        if (inner === `/${name}`) {
          depth--;
          if (depth === 0) return { contentEnd: i, tagEnd: end + 2 };
        } else if (openRe.test('<<' + inner + '>>') && !inner.startsWith('/')) {
          depth++;
        }
        i = end + 2;
      } else {
        i++;
      }
    }
    throw new Error(`Unclosed macro <<${name}>>`);
  }

  function splitIfBranches(src, startIdx) {
    let depth = 1;
    let i = startIdx;
    const branches = [];
    let curStart = startIdx;
    while (i < src.length) {
      if (src.startsWith('<<', i)) {
        const end = findMacroTagEnd(src, i + 2);
        if (end < 0) break;
        const inner = src.slice(i + 2, end).trim();
        if (/^if(?:\s|$)/.test(inner)) depth++;
        else if (inner === '/if') {
          depth--;
          if (depth === 0) {
            branches.push({ body: src.slice(curStart, i), tagEnd: end + 2 });
            return branches;
          }
        } else if (depth === 1 && (/^elseif(?:\s|$)/.test(inner) || inner === 'else')) {
          branches.push({ body: src.slice(curStart, i), nextClause: inner });
          curStart = end + 2;
        }
        i = end + 2;
      } else {
        i++;
      }
    }
    throw new Error('Unclosed <<if>> macro');
  }

  function parseHtmlAttributes(attrText) {
    const attrs = [];
    let i = 0;
    while (i < attrText.length) {
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      if (i >= attrText.length) break;
      const nameStart = i;
      while (i < attrText.length && !/[\s=/>]/.test(attrText[i])) i++;
      const name = attrText.slice(nameStart, i);
      if (!name) break;
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      if (attrText[i] !== '=') { attrs.push({ name, value: '' }); continue; }
      i++;
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      const ch = attrText[i];
      if (ch === '"' || ch === "'") {
        i++;
        const vStart = i;
        while (i < attrText.length && attrText[i] !== ch) i++;
        const val = attrText.slice(vStart, i);
        if (attrText[i] === ch) i++;
        attrs.push({ name, value: val });
      } else {
        const vStart = i;
        while (i < attrText.length && !/[\s>]/.test(attrText[i])) i++;
        attrs.push({ name, value: attrText.slice(vStart, i) });
      }
    }
    return attrs;
  }

  const VOID_TAGS = new Set(['br', 'hr', 'img', 'input']);

  function wikify(src, container, optionsArg = {}) {
    const clean = src.replace(/<!--[\s\S]*?-->/g, '');
    let i = 0;
    while (i < clean.length) {
      // Wiki link [[label|passage][setter]]
      if (clean.startsWith('[[', i)) {
        const linkMatch = clean.slice(i).match(/^\[\[([^\]|]+)(?:\|([^\]]+))?\](?:\[([^\]]*)\])?\]/);
        if (linkMatch) {
          i += linkMatch[0].length;
          const a = new Element('a');
          a.setAttribute('data-wikilink', 'true');
          a.textContent = linkMatch[1].trim();
          const setter = linkMatch[3] || '';
          a._clickHandler = () => { if (setter) evalTwine(setter); };
          wikiLinks.push({ label: linkMatch[1].trim(), target: linkMatch[2] || '' });
          container.appendChild(a);
          continue;
        }
      }
      if (clean.startsWith('<<', i)) {
        const end = findMacroTagEnd(clean, i + 2);
        if (end < 0) throw new Error('Unclosed << macro tag');
        const inner = clean.slice(i + 2, end).trim();
        i = end + 2;

        if (inner.startsWith('=')) {
          const val = evalTwine(inner.slice(1));
          if (val !== undefined && val !== null) wikify(String(val), container);
          continue;
        }
        const spIdx = inner.search(/\s/);
        const name = spIdx < 0 ? inner : inner.slice(0, spIdx);
        const argStr = spIdx < 0 ? '' : inner.slice(spIdx + 1).trim();

        if (name === 'set' || name === 'run') { evalTwine(argStr); continue; }
        if (name === 'print') {
          const val = evalTwine(argStr);
          if (val !== undefined && val !== null) wikify(String(val), container);
          continue;
        }
        if (name === 'script') {
          const close = findMatchingCloseMacro(clean, i, 'script');
          const code = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          evalScript(code, container);
          continue;
        }
        if (name === 'if') {
          const rawBranches = splitIfBranches(clean, i);
          i = rawBranches[rawBranches.length - 1].tagEnd;
          const clauses = [{ cond: argStr, body: rawBranches[0].body }];
          for (let b = 0; b < rawBranches.length - 1; b++) {
            const nc = rawBranches[b].nextClause;
            clauses.push({ cond: nc === 'else' ? null : nc.slice('elseif'.length).trim(), body: rawBranches[b + 1].body });
          }
          for (const cl of clauses) {
            if (cl.cond === null || evalTwine(cl.cond)) { wikify(cl.body, container); break; }
          }
          continue;
        }
        if (name === 'checkbox') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const uncheckedVal = resolveArg(args[1]);
          const checkedVal = resolveArg(args[2]);
          const hasAutocheck = args.slice(3).some(a => (a.raw || a.value) === 'autocheck');
          const input = new Element('input');
          input.setAttribute('type', 'checkbox');
          input.setAttribute('data-var', varPath);
          input.checked = hasAutocheck ? evalTwine(varPath) === checkedVal : false;
          input._changeHandler = () => {
            vmCtx.__ce_cb_val = input.checked ? checkedVal : uncheckedVal;
            evalTwine(`${varPath} to __ce_cb_val`);
          };
          container.appendChild(input);
          continue;
        }
        if (name === 'numberslider') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const initVal = resolveArg(args[1]);
          const input = new Element('input');
          input.setAttribute('type', 'range');
          input.setAttribute('data-var', varPath);
          input.value = String(initVal ?? '');
          container.appendChild(input);
          continue;
        }
        if (name === 'button' || name === 'link') {
          const args = parseMacroArgs(argStr);
          const label = String(resolveArg(args[0]) ?? '');
          const close = findMatchingCloseMacro(clean, i, name);
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const el = new Element(name === 'button' ? 'button' : 'a');
          el.textContent = label;
          const capturedArgs = vmCtx.State.temporary.args;
          el._clickHandler = () => {
            const prevArgs = vmCtx.State.temporary.args;
            vmCtx.State.temporary.args = capturedArgs;
            try { wikify(body, new Fragment()); } finally { vmCtx.State.temporary.args = prevArgs; }
          };
          container.appendChild(el);
          continue;
        }
        if (name === 'replace') {
          const args = parseMacroArgs(argStr);
          const sel = args[0].kind === 'string' ? args[0].value : args[0].raw;
          const close = findMatchingCloseMacro(clean, i, 'replace');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const target = rootDocEl.querySelector(sel) || container.querySelector?.(sel);
          if (target) {
            const frag = new Fragment();
            wikify(body, frag);
            target.childNodes = [];
            target.appendChild(frag);
          }
          continue;
        }
        if (options.hostMacros && options.hostMacros[name]) {
          const args = parseMacroArgs(argStr).map(resolveArg);
          options.hostMacros[name](args, container, vmCtx);
          continue;
        }
        if (widgets.has(name)) {
          const args = parseMacroArgs(argStr).map(resolveArg);
          const prevArgs = vmCtx.State.temporary.args;
          vmCtx.State.temporary.args = args;
          try { wikify(widgets.get(name), container); } finally { vmCtx.State.temporary.args = prevArgs; }
          continue;
        }
        throw new Error(`Unknown or disallowed macro <<${name}>>`);
      }

      if (clean[i] === '<') {
        if (clean.startsWith('</', i)) {
          const endGt = clean.indexOf('>', i + 2);
          if (endGt < 0) break;
          const closeTag = clean.slice(i + 2, endGt).trim().toLowerCase();
          if (optionsArg.expectedCloseTag && closeTag === optionsArg.expectedCloseTag) {
            return { closedAt: endGt + 1 };
          }
          i = endGt + 1;
          continue;
        }
        const tagStartMatch = clean.slice(i).match(/^<([A-Za-z][A-Za-z0-9-]*)(?=[\s/>])/);
        if (tagStartMatch) {
          const tagName = tagStartMatch[1].toLowerCase();
          let scan = i + 1 + tagStartMatch[1].length;
          let q = null;
          while (scan < clean.length) {
            const c = clean[scan];
            if (q) { if (c === q) q = null; scan++; continue; }
            if (c === '"' || c === "'") { q = c; scan++; continue; }
            if (c === '>') break;
            scan++;
          }
          if (scan < clean.length && clean[scan] === '>') {
            const attrText = clean.slice(i + 1 + tagStartMatch[1].length, scan);
            i = scan + 1;
            const el = new Element(tagName);
            for (const attr of parseHtmlAttributes(attrText)) {
              el.setAttribute(attr.name, attr.value);
              if (attr.name.toLowerCase().startsWith('on') && attr.name.toLowerCase() !== 'oninput') {
                xssTriggers.push({ tagName, attr: attr.name, code: attr.value });
                try { vm.runInContext(attr.value, vmCtx); } catch { /* ignore */ }
              }
            }
            container.appendChild(el);
            if (!VOID_TAGS.has(tagName) && !attrText.trim().endsWith('/')) {
              const innerRes = wikify(clean.slice(i), el, { expectedCloseTag: tagName });
              if (innerRes?.closedAt != null) i += innerRes.closedAt;
              else { unclosedHtmlTags.push(tagName); i = clean.length; }
            }
            continue;
          }
        }
      }

      if ((clean[i] === '$' || clean[i] === '_') && (i === 0 || !/[A-Za-z0-9_$.]/.test(clean[i - 1])) && /[A-Za-z]/.test(clean[i + 1] || '')) {
        let j = i + 1;
        while (j < clean.length) {
          if (/[A-Za-z0-9_]/.test(clean[j])) { j++; continue; }
          if (clean[j] === '.' && /[A-Za-z]/.test(clean[j + 1] || '')) { j++; continue; }
          if (clean[j] === '[') {
            const closeBr = clean.indexOf(']', j);
            if (closeBr > j) { j = closeBr + 1; continue; }
          }
          break;
        }
        const expr = clean.slice(i, j);
        i = j;
        const val = evalTwine(expr);
        if (val !== undefined && val !== null) wikify(String(val), container);
        continue;
      }

      let nextSpecial = clean.length;
      for (const idx of [clean.indexOf('[[', i + 1), clean.indexOf('<<', i + 1), clean.indexOf('<', i + 1), clean.indexOf('$', i + 1), clean.indexOf('_', i + 1)]) {
        if (idx >= 0 && idx < nextSpecial) nextSpecial = idx;
      }
      container.appendChild(new TextNode(clean.slice(i, nextSpecial)));
      i = nextSpecial;
    }
    return {};
  }

  function loadTwee(relPath) {
    const src = readText(relPath);
    const re = /<<widget\s+"([^"]+)">>([\s\S]*?)<<\/widget>>/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      widgets.set(m[1], m[2]);
    }
  }

  function renderWidget(name, args = [], hostId = 'CE_settingsDiv') {
    if (!widgets.has(name)) throw new Error(`Widget "${name}" not loaded`);
    let hostEl = rootDocEl.querySelector('#' + hostId);
    if (!hostEl) {
      hostEl = new Element('div');
      hostEl.id = hostId;
      rootDocEl.appendChild(hostEl);
    } else {
      hostEl.childNodes = [];
    }
    vmCtx.State.temporary.args = args;
    wikify(widgets.get(name), hostEl);
    return hostEl;
  }

  return {
    V: stateVars,
    T: tempVars,
    vmCtx,
    document: documentObj,
    root: rootDocEl,
    widgets,
    alerts,
    xssTriggers,
    unclosedHtmlTags,
    wikiLinks,
    loadTwee,
    renderWidget,
  };
}

test('Slice 1: CE_TabManager exposes a single "言灵" tab and splits out "特质与守护开关" without quickYanling', () => {
  const { host, renderedWidgets } = createSideBarHost({
    V: {
      CE_LastTab: 'quickYanling',
      CE_TabOrder: ['quickYanling', 'yanling', 'statControl'],
      CE_TabHidden: {},
      CE_TabFavorite: {},
    },
  });
  host.runScript('scripts/CE_sideBarIcon.js');

  const tabs = host.context.CE_TabManager.tabs;
  const yanlingTitledTabs = tabs.filter(t => /言[灵靈]/.test(t.title));
  assert.equal(yanlingTitledTabs.length, 1, 'menu must expose exactly one Yanling entry');
  assert.equal(yanlingTitledTabs[0].id, 'yanling');
  assert.equal(yanlingTitledTabs[0].title, '言灵');

  assert.equal(tabs.some(t => t.id === 'quickYanling'), false, 'quickYanling tab ID must be retired');
  assert.equal(tabs.some(t => t.title === '快速言靈' || t.title === '言靈集'), false, 'legacy split titles must not remain');

  const switchTab = tabs.find(t => t.id === 'traitGuardSwitches');
  assert.ok(switchTab, 'traitGuardSwitches tab must be registered');
  assert.equal(switchTab.title, '特质与守护开关');

  // Clicking both tabs renders the expected widgets
  renderedWidgets.length = 0;
  yanlingTitledTabs[0].onClick();
  assert.deepEqual(renderedWidgets, ['<<swich_yanling>>']);

  renderedWidgets.length = 0;
  switchTab.onClick();
  assert.deepEqual(renderedWidgets, ['<<CE_traitGuardSwitches>>']);

  // Legacy save with CE_LastTab = 'quickYanling' and CE_TabOrder containing 'quickYanling' restores cleanly
  const tabContainer = patchFakeEl(new FakeElement('div'));
  assert.doesNotThrow(() => {
    host.context.CE_TabManager.render(tabContainer);
    host.context.CE_TabManager.restore();
  });
  assert.ok(host.context.CE_TabManager._btnMap.yanling);
  assert.ok(host.context.CE_TabManager._btnMap.traitGuardSwitches);
  assert.equal(host.context.CE_TabManager._btnMap.quickYanling, undefined);
  assert.equal(host.V.CE_LastTab, 'yanling', 'stale quickYanling last-tab should fall back cleanly to first available tab');
});

test('Slice 2a: CE_traitGuardSwitches retains only the 5 permanent switches, preserves bidirectional statControl cross-link, and quick_yanling aliases cleanly', () => {
  const expectedVars = [
    '$CE_nectarKeeperEnabled',
    '$swich_extraStatusRestore',
    '$CE_VarHook_enable',
    '$CE_noAngelBanishLoss',
    '$CE_lockOxygenEnabled',
  ];

  const h = createWidgetHarness({
    V: {
      CE_nectarKeeperEnabled: true,
      swich_extraStatusRestore: false,
      CE_VarHook_enable: true,
      CE_noAngelBanishLoss: false,
      CE_lockOxygenEnabled: true,
    },
  });
  h.loadTwee('game/Widgets cheat_extended.twee');
  h.loadTwee('game/CE_statControl.twee');

  const panel = h.renderWidget('CE_traitGuardSwitches', [], 'CE_settingsDiv');
  assert.deepEqual(h.unclosedHtmlTags, [], 'CE_traitGuardSwitches must have balanced HTML tags');
  assert.equal(panel.querySelector('.dol-title')?.textContent.trim(), '特质与守护开关');

  // Exactly the 5 permanent switches with autocheck reflecting initial V state
  const checkboxes = panel.querySelectorAll('input[type="checkbox"]');
  assert.deepEqual(checkboxes.map(cb => cb.getAttribute('data-var')), expectedVars);
  assert.equal(checkboxes[0].checked, true);
  assert.equal(checkboxes[1].checked, false);
  assert.equal(checkboxes[2].checked, true);
  assert.equal(checkboxes[3].checked, false);
  assert.equal(checkboxes[4].checked, true);

  // Toggling checkboxes updates V.* cleanly
  checkboxes[0].setChecked(false);
  checkboxes[1].setChecked(true);
  checkboxes[3].setChecked(true);
  assert.equal(h.V.CE_nectarKeeperEnabled, false);
  assert.equal(h.V.swich_extraStatusRestore, true);
  assert.equal(h.V.CE_noAngelBanishLoss, true);

  // Descriptions and tooltips remain intact
  const text = panel.textContent;
  assert.equal(text.includes('蜜癮者/植物愛好者特質鎖定'), true);
  assert.equal(text.includes('啟用每日額外恢復'), true);
  assert.equal(text.includes('狀態變數hook'), true);
  assert.equal(text.includes('天使無限放逐'), true);
  assert.equal(text.includes('永不耗氧'), true);
  assert.equal(panel.querySelectorAll('mouse').length, 5, 'all 5 switch tooltips must remain intact');

  // Zero hardcoded quick-yanling links or <details> sections remain
  assert.equal(panel.querySelectorAll('details').length, 0, 'hardcoded quick-yanling <details> sections must be removed');
  assert.equal(h.wikiLinks.length, 0, 'hardcoded [[...|...]] quick-yanling links must be removed');
  for (const retiredLabel of ['一鍵執行各種言靈', '金贞操带', '状态全恢复', '长獠牙', '一键烘干衣服', '去除催眠暗示']) {
    assert.equal(text.includes(retiredLabel), false, `retired quick-yanling item "${retiredLabel}" must not appear`);
  }

  // Bidirectional cross-link: CE_traitGuardSwitches -> CE_statControlPanel -> CE_traitGuardSwitches
  const statLink = panel.querySelectorAll('a').find(a => a.textContent.trim() === '狀態控制');
  assert.ok(statLink, '狀態控制 cross-link must be preserved');
  statLink.click();
  assert.equal(panel.textContent.includes('角色屬性控制面板'), true, 'clicking 狀態控制 must render CE_statControlPanel');

  const hookLink = panel.querySelectorAll('a').find(a => a.textContent.trim() === '狀態變數hook');
  assert.ok(hookLink, 'CE_statControlPanel must link back to 狀態變數hook');
  hookLink.click();
  assert.equal(panel.querySelector('.dol-title')?.textContent.trim(), '特质与守护开关');
  assert.equal(panel.querySelectorAll('input[type="checkbox"]').length, 5);

  // Compatibility alias: <<quick_yanling>> delegates directly to <<CE_traitGuardSwitches>>
  const aliasPanel = h.renderWidget('quick_yanling', [], 'CE_settingsDiv');
  assert.equal(aliasPanel.querySelector('.dol-title')?.textContent.trim(), '特质与守护开关');
  assert.deepEqual(
    aliasPanel.querySelectorAll('input[type="checkbox"]').map(cb => cb.getAttribute('data-var')),
    expectedVars,
  );
  assert.equal(aliasPanel.querySelectorAll('details').length, 0);

  // CE_statControl.twee source points directly to <<CE_traitGuardSwitches>>
  const statControlSrc = readText('game/CE_statControl.twee');
  assert.equal(statControlSrc.includes('<<CE_traitGuardSwitches>>'), true);
  assert.equal(statControlSrc.includes('<<quick_yanling>>'), false);
});

test('Slice 2b: toggling the 5 switches in CE_traitGuardSwitches drives CE_nectarKeeper, CE_Time_Event, and CE_statControl with zero regression', () => {
  const registeredTimeEvents = new Map();
  const sharedV = {
    CE_nectarKeeperEnabled: false,
    swich_extraStatusRestore: false,
    CE_VarHook_enable: false,
    CE_noAngelBanishLoss: false,
    CE_lockOxygenEnabled: false,
    backgroundTraits: ['plantlover'],
    nectar_timer: 5,
    pain: 100,
    arousal: 0,
    tiredness: 0,
    stress: 200,
    trauma: 0,
    control: 500,
    drunk: 0,
    drugged: 0,
    hallucinogen: 0,
    angelBanish: 3,
    oxygen: 100,
  };

  const host = createFakeHost({
    V: sharedV,
    globals: {
      modUtils: {
        getMod: name => (name === 'maplebirch' ? { name: 'maplebirch', version: '5.6.7' } : undefined),
        getAnyModByNameNoAlias: name => (name === 'maplebirch' ? { name: 'maplebirch', version: '5.6.7' } : undefined),
        getLogger: () => ({ log() {}, warn() {}, error() {} }),
      },
      maplebirch: {
        dynamic: {
          regTimeEvent: (type, name, cfg) => registeredTimeEvents.set(`${type}:${name}`, cfg.action),
        },
      },
    },
  });
  host.runScript('scripts/CE_Time_Event.js');
  host.runScript('scripts/CE_nectarKeeper.js');
  host.runScript('scripts/CE_statControl.js');
  host.trigger(':passagestart');

  const liveV = host.V;
  const h = createWidgetHarness({ V: liveV });
  h.loadTwee('game/Widgets cheat_extended.twee');
  const panel = h.renderWidget('CE_traitGuardSwitches', [], 'CE_settingsDiv');
  const byVar = new Map(panel.querySelectorAll('input[type="checkbox"]').map(cb => [cb.getAttribute('data-var'), cb]));

  const nectarTick = registeredTimeEvents.get('onDay:CE_蜜飲者特質鎖定');
  const restoreTick = registeredTimeEvents.get('onDay:CE_額外狀態恢復');
  assert.equal(typeof nectarTick, 'function');
  assert.equal(typeof restoreTick, 'function');

  // Off by default -> no runtime mutation
  nectarTick();
  restoreTick();
  assert.equal(liveV.nectar_timer, 5);
  assert.equal(liveV.pain, 100);
  liveV.angelBanish -= 1;
  liveV.oxygen -= 10;
  assert.equal(liveV.angelBanish, 2);
  assert.equal(liveV.oxygen, 90);

  // Enable all 5 switches via the new CE_traitGuardSwitches widget
  byVar.get('$CE_nectarKeeperEnabled').setChecked(true);
  byVar.get('$swich_extraStatusRestore').setChecked(true);
  byVar.get('$CE_VarHook_enable').setChecked(true);
  byVar.get('$CE_noAngelBanishLoss').setChecked(true);
  byVar.get('$CE_lockOxygenEnabled').setChecked(true);

  nectarTick();
  assert.equal(liveV.nectar_timer, 6, 'nectar keeper must increment nectar_timer by +1 daily when enabled');

  restoreTick();
  assert.equal(liveV.pain, 50, 'extra status restore must reduce pain by 50%');
  assert.equal(liveV.stress, 170, 'extra status restore must reduce stress by 15%');
  assert.equal(liveV.control, 750, 'extra status restore must raise control halfway toward 1000');

  liveV.angelBanish -= 1;
  liveV.oxygen -= 25;
  assert.equal(liveV.angelBanish, 2, 'angelBanish must not decrease when VarHook + CE_noAngelBanishLoss enabled');
  assert.equal(liveV.oxygen, 90, 'oxygen must not decrease when VarHook + CE_lockOxygenEnabled enabled');

  // Disabling VarHook immediately restores normal decrement behavior
  byVar.get('$CE_VarHook_enable').setChecked(false);
  liveV.oxygen -= 10;
  assert.equal(liveV.oxygen, 80);
});

test('Slice 3a: swich_yanling renders unified main-panel mount #CE-yanling-panel-root, preserves $swich_yanling toggle, and delegates safely to CEYanlingUI', () => {
  // 1) Fallback mode (CEYanlingUI not yet loaded)
  const h = createWidgetHarness({
    V: {
      // swich_yanling intentionally undefined
      CE_Toggle: 1,
      CE_YL_leftui_enable: true,
    },
    hostMacros: {
      quick_swich: () => {},
      teleportation: () => {},
    },
  });
  h.loadTwee('game/CE_yanling.twee');
  h.loadTwee('game/CE_cheatExtendedMenu.twee');

  const stateBox = h.document.createElement('div');
  stateBox.id = 'CEstatebox';
  h.root.appendChild(stateBox);

  const panel = h.renderWidget('swich_yanling', [], 'CE_settingsDiv');
  assert.deepEqual(h.unclosedHtmlTags, []);
  assert.equal(h.V.swich_yanling, 0, '$swich_yanling must initialize to 0 when undefined');
  assert.equal(panel.querySelector('.dol-title')?.textContent.trim(), '言灵');

  const mountRoot = panel.querySelector('#CE-yanling-panel-root');
  assert.ok(mountRoot, 'swich_yanling must always mount #CE-yanling-panel-root');
  assert.equal(mountRoot.textContent.trim().length > 0, true, 'fallback mount must render controlled guidance text');

  // Legacy editing controls & $CE_YL_leftui_enable checkbox must be gone
  assert.equal(panel.querySelector('#cccheatarea'), null);
  assert.equal(panel.querySelector('#YL_list'), null);
  assert.equal(panel.querySelector('#fromIndexInput'), null);
  assert.equal(panel.querySelector('#toIndexInput'), null);
  assert.equal(panel.querySelector('input[data-var="$CE_YL_leftui_enable"]'), null);
  assert.equal(panel.querySelectorAll('textarea').length, 0);
  assert.equal(panel.querySelectorAll('select').length, 0);

  // Toggling $swich_yanling updates V.swich_yanling and refreshes #CEstatebox sidebar
  const toggleBtn = panel.querySelectorAll('button').find(b => b.textContent.includes('开关') || b.textContent.includes('開關'));
  assert.ok(toggleBtn, 'sidebar visibility toggle button must exist');
  toggleBtn.click();
  assert.equal(h.V.swich_yanling, 1);
  assert.ok(stateBox.querySelector('#CE-yanling-sidebar-root'), 'enabling $swich_yanling must mount sidebar light view in #CEstatebox');

  const toggleBtn2 = panel.querySelectorAll('button').find(b => b.textContent.includes('开关') || b.textContent.includes('開關'));
  toggleBtn2.click();
  assert.equal(h.V.swich_yanling, 0);
  assert.equal(stateBox.querySelector('#CE-yanling-sidebar-root'), null, 'disabling $swich_yanling must hide sidebar light view');

  // 2) Delegation mode (setup.CEYanlingUI.renderMainPanel loaded)
  const calls = [];
  const h2 = createWidgetHarness({
    V: { swich_yanling: 1 },
    setup: {
      CEYanlingUI: {
        renderMainPanel(container, hostWin) {
          calls.push({
            id: container.id,
            hasHostApis: Boolean(hostWin && hostWin.document === h2.document && hostWin.V === h2.V),
          });
          const marker = hostWin.document.createElement('div');
          marker.className = 'CE-yanling-mounted-ok';
          marker.textContent = '新版言灵工作台已挂载';
          container.appendChild(marker);
        },
      },
    },
  });
  h2.loadTwee('game/CE_yanling.twee');
  const panel2 = h2.renderWidget('swich_yanling', [], 'CE_settingsDiv');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].id, 'CE-yanling-panel-root');
  assert.equal(calls[0].hasHostApis, true);
  assert.equal(panel2.querySelector('.CE-yanling-mounted-ok')?.textContent, '新版言灵工作台已挂载');

  // 3) Error resilience + XSS isolation when renderMainPanel throws
  const h3 = createWidgetHarness({
    V: { swich_yanling: 1 },
    setup: {
      CEYanlingUI: {
        renderMainPanel() {
          throw new Error('<img src="x" onerror="globalThis.__errXss=true"><<run globalThis.__errPwn=true>>boom');
        },
      },
    },
  });
  h3.loadTwee('game/CE_yanling.twee');
  const panel3 = h3.renderWidget('swich_yanling', [], 'CE_settingsDiv');
  assert.equal(h3.xssTriggers.length, 0);
  assert.equal(h3.vmCtx.__errXss, undefined);
  assert.equal(h3.vmCtx.__errPwn, undefined);
  assert.equal(panel3.querySelectorAll('img').length, 0);
  assert.equal(panel3.querySelector('#CE-yanling-panel-root').textContent.includes('boom'), true);
});

test('Slice 3b: CE_UiLists and yanling_mini_ui render only controlled sidebar light-view mount and "管理言灵" button with no inline edit forms', () => {
  let iconClickedCount = 0;
  const sidebarCalls = [];
  const h = createWidgetHarness({
    V: {
      CE_Toggle: 1,
      swich_yanling: 1,
      CE_YL_leftui_enable: true,
      yanling_ui_hide: 0,
      CE_LastTab: 'statControl',
    },
    setup: {
      CEYanlingUI: {
        renderSidebar(container, hostWin) {
          sidebarCalls.push(container.id);
          const pill = hostWin.document.createElement('div');
          pill.className = 'CE-yanling-sidebar-pill';
          pill.textContent = '自动守护：运行中';
          container.appendChild(pill);
        },
      },
    },
    globals: {
      CEiconClicked() {
        iconClickedCount += 1;
      },
    },
    hostMacros: {
      quick_swich: () => {},
      teleportation: () => {},
    },
  });
  h.loadTwee('game/CE_yanling.twee');
  h.loadTwee('game/CE_cheatExtendedMenu.twee');

  const box = h.renderWidget('CE_UiLists', [], 'CEstatebox');
  assert.deepEqual(h.unclosedHtmlTags, []);
  assert.deepEqual(sidebarCalls, ['CE-yanling-sidebar-root']);
  assert.ok(box.querySelector('#CE-yanling-sidebar-root'));
  assert.equal(box.querySelector('.CE-yanling-sidebar-pill')?.textContent, '自动守护：运行中');

  // Strictly NO inline editing inputs, selects, textareas, or legacy reorder/hide buttons
  assert.equal(box.querySelectorAll('input').length, 0, 'sidebar must not contain code/name/index inputs');
  assert.equal(box.querySelectorAll('textarea').length, 0, 'sidebar must not contain textarea');
  assert.equal(box.querySelectorAll('select').length, 0, 'sidebar must not contain dropdown edit form');
  assert.equal(box.querySelector('#yanling_edit'), null);
  assert.equal(box.querySelector('#YLmove'), null);
  assert.equal(box.querySelector('#YL_list'), null);

  const buttons = box.querySelectorAll('button');
  assert.deepEqual(buttons.map(b => b.textContent.trim()), ['管理言灵']);

  // Clicking 管理言灵 sets V.CE_LastTab = 'yanling' and invokes window.CEiconClicked()
  buttons[0].click();
  assert.equal(h.V.CE_LastTab, 'yanling');
  assert.equal(iconClickedCount, 1);

  // Without CEiconClicked, clicking 管理言灵 still updates CE_LastTab safely without throwing
  h.V.CE_LastTab = 'other';
  delete h.vmCtx.CEiconClicked;
  assert.doesNotThrow(() => buttons[0].click());
  assert.equal(h.V.CE_LastTab, 'yanling');

  // When $swich_yanling is 0, yanling_mini_ui renders nothing
  h.V.swich_yanling = 0;
  const hiddenBox = h.renderWidget('CE_UiLists', [], 'CEstatebox');
  assert.equal(hiddenBox.querySelector('#CE-yanling-sidebar-root'), null);
  assert.equal(hiddenBox.querySelectorAll('button').length, 0);
});

test('Slice 3c: malicious legacy $cccheat payloads, malformed $cccheat_name, and unclosed tags never trigger raw wikify, XSS, or alerts', () => {
  const payloads = [
    '<<run globalThis.__yanlingPwned = true>>',
    '<img src="x" onerror="globalThis.__yanlingXss = true">',
    '<<if true>><div>unclosed-tag-and-macro',
    '<script>globalThis.__yanlingScript = true</script>',
  ];

  const h = createWidgetHarness({
    V: {
      CE_Toggle: 1,
      swich_yanling: 1,
      CE_YL_leftui_enable: true,
      yanling_ui_hide: 0,
      cccheat: payloads.slice(),
      // cccheat_name intentionally undefined to verify no legacy alert/crash
      cccheat_display: payloads[1],
      cccheat_name_display: payloads[0],
    },
    hostMacros: {
      quick_swich: () => {},
      teleportation: () => {},
    },
  });
  h.loadTwee('game/CE_yanling.twee');
  h.loadTwee('game/CE_cheatExtendedMenu.twee');

  const menuPanel = h.renderWidget('swich_yanling', [], 'CE_settingsDiv');
  const sidebarBox = h.renderWidget('CE_UiLists', [], 'CEstatebox');

  assert.equal(h.vmCtx.__yanlingPwned, undefined);
  assert.equal(h.vmCtx.__yanlingXss, undefined);
  assert.equal(h.vmCtx.__yanlingScript, undefined);
  assert.equal(h.xssTriggers.length, 0);
  assert.deepEqual(h.unclosedHtmlTags, []);
  assert.equal(h.alerts.length, 0, 'legacy $cccheat_name mismatch must not trigger intrusive alert popups');

  assert.ok(menuPanel.querySelector('#CE-yanling-panel-root'));
  assert.ok(sidebarBox.querySelector('#CE-yanling-sidebar-root'));
  assert.equal(menuPanel.querySelectorAll('img').length, 0);
  assert.equal(sidebarBox.querySelectorAll('img').length, 0);
  assert.equal(menuPanel.querySelectorAll('script').length, 0);
  assert.equal(sidebarBox.querySelectorAll('script').length, 0);

  // Static structure verification on retired legacy widgets & forms
  const yanlingSrc = readText('game/CE_yanling.twee');
  for (const retiredWidget of ['<<widget "yanling">>', '<<widget "yanling_unset">>', '<<widget "yanling_move">>', '<<widget "yanling_ui_hide">>']) {
    assert.equal(yanlingSrc.includes(retiredWidget), false, `${retiredWidget} must be removed from game/CE_yanling.twee`);
  }
  assert.equal(yanlingSrc.includes('$CE_YL_leftui_enable'), false);
  assert.equal(yanlingSrc.includes('$cccheat'), false, 'game/CE_yanling.twee must not interpolate or mutate legacy $cccheat directly');
  assert.equal(/innerHTML\s*=/.test(yanlingSrc), false, 'game/CE_yanling.twee must not assign innerHTML');

  const menuSrc = readText('game/CE_cheatExtendedMenu.twee');
  assert.equal(menuSrc.includes('$CE_YL_leftui_enable'), false);
  assert.equal(menuSrc.includes('<<yanling_ui_hide>>'), false);
  assert.equal(menuSrc.includes('<<yanling left>>'), false);
  assert.equal(menuSrc.includes('<<yanling_unset'), false);
  assert.equal(menuSrc.includes('<<yanling_move>>'), false);
});


