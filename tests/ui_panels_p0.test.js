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
 * Lightweight, faithful SugarCube 2 + DOM evaluator for P0 UI panel tests.
 * Preserves SugarCube quirks that caused the P0 bugs:
 * - `is not` compiles to `=== !` (unlike `isnot` -> `!==`)
 * - `<<checkbox>>` defaults unchecked without `autocheck`
 * - `<<listbox>>` defaults to option 0 without `autoselect`
 * - HTML attributes without `@` do not evaluate `<<print>>` / `<<=>>`
 * - Bare `$var` / `_var` and `<<print>>` / `<<=>>` re-wikify into the active stream
 * - `<<script>>` provides `output`, and `document.createTextNode` / `.textContent` never wikify or fire HTML handlers
 */
function createSugarCubeHarness(options = {}) {
  const alerts = [];
  const logs = [];
  const xssTriggers = [];

  class MiniNode {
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

  const sandbox = {
    console: {
      log: (...a) => logs.push(a.join(' ')),
      warn: (...a) => logs.push(a.join(' ')),
      error: (...a) => logs.push(a.join(' ')),
    },
    alert: msg => alerts.push(String(msg)),
    confirm: () => true,
    Math,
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
    document: documentObj,
    setup: Object.assign({}, options.setup || {}),
    State: {
      variables: Object.assign({}, options.V || {}),
      temporary: Object.assign({}, options.T || {}),
    },
    T: null,
    V: null,
    window: null,
    globalThis: null,
  };
  sandbox.V = sandbox.State.variables;
  sandbox.T = sandbox.State.temporary;
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  if (options.globals) Object.assign(sandbox, options.globals);

  const vmCtx = vm.createContext(sandbox);
  // SugarCube extends Array.prototype with deleteAt in real DoL.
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
  `, vmCtx);

  const widgets = new Map();

  function loadScript(relPath) {
    new vm.Script(readText(relPath), { filename: relPath }).runInContext(vmCtx);
  }

  // SugarCube TwineScript -> JS translator (faithful outside quoted/backtick literals)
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
    return vm.runInContext(js, vmCtx);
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
        if (quote === '`') args.push({ kind: 'expr', raw: val });
        else args.push({ kind: 'string', value: val });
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
    return evalTwine(arg.raw);
  }

  // Strip HTML comments before finding macros/tags (SugarCube ignores <!-- ... -->)
  function stripComments(src) {
    return src.replace(/<!--[\s\S]*?-->/g, '');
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
          branches.push({
            body: src.slice(curStart, i),
            nextClause: inner,
          });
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
  const BLOCK_MACROS = new Set(['if', 'for', 'capture', 'button', 'link', 'listbox', 'replace', 'script', 'nobr', 'silently']);

  function wikify(src, container, optionsArg = {}) {
    const clean = stripComments(src);
    let i = 0;
    let breakHit = false;
    while (i < clean.length) {
      if (breakHit) break;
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

        if (name === 'break') {
          return { breakHit: true };
        }
        if (name === 'set' || name === 'run') {
          evalTwine(argStr);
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
          if (res?.breakHit) return res;
          continue;
        }
        if (name === 'silently') {
          const close = findMatchingCloseMacro(clean, i, 'silently');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const sink = new MiniFragment();
          const res = wikify(body, sink);
          if (res?.breakHit) return res;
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
              if (res?.breakHit) return res;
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
          if (res?.breakHit) return res;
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
            if (!selectedOpt && select.options.length > 0) {
              selectedOpt = select.options[0];
            }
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
          const sel = args[0].kind === 'string' ? args[0].value : args[0].raw;
          const close = findMatchingCloseMacro(clean, i, 'replace');
          const body = clean.slice(i, close.contentEnd);
          i = close.tagEnd;
          const target = rootDocEl.querySelector(sel) || container.querySelector?.(sel);
          if (target) {
            const frag = new MiniFragment();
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
          try {
            wikify(widgets.get(name), container);
          } finally {
            vmCtx.State.temporary.args = prevArgs;
          }
          continue;
        }
        throw new Error(`Unknown or disallowed macro <<${name}>>`);
      }

      // HTML tags (scan tag end honoring quotes like SugarCube HTML parser)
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
                if (attr.name.toLowerCase().startsWith('on') && attr.name.toLowerCase() !== 'oninput') {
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
                // Unclosed HTML tag consumes through end of current fragment (like browser/SugarCube DOM parser)
                i = clean.length;
              }
            }
            continue;
          }
        }
      }

      // Bare $var / _var interpolation (must re-wikify like SugarCube!)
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
      for (const idx of [clean.indexOf('<<', i + 1), clean.indexOf('<', i + 1), clean.indexOf('$', i + 1), clean.indexOf('_', i + 1)]) {
        if (idx >= 0 && idx < nextSpecial) nextSpecial = idx;
      }
      container.appendChild(new MiniText(clean.slice(i, nextSpecial)));
      i = nextSpecial;
    }
    return { breakHit };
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
    logs,
    xssTriggers,
    loadScript,
    loadTwee,
    renderWidget,
  };
}

