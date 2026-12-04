import type { ControlFlowNode, ControlFlowRegion, ControlFlowValueKind } from '@/types/controlFlowData';
import {
  ancestorIn,
  containerChain,
  operandValues,
  regionByRole,
  whileCondition,
  type ControlFlowGraph,
} from '@/control-flow/model/buildGraph';
import { opSubtitle, opTitle } from '@/control-flow/aliases';
import { route, type FlowDir, type Point } from './route';

/** UI state the layout depends on. */
export interface ViewState {
  /** Ids of collapsed while/if nodes. */
  collapsed: ReadonlySet<string>;
  /** Pass shown for each while node (1 = first pass; default 1). */
  passes: ReadonlyMap<string, number>;
}

export interface LPort {
  id: string;
  x: number;
  y: number;
  dir: FlowDir;
  kind: ControlFlowValueKind;
  shape: 'square' | 'diamond';
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LOp extends Rect {
  id: string;
  node: ControlFlowNode;
  title: string;
  subtitle: string;
}

export interface LRegion extends Rect {
  id: string;
  region: ControlFlowRegion;
  /** Draw the top border dashed: the region continues the one above it. */
  joined: boolean;
}

export interface LScf extends Rect {
  id: string;
  node: ControlFlowNode;
  collapsed: boolean;
  pass: number;
}

export interface LCondition extends Rect {
  id: string;
  node: ControlFlowNode;
  diamond: { x: number; y: number };
  /** Pill holding the input ports, on the left edge. */
  inGroup: Rect;
  /** Pill holding the exit ports, on the right edge. */
  exitGroup: Rect;
  /** Pill holding the do ports, on the bottom edge. */
  doGroup: Rect;
}

/**
 * `value`: data flow. `condition`: the condition into a diamond or an if.
 * `passthrough`: a value running through a condition unchanged. `faint`: a link not taken on
 * the pass shown.
 */
export type WireStyle = 'value' | 'condition' | 'passthrough' | 'faint';

export interface LWire {
  id: string;
  points: Point[];
  kind: ControlFlowValueKind;
  style: WireStyle;
  label?: string;
}

export interface ControlFlowLayout {
  width: number;
  height: number;
  /** Parents before children, so drawing in order keeps containers behind their contents. */
  scfs: LScf[];
  regions: LRegion[];
  ops: LOp[];
  conditions: LCondition[];
  ports: Map<string, LPort>;
  wires: LWire[];
}

export const SIZES = {
  margin: 40,
  opMinW: 140,
  opMinH: 56,
  portGap: 18,
  colGap: 72,
  rowGap: 28,
  regionPadX: 44,
  regionPadTop: 34,
  regionPadBottom: 22,
  regionMinW: 220,
  regionMinH: 72,
  boxPadX: 34,
  headerH: 52,
  boxPadBottom: 30,
  condW: 150,
  condGap: 44,
  collapsedMinW: 170,
  collapsedMinH: 72,
  charW: 7.5,
} as const;

/** Port ids. Box and region input ports are keyed by value, the rest by index. */
export const portId = {
  in: (owner: string, key: string | number) => `${owner}:in:${key}`,
  out: (owner: string, index: number) => `${owner}:out:${index}`,
  cond: (owner: string) => `${owner}:cond`,
  exit: (owner: string, index: number) => `${owner}:exit:${index}`,
  do: (owner: string, index: number) => `${owner}:do:${index}`,
};

export function layoutGraph(graph: ControlFlowGraph, view: ViewState): ControlFlowLayout {
  return new Layouter(graph, view).run();
}

interface Size {
  w: number;
  h: number;
}

interface Sequence extends Size {
  /** Child id → offset inside the sequence. */
  offsets: Map<string, { x: number; y: number }>;
}

class Layouter {
  private readonly out: ControlFlowLayout = {
    width: 0,
    height: 0,
    scfs: [],
    regions: [],
    ops: [],
    conditions: [],
    ports: new Map(),
    wires: [],
  };
  /** Values entering each scf box or region from outside it, in order. */
  private readonly entries = new Map<string, string[]>();
  private readonly sizes = new Map<string, Size>();
  private readonly sequences = new Map<string | null, Sequence>();

