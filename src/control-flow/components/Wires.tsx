import type { LPort, LWire } from '@/control-flow/layout/layoutGraph';
import { roundedPath, type Point } from '@/control-flow/layout/route';
import { CF_THEME, kindColour } from '@/control-flow/theme';

/** Arrowhead markers, one per colour. */
export function WireMarkers() {
  return (
    <defs>
      {(['quantum', 'classical'] as const).map((kind) => (
        <marker
          key={kind}
          id={`cf-arrow-${kind}`}
          viewBox="0 0 10 10"
          refX={9}
          refY={5}
          markerWidth={7}
          markerHeight={7}
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={kindColour(kind)} />
        </marker>
      ))}
    </defs>
  );
}

/** Midpoint of a wire's longest segment, where its label goes. */
function labelPoint(points: Point[]): Point {
  let best: Point = points[0];
  let length = -1;
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    const l = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
    if (l > length) {
      length = l;
      best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    }
  }
  return best;
}

export function Wire({ wire }: { wire: LWire }) {
  const d = roundedPath(wire.points);
  const colour = wire.style === 'faint' ? CF_THEME.faint : kindColour(wire.kind);
  const passthrough = wire.style === 'passthrough';
  const label = wire.label ? labelPoint(wire.points) : undefined;

  return (
    <g data-testid="cf-wire" data-kind={wire.kind} data-style={wire.style}>
      {wire.style === 'condition' ? (
        // Double line: the condition stands out by shape, not only by colour.
        <>
          <path d={d} fill="none" stroke={colour} strokeWidth={4} />
          <path d={d} fill="none" stroke={CF_THEME.background} strokeWidth={1.4} />
        </>
      ) : (
        <path
          d={d}
          fill="none"
          stroke={colour}
          strokeWidth={passthrough ? 1 : 1.5}
          strokeOpacity={passthrough ? 0.55 : 1}
          strokeDasharray={passthrough || wire.style === 'faint' ? '3 3' : undefined}
          markerEnd={passthrough ? undefined : `url(#cf-arrow-${wire.kind})`}
        />
      )}
      {label && wire.label && (
        <g>
          <rect
            x={label[0] - (wire.label.length * 7 + 12) / 2}
            y={label[1] - 9}
            width={wire.label.length * 7 + 12}
            height={18}
            rx={2}
            fill="#fff"
            stroke={colour}
          />
          <text x={label[0]} y={label[1] + 4} textAnchor="middle" fontSize={11} fill={colour}>
            {wire.label}
          </text>
        </g>
      )}
    </g>
  );
}

export function Port({ port }: { port: LPort }) {
  const colour = port.kind === 'classical' ? CF_THEME.classical : CF_THEME.muted;
  if (port.shape === 'diamond') {
    const s = 5.5;
    return (
      <path
        d={`M ${port.x} ${port.y - s} L ${port.x + s} ${port.y} L ${port.x} ${port.y + s} L ${port.x - s} ${port.y} Z`}
        fill="#e0483e"
        stroke="#fff"
        strokeWidth={0.8}
      />
    );
  }
  return <rect x={port.x - 3.5} y={port.y - 3.5} width={7} height={7} fill={colour} />;
}
