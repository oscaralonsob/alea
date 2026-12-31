import assert from 'node:assert/strict';
import { test } from 'node:test';
import { World } from '../src/domain/world.js';

const territories = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase() }));
const border = (from, to) => ({ from, to, kind: 'border', weight: 1 });
const world = (connections) => new World({ name: 'Test', territories, connections });

test('a connection works in both directions', () => {
  const w = world([border('a', 'b')]);
  assert.deepEqual(w.neighboursOf('a'), [{ id: 'b', kind: 'border', weight: 1 }]);
  assert.deepEqual(w.neighboursOf('b'), [{ id: 'a', kind: 'border', weight: 1 }]);
  assert.deepEqual(w.neighboursOf('c'), []);
});

test('groups finds the territories that nobody can reach', () => {
  assert.deepEqual(world([border('a', 'b')]).groups(), [['a', 'b'], ['c']]);
  assert.equal(world([border('a', 'b'), border('b', 'c')]).groups().length, 1);
});

test('wrong connections are rejected', () => {
  assert.throws(() => world([border('a', 'x')]), /Unknown territory/);
  assert.throws(() => world([border('a', 'a')]), /itself/);
  assert.throws(() => world([border('a', 'b'), border('b', 'a')]), /Duplicate connection/);
});
