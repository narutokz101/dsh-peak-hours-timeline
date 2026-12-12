/**
 * Render smoke test for the deepseek peak-hours plugin.
 *
 *   node test/render.test.mjs
 *
 * Runs the real component through a deliberately tiny React substitute: one pass,
 * no updates. It catches a crashing render and checks the visible strings; it
 * cannot check layout, colour or contrast.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const clientPath = fileURLToPath(new URL('../client.js', import.meta.url));
const SOURCE = readFileSync(clientPath, 'utf8');

function makeReact() {
  const Fragment = Symbol('fragment');
  const slots = [];
  let cursor = 0;
  return {
    Fragment,
    createElement(type, props, ...children) {
      const flat = [];
      const push = (child) => {
        if (child === null || child === undefined || child === false || child === true) return;
        if (Array.isArray(child)) child.forEach(push);
        else flat.push(child);
      };
      children.forEach(push);
      return { type, props: props || {}, children: flat };
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
      return [slots[index], (next) => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
    },
    useEffect(effect) {
      effect();
    },
    useMemo(factory) {
      return factory();
    },
  };
}

function render(node, out) {
  if (node === null || node === undefined || node === false) return out;
  if (typeof node === 'string' || typeof node === 'number') {
    out.push(String(node));
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => render(child, out));
    return out;
  }
  if (typeof node.type === 'function') {
    render(node.type(node.props), out);
    return out;
  }
  if (typeof node.type === 'symbol') {
    node.children.forEach((child) => render(child, out));
    return out;
  }
  node.children.forEach((child) => render(child, out));
  return out;
}

globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.setInterval = () => 1;
globalThis.clearInterval = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-CN' }, configurable: true });

function run(source, note) {
  const React = makeReact();
  let factory = null;
  const win = { __ModuleLoader__: { load: (options) => { factory = options.factory; } } };
  new Function('window', 'require', source)(win, (name) => {
    if (name === 'react') return React;
    throw new Error('unexpected require: ' + name);
  });
  const plugin = factory((name) => (name === 'react' ? React : null));

  let component = null;
  const locale = {
    bind: () => (key) => key,
    register: () => () => {},
    subscribe: () => () => {},
  };
  const ctx = {
    get: (name) => (name === 'locale' ? locale : null),
    effect: (fn) => { fn(); },
    slots: {
      inject: (key, callback) => { callback(); },
      register: (options, comp) => { component = comp; return () => {}; },
    },
  };
  plugin.apply(ctx);
  if (!component) throw new Error(note + ': component was never registered');
  return render(component({}), []).join(' | ');
}

let failures = 0;
function expect(note, text, needles) {
  const missing = needles.filter((needle) => !text.includes(needle));
  if (missing.length) {
    failures += 1;
    console.log('FAIL ' + note + '\n  missing: ' + JSON.stringify(missing));
  } else {
    console.log('PASS ' + note);
  }
}

const collapsed = run(SOURCE, 'collapsed');
expect('collapsed bar reports the current state, price and next switch', collapsed, [
  '空闲',
  '5折',
  '输出 4元',
  '转高峰',
  '还有',
]);

const opened = SOURCE.replace('const [open, setOpen] = useState(false);', 'const [open, setOpen] = useState(true);');
if (opened === SOURCE) throw new Error('could not force the panel open; the initial state line changed');
const panel = run(opened, 'expanded');
expect('expanded panel renders controls, captions, table and notes', panel, [
  '今天',
  '明天',
  '空闲 · 工作日夜间/午休',
  '空闲 · 周末/节假日',
  'deepseek-v4-pro',
  '输入 · 缓存命中',
  '输入 · 缓存未命中',
  '输出',
  '13.5',
  '27',
  '元 / 百万 tokens',
  '悬停或拖动时间轴',
  '09:00–12:00',
  '00:00',
  '24:00',
  '空闲价',
  '高峰价',
  '空闲 4元',
  '高峰 7h',
  '现在按空闲价',
]);

console.log(failures === 0 ? '\nRENDER CHECKS PASSED' : '\n' + failures + ' RENDER CHECK(S) FAILED');
process.exitCode = failures === 0 ? 0 : 1;
