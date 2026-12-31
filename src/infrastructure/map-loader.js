// Builds a World from a folder in maps/.
//
// readJson(path) is passed in so this works both in the browser (fetch) and in
// the tests (files on disk).

import { linkConnection } from '../domain/connection.js';
import { World } from '../domain/world.js';
import { readTopology } from './topology-reader.js';

export async function loadWorld(folder, readJson) {
  const map = await readJson(`${folder}/map.json`);
  const [topology, links] = await Promise.all([
    readJson(`${folder}/${map.topology}`),
    readJson(`${folder}/${map.links}`),
  ]);
  const { territories, connections } = readTopology(topology, map);

  return new World({
    name: map.name,
    territories,
    connections: [...connections, ...links.map(linkConnection)],
  });
}
