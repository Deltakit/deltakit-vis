import type { LCondition, LPort } from '@/control-flow/layout/layoutGraph';
import { portId } from '@/control-flow/layout/layoutGraph';
import { CF_THEME } from '@/control-flow/theme';

/**
 * The `scf.condition` ending a while's check region. Only the condition enters the diamond (by
 * its own diamond port, as a double line); the diamond's control arrows pick a group of ports,
 * `exit` (right edge) or `do` (bottom edge). The values themselves run through as dashed wires,
 * drawn with the other wires.
 */
export function ConditionBlock({ cond, ports }: { cond: LCondition; ports: Map<string, LPort> }) {
  const { x, y, w, h, diamond, inGroup, exitGroup, doGroup } = cond;
  const conditionPort = ports.get(portId.in(cond.id, 0));
  const exitX = exitGroup.x;
  const doY = doGroup.y;
  const d = 11;
  const expression = cond.node.condition_expression ?? cond.node.alias;

  return (
    <g data-testid={`cf-condition-${cond.id}`}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={CF_THEME.conditionFill}
        stroke={CF_THEME.conditionStroke}
        strokeDasharray="5 4"
      />
      <text x={x + 14} y={y + 20} fontSize={13} fontWeight={700} fill={CF_THEME.conditionText}>
        condition
      </text>
      {expression && (
        <text x={x + 14} y={y + 37} fontSize={12} fill={CF_THEME.conditionText}>
          {expression}
        </text>
      )}

      {conditionPort && (
        <g stroke={CF_THEME.classical} fill="none">
          <line x1={conditionPort.x + 6} y1={conditionPort.y - 1.5} x2={diamond.x - d} y2={diamond.y - 1.5} />
          <line x1={conditionPort.x + 6} y1={conditionPort.y + 1.5} x2={diamond.x - d} y2={diamond.y + 1.5} />
        </g>
      )}

      {/* Control arrows: exit to the right, do downwards. */}
      <g stroke={CF_THEME.text} strokeWidth={1.4} fill={CF_THEME.text}>
        <line x1={diamond.x + d} y1={diamond.y} x2={exitX - 6} y2={diamond.y} />
        <path d={`M ${exitX - 1} ${diamond.y} l -7 -4 v 8 z`} />
        <line x1={diamond.x} y1={diamond.y + d} x2={diamond.x} y2={doY - 6} />
        <path d={`M ${diamond.x} ${doY - 1} l -4 -7 h 8 z`} />
      </g>
      <text x={diamond.x + d + 4} y={diamond.y - 6} fontSize={11} fill={CF_THEME.text}>
        exit
      </text>
      <text x={diamond.x + 6} y={diamond.y + d + 14} fontSize={11} fill={CF_THEME.text}>
        do
      </text>
      <path
        d={`M ${diamond.x} ${diamond.y - d} L ${diamond.x + d} ${diamond.y} L ${diamond.x} ${diamond.y + d} L ${diamond.x - d} ${diamond.y} Z`}
        fill={CF_THEME.diamond}
      />

      {[inGroup, exitGroup, doGroup].map((g, i) => (
        <rect key={i} x={g.x} y={g.y} width={g.w} height={g.h} rx={4} fill="#fff" stroke={CF_THEME.muted} />
      ))}
    </g>
  );
}
