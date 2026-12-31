// Search box with suggestions.

const MAX_RESULTS = 8;

export function setUpSearch({ input, list, territories, onSelect }) {
  const entries = territories.map((territory) => ({ territory, text: simplify(territory.name) }));
  let results = [];
  let active = 0;

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const choose = (territory) => {
    input.value = '';
    close();
    onSelect(territory.id);
  };
  const render = () => {
    list.replaceChildren(...results.map((territory, i) => {
      const item = document.createElement('li');
      item.id = `result-${i}`;
      item.role = 'option';
      item.ariaSelected = String(i === active);
      const region = document.createElement('span');
      region.textContent = territory.region ?? '';
      item.append(territory.name, region);
      item.addEventListener('pointerdown', (event) => event.preventDefault()); // keeps the focus
      item.addEventListener('click', () => choose(territory));
      return item;
    }));
    if (!results.length) list.textContent = 'No town with that name';
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (results.length) input.setAttribute('aria-activedescendant', `result-${active}`);
  };

  input.addEventListener('input', () => {
    results = search(entries, input.value);
    active = 0;
    if (simplify(input.value)) render();
    else close();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') return close();
    if (list.hidden || !results.length) return;
    if (event.key === 'Enter') return choose(results[active]);
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    active = (active + step + results.length) % results.length;
    render();
  });
  input.addEventListener('blur', close);
}

// Names that start with the text go first, then the shortest ones.
export function search(entries, query) {
  const text = simplify(query);
  if (!text) return [];
  return entries
    .filter((entry) => entry.text.includes(text))
    .sort((a, b) =>
      b.text.startsWith(text) - a.text.startsWith(text) || a.text.length - b.text.length)
    .slice(0, MAX_RESULTS)
    .map((entry) => entry.territory);
}

export function simplify(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}
