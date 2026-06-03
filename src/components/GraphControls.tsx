import { useState } from 'react';
import { Graph } from '@dagrejs/graphlib';
import { useGraph, randomColor } from '../graphStore';
import type { NodeLabel } from '../graphStore';

const PRESETS = [
  {
    name: 'Les Misérables',
    description: 'Social network from the novel',
    graphType: 'undirected' as const,
    create: () => {
      const g = new Graph({ directed: false });
      const chars = ['Valjean','Javert','Fantine','Cosette','Marius','Thénardier','Éponine','Enjolras','Courfeyrac','Gavroche'];
      const colors = ['#6366f1','#ef4444','#f59e0b','#22c55e','#06b6d4','#ec4899','#8b5cf6','#14b8a6','#f97316','#84cc16'];
      chars.forEach((c, i) => g.setNode(c, { label: c, color: colors[i], size: 9 } as NodeLabel));
      const edges: [string,string][] = [['Valjean','Fantine'],['Valjean','Cosette'],['Valjean','Javert'],['Valjean','Marius'],['Cosette','Marius'],['Marius','Éponine'],['Marius','Enjolras'],['Enjolras','Courfeyrac'],['Thénardier','Éponine'],['Thénardier','Cosette'],['Javert','Thénardier'],['Gavroche','Enjolras'],['Gavroche','Éponine']];
      edges.forEach(([s, t]) => g.setEdge(s, t, { color: '#4b5563', weight: 1 }));
      return g;
    },
  },
  {
    name: 'Star Graph',
    description: 'One hub connected to all others',
    graphType: 'undirected' as const,
    create: () => {
      const g = new Graph({ directed: false });
      g.setNode('hub', { label: 'Hub', color: '#ef4444', size: 14 } as NodeLabel);
      for (let i = 1; i <= 8; i++) {
        g.setNode(`n${i}`, { label: `Node ${i}`, color: '#6366f1', size: 7 } as NodeLabel);
        g.setEdge('hub', `n${i}`, { color: '#4b5563', weight: 1 });
      }
      return g;
    },
  },
  {
    name: 'Binary Tree',
    description: 'Directed binary tree of depth 3',
    graphType: 'directed' as const,
    create: () => {
      const g = new Graph({ directed: true });
      const addSubtree = (id: string, depth: number) => {
        g.setNode(id, { label: id, color: '#6366f1', size: 8 } as NodeLabel);
        if (depth > 0) {
          const l = id + 'L', r = id + 'R';
          addSubtree(l, depth - 1);
          addSubtree(r, depth - 1);
          g.setEdge(id, l, { color: '#4b5563', weight: 1 });
          g.setEdge(id, r, { color: '#4b5563', weight: 1 });
        }
      };
      addSubtree('root', 3);
      return g;
    },
  },
  {
    name: 'Complete K5',
    description: 'Every node connected to every other',
    graphType: 'undirected' as const,
    create: () => {
      const g = new Graph({ directed: false });
      const colors = ['#6366f1','#ef4444','#22c55e','#f59e0b','#06b6d4'];
      for (let i = 0; i < 5; i++) {
        g.setNode(`K${i+1}`, { label: `K${i+1}`, color: colors[i], size: 10 } as NodeLabel);
      }
      const ns = g.nodes();
      ns.forEach((a, i) => ns.slice(i + 1).forEach(b => g.setEdge(a, b, { color: '#4b5563', weight: 1 })));
      return g;
    },
  },
  {
    name: 'Circular Chain',
    description: 'Nodes connected in a ring',
    graphType: 'directed' as const,
    create: () => {
      const g = new Graph({ directed: true });
      const n = 8;
      const colors = ['#6366f1','#ec4899','#f59e0b','#22c55e','#06b6d4','#ef4444','#8b5cf6','#14b8a6'];
      for (let i = 0; i < n; i++) {
        g.setNode(`C${i+1}`, { label: `C${i+1}`, color: colors[i], size: 9 } as NodeLabel);
      }
      for (let i = 0; i < n; i++) {
        g.setEdge(`C${i+1}`, `C${(i+1) % n + 1}`, { color: '#4b5563', weight: 1 });
      }
      return g;
    },
  },
  {
    name: 'Directed Workflow',
    description: 'Task dependency graph',
    graphType: 'directed' as const,
    create: () => {
      const g = new Graph({ directed: true });
      const nodes: [string, string][] = [['start','Start'],['a','Task A'],['b','Task B'],['c','Task C'],['d','Task D'],['e','Task E'],['end','End']];
      const colors = ['#22c55e','#6366f1','#6366f1','#f59e0b','#6366f1','#ec4899','#ef4444'];
      nodes.forEach(([id, label], i) => g.setNode(id, { label, color: colors[i], size: 9 } as NodeLabel));
      const edges: [string,string,string][] = [['start','a','begin'],['start','b','begin'],['a','c','done'],['b','c','done'],['b','d','split'],['c','e','next'],['d','e','next'],['e','end','finish']];
      edges.forEach(([s, t, label]) => g.setEdge(s, t, { label, color: '#4b5563', weight: 1 }));
      return g;
    },
  },
];