// =========================================================================
// Slice 1: game/CE_combatRestraint.twee
// =========================================================================
test('CE_combatRestraintPanel preserves all checkboxes, locale listbox, and all 30 numeric inputs on open', () => {
  const savedConfig = {
    schemaVersion: 1,
    enabled: true,
    locale: 'en-US',
    baseChance: { human: 12, animal: 34, tentacle: 56, other: 78, machine: 0 },
    categoryEnabled: { toy: false, face: true, hands: false, feet: true, chastity: false },
    overrides: {
      human: { toy: 1, face: 2, hands: 3, feet: 4, chastity: 5 },
      animal: { toy: 11, face: 12, hands: 13, feet: 14, chastity: 15 },
      tentacle: { toy: 21, face: 22, hands: 23, feet: 24, chastity: 25 },
      other: { toy: 31, face: 32, hands: 33, feet: 34, chastity: 35 },
      machine: { toy: 41, face: 42, hands: 43, feet: 44, chastity: 45 },
    },
    whitelist: {
      toy: { 'anal beads': false, 'butt plug': true, 'jeweled butt plug': false, 'fox tail butt plug': true },
      face: { gag: false, blindfold: true, 'gag and blindfold': false },
      feet: { ropes: false, 'ankle cuffs': true, 'ball and chain': false },
      chastity: { 'chastity belt': false, 'gold chastity belt': true },
    },
  };

  const h = createSugarCubeHarness({ V: { CE_combatRestraintConfig: savedConfig } });
  h.loadScript('scripts/CE_combatRestraint.js');
  h.loadTwee('game/CE_combatRestraint.twee');

  const panel = h.renderWidget('CE_combatRestraintPanel', [], 'CE_settingsDiv');

  // 1) All 18 checkboxes reflect saved boolean state
  const checkboxes = panel.querySelectorAll('input[type="checkbox"]');
  assert.equal(checkboxes.length, 18);
  const cbByVar = new Map(checkboxes.map(cb => [cb.getAttribute('data-var'), cb.checked]));
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.enabled'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.categoryEnabled.toy'), false);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.categoryEnabled.face'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.categoryEnabled.hands'), false);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.categoryEnabled.feet'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.categoryEnabled.chastity'), false);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.whitelist.toy["anal beads"]'), false);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.whitelist.toy["butt plug"]'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.whitelist.face["blindfold"]'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.whitelist.feet["ankle cuffs"]'), true);
  assert.equal(cbByVar.get('$CE_combatRestraintConfig.whitelist.chastity["gold chastity belt"]'), true);

  // 2) Locale listbox preserves en-US instead of resetting to zh-CN
  const selects = panel.querySelectorAll('select');
  assert.equal(selects.length, 1);
  assert.equal(selects[0].value, 'en-US');

  // 3) All 30 number inputs evaluate @value to saved numeric values (including 0)
  const numInputs = panel.querySelectorAll('input[type="number"]');
  assert.equal(numInputs.length, 30);
  const expectedNumbers = [
    12, 34, 56, 78, 0,
    1, 11, 21, 31, 41,
    2, 12, 22, 32, 42,
    3, 13, 23, 33, 43,
    4, 14, 24, 34, 44,
    5, 15, 25, 35, 45,
  ];
  assert.deepEqual(
    numInputs.map(el => el.getAttribute('value')),
    expectedNumbers.map(String),
  );

  // 4) Simulate button outputs valid JSON outside combat as well as in combat
  const simBtn = panel.querySelectorAll('button').find(b => b.textContent.includes('Simulate'));
  assert.ok(simBtn);
  simBtn.click();
  const preOutside = panel.querySelector('#CE_combatRestraintResult')?.querySelector('pre');
  assert.ok(preOutside);
  const parsedOutside = JSON.parse(preOutside.textContent);
  assert.equal(parsedOutside.status, 'outside-combat');

  h.V.combat = 1;
  h.V.enemytype = 'man';
  simBtn.click();
  const preCombat = panel.querySelector('#CE_combatRestraintResult')?.querySelector('pre');
  assert.ok(preCombat);
  const parsedCombat = JSON.parse(preCombat.textContent);
  assert.equal(parsedCombat.active, true);
});

