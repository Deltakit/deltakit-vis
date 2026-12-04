import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ControlFlowData } from '@/types/controlFlowData';
import { buildGraph } from './model/buildGraph';
import { layoutGraph, type ControlFlowLayout } from './layout/layoutGraph';
import { CF_THEME } from './theme';
import { OpNode } from './components/OpNode';
import { ScfBox, conditionText, type Branch } from './components/ScfBox';
import { RegionBox } from './components/RegionBox';
import { ConditionBlock } from './components/ConditionBlock';
import { Port, Wire, WireMarkers } from './components/Wires';

interface Transform {
  x: number;
  y: number;
  k: number;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
/** Room left for the title bar above the diagram. */
const TOP_INSET = 56;

/** Scale and offset that fit the whole layout in a viewport of the given size. */
export function fitTransform(layout: ControlFlowLayout, width: number, height: number, top = TOP_INSET): Transform {
  if (!width || !height) return { x: 0, y: top, k: 1 };
  const available = Math.max(1, height - top);
  const k = Math.min(1.2, Math.max(MIN_ZOOM, Math.min(width / layout.width, available / layout.height)));
  return { x: (width - layout.width * k) / 2, y: top + (available - layout.height * k) / 2, k };
}

/**
 * Control-flow graph view: while/if boxes with their regions, the ops inside them, and the
 * values flowing between them. Every while/if can be collapsed to its inputs, condition and
 * outputs. Drag to pan, scroll to zoom.
 */
export function ControlFlowDiagram({ data }: { data: ControlFlowData }) {
  const graph = useMemo(() => buildGraph(data), [data]);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [passes, setPasses] = useState<Map<string, number>>(() => new Map());
  const [branches, setBranches] = useState<Map<string, Branch>>(() => new Map());
  const layout = useMemo(() => layoutGraph(graph, { collapsed, passes }), [graph, collapsed, passes]);

  const svgRef = useRef<SVGSVGElement>(null);
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  const fit = useCallback(() => {
    const svg = svgRef.current;
    if (svg) setTransform(fitTransform(layout, svg.clientWidth, svg.clientHeight));
  }, [graph]); // Fit when the payload changes, not on every collapse.
  useEffect(fit, [fit]);

  useEffect(() => {
    setCollapsed(new Set());
    setPasses(new Map());
    setBranches(new Map());
  }, [graph]);

  // Wheel zoom around the cursor. Registered by hand so it can be non-passive.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      setTransform((t) => {
        const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, t.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: px - ((px - t.x) * k) / t.k, y: py - ((py - t.y) * k) / t.k };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const toggle = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setPass = (id: string, pass: number) => setPasses((prev) => new Map(prev).set(id, Math.max(1, pass)));
  const setBranch = (id: string, branch: Branch | undefined) =>
    setBranches((prev) => {
      const next = new Map(prev);
      if (branch) next.set(id, branch);
      else next.delete(id);
      return next;
    });

  const boxesById = new Map(layout.scfs.map((s) => [s.id, s]));

  return (
    <div className="relative w-full h-full" style={{ background: CF_THEME.background }}>
      <svg
        ref={svgRef}
        data-testid="cf-diagram"
        width="100%"
        height="100%"
        style={{ display: 'block', cursor: drag.current ? 'grabbing' : 'grab', fontFamily: CF_THEME.font, userSelect: 'none' }}
        onPointerDown={(e) => {
          // Leave clicks on the boxes' controls alone.
          if ((e.target as Element).closest?.('[role="button"]')) return;
          drag.current = { x: e.clientX - transform.x, y: e.clientY - transform.y };
          (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const start = drag.current;
          setTransform((t) => ({ ...t, x: e.clientX - start.x, y: e.clientY - start.y }));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <defs>
          <pattern id="cf-grid" width={20} height={20} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={0.9} fill={CF_THEME.grid} />
          </pattern>
        </defs>
        <WireMarkers />
        <rect width="100%" height="100%" fill="url(#cf-grid)" />
        <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}>
          {layout.scfs.map((box) => (
            <ScfBox
              key={box.id}
              box={box}
              onToggle={toggle}
              onPassChange={setPass}
              branch={branches.get(box.id)}
              onBranchChange={setBranch}
            />
          ))}
          {layout.regions.map((region) => {
            const owner = boxesById.get(region.region.owner);
            const branch = branches.get(region.region.owner);
            return (
              <RegionBox
                key={region.id}
                region={region}
                condition={owner ? conditionText(owner) : undefined}
                dimmed={branch !== undefined && branch !== region.region.role}
              />
            );
          })}
          {layout.conditions.map((cond) => (
            <ConditionBlock key={cond.id} cond={cond} ports={layout.ports} />
          ))}
          {layout.wires.map((wire) => (
            <Wire key={wire.id} wire={wire} />
          ))}
          {layout.ops.map((op) => (
            <OpNode key={op.id} op={op} />
          ))}
          {[...layout.ports.values()].map((port) => (
            <Port key={port.id} port={port} />
          ))}
        </g>
      </svg>
      <button
        type="button"
        onClick={fit}
        className="absolute bottom-6 left-6 z-40 bg-white border border-gray-300 px-2 py-1 text-xs"
        style={{ fontFamily: CF_THEME.font }}
      >
        Fit
      </button>
    </div>
  );
}
