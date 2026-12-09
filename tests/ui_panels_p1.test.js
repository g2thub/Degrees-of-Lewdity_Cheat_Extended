const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

/**
 * Lightweight, faithful SugarCube 2 + DOM evaluator for P1 UI panel tests.
 * Preserves SugarCube semantics and detects UI defects:
 * - `<<checkbox>>` defaults unchecked without `autocheck`
 * - `<<listbox>>` defaults to option 0 without `autoselect`
 * - `<<numberslider>>` writes initial value on render (as SugarCube does)
 * - `<<button>>` discards direct output unless directed into DOM via `<<replace>>`
 * - Unclosed HTML tags are recorded in `unclosedHtmlTags`
 * - Bare `$var` / `_var` and `<<print>>` / `<<=>>` re-wikify into the active stream
 * - `<<script>>` provides `output`, and `document.createTextNode` / `.textContent` never wikify
 */
function createSugarCubeHarness(options = {}) {
  const alerts = [];
  const confirms = [];
  const logs = [];
  const xssTriggers = [];
  const unclosedHtmlTags = [];
  const enginePlays = [];

  class MiniNode {
    constructor(nodeType) {
      this.nodeType = nodeType;
      this.parentNode = null;
      this.childNodes = [];
    }
    get parentElement() {
      return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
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
        if (typeof item === 'string') this.appendChild(new MiniText(item));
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
        this.appendChild(new MiniText(String(val)));
      }
    }
    get innerHTML() {
      return this.textContent;
    }
    set innerHTML(val) {
      this.childNodes = [];
      if (val !== '' && val !== null && val !== undefined) {
        this.appendChild(new MiniText(String(val)));
      }
    }
  }

  class MiniText extends MiniNode {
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

  class MiniElement extends MiniNode {
    constructor(tagName) {
      super(1);
      this.tagName = String(tagName).toLowerCase();
      this.attrs = new Map();
      this.style = {};
      this.checked = false;
      this._value = '';
      this.selected = false;
      this._clickHandler = null;
      this._changeHandler = null;
      this._inputHandler = null;
    }
    get id() {
      return this.attrs.get('id') || '';
    }
    set id(v) {
      this.setAttribute('id', v);
    }
    get className() {
      return this.attrs.get('class') || '';
    }
    set className(v) {
      this.setAttribute('class', v);
    }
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
    get value() {
      if (this.tagName === 'select') {
        const opts = this.options;
        const sel = opts.find(o => o.selected) || opts[0];
        return sel ? sel.value : this._value;
      }
      return this._value;
    }
    set value(v) {
      this._value = v === undefined || v === null ? '' : String(v);
      this.attrs.set('value', this._value);
      if (this.tagName === 'select') {
        for (const opt of this.options) opt.selected = opt.value === this._value;
      }
    }
    get options() {
      if (this.tagName !== 'select') return [];
      return this.querySelectorAll('option');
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
    removeAttribute(name) {
      this.attrs.delete(String(name).toLowerCase());
    }
    querySelectorAll(selector) {
      const results = [];
      const tokens = String(selector).trim().split(/\s+/);
      const matchSingle = (el, sel) => {
        if (sel.startsWith('#')) return el.id === sel.slice(1);
        if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
        const multiAttrMatch = sel.match(/^([a-z0-9_-]*)((?:\[[^=\]]+=(?:"[^"]*"|'[^']*')\])+)$/i);
        if (multiAttrMatch) {
          const tag = multiAttrMatch[1];
          if (tag && el.tagName !== tag.toLowerCase()) return false;
          const attrRe = /\[([^=\]]+)=(?:"([^"]*)"|'([^']*)')\]/g;
          let am;
          while ((am = attrRe.exec(multiAttrMatch[2])) !== null) {
            const attrVal = am[2] !== undefined ? am[2] : am[3];
            if (el.getAttribute(am[1]) !== attrVal) return false;
          }
          return true;
        }
        return el.tagName === sel.toLowerCase();
      };
      const walkDesc = (node, sel, out) => {
        for (const child of node.children) {
          if (matchSingle(child, sel)) out.push(child);
          walkDesc(child, sel, out);
        }
      };
      let roots = [this];
      for (const tok of tokens) {
        const next = [];
        const seen = new Set();
        for (const r of roots) {
          const hits = [];
          walkDesc(r, tok, hits);
          for (const h of hits) {
            if (!seen.has(h)) {
              seen.add(h);
              next.push(h);
            }
          }
        }
        roots = next;
      }
      results.push(...roots);
      return results;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    click() {
      if (typeof this._clickHandler === 'function') return this._clickHandler();
      return undefined;
    }
    selectOption(val) {
      if (this.tagName !== 'select') throw new Error('selectOption only valid on select');
      for (const opt of this.options) {
        opt.selected = opt.rawValue === val || opt.value === String(val);
      }
      if (typeof this._changeHandler === 'function') this._changeHandler();
    }
    setTextValue(val) {
      this.value = val;
      if (typeof this._changeHandler === 'function') this._changeHandler();
    }
    setSliderValue(val) {
      this.value = String(val);
      if (typeof this._changeHandler === 'function') this._changeHandler();
    }
    setChecked(checked) {
      this.checked = Boolean(checked);
      if (typeof this._changeHandler === 'function') this._changeHandler();
    }
    triggerInput(val) {
      if (val !== undefined) this.value = val;
      if (typeof this._inputHandler === 'function') this._inputHandler();
    }
  }

  class MiniFragment extends MiniNode {
    constructor() {
      super(11);
    }
  }

  const rootDocEl = new MiniElement('div');
  rootDocEl.id = 'document-root';
  const documentObj = {
    body: rootDocEl,
    createElement: tag => new MiniElement(tag),
    createTextNode: text => new MiniText(text),
    createDocumentFragment: () => new MiniFragment(),
    getElementById: id => rootDocEl.querySelector('#' + id),
    querySelector: sel => rootDocEl.querySelector(sel),
    querySelectorAll: sel => rootDocEl.querySelectorAll(sel),
  };

  function makeJQuery() {
    const jq = function (selOrEl) {
      let els = [];
      if (typeof selOrEl === 'string') {
        els = rootDocEl.querySelectorAll(selOrEl);
      } else if (selOrEl && typeof selOrEl === 'object') {
        els = [selOrEl];
      }
      const wrapper = {
        length: els.length,
        0: els[0],
        val(v) {
          if (v === undefined) return els[0] ? els[0].value : undefined;
          for (const el of els) el.value = v;
          return wrapper;
        },
        addClass(cls) {
          for (const el of els) el.classList.add(...String(cls).split(/\s+/).filter(Boolean));
          return wrapper;
        },
        removeClass(cls) {
          for (const el of els) el.classList.remove(...String(cls).split(/\s+/).filter(Boolean));
          return wrapper;
        },
        attr(name, val) {
          if (val === undefined) return els[0] ? els[0].getAttribute(name) : undefined;
          for (const el of els) el.setAttribute(name, val);
          return wrapper;
        },
        parent() {
          const parents = els.map(e => e.parentNode).filter(Boolean);
          return jq(parents[0] || null);
        },
        wiki(markup) {
          for (const el of els) wikify(String(markup), el);
          return wrapper;
        },
      };
      return wrapper;
    };
    return jq;
  }

  const macroRegistry = new Map();
  if (options.hostMacros) {
    for (const [k, v] of Object.entries(options.hostMacros)) {
      macroRegistry.set(k, v);
    }
  }

  const sandbox = {
    console: {
      log: (...a) => logs.push(a.join(' ')),
      warn: (...a) => logs.push(a.join(' ')),
      error: (...a) => logs.push(a.join(' ')),
    },
    alert: msg => alerts.push(String(msg)),
    confirm: msg => {
      confirms.push(String(msg));
      return options.confirmResult !== undefined ? options.confirmResult : true;
    },
    random: (min, max) => {
      if (typeof options.randomFn === 'function') return options.randomFn(min, max);
      return Math.floor(Math.random() * (max - min + 1)) + min;
    },
    Math: Object.assign(Object.create(Math), {
      clamp: (val, min, max) => Math.min(Math.max(val, min), max),
    }),
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    RegExp,
    Error,
    TypeError,
    Promise,
    document: documentObj,
    setup: Object.assign({}, options.setup || {}),
    State: {
      variables: Object.assign({}, options.V || {}),
      temporary: Object.assign({}, options.T || {}),
    },
    Macro: {
      has: name => macroRegistry.has(name),
      get: name => macroRegistry.get(name),
      add: (name, def) => macroRegistry.set(name, def),
    },
    Engine: {
      play: target => {
        enginePlays.push(target);
        sandbox.State.variables.passage = target;
      },
    },
    Story: options.Story || {
      has: () => true,
      lookupWith: () => [],
    },
    T: null,
    V: null,
    window: null,
    globalThis: null,
    $: null,
    jQuery: null,
    Wikifier: null,
  };
  if ('C' in options) sandbox.C = options.C;
  if ('Time' in options) sandbox.Time = options.Time;
  sandbox.V = sandbox.State.variables;
  sandbox.T = sandbox.State.temporary;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.$ = makeJQuery();
  sandbox.jQuery = sandbox.$;
  sandbox.Wikifier = function (targetEl, markup) {
    if (targetEl) wikify(String(markup), targetEl);
  };
  sandbox.Wikifier.wikifyEval = function (markup) {
    const frag = new MiniFragment();
    wikify(String(markup), frag);
    return frag;
  };
  if (options.globals) Object.assign(sandbox, options.globals);

  const vmCtx = vm.createContext(sandbox);
  vm.runInContext(`
    if (!Array.prototype.deleteAt) {
      Object.defineProperty(Array.prototype, 'deleteAt', {
        value: function (...indices) {
          const sorted = [...new Set(indices)].sort((a, b) => b - a);
          const removed = [];
          for (const idx of sorted) {
            if (idx >= 0 && idx < this.length) removed.unshift(this.splice(idx, 1)[0]);
          }
          return removed;
        },
        configurable: true,
        writable: true,
      });
    }
    if (!Array.prototype.last) {
      Object.defineProperty(Array.prototype, 'last', {
        value: function () {
          return this[this.length - 1];
        },
        configurable: true,
        writable: true,
      });
    }
    if (!Array.prototype.pushUnique) {
      Object.defineProperty(Array.prototype, 'pushUnique', {
        value: function (...items) {
          for (const item of items) {
            if (!this.includes(item)) this.push(item);
          }
          return this.length;
        },
        configurable: true,
        writable: true,
      });
    }
  `, vmCtx);

  const widgets = new Map();

  function loadScript(relPath) {
    new vm.Script(readText(relPath), { filename: relPath }).runInContext(vmCtx);
  }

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
        const name = s.slice(i + 1, j);
        out += (ch === '$' ? 'State.variables.' : 'State.temporary.') + name;
        i = j;
        continue;
      }
      if (/[A-Za-z]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$.]/.test(s[i - 1]))) {
        let j = i;
        while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        const word = s.slice(i, j);
        const nextCh = s[j] || '';
        const opMap = {
          isnot: '!==',
          is: '===',
          not: '!',
          and: '&&',
          or: '||',
          gte: '>=',
          gt: '>',
          lte: '<=',
          lt: '<',
          neq: '!==',
          eq: '===',
          to: '=',
        };
        if (Object.prototype.hasOwnProperty.call(opMap, word) && nextCh !== ':') {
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
    const js = twineToJs(expr);
    const trimmed = js.trim();
    const code = trimmed.startsWith('{') ? `(${trimmed})` : js;
    return vm.runInContext(code, vmCtx);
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
      if (s.startsWith('[[', i)) {
        const closeIdx = s.indexOf(']]', i + 2);
        if (closeIdx >= 0) {
          args.push({ kind: 'wikilink', raw: s.slice(i, closeIdx + 2) });
          i = closeIdx + 2;
          continue;
        }
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        const quote = ch;
        let j = i + 1;
        let val = '';
        while (j < s.length) {
          if (s[j] === '\\') { val += s[j + 1] || ''; j += 2; continue; }
          if (s[j] === quote) { j++; break; }
          val += s[j++];
        }
        if (quote === '`') args.push({ kind: 'expr', raw: val });
        else args.push({ kind: 'string', value: val });
        i = j;
      } else if (ch === '{' || ch === '[' || ch === '(') {
        const start = i;
        const stack = [ch];
        let q = null;
        i++;
        while (i < s.length && stack.length > 0) {
          const c = s[i];
          if (q) {
            if (c === '\\') { i += 2; continue; }
            if (c === q) q = null;
            i++;
            continue;
          }
          if (c === '"' || c === "'" || c === '`') { q = c; i++; continue; }
          if (c === '{' || c === '[' || c === '(') stack.push(c);
          else if (c === '}' || c === ']' || c === ')') stack.pop();
          i++;
        }
        args.push({ kind: 'expr', raw: s.slice(start, i) });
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
          if (tok === 'autocheck' || tok === 'autoselect') args.push({ kind: 'keyword', raw: tok, value: tok });
          else args.push({ kind: 'string', value: tok });
        } else args.push({ kind: 'expr', raw: tok });
        i = j;
      }
    }
    return args;
  }

  function resolveArg(arg) {
    if (!arg) return undefined;
    if (arg.kind === 'string' || arg.kind === 'value') return arg.value;
    if (arg.kind === 'wikilink') {
      const m = arg.raw.match(/^\[\[(?:"([^"]*)"|([^|\]]+))\|([^\]]+)\]\]$/);
      if (m) return m[1] !== undefined ? m[1] : m[2];
      return arg.raw;
    }
    return evalTwine(arg.raw);
  }

  function stripComments(src) {
    return src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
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
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
        i++;
        continue;
      }
      if (src.startsWith('>>', i)) return i;
      i++;
    }
    return -1;
  }

  function findMatchingCloseMacro(src, startIdx, name) {
    const openRe = new RegExp(`<<${name}(?:\\s|>|$)`);
    const closeTag = `<</${name}>>`;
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
    throw new Error(`Unclosed macro <<${name}>> (missing ${closeTag})`);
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
        if (/^if(?:\s|$)/.test(inner)) {
          depth++;
        } else if (inner === '/if') {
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

  function splitSwitchBranches(src, startIdx) {
    let depth = 1;
    let i = startIdx;
    const cases = [];
    let curClause = null;
    let curStart = startIdx;
    while (i < src.length) {
      if (src.startsWith('<<', i)) {
        const end = findMacroTagEnd(src, i + 2);
        if (end < 0) break;
        const inner = src.slice(i + 2, end).trim();
        if (/^switch(?:\s|$)/.test(inner)) {
          depth++;
        } else if (inner === '/switch') {
          depth--;
          if (depth === 0) {
            if (curClause) cases.push({ clause: curClause, body: src.slice(curStart, i) });
            return { cases, tagEnd: end + 2 };
          }
        } else if (depth === 1 && (/^case(?:\s|$)/.test(inner) || inner === 'default')) {
          if (curClause) cases.push({ clause: curClause, body: src.slice(curStart, i) });
          curClause = inner;
          curStart = end + 2;
        }
        i = end + 2;
      } else {
        i++;
      }
    }
    throw new Error('Unclosed <<switch>> macro');
  }

  function parseHtmlAttributes(attrText) {
    const attrs = [];
    let i = 0;
    while (i < attrText.length) {
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      if (i >= attrText.length) break;
      let nameStart = i;
      while (i < attrText.length && !/[\s=/>]/.test(attrText[i])) i++;
      const name = attrText.slice(nameStart, i);
      if (!name) break;
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      if (attrText[i] !== '=') {
        attrs.push({ name, value: '', quoted: false });
        continue;
      }
      i++;
      while (i < attrText.length && /\s/.test(attrText[i])) i++;
      const ch = attrText[i];
      if (ch === '"' || ch === "'") {
        const quote = ch;
        i++;
        const vStart = i;
        while (i < attrText.length && attrText[i] !== quote) i++;
        const val = attrText.slice(vStart, i);
        if (attrText[i] === quote) i++;
        attrs.push({ name, value: val, quoted: true });
      } else {
        const vStart = i;
        while (i < attrText.length && !/[\s>]/.test(attrText[i])) i++;
        attrs.push({ name, value: attrText.slice(vStart, i), quoted: false });
      }
    }
    return attrs;
  }

  const VOID_TAGS = new Set(['br', 'hr', 'img', 'input']);

  function wikify(src, container, optionsArg = {}) {
    const clean = stripComments(src);
    let i = 0;
    while (i < clean.length) {
      // Wiki link [[label|passage][setter]] or [[label|passage]]
      if (clean.startsWith('[[', i)) {
        const closeWiki = clean.indexOf(']]', i + 2);
        if (closeWiki > i) {
          const innerWiki = clean.slice(i + 2, closeWiki);
          let mainPart = innerWiki;
          let setterPart = null;
          const midSplit = innerWiki.indexOf('][');
          if (midSplit >= 0) {
            mainPart = innerWiki.slice(0, midSplit);
            setterPart = innerWiki.slice(midSplit + 2);
          }
          const barIdx = mainPart.indexOf('|');
          const label = barIdx >= 0 ? mainPart.slice(0, barIdx) : mainPart;
          const target = barIdx >= 0 ? mainPart.slice(barIdx + 1) : mainPart;
          const el = new MiniElement('a');
          el.textContent = label;
          el.setAttribute('data-passage', target);
          el._clickHandler = () => {
            if (setterPart) {
              const stmts = [];
              let depth = 0;
              let q = null;
              let start = 0;
              for (let k = 0; k < setterPart.length; k++) {
                const ch = setterPart[k];
                if (q) {
                  if (ch === '\\') { k++; continue; }
                  if (ch === q) q = null;
                  continue;
                }
                if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
                if (ch === '(' || ch === '[' || ch === '{') depth++;
                else if (ch === ')' || ch === ']' || ch === '}') depth--;
                else if (ch === ',' && depth === 0) {
                  stmts.push(setterPart.slice(start, k));
                  start = k + 1;
                }
              }
              stmts.push(setterPart.slice(start));
              for (const stmt of stmts) {
                const trimmed = stmt.trim();
                if (trimmed) evalTwine(trimmed);
              }
            }
          };
          container.appendChild(el);
          i = closeWiki + 2;
          continue;
        }
      }

      // Macro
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

        if (name === 'break') return { breakHit: true };
        if (name === 'exit') return { exitHit: true };
        if (name === 'set' || name === 'run') {
          evalTwine(argStr);
          continue;
        }
        if (name === 'unset') {
          for (const varName of argStr.split(/[\s,]+/).filter(Boolean)) {
            if (varName.startsWith('$')) delete vmCtx.State.variables[varName.slice(1)];
            else if (varName.startsWith('_')) delete vmCtx.State.temporary[varName.slice(1)];
          }
          continue;
        }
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
        if (name === 'nobr') {
          const close = findMatchingCloseMacro(clean, i, 'nobr');
          const body = clean.slice(i, close.contentEnd).replace(/\r?\n/g, '');
          i = close.tagEnd;
          const res = wikify(body, container);
          if (res?.breakHit || res?.exitHit) return res;
          continue;
        }
        if (name === 'silently') {
          const close = findMatchingCloseMacro(clean, i, 'silently');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const sink = new MiniFragment();
          const res = wikify(body, sink);
          if (res?.breakHit || res?.exitHit) return res;
          continue;
        }
        if (name === 'if') {
          const rawBranches = splitIfBranches(clean, i);
          i = rawBranches[rawBranches.length - 1].tagEnd;
          const clauses = [{ cond: argStr, body: rawBranches[0].body }];
          for (let b = 0; b < rawBranches.length - 1; b++) {
            const nc = rawBranches[b].nextClause;
            if (nc === 'else') clauses.push({ cond: null, body: rawBranches[b + 1].body });
            else clauses.push({ cond: nc.slice('elseif'.length).trim(), body: rawBranches[b + 1].body });
          }
          for (const cl of clauses) {
            if (cl.cond === null || evalTwine(cl.cond)) {
              const res = wikify(cl.body, container);
              if (res?.breakHit || res?.exitHit) return res;
              break;
            }
          }
          continue;
        }
        if (name === 'switch') {
          const swVal = evalTwine(argStr);
          const { cases, tagEnd } = splitSwitchBranches(clean, i);
          i = tagEnd;
          for (const c of cases) {
            if (c.clause === 'default') {
              const res = wikify(c.body, container);
              if (res?.breakHit || res?.exitHit) return res;
              break;
            }
            const cArgs = parseMacroArgs(c.clause.slice(4)).map(resolveArg);
            if (cArgs.some(v => v === swVal)) {
              const res = wikify(c.body, container);
              if (res?.breakHit || res?.exitHit) return res;
              break;
            }
          }
          continue;
        }
        if (name === 'for') {
          const close = findMatchingCloseMacro(clean, i, 'for');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const rangeMatch = argStr.match(/^(?:(_[A-Za-z0-9_]+)\s*,\s*)?(_[A-Za-z0-9_]+)\s+range\s+([\s\S]+)$/);
          if (rangeMatch) {
            const keyVar = rangeMatch[1];
            const valVar = rangeMatch[2];
            const target = evalTwine(rangeMatch[3]);
            const entries = Array.isArray(target)
              ? target.map((v, idx) => [idx, v])
              : Object.entries(target || {});
            for (const [k, v] of entries) {
              if (keyVar) {
                vmCtx.State.temporary[keyVar.slice(1)] = k;
                vmCtx.State.temporary[valVar.slice(1)] = v;
              } else {
                vmCtx.State.temporary[valVar.slice(1)] = Array.isArray(target) ? v : k;
              }
              const res = wikify(body, container);
              if (res?.exitHit) return res;
              if (res?.breakHit) break;
            }
          } else {
            const parts = argStr.split(';');
            if (parts.length !== 3) throw new Error(`Unsupported <<for>> syntax: ${argStr}`);
            if (parts[0].trim()) evalTwine(parts[0]);
            let guard = 0;
            while (!parts[1].trim() || evalTwine(parts[1])) {
              if (++guard > 5000) throw new Error('Infinite <<for>> loop');
              const res = wikify(body, container);
              if (res?.exitHit) return res;
              if (res?.breakHit) break;
              if (parts[2].trim()) evalTwine(parts[2]);
            }
          }
          continue;
        }
        if (name === 'capture') {
          const close = findMatchingCloseMacro(clean, i, 'capture');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const names = argStr.split(/[\s,]+/).filter(Boolean).map(n => n.replace(/^_/, ''));
          const snapshot = {};
          for (const n of names) snapshot[n] = vmCtx.State.temporary[n];
          const res = wikify(body, container, { captureSnapshot: Object.assign({}, optionsArg.captureSnapshot, snapshot) });
          if (res?.breakHit || res?.exitHit) return res;
          continue;
        }
        if (name === 'checkbox') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const uncheckedVal = resolveArg(args[1]);
          const checkedVal = resolveArg(args[2]);
          const hasAutocheck = args.slice(3).some(a => (a.raw || a.value) === 'autocheck');
          const input = new MiniElement('input');
          input.setAttribute('type', 'checkbox');
          input.setAttribute('data-var', varPath);
          const current = evalTwine(varPath);
          input.checked = hasAutocheck ? current === checkedVal : false;
          if (!hasAutocheck) {
            vmCtx.__ce_cb_val = uncheckedVal;
            evalTwine(`${varPath} to __ce_cb_val`);
          }
          input._changeHandler = () => {
            vmCtx.__ce_cb_val = input.checked ? checkedVal : uncheckedVal;
            evalTwine(`${varPath} to __ce_cb_val`);
          };
          container.appendChild(input);
          continue;
        }
        if (name === 'listbox') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const hasAutoselect = args.slice(1).some(a => (a.raw || a.value) === 'autoselect');
          const close = findMatchingCloseMacro(clean, i, 'listbox');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const select = new MiniElement('select');
          select.setAttribute('data-var', varPath);
          const opts = [];
          let bIdx = 0;
          const cleanBody = stripComments(body);
          while (bIdx < cleanBody.length) {
            if (cleanBody.startsWith('<<', bIdx)) {
              const bEnd = findMacroTagEnd(cleanBody, bIdx + 2);
              if (bEnd < 0) break;
              const bInner = cleanBody.slice(bIdx + 2, bEnd).trim();
              bIdx = bEnd + 2;
              if (bInner.startsWith('option ')) {
                const oArgs = parseMacroArgs(bInner.slice(7));
                const label = String(resolveArg(oArgs[0]));
                const rawVal = oArgs.length > 1 ? resolveArg(oArgs[1]) : label;
                opts.push({ label, rawValue: rawVal });
              } else if (bInner.startsWith('optionsfrom ')) {
                const srcVal = evalTwine(bInner.slice(12));
                if (Array.isArray(srcVal)) {
                  for (const item of srcVal) opts.push({ label: String(item), rawValue: item });
                } else if (srcVal && typeof srcVal === 'object') {
                  for (const [k, v] of Object.entries(srcVal)) opts.push({ label: String(k), rawValue: v });
                }
              }
            } else {
              bIdx++;
            }
          }
          for (const optDef of opts) {
            const optEl = new MiniElement('option');
            optEl.rawValue = optDef.rawValue;
            optEl.setAttribute('value', String(optDef.rawValue));
            optEl.textContent = optDef.label;
            select.appendChild(optEl);
          }
          const current = evalTwine(varPath);
          let selectedOpt = null;
          if (hasAutoselect) {
            selectedOpt = select.options.find(o => o.rawValue === current);
            if (!selectedOpt && select.options.length > 0) selectedOpt = select.options[0];
          } else if (select.options.length > 0) {
            selectedOpt = select.options[0];
          }
          if (selectedOpt) {
            selectedOpt.selected = true;
            vmCtx.__ce_lb_val = selectedOpt.rawValue;
            evalTwine(`${varPath} to __ce_lb_val`);
          }
          select._changeHandler = () => {
            const sel = select.options.find(o => o.selected);
            if (sel) {
              vmCtx.__ce_lb_val = sel.rawValue;
              evalTwine(`${varPath} to __ce_lb_val`);
            }
          };
          container.appendChild(select);
          continue;
        }
        if (name === 'numberslider') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const initVal = resolveArg(args[1]);
          const minVal = resolveArg(args[2]);
          const maxVal = resolveArg(args[3]);
          const stepVal = resolveArg(args[4]);
          vmCtx.__ce_ns_val = initVal;
          evalTwine(`${varPath} to __ce_ns_val`);
          const input = new MiniElement('input');
          input.setAttribute('type', 'range');
          input.setAttribute('data-var', varPath);
          input.setAttribute('min', String(minVal));
          input.setAttribute('max', String(maxVal));
          input.setAttribute('step', String(stepVal));
          input.value = String(initVal);
          input._changeHandler = () => {
            vmCtx.__ce_ns_val = Number(input.value);
            evalTwine(`${varPath} to __ce_ns_val`);
          };
          container.appendChild(input);
          continue;
        }
        if (name === 'textbox') {
          const args = parseMacroArgs(argStr);
          const varPath = resolveArg(args[0]);
          const initVal = resolveArg(args[1]);
          vmCtx.__ce_tb_val = initVal ?? '';
          evalTwine(`${varPath} to __ce_tb_val`);
          const input = new MiniElement('input');
          input.setAttribute('type', 'text');
          input.setAttribute('data-var', varPath);
          input.value = initVal ?? '';
          input._changeHandler = () => {
            vmCtx.__ce_tb_val = input.value;
            evalTwine(`${varPath} to __ce_tb_val`);
          };
          container.appendChild(input);
          continue;
        }
        if (name === 'button' || name === 'link') {
          // SugarCube rejects macro names stuck directly to quotes like <<link"foo">>
          if (!argStr && inner.startsWith(name + '"')) {
            throw new Error(`Invalid macro syntax <<${inner}>> (missing space after macro name)`);
          }
          const args = parseMacroArgs(argStr);
          const label = String(resolveArg(args[0]) ?? '');
          const close = findMatchingCloseMacro(clean, i, name);
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const el = new MiniElement(name === 'button' ? 'button' : 'a');
          el.textContent = label;
          const cap = optionsArg.captureSnapshot ? { ...optionsArg.captureSnapshot } : {};
          const capturedArgs = vmCtx.State.temporary.args;
          el._clickHandler = () => {
            const prevArgs = vmCtx.State.temporary.args;
            vmCtx.State.temporary.args = capturedArgs;
            Object.assign(vmCtx.State.temporary, cap);
            try {
              const sink = new MiniFragment();
              wikify(body, sink);
            } finally {
              vmCtx.State.temporary.args = prevArgs;
            }
          };
          container.appendChild(el);
          continue;
        }
        if (name === 'replace') {
          const args = parseMacroArgs(argStr);
          const sel = resolveArg(args[0]);
          const close = findMatchingCloseMacro(clean, i, 'replace');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const targets = rootDocEl.querySelectorAll(sel);
          const resolvedTargets = targets.length ? targets : (container.querySelectorAll?.(sel) || []);
          for (const target of resolvedTargets) {
            const frag = new MiniFragment();
            wikify(body, frag);
            target.childNodes = [];
            target.appendChild(frag);
          }
          continue;
        }
        if (macroRegistry.has(name)) {
          const args = parseMacroArgs(argStr).map(resolveArg);
          const macroDef = macroRegistry.get(name);
          if (typeof macroDef === 'function') {
            macroDef(args, container, vmCtx);
          } else if (macroDef && typeof macroDef.handler === 'function') {
            macroDef.handler.call({ args, output: container });
          }
          continue;
        }
        if (widgets.has(name)) {
          const args = parseMacroArgs(argStr).map(resolveArg);
          const prevArgs = vmCtx.State.temporary.args;
          vmCtx.State.temporary.args = args;
          try {
            wikify(widgets.get(name), container);
          } finally {
            vmCtx.State.temporary.args = prevArgs;
          }
          continue;
        }
        throw new Error(`Unknown or disallowed macro <<${name}>>`);
      }

      // HTML tags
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
            if (q) {
              if (c === q) q = null;
              scan++;
              continue;
            }
            if (c === '"' || c === "'") { q = c; scan++; continue; }
            if (c === '>') break;
            scan++;
          }
          if (scan < clean.length && clean[scan] === '>') {
            const attrText = clean.slice(i + 1 + tagStartMatch[1].length, scan);
            i = scan + 1;
            const el = new MiniElement(tagName);
            for (const attr of parseHtmlAttributes(attrText)) {
              if (attr.name.startsWith('@')) {
                const realName = attr.name.slice(1);
                const val = evalTwine(attr.value);
                if (val !== undefined && val !== null) el.setAttribute(realName, val);
              } else {
                el.setAttribute(attr.name, attr.value);
                if (attr.name.toLowerCase() === 'oninput') {
                  el._inputHandler = () => {
                    vmCtx.__ce_this = el;
                    try { vm.runInContext(`(function(){ ${attr.value} }).call(__ce_this)`, vmCtx); }
                    finally { delete vmCtx.__ce_this; }
                  };
                } else if (attr.name.toLowerCase().startsWith('on')) {
                  xssTriggers.push({ tagName, attr: attr.name, code: attr.value });
                  try { vm.runInContext(attr.value, vmCtx); } catch { /* ignore */ }
                }
              }
            }
            container.appendChild(el);
            if (!VOID_TAGS.has(tagName) && !attrText.trim().endsWith('/')) {
              const innerRes = wikify(clean.slice(i), el, { expectedCloseTag: tagName, captureSnapshot: optionsArg.captureSnapshot });
              if (innerRes?.closedAt != null) {
                i += innerRes.closedAt;
              } else {
                unclosedHtmlTags.push(tagName);
                i = clean.length;
              }
            }
            continue;
          }
        }
      }

      // Bare $var / _var interpolation (re-wikifies!)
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

      // Plain text run
      let nextSpecial = clean.length;
      for (const idx of [clean.indexOf('<<', i + 1), clean.indexOf('<', i + 1), clean.indexOf('[[', i + 1), clean.indexOf('$', i + 1), clean.indexOf('_', i + 1)]) {
        if (idx >= 0 && idx < nextSpecial) nextSpecial = idx;
      }
      container.appendChild(new MiniText(clean.slice(i, nextSpecial)));
      i = nextSpecial;
    }
    return {};
  }

  function loadTwee(relPath) {
    const raw = readText(relPath);
    const widgetRe = /<<widget\s+"([^"]+)">>([\s\S]*?)<<\/widget>>/g;
    let m;
    while ((m = widgetRe.exec(raw)) !== null) {
      widgets.set(m[1], m[2]);
    }
  }

  function renderWidget(name, args = [], targetId = null) {
    const body = widgets.get(name);
    if (!body) throw new Error(`Widget not loaded: ${name}`);
    let hostEl = targetId ? documentObj.getElementById(targetId) : null;
    if (!hostEl) {
      hostEl = new MiniElement('div');
      if (targetId) hostEl.id = targetId;
      rootDocEl.appendChild(hostEl);
    } else {
      hostEl.childNodes = [];
    }
    const prevArgs = vmCtx.State.temporary.args;
    vmCtx.State.temporary.args = args;
    try {
      wikify(body, hostEl);
    } finally {
      vmCtx.State.temporary.args = prevArgs;
    }
    return hostEl;
  }

  return {
    document: documentObj,
    root: rootDocEl,
    V: vmCtx.State.variables,
    T: vmCtx.State.temporary,
    setup: vmCtx.setup,
    vmCtx,
    alerts,
    confirms,
    logs,
    xssTriggers,
    unclosedHtmlTags,
    enginePlays,
    loadScript,
    loadTwee,
    renderWidget,
  };
}