  private readonly graph: ControlFlowGraph;
  private readonly view: ViewState;

  constructor(graph: ControlFlowGraph, view: ViewState) {
    this.graph = graph;
    this.view = view;
  }

  run(): ControlFlowLayout {
    this.collectEntries();
    const top = this.sequence(null);
    for (const node of this.graph.topLevel) {
      const offset = top.offsets.get(node.id)!;
      this.place(node, SIZES.margin + offset.x, SIZES.margin + offset.y);
    }
    this.out.width = top.w + 2 * SIZES.margin;
    this.out.height = top.h + 2 * SIZES.margin;
    this.edgeWires();
    this.implicitWires();
    return this.out;
  }

  // ---------------------------------------------------------------- structure helpers

  private isCollapsed(id: string): boolean {
    return this.view.collapsed.has(id);
  }

  /** Whether an item sits inside a collapsed box, so is not drawn. */
  private isHidden(id: string): boolean {
    return containerChain(this.graph, id).some((c) => this.graph.nodes.has(c) && this.isCollapsed(c));
  }

  private kindOf(value: string | undefined): ControlFlowValueKind {
    return (value && this.graph.values.get(value)?.kind) || 'quantum';
  }

  private labelOf(value: string): string {
    return this.graph.values.get(value)?.label ?? value;
  }

  /** Nodes laid out in a region's sequence: the condition of a while is placed by the while. */
  private sequenceNodes(regionId: string | null): ControlFlowNode[] {
    const nodes = regionId === null ? this.graph.topLevel : this.graph.children.get(regionId) ?? [];
    return nodes.filter((n) => n.kind !== 'condition');
  }

  /**
   * Containers each edge crosses into, recorded as that container's entering values. A
   * collapsed box stops the walk: the value ends at the box's input port.
   */
  private collectEntries(): void {
    for (const node of this.graph.nodes.values()) {
      if (node.kind === 'while' || node.kind === 'if') this.entries.set(node.id, [...(node.inputs ?? [])]);
    }
    for (const region of this.graph.regions.values()) this.entries.set(region.id, []);
    for (const edge of this.graph.edges) {
      if (this.isHidden(edge.source)) continue;
      for (const container of this.entered(edge.source, edge.target)) {
        this.addEntry(container, edge.value);
        if (this.graph.nodes.has(container) && this.isCollapsed(container)) break;
      }
      const target = this.graph.nodes.get(edge.target);
      if (target?.kind === 'while') this.addEntry(target.id, edge.value);
    }
  }

  private addEntry(container: string, value: string): void {
    const list = this.entries.get(container);
    const region = this.graph.regions.get(container);
    if (!list || list.includes(value) || region?.arguments.includes(value)) return;
    list.push(value);
  }

  /** Containers enclosing `target` but not `source`, outermost first. */
  private entered(source: string, target: string): string[] {
    const from = containerChain(this.graph, source);
    const to = containerChain(this.graph, target);
    let k = 0;
    while (k < from.length && k < to.length && from[k] === to[k]) k++;
    return to.slice(k);
  }

  // ---------------------------------------------------------------- measuring

  private operandCount(node: ControlFlowNode): number {
    return operandValues(this.graph, node.id).length;
  }

  /** Op results drawn on the bottom edge: classical results of an op that also has quantum ones. */
  private splitResults(node: ControlFlowNode): { right: number[]; bottom: number[] } {
    const kinds = node.results.map((v) => this.kindOf(v));
    const mixed = kinds.includes('quantum') && kinds.includes('classical');
    const right: number[] = [];
    const bottom: number[] = [];
    kinds.forEach((k, i) => (mixed && k === 'classical' ? bottom : right).push(i));
    return { right, bottom };
  }

  private opLabels(node: ControlFlowNode): { title: string; subtitle: string } {
    const inputs = operandValues(this.graph, node.id).map((v) => (v ? this.labelOf(v) : '?'));
    const outputs = node.results.map((v) => this.labelOf(v));
    return { title: opTitle(node), subtitle: opSubtitle(inputs, outputs) };
  }

