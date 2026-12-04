import type { LRegion } from '@/control-flow/layout/layoutGraph';
import { CF_THEME } from '@/control-flow/theme';

/**
 * A region of a while/if: `check`/`do` or `then`/`else`. Regions of one box are stacked with
 * no gap, so a lower region draws its top border dashed, as a divider. A `then` region names
 * the condition it runs under.
 */
export function RegionBox({ region, condition, dimmed }: { region: LRegion; condition?: string; dimmed?: boolean }) {
  const { x, y, w, h, joined } = region;
  const label = region.region.role === 'then' && condition ? `then · ${condition}` : region.region.alias;
  return (
    <g data-testid={`cf-region-${region.id}`} opacity={dimmed ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={h} fill={CF_THEME.regionFill} stroke="none" />
      {/* Sides and bottom solid; the top solid unless it continues the region above. */}
      <path d={`M ${x} ${y} V ${y + h} H ${x + w} V ${y}`} fill="none" stroke={CF_THEME.regionStroke} />
      <line
        x1={x}
        y1={y}
        x2={x + w}
        y2={y}
        stroke={CF_THEME.regionStroke}
        strokeDasharray={joined ? '4 3' : undefined}
      />
      <text x={x + 12} y={y + 19} fontSize={12} fill={CF_THEME.regionLabel}>
        {label}
      </text>
    </g>
  );
}
