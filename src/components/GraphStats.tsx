import { alg } from '@dagrejs/graphlib';
import { useGraph } from '../graphStore';
import type { NodeLabel, EdgeLabel } from '../graphStore';

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat-row">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}

export default function GraphStats() {
  const { state } = useGraph();
  const { graph, selectedNode, selectedEdge, graphType } = state;

  const n = graph.nodeCount();
  const e = graph.edgeCount();
  const isDirected = graphType === 'directed';

  // Density
  const density = n <= 1 ? 0 : isDirected
    ? e / (n * (n - 1))
    : 2 * e / (n * (n - 1));

  // Diameter via dijkstraAll
  let diameter: number | string = 'N/A';
  if (n > 0 && e > 0) {
    try {
      const allPaths = alg.dijkstraAll(
        graph,
        ed => {
          const lbl = graph.edge(ed) as EdgeLabel | undefined;
          return lbl?.weight ?? 1;
        },
        v => isDirected ? (graph.outEdges(v) || []) : (graph.nodeEdges(v) || []),
      );
      let maxDist = 0;
      let hasFinite = false;
      for (const src of Object.keys(allPaths)) {
        for (const dst of Object.keys(allPaths[src])) {
          const d = allPaths[src][dst].distance;
          if (d !== Infinity && d > maxDist) {
            maxDist = d;
            hasFinite = true;
          }
        }
      }
      diameter = hasFinite ? maxDist : '∞';
    } catch {
      diameter = 'N/A';
    }
  }

  // Degree distribution
  const degreeCounts: Record<number, number> = {};
  graph.nodes().forEach(nd => {
    const deg = (graph.nodeEdges(nd) || []).length;
    degreeCounts[deg] = (degreeCounts[deg] || 0) + 1;
  });
  const maxDegree = Math.max(...Object.keys(degreeCounts).map(Number), 0);
  const maxCount = Math.max(...Object.values(degreeCounts), 1);

  // Selected node info
  const selNodeData = selectedNode && graph.hasNode(selectedNode)
    ? (graph.node(selectedNode) as NodeLabel | undefined) : null;
  const selNodeDegree = selectedNode ? (graph.nodeEdges(selectedNode) || []).length : 0;
  const selNodeIn = selectedNode ? (graph.inEdges(selectedNode) || []).length : 0;
  const selNodeOut = selectedNode ? (graph.outEdges(selectedNode) || []).length : 0;
  const selNodeNeighbors = selectedNode ? (graph.neighbors(selectedNode) || []) : [];

  // Selected edge info
  const selEdgeData = selectedEdge && graph.hasEdge(selectedEdge.v, selectedEdge.w, selectedEdge.name)
    ? (graph.edge(selectedEdge.v, selectedEdge.w, selectedEdge.name) as EdgeLabel | undefined) : null;

  return (
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Graph overview */}
      <div>
        <div className="section-title">Graph Overview</div>
        <StatRow label="Nodes" value={n} />
        <StatRow label="Edges" value={e} />
        <StatRow label="Type" value={isDirected ? 'Directed' : 'Undirected'} />
        <StatRow label="Density" value={density.toFixed(4)} />
        <StatRow label="Diameter" value={diameter} />
      </div>

      {/* Selected node */}
      {selectedNode && (
        <div>
          <div className="section-title">Selected Node</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: selNodeData?.color ?? '#6366f1' }} />
            <strong style={{ fontSize: 13 }}>{selNodeData?.label ?? selectedNode}</strong>
          </div>
          <StatRow label="ID" value={selectedNode} />
          <StatRow label="Degree" value={selNodeDegree} />
          {isDirected && <>
            <StatRow label="In-degree" value={selNodeIn} />
            <StatRow label="Out-degree" value={selNodeOut} />
          </>}
          {selNodeNeighbors.length > 0 && (
            <div style={{ marginTop: 4 }}>
              <span className="stat-label">Neighbors: </span>
              <span className="stat-value" style={{ fontSize: 11 }}>
                {selNodeNeighbors.join(', ')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Selected edge */}
      {selectedEdge && (
        <div>
          <div className="section-title">Selected Edge</div>
          <StatRow label="From" value={selectedEdge.v} />
          <StatRow label="To" value={selectedEdge.w} />
          {selEdgeData?.weight != null && <StatRow label="Weight" value={selEdgeData.weight} />}
          {selEdgeData?.label && <StatRow label="Label" value={selEdgeData.label} />}
        </div>
      )}

      {/* Degree distribution */}
      {n > 0 && (
        <div>
          <div className="section-title">Degree Distribution</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {Array.from({ length: maxDegree + 1 }, (_, d) => {
              const count = degreeCounts[d] || 0;
              if (count === 0) return null;
              return (
                <div key={d} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', width: 24, textAlign: 'right' }}>
                    {d}:
                  </span>
                  <div style={{
                    height: 10, borderRadius: 3, background: 'var(--accent)',
                    width: `${(count / maxCount) * 100}%`, minWidth: 4,
                  }} />
                  <span style={{ fontSize: 10, color: 'var(--text-secondary)' }}>{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {n === 0 && (
        <div className="empty-state" style={{ margin: '20px 0' }}>
          <span className="empty-icon">📊</span>
          Add nodes to see statistics.
        </div>
      )}
    </div>
  );
}
