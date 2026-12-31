// The tray under the map: who is fighting, their dice and the result.

import { total } from '../domain/dice.js';

const FACE_TIME = 70; // ms that each face is shown while rolling
const FIRST_STOP = 450; // ms until the first die stops
const NEXT_STOP = 130; // ms between one die and the next

// Which of the 9 positions of a die have a pip, for each number.
const PIPS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export class DiceTray {
  #sides;
  #result;

  constructor({ attacker, defender, result }) {
    this.#sides = { attacker, defender };
    this.#result = result;
  }

  // fighters: { attacker, defender }, each one { town, empire, colour }.
  introduce(fighters, battle) {
    this.#result.textContent = '';
    for (const [side, element] of Object.entries(this.#sides)) {
      const { town, empire, colour } = fighters[side];
      element.hidden = false;
      element.className = `side ${side}`;
      element.style.setProperty('--empire', colour);
      element.querySelector('.town').textContent = town;
      element.querySelector('.empire').textContent = empire;
      element.querySelector('.total').textContent = '';
      element.querySelector('.dice').replaceChildren(...battle[`${side}Dice`].map(() => die()));
    }
  }

  clear() {
    this.#result.textContent = '';
    for (const element of Object.values(this.#sides)) element.hidden = true;
  }

  // The dice stop one by one, first the attacker's.
  async roll(battle) {
    const values = [...battle.attackerDice, ...battle.defenderDice];
    const dice = Object.values(this.#sides).flatMap((side) => [...side.querySelectorAll('.die')]);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now();
      const stopTime = (i) => FIRST_STOP + i * NEXT_STOP;
      while (performance.now() - start < stopTime(dice.length - 1)) {
        const elapsed = performance.now() - start;
        dice.forEach((element, i) => show(element, elapsed < stopTime(i) ? randomFace() : values[i]));
        await wait(FACE_TIME);
      }
    }
  }

  // Leaves the dice still, with the result.
  finish(battle, message) {
    for (const [side, element] of Object.entries(this.#sides)) {
      const values = battle[`${side}Dice`];
      element.querySelectorAll('.die').forEach((die, i) => show(die, values[i]));
      element.querySelector('.total').textContent = total(values);
      element.classList.add(side === battle.winner ? 'winner' : 'loser');
    }
    this.#result.textContent = message;
  }
}

export function describe(battle, attacker, defender) {
  const [ours, theirs] = [total(battle.attackerDice), total(battle.defenderDice)];
  if (battle.winner === 'attacker') return `${attacker} conquers ${defender}`;
  return ours === theirs ? `${defender} resists: a tie is enough` : `${defender} resists`;
}

function die() {
  const element = document.createElement('span');
  element.className = 'die';
  element.role = 'img';
  element.append(...Array.from({ length: 9 }, () => document.createElement('i')));
  return element;
}

function show(element, value) {
  element.ariaLabel = String(value);
  [...element.children].forEach((pip, i) => pip.classList.toggle('on', PIPS[value].includes(i)));
}

// Only for the animation: the real result is already decided by the game.
function randomFace() {
  return 1 + Math.floor(Math.random() * 6);
}

function wait(time) {
  return new Promise((resolve) => setTimeout(resolve, time));
}
