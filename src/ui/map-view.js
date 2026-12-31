// Draws the map on a canvas and tells which territory is under the mouse.
// It knows nothing about the rules: it is told what to highlight.

import { boundsOf } from '../infrastructure/shape-reader.js';
import { Camera } from './camera.js';
import { centre, contains } from './geometry.js';

const SETTLE_TIME = 120; // ms without moving before drawing the map sharp again
const CLICK_TOLERANCE = 4; // pixels the mouse can move and still be a click

export class MapView {
  #canvas;
  #context;
  #camera;
  #shapes;
  #paths = new Map();
  #layers;
  #insets;
  #links;
  #colours;
  #highlight = { selected: null, neighbours: [] };
  #hovered = null;
  #drag = null;
  #pending = false;
  #background = document.createElement('canvas');
  #backgroundCamera = null;
  #settle = 0;

  constructor(canvas, { shapes, links, onSelect, onHover }) {
    this.#canvas = canvas;
    this.#context = canvas.getContext('2d');
    this.#shapes = shapes;
    this.#colours = readColours(canvas);
    for (const [id, shape] of shapes) this.#paths.set(id, pathOf(shape.rings));
    this.#layers = this.#buildLayers();
    this.#insets = insetFrames(shapes);
    this.#links = links.map(([a, b]) => [centre(shapes.get(a)), centre(shapes.get(b))]);
    this.#camera = new Camera(union([...[...shapes.values()].map((s) => s.bounds), ...this.#insets]));
    this.#listen(onSelect, onHover);
    new ResizeObserver(() => this.#resize()).observe(canvas);
    this.#resize();
  }

  // neighbours: list of { id, kind }.
  highlight(selected, neighbours) {
    this.#highlight = { selected, neighbours };
    this.#redraw();
  }

  focus(ids) {
    this.#camera.focus(union(ids.map((id) => this.#shapes.get(id).bounds)));
    this.#jump();
  }

  zoom(factor) {
    this.#camera.zoom(factor);
    this.#jump();
  }

  reset() {
    this.#camera.reset();
    this.#jump();
  }

  // After a sudden change of view, there is no point in reusing the old picture.
  #jump() {
    this.#backgroundCamera = null;
    this.#redraw();
  }

  // One path per kind of shape: much faster than drawing 8,000 of them.
  #buildLayers() {
    const layers = {};
    for (const [id, { kind }] of this.#shapes) (layers[kind] ??= new Path2D()).addPath(this.#paths.get(id));
    return layers;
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
    const { selected, neighbours } = this.#highlight;
    for (const { id, kind } of neighbours) this.#paint(id, this.#colours[`${kind}-neighbour`], px);
    if (selected) this.#paint(selected, this.#colours.selected, px);
    if (this.#hovered) {
      c.strokeStyle = this.#colours.ink;
      c.lineWidth = 2 * px;
      c.stroke(this.#paths.get(this.#hovered));
    }
    this.#drawLinks(px);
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

    for (const kind of ['territory', 'shared-land', 'outside']) {
      if (!this.#layers[kind]) continue;
      c.fillStyle = colours[kind];
      c.fill(this.#layers[kind], 'evenodd');
    }
    c.strokeStyle = colours.border;
    c.lineWidth = Math.min(1, 0.25 + scale / 400) * px;
    for (const layer of Object.values(this.#layers)) c.stroke(layer);
  }

  #paint(id, colour, px) {
    const c = this.#context;
    c.fillStyle = colour;
    c.fill(this.#paths.get(id), 'evenodd');
    c.strokeStyle = this.#colours.ink;
    c.lineWidth = 0.8 * px;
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

    const { selected, neighbours } = this.#highlight;
    c.lineWidth = 2.5 * px;
    c.beginPath();
    for (const { id, km } of neighbours) {
      if (km) line(c, centre(this.#shapes.get(selected)), centre(this.#shapes.get(id)));
    }
    c.stroke();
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

// The colours live in styles.css, so the map and the legend always match.
function readColours(element) {
  const style = getComputedStyle(element);
  const names = [
    'sea', 'territory', 'shared-land', 'outside', 'border', 'frame', 'ink', 'link', 'selected',
    'border-neighbour', 'shared-land-neighbour', 'sea-neighbour', 'bridge-neighbour', 'enclave-neighbour',
  ];
  return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
}
