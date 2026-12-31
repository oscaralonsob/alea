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
