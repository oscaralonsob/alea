// Shows the chosen town, its empire and everyone it can fight.

const REASONS = {
  border: () => 'border',
  'shared-land': () => 'shared land',
  sea: ({ km }) => `by sea, ${km.toLocaleString('en')} km`,
  bridge: ({ km }) => `bridge, ${km} km`,
  enclave: ({ km }) => `enclave, ${km} km`,
};

export function showPrompt(panel) {
  panel.replaceChildren(element('p', 'note', 'Click a town on the map to see its empire and who it can fight.'));
}

// town: { name, region, empire }. enemies: { id, name, kind, km, chance }.
export function showTerritory(panel, town, enemies, onSelect) {
  const rows = [...enemies]
    .sort((a, b) => b.chance - a.chance || a.name.localeCompare(b.name, 'es'))
    .map((enemy) => row(enemy, onSelect));

  panel.replaceChildren(
    element('h2', '', town.name),
    element('p', 'region', town.region ?? ''),
    element('p', 'owner', town.empire),
    element('p', 'note', explain(enemies.length)),
    element('ul', '', ...rows),
  );
  panel.scrollTop = 0;
}

export function percentage(chance) {
  const value = chance * 100;
  if (value < 0.01) return '<0.01%';
  if (value < 1) return `${value.toFixed(2)}%`;
  return `${value.toFixed(value < 10 ? 1 : 0)}%`;
}

function explain(count) {
  if (count === 0) return 'It cannot fight now: all its neighbours belong to its own empire.';
  const enemies = count === 1 ? 'one enemy' : `${count} enemies`;
  return `It can attack ${enemies}. The percentage is the chance of each one being the target if this town attacks.`;
}

function row(enemy, onSelect) {
  const button = element('button', `neighbour ${enemy.kind}`,
    element('span', 'name', enemy.name),
    element('span', 'reason', REASONS[enemy.kind](enemy)),
    element('span', 'chance', percentage(enemy.chance)));
  button.type = 'button';
  button.addEventListener('click', () => onSelect(enemy.id));
  return element('li', '', button);
}

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
