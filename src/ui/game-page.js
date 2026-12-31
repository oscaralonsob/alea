// The page while a game is being played. It connects the game with the map, the
// dice and the side panel.

import { Side } from '../domain/battle.js';
import { assignColours } from './colours.js';
import { describe, DiceTray } from './dice-tray.js';
import { showEmpire, showPrompt } from './empire-panel.js';
import { MapView } from './map-view.js';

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
  #onBattle;

  // onBattle(game) is called after each new battle.
  constructor({ game, shapes, borders, colours, elements, onBattle }) {
    this.#world = game.world;
    this.#game = game;
    this.#shown = game;
    this.#elements = elements;
    this.#onBattle = onBattle;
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
    this.open(game);
  }

  // Shows a game at its last battle.
  open(game) {
    if (this.#isRolling) return;
    this.#game = game;
    this.goTo(game.battles.length);
  }

  get view() {
    return this.#view;
  }

  // Always plays after the last battle, even while looking at an old one.
  async playBattle() {
    if (this.#isRolling || this.#game.isFinished) return;
    this.#isRolling = true;
    this.#game.playBattle();
    this.#onBattle(this.#game); // now, in case the page is closed while the dice roll
    await this.#showBattle(this.#game.battles.length, { animated: true });
    this.#isRolling = false;
    this.#updateControls();
  }

  // Shows the game as it was after that many battles. 0 is the start.
  goTo(position) {
    if (this.#isRolling) return;
    const last = this.#game.battles.length;
    const target = Math.min(last, Math.max(0, Math.round(position) || 0));
    if (target > 0) this.#showBattle(target);
    else this.#showStart();
  }

  previous() {
    this.goTo(this.#position - 1);
  }

  next() {
    this.goTo(this.#position + 1);
  }

  get #position() {
    return this.#shown.battles.length;
  }

  #showStart() {
    this.#clearPanel();
    this.#shown = this.#game.after(0);
    this.#tray.clear();
    this.#view.highlight();
    this.#view.reset();
    this.#paint();
  }

  async #showBattle(position, { animated = false } = {}) {
    const battle = this.#game.battles[position - 1];
    const { attacker, defender } = battle;
    this.#clearPanel();
    this.#shown = this.#game.after(position - 1);
    this.#tray.introduce({ attacker: this.#fighter(attacker), defender: this.#fighter(defender) }, battle);
    if (animated) {
      this.#paint();
      this.#showFighters(battle, { veil: true });
      await this.#view.flyTo([attacker, defender]);
      await this.#tray.roll(battle);
    } else {
      this.#view.focus([attacker, defender]);
    }
    this.#shown = this.#game.after(position);
    this.#paint();
    this.#showFighters(battle);
    this.#tray.finish(battle, describe(battle, this.#name(attacker), this.#name(defender)));
  }

  // Shows the empire of a town and everything it can attack. Without id, it
  // clears the choice.
  select(id, { focus = false } = {}) {
    if (this.#isRolling) return;
    if (!id) {
      this.#clearPanel();
      this.#view.highlight();
      return;
    }
    const empire = this.#shown.ownerOf(id);
    const towns = this.#shown.territoriesOf(empire);
    const targets = this.#shown.targetsOf(empire);
    const isLink = ({ kind }) => LINK_KINDS.includes(kind);

    this.#view.highlight({
      veil: true,
      areas: [
        ...targets.map((target) => ({ id: target.id, colour: this.#colours.target })),
        ...towns.map((town) => ({ id: town, colour: this.#colours.selected })),
        { id, colour: this.#colours.selected, strong: true },
      ],
      lines: targets.flatMap((target) => target.routes.filter(isLink).map(({ from }) => [from, target.id])),
    });
    // Places across the sea are left out: they would make everything else tiny.
    const nearby = targets.filter(({ routes }) => !routes.every(isLink)).map((target) => target.id);
    if (focus) this.#view.focus([...towns, ...nearby]);

    showEmpire(this.#elements.panel, {
      name: this.#name(empire),
      size: towns.length,
      town: this.#world.territory(id),
      targets: targets.map((target) => ({
        ...target,
        name: this.#name(target.id),
        routes: target.routes.map((route) => ({ ...route, from: this.#name(route.from) })),
      })),
      onSelect: (target) => this.select(target, { focus: true }),
    });
    this.#elements.legend.hidden = false;
  }

  #clearPanel() {
    showPrompt(this.#elements.panel);
    this.#elements.legend.hidden = true;
  }

  #paint() {
    this.#view.paintEmpires((id) => this.#shown.ownerOf(id), (empire) => this.#colourOf(empire));
    const empires = this.#shown.empires;
    this.#elements.status.textContent = this.#shown.isFinished
      ? `${this.#name(empires[0].id)} has won the game`
      : `${empires.length.toLocaleString('en')} empires left`;
    this.#updateControls();
  }

  #updateControls() {
    const { play, previous, next, position, last, newGame } = this.#elements;
    const total = this.#game.battles.length;
    // Not "disabled", so that the button keeps the keyboard focus.
    const enable = (button, on) => button.setAttribute('aria-disabled', String(!on));
    enable(play, !this.#isRolling && !this.#game.isFinished);
    enable(previous, !this.#isRolling && this.#position > 0);
    enable(next, !this.#isRolling && this.#position < total);
    enable(newGame, !this.#isRolling && total > 0);
    position.disabled = this.#isRolling || total === 0;
    position.max = total;
    position.value = this.#position;
    last.textContent = total.toLocaleString('en');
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
}
