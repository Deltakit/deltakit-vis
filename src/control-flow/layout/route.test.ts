import { describe, expect, it } from 'vitest';
import { roundedPath, route, simplify, STUB } from './route';

/** Every segment is horizontal or vertical. */
function isOrthogonal(points: [number, number][]): boolean {
  return points.every((p, i) => i === 0 || p[0] === points[i - 1][0] || p[1] === points[i - 1][1]);
}

describe('control-flow/route', () => {
  it('runs straight between level ports', () => {
    expect(route({ x: 0, y: 10, dir: 'right' }, { x: 100, y: 10, dir: 'right' })).toEqual([
      [0, 10],
      [100, 10],
    ]);
  });

  it('steps between ports at different heights, orthogonally', () => {
    const points = route({ x: 0, y: 0, dir: 'right' }, { x: 100, y: 50, dir: 'right' });
    expect(points[0]).toEqual([0, 0]);
    expect(points[points.length - 1]).toEqual([100, 50]);
    expect(isOrthogonal(points)).toBe(true);
  });

  it('goes round when the target is behind the source', () => {
    const points = route({ x: 200, y: 0, dir: 'right' }, { x: 0, y: 100, dir: 'right' });
    expect(points[1]).toEqual([200 + STUB, 0]);
    expect(points[points.length - 2]).toEqual([0 - STUB, 100]);
    expect(isOrthogonal(points)).toBe(true);
  });

  it('runs below both ports from a bottom port into a bottom port', () => {
    const points = route({ x: 0, y: 0, dir: 'down' }, { x: 100, y: 40, dir: 'up' });
    expect(Math.max(...points.map((p) => p[1]))).toBe(40 + STUB);
    expect(isOrthogonal(points)).toBe(true);
  });

  it('drops colinear and repeated points', () => {
    expect(simplify([[0, 0], [0, 0], [5, 0], [10, 0], [10, 5]])).toEqual([[0, 0], [10, 0], [10, 5]]);
  });

  it('rounds corners in the SVG path', () => {
    expect(roundedPath([[0, 0], [20, 0], [20, 20]])).toContain('Q 20 0');
  });
});
