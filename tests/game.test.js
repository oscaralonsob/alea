import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game } from '../src/domain/game.js';
import { battle, seededRandom, smallWorld } from './helpers.js';

const gameWith = (...battles) => new Game(smallWorld(), { battles });
const owners = (game) => ['a', 'b', 'c', 'd'].map((id) => game.ownerOf(id)).join('');

test('every territory starts as its own empire', () => {
  const game = new Game(smallWorld());
  assert.equal(owners(game), 'abcd');
  assert.equal(game.empires.length, 4);
});

test('a successful attack takes only the territory that was attacked', () => {
  const game = gameWith(battle('b', 'c'), battle('a', 'b'));
  assert.equal(owners(game), 'aabd'); // c still belongs to empire b
  assert.deepEqual(game.empires[0], { id: 'a', size: 2 });
});

test('a failed attack changes nothing, but is recorded', () => {
  const game = gameWith(battle('a', 'b', 'defender'));
  assert.equal(owners(game), 'abcd');
  assert.equal(game.battles.length, 1);
});

test('only enemy neighbours can be attacked', () => {
  assert.throws(() => gameWith(battle('a', 'c')), /cannot attack/);
  assert.throws(() => gameWith(battle('a', 'b'), battle('b', 'a')), /cannot attack/);
});

test('any past moment can be recreated without changing the game', () => {
  const game = gameWith(battle('a', 'b'), battle('c', 'b'));
  assert.equal(owners(game.after(0)), 'abcd');
  assert.equal(owners(game.after(1)), 'aacd');
  assert.equal(owners(game), 'accd');
});

test('the game finishes when one empire owns everything', () => {
  assert.equal(gameWith(battle('a', 'b'), battle('b', 'c')).isFinished, false);
  const finished = gameWith(battle('a', 'b'), battle('b', 'c'), battle('c', 'd'));
  assert.equal(finished.isFinished, true);
  assert.deepEqual(finished.empires, [{ id: 'a', size: 4 }]);
  assert.throws(() => finished.playBattle(), /finished/);
});

test('playing a battle uses the chosen fighters and records the result', () => {
  const rolls = [0.9, 0.9, 0.9, 0, 0, 0];
  const game = new Game(smallWorld(), {
    random: () => rolls.shift(),
    chooseFight: () => ({ attacker: 'b', defender: 'c' }),
  });
  assert.deepEqual(game.playBattle(), battle('b', 'c'));
  assert.deepEqual(game.battles, [battle('b', 'c')]);
  assert.equal(owners(game), 'abbd');
});

test('a whole random game finishes, and its saved battles recreate it', () => {
  const game = new Game(smallWorld(), { random: seededRandom(5) });
  while (!game.isFinished) game.playBattle();

  const saved = JSON.parse(JSON.stringify(game.battles));
  const copy = new Game(smallWorld(), { battles: saved });
  assert.equal(owners(copy), owners(game));
  assert.deepEqual(copy.battles, game.battles);
});

test('an empire can attack from any of its territories', () => {
  const game = gameWith(battle('b', 'c'));
  assert.deepEqual(game.territoriesOf('b'), ['b', 'c']);
  assert.deepEqual(game.targetsOf('b'), [
    { id: 'a', chance: 0.5, routes: [{ from: 'b', kind: 'border', km: undefined }] },
    { id: 'd', chance: 0.5, routes: [{ from: 'c', kind: 'sea', km: 200 }] },
  ]);
});

test('territories without enemies do not count for the chances', () => {
  const game = gameWith(battle('a', 'b'));
  assert.deepEqual(game.targetsOf('a').map(({ id, chance }) => [id, chance]), [['c', 1]]);
});

test('the winner of the game has no targets', () => {
  assert.deepEqual(gameWith(battle('a', 'b'), battle('b', 'c'), battle('c', 'd')).targetsOf('a'), []);
});
