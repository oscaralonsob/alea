// The page while a game is being played. It connects the game with the map, the
// dice and the side panel.

import { Side } from '../domain/battle.js';
import { withChances } from '../domain/connection.js';
import { assignColours } from './colours.js';
import { describe, DiceTray } from './dice-tray.js';
import { MapView } from './map-view.js';
import { showPrompt, showTerritory } from './territory-panel.js';

const LINK_KINDS = ['sea', 'bridge', 'enclave'];

export class GamePage {
  #world;
  #game;
  #shown; // the game as it is on the map: one battle behind while the dice roll
  #elements;
  #colours;
  #colourNumbers;
  #view;
  #tray;
  #isRolling = false;

  constructor({ game, shapes, borders, colours, elements }) {
    this.#world = game.world;
    this.#game = game;
    this.#shown = game;
    this.#elements = elements;
    this.#colours = colours;
    this.#colourNumbers = assignColours(this.#world);
    this.#tray = new DiceTray(elements);
    this.#view = new MapView(elements.map, {
      shapes,
      borders,
      links: this.#links(),
      colours,
      onSelect: (id) => this.select(id),
      onHover: (id, point) => this.#showTooltip(id, point),
    });
    this.#paint();
    this.select(null);
  }

  get view() {
    return this.#view;
  }

  async playBattle() {
    if (this.#isRolling || this.#game.isFinished) return;
    this.#isRolling = true;
    this.#elements.play.setAttribute('aria-disabled', 'true');
    this.#clearPanel();

    const battle = this.#game.playBattle();
    const { attacker, defender } = battle;
    this.#shown = this.#game.after(this.#game.battles.length - 1);
    this.#tray.introduce({ attacker: this.#fighter(attacker), defender: this.#fighter(defender) }, battle);
    this.#showFighters(battle, { veil: true });
    await this.#view.flyTo([attacker, defender]);
    await this.#tray.roll(battle);

    this.#shown = this.#game;
    this.#paint();
    this.#showFighters(battle);
    this.#tray.finish(battle, describe(battle, this.#name(attacker), this.#name(defender)));
    this.#isRolling = false;
    if (!this.#game.isFinished) this.#elements.play.removeAttribute('aria-disabled');
  }

  // Shows a town and the enemies it can attack. Without id, it clears the choice.
  select(id, { focus = false } = {}) {
    if (this.#isRolling) return;
    if (!id) {
      this.#clearPanel();
      this.#view.highlight();
      return;
    }
    const enemies = withChances(this.#shown.enemiesOf(id)).map((e) => ({ ...e, name: this.#name(e.id) }));
    const owner = this.#shown.ownerOf(id);
    const empire = this.#world.territories.filter((t) => this.#shown.ownerOf(t.id) === owner);

    this.#view.highlight({
      veil: true,
      areas: [
        ...empire.map((t) => ({ id: t.id, colour: this.#colourOf(owner) })),
        ...enemies.map((e) => ({ id: e.id, colour: this.#neighbourColour(e.kind) })),
        { id, colour: this.#colours.selected, strong: true },
      ],
      lines: enemies.filter((e) => LINK_KINDS.includes(e.kind)).map((e) => [id, e.id]),
    });
    if (focus) this.#view.focus([id, ...enemies.filter((e) => !LINK_KINDS.includes(e.kind)).map((e) => e.id)]);

    const { name, region } = this.#world.territory(id);
    showTerritory(this.#elements.panel, { name, region, empire: this.#empireText(owner) }, enemies,
      (enemy) => this.select(enemy, { focus: true }));
    this.#elements.legend.hidden = false;
  }

  #clearPanel() {
    showPrompt(this.#elements.panel);
    this.#elements.legend.hidden = true;
  }

  #paint() {
    this.#view.paintEmpires((id) => this.#shown.ownerOf(id), (empire) => this.#colourOf(empire));
    const battles = this.#shown.battles.length;
    const empires = this.#shown.empires;
    const left = `${empires.length.toLocaleString('en')} empires left`;
    if (this.#shown.isFinished) this.#elements.status.textContent = `${this.#name(empires[0].id)} has won the game`;
    else this.#elements.status.textContent = battles ? `Battle ${battles.toLocaleString('en')}, ${left}` : left;
  }

  #showFighters({ attacker, defender, winner }, { veil = false } = {}) {
    const area = (id) => ({ id, colour: this.#colourOf(this.#shown.ownerOf(id)), strong: true });
    this.#view.highlight({
      veil,
      areas: [area(attacker), area(defender)],
      arrow: veil || winner === Side.ATTACKER ? [attacker, defender] : null,
    });
  }

  #fighter(id) {
    const owner = this.#shown.ownerOf(id);
    return { town: this.#name(id), empire: this.#empireText(owner), colour: this.#colourOf(owner) };
  }

  #empireText(empire) {
    const { size } = this.#shown.empires.find((e) => e.id === empire);
    return `Empire of ${this.#name(empire)}, ${size === 1 ? '1 town' : `${size.toLocaleString('en')} towns`}`;
  }

  #showTooltip(id, [x, y]) {
    const { tooltip, map } = this.#elements;
    tooltip.hidden = !id;
    if (!id) return;
    const { name, region } = this.#world.territory(id);
    const owner = this.#shown.ownerOf(id);
    tooltip.textContent = `${name} (${region})${owner === id ? '' : `, empire of ${this.#name(owner)}`}`;
    const left = Math.min(x + 14, map.clientWidth - tooltip.offsetWidth - 8);
    tooltip.style.translate = `${left}px ${y + 18}px`;
  }

  #links() {
    return this.#world.territories.flatMap(({ id }) =>
      this.#world.neighboursOf(id).filter((n) => LINK_KINDS.includes(n.kind) && id < n.id).map((n) => [id, n.id]));
  }

  #name(id) {
    return this.#world.territory(id).name;
  }

  #colourOf(empire) {
    return this.#colours.empires[this.#colourNumbers.get(empire)];
  }

  #neighbourColour(kind) {
    return this.#colours[LINK_KINDS.includes(kind) ? 'link-neighbour' : `${kind}-neighbour`];
  }
}