// =========================================================================
// Slice 1: game/CE_studyHard.twee
// =========================================================================
test('study_hard_mod handles undefined V.daily / school / attended / Time / skills without crashing', () => {
  for (const scenario of [
    { name: 'missing V.daily & Time', V: { CE_forceAttendSchool: 1, debug: 1 }, Time: undefined },
    { name: 'missing V.daily.school', V: { CE_forceAttendSchool: 1, daily: {} }, Time: { weekDay: 1 } },
    { name: 'missing V.daily.school.attended on Wednesday (housekeeping)', V: { CE_forceAttendSchool: 1, daily: { school: {} } }, Time: { weekDay: 3 } },
  ]) {
    const h = createSugarCubeHarness({
      V: scenario.V,
      Time: scenario.Time,
    });
    h.loadTwee('game/CE_studyHard.twee');

    const panel = h.renderWidget('study_hard_mod', [], 'CE_settingsDiv');
    const text = panel.textContent;
    assert.equal(text.includes('❌ 未到課'), true, `${scenario.name}: should display unattended status`);
    assert.equal(text.includes('NaN%'), false, `${scenario.name}: skill percent must not be NaN%`);
    assert.equal(text.includes('0%'), true, `${scenario.name}: missing skill should render 0%`);
    if (scenario.V.daily === undefined) {
      assert.equal(h.V.daily, undefined, 'browsing study_hard_mod must not fabricate V.daily');
    }
  }

  // Positive attended check
  const hPos = createSugarCubeHarness({
    V: {
      CE_forceAttendSchool: 1,
      daily: { school: { attended: { science: 1, maths: 1 } } },
      swimmingskill: 450,
    },
    Time: { weekDay: 2 },
  });
  hPos.loadTwee('game/CE_studyHard.twee');
  const posPanel = hPos.renderWidget('study_hard_mod', [], 'CE_settingsDiv');
  const rows = posPanel.querySelectorAll('tr');
  assert.equal(rows[1].textContent.includes('science') && rows[1].textContent.includes('✅ 已到課'), true);
  assert.equal(rows[2].textContent.includes('english') && rows[2].textContent.includes('❌ 未到課'), true);
  assert.equal(rows[5].textContent.includes('maths') && rows[5].textContent.includes('✅ 已到課'), true);
});