// =========================================================================
// Slice 2: game/CE_inventory_helper.twee
// =========================================================================
test('CE_inventory_helper uses DoL 0.5.13.8 setup.foodstuff/$foodstuff, renders dynamic labels, passes _tempAmount, and never leaks V._type', () => {
  const h = createSugarCubeHarness({
    setup: {
      // setup.plants intentionally absent in DoL 0.5.13.8
      foodstuff: {
        apple: { name: 'apple', plural: 'apples', type: 'fruit', icon: 'apple.png' },
        carrot: { name: 'carrot', plural: 'carrots', type: 'vegetable', icon: 'carrot.png' },
        bait_worm: { name: 'bait_worm', is_fishing_bait: true },
        haddock: { name: 'haddock', shop: { sell_price: 20 } },
      },
    },
    V: {
      // $foodstuff intentionally undefined initially to test safe initialization
    },
  });
  h.loadTwee('game/CE_inventory_helper.twee');

  const panel = h.renderWidget('CE_inventory_helper', [], 'CE_settingsDiv');

  const selects = panel.querySelectorAll('select');
  assert.equal(selects.length, 2);
  const typeSelect = selects.find(s => s.getAttribute('data-var') === '_productType');
  const amountSelect = selects.find(s => s.getAttribute('data-var') === '_amount');
  assert.ok(typeSelect && amountSelect);

  const typeValues = typeSelect.options.map(o => o.value);
  assert.deepEqual(typeValues, ['fruit', 'vegetable', 'other']);
  assert.equal(typeValues.includes('undefined'), false);

  // Initial render (before clicking 篩選) already binds _productType="fruit" and _amount=1
  const initialGrid = panel.querySelector('#item_grid');
  assert.ok(initialGrid);
  const initialAppleLink = initialGrid.querySelectorAll('a')[0];
  assert.ok(initialAppleLink);
  assert.equal(initialAppleLink.textContent, 'apples（+1）');
  initialAppleLink.click();
  assert.equal(h.V.foodstuff.apple.amount, 1);
  assert.equal('_type' in h.V, false);

  // Switch category to fruit and amount to 10, then click 篩選
  typeSelect.selectOption('fruit');
  amountSelect.selectOption(10);
  const filterLink = panel.querySelectorAll('a').find(a => a.textContent === '篩選');
  assert.ok(filterLink);
  filterLink.click();

  const itemGrid = panel.querySelector('#item_grid');
  assert.ok(itemGrid);
  const appleLink = itemGrid.querySelectorAll('a')[0];
  assert.ok(appleLink, 'expected item link inside #item_grid');
  assert.equal(appleLink.textContent, 'apples（+10）');
  const appleImg = itemGrid.querySelector('img');
  assert.ok(appleImg);
  assert.equal(appleImg.getAttribute('src'), 'img/misc/icon/tending/apple.png');

  // Click item link -> grants 10 apples into $foodstuff without leaking V._type or $plants
  appleLink.click();
  assert.equal(h.V.foodstuff.apple.amount, 11);
  assert.equal(h.V.foodstuff.apple.name, 'apple');
  assert.equal('_type' in h.V, false);
  assert.equal('plants' in h.V, false);
  assert.equal(itemGrid.textContent.includes('數量: 11'), true);

  // Switch category to "other" (items missing .type/.icon/.plural like bait_worm & haddock)
  typeSelect.selectOption('other');
  amountSelect.selectOption(100);
  filterLink.click();

  const otherLinks = itemGrid.querySelectorAll('a');
  assert.deepEqual(otherLinks.map(a => a.textContent), ['bait_worm（+100）', 'haddock（+100）']);
  assert.equal(itemGrid.querySelectorAll('img').length, 0, 'missing .icon must not render broken img/misc/icon/tending/undefined');

  otherLinks[0].click();
  assert.equal(h.V.foodstuff.bait_worm.amount, 100);
  assert.equal('_type' in h.V, false);

  // Direct CE_item_give preserves existing $foodstuff partial record and ignores __proto__
  h.V.foodstuff.carrot = { amount: 3 };
  h.renderWidget('CE_item_give', ['carrot', 5]);
  assert.equal(h.V.foodstuff.carrot.amount, 8);
  assert.equal(h.V.foodstuff.carrot.name, 'carrot');
  assert.equal('_type' in h.V, false);

  h.renderWidget('CE_item_give', ['__proto__', 5]);
  assert.equal(Object.prototype.hasOwnProperty.call(h.V.foodstuff, '__proto__'), false);
});

