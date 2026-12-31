// Keeps the battles of a game in the browser. They are enough to recreate it.
//
// openStorage returns the browser's localStorage. It can be full, and just asking
// for it fails if the person has blocked it.

const VERSION = 1; // change it if the format of the battles changes

export class GameStorage {
  #openStorage;
  #key;

  constructor(mapName, openStorage) {
    this.#key = `alea.${mapName}`;
    this.#openStorage = openStorage;
  }

  // Returns whether the game could be saved.
  save(battles) {
    try {
      this.#openStorage().setItem(this.#key, JSON.stringify({ version: VERSION, battles }));
      return true;
    } catch {
      return false;
    }
  }

  // The saved battles: none if there is no game. Fails if they cannot be read.
  load() {
    const text = this.#openStorage().getItem(this.#key);
    if (text === null) return [];
    const { version, battles } = JSON.parse(text);
    if (version !== VERSION || !Array.isArray(battles)) throw new Error('Unknown format of saved game');
    return battles;
  }
}
