import { useState } from 'react';
import { GraphProvider } from './graphStore';
import GraphCanvas from './components/GraphCanvas';
import GraphControls from './components/GraphControls';
import GraphStats from './components/GraphStats';
import AlgorithmPanel from './components/AlgorithmPanel';
import CodePlayground from './components/CodePlayground';
import './App.css';

type RightTab = 'stats' | 'algorithms';

function AppInner() {
  const [rightTab, setRightTab] = useState<RightTab>('stats');

  return (
    <div className="app-layout">
      {/* Header */}
      <header className="app-header">
        <span style={{ fontSize: 20 }}>🕸</span>
        <h1>Graphology Playground</h1>
        <span className="subtitle">Interactive graph experimentation</span>
        <div className="header-spacer" />
        <div className="header-actions">
          <a
            href="https://graphology.github.io/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary btn-sm btn-icon"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            📖 Docs
          </a>
        </div>
      </header>

      {/* Main */}
      <div className="app-main">
        {/* Left sidebar: graph builder */}
        <div className="sidebar">
          <GraphControls />
        </div>

        {/* Center: canvas + code playground */}
        <div className="canvas-area">
          <GraphCanvas />
          <div className="code-panel">
            <CodePlayground />
          </div>
        </div>

        {/* Right panel: stats + algorithms */}
        <div className="right-panel">
          <div className="sidebar-tabs">
            <button
              className={`sidebar-tab${rightTab === 'stats' ? ' active' : ''}`}
              onClick={() => setRightTab('stats')}
            >
              Stats
            </button>
            <button
              className={`sidebar-tab${rightTab === 'algorithms' ? ' active' : ''}`}
              onClick={() => setRightTab('algorithms')}
            >
              Algorithms
            </button>
          </div>

          {rightTab === 'stats' ? <GraphStats /> : <AlgorithmPanel />}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <GraphProvider>
      <AppInner />
    </GraphProvider>
  );
}

