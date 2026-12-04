import type { ControlFlowNode } from '@/types/controlFlowData';

/**
 * Short display names for op nodes. The payload carries only the op name, not its attributes,
 * so a measurement shows as `M` rather than `M_Z` until the basis is sent.
 */
const OP_ALIASES: Record<string, string> = {
  'log_asm.measure': 'M',
  'log_asm.meas_stab': 'stab_round',
  'log_asm.patch_dec': 'patch',
  'log_asm.prepare': 'prepare',
  'log_asm.grow': 'grow',
  'log_asm.shrink': 'shrink',
  'qcore.alloc_qubit': 'alloc',
  'qstruct.output': 'output',
  'arith.constant': 'const',
  'arith.cmpi': 'cmp',
  'arith.addi': 'add',
  'arith.subi': 'sub',
  'arith.muli': 'mul',
  'arith.andi': 'and',
  'arith.ori': 'or',
  'arith.xori': 'xor',
};

/** Name shown on an op node: its alias (e.g. a call's callee), a known short name, or the op name. */
export function opTitle(node: ControlFlowNode): string {
  if (node.alias) return node.alias;
  return OP_ALIASES[node.op_name] ?? node.op_name;
}

/** `in, in → out, out` summary under an op's title. */
export function opSubtitle(inputs: string[], outputs: string[]): string {
  const left = inputs.join(', ');
  const right = outputs.join(', ');
  if (!left && !right) return '';
  if (!right) return left;
  return left ? `${left} → ${right}` : `→ ${right}`;
}
