/**
 * Control-flow graph payload, as written by deltakit-visualise's
 * `visualise-control-flow-graph` pass. Mirrors the `ControlFlow*Data` TypedDicts
 * in `deltakit_visualise/types.py`: keep the two in step.
 */

/** `scf`: while/if/condition. `op`: any op the compiler knows. `unknownOp`: one it does not. */
export type ControlFlowNodeCategory = 'scf' | 'op' | 'unknownOp';

export type ScfKind = 'while' | 'if' | 'condition';

/** The region's name in MLIR: before/after for `scf.while`, then/else for `scf.if`. */
export type ControlFlowRegionRole = 'before' | 'after' | 'then' | 'else';

export type ControlFlowValueKind = 'quantum' | 'classical';

export interface ControlFlowNode {
  type: 'node';
  id: string;
  category: ControlFlowNodeCategory;
  /** A `ScfKind` for scf nodes, the op name for op nodes, `unknownOp` otherwise. */
  kind: string;
  op_name: string;
  alias: string | null;
  /** Region containing the node, or null at the top level. */
  parent: string | null;
  regions: string[];
  condition: string | null;
  condition_expression: string | null;
  /** Values the node produces (its right-edge ports), in order. */
  results: string[];
  /** while/if only: values entering from outside, excluding the condition. */
  inputs: string[] | null;
  /** while/if only: number of op/unknownOp nodes nested inside, at any depth. */
  operation_count: number | null;
}

export interface ControlFlowRegion {
  type: 'region';
  id: string;
  role: ControlFlowRegionRole;
  /** check/do for while, then/else for if. */
  alias: string;
  owner: string;
  /** Values entering the region (its left-edge ports). */
  arguments: string[];
  /** Values leaving through `scf.yield` (its right-edge ports). */
  results: string[];
}

/** One use of an SSA value. `source`/`target` are a node or a region id. */
export interface ControlFlowEdge {
  type: 'edge';
  value: string;
  label: string;
  valueType: string;
  kind: ControlFlowValueKind;
  /** Producing node, or the region whose argument it is. */
  source: string;
  /** Result index on the node, or argument index in the region. */
  sourceIndex: number;
  /** Using node, or the region whose result it is. */
  target: string;
  /** Operand index on the node, or result index in the region. */
  targetIndex: number;
}

export type ControlFlowItem = ControlFlowNode | ControlFlowRegion | ControlFlowEdge;

export interface ControlFlowData {
  type: 'control_flow';
  ops: ControlFlowItem[];
}