export default function GraphControls() {
  const { state, addNode, dropNode, addEdge, dropEdge, clearAll, clearEdges, setGraphType, dispatch, setParent, clearParent } = useGraph();
  const [activeTab, setActiveTab] = useState<'nodes' | 'edges' | 'presets' | 'parent'>('nodes');
  const [nodeName, setNodeName] = useState('');
  const [nodeColor, setNodeColor] = useState('#6366f1');
  const [edgeSrc, setEdgeSrc] = useState('');
  const [edgeTgt, setEdgeTgt] = useState('');
  const [edgeLabel, setEdgeLabel] = useState('');
  const [edgeWeight, setEdgeWeight] = useState('1');
  const [parentChild, setParentChild] = useState('');
  const [parentParent, setParentParent] = useState('');

  const { graph, graphType, parentMap } = state;

  const handleAddNode = () => {
    const key = nodeName.trim() || `n${graph.nodeCount() + 1}`;
    addNode(key, key, nodeColor);
    setNodeName('');
  };

  const handleAddEdge = () => {
    const src = edgeSrc.trim();
    const tgt = edgeTgt.trim();
    if (!src || !tgt) return;
    if (!graph.hasNode(src)) addNode(src, src, randomColor());
    if (!graph.hasNode(tgt)) addNode(tgt, tgt, randomColor());
    addEdge(src, tgt, edgeLabel.trim() || undefined, parseFloat(edgeWeight) || 1);
    setEdgeSrc(''); setEdgeTgt(''); setEdgeLabel(''); setEdgeWeight('1');
  };

  const handleLoadPreset = (idx: number) => {
    const preset = PRESETS[idx];
    const g = preset.create();
    dispatch({ type: 'LOAD_PRESET', graph: g, graphType: preset.graphType });
  };

  const COLORS = ['#6366f1','#ef4444','#22c55e','#f59e0b','#06b6d4','#ec4899','#8b5cf6','#f97316'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Graph type */}
      <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div className="section-title">Graph Type</div>
        <div className="form-row" style={{ gap: 4 }}>
          {(['directed', 'undirected'] as const).map(t => (
            <button key={t}
              className={graphType === t ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
              style={{ flex: 1, textTransform: 'capitalize', fontSize: 11 }}
              onClick={() => setGraphType(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="sidebar-tabs">
        {(['nodes', 'edges', 'parent', 'presets'] as const).map(tab => (
          <button key={tab} className={`sidebar-tab${activeTab === tab ? ' active' : ''}`}
            onClick={() => setActiveTab(tab)}>{tab}</button>
        ))}
      </div>

      <div className="sidebar-content">
        {activeTab === 'nodes' && (
          <>
            <div className="section">
              <div className="section-title">Add Node</div>
              <div className="form-group">
                <input placeholder="Node ID (leave blank for auto)" value={nodeName}
                  onChange={e => setNodeName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddNode()} />
                <div>
                  <label>Color</label>
                  <div className="color-row">
                    {COLORS.map(c => (
                      <div key={c} className={`color-swatch${nodeColor === c ? ' selected' : ''}`}
                        style={{ background: c }} onClick={() => setNodeColor(c)} />
                    ))}
                  </div>
                </div>
                <button className="btn-primary btn-icon" onClick={handleAddNode}>+ Add Node</button>
              </div>
            </div>
            <hr className="divider" />
            <div className="section">
              <div className="section-title">Nodes ({graph.nodeCount()})</div>
              {graph.nodeCount() === 0 ? (
                <div className="empty-state"><span className="empty-icon">○</span>No nodes yet.</div>
              ) : (
                <div className="item-list">
                  {graph.nodes().map(n => {
                    const nl = graph.node(n) as NodeLabel | undefined;
                    const deg = (graph.nodeEdges(n) || []).length;
                    return (
                      <div key={n} className="item-row">
                        <div className="item-dot" style={{ background: nl?.color ?? '#6366f1' }} />
                        <span className="item-label">{nl?.label ?? n}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>deg:{deg}</span>
                        <button className="btn-danger btn-sm" onClick={() => dropNode(n)}>✕</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <hr className="divider" />
            <div className="form-row" style={{ gap: 6 }}>
              <button className="btn-danger btn-sm" style={{ flex: 1 }} onClick={clearAll}>Clear All</button>
              <button className="btn-secondary btn-sm" style={{ flex: 1 }} onClick={clearEdges}>Clear Edges</button>
            </div>
          </>
        )}

        {activeTab === 'edges' && (
          <>
            <div className="section">
              <div className="section-title">Add Edge</div>
              <div className="form-group">
                <input placeholder="Source node ID" value={edgeSrc} onChange={e => setEdgeSrc(e.target.value)} />
                <input placeholder="Target node ID" value={edgeTgt} onChange={e => setEdgeTgt(e.target.value)} />
                <input placeholder="Label (optional)" value={edgeLabel} onChange={e => setEdgeLabel(e.target.value)} />
                <input placeholder="Weight (default 1)" value={edgeWeight}
                  onChange={e => setEdgeWeight(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddEdge()} />
                <button className="btn-primary btn-icon" onClick={handleAddEdge}>+ Add Edge</button>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
                  Nodes are created automatically if they don't exist.
                </p>
              </div>
            </div>
            <hr className="divider" />
            <div className="section">
              <div className="section-title">Edges ({graph.edgeCount()})</div>
              {graph.edgeCount() === 0 ? (
                <div className="empty-state"><span className="empty-icon">—</span>No edges yet.</div>
              ) : (
                <div className="item-list">
                  {graph.edges().map(e => {
                    const isDir = graphType === 'directed';
                    return (
                      <div key={`${e.v}|${e.w}`} className="item-row">
                        <span className="item-label" style={{ fontSize: 11 }}>
                          {e.v} {isDir ? '→' : '—'} {e.w}
                        </span>
                        <button className="btn-danger btn-sm" onClick={() => dropEdge(e.v, e.w, e.name)}>✕</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'parent' && (
          <>
            <div className="section">
              <div className="section-title">Set Parent</div>
              <div className="form-group">
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Child node</label>
                <select value={parentChild} onChange={e => setParentChild(e.target.value)}
                  style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}>
                  <option value="">— select child —</option>
                  {graph.nodes().map(n => (
                    <option key={n} value={n}>{(graph.node(n) as NodeLabel | undefined)?.label ?? n}</option>
                  ))}
                </select>
                <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Parent node</label>
                <select value={parentParent} onChange={e => setParentParent(e.target.value)}
                  style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px', fontSize: 12 }}>
                  <option value="">— select parent —</option>
                  {graph.nodes().filter(n => n !== parentChild).map(n => (
                    <option key={n} value={n}>{(graph.node(n) as NodeLabel | undefined)?.label ?? n}</option>
                  ))}
                </select>
                <button className="btn-primary btn-icon"
                  disabled={!parentChild || !parentParent}
                  onClick={() => {
                    if (parentChild && parentParent) {
                      setParent(parentChild, parentParent);
                      setParentChild('');
                      setParentParent('');
                    }
                  }}
                >⬡ Set Parent</button>
              </div>
            </div>
            <hr className="divider" />
            <div className="section">
              <div className="section-title">Current Relationships ({Object.keys(parentMap).length})</div>
              {Object.keys(parentMap).length === 0 ? (
                <div className="empty-state"><span className="empty-icon">⬡</span>No parent relationships yet.</div>
              ) : (
                <div className="item-list">
                  {Object.entries(parentMap).map(([child, parent]) => {
                    const childLabel = (graph.node(child) as NodeLabel | undefined)?.label ?? child;
                    const parentLabel = (graph.node(parent) as NodeLabel | undefined)?.label ?? parent;
                    const parentColor = (graph.node(parent) as NodeLabel | undefined)?.color ?? '#6366f1';
                    return (
                      <div key={child} className="item-row">
                        <div className="item-dot" style={{ background: parentColor }} />
                        <span className="item-label" style={{ fontSize: 11 }}>
                          {childLabel} <span style={{ color: 'var(--text-muted)' }}>in</span> {parentLabel}
                        </span>
                        <button className="btn-danger btn-sm" onClick={() => clearParent(child)}>✕</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'presets' && (
          <div className="section">
            <div className="section-title">Preset Graphs</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {PRESETS.map((p, i) => (
                <div key={p.name} className="preset-card" onClick={() => handleLoadPreset(i)}>
                  <div className="preset-name">{p.name}</div>
                  <div className="preset-desc">{p.description}</div>
                  <span className="preset-badge">{p.graphType}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
