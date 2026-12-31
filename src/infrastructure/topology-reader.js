// Finds territories and land neighbours in a TopoJSON map.
//
// TopoJSON stores each border line ("arc") once, and every shape that touches
// it refers to it by number. So two shapes using the same arc are neighbours.

import { ConnectionKind, landConnection } from '../domain/connection.js';
import { ShapeKind, shapesIn, shapeKind } from './map-settings.js';

export function readTopology(topology, settings) {
  const kindOf = (id) => shapeKind(id, settings);
  const isSharedLand = (id) => kindOf(id) === ShapeKind.SHARED_LAND;
  const shapes = shapesIn(topology, settings.layer).filter((s) => kindOf(s.id) !== ShapeKind.OUTSIDE);
  const regionOf = regionFinder(topology, settings);
  const territories = shapes
    .filter((shape) => !isSharedLand(shape.id))
    .map((shape) => ({ id: shape.id, name: shape.properties.name, region: regionOf(shape.id) }));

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

// The id of a town starts with the id of its region: 07040 (Palma) is in 07.
function regionFinder(topology, { regionLayer }) {
  if (!regionLayer) return () => null;
  const regions = shapesIn(topology, regionLayer);
  const length = regions[0].id.length;
  const names = new Map(regions.map((region) => [region.id, region.properties.name]));
  return (id) => names.get(id.slice(0, length)) ?? null;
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