// =========================================================================
// Slice 3: game/CE_autoRepairClothes.twee
// =========================================================================
test('CE_autoRepairClothesUI renders durability rows for non-naked worn clothes with valid CE_CSS color classes', () => {
  const h = createSugarCubeHarness({
    setup: {
      clothes: {
        head: [{ variable: 'naked', name: 'naked', integrity: 0 }],
        upper: [{ variable: 'tshirt', name: 't-shirt', integrity: 100 }],
        lower: [{ variable: 'jeans', name: 'jeans', cn_name_cap: '牛仔褲', integrity: 100 }],
        feet: [{ variable: 'boots', name: 'boots', integrity: 100 }],
        handheld: [{ variable: 'zeromax', name: 'zeromax', integrity: 0 }],
        face: [],
        neck: [{ variable: 'custom_naked', name: 'naked', integrity: 100 }],
      },
    },
    V: {
      CE_autoRepairClothesEnabled: true,
      CE_autoRepairClothesRatio: 0.5,
      worn: {
        head: { variable: 'naked', name: 'naked', integrity: 0 },
        upper: { variable: 'tshirt', name: 't-shirt', integrity: 20 },
        lower: { variable: 'jeans', name: 'jeans', cn_name_cap: '牛仔褲', integrity: 50 },
        feet: { variable: 'boots', name: 'boots', integrity: 90 },
        handheld: { variable: 'zeromax', name: 'zeromax', integrity: 0 },
        face: { variable: 'missingproto', name: 'missingproto', integrity: 50 },
        neck: { variable: 'custom_naked', name: 'naked', integrity: 10 },
      },
    },
  });
  h.loadTwee('game/CE_autoRepairClothes.twee');

  const panel = h.renderWidget('CE_autoRepairClothesUI', [], 'CE_settingsDiv');
  const tbody = panel.querySelector('tbody');
  assert.ok(tbody);
  const rows = tbody.querySelectorAll('tr');
  assert.equal(rows.length, 3, 'expected exactly 3 non-naked repairable durability rows');

  const ceCss = readText('css/CE_CSS.css');
  const extractRow = tr => {
    const cells = tr.querySelectorAll('td');
    const pctSpan = cells[5].querySelector('span');
    return {
      slot: cells[0].textContent.trim(),
      name: cells[1].textContent.trim(),
      cur: cells[2].textContent.trim(),
      max: cells[3].textContent.trim(),
      gain: cells[4].textContent.trim(),
      pctText: cells[5].textContent.trim(),
      pctClass: pctSpan ? pctSpan.className : '',
    };
  };

  const parsed = rows.map(extractRow);
  assert.deepEqual(parsed, [
    { slot: 'upper', name: 't-shirt', cur: '20', max: '100', gain: '+50', pctText: '20%', pctClass: 'dol-red' },
    { slot: 'lower', name: '牛仔褲', cur: '50', max: '100', gain: '+50', pctText: '50%', pctClass: 'dol-gold' },
    { slot: 'feet', name: 'boots', cur: '90', max: '100', gain: '+10', pctText: '90%', pctClass: 'dol-green' },
  ]);

  for (const row of parsed) {
    assert.ok(row.pctClass, `row ${row.slot} percentage span must have a CSS color class`);
    assert.equal(ceCss.includes(`.${row.pctClass}`), true, `css/CE_CSS.css must define .${row.pctClass}`);
  }
});

