import type { ControlFlowData } from '@/types/controlFlowData';
import whileSimple from './while_simple.json';
import playground from './playground.json';
import whileLoop from './while.json';
import ifSimple from './if_simple.json';
import ifElse from './if_else.json';
import unknownOp from './unknown_op.json';
import conditionExpression from './condition_expression.json';

/**
 * Sample control-flow payloads, as produced by deltakit-visualise's control-flow graph pass.
 * Regenerate them when the pass output changes.
 */
export const CONTROL_FLOW_FIXTURES: Record<string, ControlFlowData> = {
  while_simple: whileSimple as ControlFlowData,
  while: whileLoop as ControlFlowData,
  if_simple: ifSimple as ControlFlowData,
  if_else: ifElse as ControlFlowData,
  unknown_op: unknownOp as ControlFlowData,
  condition_expression: conditionExpression as ControlFlowData,
  playground: playground as ControlFlowData,
};