// =========================================================================
// Slice 2: game/CE_farmCheat.twee
// =========================================================================
test('CE_farmCheatPanel does not mutate vanilla variables on browse and guards missing C.npc.Alex.pregnancy', () => {
  // 1) Completely fresh save + missing C
  const h1 = createSugarCubeHarness({ V: {} });
  h1.loadTwee('game/CE_farmCheat.twee');
  const p1 = h1.renderWidget('CE_farmCheatPanel', [], 'CE_settingsDiv');
  assert.equal(p1.textContent.includes('未解锁'), true);
  assert.equal(h1.V.farm, undefined);
  assert.equal(h1.V.farm_work, undefined);
  assert.equal(h1.V.farm_stage, undefined);
  assert.equal(h1.V.alex_greenhouse, undefined);
  assert.equal(h1.V.wardrobes, undefined);
  assert.equal(h1.V.plots, undefined);

  // 2) Partial save + C.npc.Alex without pregnancy
  const h2 = createSugarCubeHarness({
    V: { farm: { wall: 2 }, farm_stage: 4 },
    C: { npc: { Alex: {} } },
  });
  h2.loadTwee('game/CE_farmCheat.twee');
  h2.renderWidget('CE_farmCheatPanel', [], 'CE_settingsDiv');
  assert.deepEqual(JSON.parse(JSON.stringify(h2.V.farm)), { wall: 2 });
  assert.equal(h2.V.farm_stage, 4);
  assert.equal(h2.V.farm_work, undefined);
  assert.equal(h2.V.alex_greenhouse, undefined);
});