  private size(node: ControlFlowNode): Size {
    const cached = this.sizes.get(node.id);
    if (cached) return cached;
    let size: Size;
    if (node.kind === 'while' || node.kind === 'if') {
      size = this.isCollapsed(node.id) ? this.collapsedSize(node) : this.boxSize(node);
    } else {
      const { title, subtitle } = this.opLabels(node);
      const { right } = this.splitResults(node);
      const ports = Math.max(this.operandCount(node), right.length);
      size = {
        w: Math.max(SIZES.opMinW, title.length * 9 + 48, subtitle.length * 6.6 + 36),
        h: Math.max(SIZES.opMinH, ports * SIZES.portGap + 22),
      };
    }
    this.sizes.set(node.id, size);
    return size;
  }

  private collapsedSize(node: ControlFlowNode): Size {
    const ports = Math.max(this.entries.get(node.id)!.length, node.results.length);
    const text = node.condition_expression ?? node.alias ?? '';
    return {
      w: Math.max(SIZES.collapsedMinW, text.length * SIZES.charW + 70),
      h: Math.max(SIZES.collapsedMinH, ports * SIZES.portGap + 28),
    };
  }

  private portColumnHeight(count: number): number {
    return 22 + count * 22;
  }

  private regionSize(region: ControlFlowRegion): Size {
    const content = this.sequence(region.id);
    const ports = Math.max(region.arguments.length + this.entries.get(region.id)!.length, region.results.length);
    return {
      w: Math.max(SIZES.regionMinW, content.w + 2 * SIZES.regionPadX),
      h: Math.max(
        SIZES.regionMinH,
        content.h + SIZES.regionPadTop + SIZES.regionPadBottom,
        SIZES.regionPadTop + this.portColumnHeight(ports),
      ),
    };
  }

  /** Sizes of an expanded box's regions, stretched to a common width. */
  private boxRegions(node: ControlFlowNode): { region: ControlFlowRegion; w: number; h: number }[] {
    const regions = node.regions.map((id) => this.graph.regions.get(id)!).filter(Boolean);
    const sizes = regions.map((r) => this.regionSize(r));
    const w = Math.max(...sizes.map((s) => s.w));
    const result = regions.map((region, i) => ({ region, w, h: sizes[i].h }));
    if (node.kind === 'while') {
      const before = result.find((r) => r.region.role === 'before');
      if (before) before.h = Math.max(before.h, this.conditionHeight(node) + 40);
    }
    return result;
  }

  private forwardedCount(condition: ControlFlowNode | undefined): number {
    return condition ? Math.max(0, operandValues(this.graph, condition.id).length - 1) : 0;
  }

  private conditionHeight(node: ControlFlowNode): number {
    const n = this.forwardedCount(whileCondition(this.graph, node));
    return Math.max(100, 62 + (n + 1) * 22);
  }

  private boxSize(node: ControlFlowNode): Size {
    const regions = this.boxRegions(node);
    const regionsW = regions[0]?.w ?? SIZES.regionMinW;
    const regionsH = regions.reduce((sum, r) => sum + r.h, 0);
    const ports = Math.max(this.entries.get(node.id)!.length, node.results.length);
    const condW = node.kind === 'while' ? SIZES.condGap + SIZES.condW : 0;
    return {
      w: 2 * SIZES.boxPadX + regionsW + condW,
      h: Math.max(SIZES.headerH + regionsH + SIZES.boxPadBottom, 22 + this.portColumnHeight(ports)),
    };
  }

