import { useState, useCallback, useRef } from 'react';
import { Graph, alg, json } from '@dagrejs/graphlib';
import { useGraph } from '../graphStore';
import type { NodeLabel, EdgeLabel } from '../graphStore';

const EXAMPLES = [
  {
    name: 'Add Nodes & Edges',
    code: `// Add nodes with attributes
graph.setNode('Alice', { label: 'Alice', color: '#6366f1', size: 9 });
graph.setNode('Bob',   { label: 'Bob',   color: '#22c55e', size: 9 });
graph.setNode('Carol', { label: 'Carol', color: '#f59e0b', size: 9 });

// Add edges with weight
graph.setEdge('Alice', 'Bob',   { weight: 3, label: 'friends' });
graph.setEdge('Bob',   'Carol', { weight: 1, label: 'knows' });
graph.setEdge('Alice', 'Carol', { weight: 7, label: 'collab' });

refresh();
console.log('Nodes:', graph.nodes());
console.log('Edges:', graph.edges());`,
  },
  {
    name: 'Iterate Nodes & Edges',
    code: `// Iterate all nodes
graph.nodes().forEach(n => {
  const label = graph.node(n);
  console.log('Node:', n, label);
});

// Iterate all edges
graph.edges().forEach(e => {
  const edgeData = graph.edge(e);
  console.log(\`Edge: \${e.v} → \${e.w}\`, edgeData);
});`,
  },
  {
    name: 'Dijkstra Shortest Path',
    code: `const nodes = graph.nodes();
if (nodes.length < 2) {
  console.log('Need at least 2 nodes');
} else {
  const src = nodes[0], tgt = nodes[nodes.length - 1];
  const result = alg.dijkstra(
    graph, src,
    e => (graph.edge(e)?.weight ?? 1),
    v => graph.nodeEdges(v) || []
  );
  console.log('Distances from', src + ':');
  Object.entries(result).forEach(([node, { distance, predecessor }]) => {
    console.log(\` \${node}: dist=\${distance}, prev=\${predecessor}\`);
  });
  // Reconstruct path
  const path = [];
  let cur = tgt;
  while (cur && cur !== src) {
    path.unshift(cur);
    cur = result[cur]?.predecessor;
  }
  if (cur === src) { path.unshift(src); console.log('Path:', path.join(' → ')); }
  else console.log('No path to', tgt);
}`,
  },
  {
    name: 'Topological Sort',
    code: `try {
  const order = alg.topsort(graph);
  console.log('Topological order:');
  order.forEach((n, i) => console.log(\`  \${i + 1}. \${n}\`));
} catch (err) {
  console.log('Error:', String(err));
  console.log('(Graph must be directed and acyclic)');
}`,
  },
  {
    name: 'Find Cycles & SCCs',
    code: `// Find all cycles
const cycles = alg.findCycles(graph);
console.log('Cycles found:', cycles.length);
cycles.forEach((c, i) => console.log(\`  Cycle \${i+1}: \${c.join(' → ')}\`));

// Tarjan strongly connected components
const sccs = alg.tarjan(graph);
console.log('SCCs:', sccs.length);
sccs.forEach((c, i) => console.log(\`  SCC \${i+1}: \${c.join(', ')}\`));

// Is acyclic?
console.log('Is acyclic:', alg.isAcyclic(graph));`,
  },
  {
    name: 'Connected Components',
    code: `// Works on any graph
const comps = alg.components(graph);
console.log('Connected components:', comps.length);
comps.forEach((c, i) =>
  console.log(\`  Component \${i+1} (\${c.length} nodes): \${c.join(', ')}\`)
);`,
  },
  {
    name: 'Build & Export Graph',
    code: `// Build a fresh directed graph
const g = new Graph({ directed: true });
['A','B','C','D'].forEach((n, i) => {
  const colors = ['#6366f1','#22c55e','#f59e0b','#ec4899'];
  g.setNode(n, { label: n, color: colors[i], size: 9 });
});
g.setEdge('A','B', { weight: 1 });
g.setEdge('B','C', { weight: 2 });
g.setEdge('A','C', { weight: 4 });
g.setEdge('C','D', { weight: 1 });

// Export as JSON
const exported = json.write(g);
console.log(JSON.stringify(exported, null, 2));`,
  },
  {
    name: 'Advanced: Prim MST',
    code: `// Minimum spanning tree (for connected graphs)
try {
  const mst = alg.prim(
    graph,
    e => (graph.edge(e)?.weight ?? 1)
  );
  console.log('MST edges:');
  mst.edges().forEach(e => {
    const w = mst.edge(e)?.weight ?? 1;
    console.log(\`  \${e.v} — \${e.w}  (weight: \${w})\`);
  });
  const totalWeight = mst.edges().reduce((sum, e) => sum + (mst.edge(e)?.weight ?? 1), 0);
  console.log('Total MST weight:', totalWeight);
} catch (err) {
  console.log('Error:', String(err));
}`,
  },
];