test('CE_farmCheatPanel one-click upgrade builds complete wardrobes.alexFarm slots, preserves planted $plots.farm crops, and persists slider saves', () => {
  const plantedCrop = {
    plant: 'carrot',
    stage: 2,
    days: 3,
    water: 0,
    till: 0,
    bed: 'earth',
    quality: 1,
    size: 'small',
  };
  const existingShirt = { name: 't-shirt' };
  const h = createSugarCubeHarness({
    V: {
      plots: { farm: [plantedCrop] },
      wardrobes: { alexFarm: { upper: [existingShirt] } },
    },
    C: { npc: { Alex: {} } },
  });
  h.loadTwee('game/CE_farmCheat.twee');
  const panel = h.renderWidget('CE_farmCheatPanel', [], 'CE_settingsDiv');

  const upgradeBtn = panel.querySelectorAll('button').find(b => b.textContent === '一键完美升级农场');
  assert.ok(upgradeBtn);
  upgradeBtn.click();

  assert.equal(h.V.farm_stage, 12);
  assert.equal(h.V.farm.wall, 4);
  assert.equal(h.V.farm.beasts.pigs, 30);
  assert.equal(h.vmCtx.C.npc.Alex.pregnancy.nursery, true);

  // Full wardrobe structure with all 15 slot arrays and preserved items
  const expectedSlots = [
    'upper', 'lower', 'under_upper', 'under_lower', 'head', 'face', 'neck',
    'hands', 'legs', 'feet', 'over_upper', 'over_lower', 'over_head', 'handheld', 'genitals',
  ];
  assert.equal(h.V.wardrobes.alexFarm.unlocked, true);
  for (const slot of expectedSlots) {
    assert.equal(Array.isArray(h.V.wardrobes.alexFarm[slot]), true, `wardrobes.alexFarm.${slot} must be an array`);
  }
  assert.equal(h.V.wardrobes.alexFarm.upper.length, 1);
  assert.equal(h.V.wardrobes.alexFarm.upper[0].name, 't-shirt');

  // $plots.farm preserves existing planted crop at index 0 while upgrading soil & creating 9 plots total
  assert.equal(h.V.plots.farm.length, 9);
  assert.equal(h.V.plots.farm[0].plant, 'carrot');
  assert.equal(h.V.plots.farm[0].stage, 2);
  assert.equal(h.V.plots.farm[0].days, 3);
  assert.equal(h.V.plots.farm[0].water, 1);
  assert.equal(h.V.plots.farm[0].till, 1);
  assert.equal(h.V.plots.farm[0].quality, 4);
  assert.equal(h.V.plots.farm[0].size, 'large');
  assert.equal(h.V.plots.farm[1].plant, 'none');
  assert.equal(h.V.plots.farm[8].size, 'large');

  // Toggle nursery safely and save slider adjustment
  const nurseryBtn = panel.querySelectorAll('button').find(b => b.textContent === '切换育儿室解锁状态');
  assert.ok(nurseryBtn);
  nurseryBtn.click();
  assert.equal(h.vmCtx.C.npc.Alex.pregnancy.nursery, false);

  const wallSlider = panel.querySelectorAll('input[type="range"]').find(el => (el.getAttribute('data-var') || '').includes('wall'));
  assert.ok(wallSlider);
  wallSlider.setSliderValue(2);
  const saveBtn = panel.querySelectorAll('button').find(b => b.textContent === '保存并刷新面板');
  assert.ok(saveBtn);
  saveBtn.click();
  assert.equal(h.V.farm.wall, 2);

  // Build completion guards missing container.farm.upgrades
  h.V.farm.build = 'parasites 2';
  h.V.farm.build_timer = 4;
  h.V.container = { farm: {} };
  const finishBtn = panel.querySelectorAll('button').find(b => b.textContent === '立刻完成当前建造项目');
  finishBtn.click();
  assert.equal(h.V.container.farm.upgrades.luxury, 3);
  assert.equal(h.V.farm.build, 0);
  assert.equal(h.V.farm.build_finished.includes('parasites 2'), true);
});

