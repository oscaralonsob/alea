// Colours for the map. They live in styles.css, so the page and the canvas
// always match.

const EMPIRE_COLOURS = 10;

export function readColours(element) {
  const style = getComputedStyle(element);
  const read = (name) => style.getPropertyValue(`--${name}`).trim();
  const names = [
    'paper', 'ink', 'sea', 'shared-land', 'outside', 'inner-border', 'frame', 'link', 'selected',
    'border-neighbour', 'shared-land-neighbour', 'link-neighbour',
  ];
  return {
    ...Object.fromEntries(names.map((name) => [name, read(name)])),
    empires: Array.from({ length: EMPIRE_COLOURS }, (_, i) => read(`empire-${i}`)),
  };
}

// Gives each territory a colour number that the ones at its border do not have. It is
// always the same for the same map. The colour of an empire is the one of the
// territory where it started.
export function assignColours(world, count = EMPIRE_COLOURS) {
  const neighbours = new Map(world.territories.map(({ id }) => [id, world.neighboursOf(id)]));
  const result = new Map();
  const mostConnectedFirst = [...neighbours.keys()].sort((a, b) => neighbours.get(b).length - neighbours.get(a).length);
  mostConnectedFirst.forEach((id, i) => {
    const coloursOf = (list) => new Set(list.map((n) => result.get(n.id)));
    const used = coloursOf(neighbours.get(id));
    // Up to 16 towns can meet at the same shared land: too many for 10 colours.
    const usedAtBorder = coloursOf(neighbours.get(id).filter((n) => n.kind !== 'shared-land'));
    const start = (i * 7) % count; // so that all the colours are used equally
    const options = Array.from({ length: count }, (_, k) => (start + k) % count);
    result.set(id, options.find((c) => !used.has(c)) ?? options.find((c) => !usedAtBorder.has(c)) ?? start);
  });
  return result;
}