  /**
   * Lay out the nodes of a region (null: top level) in columns: a node goes one column right of
   * the latest sibling it takes a value from, and nodes in a column stack in program order.
   */
  private sequence(regionId: string | null): Sequence {
    const cached = this.sequences.get(regionId);
    if (cached) return cached;
    const nodes = this.sequenceNodes(regionId);
    const column = new Map<string, number>();
    for (const node of nodes) column.set(node.id, 0);
    for (const node of nodes) {
      for (const edge of this.graph.edges) {
        if (ancestorIn(this.graph, edge.target, regionId) !== node.id) continue;
        const source = ancestorIn(this.graph, edge.source, regionId);
        if (source && source !== node.id && column.has(source)) {
          column.set(node.id, Math.max(column.get(node.id)!, column.get(source)! + 1));
        }
      }
    }
    // Pull each node right to just before its nearest consumer, so constants and declarations
    // sit next to what uses them rather than piling up in the first column.
    for (const node of [...nodes].reverse()) {
      let nearest = Infinity;
      for (const edge of this.graph.edges) {
        if (ancestorIn(this.graph, edge.source, regionId) !== node.id) continue;
        const target = ancestorIn(this.graph, edge.target, regionId);
        if (target && target !== node.id && column.has(target)) nearest = Math.min(nearest, column.get(target)!);
      }
      if (nearest !== Infinity) column.set(node.id, Math.max(column.get(node.id)!, nearest - 1));
    }
    const columns: ControlFlowNode[][] = [];
    for (const node of nodes) (columns[column.get(node.id)!] ??= []).push(node);

    const offsets = new Map<string, { x: number; y: number }>();
    let x = 0;
    let h = 0;
    for (const col of columns) {
      if (!col) continue;
      let y = 0;
      let colW = 0;
      for (const node of col) {
        const size = this.size(node);
        offsets.set(node.id, { x, y });
        y += size.h + SIZES.rowGap;
        colW = Math.max(colW, size.w);
      }
      h = Math.max(h, y - SIZES.rowGap);
      x += colW + SIZES.colGap;
    }
    const seq: Sequence = { w: Math.max(0, x - SIZES.colGap), h: Math.max(0, h), offsets };
    this.sequences.set(regionId, seq);
    return seq;
  }

  // ---------------------------------------------------------------- placing

  private addPort(id: string, x: number, y: number, dir: FlowDir, kind: ControlFlowValueKind, shape: LPort['shape'] = 'square') {
    this.out.ports.set(id, { id, x, y, dir, kind, shape });
  }

  /** y of the i-th of n ports centred on `centre`. */
  private spread(centre: number, i: number, n: number): number {
    return centre + (i - (n - 1) / 2) * SIZES.portGap;
  }

  private place(node: ControlFlowNode, x: number, y: number): void {
    if (node.kind === 'while' || node.kind === 'if') this.placeBox(node, x, y);
    else this.placeOp(node, x, y);
  }

  private placeOp(node: ControlFlowNode, x: number, y: number): void {
    const { w, h } = this.size(node);
    this.out.ops.push({ id: node.id, node, x, y, w, h, ...this.opLabels(node) });
    const operands = operandValues(this.graph, node.id);
    for (let i = 0; i < operands.length; i++) {
      this.addPort(portId.in(node.id, i), x, this.spread(y + h / 2, i, operands.length), 'right', this.kindOf(operands[i]));
    }
    const { right, bottom } = this.splitResults(node);
    right.forEach((r, i) =>
      this.addPort(portId.out(node.id, r), x + w, this.spread(y + h / 2, i, right.length), 'right', this.kindOf(node.results[r])),
    );
    bottom.forEach((r, i) =>
      this.addPort(portId.out(node.id, r), this.spread(x + w / 2, i, bottom.length), y + h, 'down', 'classical'),
    );
  }

