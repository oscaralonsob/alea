import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { assignColours } from '../src/ui/colours.js';
import { loadMap } from '../src/infrastructure/map-loader.js';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const { world: spain, shapes } = await loadMap('maps/spain', readJson);
const links = await readJson('maps/spain/links.json');

const find = (name) => spain.territories.find((t) => t.name === name).id;
const connection = (a, b) => spain.neighboursOf(find(a)).find((n) => n.id === find(b));

test('has every municipality', () => {
  assert.equal(spain.size, 8131);
});

test('every territory has a province, to tell apart towns with the same name', () => {
  assert.ok(spain.territories.every((t) => t.region));
  const regions = spain.territories.filter((t) => t.name === 'Mieres').map((t) => t.region);
  assert.deepEqual(regions.sort(), ['Asturias', 'Girona']);
});

test('every territory has a shape to draw', () => {
  assert.ok(spain.territories.every((t) => shapes.get(t.id).kind === 'territory'));
});

test('no two towns that share a border start with the same colour', () => {
  const colours = assignColours(spain);
  for (const { id } of spain.territories) {
    for (const neighbour of spain.neighboursOf(id)) {
      if (neighbour.kind === 'border') assert.notEqual(colours.get(id), colours.get(neighbour.id));
    }
  }
});

test('Gibraltar is on the map file, but is not a territory', () => {
  assert.ok(!spain.territories.some((t) => t.name === 'Gibraltar'));
});

test('every territory can be reached, so a game can finish', () => {
  assert.equal(spain.groups().length, 1);
});

test('towns that share a border are neighbours', () => {
  assert.equal(connection('Palma', 'Calvià').kind, 'border');
});

test('Hacinas is reached through shared land', () => {
  assert.equal(connection('Hacinas', 'Salas de los Infantes').kind, 'shared-land');
});

test('the name of each link matches its two territories', () => {
  assert.equal(links.length, 19);
  for (const { name, from, to } of links) {
    assert.equal(name, `${spain.territory(from).name} – ${spain.territory(to).name}`);
  }
});

test('Palma rarely looks at Barcelona, but Ceuta counts as next to Algeciras', () => {
  assert.ok(connection('Palma', 'Barcelona').weight < 0.02);
  assert.equal(connection('Ceuta', 'Algeciras').weight, 1);
});
