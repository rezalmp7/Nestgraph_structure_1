import { useState, useCallback } from 'react';
import { alg } from '@dagrejs/graphlib';
import type { Edge, Path } from '@dagrejs/graphlib';
import { useGraph } from '../graphStore';
import type { EdgeLabel } from '../graphStore';

type AlgoResult = { title: string; content: string; type?: 'success' | 'warning' | 'info' };

export default function AlgorithmPanel() {
  const { state, dispatch } = useGraph();
  const { graph, graphType } = state;
  const [result, setResult] = useState<AlgoResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [shortestSrc, setShortestSrc] = useState('');
  const [shortestTgt, setShortestTgt] = useState('');
  const [traversalStart, setTraversalStart] = useState('');

  const isDirected = graphType === 'directed';

  const run = useCallback(async (fn: () => AlgoResult) => {
    setLoading(true);
    setResult(null);
    try {
      await new Promise(r => setTimeout(r, 0));
      setResult(fn());
    } catch (err) {
      setResult({ title: 'Error', content: String(err), type: 'warning' });
    } finally {
      setLoading(false);
    }
  }, []);

  // Weight + edge functions for dijkstra
  const weightFn = (e: Edge) => {
    const lbl = graph.edge(e) as EdgeLabel | undefined;
    return lbl?.weight ?? 1;
  };
  const edgeFn = (v: string) => isDirected
    ? (graph.outEdges(v) || [])
    : (graph.nodeEdges(v) || []);

  // Reconstruct path from dijkstra result
  const buildPath = (distMap: Record<string, Path>, src: string, tgt: string): string[] | null => {
    if (!distMap[tgt] || distMap[tgt].distance === Infinity) return null;
    const path: string[] = [];
    let cur: string | undefined = tgt;
    const visited = new Set<string>();
    while (cur && cur !== src) {
      if (visited.has(cur)) return null; // cycle guard
      visited.add(cur);
      path.unshift(cur);
      cur = distMap[cur]?.predecessor;
    }
    if (cur !== src) return null;
    path.unshift(src);
    return path;
  };

  const handleDijkstra = () => {
    const src = shortestSrc.trim(), tgt = shortestTgt.trim();
    if (!src || !tgt) return setResult({ title: 'Error', content: 'Enter source and target nodes.', type: 'warning' });
    run(() => {
      if (!graph.hasNode(src)) return { title: 'Error', content: `Node "${src}" not found.`, type: 'warning' };
      if (!graph.hasNode(tgt)) return { title: 'Error', content: `Node "${tgt}" not found.`, type: 'warning' };
      const distMap = alg.dijkstra(graph, src, weightFn, edgeFn);
      const path = buildPath(distMap, src, tgt);
      if (!path) return { title: 'No Path', content: `No path from "${src}" to "${tgt}".`, type: 'warning' };
      const dist = distMap[tgt].distance;
      return { title: `Dijkstra (cost: ${dist})`, content: path.join(' → '), type: 'success' };
    });
  };

  const handleAllPaths = () => {
    const src = shortestSrc.trim();
    if (!src) return setResult({ title: 'Error', content: 'Enter a source node.', type: 'warning' });
    run(() => {
      if (!graph.hasNode(src)) return { title: 'Error', content: `Node "${src}" not found.`, type: 'warning' };
      const distMap = alg.dijkstra(graph, src, weightFn, edgeFn);
      const lines = Object.entries(distMap)
        .filter(([k]) => k !== src)
        .map(([k, v]) => `${src} → ${k}: ${v.distance === Infinity ? '∞' : v.distance}`)
        .join('\n');
      return { title: `All distances from "${src}"`, content: lines || 'No other nodes.', type: 'info' };
    });
  };

  const handleDFS = () => {
    const start = traversalStart.trim();
    if (!start) return setResult({ title: 'Error', content: 'Enter start node.', type: 'warning' });
    run(() => {
      if (!graph.hasNode(start)) return { title: 'Error', content: `Node "${start}" not found.`, type: 'warning' };
      const order = alg.preorder(graph, [start]);
      return { title: `DFS Preorder from "${start}" (${order.length} nodes)`, content: order.join(' → '), type: 'info' };
    });
  };

  const handleBFS = () => {
    const start = traversalStart.trim();
    if (!start) return setResult({ title: 'Error', content: 'Enter start node.', type: 'warning' });
    run(() => {
      if (!graph.hasNode(start)) return { title: 'Error', content: `Node "${start}" not found.`, type: 'warning' };
      // BFS via manual queue (graphlib doesn't have BFS built-in)
      const visited = new Set<string>();
      const queue = [start];
      const order: string[] = [];
      visited.add(start);
      while (queue.length) {
        const node = queue.shift()!;
        order.push(node);
        const nbrs = isDirected
          ? (graph.successors(node) || [])
          : (graph.neighbors(node) || []);
        for (const nb of nbrs) {
          if (!visited.has(nb)) { visited.add(nb); queue.push(nb); }
        }
      }
      return { title: `BFS from "${start}" (${order.length} nodes)`, content: order.join(' → '), type: 'info' };
    });
  };

  const handleTopsort = () => {
    run(() => {
      if (!isDirected) return { title: 'Error', content: 'Topological sort requires a directed graph.', type: 'warning' };
      const order = alg.topsort(graph);
      return { title: `Topological Sort (${order.length} nodes)`, content: order.join(' → '), type: 'success' };
    });
  };

  const handleIsDAG = () => {
    run(() => {
      if (!isDirected) return { title: 'Result', content: 'Not applicable for undirected graphs.', type: 'warning' };
      const acyclic = alg.isAcyclic(graph);
      return {
        title: acyclic ? 'Is a DAG ✓' : 'Not a DAG ✗',
        content: acyclic ? 'The graph is acyclic (Directed Acyclic Graph).' : 'The graph contains at least one cycle.',
        type: acyclic ? 'success' : 'warning',
      };
    });
  };

  const handleFindCycles = () => {
    run(() => {
      const cycles = alg.findCycles(graph);
      if (cycles.length === 0) return { title: 'No Cycles', content: 'The graph is acyclic.', type: 'success' };
      const content = cycles.map((c, i) => `Cycle ${i + 1}: ${c.join(' → ')}`).join('\n');
      return { title: `Found ${cycles.length} cycle(s)`, content, type: 'warning' };
    });
  };

  const handleTarjan = () => {
    run(() => {
      if (!isDirected) return { title: 'Error', content: 'Tarjan SCC requires a directed graph.', type: 'warning' };
      const sccs = alg.tarjan(graph);
      const content = sccs.map((c, i) => `SCC ${i + 1} (${c.length} nodes): ${c.join(', ')}`).join('\n');
      return { title: `Tarjan SCCs — ${sccs.length} component(s)`, content, type: 'info' };
    });
  };

  const handleComponents = () => {
    run(() => {
      const comps = alg.components(graph);
      const content = comps.map((c, i) => `Component ${i + 1}: ${c.join(', ')}`).join('\n');
      return { title: `Connected Components — ${comps.length}`, content, type: 'info' };
    });
  };

  const handleDegreeCentrality = () => {
    run(() => {
      const nodeN = graph.nodeCount();
      if (nodeN < 2) return { title: 'Error', content: 'Need at least 2 nodes.', type: 'warning' };
      const rows = graph.nodes()
        .map(nd => {
          const deg = (graph.nodeEdges(nd) || []).length;
          const c = deg / (nodeN - 1);
          return { nd, deg, c };
        })
        .sort((a, b) => b.c - a.c);
      const content = rows.map(r => `${r.nd}: ${r.c.toFixed(3)} (deg=${r.deg})`).join('\n');
      return { title: 'Degree Centrality (normalized)', content, type: 'info' };
    });
  };

  const handleRestartForce = () => {
    dispatch({ type: 'BUMP' });
    setResult({ title: 'Force Layout', content: 'Physics simulation restarted.', type: 'success' });
  };

  const resultBg = result?.type === 'success' ? 'var(--accent)' :
    result?.type === 'warning' ? '#7f1d1d' : 'var(--panel-bg)';

  return (
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Shortest path */}
      <div>
        <div className="section-title">Shortest Path (Dijkstra)</div>
        <div className="form-group">
          <input placeholder="Source node" value={shortestSrc} onChange={e => setShortestSrc(e.target.value)} />
          <input placeholder="Target node" value={shortestTgt} onChange={e => setShortestTgt(e.target.value)} />
          <div className="form-row" style={{ gap: 6 }}>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleDijkstra}>
              Source → Target
            </button>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleAllPaths}>
              All from Source
            </button>
          </div>
        </div>
      </div>

      {/* Traversal */}
      <div>
        <div className="section-title">Graph Traversal</div>
        <div className="form-group">
          <input placeholder="Start node" value={traversalStart} onChange={e => setTraversalStart(e.target.value)} />
          <div className="form-row" style={{ gap: 6 }}>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleDFS}>DFS</button>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleBFS}>BFS</button>
          </div>
        </div>
      </div>

      {/* Graph analysis */}
      <div>
        <div className="section-title">Graph Analysis</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div className="form-row" style={{ gap: 5 }}>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleTopsort}>Topsort</button>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleIsDAG}>Is DAG?</button>
          </div>
          <div className="form-row" style={{ gap: 5 }}>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleFindCycles}>Find Cycles</button>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleTarjan}>Tarjan SCCs</button>
          </div>
          <div className="form-row" style={{ gap: 5 }}>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleComponents}>Components</button>
            <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={handleDegreeCentrality}>Centrality</button>
          </div>
        </div>
      </div>

      {/* Layout */}
      <div>
        <div className="section-title">Layout</div>
        <button className="btn-secondary btn-sm" style={{ width: '100%' }} onClick={handleRestartForce}>
          Restart Force Layout
        </button>
      </div>

      {/* Result */}
      {loading && <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>Running…</div>}
      {result && (
        <div style={{
          background: resultBg, borderRadius: 6, padding: '8px 10px',
          border: '1px solid var(--border)', fontSize: 12,
        }}>
          <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--text-primary)' }}>{result.title}</div>
          <pre style={{
            margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all',
            color: 'var(--text-secondary)', fontFamily: 'monospace', fontSize: 11, lineHeight: 1.5,
          }}>{result.content}</pre>
        </div>
      )}
    </div>
  );
}
