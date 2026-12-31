// random is a function that returns a number from 0 (included) to 1 (not
// included), like Math.random. It is passed in so that tests can fix the result.

export const SIDES = 6;

export function rollDice(count, random) {
  return Array.from({ length: count }, () => 1 + Math.floor(random() * SIDES));
}

export function total(dice) {
  return dice.reduce((sum, value) => sum + value, 0);
}