  private placeBox(node: ControlFlowNode, x: number, y: number): void {
    const { w, h } = this.size(node);
    const collapsed = this.isCollapsed(node.id);
    this.out.scfs.push({ id: node.id, node, x, y, w, h, collapsed, pass: this.view.passes.get(node.id) ?? 1 });

    const entries = this.entries.get(node.id)!;
    const portTop = collapsed ? y + h / 2 - ((Math.max(entries.length, node.results.length) - 1) * SIZES.portGap) / 2 : y + 24;
    const gap = collapsed ? SIZES.portGap : 22;
    entries.forEach((v, i) => this.addPort(portId.in(node.id, v), x, portTop + i * gap, 'right', this.kindOf(v)));
    node.results.forEach((v, i) => this.addPort(portId.out(node.id, i), x + w, portTop + i * gap, 'right', this.kindOf(v)));
    if (node.kind === 'if') this.addPort(portId.cond(node.id), x + w / 2, y + h, 'up', 'classical');
    if (collapsed) return;

    let ry = y + SIZES.headerH;
    const rx = x + SIZES.boxPadX;
    this.boxRegions(node).forEach((r, i) => {
      this.placeRegion(r.region, rx, ry, r.w, r.h, i > 0);
      if (r.region.role === 'before') {
        const condition = whileCondition(this.graph, node);
        if (condition) this.placeCondition(condition, rx + r.w + SIZES.condGap, ry, r.h, node);
      }
      ry += r.h;
    });
  }

  private placeRegion(region: ControlFlowRegion, x: number, y: number, w: number, h: number, joined: boolean): void {
    this.out.regions.push({ id: region.id, region, x, y, w, h, joined });
    const inValues = [...region.arguments, ...this.entries.get(region.id)!];
    const top = y + SIZES.regionPadTop + 11;
    inValues.forEach((v, i) => this.addPort(portId.in(region.id, v), x, top + i * 22, 'right', this.kindOf(v)));
    region.results.forEach((v, i) => this.addPort(portId.out(region.id, i), x + w, top + i * 22, 'right', this.kindOf(v)));

    const seq = this.sequence(region.id);
    for (const child of this.sequenceNodes(region.id)) {
      const offset = seq.offsets.get(child.id)!;
      this.place(child, x + SIZES.regionPadX + offset.x, y + SIZES.regionPadTop + offset.y);
    }
  }

  private placeCondition(node: ControlFlowNode, x: number, regionY: number, regionH: number, owner: ControlFlowNode): void {
    const w = SIZES.condW;
    const h = this.conditionHeight(owner);
    const y = regionY + (regionH - h) / 2;
    const operands = operandValues(this.graph, node.id);
    const n = this.forwardedCount(node);
    const rowY = (i: number) => y + 52 + i * 22;

    // Forwarded values first, then the condition with its own diamond port.
    for (let i = 0; i < n; i++) {
      const kind = this.kindOf(operands[i + 1]);
      this.addPort(portId.in(node.id, i + 1), x, rowY(i), 'right', kind);
      this.addPort(portId.exit(node.id, i), x + w, rowY(i), 'right', kind);
      this.addPort(portId.do(node.id, i), x + 28 + i * 22, y + h, 'down', kind);
    }
    const condY = rowY(n);
    this.addPort(portId.in(node.id, 0), x, condY, 'right', 'classical', 'diamond');

    const pill = 8;
    const groupH = Math.max(rowY(n) - rowY(0), 0) + 2 * pill;
    const doW = Math.max(n - 1, 0) * 22 + 2 * pill;
    this.out.conditions.push({
      id: node.id,
      node,
      x,
      y,
      w,
      h,
      diamond: { x: x + w * 0.62, y: condY },
      inGroup: { x: x - pill / 2 - 1, y: rowY(0) - pill, w: pill + 2, h: groupH },
      exitGroup: { x: x + w - pill / 2 - 1, y: rowY(0) - pill, w: pill + 2, h: n ? groupH - 22 : 2 * pill },
      doGroup: { x: x + 28 - pill, y: y + h - pill / 2 - 1, w: doW, h: pill + 2 },
    });
  }

  // ---------------------------------------------------------------- wires

  private wire(from: string, to: string, kind: ControlFlowValueKind, style: WireStyle, label?: string): void {
    const a = this.out.ports.get(from);
    const b = this.out.ports.get(to);
    const id = `${from}->${to}`;
    if (!a || !b || this.out.wires.some((w) => w.id === id)) return;
    this.out.wires.push({ id, points: route(a, b), kind, style, label });
  }

  /** Port an edge leaves from. */
  private sourcePort(source: string, index: number, value: string): string {
    return this.graph.regions.has(source) ? portId.in(source, value) : portId.out(source, index);
  }

