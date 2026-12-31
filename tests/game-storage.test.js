import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameStorage } from '../src/infrastructure/game-storage.js';
import { battle } from './helpers.js';

function fakeStorage(content = {}) {
  return () => ({
    getItem: (key) => content[key] ?? null,
    setItem: (key, value) => { content[key] = value; },
  });
}

test('a saved game can be loaded', () => {
  const storage = new GameStorage('test', fakeStorage());
  const battles = [battle('a', 'b'), battle('c', 'b', 'defender')];
  assert.equal(storage.save(battles), true);
  assert.deepEqual(storage.load(), battles);
});

test('without a saved game there are no battles', () => {
  assert.deepEqual(new GameStorage('test', fakeStorage()).load(), []);
});

test('each map has its own game', () => {
  const browser = fakeStorage();
  new GameStorage('one', browser).save([battle('a', 'b')]);
  assert.deepEqual(new GameStorage('two', browser).load(), []);
});

test('a game that cannot be read is reported, not ignored', () => {
  assert.throws(() => new GameStorage('test', fakeStorage({ 'alea.test': '{oops' })).load());
  assert.throws(() => new GameStorage('test', fakeStorage({ 'alea.test': '{"version":99,"battles":[]}' })).load());
});

test('saving says when it does not work', () => {
  const full = () => ({ setItem: () => { throw new Error('full'); } });
  const blocked = () => { throw new Error('blocked'); };
  assert.equal(new GameStorage('test', full).save([]), false);
  assert.equal(new GameStorage('test', blocked).save([]), false);
});