// =========================================================================
// Slice 4: game/CE_yanling.twee
// =========================================================================
test('yanling_mini_ui guards undefined $cccheat_name before checking .length', () => {
  const h = createSugarCubeHarness({
    V: {
      swich_yanling: 1,
      cccheat: ['cmd1', 'cmd2'],
      // cccheat_name intentionally undefined
    },
  });
  h.loadTwee('game/CE_yanling.twee');

  const box = h.renderWidget('yanling_mini_ui', ['left'], 'CEstatebox');
  assert.ok(box.querySelector('#YL_list'));
  assert.deepEqual(Array.from(h.V.cccheat_name), ['言靈NO.1', '言靈NO.2']);
  assert.equal(h.alerts.length, 1);
});

test('yanling_unset "編輯選中" only updates the selected entry, preserves unchanged names, and "查看选中" clears on 未选中', () => {
  const h = createSugarCubeHarness({
    V: {
      swich_yanling: 1,
      yanling_ui_hide: 0,
      CE_YL_leftui_enable: true,
      cccheat: ['cmdA', 'cmdB', 'cmdC'],
      cccheat_name: ['A', 'B', 'C'],
      cccheat_display: '',
      cccheat_name_display: '',
    },
    hostMacros: {
      CE_UiLists: () => {},
    },
  });
  h.loadTwee('game/CE_yanling.twee');

  // Create #CEstatebox so <<replace #CEstatebox>> works
  const stateBox = h.document.createElement('div');
  stateBox.id = 'CEstatebox';
  h.root.appendChild(stateBox);

  const panel = h.renderWidget('swich_yanling', [], 'CE_settingsDiv');

  const getControls = () => {
    const select = panel.querySelector('select[data-var="_cccount"]');
    const textarea = panel.querySelector('#cccheatarea');
    const nameInput = panel.querySelector('input[data-var="_cccheat_name"]');
    const buttons = new Map(panel.querySelectorAll('button').map(b => [b.textContent, b]));
    return { select, textarea, nameInput, buttons };
  };

  // 1) Edit "B" -> "B2" with "cmdB_v2": "A" and "C" must stay completely untouched!
  {
    const { select, textarea, nameInput, buttons } = getControls();
    select.selectOption('B');
    textarea.setTextValue('cmdB_v2');
    nameInput.setTextValue('B2');
    buttons.get('編輯選中').click();
  }
  assert.deepEqual(Array.from(h.V.cccheat), ['cmdA', 'cmdB_v2', 'cmdC']);
  assert.deepEqual(Array.from(h.V.cccheat_name), ['A', 'B2', 'C']);

  // 2) Edit content of "B2" while keeping name "B2": must NOT append "-1" to itself
  {
    const { select, textarea, nameInput, buttons } = getControls();
    select.selectOption('B2');
    textarea.setTextValue('cmdB_v3');
    nameInput.setTextValue('B2');
    buttons.get('編輯選中').click();
  }
  assert.deepEqual(Array.from(h.V.cccheat), ['cmdA', 'cmdB_v3', 'cmdC']);
  assert.deepEqual(Array.from(h.V.cccheat_name), ['A', 'B2', 'C']);

  // 3) Rename "B2" to "A" (collides with entry 0): dedupes only entry 1 -> "A-1"
  {
    const { select, textarea, nameInput, buttons } = getControls();
    select.selectOption('B2');
    textarea.setTextValue('cmdB_v3');
    nameInput.setTextValue('A');
    buttons.get('編輯選中').click();
  }
  assert.deepEqual(Array.from(h.V.cccheat_name), ['A', 'A-1', 'C']);

  // 4) Clicking 查看选中 when 未选中 sets textarea value to "" (not "undefined")
  {
    const { select, textarea, buttons } = getControls();
    textarea.setTextValue('stale');
    select.selectOption('未选中');
    buttons.get('查看选中').click();
    assert.equal(getControls().textarea.value, '');
  }

  // 5) Deleting "A-1" removes only index 1
  {
    const { select, buttons } = getControls();
    select.selectOption('A-1');
    buttons.get('刪除选中').click();
  }
  assert.deepEqual(Array.from(h.V.cccheat), ['cmdA', 'cmdC']);
  assert.deepEqual(Array.from(h.V.cccheat_name), ['A', 'C']);
});

