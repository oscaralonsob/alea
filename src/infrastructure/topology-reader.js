// Finds territories and land neighbours in a TopoJSON map.
//
// TopoJSON stores each border line ("arc") once, and every shape that touches
// it refers to it by number. So two shapes using the same arc are neighbours.

import { ConnectionKind, landConnection } from '../domain/connection.js';

export function readTopology(topology, { layer, sharedLandPrefix, ignoredIds = [] }) {
  const allShapes = topology.objects[layer]?.geometries;
  if (!allShapes) throw new Error(`The map has no layer called "${layer}"`);
  const shapes = allShapes.filter((shape) => !ignoredIds.includes(shape.id));

  const isSharedLand = (id) => Boolean(sharedLandPrefix) && id.startsWith(sharedLandPrefix);
  const territories = shapes
    .filter((shape) => !isSharedLand(shape.id))
    .map((shape) => ({ id: shape.id, name: shape.properties.name }));

  const connections = new Map();
  const connect = (a, b, kind) => {
    const [from, to] = [a, b].sort();
    const key = `${from}|${to}`;
    if (!connections.has(key)) connections.set(key, landConnection(from, to, kind));
  };

  const townsAround = new Map(); // shared land id -> towns that touch it
  for (const [a, b] of touchingPairs(shapes)) {
    if (isSharedLand(a) && isSharedLand(b)) continue;
    if (isSharedLand(a)) addTo(townsAround, a, b);
    else if (isSharedLand(b)) addTo(townsAround, b, a);
    else connect(a, b, ConnectionKind.BORDER);
  }

  // Second, so that a pair with a real border keeps it.
  for (const towns of townsAround.values()) {
    for (const [a, b] of pairs([...towns])) connect(a, b, ConnectionKind.SHARED_LAND);
  }

  return { territories, connections: [...connections.values()] };
}

function touchingPairs(shapes) {
  const shapesByArc = new Map();
  for (const shape of shapes) {
    for (const arc of arcsOf(shape)) addTo(shapesByArc, arc, shape.id);
  }
  return [...shapesByArc.values()].flatMap((ids) => pairs([...ids]));
}

// A negative number means "the same arc, drawn backwards": ~n gives its number.
function arcsOf(shape) {
  return (shape.arcs ?? []).flat(Infinity).map((arc) => (arc < 0 ? ~arc : arc));
}

function pairs(items) {
  return items.flatMap((a, i) => items.slice(i + 1).map((b) => [a, b]));
}

function addTo(map, key, value) {
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(value);
}
