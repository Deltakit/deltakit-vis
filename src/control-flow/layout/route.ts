/** Direction a wire travels through a port. */
export type FlowDir = 'right' | 'down' | 'up';

export interface PortPoint {
  x: number;
  y: number;
  dir: FlowDir;
}

export type Point = [number, number];

/** How far a wire runs straight out of / into a port before it turns. */
export const STUB = 14;

function step(p: PortPoint, sign: 1 | -1): Point {
  const d = STUB * sign;
  if (p.dir === 'right') return [p.x + d, p.y];
  if (p.dir === 'down') return [p.x, p.y + d];
  return [p.x, p.y - d];
}

/**
 * Orthogonal route between two ports: a short stub out of `from`, a short stub into `to`, and
 * one to three straight segments between them.
 */
export function route(from: PortPoint, to: PortPoint): Point[] {
  const a = step(from, 1);
  const b = step(to, -1);
  const middle: Point[] = [];
  const horizontal = (dir: FlowDir) => dir === 'right';

  if (horizontal(from.dir) && horizontal(to.dir)) {
    if (a[0] <= b[0]) {
      const xm = (a[0] + b[0]) / 2;
      middle.push([xm, a[1]], [xm, b[1]]);
    } else {
      // Backwards: drop between the two rows, or below both when they are level.
      const ym = Math.abs(a[1] - b[1]) > 30 ? (a[1] + b[1]) / 2 : Math.max(a[1], b[1]) + 30;
      middle.push([a[0], ym], [b[0], ym]);
    }
  } else if (from.dir === 'down' && horizontal(to.dir)) {
    if (b[0] >= a[0] && b[1] >= a[1]) {
      middle.push([a[0], b[1]]);
    } else {
      const ym = b[1] > a[1] ? (a[1] + b[1]) / 2 : a[1];
      middle.push([a[0], ym], [b[0], ym]);
    }
  } else if (from.dir === 'down' && to.dir === 'up') {
    const ym = Math.max(a[1], b[1]);
    middle.push([a[0], ym], [b[0], ym]);
  } else if (horizontal(from.dir) && to.dir === 'down') {
    middle.push([b[0], a[1]]);
  } else if (horizontal(from.dir) && to.dir === 'up') {
    const ym = Math.max(a[1], b[1]);
    const xm = a[0];
    middle.push([xm, ym], [b[0], ym]);
  } else {
    const xm = (a[0] + b[0]) / 2;
    middle.push([xm, a[1]], [xm, b[1]]);
  }

  return simplify([[from.x, from.y], a, ...middle, b, [to.x, to.y]]);
}

/** Drop repeated points and points in the middle of a straight run. */
export function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    if (out.length >= 2) {
      const prev = out[out.length - 2];
      const colinear = (prev[0] === last[0] && last[0] === p[0]) || (prev[1] === last[1] && last[1] === p[1]);
      if (colinear) out.pop();
    }
    out.push(p);
  }
  return out;
}

/** SVG path through `points` with rounded corners. */
export function roundedPath(points: Point[], radius = 6): string {
  if (points.length === 0) return '';
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const next = points[i + 1];
    if (!next) {
      d += ` L ${p[0]} ${p[1]}`;
      break;
    }
    const prev = points[i - 1];
    const r = Math.min(radius, dist(prev, p) / 2, dist(p, next) / 2);
    const inPt = towards(p, prev, r);
    const outPt = towards(p, next, r);
    d += ` L ${inPt[0]} ${inPt[1]} Q ${p[0]} ${p[1]} ${outPt[0]} ${outPt[1]}`;
  }
  return d;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function towards(from: Point, to: Point, length: number): Point {
  const d = dist(from, to) || 1;
  return [from[0] + ((to[0] - from[0]) * length) / d, from[1] + ((to[1] - from[1]) * length) / d];
}
