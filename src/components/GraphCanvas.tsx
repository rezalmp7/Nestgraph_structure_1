import { useEffect, useRef, useState, useCallback } from 'react';
import {
  forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide,
} from 'd3-force';
import type { SimulationNodeDatum, SimulationLinkDatum } from 'd3-force';
import { useGraph } from '../graphStore';
import type { NodeLabel, EdgeLabel } from '../graphStore';

type SimNode = SimulationNodeDatum & {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

type SimLink = SimulationLinkDatum<SimNode> & { v: string; w: string };

export default function GraphCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { state, selectNode, selectEdge } = useGraph();
  const { graph, version, selectedNode, selectedEdge, graphType } = state;

  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [renderTick, setRenderTick] = useState(0);
  const simRef = useRef<ReturnType<typeof forceSimulation> | null>(null);
  const simNodesRef = useRef<SimNode[]>([]);
  const rafRef = useRef<number>(0);

  // Pan/zoom
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [scale, setScale] = useState(1);
  const isPanRef = useRef(false);
  const panOriRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  // Node drag
  const dragNodeRef = useRef<string | null>(null);
  const dragOriRef = useRef({ mx: 0, my: 0, nx: 0, ny: 0 });

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(entries => {
      const r = entries[0].contentRect;
      setDimensions({ width: r.width, height: r.height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Rebuild simulation when graph version changes
  useEffect(() => {
    const existPos = new Map<string, { x: number; y: number }>();
    simNodesRef.current.forEach(n => existPos.set(n.id, { x: n.x ?? 0, y: n.y ?? 0 }));

    const nodeIds = graph.nodes();
    const graphEdges = graph.edges();

    const newNodes: SimNode[] = nodeIds.map(id => {
      const p = existPos.get(id);
      return {
        id,
        x: p?.x ?? (Math.random() - 0.5) * 300,
        y: p?.y ?? (Math.random() - 0.5) * 300,
        vx: 0,
        vy: 0,
      };
    });

    const links: SimLink[] = graphEdges.map(e => ({
      source: e.v as unknown as SimNode,
      target: e.w as unknown as SimNode,
      v: e.v,
      w: e.w,
    }));

    if (simRef.current) simRef.current.stop();
    cancelAnimationFrame(rafRef.current);

    if (nodeIds.length === 0) {
      simNodesRef.current = [];
      setRenderTick(t => t + 1);
      return;
    }

    simNodesRef.current = newNodes;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sim = forceSimulation<SimNode>(newNodes)
      .force('link', forceLink<SimNode, SimLink>(links).id((d) => d.id).distance(90).strength(0.8))
      .force('charge', forceManyBody<SimNode>().strength(-280))
      .force('center', forceCenter(0, 0))
      .force('collision', forceCollide<SimNode>(22));

    sim.on('tick', () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => setRenderTick(t => t + 1));
    });
    sim.on('end', () => setRenderTick(t => t + 1));

    simRef.current = sim;

    return () => {
      sim.stop();
      cancelAnimationFrame(rafRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // Build position lookup
  const nodePos = new Map<string, SimNode>();
  simNodesRef.current.forEach(n => nodePos.set(n.id, n));

  // Node mouse down (start drag + select)
  const handleNodeMouseDown = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const sn = simNodesRef.current.find(n => n.id === id);
    if (!sn) return;
    dragNodeRef.current = id;
    dragOriRef.current = { mx: e.clientX, my: e.clientY, nx: sn.x, ny: sn.y };
    sn.fx = sn.x;
    sn.fy = sn.y;
    simRef.current?.alphaTarget(0.3).restart();
    selectNode(id);
  }, [selectNode]);

  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (dragNodeRef.current) {
      const sn = simNodesRef.current.find(n => n.id === dragNodeRef.current);
      if (sn) {
        const dx = e.clientX - dragOriRef.current.mx;
        const dy = e.clientY - dragOriRef.current.my;
        sn.fx = dragOriRef.current.nx + dx / scale;
        sn.fy = dragOriRef.current.ny + dy / scale;
        simRef.current?.alpha(0.3).restart();
      }
    } else if (isPanRef.current) {
      const dx = e.clientX - panOriRef.current.x;
      const dy = e.clientY - panOriRef.current.y;
      setTx(panOriRef.current.tx + dx);
      setTy(panOriRef.current.ty + dy);
    }
  }, [scale]);

  const handleMouseUp = useCallback(() => {
    if (dragNodeRef.current) {
      const sn = simNodesRef.current.find(n => n.id === dragNodeRef.current);
      if (sn) { sn.fx = null; sn.fy = null; }
      dragNodeRef.current = null;
      simRef.current?.alphaTarget(0);
    }
    isPanRef.current = false;
  }, []);

  const handleSVGMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    if (target === svgRef.current || target.classList.contains('bg-rect')) {
      isPanRef.current = true;
      panOriRef.current = { x: e.clientX, y: e.clientY, tx, ty };
      selectNode(null);
      selectEdge(null);
    }
  }, [tx, ty, selectNode, selectEdge]);

  const handleWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    setScale(s => Math.max(0.1, Math.min(5, s * factor)));
  }, []);

  const handleCircular = useCallback(() => {
    const nodes = simNodesRef.current;
    const n = nodes.length;
    if (n === 0) return;
    const r = Math.min(Math.max(n * 32, 80), 320);
    nodes.forEach((node, i) => {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      node.x = Math.cos(angle) * r;
      node.y = Math.sin(angle) * r;
      node.vx = 0; node.vy = 0;
      node.fx = null; node.fy = null;
    });
    simRef.current?.alpha(1).restart();
  }, []);

  const isDirected = graphType === 'directed';
  const cx = dimensions.width / 2 + tx;
  const cy = dimensions.height / 2 + ty;
  const edges = graph.edges();
  const { parentMap } = state;

  // Build group map: parent → children[]
  const groupMap = new Map<string, string[]>();
  Object.entries(parentMap).forEach(([child, parent]) => {
    if (!groupMap.has(parent)) groupMap.set(parent, []);
    groupMap.get(parent)!.push(child);
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  void renderTick;

  return (
    <>
      <div ref={containerRef} className="sigma-container" style={{ position: 'relative' }}>
        <svg
          ref={svgRef}
          width={dimensions.width}
          height={dimensions.height}
          style={{ display: 'block', cursor: dragNodeRef.current || isPanRef.current ? 'grabbing' : 'grab' }}
          onMouseDown={handleSVGMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          <defs>
            <marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <path d="M0,0 L8,3 L0,6 Z" fill="#6b7280" />
            </marker>
            <marker id="arrow-sel" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <path d="M0,0 L8,3 L0,6 Z" fill="#818cf8" />
            </marker>
            <marker id="arrow-parent" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
              <path d="M0,0 L8,3 L0,6 Z" fill="#e2e8f0" />
            </marker>
            <filter id="edge-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect className="bg-rect" width={dimensions.width} height={dimensions.height} fill="transparent" />
          <g transform={`translate(${cx},${cy}) scale(${scale})`}>
            {/* Parent group boxes */}
            {Array.from(groupMap.entries()).map(([parentId, children]) => {
              const childPositions = children.map(c => nodePos.get(c)).filter(Boolean) as SimNode[];
              if (childPositions.length === 0) return null;
              const pad = 22;
              const r = 10;
              const xs = childPositions.map(n => n.x);
              const ys = childPositions.map(n => n.y);
              const bx = Math.min(...xs) - pad - r;
              const by = Math.min(...ys) - pad - r;
              const bw = Math.max(...xs) - Math.min(...xs) + (pad + r) * 2;
              const bh = Math.max(...ys) - Math.min(...ys) + (pad + r) * 2;
              const nl = graph.node(parentId) as NodeLabel | undefined;
              const color = nl?.color ?? '#6366f1';
              return (
                <g key={`grp-${parentId}`}>
                  <rect x={bx} y={by} width={bw} height={bh} rx={14} ry={14}
                    fill={color + '18'} stroke={color} strokeWidth={1.5}
                    strokeDasharray="6 3" style={{ pointerEvents: 'none' }} />
                  <text x={bx + 10} y={by + 15} fontSize="9" fontWeight="600"
                    fill={color} style={{ pointerEvents: 'none', userSelect: 'none' }}>
                    ▸ {nl?.label ?? parentId}
                  </text>
                </g>
              );
            })}
            {/* Edges */}
            {edges.map(e => {
              const src = nodePos.get(e.v);
              const tgt = nodePos.get(e.w);
              if (!src || !tgt) return null;
              if (e.v === e.w) return null; // skip self-loops

              const isSel = selectedEdge?.v === e.v && selectedEdge?.w === e.w;
              const edgeData = graph.edge(e) as EdgeLabel | undefined;
              const isParentEdge = groupMap.has(e.v) || groupMap.has(e.w);
              const parentNodeId = groupMap.has(e.v) ? e.v : groupMap.has(e.w) ? e.w : null;
              const parentNodeColor = parentNodeId
                ? ((graph.node(parentNodeId) as NodeLabel | undefined)?.color ?? '#e2e8f0')
                : null;
              const color = isSel ? '#818cf8' : isParentEdge ? (parentNodeColor ?? '#e2e8f0') : (edgeData?.color ?? '#4b5563');
              const strokeW = isSel ? 2.5 : isParentEdge ? 3 : 1.5;
              const dx = tgt.x - src.x;
              const dy = tgt.y - src.y;
              const dist = Math.sqrt(dx * dx + dy * dy) || 1;
              const r = 10;
              // For directed: pull endpoint back so the arrow tip lands at node boundary.
              // markerUnits="strokeWidth" (default): tip extends ~1.5 px past endpoint.
              // endpoint offset = r + (arrowTip - refX) * strokeWidth ≈ r + 1.5 ≈ 12
              const endOffset = r + (isDirected ? 2 : 0);
              const x1 = src.x + (dx / dist) * r;
              const y1 = src.y + (dy / dist) * r;
              const x2 = tgt.x - (dx / dist) * endOffset;
              const y2 = tgt.y - (dy / dist) * endOffset;
              const edgeKey = `${e.v}|${e.w}`;

              return (
                <g key={edgeKey}>
                  {/* Wide transparent hit area */}
                  <line x1={x1} y1={y1} x2={x2} y2={y2}
                    stroke="transparent" strokeWidth={14}
                    style={{ cursor: 'pointer' }}
                    onClick={ev => { ev.stopPropagation(); selectEdge({ v: e.v, w: e.w, name: e.name }); }}
                  />
                  {/* Visible line */}
                  <line x1={x1} y1={y1} x2={x2} y2={y2}
                    stroke={color}
                    strokeWidth={strokeW}
                    markerEnd={isDirected ? (isSel ? 'url(#arrow-sel)' : isParentEdge ? 'url(#arrow-parent)' : 'url(#arrow)') : undefined}
                    filter={isParentEdge && !isSel ? 'url(#edge-glow)' : undefined}
                    style={{ pointerEvents: 'none' }}
                  />
                  {edgeData?.label && (
                    <text
                      x={(src.x + tgt.x) / 2}
                      y={(src.y + tgt.y) / 2 - 6}
                      textAnchor="middle" fontSize="9" fill="#94a3b8"
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    >
                      {edgeData.label}
                      {edgeData.weight != null && edgeData.weight !== 1 ? ` (${edgeData.weight})` : ''}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Nodes */}
            {simNodesRef.current.map(sn => {
              if (!graph.hasNode(sn.id)) return null;
              const nl = graph.node(sn.id) as NodeLabel | undefined;
              const isSel = selectedNode === sn.id;
              const color = nl?.color ?? '#6366f1';
              const label = nl?.label ?? sn.id;
              const isParentNode = groupMap.has(sn.id);
              const r = 10;
              return (
                <g key={sn.id}
                  transform={`translate(${sn.x ?? 0},${sn.y ?? 0})`}
                  style={{ cursor: 'grab' }}
                  onMouseDown={ev => handleNodeMouseDown(ev, sn.id)}
                >
                  {isParentNode && (
                    <circle r={r + 8} fill="none" stroke={color} strokeWidth={2}
                      opacity={0.45} strokeDasharray="4 2" />
                  )}
                  {isSel && <circle r={r + 5} fill="none" stroke="#818cf8" strokeWidth={2} opacity={0.6} />}
                  <circle r={r} fill={color} stroke={isSel ? '#a5b4fc' : 'rgba(0,0,0,0.35)'} strokeWidth={isSel ? 2 : 1} />
                  <text y={r + 12} textAnchor="middle" fontSize="10" fill="#e2e8f0"
                    style={{ pointerEvents: 'none', userSelect: 'none' }}>
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="canvas-toolbar">
        <button className="btn-secondary btn-sm btn-icon" title="Zoom in"
          onClick={() => setScale(s => Math.min(5, s * 1.25))}>＋</button>
        <button className="btn-secondary btn-sm btn-icon" title="Zoom out"
          onClick={() => setScale(s => Math.max(0.1, s / 1.25))}>－</button>
        <button className="btn-secondary btn-sm btn-icon" title="Reset view"
          onClick={() => { setTx(0); setTy(0); setScale(1); }}>⊙</button>
        <button className="btn-secondary btn-sm btn-icon" title="Circular layout"
          onClick={handleCircular}>◎</button>
      </div>

      <div className="canvas-info">
        <div>Nodes: <strong style={{ color: 'var(--accent-hover)' }}>{graph.nodeCount()}</strong></div>
        <div>Edges: <strong style={{ color: 'var(--accent-hover)' }}>{graph.edgeCount()}</strong></div>
        <div style={{ marginTop: 4, color: 'var(--text-muted)', fontSize: 10 }}>
          Drag nodes · Scroll to zoom · Click to select
        </div>
      </div>
    </>
  );
}
