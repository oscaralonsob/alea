// Starting point of the page: loads the map, starts a game and connects the buttons.

import { Game } from '../domain/game.js';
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

async function start() {
  const { world, shapes, borders } = await loadMap('maps/spain', fetchJson);
  const page = new GamePage({
    game: new Game(world),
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
    },
  });

  $('play').addEventListener('click', () => page.playBattle());
  $('previous').addEventListener('click', () => page.previous());
  $('next').addEventListener('click', () => page.next());
  $('position').addEventListener('change', (event) => page.goTo(event.target.valueAsNumber));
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
