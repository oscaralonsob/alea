// Loads a folder from maps/: the World to play on, and the shapes and
// borders to draw it.
//
// readJson(path) is passed in so this works both in the browser (fetch) and in
// the tests (files on disk).

import { linkConnection } from '../domain/connection.js';
import { World } from '../domain/world.js';
import { readBorders, readShapes } from './shape-reader.js';
import { readTopology } from './topology-reader.js';

export async function loadMap(folder, readJson) {
  const map = await readJson(`${folder}/map.json`);
  const [topology, links] = await Promise.all([
    readJson(`${folder}/${map.topology}`),
    readJson(`${folder}/${map.links}`),
  ]);
  const { territories, connections } = readTopology(topology, map);

  const world = new World({
    name: map.name,
    territories,
    connections: [...connections, ...links.map(linkConnection)],
  });
  return { world, shapes: readShapes(topology, map), borders: readBorders(topology, map) };
}
