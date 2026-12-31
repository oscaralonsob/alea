// Decides who fights next. A matchmaker is any function that takes a game and
// returns { attacker, defender }, so another one could ask the players instead.

import { withChances } from './connection.js';

export function randomMatchmaker(random) {
  return (game) => {
    const candidates = game.world.territories.filter(({ id }) => game.enemiesOf(id).length > 0);
    const attacker = candidates[Math.floor(random() * candidates.length)].id;
    return { attacker, defender: pickTarget(game.enemiesOf(attacker), random) };
  };
}

// Close enemies are more likely than those across the sea.
export function pickTarget(enemies, random) {
  let remaining = random();
  for (const { id, chance } of withChances(enemies)) {
    remaining -= chance;
    if (remaining < 0) return id;
  }
  return enemies.at(-1).id; // only reached because of decimal rounding
}
