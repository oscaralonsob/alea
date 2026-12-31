// Counts how many times a line from the point to the right crosses the shape:
// an odd number means that the point is inside.
export function contains({ rings, bounds }, [x, y]) {
  if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return false;
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[j];
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside;
    }
  }
  return inside;
}

export function largestRing({ rings }) {
  return rings.reduce((best, ring) => (area(ring) > area(best) ? ring : best));
}

// Centre of the largest part, so that small islets do not move it.
export function centre(shape) {
  const ring = largestRing(shape);
  let sum = 0;
  let cx = 0;
  let cy = 0;
  const [ox, oy] = ring[0];
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = [ring[i][0] - ox, ring[i][1] - oy];
    const next = ring[(i + 1) % ring.length];
    const [x2, y2] = [next[0] - ox, next[1] - oy];
    const cross = x1 * y2 - x2 * y1;
    sum += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  return sum ? [ox + cx / (3 * sum), oy + cy / (3 * sum)] : [ox, oy];
}

function area(ring) {
  const [ox, oy] = ring[0];
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] - ox) * (ring[i][1] - oy) - (ring[i][0] - ox) * (ring[j][1] - oy);
  }
  return Math.abs(sum / 2);
}
