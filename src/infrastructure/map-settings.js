// What each shape of a map file is, according to the settings in its map.json.

export const ShapeKind = Object.freeze({
  TERRITORY: 'territory',
  SHARED_LAND: 'shared-land', // belongs to no single town, cannot be conquered
  OUTSIDE: 'outside', // drawn, but not part of the game
});

export function shapeKind(id, { sharedLandPrefix, ignoredIds = [] }) {
  if (ignoredIds.includes(id)) return ShapeKind.OUTSIDE;
  if (sharedLandPrefix && id.startsWith(sharedLandPrefix)) return ShapeKind.SHARED_LAND;
  return ShapeKind.TERRITORY;
}

export function shapesIn(topology, layer) {
  const shapes = topology.objects[layer]?.geometries;
  if (!shapes) throw new Error(`The map has no layer called "${layer}"`);
  return shapes;
}
