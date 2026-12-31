// How two territories are joined, and how likely that makes a battle.

export const ConnectionKind = Object.freeze({
  BORDER: 'border',
  SHARED_LAND: 'shared-land',
  SEA: 'sea',
  BRIDGE: 'bridge',
  ENCLAVE: 'enclave',
});

// Up to this distance, a link counts as much as a land border.
export const NEARBY_KM = 20;

export function linkWeight(km) {
  if (!(km > 0)) throw new Error(`Invalid link distance: ${km}`);
  return Math.min(1, (NEARBY_KM / km) ** 2);
}

export function landConnection(from, to, kind) {
  return Object.freeze({ from, to, kind, weight: 1 });
}

export function linkConnection({ from, to, kind, km }) {
  return Object.freeze({ from, to, kind, km, weight: linkWeight(km) });
}

// Adds to each neighbour the chance (0 to 1) of being the one attacked.
export function withChances(neighbours) {
  const total = neighbours.reduce((sum, { weight }) => sum + weight, 0);
  return neighbours.map((neighbour) => ({ ...neighbour, chance: neighbour.weight / total }));
}