// =========================================================================
// Slice 3: game/CE_Pregnancy.twee
// =========================================================================
test('CE_Pregnancy_creature handles failed impregnateParasite gracefully without crashing or mutating prior fetus', () => {
  const fertiliseCalls = [];
  // 1) Empty fetus after failed impregnateParasite
  {
    const h = createSugarCubeHarness({
      V: {
        pregnancyStats: {},
        sexStats: { vagina: { pregnancy: { motherStatus: 0, fetus: [] } } },
      },
      hostMacros: {
        impregnateParasite: () => {}, // simulates failure / no-op
        fertiliseParasites: args => fertiliseCalls.push(args[0]),
      },
    });
    h.loadTwee('game/CE_Pregnancy.twee');
    const panel = h.renderWidget('CE_Pregnancy', [], 'CE_settingsDiv');
    panel.querySelector('select[data-var="_CE_Pregnancy_type"]').selectOption('creature');
    panel.querySelectorAll('button').find(b => b.textContent === '確認').click();

    const creatureBtn = panel.querySelectorAll('button').find(b => b.textContent === '強制受孕');
    assert.ok(creatureBtn);
    assert.doesNotThrow(() => creatureBtn.click());
    assert.equal(fertiliseCalls.length, 0);
    const statusText = panel.querySelector('#CE_Pregnancy_text').textContent;
    assert.equal(statusText.includes('失敗') || statusText.includes('无法'), true);
  }

  // 2) Existing fetus when impregnateParasite fails at cap: must NOT overwrite existing fetus gender!
  {
    const existingFetus = { stats: { gender: 'male', growth: 12 } };
    const h = createSugarCubeHarness({
      V: {
        pregnancyStats: {},
        sexStats: { vagina: { pregnancy: { motherStatus: 1, fetus: [existingFetus] } } },
      },
      hostMacros: {
        impregnateParasite: () => {}, // cap hit, no new fetus added
        fertiliseParasites: args => fertiliseCalls.push(args[0]),
      },
    });
    h.loadTwee('game/CE_Pregnancy.twee');
    const panel = h.renderWidget('CE_Pregnancy', [], 'CE_settingsDiv');
    panel.querySelector('select[data-var="_CE_Pregnancy_type"]').selectOption('creature');
    panel.querySelectorAll('button').find(b => b.textContent === '確認').click();
    panel.querySelector('select[data-var="_pregGender"]').selectOption('Hermaphrodite');

    panel.querySelectorAll('button').find(b => b.textContent === '強制受孕').click();
    assert.equal(existingFetus.stats.gender, 'male');
    assert.equal(h.V.sexStats.vagina.pregnancy.motherStatus, 1);
    assert.equal(fertiliseCalls.length, 0);
  }

  // 3) Successful Hermaphrodite parasite impregnation updates newly added fetus
  {
    const h = createSugarCubeHarness({
      V: {
        pregnancyStats: {},
        sexStats: { vagina: { pregnancy: { motherStatus: 0, fetus: [] } } },
      },
      hostMacros: {
        impregnateParasite: (_args, _out, ctx) => {
          ctx.State.variables.sexStats.vagina.pregnancy.fetus.push({ stats: { growth: 9 } });
        },
        fertiliseParasites: args => fertiliseCalls.push(args[0]),
      },
    });
    h.loadTwee('game/CE_Pregnancy.twee');
    const panel = h.renderWidget('CE_Pregnancy', [], 'CE_settingsDiv');
    panel.querySelector('select[data-var="_CE_Pregnancy_type"]').selectOption('creature');
    panel.querySelectorAll('button').find(b => b.textContent === '確認').click();
    panel.querySelector('select[data-var="_pregGender"]').selectOption('Hermaphrodite');
    panel.querySelectorAll('button').find(b => b.textContent === '強制受孕').click();

    const added = h.V.sexStats.vagina.pregnancy.fetus[0];
    assert.equal(added.stats.gender, 'Hermaphrodite');
    assert.equal(added.stats.lastEgg, 3);
    assert.equal(h.V.sexStats.vagina.pregnancy.motherStatus, 2);
    assert.deepEqual(fertiliseCalls, ['vagina']);
  }
});

test('CE_Pregnancy_human escapes custom sperm source safely and all 3 listboxes use autoselect', () => {
  const payload = '<<run globalThis.__pregPwned = true>><img src="x" onerror="globalThis.__pregXss = true"><<if true>><div>xss';
  const h = createSugarCubeHarness({
    T: { CE_Pregnancy_type: 'creature', fatherKnown: false, pregAware: false },
    V: {
      passage: 'Bedroom',
      NPCName: [{ nam: 'Robin' }],
      settings: {
        incompletePregnancyEnabled: false,
        playerPregnancyHumanEnabled: false,
        playerPregnancyBeastEnabled: false,
        playerPregnancyEggLayingEnabled: false,
      },
      sexStats: { vagina: { menstruation: { currentDay: 1, stages: [0, 5, 10] } } },
    },
    hostMacros: {
      sceneInseminate: () => {},
      playerPregnancy: () => {},
    },
  });
  h.loadTwee('game/CE_Pregnancy.twee');

  const panel = h.renderWidget('CE_Pregnancy', [], 'CE_settingsDiv');
  assert.equal(panel.querySelector('select[data-var="_CE_Pregnancy_type"]').value, 'creature');
  panel.querySelector('select[data-var="_CE_Pregnancy_type"]').selectOption('human');
  panel.querySelectorAll('button').find(b => b.textContent === '確認').click();

  assert.equal(panel.querySelector('select[data-var="_fatherKnown"]').value, 'false');
  assert.equal(panel.querySelector('select[data-var="_pregAware"]').value, 'false');

  const textbox = panel.querySelector('input[data-var="_customSpermSource"]');
  assert.ok(textbox);
  textbox.setTextValue(payload);

  const addLink = panel.querySelectorAll('a').find(a => a.textContent === '添加');
  assert.ok(addLink);
  addLink.click();

  const statusEl = panel.querySelector('#CE_Pregnancy_text');
  assert.equal(h.vmCtx.__pregPwned, undefined);
  assert.equal(h.vmCtx.__pregXss, undefined);
  assert.equal(h.xssTriggers.length, 0);
  assert.equal(statusEl.querySelectorAll('img').length, 0);
  assert.equal(statusEl.textContent.includes(payload), true);

  panel.querySelectorAll('button').find(b => b.textContent === '添加精子').click();
  assert.equal(h.vmCtx.__pregPwned, undefined);
  assert.equal(h.xssTriggers.length, 0);
  assert.equal(statusEl.querySelectorAll('img').length, 0);
  assert.equal(statusEl.textContent.includes(payload), true);

  panel.querySelectorAll('button').find(b => b.textContent === '受孕').click();
  assert.equal(h.vmCtx.__pregPwned, undefined);
  assert.equal(h.xssTriggers.length, 0);
  assert.equal(statusEl.querySelectorAll('img').length, 0);
  assert.equal(statusEl.textContent.includes(payload), true);
});

// =========================================================================
// Slice 4: game/CE_fullMapTeleport.twee
// =========================================================================
test('CE_fullMapTeleportPanel autochecks dangerMode checkbox and refreshes #CE_fmt_list after async enableDangerMode resolves', async () => {
  // 1) Existing dangerMode=true is echoed in checkbox via autocheck
  {
    const h = createSugarCubeHarness({
      V: {
        CE_fullMapTeleport: {
          config: { dangerMode: true, dangerWarned: true, locale: 'zh-CN', debugExpanded: false },
          favorites: [],
          recent: [],
        },
      },
      Story: {
        has: () => true,
        lookupWith: () => [{ title: 'Bedroom', tags: [] }, { title: 'TestRoom', tags: [] }],
      },
    });
    h.loadScript('scripts/CE_hostLocationCatalog.js');
    h.loadScript('scripts/CE_locationLabelsZhCN.js');
    h.loadScript('scripts/CE_fullMapTeleport.js');
    h.loadTwee('game/CE_fullMapTeleport.twee');

    const panel = h.renderWidget('CE_fullMapTeleportPanel', [], 'CE_settingsDiv');
    const cb = panel.querySelector('input[type="checkbox"]');
    assert.ok(cb);
    assert.equal(cb.checked, true, 'dangerMode checkbox must echo saved true state');
    assert.equal(h.V.CE_fullMapTeleport.config.dangerMode, true);
  }

  // 2) Async enableDangerMode confirmation refreshes #CE_fmt_list after user confirms
  {
    let resolveConfirm;
    const h = createSugarCubeHarness({
      V: {
        CE_fullMapTeleport: {
          config: { dangerMode: false, dangerWarned: false, locale: 'zh-CN', debugExpanded: false },
          favorites: [],
          recent: [],
        },
      },
      Story: {
        has: () => true,
        lookupWith: () => [{ title: 'Bedroom', tags: [] }, { title: 'SecretPassage', tags: [] }],
      },
      globals: {
        modSweetAlert2Mod: {
          fire: () => new Promise(res => { resolveConfirm = res; }),
        },
      },
    });
    h.loadScript('scripts/CE_hostLocationCatalog.js');
    h.loadScript('scripts/CE_locationLabelsZhCN.js');
    h.loadScript('scripts/CE_fullMapTeleport.js');
    h.loadTwee('game/CE_fullMapTeleport.twee');

    const panel = h.renderWidget('CE_fullMapTeleportPanel', [], 'CE_settingsDiv');
    const cb = panel.querySelector('input[type="checkbox"]');
    cb.setChecked(true);
    const applyBtn = panel.querySelectorAll('button').find(b => b.textContent === '应用危险模式开关');
    assert.ok(applyBtn);

    applyBtn.click();
    assert.equal(typeof resolveConfirm, 'function', 'should await SweetAlert confirmation');
    assert.equal(panel.querySelector('#CE_fmt_list').textContent.includes('危险模式 · 全段落搜索结果'), false);

    resolveConfirm({ isConfirmed: true });
    await new Promise(r => setImmediate(r));

    assert.equal(h.V.CE_fullMapTeleport.config.dangerMode, true);
    assert.equal(h.V.CE_fullMapTeleport.config.dangerWarned, true);
    assert.equal(cb.checked, true);
    const listText = panel.querySelector('#CE_fmt_list').textContent;
    assert.equal(listText.includes('危险模式 · 全段落搜索结果'), true);
    assert.equal(listText.includes('SecretPassage'), true);
  }

  // 3) Async cancellation keeps dangerMode=false and syncs checkbox unchecked
  {
    let resolveConfirm;
    const h = createSugarCubeHarness({
      V: {
        CE_fullMapTeleport: {
          config: { dangerMode: false, dangerWarned: false, locale: 'zh-CN', debugExpanded: false },
          favorites: [],
          recent: [],
        },
      },
      globals: {
        modSweetAlert2Mod: {
          fire: () => new Promise(res => { resolveConfirm = res; }),
        },
      },
    });
    h.loadScript('scripts/CE_hostLocationCatalog.js');
    h.loadScript('scripts/CE_locationLabelsZhCN.js');
    h.loadScript('scripts/CE_fullMapTeleport.js');
    h.loadTwee('game/CE_fullMapTeleport.twee');

    const panel = h.renderWidget('CE_fullMapTeleportPanel', [], 'CE_settingsDiv');
    const cb = panel.querySelector('input[type="checkbox"]');
    cb.setChecked(true);
    panel.querySelectorAll('button').find(b => b.textContent === '应用危险模式开关').click();

    resolveConfirm({ isConfirmed: false });
    await new Promise(r => setImmediate(r));

    assert.equal(h.V.CE_fullMapTeleport.config.dangerMode, false);
    assert.equal(cb.checked, false);
    assert.equal(panel.querySelector('#CE_fmt_list').textContent.includes('危险模式 · 全段落搜索结果'), false);
  }
});

// =========================================================================
// Slice 5: game/CE_cheatExtendedMenu.twee
// =========================================================================
test('CE_Toggle initializes undefined $CE_Toggle to 0 and opens #CE_UiLists on the very first click', () => {
  const h = createSugarCubeHarness({
    V: {
      // CE_Toggle intentionally undefined on fresh save
    },
    hostMacros: {
      quick_swich: () => {},
      teleportation: () => {},
      yanling_mini_ui: () => {},
    },
  });
  h.loadTwee('game/CE_cheatExtendedMenu.twee');

  const rootBox = h.renderWidget('CEstatebox', [], 'sidebar-host');
  assert.equal(h.V.CE_Toggle, 0, '$CE_Toggle should initialize to 0 when undefined');
  assert.equal(rootBox.querySelector('#CE_UiLists'), null);

  const toggleBtn = rootBox.querySelector('#CE_Toggle').querySelector('button');
  assert.ok(toggleBtn);
  toggleBtn.click();
  assert.equal(h.V.CE_Toggle, 1, 'first click must set $CE_Toggle to 1');
  assert.ok(rootBox.querySelector('#CE_UiLists'), 'first click must render #CE_UiLists immediately');

  toggleBtn.click();
  assert.equal(h.V.CE_Toggle, 0);
  assert.equal(rootBox.querySelector('#CE_UiLists'), null);
});

