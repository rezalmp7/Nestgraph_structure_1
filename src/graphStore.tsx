import { Graph } from '@dagrejs/graphlib';
import { createContext, useContext, useReducer, useCallback, ReactNode } from 'react';

export type GraphType = 'directed' | 'undirected';

export interface NodeLabel {
  label: string;
  color: string;
  size: number;
}

export interface EdgeLabel {
  label?: string;
  weight?: number;
  color?: string;
}

export interface SelectedEdge {
  v: string;
  w: string;
  name?: string;
}

export interface AppState {
  graph: Graph;
  graphType: GraphType;
  selectedNode: string | null;
  selectedEdge: SelectedEdge | null;
  version: number;
  parentMap: Record<string, string>; // child nodeId → parent nodeId
}

type Action =
  | { type: 'SET_GRAPH'; graph: Graph; graphType: GraphType }
  | { type: 'ADD_NODE'; key: string; attrs: NodeLabel }
  | { type: 'DROP_NODE'; key: string }
  | { type: 'ADD_EDGE'; source: string; target: string; attrs: EdgeLabel }
  | { type: 'DROP_EDGE'; v: string; w: string; name?: string }
  | { type: 'CLEAR_ALL' }
  | { type: 'CLEAR_EDGES' }
  | { type: 'SELECT_NODE'; key: string | null }
  | { type: 'SELECT_EDGE'; edge: SelectedEdge | null }
  | { type: 'LOAD_PRESET'; graph: Graph; graphType: GraphType }
  | { type: 'SET_PARENT'; child: string; parent: string }
  | { type: 'CLEAR_PARENT'; child: string }
  | { type: 'BUMP' };

const NODE_COLORS = [
  '#6366f1', '#ec4899', '#f59e0b', '#22c55e',
  '#06b6d4', '#ef4444', '#8b5cf6', '#14b8a6',
];

export function randomColor(): string {
  return NODE_COLORS[Math.floor(Math.random() * NODE_COLORS.length)];
}

function makeGraph(type: GraphType): Graph {
  return new Graph({ directed: type === 'directed' });
}

function applyAction(state: AppState, action: Action): AppState {
  const g = state.graph;

  switch (action.type) {
    case 'SET_GRAPH':
      return { ...state, graph: action.graph, graphType: action.graphType, selectedNode: null, selectedEdge: null, version: state.version + 1 };

    case 'ADD_NODE':
      g.setNode(action.key, action.attrs);
      return { ...state, version: state.version + 1 };

    case 'DROP_NODE': {
      if (g.hasNode(action.key)) g.removeNode(action.key);
      const newSelectedEdge = state.selectedEdge &&
        (state.selectedEdge.v === action.key || state.selectedEdge.w === action.key)
        ? null : state.selectedEdge;
      const pm = { ...state.parentMap };
      delete pm[action.key];
      Object.keys(pm).forEach(c => { if (pm[c] === action.key) delete pm[c]; });
      return { ...state, selectedNode: state.selectedNode === action.key ? null : state.selectedNode, selectedEdge: newSelectedEdge, parentMap: pm, version: state.version + 1 };
    }

    case 'ADD_EDGE': {
      try {
        g.setEdge(action.source, action.target, action.attrs);
      } catch { /* ignore */ }
      return { ...state, version: state.version + 1 };
    }

    case 'DROP_EDGE': {
      const { v, w, name } = action;
      if (g.hasEdge(v, w, name)) g.removeEdge(v, w, name);
      const newSel = state.selectedEdge && state.selectedEdge.v === v && state.selectedEdge.w === w ? null : state.selectedEdge;
      return { ...state, selectedEdge: newSel, version: state.version + 1 };
    }

    case 'CLEAR_ALL': {
      const newGraph = makeGraph(state.graphType);
      return { ...state, graph: newGraph, selectedNode: null, selectedEdge: null, parentMap: {}, version: state.version + 1 };
    }

    case 'CLEAR_EDGES':
      g.edges().forEach(e => g.removeEdge(e.v, e.w, e.name));
      return { ...state, selectedEdge: null, version: state.version + 1 };

    case 'SELECT_NODE':
      return { ...state, selectedNode: action.key, selectedEdge: null };

    case 'SELECT_EDGE':
      return { ...state, selectedEdge: action.edge, selectedNode: null };

    case 'LOAD_PRESET':
      return { ...state, graph: action.graph, graphType: action.graphType, selectedNode: null, selectedEdge: null, parentMap: {}, version: state.version + 1 };

    case 'SET_PARENT': {
      if (action.child === action.parent) return state;
      return { ...state, parentMap: { ...state.parentMap, [action.child]: action.parent } };
    }

    case 'CLEAR_PARENT': {
      const nm = { ...state.parentMap };
      delete nm[action.child];
      return { ...state, parentMap: nm };
    }

    case 'BUMP':
      return { ...state, version: state.version + 1 };

    default:
      return state;
  }
}