test('yanling_mini_ui isolates raw $cccheat[_i] from SugarCube wikification, XSS, and unclosed tags in both modes', () => {
  const payloads = [
    '<<run globalThis.__yanlingPwned = true>>',
    '<img src="x" onerror="globalThis.__yanlingXss = true">',
    '<<if true>><div>unclosed-tag-and-macro',
  ];
  const h = createSugarCubeHarness({
    V: {
      swich_yanling: 1,
      cccheat: payloads.slice(),
      cccheat_name: ['p1', 'p2', 'p3'],
    },
  });
  h.loadTwee('game/CE_yanling.twee');

  const leftPanel = h.renderWidget('yanling_mini_ui', ['left'], 'CEstatebox');
  const menuPanel = h.renderWidget('yanling_mini_ui', ['cheat_menu'], 'CE_settingsDiv');

  assert.equal(h.vmCtx.__yanlingPwned, undefined);
  assert.equal(h.vmCtx.__yanlingXss, undefined);
  assert.equal(h.xssTriggers.length, 0);

  for (const panel of [leftPanel, menuPanel]) {
    const details = panel.querySelector('#YL_list');
    assert.ok(details, 'YL_list container must remain intact');
    assert.equal(panel.querySelectorAll('img').length, 0, 'XSS img element must not be parsed into DOM');
    const text = details.textContent;
    for (let i = 0; i < payloads.length; i++) {
      assert.equal(text.includes(`(${i + 1}) ${payloads[i]}`), true);
    }
  }
});

test('yanling_move binds @value and @max on index inputs and reorders entries cleanly', () => {
  const h = createSugarCubeHarness({
    V: {
      swich_yanling: 1,
      cccheat: ['cmdA', 'cmdB', 'cmdC'],
      cccheat_name: ['A', 'B', 'C'],
      fromIndex: 2,
      toIndex: 3,
    },
    hostMacros: {
      CE_UiLists: () => {},
    },
  });
  h.loadTwee('game/CE_yanling.twee');
  const stateBox = h.document.createElement('div');
  stateBox.id = 'CEstatebox';
  h.root.appendChild(stateBox);

  const panel = h.renderWidget('yanling_move', [], 'CE_settingsDiv');
  const fromInput = panel.querySelector('#fromIndexInput');
  const toInput = panel.querySelector('#toIndexInput');
  assert.ok(fromInput && toInput);
  assert.equal(fromInput.getAttribute('value'), '2');
  assert.equal(toInput.getAttribute('value'), '3');
  assert.equal(fromInput.getAttribute('min'), '1');
  assert.equal(fromInput.getAttribute('max'), '3');
  assert.equal(toInput.getAttribute('max'), '3');

  const moveBtn = panel.querySelectorAll('button').find(b => b.textContent === '更新言靈索引');
  assert.ok(moveBtn);
  moveBtn.click();
  assert.deepEqual(Array.from(h.V.cccheat), ['cmdA', 'cmdC', 'cmdB']);
  assert.deepEqual(Array.from(h.V.cccheat_name), ['A', 'C', 'B']);
});

