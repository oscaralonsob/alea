import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readTopology } from '../src/infrastructure/topology-reader.js';

const shape = (id, ...arcs) => ({ type: 'Polygon', id, properties: { name: id }, arcs: [arcs] });
const read = (...geometries) =>
  readTopology({ objects: { towns: { geometries } } }, { layer: 'towns', sharedLandPrefix: '53' });
const summary = ({ connections }) => connections.map((c) => `${c.from}-${c.to} ${c.kind}`);

test('two shapes that use the same border line are neighbours', () => {
  assert.deepEqual(summary(read(shape('01', 0, 1), shape('02', ~1, 2), shape('03', 3))), ['01-02 border']);
});

test('shared land is not a territory, but connects the towns around it', () => {
  const result = read(shape('01', 0), shape('02', 1), shape('53', ~0, ~1));
  assert.deepEqual(result.territories.map((t) => t.id), ['01', '02']);
  assert.deepEqual(summary(result), ['01-02 shared-land']);
});

test('a real border wins over shared land', () => {
  const result = read(shape('53', ~0, ~1), shape('01', 0, 2), shape('02', 1, ~2));
  assert.deepEqual(summary(result), ['01-02 border']);
});
