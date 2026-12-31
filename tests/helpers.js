import { World } from '../src/domain/world.js';

// Four territories in a row: a - b - c - d. The last border is a long sea route.
export function smallWorld() {
  return new World({
    name: 'Test',
    territories: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id })),
    connections: [
      { from: 'a', to: 'b', kind: 'border', weight: 1 },
      { from: 'b', to: 'c', kind: 'border', weight: 1 },
      { from: 'c', to: 'd', kind: 'sea', km: 200, weight: 0.01 },
    ],
  });
}

// A battle with a known result.
export function battle(attacker, defender, winner = 'attacker') {
  const [high, low] = [[6, 6, 6], [1, 1, 1]];
  return winner === 'attacker'
    ? { attacker, defender, attackerDice: high, defenderDice: low, winner }
    : { attacker, defender, attackerDice: low, defenderDice: high, winner };
}

// Random numbers that are always the same for the same seed.
export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