// =========================================================================
// Slice 5: game/CE_tattoo_widget.twee (P0 text/macro injection isolation)
// =========================================================================
test('CE_tattoo #result isolates _CE_tattoo_text from SugarCube wikification and XSS', () => {
  const payload = '<<run globalThis.__tattooPwned = true>><img src="x" onerror="globalThis.__tattooXss = true"><<if true>><div class="injected">hi';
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
      printmoney: () => {},
    },
  });
  h.loadTwee('game/CE_tattoo_widget.twee');

  const panel = h.renderWidget('CE_tattoo', [], 'CE_settingsDiv');
  const updateLink = panel.querySelectorAll('a').find(a => a.textContent === '更新索引');
  assert.ok(updateLink);
  updateLink.click();

  const textInput = panel.querySelector('input[data-var="_CE_tattoo_text"]');
  assert.ok(textInput);
  textInput.setTextValue(payload);

  const confirmLink = panel.querySelectorAll('a').find(a => a.textContent === '確認');
  assert.ok(confirmLink);
  confirmLink.click();

  const applyBtn = panel.querySelectorAll('button').find(b => b.textContent === '產生魔術迴路');
  assert.ok(applyBtn);
  applyBtn.click();

  assert.equal(h.vmCtx.__tattooPwned, undefined);
  assert.equal(h.vmCtx.__tattooXss, undefined);
  assert.equal(h.xssTriggers.length, 0);

  const resultEl = panel.querySelector('#result');
  assert.ok(resultEl);
  assert.equal(resultEl.querySelectorAll('img').length, 0);
  assert.equal(resultEl.querySelector('.injected'), null);
  assert.equal(resultEl.textContent.includes(payload), true);
  assert.equal(h.V.skin.forehead.writing, payload);
});

test('CE_tattoo_color isolates _ce_bw_text, guards missing bodypart, and enforces color allowlist', () => {
  const payload = '<<run globalThis.__bwPwned = true>><img src="x" onerror="globalThis.__bwXss = true"><<if true>>';
  const setupData = {
    bodywriting_namebyindex: { 1000: 'tattoo_CE0', 5: 'vanilla_bw' },
  };

  // 1) Custom CE tattoo with allowed color + malicious text
  {
    const h = createSugarCubeHarness({
      setup: setupData,
      T: { active_bodypart: 'forehead' },
      V: {
        skin: {
          forehead: { index: 1000, color: 'blue', writ_cn: payload, writing: payload },
        },
      },
    });
    h.loadTwee('game/CE_tattoo_widget.twee');
    const out = h.renderWidget('CE_tattoo_color', [], 'bw-host');
    assert.equal(h.vmCtx.__bwPwned, undefined);
    assert.equal(h.vmCtx.__bwXss, undefined);
    assert.equal(h.xssTriggers.length, 0);
    assert.equal(out.querySelectorAll('img').length, 0);
    const span = out.querySelector('span');
    assert.ok(span);
    assert.equal(span.className, 'blue');
    assert.equal(span.textContent, payload);
    assert.equal(out.textContent, `"${payload}"`);
  }

  // 2) Custom CE tattoo with disallowed / attribute-injection color falls back to red
  {
    const h = createSugarCubeHarness({
      setup: setupData,
      T: { active_bodypart: 'forehead' },
      V: {
        skin: {
          forehead: { index: 1000, color: 'red" onclick="alert(1)', writ_cn: 'safe', writing: 'safe' },
        },
      },
    });
    h.loadTwee('game/CE_tattoo_widget.twee');
    const out = h.renderWidget('CE_tattoo_color', [], 'bw-host');
    const span = out.querySelector('span');
    assert.ok(span);
    assert.equal(span.className, 'red');
    assert.equal(span.getAttribute('onclick'), null);
    assert.equal(span.textContent, 'safe');
  }

  // 3) Vanilla tattoo renders purple safely
  {
    const h = createSugarCubeHarness({
      setup: setupData,
      T: { active_bodypart: 'forehead' },
      V: {
        skin: {
          forehead: { index: 5, color: 'blue', writ_cn: payload, writing: payload },
        },
      },
    });
    h.loadTwee('game/CE_tattoo_widget.twee');
    const out = h.renderWidget('CE_tattoo_color', [], 'bw-host');
    const span = out.querySelector('span');
    assert.ok(span);
    assert.equal(span.className, 'purple');
    assert.equal(span.textContent, payload);
  }

  // 4) Missing $skin[_active_bodypart] does not throw
  {
    const h = createSugarCubeHarness({
      setup: setupData,
      T: { active_bodypart: 'forehead' },
      V: { skin: {} },
    });
    h.loadTwee('game/CE_tattoo_widget.twee');
    assert.doesNotThrow(() => h.renderWidget('CE_tattoo_color', [], 'bw-host'));
  }
});

