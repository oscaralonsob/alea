// Shows the chosen territory and everyone it can fight.

const REASONS = {
  border: () => 'border',
  'shared-land': () => 'shared land',
  sea: ({ km }) => `by sea, ${km.toLocaleString('en')} km`,
  bridge: ({ km }) => `bridge, ${km} km`,
  enclave: ({ km }) => `enclave, ${km} km`,
};

export function showTerritory(panel, territory, neighbours, onSelect) {
  const rows = [...neighbours]
    .sort((a, b) => b.chance - a.chance || a.name.localeCompare(b.name, 'es'))
    .map((neighbour) => row(neighbour, onSelect));

  const count = neighbours.length === 1 ? '1 neighbour' : `${neighbours.length} neighbours`;
  const list = element('ul', '', ...rows);
  panel.replaceChildren(
    element('h2', '', territory.name),
    element('p', 'region', territory.region ?? ''),
    element('p', 'note', `${count}. The percentage is the chance of each one being the target if this town attacks, before any conquest.`),
    list,
  );
  panel.scrollTop = 0;
}

export function percentage(chance) {
  const value = chance * 100;
  if (value < 0.01) return '<0.01%';
  if (value < 1) return `${value.toFixed(2)}%`;
  return `${value.toFixed(value < 10 ? 1 : 0)}%`;
}

function row(neighbour, onSelect) {
  const button = element('button', `neighbour ${neighbour.kind}`,
    element('span', 'name', neighbour.name),
    element('span', 'reason', REASONS[neighbour.kind](neighbour)),
    element('span', 'chance', percentage(neighbour.chance)));
  button.type = 'button';
  button.addEventListener('click', () => onSelect(neighbour.id));
  return element('li', '', button);
}

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
