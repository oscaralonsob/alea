// Turns a TopoJSON map into flat shapes, ready to draw.
//
// Returns a Map: id -> { kind, rings, bounds, inset }. A ring is a closed line
// of [x, y] points; y grows downwards, as on a screen. One unit is one degree
// of longitude.

import { shapeKind, shapesIn } from './map-settings.js';

export function readShapes(topology, settings) {
  const lines = readLines(topology);
  const shapes = new Map();
  for (const shape of shapesIn(topology, settings.layer)) {
    const inset = settings.insets?.find((i) => i.idPrefixes.some((p) => shape.id.startsWith(p)));
    const move = inset?.move ?? { x: 0, y: 0 };
    const rings = ringsOf(shape).map((arcs) =>
      joinLines(arcs, lines).map(([x, y]) => [x + move.x, y + move.y]));
    shapes.set(shape.id, {
      kind: shapeKind(shape.id, settings),
      rings,
      bounds: boundsOf(rings.flat()),
      inset: inset?.name ?? null,
    });
  }
  return shapes;
}

export function boundsOf(points) {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    bounds.left = Math.min(bounds.left, x);
    bounds.top = Math.min(bounds.top, y);
    bounds.right = Math.max(bounds.right, x);
    bounds.bottom = Math.max(bounds.bottom, y);
  }
  return bounds;
}

// Each point is stored as the difference from the previous one.
function readLines({ arcs, transform }) {
  const { scale, translate } = transform;
  return arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return project(x * scale[0] + translate[0], y * scale[1] + translate[1]);
    });
  });
}

// Mercator projection.
function project(longitude, latitude) {
  const radians = (latitude * Math.PI) / 180;
  return [longitude, (-180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + radians / 2))];
}

function ringsOf({ type, arcs }) {
  if (type === 'Polygon') return arcs;
  if (type === 'MultiPolygon') return arcs.flat();
  return [];
}

function joinLines(arcs, lines) {
  return arcs.flatMap((arc, i) => {
    const points = arc < 0 ? lines[~arc].toReversed() : lines[arc];
    return i === 0 ? points : points.slice(1); // the first point repeats the last one
  });
}
