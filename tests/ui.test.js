import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Camera } from '../src/ui/camera.js';
import { centre, contains } from '../src/ui/geometry.js';
import { search, simplify } from '../src/ui/search.js';
import { percentage } from '../src/ui/territory-panel.js';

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