const defaultGraph = new Graph({ directed: true });
defaultGraph.setNode('A', { label: 'A', color: '#6366f1', size: 8 });
defaultGraph.setNode('B', { label: 'B', color: '#22c55e', size: 8 });
defaultGraph.setNode('C', { label: 'C', color: '#f59e0b', size: 8 });
defaultGraph.setNode('D', { label: 'D', color: '#ec4899', size: 8 });
defaultGraph.setEdge('A', 'B', { weight: 1, color: '#4b5563' });
defaultGraph.setEdge('B', 'C', { weight: 2, color: '#4b5563' });
defaultGraph.setEdge('A', 'C', { weight: 4, color: '#4b5563' });
defaultGraph.setEdge('C', 'D', { weight: 1, color: '#4b5563' });

const initialState: AppState = {
  graph: defaultGraph,
  graphType: 'directed',
  selectedNode: null,
  selectedEdge: null,
  version: 0,
  parentMap: {},
};

interface GraphContextType {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  addNode: (key: string, label?: string, color?: string) => void;
  dropNode: (key: string) => void;
  addEdge: (source: string, target: string, label?: string, weight?: number) => void;
  dropEdge: (v: string, w: string, name?: string) => void;
  clearAll: () => void;
  clearEdges: () => void;
  setGraphType: (type: GraphType) => void;
  selectNode: (key: string | null) => void;
  selectEdge: (edge: SelectedEdge | null) => void;
  setParent: (child: string, parent: string) => void;
  clearParent: (child: string) => void;
}

const GraphContext = createContext<GraphContextType | null>(null);

export function GraphProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(applyAction, initialState);

  const addNode = useCallback((key: string, label?: string, color?: string) => {
    dispatch({ type: 'ADD_NODE', key, attrs: { label: label ?? key, color: color ?? randomColor(), size: 8 } });
  }, []);

  const dropNode = useCallback((key: string) => dispatch({ type: 'DROP_NODE', key }), []);

  const addEdge = useCallback((source: string, target: string, label?: string, weight?: number) => {
    dispatch({ type: 'ADD_EDGE', source, target, attrs: { label, weight: weight ?? 1, color: '#4b5563' } });
  }, []);

  const dropEdge = useCallback((v: string, w: string, name?: string) =>
    dispatch({ type: 'DROP_EDGE', v, w, name }), []);

  const clearAll = useCallback(() => dispatch({ type: 'CLEAR_ALL' }), []);
  const clearEdges = useCallback(() => dispatch({ type: 'CLEAR_EDGES' }), []);

  const setGraphType = useCallback((type: GraphType) => {
    dispatch({ type: 'SET_GRAPH', graph: makeGraph(type), graphType: type });
  }, []);

  const selectNode = useCallback((key: string | null) => dispatch({ type: 'SELECT_NODE', key }), []);
  const selectEdge = useCallback((edge: SelectedEdge | null) => dispatch({ type: 'SELECT_EDGE', edge }), []);
  const setParent = useCallback((child: string, parent: string) => dispatch({ type: 'SET_PARENT', child, parent }), []);
  const clearParent = useCallback((child: string) => dispatch({ type: 'CLEAR_PARENT', child }), []);

  return (
    <GraphContext.Provider value={{ state, dispatch, addNode, dropNode, addEdge, dropEdge, clearAll, clearEdges, setGraphType, selectNode, selectEdge, setParent, clearParent }}>
      {children}
    </GraphContext.Provider>
  );
}

export function useGraph() {
  const ctx = useContext(GraphContext);
  if (!ctx) throw new Error('useGraph must be used within GraphProvider');
  return ctx;
}
