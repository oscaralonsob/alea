import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, Camera } from '../src/ui/camera.js';
import { centre, contains } from '../src/ui/geometry.js';
import { assignColours } from '../src/ui/colours.js';
import { describe } from '../src/ui/dice-tray.js';
import { search, simplify } from '../src/ui/search.js';
import { percentage, reason } from '../src/ui/empire-panel.js';
import { battle, smallWorld } from './helpers.js';

const square = (from, to) => [[from, from], [to, from], [to, to], [from, to]];
const frame = { rings: [square(0, 10), square(4, 6)], bounds: { left: 0, top: 0, right: 10, bottom: 10 } };

test('a click inside a hole is not a click on the territory', () => {
  assert.equal(contains(frame, [2, 2]), true);
  assert.equal(contains(frame, [5, 5]), false);
  assert.equal(contains(frame, [11, 5]), false);
});

test('the centre is the one of the largest part', () => {
  assert.deepEqual(centre({ rings: [square(20, 21), square(0, 10)] }), [5, 5]);
});

test('zooming keeps the point under the mouse in place', () => {
  const camera = new Camera({ left: 0, top: 0, right: 100, bottom: 100 });
  camera.resize(500, 500);
  const before = camera.toMap([200, 300]);
  camera.zoom(3, [200, 300]);
  camera.toMap([200, 300]).forEach((value, i) => assert.ok(Math.abs(value - before[i]) < 1e-9));
});

test('search ignores accents and puts the closest names first', () => {
  const entries = ['Santa Cruz de la Palma', 'Palma del Río', 'Palma'].map((name) => ({ territory: { name }, text: simplify(name) }));
  assert.deepEqual(search(entries, 'pálma').map((t) => t.name), ['Palma', 'Palma del Río', 'Santa Cruz de la Palma']);
});

test('small chances are never shown as zero', () => {
  assert.deepEqual([1, 0.0909, 0.0011, 0.00001].map(percentage), ['100%', '9.1%', '0.11%', '<0.01%']);
});

test('the camera flight starts and ends where it should', () => {
  const [from, to] = [{ x: 0, y: 0, scale: 10 }, { x: 5, y: 2, scale: 100 }];
  const close = (a, b) => Object.keys(a).forEach((key) => assert.ok(Math.abs(a[key] - b[key]) < 1e-9));
  close(between(from, to, 0), from);
  close(between(from, to, 1), to);
  close(between(from, { ...from, x: 4 }, 0.5), { ...from, x: 2 });
});

test('neighbours start with different colours', () => {
  const colours = assignColours(smallWorld(), 2);
  assert.notEqual(colours.get('a'), colours.get('b'));
  assert.notEqual(colours.get('b'), colours.get('c'));
});

test('the result of a battle is explained', () => {
  assert.equal(describe(battle('a', 'b'), 'Palma', 'Calvià'), 'Palma conquers Calvià');
  assert.equal(describe(battle('a', 'b', 'defender'), 'Palma', 'Calvià'), 'Calvià resists');
  const tie = { attackerDice: [1, 2, 3], defenderDice: [2, 2, 2], winner: 'defender' };
  assert.equal(describe(tie, 'Palma', 'Calvià'), 'Calvià resists: a tie is enough');
});

test('a border explains an attack better than a sea route', () => {
  const sea = { from: 'Palma', kind: 'sea', km: 189 };
  assert.equal(reason([sea]), 'by sea from Palma, 189 km');
  assert.equal(reason([sea, { from: 'Calvià', kind: 'border' }]), 'border');
});