// =========================================================================
// Slice 6: game/CE_tattoo_widget.twee (P1 tags, 100x pence, repeated clicks)
// =========================================================================
test('CE_tattoo closes HTML tags cleanly, converts pounds to pence (*100), and stays stable on repeated clicks', () => {
  const printMoneyCalls = [];
  const h = createSugarCubeHarness({
    setup: {
      bodywriting: {
        tattoo_CE0: { index: 1000 },
        tattoo_CE12: { index: 1012 },
      },
      bodywriting_namebyindex: { 1000: 'tattoo_CE0', 1012: 'tattoo_CE12' },
    },
    V: {
      skin: { forehead: {} },
    },
    hostMacros: {
      add_bodywriting: (args, _out, ctx) => {
        const [part, idx] = args;
        if (!ctx.State.variables.skin[part]) ctx.State.variables.skin[part] = {};
        ctx.State.variables.skin[part].index = idx;
      },
      breasts: () => {},
      genitals: () => {},
      printmoney: (args, out) => {
        printMoneyCalls.push(args[0]);
        out.append(`£${(args[0] / 100).toFixed(0)}`);
      },
    },
  });
  h.loadTwee('game/CE_tattoo_widget.twee');

  const panel = h.renderWidget('CE_tattoo', [], 'CE_settingsDiv');
  panel.querySelectorAll('a').find(a => a.textContent === '更新索引').click();
  assert.deepEqual(h.unclosedHtmlTags, [], '更新索引 fragment must have zero unclosed HTML tags');

  panel.querySelector('input[data-var="_CE_tattoo_text"]').setTextValue('魔術紋身');
  panel.querySelectorAll('a').find(a => a.textContent === '確認').click();
  assert.deepEqual(h.unclosedHtmlTags, [], '確認 fragment must have zero unclosed HTML tags');

  const degreeSlider = panel.querySelector('input[type="range"][data-var="_degree"]');
  assert.ok(degreeSlider);
  degreeSlider.setSliderValue(25);

  const applyBtn = panel.querySelectorAll('button').find(b => b.textContent === '產生魔術迴路');
  assert.ok(applyBtn);

  // First click: 25 pounds -> 2500 pence (NOT 25000!), and #result prints money
  applyBtn.click();
  assert.equal(h.V.skin.forehead.degree, 2500);
  assert.deepEqual(printMoneyCalls, [2500]);
  assert.equal(panel.querySelector('#result').textContent.includes('賣淫價格為'), true);
  assert.equal(panel.querySelector('#result').textContent.includes('£25'), true);

  // Second click without touching slider: must stay 2500 pence (NOT reset to 0!)
  applyBtn.click();
  assert.equal(h.V.skin.forehead.degree, 2500);
  assert.deepEqual(printMoneyCalls, [2500, 2500]);
});

// =========================================================================
// Slice 7: game/CE_teleportation.twee (CE_specialHomes)
// =========================================================================
test('CE_specialHomes uses full 0..2000 DoL $tiredness range and renders visible button feedback', () => {
  // 1) Lake Ruin Prison with high tiredness (1200) and custom C.tiredness.max=2000
  {
    const h = createSugarCubeHarness({
      C: { tiredness: { max: 2000 } },
      V: { passage: 'Lake Ruin Prison', tiredness: 1200, stress: 50, pain: 20, arousal: 0, arousalmax: 10000 },
    });
    h.loadTwee('game/CE_teleportation.twee');
    const panel = h.renderWidget('CE_specialHomes', [], 'CE_settingsDiv');

    panel.querySelectorAll('button').find(b => b.textContent === '在这里休息').click();
    assert.equal(h.V.tiredness, 1180);
    assert.equal(panel.textContent.includes('你在自己的特殊住所里休息了一会儿。'), true);

    panel.querySelectorAll('button').find(b => b.textContent === '让粉雾贴近身体').click();
    assert.equal(h.V.tiredness, 1181, 'high tiredness must increment to 1181 instead of clamping to 100');
    assert.equal(panel.textContent.includes('粉雾在皮肤上留下短暂的麻痒感。'), true);
  }

  // 2) Tentacle Plains with tiredness=1999 and missing C (fallback max 2000)
  {
    const h = createSugarCubeHarness({
      V: { passage: 'Tentacle Plains', tiredness: 1999, arousal: 0, arousalmax: 10000 },
    });
    h.loadTwee('game/CE_teleportation.twee');
    const panel = h.renderWidget('CE_specialHomes', [], 'CE_settingsDiv');

    const podBtn = panel.querySelectorAll('button').find(b => b.textContent === '让豌豆荚包裹你');
    podBtn.click();
    assert.equal(h.V.tiredness, 2000);
    assert.equal(panel.textContent.includes('柔软的触手把你托在半空，片刻后才松开。'), true);

    podBtn.click();
    assert.equal(h.V.tiredness, 2000, 'tiredness must clamp at 2000');
  }
});

// =========================================================================
// Slice 8: game/CE_getAllCothes.twee
// =========================================================================
test('CE_getAllClothes parses 一鍵脫光光 link cleanly and aligns color selection with 指定添加', () => {
  const sent = [];
  const h = createSugarCubeHarness({
    setup: {
      clothes: {
        upper: [
          { name: 'naked', cn_name_cap: '赤裸' },
          { name: 't-shirt', name_cap: 'T-shirt' },
        ],
        face: [], feet: [], hands: [], head: [], legs: [], lower: [], neck: [],
        over_head: [], over_lower: [], over_upper: [], under_lower: [], under_upper: [],
        handheld: [], genitals: [],
      },
    },
    V: { passage: 'Bedroom' },
    randomFn: () => 2, // deterministic color index 2 -> "brown"
    hostMacros: {
      generalSend: args => sent.push(args),
    },
  });
  h.loadTwee('game/CE_getAllCothes.twee');

  const panel = h.renderWidget('CE_getAllClothes', [], 'CE_settingsDiv');

  // 1) 一鍵脫光光 link parses and expands warning without stray ">>" or ">"
  const undressLink = panel.querySelector('#undress_ALL').querySelector('a');
  assert.ok(undressLink, '<<link "一鍵脫光光">> must parse into an <a> link');
  undressLink.click();
  assert.equal(panel.querySelector('#undress_ALL').textContent.includes('>警告'), false);
  assert.equal(panel.querySelector('#undress_ALL').textContent.includes('警告'), true);

  // 2) Select specific colors without clicking "選擇", then submit "指定添加"
  panel.querySelector('select[data-var="_clothes_type"]').selectOption('upper');
  panel.querySelectorAll('a').find(a => a.textContent === '確認選擇').click();
  panel.querySelector('select[data-var="_clothes_name_list"]').selectOption('T-shirt');
  panel.querySelector('select[data-var="_clothes_coloraction_list"]').selectOption('red');
  panel.querySelector('select[data-var="_clothes_accessorycolouraction_list"]').selectOption('blue');
  panel.querySelectorAll('button').find(b => b.textContent === '指定添加').click();
  assert.deepEqual(sent.at(-1), ['wardrobe', 'upper', 1, 'red', 'blue']);

  // 3) Re-confirm with "none", click "選擇" (gets random color "brown"), then submit "指定添加"
  // Even if RNG changes after "選擇", "指定添加" must use the displayed chosen color!
  let rngIdx = 3; // "green"
  h.vmCtx.random = () => rngIdx;
  panel.querySelectorAll('a').find(a => a.textContent === '確認選擇').click();
  panel.querySelector('select[data-var="_clothes_name_list"]').selectOption('T-shirt');
  panel.querySelector('#clothes_color').querySelector('a').click();
  const colorDisplay = panel.querySelector('#clothes_color').textContent;
  assert.equal(colorDisplay.includes('green'), true);

  rngIdx = 6; // change subsequent RNG to "red"
  panel.querySelectorAll('button').find(b => b.textContent === '指定添加').click();
  assert.deepEqual(sent.at(-1), ['wardrobe', 'upper', 1, 'green', 'green']);
});

test('CE_getAllClothes_new aligns "選擇" preview colors with "指定添加" and escapes keyword/name output', () => {
  const sent = [];
  let rngIdx = 4; // "pink"
  const xssName = '<<run globalThis.__clothPwned = true>><img src="x" onerror="globalThis.__clothXss = true">Shirt';
  const h = createSugarCubeHarness({
    setup: {
      colours: {
        clothes: [
          { variable: 'black' }, { variable: 'blue' }, { variable: 'brown' },
          { variable: 'green' }, { variable: 'pink' }, { variable: 'purple' },
          { variable: 'red' }, { variable: 'tangerine' }, { variable: 'teal' },
        ],
      },
      clothes: {
        upper: [
          { name: 'naked', name_cap: 'Naked' },
          { name: 't-shirt', name_cap: 'T-shirt' },
          { name: 'xss', name_cap: xssName },
        ],
        face: [], feet: [], hands: [], head: [], legs: [], lower: [], neck: [],
        over_head: [], over_lower: [], over_upper: [], under_lower: [], under_upper: [],
        handheld: [], genitals: [],
      },
    },
    randomFn: () => rngIdx,
    hostMacros: {
      generalSend: args => sent.push(args),
    },
  });
  h.loadScript('scripts/CE_addAllClothes.js');
  h.loadTwee('game/CE_getAllCothes.twee');

  const panel = h.renderWidget('CE_getAllClothes_new', [], 'CE_settingsDiv');
  panel.querySelector('select[data-var="_clothes_type"]').selectOption('upper');
  panel.querySelectorAll('a').find(a => a.textContent === '確認選擇').click();

  // 1) Click "選擇" with "none" selected -> locks "pink" / "pink"
  panel.querySelector('#clothes_color').querySelector('a').click();
  assert.equal(panel.querySelector('#clothes_color').textContent.includes('pink'), true);

  // Change RNG to "teal" before clicking "指定添加": must submit "pink", NOT re-roll "teal"
  rngIdx = 8;
  panel.querySelector('select[data-var="_clothes_name_list"]').selectOption(xssName);
  panel.querySelectorAll('button').find(b => b.textContent === '指定添加').click();
  assert.deepEqual(sent.at(-1), ['wardrobe', 'upper', 2, 'pink', 'pink']);
  assert.equal(h.vmCtx.__clothPwned, undefined);
  assert.equal(h.vmCtx.__clothXss, undefined);
  assert.equal(h.xssTriggers.length, 0);
  assert.equal(panel.querySelector('#result').textContent.includes(xssName), true);

  // 2) Re-clicking "確認選擇" resets prior confirmation so selecting "blue"/"red" submits "blue"/"red"
  panel.querySelectorAll('a').find(a => a.textContent === '確認選擇').click();
  panel.querySelector('select[data-var="_clothes_name_list"]').selectOption('T-shirt');
  panel.querySelector('select[data-var="_clothes_coloraction_list"]').selectOption('blue');
  panel.querySelector('select[data-var="_clothes_accessorycolouraction_list"]').selectOption('red');
  panel.querySelectorAll('button').find(b => b.textContent === '指定添加').click();
  assert.deepEqual(sent.at(-1), ['wardrobe', 'upper', 1, 'blue', 'red']);
});

