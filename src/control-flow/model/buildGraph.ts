import type {
  ControlFlowData,
  ControlFlowEdge,
  ControlFlowNode,
  ControlFlowRegion,
  ControlFlowRegionRole,
  ControlFlowValueKind,
} from '@/types/controlFlowData';

export interface ValueInfo {
  label: string;
  kind: ControlFlowValueKind;
}

/** Indexed control-flow graph: the flat `ops` list turned into a tree plus lookups. */
export interface ControlFlowGraph {
  nodes: Map<string, ControlFlowNode>;
  regions: Map<string, ControlFlowRegion>;
  edges: ControlFlowEdge[];
  /** Nodes at the top level, in program order. */
  topLevel: ControlFlowNode[];
  /** Nodes directly inside each region, in program order. */
  children: Map<string, ControlFlowNode[]>;
  values: Map<string, ValueInfo>;
}

export function buildGraph(data: ControlFlowData): ControlFlowGraph {
  const nodes = new Map<string, ControlFlowNode>();
  const regions = new Map<string, ControlFlowRegion>();
  const edges: ControlFlowEdge[] = [];
  for (const item of data.ops) {
    if (item.type === 'node') nodes.set(item.id, item);
    else if (item.type === 'region') regions.set(item.id, item);
    else if (item.type === 'edge') edges.push(item);
  }

  const topLevel: ControlFlowNode[] = [];
  const children = new Map<string, ControlFlowNode[]>();
  for (const region of regions.values()) children.set(region.id, []);
  for (const node of nodes.values()) {
    if (node.parent === null) topLevel.push(node);
    else children.get(node.parent)?.push(node);
  }

  const graph: ControlFlowGraph = { nodes, regions, edges, topLevel, children, values: new Map() };
  graph.values = collectValues(graph);
  return graph;
}

/**
 * Label and kind of every value. Edges carry them for used values; unused ones (e.g. loop
 * results nothing reads) take them from the value they are forwarded from, else their id.
 */
function collectValues(graph: ControlFlowGraph): Map<string, ValueInfo> {
  const values = new Map<string, ValueInfo>();
  for (const edge of graph.edges) {
    if (!values.has(edge.value)) values.set(edge.value, { label: edge.label, kind: edge.kind });
  }
  const inherit = (value: string | undefined, from: string | undefined) => {
    if (!value || values.has(value)) return;
    const info = from ? values.get(from) : undefined;
    if (info) values.set(value, { label: value, kind: info.kind });
  };
  for (const node of graph.nodes.values()) {
    if (node.kind === 'while') {
      const before = regionByRole(graph, node, 'before');
      const after = regionByRole(graph, node, 'after');
      const forwarded = whileCondition(graph, node) ? operandValues(graph, whileCondition(graph, node)!.id).slice(1) : [];
      operandValues(graph, node.id).forEach((v, i) => inherit(before?.arguments[i], v));
      forwarded.forEach((v, i) => {
        inherit(node.results[i], v);
        inherit(after?.arguments[i], v);
      });
    } else if (node.kind === 'if') {
      for (const regionId of node.regions) {
        graph.regions.get(regionId)?.results.forEach((v, i) => inherit(node.results[i], v));
      }
    }
  }
  for (const node of graph.nodes.values()) {
    for (const v of node.results) if (!values.has(v)) values.set(v, { label: v, kind: 'quantum' });
  }
  for (const region of graph.regions.values()) {
    for (const v of region.arguments) if (!values.has(v)) values.set(v, { label: v, kind: 'quantum' });
  }
  return values;
}

export function regionByRole(
  graph: ControlFlowGraph,
  node: ControlFlowNode,
  role: ControlFlowRegionRole,
): ControlFlowRegion | undefined {
  return node.regions.map((id) => graph.regions.get(id)).find((r) => r?.role === role);
}

/** The `scf.condition` node ending a while loop's `before` region. */
export function whileCondition(graph: ControlFlowGraph, node: ControlFlowNode): ControlFlowNode | undefined {
  const before = regionByRole(graph, node, 'before');
  if (!before) return undefined;
  return graph.children.get(before.id)?.find((child) => child.kind === 'condition');
}

/** Operand values of a node, by operand index (holes left undefined). */
export function operandValues(graph: ControlFlowGraph, nodeId: string): string[] {
  const operands: string[] = [];
  for (const edge of graph.edges) {
    if (edge.target === nodeId) operands[edge.targetIndex] = edge.value;
  }
  return operands;
}

/** Region that directly contains an item (node or region), or null at the top level. */
function parentRegion(graph: ControlFlowGraph, id: string): string | null {
  const node = graph.nodes.get(id);
  if (node) return node.parent;
  const region = graph.regions.get(id);
  if (region) return graph.nodes.get(region.owner)?.parent ?? null;
  return null;
}

/**
 * Containers (scf node ids and region ids) enclosing an item, outermost first. A region's own
 * id is included: an edge from or to a region id is an argument/result port of that region,
 * i.e. inside it.
 */
export function containerChain(graph: ControlFlowGraph, id: string): string[] {
  const chain: string[] = [];
  let regionId: string | null = graph.regions.has(id) ? id : parentRegion(graph, id);
  while (regionId) {
    const region = graph.regions.get(regionId);
    if (!region) break;
    chain.unshift(region.owner, regionId);
    regionId = graph.nodes.get(region.owner)?.parent ?? null;
  }
  return chain;
}

/** The ancestor of `id` that sits directly in `regionId` (null: top level), if any. */
export function ancestorIn(graph: ControlFlowGraph, id: string, regionId: string | null): string | undefined {
  let current: string | undefined = graph.regions.has(id) ? graph.regions.get(id)!.owner : id;
  while (current) {
    const node = graph.nodes.get(current);
    if (!node) return undefined;
    if (node.parent === regionId) return node.id;
    if (node.parent === null) return undefined;
    current = graph.regions.get(node.parent)?.owner;
  }
  return undefined;
}