  /** Port an edge arrives at, when its target is drawn. */
  private targetPort(target: string, index: number, value: string): string {
    if (this.graph.regions.has(target)) return portId.out(target, index);
    const node = this.graph.nodes.get(target)!;
    if (node.kind === 'while') return portId.in(target, value);
    if (node.kind === 'if') return index === 0 ? portId.cond(target) : portId.in(target, value);
    return portId.in(target, index);
  }

  /** One wire per hop of each edge: from its source, through each box/region it enters, to its target. */
  private edgeWires(): void {
    // A classical value is labelled once, on the first wire leaving its source.
    const labelled = new Set<string>();
    for (const edge of this.graph.edges) {
      if (this.isHidden(edge.source)) continue;
      const hops = [this.sourcePort(edge.source, edge.sourceIndex, edge.value)];
      let stopped = false;
      for (const container of this.entered(edge.source, edge.target)) {
        if (this.graph.regions.has(container) && this.graph.regions.get(container)!.arguments.includes(edge.value)) continue;
        hops.push(portId.in(container, edge.value));
        if (this.graph.nodes.has(container) && this.isCollapsed(container)) {
          stopped = true;
          break;
        }
      }
      if (!stopped) hops.push(this.targetPort(edge.target, edge.targetIndex, edge.value));

      const last = hops[hops.length - 1];
      const intoCondition = !stopped && (last.endsWith(':cond') || this.graph.nodes.get(edge.target)?.kind === 'condition' && edge.targetIndex === 0);
      for (let i = 0; i + 1 < hops.length; i++) {
        const isLast = i + 2 === hops.length;
        const style: WireStyle = intoCondition && isLast ? 'condition' : 'value';
        const labelKey = `${hops[0]}|${edge.value}`;
        const label = i === 0 && edge.kind === 'classical' && !labelled.has(labelKey) ? edge.label : undefined;
        if (label) labelled.add(labelKey);
        this.wire(hops[i], hops[i + 1], edge.kind, style, label);
      }
    }
  }

  /** Links the payload leaves to the MLIR semantics (see `ControlFlowRegionData` in Python). */
  private implicitWires(): void {
    for (const scf of this.out.scfs) {
      if (scf.collapsed) continue;
      const node = scf.node;
      if (node.kind === 'while') this.whileWires(node, scf.pass);
      if (node.kind === 'if') {
        for (const regionId of node.regions) {
          const region = this.graph.regions.get(regionId)!;
          region.results.forEach((v, i) => this.wire(portId.out(regionId, i), portId.out(node.id, i), this.kindOf(v), 'value'));
        }
      }
    }
  }

  private whileWires(node: ControlFlowNode, pass: number): void {
    const before = regionByRole(this.graph, node, 'before');
    const after = regionByRole(this.graph, node, 'after');
    const condition = whileCondition(this.graph, node);
    if (before) {
      // First pass: the loop's operands. Later passes: what the do region yielded.
      operandValues(this.graph, node.id).forEach((v, i) => {
        const arg = before.arguments[i];
        if (arg) this.wire(portId.in(node.id, v), portId.in(before.id, arg), this.kindOf(v), pass === 1 ? 'value' : 'faint');
      });
      if (after && pass > 1) {
        after.results.forEach((v, i) => {
          const arg = before.arguments[i];
          if (arg) this.wire(portId.out(after.id, i), portId.in(before.id, arg), this.kindOf(v), 'value');
        });
      }
    }
    if (condition) {
      const forwarded = operandValues(this.graph, condition.id).slice(1);
      forwarded.forEach((v, i) => {
        const kind = this.kindOf(v);
        this.wire(portId.in(condition.id, i + 1), portId.exit(condition.id, i), kind, 'passthrough');
        this.wire(portId.in(condition.id, i + 1), portId.do(condition.id, i), kind, 'passthrough');
        this.wire(portId.exit(condition.id, i), portId.out(node.id, i), kind, 'value');
        const arg = after?.arguments[i];
        if (after && arg) this.wire(portId.do(condition.id, i), portId.in(after.id, arg), kind, 'value');
      });
    }
  }
}
