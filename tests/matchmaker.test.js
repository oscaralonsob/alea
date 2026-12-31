import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/domain/game.js';
import { pickTarget, randomMatchmaker } from '../src/domain/matchmaker.js';
import { battle, seededRandom, smallWorld } from './helpers.js';

const attackersIn = (game) => {
  const choose = randomMatchmaker(seededRandom(7));
  return new Set(Array.from({ length: 200 }, () => choose(game).attacker));
};

test('any territory with an enemy next to it can attack', () => {
  assert.deepEqual([...attackersIn(new Game(smallWorld()))].sort(), ['a', 'b', 'c', 'd']);
});

test('a territory surrounded by its own empire never attacks', () => {
  const game = new Game(smallWorld(), { battles: [battle('a', 'b')] });
  assert.deepEqual([...attackersIn(game)].sort(), ['b', 'c', 'd']);
});

test('a distant enemy is rare next to a close one, and certain when it is alone', () => {
  const random = seededRandom(3);
  const close = { id: 'close', weight: 1 };
  const far = { id: 'far', weight: 0.01 };
  const picks = Array.from({ length: 20000 }, () => pickTarget([close, far], random));
  const rate = picks.filter((id) => id === 'far').length / picks.length;
  assert.ok(rate > 0.005 && rate < 0.015, `rate was ${rate}`);
  assert.equal(pickTarget([far], random), 'far');
});
