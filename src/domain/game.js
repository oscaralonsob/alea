// One game: the list of battles, and who owns each territory because of them.
//
// Ownership is never saved. It always comes from replaying the battles in order.
//
// An empire is identified by the territory where it started, even if it loses
// that territory later.

import { fight, Side } from './battle.js';
import { withChances } from './connection.js';
import { randomMatchmaker } from './matchmaker.js';

export class Game {
  #world;
  #owners = new Map(); // territory id -> empire id
  #sizes = new Map(); // empire id -> number of territories
  #battles = [];
  #random;
  #chooseFight;

  // battles: the ones already fought, to continue a saved game.
  constructor(world, { battles = [], random = Math.random, chooseFight = randomMatchmaker(random) } = {}) {
    this.#world = world;
    this.#random = random;
    this.#chooseFight = chooseFight;
    for (const { id } of world.territories) {
      this.#owners.set(id, id);
      this.#sizes.set(id, 1);
    }
    for (const battle of battles) this.#record(battle);
  }

  get world() {
    return this.#world;
  }

  get battles() {
    return [...this.#battles];
  }

  // List of { id, size }, largest first.
  get empires() {
    return [...this.#sizes].map(([id, size]) => ({ id, size })).sort((a, b) => b.size - a.size);
  }

  get isFinished() {
    return this.#sizes.size === 1;
  }

  ownerOf(id) {
    this.#world.territory(id); // fails if it does not exist
    return this.#owners.get(id);
  }

  // The neighbours that a territory can attack right now.
  enemiesOf(id) {
    const owner = this.ownerOf(id);
    return this.#world.neighboursOf(id).filter((n) => this.#owners.get(n.id) !== owner);
  }

  territoriesOf(empire) {
    return [...this.#owners].filter(([, owner]) => owner === empire).map(([id]) => id);
  }

  // Everything an empire can attack right now, from any of its territories.
  //   chance: of being the target if this empire attacks. Each territory that has
  //     enemies is equally likely to be the one that attacks.
  //   routes: the ways to get there, as { from, kind }, plus km for links.
  targetsOf(empire) {
    const attackers = this.territoriesOf(empire).filter((id) => this.enemiesOf(id).length > 0);
    const targets = new Map();
    for (const from of attackers) {
      for (const { id, kind, km, chance } of withChances(this.enemiesOf(from))) {
        if (!targets.has(id)) targets.set(id, { id, chance: 0, routes: [] });
        const target = targets.get(id);
        target.chance += chance / attackers.length;
        target.routes.push({ from, kind, km });
      }
    }
    return [...targets.values()];
  }

  playBattle() {
    if (this.isFinished) throw new Error('The game is finished');
    const battle = fight(this.#chooseFight(this), this.#random);
    this.#record(battle);
    return battle;
  }

  // The same game as it was after its first battles.
  after(count) {
    return new Game(this.#world, {
      battles: this.#battles.slice(0, count),
      random: this.#random,
      chooseFight: this.#chooseFight,
    });
  }

  #record(battle) {
    const { attacker, defender, winner } = battle;
    if (!this.enemiesOf(attacker).some((enemy) => enemy.id === defender)) {
      throw new Error(`${attacker} cannot attack ${defender}`);
    }
    if (!Object.values(Side).includes(winner)) throw new Error(`Invalid winner: ${winner}`);
    if (winner === Side.ATTACKER) this.#conquer(defender, this.#owners.get(attacker));
    this.#battles.push(battle);
  }

  #conquer(territory, empire) {
    const loser = this.#owners.get(territory);
    this.#owners.set(territory, empire);
    this.#sizes.set(empire, this.#sizes.get(empire) + 1);
    if (this.#sizes.get(loser) === 1) this.#sizes.delete(loser);
    else this.#sizes.set(loser, this.#sizes.get(loser) - 1);
  }
}
