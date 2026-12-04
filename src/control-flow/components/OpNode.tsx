import type { LOp } from '@/control-flow/layout/layoutGraph';
import { CF_THEME } from '@/control-flow/theme';

/** A non-scf op inside a region. Unknown ops are grey and dashed, with the raw op name. */
export function OpNode({ op }: { op: LOp }) {
  const unknown = op.node.category === 'unknownOp';
  return (
    <g data-testid={`cf-op-${op.id}`} data-category={op.node.category}>
      <title>{op.node.op_name}</title>
      <rect
        x={op.x}
        y={op.y}
        width={op.w}
        height={op.h}
        fill={unknown ? CF_THEME.unknownFill : CF_THEME.opFill}
        stroke={unknown ? CF_THEME.unknownStroke : CF_THEME.opStroke}
        strokeDasharray={unknown ? '4 3' : undefined}
        style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.06))' }}
      />
      <text
        x={op.x + op.w / 2}
        y={op.y + op.h / 2 - (op.subtitle ? 3 : -5)}
        textAnchor="middle"
        fontSize={14}
        fontWeight={700}
        fontStyle={unknown ? 'italic' : undefined}
        fill={CF_THEME.text}
      >
        {op.title}
      </text>
      {op.subtitle && (
        <text x={op.x + op.w / 2} y={op.y + op.h / 2 + 14} textAnchor="middle" fontSize={11} fill={CF_THEME.muted}>
          {op.subtitle}
        </text>
      )}
    </g>
  );
}