// =========================================================================
// Slice 9: game/CE_milk_mod.twee
// =========================================================================
test('milk_released_setting preserves $milk_releasedFIX_MIN/MAX across off->on toggle and guards undefined milk/semen clamps', () => {
  const h = createSugarCubeHarness({
    V: {
      // leave milk_max/volume/amount/MIN/MAX initially undefined
    },
    hostMacros: {
      numberStepper: () => {},
    },
    globals: {
      calculateSemenReleased: () => 100,
    },
  });
  h.loadTwee('game/CE_milk_mod.twee');

  const panel = h.renderWidget('milk_released_setting', [], 'CE_settingsDiv');
  assert.equal(Number.isNaN(h.V.milk_max), false);
  assert.equal(h.V.milk_max, 3000);
  assert.equal(h.V.milk_volume, 0);
  assert.equal(h.V.milk_amount, 0);
  assert.equal(h.V.milk_releasedFIX_MIN, 0);
  assert.equal(h.V.milk_releasedFIX_MAX, 0);

  // Turn ON milk mode
  panel.querySelectorAll('button').find(b => b.textContent === '大量擠🥛模式').click();
  assert.equal(h.V.milk_releasedswich, 1);

  // Configure MIN=500, MAX=2000 and click 設定
  panel.querySelector('input[data-var="$milk_releasedFIX_MIN"]').setSliderValue(500);
  panel.querySelector('input[data-var="$milk_releasedFIX_MAX"]').setSliderValue(2000);
  panel.querySelectorAll('a').find(a => a.textContent === '設定').click();
  assert.equal(h.V.milk_releasedFIX >= 500 && h.V.milk_releasedFIX <= 2000, true);

  // Turn OFF milk mode -> $milk_releasedFIX becomes 0, MIN/MAX must be preserved!
  panel.querySelectorAll('button').find(b => b.textContent === '大量擠🥛模式').click();
  assert.equal(h.V.milk_releasedswich, 0);
  assert.equal(h.V.milk_releasedFIX, 0);
  assert.equal(h.V.milk_releasedFIX_MIN, 500);
  assert.equal(h.V.milk_releasedFIX_MAX, 2000);

  // Click 設定 while OFF -> MIN/MAX must still stay 500 / 2000!
  panel.querySelectorAll('a').find(a => a.textContent === '設定').click();
  assert.equal(h.V.milk_releasedFIX_MIN, 500);
  assert.equal(h.V.milk_releasedFIX_MAX, 2000);

  // Turn back ON -> MIN/MAX remain 500 / 2000 and FIX is within [500, 2000]
  panel.querySelectorAll('button').find(b => b.textContent === '大量擠🥛模式').click();
  assert.equal(h.V.milk_releasedswich, 1);
  assert.equal(h.V.milk_releasedFIX_MIN, 500);
  assert.equal(h.V.milk_releasedFIX_MAX, 2000);
  assert.equal(h.V.milk_releasedFIX >= 500 && h.V.milk_releasedFIX <= 2000, true);

  // Also check semen_released_setting avoids NaN when semen_* start undefined
  h.renderWidget('semen_released_setting', [], 'CE_settingsDiv');
  assert.equal(Number.isNaN(h.V.semen_max), false);
  assert.equal(h.V.semen_max, 3000);
  assert.equal(h.V.semen_volume, 30);
  assert.equal(h.V.semen_amount, 0);
});

// =========================================================================
// Slice 10: game/Widgets cheat_extended.twee
// =========================================================================
test('CE_traitGuardSwitches and quick_yanling alias retain only the 5 permanent switches with autocheck', () => {
  const h = createSugarCubeHarness({
    V: {
      CE_nectarKeeperEnabled: true,
      swich_extraStatusRestore: false,
      CE_VarHook_enable: true,
      CE_noAngelBanishLoss: true,
      CE_lockOxygenEnabled: false,
    },
    hostMacros: {
      printmoney: () => {},
    },
  });
  h.loadTwee('game/Widgets cheat_extended.twee');

  for (const widgetName of ['CE_traitGuardSwitches', 'quick_yanling']) {
    const panel = h.renderWidget(widgetName, [], 'CE_settingsDiv');
    assert.deepEqual(h.unclosedHtmlTags, [], `${widgetName} must have zero unclosed HTML tags`);
    const checkboxes = panel.querySelectorAll('input[type="checkbox"]');
    assert.deepEqual(
      checkboxes.map(cb => [cb.getAttribute('data-var'), cb.checked]),
      [
        ['$CE_nectarKeeperEnabled', true],
        ['$swich_extraStatusRestore', false],
        ['$CE_VarHook_enable', true],
        ['$CE_noAngelBanishLoss', true],
        ['$CE_lockOxygenEnabled', false],
      ],
    );
    assert.equal(panel.querySelectorAll('details').length, 0, `${widgetName} must not render retired hardcoded quick-yanling links`);
    const links = panel.querySelectorAll('a').map(a => a.textContent.trim());
    assert.deepEqual(links, ['狀態控制'], `${widgetName} must keep only the 狀態控制 cross-link`);
  }
});

test('brothel_basement_setting multiplies from base price without compounding across repeated clicks', () => {
  const h = createSugarCubeHarness({
    V: {
      brothel_basement_price: 1000,
      rng: 50,
    },
    hostMacros: {
      printmoney: (args, out) => out.append(`£${args[0]}`),
    },
  });
  h.loadTwee('game/Widgets cheat_extended.twee');

  const panel = h.renderWidget('brothel_basement_setting', [], 'CE_settingsDiv');

  // Enable switch
  panel.querySelectorAll('button').find(b => b.textContent === '尋歡洞報酬加倍').click();
  assert.equal(h.V.brothel_basement_swich, 1);

  // Set multiplier = 5 and click 確定 twice: must stay 5000 (not 25000)
  panel.querySelector('input[data-var="$brothel_basement_price_FIX"]').setSliderValue(5);
  panel.querySelectorAll('a').find(a => a.textContent === '確定').click();
  assert.equal(h.V.brothel_basement_price, 5000);

  panel.querySelectorAll('a').find(a => a.textContent === '確定').click();
  assert.equal(h.V.brothel_basement_price, 5000, 'repeated clicks must not compound exponentially');

  // Change multiplier to 3 and click 確定: must compute 1000 * 3 = 3000 (not 5000 * 3 = 15000)
  panel.querySelector('input[data-var="$brothel_basement_price_FIX"]').setSliderValue(3);
  panel.querySelectorAll('a').find(a => a.textContent === '確定').click();
  assert.equal(h.V.brothel_basement_price, 3000);

  // Toggle OFF restores base price 1000
  panel.querySelectorAll('button').find(b => b.textContent === '尋歡洞報酬加倍').click();
  assert.equal(h.V.brothel_basement_swich, 0);
  assert.equal(h.V.brothel_basement_price_FIX, 1);
  assert.equal(h.V.brothel_basement_price, 1000);

  // Reset with rng=96 -> 3000 base, then re-enable and multiply by 2 -> 6000
  h.V.rng = 96;
  panel.querySelectorAll('a').find(a => a.textContent.includes('恢復預設')).click();
  assert.equal(h.V.brothel_basement_price, 3000);
  assert.equal(h.V.brothel_basement_price_base, 3000);

  panel.querySelectorAll('button').find(b => b.textContent === '尋歡洞報酬加倍').click();
  panel.querySelector('input[data-var="$brothel_basement_price_FIX"]').setSliderValue(2);
  panel.querySelectorAll('a').find(a => a.textContent === '確定').click();
  assert.equal(h.V.brothel_basement_price, 6000);
});

// =========================================================================
// Slice 11: game/CEoverlayReplace.twee
// =========================================================================
test('CEoverlayReplace guards missing T.buttons / toggle / updateOptions and preserves toggle when present', () => {
  const buildOverlayDom = h => {
    const parent = h.document.createElement('div');
    parent.className = 'hidden';
    const overlay = h.document.createElement('div');
    overlay.id = 'customOverlay';
    overlay.className = 'hidden';
    const title = h.document.createElement('div');
    title.id = 'customOverlayTitle';
    const content = h.document.createElement('div');
    content.id = 'customOverlayContent';
    overlay.appendChild(title);
    overlay.appendChild(content);
    parent.appendChild(overlay);
    h.root.appendChild(parent);
    return { parent, overlay, title, content };
  };

  // 1) T.buttons undefined (e.g. Title screen) and updateOptions absent -> must not throw
  {
    const h = createSugarCubeHarness({
      T: {}, // buttons intentionally undefined
      hostMacros: {
        title_cheatExtendedMenu: (_args, out) => out.append('CE Title'),
      },
    });
    h.loadTwee('game/CEoverlayReplace.twee');
    const { parent, overlay, content } = buildOverlayDom(h);

    assert.doesNotThrow(() => h.renderWidget('CEoverlayReplace', ['CEcheatMenu'], 'ce-caller'));
    assert.equal(h.T.currentOverlay, 'CEcheatMenu');
    assert.equal(overlay.classList.contains('hidden'), false);
    assert.equal(parent.classList.contains('hidden'), false);
    assert.equal(overlay.getAttribute('data-overlay'), 'CEcheatMenu');
    assert.ok(content.querySelector('#CE_settingsDiv'));
  }

  // 2) T.buttons null or missing toggle -> must not throw
  {
    const h = createSugarCubeHarness({
      T: { buttons: null },
      hostMacros: {
        title_cheatExtendedMenu: () => {},
      },
    });
    h.loadTwee('game/CEoverlayReplace.twee');
    buildOverlayDom(h);
    assert.doesNotThrow(() => h.renderWidget('CEoverlayReplace', ['CEcheatMenu'], 'ce-caller'));
    assert.equal(h.T.currentOverlay, 'CEcheatMenu');
  }

  // 3) T.buttons present with activeTab != -1 -> calls toggle() and updateOptions()
  {
    let toggled = 0;
    let updated = 0;
    const h = createSugarCubeHarness({
      T: {
        buttons: { activeTab: 2, toggle: () => { toggled++; } },
      },
      globals: {
        updateOptions: () => { updated++; },
      },
      hostMacros: {
        title_cheatExtendedMenu: () => {},
      },
    });
    h.loadTwee('game/CEoverlayReplace.twee');
    buildOverlayDom(h);
    h.renderWidget('CEoverlayReplace', ['CEcheatMenu'], 'ce-caller');
    assert.equal(toggled, 1);
    assert.equal(updated, 1);
  }
});

