/* Unit tests for AuroraDesk logic that does not need Android.
   Run with: npm test  (or: node tests/run-tests.js) */
'use strict';

const assert = require('assert');
const path = require('path');

global.window = global;
global.addEventListener = undefined;

require(path.join(__dirname, '..', 'app/src/main/assets/desktop/js/core.js'));
require(path.join(__dirname, '..', 'app/src/main/assets/desktop/js/icons.js'));
require(path.join(__dirname, '..', 'app/src/main/assets/desktop/js/fs.js'));
const calc = require(path.join(__dirname, '..', 'app/src/main/assets/desktop/js/calc-engine.js'));

let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (err) {
    failed++;
    failures.push(name + ': ' + err.message);
    console.log('FAIL  ' + name + '\n      ' + err.message);
  }
}

function eq(actual, expected, label) {
  assert.deepStrictEqual(actual, expected, (label || '') + ' expected ' + JSON.stringify(expected) + ' but got ' + JSON.stringify(actual));
}

console.log('\nCalculator engine');
test('addition', () => eq(calc.evaluate('2+3').value, 5));
test('operator precedence', () => eq(calc.evaluate('2+3*4').value, 14));
test('parentheses', () => eq(calc.evaluate('(2+3)*4').value, 20));
test('subtraction and negative numbers', () => eq(calc.evaluate('7-9').value, -2));
test('unary minus', () => eq(calc.evaluate('-4*3').value, -12));
test('division and decimals', () => eq(calc.evaluate('7.5/2').value, 3.75));
test('power is right associative', () => eq(calc.evaluate('2^3^2').value, 512));
test('percent divides by 100', () => eq(calc.evaluate('50%').value, 0.5));
test('factorial', () => eq(calc.evaluate('5!').value, 120));
test('square root', () => eq(calc.evaluate('sqrt(81)').value, 9));
test('degrees sine', () => eq(calc.clean(calc.evaluate('sin(30)', { deg: true }).value), 0.5));
test('radians cosine', () => eq(calc.clean(calc.evaluate('cos(0)', { deg: false }).value), 1));
test('pi constant', () => assert(Math.abs(calc.evaluate('π').value - Math.PI) < 1e-12));
test('divide by zero is an error', () => eq(calc.evaluate('4/0').ok, false));
test('unknown function is an error', () => eq(calc.evaluate('nope(2)').ok, false));
test('incomplete expression is an error', () => eq(calc.evaluate('4+').ok, false));
test('sqrt of negative is an error', () => eq(calc.evaluate('sqrt(-4)').ok, false));
test('format adds thousands separators', () => eq(calc.format(1234567), '1,234,567'));
test('format keeps small decimals', () => eq(calc.format(0.25), '0.25'));

console.log('\nVirtual file system');
A.fs.load();
test('home folder exists', () => eq(A.fs.isDir('/Users/aurora'), true));
test('welcome file exists', () => eq(A.fs.isFile('/Users/aurora/Desktop/Welcome.txt'), true));
test('resolve relative path', () => eq(A.fs.resolve('/Users/aurora', 'Desktop'), '/Users/aurora/Desktop'));
test('resolve parent path', () => eq(A.fs.resolve('/Users/aurora/Documents', '../Desktop'), '/Users/aurora/Desktop'));
test('mkdir creates a nested folder', () => {
  A.fs.mkdir('/Users/aurora/Projects/test/deep', true);
  eq(A.fs.isDir('/Users/aurora/Projects/test/deep'), true);
});
test('write and read text', () => {
  A.fs.write('/Users/aurora/Projects/test/hello.txt', 'hello world');
  eq(A.fs.read('/Users/aurora/Projects/test/hello.txt'), 'hello world');
});
test('append text', () => {
  A.fs.write('/Users/aurora/Projects/test/hello.txt', ' again', true);
  eq(A.fs.read('/Users/aurora/Projects/test/hello.txt'), 'hello world again');
});
test('copy file keeps content', () => {
  A.fs.copy('/Users/aurora/Projects/test/hello.txt', '/Users/aurora/Projects/test/copy.txt');
  eq(A.fs.read('/Users/aurora/Projects/test/copy.txt'), 'hello world again');
});
test('rename file', () => {
  A.fs.rename('/Users/aurora/Projects/test/copy.txt', 'renamed.txt');
  eq(A.fs.exists('/Users/aurora/Projects/test/renamed.txt'), true);
  eq(A.fs.exists('/Users/aurora/Projects/test/copy.txt'), false);
});
test('search finds files', () => {
  const hits = A.fs.search('renamed', '/Users/aurora');
  assert(hits.some((h) => h.name === 'renamed.txt'));
});
test('remove empty folder', () => {
  A.fs.mkdir('/Users/aurora/Projects/victim');
  A.fs.rm('/Users/aurora/Projects/victim', false);
  eq(A.fs.exists('/Users/aurora/Projects/victim'), false);
});
test('remove non-empty folder needs -r', () => {
  assert.throws(() => A.fs.rm('/Users/aurora/Projects/test', false));
  A.fs.rm('/Users/aurora/Projects/test', true);
  eq(A.fs.exists('/Users/aurora/Projects/test'), false);
});
test('trash keeps a copy in .Trash', () => {
  A.fs.write('/Users/aurora/Desktop/temp.txt', 'bye');
  A.fs.trash('/Users/aurora/Desktop/temp.txt');
  eq(A.fs.exists('/Users/aurora/Desktop/temp.txt'), false);
  const trash = A.fs.list('/Users/aurora/.Trash');
  assert(trash.some((f) => f.name.indexOf('temp') === 0));
});
test('path traversal is normalised', () => eq(A.fs.resolve('/Users/aurora', '../../etc'), '/etc'));
test('cannot delete home', () => assert.throws(() => A.fs.rm('/Users/aurora', true)));

console.log('\nShell helpers and icons');
test('format bytes', () => eq(A.util.bytes(2048), '2.0 KB'));
test('date key padding', () => eq(A.util.dateKey(new Date(2026, 0, 5)), '2026-01-05'));
test('default settings include a wallpaper', () => eq(A.DEFAULT_SETTINGS.wallpaper.id, 'sonoma'));
test('all app icons render SVG', () => {
  ['finder', 'safari', 'notes', 'calendar', 'photos', 'music', 'terminal', 'calculator', 'clock', 'appstore', 'settings'].forEach((id) => {
    const svg = A.icons.get(id);
    assert(svg.indexOf('<svg') === 0, id + ' is not svg');
    assert(svg.indexOf('</svg>') !== -1, id + ' is not closed');
  });
});
test('calendar icon keeps the app tile', () => {
  const svg = A.icons.get('calendar');
  assert(svg.indexOf('calDay') !== -1, 'calendar icon should carry the day text');
});
test('settings default merge keeps nested values', () => {
  const merged = A.merge(A.DEFAULT_SETTINGS, { dock: { size: 60 } });
  eq(merged.dock.size, 60);
  eq(merged.dock.magnify, true);
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed) {
  console.log('\nFailures:\n' + failures.join('\n'));
  process.exit(1);
}
process.exit(0);
