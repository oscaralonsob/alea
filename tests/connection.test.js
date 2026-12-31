import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkWeight, withChances } from '../src/domain/connection.js';

test('a link up to 20 km weighs the same as a border', () => {
  assert.equal(linkWeight(2), 1);
  assert.equal(linkWeight(20), 1);
});

test('the weight drops quickly with the distance', () => {
  assert.equal(linkWeight(40), 0.25);
  assert.equal(linkWeight(80), 0.0625);
});

test('a long link is never impossible', () => {
  assert.ok(linkWeight(1300) > 0);
});

test('a distance must be a positive number', () => {
  assert.throws(() => linkWeight(0));
  assert.throws(() => linkWeight(undefined));
});

test('the chances of all neighbours add up to 1', () => {
  assert.deepEqual(
    withChances([{ id: 'a', weight: 1 }, { id: 'b', weight: 0.25 }]),
    [{ id: 'a', weight: 1, chance: 0.8 }, { id: 'b', weight: 0.25, chance: 0.2 }],
  );
});

test('a distant neighbour is certain when it is the only one', () => {
  assert.equal(withChances([{ id: 'a', weight: 0.001 }])[0].chance, 1);
});
