import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideWinner, fight } from '../src/domain/battle.js';
import { rollDice } from '../src/domain/dice.js';
import { seededRandom } from './helpers.js';

test('dice go from 1 to 6', () => {
  assert.deepEqual(rollDice(2, () => 0), [1, 1]);
  assert.deepEqual(rollDice(2, () => 0.999), [6, 6]);
  const seen = new Set(rollDice(1000, seededRandom(1)));
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6]);
});

test('the highest total wins', () => {
  assert.equal(decideWinner([6, 1, 1], [2, 2, 3]), 'attacker');
  assert.equal(decideWinner([1, 1, 1], [1, 1, 2]), 'defender');
});

test('the defender wins ties', () => {
  assert.equal(decideWinner([6, 1, 1], [2, 3, 3]), 'defender');
});

test('a battle keeps everything needed to show it again', () => {
  const rolls = [0.9, 0.9, 0.9, 0, 0, 0];
  assert.deepEqual(fight({ attacker: 'a', defender: 'b' }, () => rolls.shift()), {
    attacker: 'a', defender: 'b', attackerDice: [6, 6, 6], defenderDice: [1, 1, 1], winner: 'attacker',
  });
});