// =========================================================================
// Static invariants across the 5 P0 UI panels
// =========================================================================
test('P0 UI panel static invariants hold across all 5 twee files', () => {
  const combat = readText('game/CE_combatRestraint.twee');
  const checkboxes = combat.match(/<<checkbox\b[^>]*>>/g) || [];
  assert.equal(checkboxes.length, 18);
  assert.equal(checkboxes.every(tag => /\bautocheck\b/.test(tag)), true, 'every checkbox in CE_combatRestraint.twee must use autocheck');
  const listboxes = combat.match(/<<listbox\b[^>]*>>/g) || [];
  assert.equal(listboxes.length, 1);
  assert.equal(listboxes.every(tag => /\bautoselect\b/.test(tag)), true, 'listbox in CE_combatRestraint.twee must use autoselect');
  assert.equal(/\bvalue\s*=\s*["']<</.test(combat), false, 'CE_combatRestraint.twee must not embed <<print>> inside HTML value="..."');
  assert.equal((combat.match(/@value="\$CE_combatRestraintConfig\./g) || []).length, 30);

  const inv = readText('game/CE_inventory_helper.twee');
  assert.equal(/setup\.plants|\$plants\b/.test(inv), false, 'CE_inventory_helper.twee must not reference removed plants');
  assert.equal(/\$_[A-Za-z]/.test(inv), false, 'CE_inventory_helper.twee must not leak $_* persistent variables');
  assert.equal(inv.includes('{_item.plural}'), false);
  assert.equal(inv.includes('!_allTypes'), false);
  assert.equal(inv.includes('setup.foodstuff'), true);
  assert.equal(inv.includes('$foodstuff'), true);

  const repair = readText('game/CE_autoRepairClothes.twee');
  assert.equal(/\bis\s+not\b/.test(repair), false, 'CE_autoRepairClothes.twee must not use illegal "is not" operator');
  assert.equal(repair.includes('<span @class="_color">'), true);
  assert.equal(repair.includes('dol-orange'), false, 'CE_autoRepairClothes.twee must not reference undefined .dol-orange class');

  const yanling = readText('game/CE_yanling.twee');
  assert.equal(/\(\s*_j\s*\)\s*\$cccheat\[_i\]/.test(yanling), false, 'CE_yanling.twee must not bare-wikify $cccheat[_i]');
  assert.equal(/value="<<=|max="<<=/.test(yanling), false, 'CE_yanling.twee must use @value/@max instead of <<= inside attributes');
  assert.equal(yanling.includes('$cccheat_name is undefined or not Array.isArray($cccheat_name) or $cccheat_name.length isnot $cccheat.length'), true);

  const tattoo = readText('game/CE_tattoo_widget.twee');
  assert.equal(/<span class="blue">_CE_tattoo_text<\/span>/.test(tattoo), false, 'CE_tattoo #result must not bare-wikify _CE_tattoo_text');
  assert.equal(/<<print _ce_bw_text>>/.test(tattoo), false, 'CE_tattoo_color must not wikify _ce_bw_text via <<print>>');
  assert.equal(tattoo.includes('createTextNode'), true);
  assert.equal(tattoo.includes('span.textContent'), true);
});
