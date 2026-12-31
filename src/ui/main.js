// Starting point of the page: loads the map and connects the pieces.

import { withChances } from '../domain/connection.js';
import { loadMap } from '../infrastructure/map-loader.js';
import { MapView } from './map-view.js';
import { setUpSearch } from './search.js';
import { showTerritory } from './territory-panel.js';

const $ = (id) => document.getElementById(id);

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

async function start() {
  const { world, shapes } = await loadMap('maps/spain', fetchJson);

  const view = new MapView($('map'), {
    shapes,
    links: linksOf(world),
    onSelect: (id) => id && select(id),
    onHover: (id, point) => showTooltip(id && world.territory(id), point),
  });

  function select(id, { focus = false } = {}) {
    const neighbours = withChances(world.neighboursOf(id))
      .map((neighbour) => ({ ...neighbour, name: world.territory(neighbour.id).name }));
    view.highlight(id, neighbours);
    if (focus) view.focus([id, ...neighbours.filter((n) => !n.km).map((n) => n.id)]);
    showTerritory($('territory'), world.territory(id), neighbours, selectAndFocus);
  }
  const selectAndFocus = (id) => select(id, { focus: true });

  setUpSearch({ input: $('search'), list: $('results'), territories: world.territories, onSelect: selectAndFocus });
  $('zoom-in').addEventListener('click', () => view.zoom(1.6));
  $('zoom-out').addEventListener('click', () => view.zoom(1 / 1.6));
  $('zoom-reset').addEventListener('click', () => view.reset());
  $('search').disabled = false;
  $('message').hidden = true;
}

function linksOf(world) {
  return world.territories.flatMap(({ id }) =>
    world.neighboursOf(id).filter((n) => n.km && id < n.id).map((n) => [id, n.id]));
}

function showTooltip(territory, [x, y]) {
  const tooltip = $('tooltip');
  tooltip.hidden = !territory;
  if (!territory) return;
  tooltip.textContent = `${territory.name} (${territory.region})`;
  const left = Math.min(x + 14, $('map').clientWidth - tooltip.offsetWidth - 8);
  tooltip.style.translate = `${left}px ${y + 18}px`;
}

start().catch((error) => {
  console.error(error);
  $('message').textContent = 'The map could not be loaded. Check your connection and reload the page.';
});