interface LogEntry { type: 'log' | 'error' | 'warn'; text: string }

export default function CodePlayground() {
  const { state, dispatch } = useGraph();
  const { graph } = state;

  const [code, setCode] = useState(EXAMPLES[0].code);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [selectedEx, setSelectedEx] = useState(0);
  const outputRef = useRef<HTMLDivElement>(null);

  const run = useCallback(() => {
    const entries: LogEntry[] = [];
    const mockConsole = {
      log: (...args: unknown[]) => entries.push({ type: 'log', text: args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ') }),
      warn: (...args: unknown[]) => entries.push({ type: 'warn', text: args.map(String).join(' ') }),
      error: (...args: unknown[]) => entries.push({ type: 'error', text: args.map(String).join(' ') }),
    };
    const refresh = () => dispatch({ type: 'BUMP' });
    try {
      const fn = new Function('graph', 'console', 'refresh', 'Graph', 'alg', 'json', 'NodeLabel', 'EdgeLabel', code);
      fn(graph, mockConsole, refresh, Graph, alg, json, undefined, undefined);
    } catch (err) {
      entries.push({ type: 'error', text: String(err) });
    }
    setLogs(entries);
    setTimeout(() => outputRef.current?.scrollTo(0, outputRef.current.scrollHeight), 50);
  }, [code, graph, dispatch]);

  const loadExample = (idx: number) => {
    setSelectedEx(idx);
    setCode(EXAMPLES[idx].code);
    setLogs([]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Examples bar */}
      <div style={{
        display: 'flex', gap: 4, padding: '6px 10px', borderBottom: '1px solid var(--border)',
        flexWrap: 'wrap', flexShrink: 0,
      }}>
        {EXAMPLES.map((ex, i) => (
          <button key={i}
            className={selectedEx === i ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
            style={{ fontSize: 10, padding: '2px 8px' }}
            onClick={() => loadExample(i)}
          >
            {ex.name}
          </button>
        ))}
      </div>

      {/* Available globals banner */}
      <div style={{
        padding: '4px 10px', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border)',
        fontSize: 10, color: 'var(--text-muted)', flexShrink: 0,
      }}>
        Available: <code style={{ color: 'var(--accent-hover)' }}>graph</code>{' '}
        <code style={{ color: 'var(--accent-hover)' }}>alg</code>{' '}
        <code style={{ color: 'var(--accent-hover)' }}>json</code>{' '}
        <code style={{ color: 'var(--accent-hover)' }}>Graph</code>{' '}
        <code style={{ color: 'var(--accent-hover)' }}>console</code>{' '}
        <code style={{ color: 'var(--accent-hover)' }}>refresh()</code>
        {' '} — <em>@dagrejs/graphlib</em>
      </div>

      {/* Code editor */}
      <textarea
        value={code}
        onChange={e => setCode(e.target.value)}
        spellCheck={false}
        style={{
          flex: '1 1 0', resize: 'none', background: 'var(--surface)',
          color: 'var(--text-primary)', border: 'none', outline: 'none',
          padding: '10px 12px', fontFamily: 'monospace', fontSize: 12,
          lineHeight: 1.6, borderBottom: '1px solid var(--border)',
        }}
      />

      {/* Run button */}
      <div style={{ padding: '6px 10px', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="btn-primary btn-sm" onClick={run} style={{ padding: '4px 16px' }}>
          ▶ Run
        </button>
        <button className="btn-secondary btn-sm" onClick={() => setLogs([])} style={{ padding: '4px 10px' }}>
          Clear
        </button>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 'auto' }}>
          Ctrl+Enter to run
        </span>
      </div>

      {/* Output */}
      <div ref={outputRef} style={{
        flex: '0 0 140px', overflow: 'auto', background: '#0f172a',
        padding: '8px 12px', fontFamily: 'monospace', fontSize: 11, lineHeight: 1.5,
      }}
        onKeyDown={e => { if (e.ctrlKey && e.key === 'Enter') run(); }}
      >
        {logs.length === 0 && (
          <span style={{ color: '#475569' }}>Output will appear here after running…</span>
        )}
        {logs.map((entry, i) => (
          <div key={i} style={{
            color: entry.type === 'error' ? '#f87171' : entry.type === 'warn' ? '#fbbf24' : '#a3e635',
            whiteSpace: 'pre-wrap', wordBreak: 'break-all',
          }}>
            {entry.type === 'error' ? '✗ ' : entry.type === 'warn' ? '⚠ ' : '> '}
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}