// =========================================================================
// Static invariants across all 11 P1 UI panel Twee files
// =========================================================================
test('P1 UI panel static invariants hold across all 11 twee files', () => {
  const study = readText('game/CE_studyHard.twee');
  assert.equal(/V\.daily\.school\.attended(?!\s*:)/.test(study), false, 'CE_studyHard must guard V.daily.school.attended');
  assert.equal(study.includes('V.daily?.school?.attended'), true);

  const farm = readText('game/CE_farmCheat.twee');
  assert.equal(farm.includes('<<set $farm.wall to 0>>'), false, 'CE_farmCheatPanel must not initialize $farm unconditionally on render');
  assert.equal(farm.includes('V.wardrobes.alexFarm.unlocked = true'), true);
  assert.equal(farm.includes('C?.npc?.Alex'), true);
  assert.equal(/<<numberslider\s+"\$farm/.test(farm), false, 'CE_farmCheat sliders must bind to temporary vars so browsing does not mutate vanilla state');

  const preg = readText('game/CE_Pregnancy.twee');
  const pregListboxes = preg.match(/<<listbox\b[^>]*>>/g) || [];
  assert.equal(pregListboxes.length > 0 && pregListboxes.every(tag => /\bautoselect\b/.test(tag)), true, 'every listbox in CE_Pregnancy.twee must use autoselect');
  assert.equal(/fetus\.last\(\)\.stats/.test(preg), false, 'CE_Pregnancy.twee must guard parasite fetus creation');
  assert.equal(/<span class="dol-blue">(?:_spermSource|_spermSourceList\[_tempIndex\])<\/span>/.test(preg), false, 'CE_Pregnancy.twee must not bare-wikify custom sperm source');

  const fmt = readText('game/CE_fullMapTeleport.twee');
  const fmtCheckboxes = fmt.match(/<<checkbox\b[^>]*>>/g) || [];
  assert.equal(fmtCheckboxes.length, 1);
  assert.equal(fmtCheckboxes.every(tag => /\bautocheck\b/.test(tag)), true);
  assert.equal(/\)\(\)>><<replace #CE_fmt_list>>/.test(fmt), false, 'CE_fullMapTeleport must not refresh synchronously before async enableDangerMode');

  const menu = readText('game/CE_cheatExtendedMenu.twee');
  assert.equal(menu.includes('$CE_Toggle is "undefined"'), false);
  assert.equal(menu.includes('$CE_Toggle is undefined'), true);

  const tattoo = readText('game/CE_tattoo_widget.twee');
  const tattooNoComments = tattoo.replace(/<!--[\s\S]*?-->/g, '');
  assert.equal((tattooNoComments.match(/<div\b/gi) || []).length, (tattooNoComments.match(/<\/div>/gi) || []).length, 'CE_tattoo_widget.twee div tags must balance');
  assert.equal((tattooNoComments.match(/<span\b/gi) || []).length, (tattooNoComments.match(/<\/span>/gi) || []).length, 'CE_tattoo_widget.twee span tags must balance');
  assert.equal(/_degree\s*\*=\s*1000/.test(tattoo), false);
  assert.equal(/_degree\s+to\s+\$degree/.test(tattoo), false);
  assert.equal(tattoo.includes('* 100'), true);
  assert.equal(tattoo.includes('createTextNode'), true);
  assert.equal(tattoo.includes('span.textContent'), true);
  const tattooListboxes = tattoo.match(/<<listbox\b[^>]*>>/g) || [];
  assert.equal(tattooListboxes.every(tag => /\bautoselect\b/.test(tag)), true);

  const tp = readText('game/CE_teleportation.twee');
  assert.equal(/Math\.min\(100\b/.test(tp), false, 'CE_specialHomes must not clamp $tiredness at 100');
  assert.equal(tp.includes('2000'), true);
  assert.equal(tp.includes('CE_specialHomes_feedback'), true);

  const clothes = readText('game/CE_getAllCothes.twee');
  assert.equal(/<<link"/.test(clothes), false, 'CE_getAllCothes.twee must have space after <<link');
  assert.equal(clothes.includes('<span class="red">>警告'), false);
  assert.equal(/<span class="(?:blue|gold)">(?:的)?(?:_clothes_name_list|_clothes_keyword)<\/span>/.test(clothes), false);

  const milk = readText('game/CE_milk_mod.twee');
  const milkOffSection = milk.slice(milk.indexOf('<<if $milk_releasedswich is 0>>'), milk.indexOf('<<if $milk_releasedswich is 1>>'));
  assert.equal(milkOffSection.includes('$milk_releasedFIX_MIN'), false);
  assert.equal(milkOffSection.includes('$milk_releasedFIX_MAX'), false);
  assert.equal(milk.includes('Math.clamp($milk_max,'), false);
  assert.equal(milk.includes('Math.clamp($semen_max,'), false);

  const widgets = readText('game/Widgets cheat_extended.twee');
  assert.equal(widgets.includes('String.fromCharCode'), false);
  assert.equal(/\$hypnosis(?:\.|\s|_[a-z]+\.[a-z]+\s)+to\s+undefined/.test(widgets), false);
  assert.equal(widgets.includes('$brothel_basement_price = $brothel_basement_price * $brothel_basement_price_FIX'), false);
  assert.equal(widgets.includes('$brothel_basement_price_base'), true);

  const overlay = readText('game/CEoverlayReplace.twee');
  assert.equal(/\bif\s*\(\s*T\.buttons\.activeTab/.test(overlay), false);
  assert.equal(overlay.includes('T.buttons && T.buttons.activeTab'), true);
});

test('Phase 2A: CE_StorySandbox weather canvas guards and CE_fullMapTeleport.prepareDestination cover host edge cases', async () => {
  const storySandbox = require('../scripts/CE_StorySandbox.js');
  const fullMap = require('../scripts/CE_fullMapTeleport.js');

  // 1) Weather / Effects.effects & activeRenderer.layers draw guards tolerate missing reflectionCanvas
  const reflectiveDef = {
    draw() {
      if (!this.reflectionCanvas) throw new TypeError("Cannot read properties of undefined (reading 'reset')");
    },
  };
  const animDef = {
    draw() {
      throw new TypeError("Cannot read properties of undefined (reading 'progress')");
    },
  };
  const layerEffect = {
    effectName: 'locationReflective',
    onDraw() {
      if (!this.reflectionCanvas) throw new TypeError("Cannot read properties of undefined (reading 'reset')");
    },
  };
  const mockHost = {
    Time: { date: new Date(0) },
    Weather: {
      Renderer: {
        Effects: {
          effects: new Map([
            ['locationReflective', reflectiveDef],
            ['locationImageAnimation', animDef],
          ]),
        },
      },
      activeRenderer: {
        layers: new Map([
          ['location', { effects: [layerEffect] }],
        ]),
      },
      WeatherGeneration: {
        updateCalled: 0,
        updateWeather() { this.updateCalled += 1; },
      },
      Temperature: {
        updateCalled: 0,
        updateTemperature() { this.updateCalled += 1; },
      },
    },
  };
  storySandbox.installHostWeatherGuards(mockHost);
  assert.doesNotThrow(() => reflectiveDef.draw());
  assert.doesNotThrow(() => animDef.draw());
  assert.doesNotThrow(() => layerEffect.onDraw());
  storySandbox.syncWeatherGeneration(mockHost);
  assert.equal(mockHost.Weather.WeatherGeneration.updateCalled, 1);
  assert.equal(mockHost.Weather.Temperature.updateCalled, 1);

  // 2) prepareDestination replays debugMenu widgets, seeds missing subsystem objects, and installs CanvasModels guard
  const wikified = [];
  const canvasOpts = {
    defaultOptions: () => ({ show_face: true }),
    preprocess: opts => opts,
  };
  const fakeWin = {
    Macro: { has: () => true },
    Renderer: { CanvasModels: {} },
    setup: {
      debugMenu: {
        eventList: {
          Combat: [{ link: ['Rape Me', 'Molestation'], widgets: ['<<endcombat>>', '<<set $molestationstart to 1>>'] }],
        },
      },
      CanvasModels: { sexdemo: canvasOpts },
      CEStorySandbox: storySandbox,
    },
  };
  const fakeAdapter = {
    getWindow: () => fakeWin,
    getSetup: () => fakeWin.setup,
    wikify: code => wikified.push(code),
  };

  const V1 = {};
  fullMap.prepareDestination(V1, 'Molestation', fakeAdapter, {}, fakeWin.setup);
  assert.equal(wikified.includes('<<endcombat>><<set $molestationstart to 1>>'), true);

  const V2 = {};
  fullMap.prepareDestination(V2, 'Underground Cell', fakeAdapter, {}, fakeWin.setup);
  assert.equal(V2.undergroundbrothel.water, 0);

  fullMap.prepareDestination(V2, 'CanvasModel Example', fakeAdapter, {}, fakeWin.setup);
  assert.deepEqual(canvasOpts.defaultOptions().worn, {
    under_lower: { index: 0, state: 'waist', colour: 'white' },
  });
  assert.deepEqual(canvasOpts.preprocess({}).worn, {
    under_lower: { index: 0, state: 'waist', colour: 'white' },
  });
  assert.deepEqual(canvasOpts.preprocess({ worn: { under_lower: { name: 'briefs' } } }).worn, {
    under_lower: { name: 'briefs', index: 0, state: 'waist', colour: 'white' },
  });
  assert.deepEqual(
    canvasOpts.preprocess({ worn: { under_lower: { name: 'briefs', index: 2, state: 'thighs', colour: 'black' } } }).worn,
    { under_lower: { name: 'briefs', index: 2, state: 'thighs', colour: 'black' } },
  );

  // Also verify lookup via win.Renderer.CanvasModels.sexdemo (preferential branch)
  const rendererSexdemo = {
    defaultOptions: () => ({}),
    preprocess: opts => opts,
  };
  fakeWin.Renderer.CanvasModels.sexdemo = rendererSexdemo;
  fullMap.prepareDestination(V2, 'CanvasModel Example', fakeAdapter, {}, fakeWin.setup);
  fullMap.prepareDestination(V2, 'CanvasModel Example', fakeAdapter, {}, fakeWin.setup);
  assert.deepEqual(rendererSexdemo.defaultOptions().worn, {
    under_lower: { index: 0, state: 'waist', colour: 'white' },
  });
  assert.deepEqual(rendererSexdemo.preprocess({ worn: {} }).worn, {
    under_lower: { index: 0, state: 'waist', colour: 'white' },
  });
});
