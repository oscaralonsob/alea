// Starting point of the page: loads the map and the saved game, and connects
// the buttons.

import { Game } from '../domain/game.js';
import { GameStorage } from '../infrastructure/game-storage.js';
import { loadMap } from '../infrastructure/map-loader.js';
import { readColours } from './colours.js';
import { GamePage } from './game-page.js';
import { setUpSearch } from './search.js';

const $ = (id) => document.getElementById(id);

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

// Continues the saved game or, if there is none, starts a new one.
function openGame(world, storage) {
  try {
    return new Game(world, { battles: storage.load() });
  } catch (error) {
    console.error(error);
    showNotice('The saved game could not be read, so this is a new one. Your next battle will replace it.');
    return new Game(world);
  }
}

function showNotice(text) {
  $('notice').textContent = text;
  $('notice').hidden = false;
}

async function start() {
  const { world, shapes, borders } = await loadMap('maps/spain', fetchJson);
  const storage = new GameStorage('spain', () => localStorage);
  const page = new GamePage({
    game: openGame(world, storage),
    shapes,
    borders,
    colours: readColours(document.documentElement),
    elements: {
      map: $('map'),
      tooltip: $('tooltip'),
      panel: $('territory'),
      legend: $('legend'),
      play: $('play'),
      previous: $('previous'),
      next: $('next'),
      position: $('position'),
      last: $('last'),
      status: $('status'),
      attacker: $('attacker'),
      defender: $('defender'),
      result: $('result'),
      newGame: $('new-game'),
    },
    onBattle(game) {
      if (storage.save(game.battles)) $('notice').hidden = true;
      else showNotice('This browser could not save the game. If you close the page, you will lose the latest battles.');
    },
  });

  $('play').addEventListener('click', () => page.playBattle());
  $('previous').addEventListener('click', () => page.previous());
  $('next').addEventListener('click', () => page.next());
  $('position').addEventListener('change', (event) => page.goTo(event.target.valueAsNumber));
  $('new-game').addEventListener('click', (event) => {
    if (event.currentTarget.getAttribute('aria-disabled') === 'true') return;
    if (!confirm('Start a new game? All the battles of this one will be deleted.')) return;
    storage.save([]);
    page.open(new Game(world));
  });
  $('zoom-in').addEventListener('click', () => page.view.zoom(1.6));
  $('zoom-out').addEventListener('click', () => page.view.zoom(1 / 1.6));
  $('zoom-reset').addEventListener('click', () => page.view.reset());
  setUpSearch({
    input: $('search'),
    list: $('results'),
    territories: world.territories,
    onSelect: (id) => page.select(id, { focus: true }),
  });
  $('search').disabled = false;
  $('tray').hidden = false;
  $('message').hidden = true;
}

start().catch((error) => {
  console.error(error);
  $('message').textContent = 'The map could not be loaded. Check your connection and reload the page.';
});
