// The board: which territories exist and which ones can fight each other.
// It never changes during a game. Who owns each territory belongs to the game.

export class World {
  #territories = new Map();
  #neighbours = new Map();

  constructor({ name, territories, connections }) {
    this.name = name;
    for (const territory of territories) this.#addTerritory(territory);
    for (const connection of connections) this.#connect(connection);
  }

  get size() {
    return this.#territories.size;
  }

  get territories() {
    return [...this.#territories.values()];
  }

  territory(id) {
    const territory = this.#territories.get(id);
    if (!territory) throw new Error(`Unknown territory: ${id}`);
    return territory;
  }

  // List of { id, kind, weight }, plus km for links.
  neighboursOf(id) {
    this.territory(id);
    return [...this.#neighbours.get(id).values()];
  }

  // Groups of territories that can reach each other, largest first.
  // A game can only finish if there is exactly one group.
  groups() {
    const seen = new Set();
    const groups = [];
    for (const start of this.#territories.keys()) {
      if (seen.has(start)) continue;
      seen.add(start);
      const group = [start];
      for (const id of group) {
        for (const next of this.#neighbours.get(id).keys()) {
          if (seen.has(next)) continue;
          seen.add(next);
          group.push(next);
        }
      }
      groups.push(group);
    }
    return groups.sort((a, b) => b.length - a.length);
  }

  #addTerritory({ id, name, region = null }) {
    if (this.#territories.has(id)) throw new Error(`Duplicate territory: ${id}`);
    this.#territories.set(id, Object.freeze({ id, name, region }));
    this.#neighbours.set(id, new Map());
  }

  #connect({ from, to, ...details }) {
    this.territory(from);
    this.territory(to);
    if (from === to) throw new Error(`Territory connected to itself: ${from}`);
    if (this.#neighbours.get(from).has(to)) throw new Error(`Duplicate connection: ${from} - ${to}`);
    this.#neighbours.get(from).set(to, Object.freeze({ id: to, ...details }));
    this.#neighbours.get(to).set(from, Object.freeze({ id: from, ...details }));
  }
}
