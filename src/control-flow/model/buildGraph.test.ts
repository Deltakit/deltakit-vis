import { describe, expect, it } from 'vitest';
import { CONTROL_FLOW_FIXTURES } from '@/control-flow/fixtures';
import { ancestorIn, buildGraph, containerChain, operandValues, regionByRole, whileCondition } from './buildGraph';

describe('control-flow/buildGraph', () => {
  const whileGraph = buildGraph(CONTROL_FLOW_FIXTURES.while);

  it('splits the flat ops list into nodes, regions and edges', () => {
    expect(whileGraph.nodes.size).toBe(5);
    expect(whileGraph.regions.size).toBe(2);
    expect(whileGraph.edges).toHaveLength(7);
    expect(whileGraph.topLevel.map((n) => n.id)).toEqual(['n0', 'n1']);
    expect(whileGraph.children.get('r0')!.map((n) => n.id)).toEqual(['n2', 'n3']);
  });

  it('finds the regions and condition of a while', () => {
    const loop = whileGraph.nodes.get('n1')!;
    expect(regionByRole(whileGraph, loop, 'before')?.id).toBe('r0');
    expect(regionByRole(whileGraph, loop, 'after')?.id).toBe('r1');
    expect(whileCondition(whileGraph, loop)?.id).toBe('n3');
  });

  it('reads operands by index, including a value used twice', () => {
    expect(operandValues(whileGraph, 'n3')).toEqual(['v4', 'v5', 'v4']);
  });

  it('gives unused results the kind of the value they are forwarded from', () => {
    // While results v1, v2 are never used; they come from the condition's operands v5, v4.
    expect(whileGraph.values.get('v1')?.kind).toBe('quantum');
    expect(whileGraph.values.get('v2')?.kind).toBe('classical');
  });

  it('lists the containers around an item, outermost first', () => {
    expect(containerChain(whileGraph, 'n0')).toEqual([]);
    expect(containerChain(whileGraph, 'n2')).toEqual(['n1', 'r0']);
    expect(containerChain(whileGraph, 'r1')).toEqual(['n1', 'r1']);
  });

  it('finds the ancestor of an item inside a given region', () => {
    expect(ancestorIn(whileGraph, 'n2', null)).toBe('n1');
    expect(ancestorIn(whileGraph, 'r1', null)).toBe('n1');
    expect(ancestorIn(whileGraph, 'n2', 'r0')).toBe('n2');
    expect(ancestorIn(whileGraph, 'n0', 'r0')).toBeUndefined();
  });

  it('builds every sample payload', () => {
    for (const [name, data] of Object.entries(CONTROL_FLOW_FIXTURES)) {
      const graph = buildGraph(data);
      const nodeCount = data.ops.filter((o) => o.type === 'node').length;
      expect(graph.nodes.size, name).toBe(nodeCount);
    }
  });
});
