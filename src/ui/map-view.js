// Draws the map on a canvas and tells which territory is under the mouse.
// It knows nothing about the rules: it is told the colours and what to highlight.

import { boundsOf } from '../infrastructure/shape-reader.js';
import { between, Camera } from './camera.js';
import { centre, contains } from './geometry.js';

const SETTLE_TIME = 120; // ms without moving before drawing the map sharp again
const FLIGHT_TIME = 800; // ms
// Lines inside an empire appear little by little between these two scales, in
// pixels per map unit. With the whole map on screen they would only be noise.
const INNER_LINES = { hidden: 150, visible: 350 };
const CLICK_TOLERANCE = 4; // pixels the mouse can move and still be a click

export class MapView {
  #canvas;
  #context;
  #camera;
  #shapes;
  #paths = new Map();
  #otherLayers = {}; // shared land and places outside the game
  #borders;
  #empires = { fills: new Map(), inner: new Path2D(), outer: new Path2D() };
  #insets;
  #links;
  #colours;
  #scene = {};
  #flight = 0;
  #hovered = null;
  #drag = null;
  #pending = false;
  #background = document.createElement('canvas');
  #backgroundCamera = null;
  #settle = 0;

  constructor(canvas, { shapes, borders, links, colours, onSelect, onHover }) {
    this.#canvas = canvas;
    this.#context = canvas.getContext('2d');
    this.#shapes = shapes;
    this.#borders = borders;
    this.#colours = colours;
    for (const [id, shape] of shapes) this.#paths.set(id, pathOf(shape.rings));
    for (const [id, { kind }] of shapes) {
      if (kind !== 'territory') (this.#otherLayers[kind] ??= new Path2D()).addPath(this.#paths.get(id));
    }
    this.#insets = insetFrames(shapes);
    this.#links = links.map(([a, b]) => [centre(shapes.get(a)), centre(shapes.get(b))]);
    this.#camera = new Camera(union([...[...shapes.values()].map((s) => s.bounds), ...this.#insets]));
    this.#listen(onSelect, onHover);
    new ResizeObserver(() => this.#resize()).observe(canvas);
    this.#resize();
  }

  // Paints every empire. ownerOf(id) gives its empire, and colourOf(empire) its colour.
  paintEmpires(ownerOf, colourOf) {
    const fills = new Map();
    for (const [id, { kind }] of this.#shapes) {
      if (kind !== 'territory') continue;
      const colour = colourOf(ownerOf(id));
      if (!fills.has(colour)) fills.set(colour, new Path2D());
      fills.get(colour).addPath(this.#paths.get(id));
    }
    const groupOf = (id) => (this.#shapes.get(id).kind === 'territory' ? ownerOf(id) : id);
    this.#empires = { fills, ...this.#splitBorders(groupOf) };
    this.#jump();
  }

  // Separates the lines inside each group of shapes from the ones around it.
  // Shapes without group are ignored.
  #splitBorders(groupOf) {
    const inner = new Path2D();
    const outer = new Path2D();
    for (const { ids, line } of this.#borders) {
      const [a, b] = ids.map(groupOf);
      if (a === undefined && b === undefined) continue;
      trace(a === b ? inner : outer, line);
    }
    return { inner, outer };
  }

  // What to show on top of the map:
  //   veil: true to fade everything else
  //   empire: { ids, colour, chosen }, drawn as one shape, over the areas. If it
  //     has several territories, the chosen one gets a white outline
  //   areas: list of { id, colour, strong }; strong draws a thick outline
  //   lines: pairs of ids joined by a sea route or a similar link
  //   arrow: a pair of ids, from the attacker to the defender
  highlight({ veil = false, areas = [], empire = null, lines = [], arrow = null } = {}) {
    this.#scene = { veil, areas, empire: empire && this.#prepareEmpire(empire), lines, arrow };
    this.#redraw();
  }

  #prepareEmpire({ ids, colour, chosen }) {
    const members = new Set(ids);
    const fill = new Path2D();
    for (const id of ids) fill.addPath(this.#paths.get(id));
    const outline = ids.length > 1 ? this.#paths.get(chosen) : null;
    return { colour, fill, outline, ...this.#splitBorders((id) => (members.has(id) ? 'empire' : undefined)) };
  }

  focus(ids) {
    this.#stopFlight();
    this.#camera.moveTo(this.#positionFor(ids));
    this.#jump();
  }

  // Starts from the whole map and gets closer, to show where the place is.
  flyTo(ids) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.focus(ids);
      return Promise.resolve();
    }
    this.reset();
    const from = this.#camera.position;
    const to = this.#positionFor(ids);
    const start = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const time = Math.min(1, Math.max(0, now - start) / FLIGHT_TIME);
        this.#camera.moveTo(between(from, to, time * time * (3 - 2 * time)));
        if (time < 1) {
          this.#draw();
          this.#flight = requestAnimationFrame(step);
        } else {
          this.#jump();
          resolve();
        }
      };
      this.#flight = requestAnimationFrame(step);
      setTimeout(resolve, FLIGHT_TIME + 200); // if the person moves the map halfway
    });
  }

  #stopFlight() {
    cancelAnimationFrame(this.#flight);
  }

  #positionFor(ids) {
    return this.#camera.positionFor(union(ids.map((id) => this.#shapes.get(id).bounds)));
  }

  zoom(factor) {
    this.#stopFlight();
    this.#camera.zoom(factor);
    this.#jump();
  }

  reset() {
    this.#stopFlight();
    this.#camera.reset();
    this.#jump();
  }

  // After a sudden change of view, there is no point in reusing the old picture.
  #jump() {
    this.#backgroundCamera = null;
    this.#redraw();
  }

  #resize() {
    const { width, height } = this.#canvas.getBoundingClientRect();
    if (!width || !height) return;
    for (const canvas of [this.#canvas, this.#background]) {
      canvas.width = Math.round(width * devicePixelRatio);
      canvas.height = Math.round(height * devicePixelRatio);
    }
    this.#camera.resize(width, height);
    this.#backgroundCamera = null;
    this.#draw();
  }

  #redraw() {
    if (this.#pending) return;
    this.#pending = true;
    requestAnimationFrame(() => {
      this.#pending = false;
      this.#draw();
    });
  }

  // Drawing thousands of towns is slow, so they go on a background picture. It
  // is moved and stretched with the mouse, and drawn again when the mouse stops.
  #draw() {
    const { x, y, scale } = this.#camera;
    if (!this.#backgroundCamera) this.#drawBackground();
    const drawn = this.#backgroundCamera;
    if (drawn.x !== x || drawn.y !== y || drawn.scale !== scale) {
      clearTimeout(this.#settle);
      this.#settle = setTimeout(() => this.#jump(), SETTLE_TIME);
    }

    const c = this.#context;
    const { width, height } = this.#canvas;
    const ratio = scale / drawn.scale;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = this.#colours.sea;
    c.fillRect(0, 0, width, height);
    c.drawImage(
      this.#background,
      (width * (1 - ratio)) / 2 + (drawn.x - x) * scale * devicePixelRatio,
      (height * (1 - ratio)) / 2 + (drawn.y - y) * scale * devicePixelRatio,
      width * ratio,
      height * ratio,
    );

    this.#useMapUnits(c);
    const px = 1 / scale; // one pixel, in map units
    const { veil, areas = [], empire, arrow } = this.#scene;
    if (veil) this.#drawVeil();
    for (const area of areas) this.#drawArea(area, px);
    if (empire) this.#drawEmpire(empire, px);
    if (this.#hovered) {
      c.strokeStyle = this.#colours.ink;
      c.lineWidth = 2 * px;
      c.stroke(this.#paths.get(this.#hovered));
    }
    this.#drawLinks(px);
    if (arrow) this.#drawArrow(arrow);
  }

  #useMapUnits(context) {
    const [x, y] = this.#camera.toScreen([0, 0]).map((value) => value * devicePixelRatio);
    const scale = this.#camera.scale * devicePixelRatio;
    context.setTransform(scale, 0, 0, scale, x, y);
    context.lineJoin = 'round';
  }

  #drawBackground() {
    const { x, y, scale } = this.#camera;
    this.#backgroundCamera = { x, y, scale };
    const c = this.#background.getContext('2d');
    const colours = this.#colours;
    const px = 1 / scale;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = colours.sea;
    c.fillRect(0, 0, this.#background.width, this.#background.height);
    this.#useMapUnits(c);

    c.strokeStyle = colours.frame;
    c.lineWidth = px;
    for (const f of this.#insets) c.strokeRect(f.left, f.top, f.right - f.left, f.bottom - f.top);

    for (const [kind, path] of Object.entries(this.#otherLayers)) {
      c.fillStyle = colours[kind];
      c.fill(path, 'evenodd');
    }
    const { fills, inner, outer } = this.#empires;
    for (const [colour, path] of fills) {
      c.fillStyle = colour;
      c.fill(path, 'evenodd');
    }
    const zoom = Math.min(1, scale / 400); // thinner lines when far away
    this.#drawInnerLines(c, inner, colours['inner-border']);
    c.strokeStyle = colours.ink;
    c.lineWidth = (0.3 + 1.5 * zoom) * px;
    c.stroke(outer);
  }

  #drawInnerLines(context, path, colour) {
    const { scale } = this.#camera;
    const strength = (scale - INNER_LINES.hidden) / (INNER_LINES.visible - INNER_LINES.hidden);
    if (strength <= 0) return;
    context.save();
    context.globalAlpha = Math.min(1, strength);
    context.strokeStyle = colour;
    context.lineWidth = 1 / scale;
    context.setLineDash([4 / scale, 4 / scale]);
    context.stroke(path);
    context.restore();
  }

  #drawEmpire({ colour, fill, outline, inner, outer }, px) {
    const c = this.#context;
    c.fillStyle = colour;
    c.fill(fill, 'evenodd');
    this.#drawInnerLines(c, inner, this.#colours['selected-inner-border']);
    if (outline) {
      c.strokeStyle = this.#colours.paper;
      c.lineWidth = 3 * px;
      c.stroke(outline);
    }
    c.strokeStyle = this.#colours.ink;
    c.lineWidth = 1.8 * px;
    c.stroke(outer);
  }

  #drawVeil() {
    const c = this.#context;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.72;
    c.fillStyle = this.#colours.paper;
    c.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
    c.restore();
  }

  #drawArea({ id, colour, strong }, px) {
    const c = this.#context;
    c.fillStyle = colour;
    c.fill(this.#paths.get(id), 'evenodd');
    c.strokeStyle = this.#colours.ink;
    c.lineWidth = (strong ? 3 : 0.8) * px;
    c.stroke(this.#paths.get(id));
  }

  #drawLinks(px) {
    const c = this.#context;
    c.setLineDash([5 * px, 4 * px]);
    c.strokeStyle = this.#colours.link;
    c.lineWidth = px;
    c.beginPath();
    for (const [a, b] of this.#links) line(c, a, b);
    c.stroke();
    c.setLineDash([]);

    c.lineWidth = 2.5 * px;
    c.beginPath();
    for (const [a, b] of this.#scene.lines ?? []) line(c, centre(this.#shapes.get(a)), centre(this.#shapes.get(b)));
    c.stroke();
  }

  #drawArrow([from, to]) {
    const [a, b] = [from, to].map((id) => this.#camera.toScreen(centre(this.#shapes.get(id))));
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 24) return; // too far away to be readable
    const c = this.#context;
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    c.translate(...a);
    c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    c.beginPath();
    c.moveTo(0, -3);
    for (const point of [[length - 18, -3], [length - 18, -11], [length, 0], [length - 18, 11], [length - 18, 3], [0, 3]]) {
      c.lineTo(...point);
    }
    c.closePath();
    c.fillStyle = this.#colours.ink;
    c.strokeStyle = this.#colours.paper;
    c.lineWidth = 4;
    c.stroke();
    c.fill();
  }

  #territoryAt(point) {
    const position = this.#camera.toMap(point);
    for (const [id, shape] of this.#shapes) {
      if (shape.kind === 'territory' && contains(shape, position)) return id;
    }
    return null;
  }

  #listen(onSelect, onHover) {
    const canvas = this.#canvas;
    const hover = (id, point) => {
      if (id !== this.#hovered) {
        this.#hovered = id;
        this.#redraw();
      }
      onHover(id, point);
    };
    const release = () => {
      this.#drag = null;
      canvas.classList.remove('dragging');
    };

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.#stopFlight();
      canvas.setPointerCapture(event.pointerId);
      this.#drag = { start: [event.offsetX, event.offsetY], last: [event.offsetX, event.offsetY], moved: false };
    });
    canvas.addEventListener('pointermove', (event) => {
      const point = [event.offsetX, event.offsetY];
      if (!this.#drag) return hover(this.#territoryAt(point), point);
      const { start, last } = this.#drag;
      if (Math.hypot(point[0] - start[0], point[1] - start[1]) > CLICK_TOLERANCE) this.#drag.moved = true;
      if (!this.#drag.moved) return;
      hover(null, point);
      canvas.classList.add('dragging');
      this.#camera.pan(point[0] - last[0], point[1] - last[1]);
      this.#drag.last = point;
      this.#redraw();
    });
    canvas.addEventListener('pointerup', (event) => {
      const wasClick = this.#drag && !this.#drag.moved;
      release();
      if (wasClick) onSelect(this.#territoryAt([event.offsetX, event.offsetY]));
    });
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => hover(null, [0, 0]));
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.#stopFlight();
      const pixels = event.deltaMode === 1 ? event.deltaY * 30 : event.deltaY;
      this.#camera.zoom(Math.exp(-pixels * 0.0015), [event.offsetX, event.offsetY]);
      this.#redraw();
    }, { passive: false });
  }
}

function pathOf(rings) {
  const path = new Path2D();
  for (const ring of rings) {
    ring.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
  }
  return path;
}

function trace(path, points) {
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
}

function line(context, a, b) {
  context.moveTo(...a);
  context.lineTo(...b);
}

function union(list) {
  return boundsOf(list.flatMap((b) => [[b.left, b.top], [b.right, b.bottom]]));
}

function insetFrames(shapes) {
  const groups = Map.groupBy([...shapes.values()].filter((s) => s.inset), (s) => s.inset);
  return [...groups.values()].map((group) => {
    const { left, top, right, bottom } = union(group.map((s) => s.bounds));
    return { left: left - 0.25, top: top - 0.25, right: right + 0.25, bottom: bottom + 0.25 };
  });
}
