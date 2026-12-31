// A battle is an event: something that already happened and never changes. It
// keeps the winner as well as the dice, so old games stay the same even if the
// rules change later.

import { rollDice, total } from './dice.js';

export const DICE_PER_SIDE = 3;

export const Side = Object.freeze({ ATTACKER: 'attacker', DEFENDER: 'defender' });

// attacker and defender are territory ids.
export function fight({ attacker, defender }, random) {
  const attackerDice = rollDice(DICE_PER_SIDE, random);
  const defenderDice = rollDice(DICE_PER_SIDE, random);
  return Object.freeze({
    attacker,
    defender,
    attackerDice,
    defenderDice,
    winner: decideWinner(attackerDice, defenderDice),
  });
}

// The highest total wins. The defender wins ties.
export function decideWinner(attackerDice, defenderDice) {
  return total(attackerDice) > total(defenderDice) ? Side.ATTACKER : Side.DEFENDER;
}
