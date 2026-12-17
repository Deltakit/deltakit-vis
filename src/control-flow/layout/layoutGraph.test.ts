import { describe, expect, it } from 'vitest';
import { CONTROL_FLOW_FIXTURES } from '@/control-flow/fixtures';
import { buildGraph } from '@/control-flow/model/buildGraph';
import { layoutGraph, portId, type ViewState } from './layoutGraph';

const expanded: ViewState = { collapsed: new Set(), passes: new Map() };
const layoutOf = (name: string, view: ViewState = expanded) => layoutGraph(buildGraph(CONTROL_FLOW_FIXTURES[name]), view);

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('control-flow/layoutGraph', () => {
  it('lays out every sample with every wire ending on a port', () => {
    for (const name of Object.keys(CONTROL_FLOW_FIXTURES)) {
      const layout = layoutOf(name);
      expect(layout.wires.length, name).toBeGreaterThan(0);
      for (const wire of layout.wires) {
        const [from, to] = wire.id.split('->');
        expect(layout.ports.has(from), `${name}: ${from}`).toBe(true);
        expect(layout.ports.has(to), `${name}: ${to}`).toBe(true);
      }
    }
  });

  it('keeps each region inside its box and each op inside its region', () => {
    for (const name of Object.keys(CONTROL_FLOW_FIXTURES)) {
      const layout = layoutOf(name);
      const boxes = new Map(layout.scfs.map((b) => [b.id, b]));
      const regions = new Map(layout.regions.map((r) => [r.id, r]));
      for (const region of layout.regions) expect(inside(region, boxes.get(region.region.owner)!), name).toBe(true);
      for (const op of layout.ops) {
        if (op.node.parent) expect(inside(op, regions.get(op.node.parent)!), `${name}: ${op.id}`).toBe(true);
      }
    }
  });

  it('does not overlap sibling nodes', () => {
    for (const name of Object.keys(CONTROL_FLOW_FIXTURES)) {
      const layout = layoutOf(name);
      const items = [...layout.ops, ...layout.scfs];
      for (const a of items) {
        for (const b of items) {
          if (a !== b && a.node.parent === b.node.parent) expect(overlap(a, b), `${name}: ${a.id}/${b.id}`).toBe(false);
        }
      }
    }
  });

  it('draws a while: check/do regions, a condition, and the exit and do links', () => {
    const layout = layoutOf('while');
    expect(layout.regions.map((r) => r.region.alias)).toEqual(['check', 'do']);
    expect(layout.conditions.map((c) => c.id)).toEqual(['n3']);
    expect(layout.ports.get(portId.in('n3', 0))?.shape).toBe('diamond');
    const ids = layout.wires.map((w) => w.id);
    expect(ids).toContain(`${portId.exit('n3', 0)}->${portId.out('n1', 0)}`);
    expect(ids).toContain(`${portId.do('n3', 0)}->${portId.in('r1', 'v6')}`);
    // Only the condition enters the diamond, as a condition wire.
    expect(layout.wires.find((w) => w.id.endsWith(`->${portId.in('n3', 0)}`))?.style).toBe('condition');
  });

  it('shows the loop-back from do into check from the second pass', () => {
    const loopBack = `${portId.out('r1', 0)}->${portId.in('r0', 'v3')}`;
    const entry = `${portId.in('n1', 'v0')}->${portId.in('r0', 'v3')}`;
    const first = layoutOf('while');
    expect(first.wires.map((w) => w.id)).not.toContain(loopBack);
    expect(first.wires.find((w) => w.id === entry)?.style).toBe('value');

    const second = layoutOf('while', { collapsed: new Set(), passes: new Map([['n1', 2]]) });
    expect(second.wires.map((w) => w.id)).toContain(loopBack);
    expect(second.wires.find((w) => w.id === entry)?.style).toBe('faint');
  });

  it('routes a value captured by an if region through the box and region ports', () => {
    const layout = layoutOf('if_else');
    const ids = layout.wires.map((w) => w.id);
    expect(ids).toContain(`${portId.out('n1', 1)}->${portId.in('n2', 'v2')}`);
    expect(ids).toContain(`${portId.in('n2', 'v2')}->${portId.in('r0', 'v2')}`);
    expect(ids).toContain(`${portId.in('r0', 'v2')}->${portId.in('n3', 0)}`);
    // The condition goes into the if's bottom port.
    expect(layout.wires.find((w) => w.id === `${portId.out('n1', 0)}->${portId.cond('n2')}`)?.style).toBe('condition');
  });

  it('collapses a box to its inputs, condition and outputs', () => {
    const open = layoutOf('if_else');
    const closed = layoutOf('if_else', { collapsed: new Set(['n4']), passes: new Map() });
    const box = closed.scfs.find((s) => s.id === 'n4')!;
    expect(box.collapsed).toBe(true);
    expect(box.w).toBeLessThan(open.scfs.find((s) => s.id === 'n4')!.w);
    expect(closed.regions.map((r) => r.id)).not.toContain('r2');
    expect(closed.ops.map((o) => o.id)).not.toContain('n5');
    expect(closed.ports.has(portId.in('n4', 'v3'))).toBe(true);
    expect(closed.ports.has(portId.cond('n4'))).toBe(true);
    // Nothing is drawn into the hidden contents.
    expect(closed.wires.some((w) => w.id.includes('r2:') || w.id.includes('n5:'))).toBe(false);
  });

  it('keeps unknown ops as nodes', () => {
    const layout = layoutOf('unknown_op');
    expect(layout.ops.find((o) => o.node.category === 'unknownOp')?.title).toBe('mystery.op');
  });
});
