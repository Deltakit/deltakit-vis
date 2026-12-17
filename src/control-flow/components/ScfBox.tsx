import type { LScf } from '@/control-flow/layout/layoutGraph';
import { CF_THEME } from '@/control-flow/theme';

export type Branch = 'then' | 'else';

interface ScfBoxProps {
  box: LScf;
  onToggle: (id: string) => void;
  onPassChange: (id: string, pass: number) => void;
  branch?: Branch;
  onBranchChange: (id: string, branch: Branch | undefined) => void;
}

/** Heading text after `while`/`if`: the condition expression, else the tested value's name. */
export function conditionText(box: LScf): string {
  return box.node.condition_expression ?? box.node.alias ?? '';
}

/** The frame and heading of a while/if box; its regions and contents are drawn separately. */
export function ScfBox({ box, onToggle, onPassChange, branch, onBranchChange }: ScfBoxProps) {
  const { x, y, w, h, node, collapsed } = box;
  const isWhile = node.kind === 'while';
  const condition = conditionText(box);

  return (
    <g data-testid={`cf-scf-${node.id}`} data-collapsed={collapsed}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={CF_THEME.boxFill}
        fillOpacity={collapsed ? 1 : 0.6}
        stroke={CF_THEME.boxStroke}
        strokeWidth={1.5}
        strokeDasharray={isWhile ? undefined : '5 4'}
      />
      <CollapseToggle x={x - 9} y={y - 9} collapsed={collapsed} onClick={() => onToggle(node.id)} />

      {collapsed ? (
        <>
          <text x={x + w / 2} y={y + h / 2 - 8} textAnchor="middle" fontSize={16} fontWeight={700} fill={CF_THEME.text}>
            {node.kind}
          </text>
          {condition && (
            <text x={x + w / 2} y={y + h / 2 + 9} textAnchor="middle" fontSize={12} fill={CF_THEME.conditionText}>
              {condition}
            </text>
          )}
          <text x={x + w / 2} y={y + h / 2 + 24} textAnchor="middle" fontSize={10} fill={CF_THEME.muted}>
            {node.operation_count ?? 0} ops
          </text>
        </>
      ) : (
        <>
          <text x={x + 34} y={y + 30} fontSize={20} fontWeight={700} fill={CF_THEME.text}>
            {node.kind}
          </text>
          {isWhile ? (
            <PassesStepper x={x + 110} y={y + 13} pass={box.pass} onChange={(p) => onPassChange(node.id, p)} />
          ) : (
            <>
              {condition && (
                <text x={x + 64} y={y + 30} fontSize={16} fill={CF_THEME.conditionText}>
                  {condition}
                </text>
              )}
              <BranchToggle
                x={x + 64 + condition.length * 9.6 + (condition ? 18 : 0)}
                y={y + 14}
                branch={branch}
                hasElse={node.regions.length > 1}
                onChange={(b) => onBranchChange(node.id, b)}
              />
            </>
          )}
        </>
      )}
    </g>
  );
}

function CollapseToggle({ x, y, collapsed, onClick }: { x: number; y: number; collapsed: boolean; onClick: () => void }) {
  return (
    <g
      role="button"
      aria-label={collapsed ? 'Expand' : 'Collapse'}
      data-testid="cf-collapse-toggle"
      style={{ cursor: 'pointer' }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <rect x={x} y={y} width={18} height={18} rx={2} fill="#fff" stroke={CF_THEME.conditionStroke} />
      <line x1={x + 5} y1={y + 9} x2={x + 13} y2={y + 9} stroke={CF_THEME.conditionText} strokeWidth={1.5} />
      {collapsed && <line x1={x + 9} y1={y + 5} x2={x + 9} y2={y + 13} stroke={CF_THEME.conditionText} strokeWidth={1.5} />}
    </g>
  );
}

/** `passes − n +`: which pass of the loop the wiring into `check` shows. */
function PassesStepper({ x, y, pass, onChange }: { x: number; y: number; pass: number; onChange: (pass: number) => void }) {
  const cell = (cx: number, label: string, onClick?: () => void, disabled?: boolean) => (
    <g
      role={onClick ? 'button' : undefined}
      aria-label={label === '+' ? 'Next pass' : label === '−' ? 'Previous pass' : undefined}
      style={{ cursor: onClick && !disabled ? 'pointer' : 'default' }}
      opacity={disabled ? 0.35 : 1}
      onClick={(e) => {
        e.stopPropagation();
        if (onClick && !disabled) onClick();
      }}
    >
      <rect x={cx} y={y} width={26} height={24} fill="#fff" stroke={CF_THEME.opStroke} />
      <text x={cx + 13} y={y + 16} textAnchor="middle" fontSize={13} fontWeight={onClick ? 400 : 700} fill={CF_THEME.text}>
        {label}
      </text>
    </g>
  );
  return (
    <g data-testid="cf-passes">
      <rect x={x} y={y} width={78} height={24} fill="#fff" stroke={CF_THEME.opStroke} />
      <text x={x + 10} y={y + 16} fontSize={12} fill={CF_THEME.text}>
        passes
      </text>
      {cell(x + 78, '−', () => onChange(pass - 1), pass <= 1)}
      {cell(x + 104, String(pass))}
      {cell(x + 130, '+', () => onChange(pass + 1))}
    </g>
  );
}

/** `then | else`: highlight one arm of an if, or neither. */
function BranchToggle({
  x,
  y,
  branch,
  hasElse,
  onChange,
}: {
  x: number;
  y: number;
  branch?: Branch;
  hasElse: boolean;
  onChange: (branch: Branch | undefined) => void;
}) {
  const options: Branch[] = hasElse ? ['then', 'else'] : ['then'];
  return (
    <g data-testid="cf-branch-toggle">
      {options.map((option, i) => {
        const active = branch === option;
        return (
          <g
            key={option}
            role="button"
            aria-label={option}
            style={{ cursor: 'pointer' }}
            onClick={(e) => {
              e.stopPropagation();
              onChange(active ? undefined : option);
            }}
          >
            <rect
              x={x + i * 48}
              y={y}
              width={48}
              height={24}
              fill={active ? CF_THEME.conditionText : '#fff'}
              stroke={CF_THEME.conditionStroke}
            />
            <text
              x={x + i * 48 + 24}
              y={y + 16}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill={active ? '#fff' : CF_THEME.conditionText}
            >
              {option}
            </text>
          </g>
        );
      })}
    </g>
  );
}
