/**
 * Rule regression test for the deepseek peak-hours plugin.
 *
 *   node test/rule.test.mjs
 *
 * Run it after changing PEAK_MINUTES, HOLIDAY_RANGES or the machines's time zone
 * handling. No dependencies; it loads client.js in a sandbox.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const clientPath = fileURLToPath(new URL('../client.js', import.meta.url));
const source = readFileSync(clientPath, 'utf8');

// Expose the pure rule functions without changing the shipped file.
const marker = '    /* ------------------------------- plugin ------------------------------ */';
if (!source.includes(marker)) throw new Error('probe marker missing from client.js');
const probed = source.replace(marker, '    globalThis.__probe = { ruleOf, buildSegments, nextSwitch };\n' + marker);

const react = {
  createElement: () => null,
  Fragment: 'fragment',
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: () => {},
  useMemo: (factory) => factory(),
};

const win = { __ModuleLoader__: { load: (options) => { win.__factory = options.factory; } } };
new Function('window', 'require', probed)(win, (name) => {
  if (name === 'react') return react;
  throw new Error('unexpected require: ' + name);
});

const plugin = win.__factory((name) => (name === 'react' ? react : null));
const { ruleOf, buildSegments, nextSwitch } = globalThis.__probe;

let failures = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures += 1;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + '  ->  ' + actual + (ok ? '' : '  (expected ' + expected + ')'));
}

const at = (iso) => new Date(iso);
const state = (iso) => {
  const rule = ruleOf(at(iso));
  return rule.phase + '/' + rule.why;
};

check('Sat 2026-12-12 10:05 Beijing', state('2026-12-12T10:05:30+08:00'), 'off/weekend');
check('Mon 2026-12-14 08:59 Beijing', state('2026-12-14T08:59:00+08:00'), 'off/workday');
check('Mon 2026-12-14 09:00 Beijing', state('2026-12-14T09:00:00+08:00'), 'peak/workday');
check('Mon 2026-12-14 11:59 Beijing', state('2026-12-14T11:59:00+08:00'), 'peak/workday');
check('Mon 2026-12-14 12:00 Beijing', state('2026-12-14T12:00:00+08:00'), 'off/workday');
check('Mon 2026-12-14 14:00 Beijing', state('2026-12-14T14:00:00+08:00'), 'peak/workday');
check('Mon 2026-12-14 18:00 Beijing', state('2026-12-14T18:00:00+08:00'), 'off/workday');
check('Fri 2027-01-01 10:00 Beijing (New Year)', state('2027-01-01T10:00:00+08:00'), 'off/holiday');
check('Sat 2026-10-03 10:00 Beijing (holiday that is a Saturday)', state('2026-10-03T10:00:00+08:00'), 'off/holiday');
check('Wed 2026-10-05 10:00 Beijing (National Day)', state('2026-10-05T10:00:00+08:00'), 'off/holiday');
check('Wed 2027-02-10 10:00 Beijing (Spring Festival)', state('2027-02-10T10:00:00+08:00'), 'off/holiday');
check('Tue 2026-12-15 16:07 Beijing', state('2026-12-15T16:07:00+08:00'), 'peak/workday');

// A local Monday: five segments, peak windows at 09-12 and 14-18.
const monday = buildSegments(new Date(2026, 11, 14, 0, 0, 0, 0));
check('Monday segment shape', monday.map((s) => s.phase + ':' + s.m0 + '-' + s.m1).join(' | '),
  'off:0-540 | peak:540-720 | off:720-840 | peak:840-1080 | off:1080-1440');

const saturday = buildSegments(new Date(2026, 11, 12, 0, 0, 0, 0));
check('Saturday segment count', String(saturday.length), '1');
check('Saturday reason', saturday[0].why, 'weekend');

const clock = (ms) => {
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
};

check('next switch from Sat 2026-12-12 10:05', clock(nextSwitch(at('2026-12-12T10:05:00+08:00'))), '2026-12-14 09:00');
check('next switch from Mon 2026-12-14 10:00', clock(nextSwitch(at('2026-12-14T10:00:00+08:00'))), '2026-12-14 12:00');
check('next switch from Mon 2026-12-14 18:00', clock(nextSwitch(at('2026-12-14T18:00:00+08:00'))), '2026-12-15 09:00');
check('next switch from Fri 2027-01-01 12:00 (holiday)', clock(nextSwitch(at('2027-01-01T12:00:00+08:00'))), '2027-01-04 09:00');
// Spring Festival 2026 runs 02-15..02-23: from 02-13 18:00 the next peak is 02-24 09:00,
// which is why the search window must exceed eight days.
check('next switch across Spring Festival', clock(nextSwitch(at('2026-02-13T18:00:00+08:00'))), '2026-02-24 09:00');

check('plugin exposes apply', typeof plugin.apply, 'function');
check('plugin exposes inject', JSON.stringify(plugin.inject), '["slots"]');

console.log(failures === 0 ? '\nALL CHECKS PASSED' : '\n' + failures + ' CHECK(S) FAILED');
process.exitCode = failures === 0 ? 0 : 1;
