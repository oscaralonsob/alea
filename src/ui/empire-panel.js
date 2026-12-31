// Shows the chosen empire and everything it can attack.

// When there are several ways to reach a target, the first of these is shown.
const REASONS = {
  border: () => 'border',
  'shared-land': () => 'shared land',
  bridge: ({ from, km }) => `bridge from ${from}, ${km} km`,
  enclave: ({ from, km }) => `enclave, ${km} km from ${from}`,
  sea: ({ from, km }) => `by sea from ${from}, ${km.toLocaleString('en')} km`,
};

export function showPrompt(panel) {
  panel.replaceChildren(element('p', 'note', 'Click a town on the map to see its empire and what it can attack.'));
}

// name: of the empire. size: how many towns it has. town: the chosen one, as
// { name, region }. targets: list of { id, name, chance, routes }.
export function showEmpire(panel, { name, size, town, targets, onSelect }) {
  const rows = [...targets]
    .sort((a, b) => b.chance - a.chance || a.name.localeCompare(b.name, 'es'))
    .map((target) => row(target, onSelect));

  panel.replaceChildren(
    element('h2', '', `Empire of ${name}`),
    element('p', 'size', size === 1 ? '1 town' : `${size.toLocaleString('en')} towns`),
    element('p', 'panel-town', `Chosen town: ${town.name} (${town.region})`),
    element('p', 'note', explain(targets.length)),
    element('ul', '', ...rows),
  );
  panel.scrollTop = 0;
}

export function reason(routes) {
  const kind = Object.keys(REASONS).find((k) => routes.some((route) => route.kind === k));
  return REASONS[kind](routes.find((route) => route.kind === kind));
}

export function percentage(chance) {
  const value = chance * 100;
  if (value < 0.01) return '<0.01%';
  if (value < 1) return `${value.toFixed(2)}%`;
  return `${value.toFixed(value < 10 ? 1 : 0)}%`;
}

function explain(count) {
  if (count === 0) return 'It has nothing left to attack.';
  const targets = count === 1 ? 'one town' : `${count.toLocaleString('en')} towns`;
  return `It can attack ${targets}. The percentage is the chance of each one being the target if this empire attacks.`;
}

function row(target, onSelect) {
  const button = element('button', 'target',
    element('span', 'name', target.name),
    element('span', 'reason', reason(target.routes)),
    element('span', 'chance', percentage(target.chance)));
  button.type = 'button';
  button.addEventListener('click', () => onSelect(target.id));
  return element('li', '', button);
}

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
