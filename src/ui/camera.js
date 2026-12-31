// Which part of the map is on screen. (x, y) is the centre, in map units, and
// scale is how many pixels one map unit takes.

const MAX_ZOOM = 60; // times the scale at which the whole map fits
const CLOSEST = 24; // the same, when the page chooses the zoom by itself

export class Camera {
  x = 0;
  y = 0;
  scale = 1;
  #width = 1;
  #height = 1;
  #home = null;

  constructor(world) {
    this.world = world; // bounds of the whole map
  }

  resize(width, height) {
    const wasHome = !this.#home || Math.abs(this.scale / this.#home.scale - 1) < 0.01;
    this.#width = width;
    this.#height = height;
    this.#home = this.#frame(this.world, 24);
    if (wasHome) this.reset();
  }

  reset() {
    Object.assign(this, this.#home);
  }

  toScreen([x, y]) {
    return [(x - this.x) * this.scale + this.#width / 2, (y - this.y) * this.scale + this.#height / 2];
  }

  toMap([x, y]) {
    return [(x - this.#width / 2) / this.scale + this.x, (y - this.#height / 2) / this.scale + this.y];
  }

  pan(dx, dy) {
    this.x -= dx / this.scale;
    this.y -= dy / this.scale;
    this.#stayOnMap();
  }

  // Zooms keeping the given screen point still.
  zoom(factor, point = [this.#width / 2, this.#height / 2]) {
    const before = this.toMap(point);
    this.scale = this.#limit(this.scale * factor);
    const after = this.toMap(point);
    this.x += before[0] - after[0];
    this.y += before[1] - after[1];
    this.#stayOnMap();
  }

  // The position that shows an area with space around it, without getting too close.
  positionFor(bounds) {
    const { x, y, scale } = this.#frame(bounds, Math.min(this.#width, this.#height) * 0.25);
    return { x, y, scale: Math.min(this.#limit(scale), this.#home.scale * CLOSEST) };
  }

  get position() {
    return { x: this.x, y: this.y, scale: this.scale };
  }

  moveTo({ x, y, scale }) {
    Object.assign(this, { x, y, scale });
  }

  #frame({ left, top, right, bottom }, margin) {
    const scale = Math.min(
      (this.#width - margin * 2) / (right - left),
      (this.#height - margin * 2) / (bottom - top),
    );
    return { x: (left + right) / 2, y: (top + bottom) / 2, scale: Math.max(scale, 1) };
  }

  #limit(scale) {
    return Math.min(this.#home.scale * MAX_ZOOM, Math.max(this.#home.scale * 0.8, scale));
  }

  #stayOnMap() {
    this.x = Math.min(this.world.right, Math.max(this.world.left, this.x));
    this.y = Math.min(this.world.bottom, Math.max(this.world.top, this.y));
  }
}

// A point of the way between two positions, from 0 to 1. The scale is multiplied
// by the same amount at every step, which looks like a steady zoom.
export function between(from, to, progress) {
  const scale = from.scale * (to.scale / from.scale) ** progress;
  const sameScale = Math.abs(to.scale / from.scale - 1) < 1e-6;
  const moved = sameScale ? progress : (1 / from.scale - 1 / scale) / (1 / from.scale - 1 / to.scale);
  return { x: from.x + (to.x - from.x) * moved, y: from.y + (to.y - from.y) * moved, scale };
}
