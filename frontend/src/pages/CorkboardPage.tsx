import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  addEdge,
  useNodesState,
  useEdgesState,
  BackgroundVariant,
  type Connection,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  RotateCcw,
  User,
  MapPin,
  Clock,
  FileText,
  StickyNote,
  AlertTriangle,
  Save,
  Lock,
  Plus,
} from 'lucide-react';
import { useInvestigation } from '../context/InvestigationContext';
import { CorkboardInspector } from '../components/CorkboardInspector';
import type {
  CorkEdge,
  CorkNode,
  CorkNodeData,
  CorkNodeKind,
  PairAnalysisResult,
} from '../types/investigation';

type BoardFilter = 'ALL' | 'CONFLICTS' | 'MY_NOTES';
type UserThreadLabel = 'MY THEORY' | 'USER NOTE';

function getKindMeta(kind: CorkNodeKind) {
  switch (kind) {
    case 'person':
      return { label: 'PERSON', Icon: User };
    case 'location':
      return { label: 'LOCATION', Icon: MapPin };
    case 'event':
      return { label: 'EVENT', Icon: Clock };
    case 'note':
      return { label: 'STICKY NOTE', Icon: StickyNote };
    default:
      return { label: 'EVIDENCE', Icon: FileText };
  }
}

function EvidenceNodeComponent({ data, selected }: NodeProps<CorkNode>) {
  const { label, Icon } = getKindMeta(data.kind);
  const isConflict = Boolean(data.isConflict);
  const isUserCreated = Boolean(data.isUserCreated);

  return (
    <div
      className={`cork-node${isUserCreated ? ' user-note' : isConflict ? ' conflict' : ''}${
        selected ? ' selected' : ''
      }`}
    >
      <div
        className={`cork-node-pin${isUserCreated || !isConflict ? ' neutral' : ''}`}
      />
      <Handle type="target" position={Position.Top} />
      <Handle type="target" position={Position.Left} id="left" />

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          marginBottom: 4,
        }}
      >
        <div
          className={`cork-node-type${isConflict && !isUserCreated ? ' conflict' : ''}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
        >
          <Icon size={11} />
          <span>{label}</span>
        </div>

        {isUserCreated ? (
          <span className="badge-user-note">USER</span>
        ) : (
          <span className="badge-ai-verified" title="Locked AI-verified fact">
            <Lock size={8} />
            AI
          </span>
        )}
      </div>

      <div
        className="cork-node-title"
        style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}
      >
        <span>{data.label}</span>
        {isConflict && !isUserCreated && (
          <AlertTriangle
            size={12}
            color="#ef4444"
            style={{ flexShrink: 0, marginTop: 2 }}
            aria-label="Conflict node"
          />
        )}
      </div>

      {data.timestamp && (
        <div
          style={{
            marginTop: 4,
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            color: isConflict && !isUserCreated ? '#fca5a5' : '#71717a',
          }}
        >
          {data.timestamp}
        </div>
      )}

      {data.note && <div className="cork-node-note">{data.note}</div>}

      <Handle type="source" position={Position.Bottom} />
      <Handle type="source" position={Position.Right} id="right" />
    </div>
  );
}

const nodeTypes = {
  evidenceNode: EvidenceNodeComponent,
};

interface StoredGraph {
  nodes: CorkNode[];
  edges: CorkEdge[];
  updatedAt: string;
}

function getStorageKey(deviceId: string, caseId: string) {
  return `redthread_corkboard_${deviceId}_${caseId}`;
}

function normalizeLoadedNodes(rawNodes: CorkNode[]): CorkNode[] {
  return rawNodes.map((node) => ({
    ...node,
    data: {
      ...node.data,
      isUserCreated: Boolean(node.data?.isUserCreated),
    },
  }));
}

function buildEdgeVisualStyle(edge: { isConflict?: boolean; isUserCreated?: boolean }) {
  if (edge.isUserCreated) {
    return {
      animated: false,
      style: {
        stroke: '#e4e4e7',
        strokeWidth: 1.8,
        strokeDasharray: '6 4',
      },
      labelStyle: { fill: '#ffffff', fontSize: 10, fontWeight: 600 },
      labelBgStyle: { fill: '#18181b', stroke: '#71717a' },
    };
  }
  if (edge.isConflict) {
    return {
      animated: false,
      style: {
        stroke: '#ef4444',
        strokeWidth: 2.5,
      },
      labelStyle: { fill: '#fca5a5', fontSize: 10, fontWeight: 700 },
      labelBgStyle: { fill: '#18181b', stroke: '#dc2626' },
    };
  }
  return {
    animated: false,
    style: {
      stroke: '#71717a',
      strokeWidth: 1.5,
    },
    labelStyle: { fill: '#a1a1aa', fontSize: 10 },
    labelBgStyle: { fill: '#111113', stroke: '#3f3f46' },
  };
}

function normalizeLoadedEdges(
  rawEdges: CorkEdge[],
  defaultEdges: CorkEdge[] = []
): CorkEdge[] {
  const defaultMap = new Map(defaultEdges.map((edge) => [edge.id, edge]));

  return rawEdges.map((edge) => {
    const isUserCreated = Boolean(edge.data?.isUserCreated);
    const isConflict = !isUserCreated && Boolean(edge.data?.isConflict);
    const fallback = !isUserCreated ? defaultMap.get(edge.id) : undefined;
    const rawData = edge.data ?? {};
    const fallbackData = fallback?.data ?? {};

    return {
      ...edge,
      ...buildEdgeVisualStyle({ isConflict, isUserCreated }),
      data: {
        ...fallbackData,
        ...rawData,
        sourceA: rawData.sourceA || fallbackData.sourceA,
        quoteA: rawData.quoteA || fallbackData.quoteA,
        sourceUrlA: rawData.sourceUrlA || fallbackData.sourceUrlA,
        sourceB: rawData.sourceB || fallbackData.sourceB,
        quoteB: rawData.quoteB || fallbackData.quoteB,
        sourceUrlB: rawData.sourceUrlB || fallbackData.sourceUrlB,
        reason: rawData.reason || fallbackData.reason,
        severity: rawData.severity || (isConflict ? fallbackData.severity : 'LOW'),
        contradictionPct:
          typeof rawData.contradictionPct === 'number'
            ? rawData.contradictionPct
            : isConflict
              ? fallbackData.contradictionPct
              : 0,
        isUserCreated,
        isConflict,
      },
    };
  });
}

function loadGraph(
  deviceId: string,
  caseId: string,
  fallbackNodes: CorkNode[],
  fallbackEdges: CorkEdge[]
) {
  try {
    const raw = localStorage.getItem(getStorageKey(deviceId, caseId));
    if (raw) {
      const parsed = JSON.parse(raw) as StoredGraph;
      if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        return {
          nodes: normalizeLoadedNodes(parsed.nodes),
          edges: normalizeLoadedEdges(parsed.edges, fallbackEdges),
          updatedAt: parsed.updatedAt ?? '',
        };
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    nodes: normalizeLoadedNodes(fallbackNodes),
    edges: normalizeLoadedEdges(fallbackEdges),
    updatedAt: '',
  };
}

export function CorkboardPage() {
  const navigate = useNavigate();
  const { cases, activeCase, setActiveCaseId, deviceId, openComparisonInLab } =
    useInvestigation();

  const [boardFilter, setBoardFilter] = useState<BoardFilter>('ALL');
  const [userThreadLabel, setUserThreadLabel] = useState<UserThreadLabel>('MY THEORY');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string>('');
  const [hydratedKey, setHydratedKey] = useState<string>('');

  const storageKey = getStorageKey(deviceId, activeCase.id);

  const initial = useMemo(
    () =>
      loadGraph(
        deviceId,
        activeCase.id,
        activeCase.defaultNodes,
        activeCase.defaultEdges
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deviceId, activeCase.id]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<CorkNode>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CorkEdge>(initial.edges);

  // Re-hydrate on case switch
  useEffect(() => {
    const loaded = loadGraph(
      deviceId,
      activeCase.id,
      activeCase.defaultNodes,
      activeCase.defaultEdges
    );
    setNodes(loaded.nodes);
    setEdges(loaded.edges);
    setSavedAt(loaded.updatedAt);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setBoardFilter('ALL');
    setHydratedKey(storageKey);
  }, [
    activeCase.id,
    activeCase.defaultEdges,
    activeCase.defaultNodes,
    deviceId,
    setEdges,
    setNodes,
    storageKey,
  ]);

  // Persist layout & user layer per user/device keyed by caseId
  useEffect(() => {
    if (hydratedKey !== storageKey) return;
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const payload: StoredGraph = {
      nodes,
      edges,
      updatedAt: now,
    };
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
      setSavedAt(now);
    } catch {
      // ignore storage errors
    }
  }, [nodes, edges, storageKey, hydratedKey]);

  // Esc key exits Focus Mode cleanly
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedEdgeId(null);
        setSelectedNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // User-drawn connections are always dashed user layer threads (MY THEORY / USER NOTE)
  const onConnect = useCallback(
    (connection: Connection) => {
      const id = `u-e-${Date.now().toString(36)}`;
      const newEdge: CorkEdge = {
        ...connection,
        id,
        label: userThreadLabel,
        data: {
          label: userThreadLabel,
          isConflict: false,
          isUserCreated: true,
          userNote: '',
        },
        ...buildEdgeVisualStyle({ isConflict: false, isUserCreated: true }),
      };
      setEdges((eds) => addEdge(newEdge, eds));
      setSelectedEdgeId(id);
      setSelectedNodeId(null);
    },
    [setEdges, userThreadLabel]
  );

  // Add personal Sticky Note / Hypothesis card
  const handleAddStickyNote = () => {
    const id = `u-n-${Date.now().toString(36)}`;
    const newNode: CorkNode = {
      id,
      type: 'evidenceNode',
      position: {
        x: 180 + Math.round(Math.random() * 260),
        y: 120 + Math.round(Math.random() * 220),
      },
      data: {
        label: 'New Hypothesis / Note',
        kind: 'note',
        note: 'Add your personal observation, question, or theory here. Drag from a handle to draw a dashed MY THEORY line.',
        isConflict: false,
        isUserCreated: true,
      },
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
    if (boardFilter === 'CONFLICTS') {
      setBoardFilter('ALL');
    }
  };

  const handleReset = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setNodes(normalizeLoadedNodes(activeCase.defaultNodes));
    setEdges(normalizeLoadedEdges(activeCase.defaultEdges));
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setBoardFilter('ALL');
    setSavedAt('Reset to default');
  };

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  const connectedSourceNode = useMemo(
    () =>
      selectedEdge ? nodes.find((n) => n.id === selectedEdge.source) ?? null : null,
    [nodes, selectedEdge]
  );

  const connectedTargetNode = useMemo(
    () =>
      selectedEdge ? nodes.find((n) => n.id === selectedEdge.target) ?? null : null,
    [nodes, selectedEdge]
  );

  const updateSelectedNode = (patch: Partial<CorkNodeData>) => {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((node) => {
        if (node.id !== selectedNodeId) return node;
        if (!node.data.isUserCreated) return node;
        return { ...node, data: { ...node.data, ...patch } };
      })
    );
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    const target = nodes.find((n) => n.id === selectedNodeId);
    if (!target || !target.data.isUserCreated) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) =>
      prev.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId)
    );
    setSelectedNodeId(null);
  };

  const updateSelectedEdge = (patch: { label?: string; userNote?: string }) => {
    if (!selectedEdgeId) return;
    setEdges((prev) =>
      prev.map((edge) => {
        if (edge.id !== selectedEdgeId) return edge;
        if (!edge.data?.isUserCreated) return edge;
        const nextLabel = patch.label !== undefined ? patch.label : edge.label;
        return {
          ...edge,
          label: nextLabel,
          data: {
            ...(edge.data ?? {}),
            label: typeof nextLabel === 'string' ? nextLabel : undefined,
            userNote:
              patch.userNote !== undefined ? patch.userNote : edge.data?.userNote,
          },
        };
      })
    );
  };

  const deleteSelectedEdge = () => {
    if (!selectedEdgeId) return;
    const target = edges.find((e) => e.id === selectedEdgeId);
    if (!target || !target.data?.isUserCreated) return;
    setEdges((prev) => prev.filter((e) => e.id !== selectedEdgeId));
    setSelectedEdgeId(null);
  };

  const handleCompareFullSources = (pair: PairAnalysisResult) => {
    openComparisonInLab(pair);
    navigate('/contradictions');
  };

  // Counts for filter pills
  const conflictEdgeCount = useMemo(
    () => edges.filter((e) => !e.data?.isUserCreated && e.data?.isConflict).length,
    [edges]
  );

  const myNotesCount = useMemo(() => {
    const userNodes = nodes.filter((n) => n.data?.isUserCreated).length;
    const userEdges = edges.filter((e) => e.data?.isUserCreated).length;
    return userNodes + userEdges;
  }, [nodes, edges]);

  // Apply Top Filter Toggle + Focus Mode dimming (0.2 opacity for unrelated nodes/edges)
  const { displayNodes, displayEdges } = useMemo(() => {
    let visibleEdges: CorkEdge[];
    let visibleNodeIds: Set<string>;

    if (boardFilter === 'CONFLICTS') {
      visibleEdges = edges.filter((e) => !e.data?.isUserCreated && e.data?.isConflict);
      visibleNodeIds = new Set<string>();
      visibleEdges.forEach((e) => {
        visibleNodeIds.add(e.source);
        visibleNodeIds.add(e.target);
      });
    } else if (boardFilter === 'MY_NOTES') {
      visibleEdges = edges.filter((e) => Boolean(e.data?.isUserCreated));
      visibleNodeIds = new Set<string>();
      nodes.forEach((n) => {
        if (n.data?.isUserCreated) visibleNodeIds.add(n.id);
      });
      visibleEdges.forEach((e) => {
        visibleNodeIds.add(e.source);
        visibleNodeIds.add(e.target);
      });
    } else {
      visibleEdges = edges;
      visibleNodeIds = new Set(nodes.map((n) => n.id));
    }

    const focusEdge = selectedEdgeId
      ? visibleEdges.find((e) => e.id === selectedEdgeId) ?? null
      : null;

    const styledNodes = nodes
      .filter((n) => visibleNodeIds.has(n.id))
      .map((node) => {
        const isFocused =
          !focusEdge ||
          node.id === focusEdge.source ||
          node.id === focusEdge.target;
        return {
          ...node,
          style: {
            ...(node.style ?? {}),
            opacity: isFocused ? 1 : 0.2,
            transition: 'opacity 0.22s ease',
          },
        };
      });

    const styledEdges = visibleEdges.map((edge) => {
      const isFocused = !focusEdge || edge.id === focusEdge.id;
      const baseStyle = buildEdgeVisualStyle({
        isConflict: Boolean(edge.data?.isConflict),
        isUserCreated: Boolean(edge.data?.isUserCreated),
      });
      return {
        ...edge,
        ...baseStyle,
        style: {
          ...baseStyle.style,
          opacity: isFocused ? 1 : 0.2,
          transition: 'opacity 0.22s ease',
        },
        labelStyle: {
          ...baseStyle.labelStyle,
          opacity: isFocused ? 1 : 0.2,
        },
        labelBgStyle: {
          ...baseStyle.labelBgStyle,
          opacity: isFocused ? 1 : 0.2,
        },
      };
    });

    return {
      displayNodes: styledNodes,
      displayEdges: styledEdges,
    };
  }, [boardFilter, edges, nodes, selectedEdgeId]);

  const showMyNotesEmpty = boardFilter === 'MY_NOTES' && displayNodes.length === 0;
  const showConflictsEmpty = boardFilter === 'CONFLICTS' && displayEdges.length === 0;

  return (
    <div className="page-container-full">
      {/* Top Corkboard Header & User Controls */}
      <div
        style={{
          padding: '12px 20px',
          backgroundColor: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="page-eyebrow" style={{ marginBottom: 2 }}>
              Evidence Corkboard
            </div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{activeCase.title}</div>
          </div>

          {cases.length > 1 && (
            <select
              className="rt-select"
              style={{ width: 'auto', minWidth: 190, padding: '6px 10px' }}
              value={activeCase.id}
              onChange={(e) => setActiveCaseId(e.target.value)}
              aria-label="Switch case"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleAddStickyNote}
          >
            <Plus size={14} />
            <span>Add Sticky Note</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-void)',
            }}
            title="New dragged connections create dashed personal threads"
          >
            <button
              type="button"
              className={`pill${userThreadLabel === 'MY THEORY' ? ' active' : ''}`}
              style={{ border: 'none', padding: '6px 9px', fontSize: 11 }}
              onClick={() => setUserThreadLabel('MY THEORY')}
            >
              MY THEORY
            </button>
            <button
              type="button"
              className={`pill${userThreadLabel === 'USER NOTE' ? ' active' : ''}`}
              style={{ border: 'none', padding: '6px 9px', fontSize: 11 }}
              onClick={() => setUserThreadLabel('USER NOTE')}
            >
              USER NOTE
            </button>
          </div>

          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={handleReset}
          >
            <RotateCcw size={13} />
            <span>Reset to Default</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-dim)',
              paddingLeft: 8,
              borderLeft: '1px solid var(--border-subtle)',
            }}
            title={`Saved in localStorage under key: ${storageKey}`}
          >
            <Save size={12} color="#a1a1aa" />
            <span>{savedAt ? `Saved ${savedAt}` : 'Auto-saved'}</span>
          </div>
        </div>
      </div>

      {/* Sleek Top Filter Toggle Bar directly above React Flow canvas */}
      <div
        style={{
          padding: '9px 20px',
          backgroundColor: '#0e0e10',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          flexShrink: 0,
        }}
      >
        <div className="segmented-bar" role="tablist" aria-label="Corkboard filter">
          <button
            type="button"
            role="tab"
            aria-selected={boardFilter === 'ALL'}
            className={`segmented-btn${boardFilter === 'ALL' ? ' active' : ''}`}
            onClick={() => {
              setBoardFilter('ALL');
              setSelectedEdgeId(null);
            }}
          >
            <span>All Connections</span>
            <span className="segmented-count">{edges.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={boardFilter === 'CONFLICTS'}
            className={`segmented-btn${
              boardFilter === 'CONFLICTS' ? ' active-conflict' : ''
            }`}
            onClick={() => {
              setBoardFilter('CONFLICTS');
              setSelectedEdgeId(null);
            }}
          >
            <AlertTriangle size={12} />
            <span>Conflicts Only</span>
            <span className="segmented-count">{conflictEdgeCount}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={boardFilter === 'MY_NOTES'}
            className={`segmented-btn${boardFilter === 'MY_NOTES' ? ' active' : ''}`}
            onClick={() => {
              setBoardFilter('MY_NOTES');
              setSelectedEdgeId(null);
            }}
          >
            <StickyNote size={12} />
            <span>My Notes</span>
            <span className="segmented-count">{myNotesCount}</span>
          </button>
        </div>

        {/* Visual Legend */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            fontSize: 11,
            color: 'var(--text-secondary)',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 16,
                height: 2.5,
                backgroundColor: '#ef4444',
                display: 'inline-block',
              }}
            />
            Contradiction
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 16,
                height: 1.5,
                backgroundColor: '#71717a',
                display: 'inline-block',
              }}
            />
            Aligned Fact
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 18,
                height: 0,
                borderTop: '2px dashed #e4e4e7',
                display: 'inline-block',
              }}
            />
            My Theory / Note
          </span>
        </div>
      </div>

      {/* Main Canvas + Inspector */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, position: 'relative' }}>
        <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          <ReactFlow
            nodes={displayNodes}
            edges={displayEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedNodeId(node.id);
              setSelectedEdgeId(null);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeId(null);
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            fitView
            fitViewOptions={{ padding: 0.22 }}
            colorMode="dark"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1}
              color="#27272a"
            />
            <Controls />
            <MiniMap
              nodeColor={(node) => {
                const d = node.data as CorkNodeData | undefined;
                if (d?.isUserCreated) return '#e4e4e7';
                return d?.isConflict ? '#dc2626' : '#3f3f46';
              }}
              maskColor="rgba(9, 9, 11, 0.8)"
            />
          </ReactFlow>

          {/* Empty state overlays when filtered */}
          {(showMyNotesEmpty || showConflictsEmpty) && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'none',
                padding: 24,
              }}
            >
              <div
                style={{
                  backgroundColor: 'rgba(17, 17, 19, 0.94)',
                  border: '1px solid var(--border-strong)',
                  padding: '22px 26px',
                  maxWidth: 380,
                  textAlign: 'center',
                  pointerEvents: 'auto',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 15, color: '#ffffff' }}>
                  {showMyNotesEmpty
                    ? 'No personal notes or theories yet'
                    : 'No AI-verified conflicts on this board'}
                </div>
                <p
                  style={{
                    margin: '8px 0 14px',
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                  }}
                >
                  {showMyNotesEmpty
                    ? 'Click "Add Sticky Note" above or drag a handle between any two cards to draw a dashed MY THEORY line.'
                    : 'Switch back to All Connections to review aligned factual links.'}
                </p>
                {showMyNotesEmpty ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleAddStickyNote}
                  >
                    <Plus size={13} />
                    <span>Add Sticky Note</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setBoardFilter('ALL')}
                  >
                    Show All Connections
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Subtle device indicator pill */}
          <div
            style={{
              position: 'absolute',
              left: 14,
              bottom: 14,
              backgroundColor: 'rgba(17, 17, 19, 0.9)',
              border: '1px solid var(--border-subtle)',
              padding: '5px 10px',
              fontFamily: 'var(--font-mono)',
              fontSize: 10.5,
              color: 'var(--text-dim)',
              pointerEvents: 'none',
            }}
          >
            {selectedEdgeId ? 'FOCUS MODE • ESC TO EXIT' : `DEVICE: ${deviceId}`}
          </div>
        </div>

        {/* Dedicated Right-Side Inspector Panel */}
        <CorkboardInspector
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          sourceNode={connectedSourceNode}
          targetNode={connectedTargetNode}
          activeCaseId={activeCase.id}
          nodeCount={nodes.length}
          edgeCount={edges.length}
          onClose={() => {
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }}
          onUpdateNode={updateSelectedNode}
          onDeleteNode={deleteSelectedNode}
          onUpdateEdge={updateSelectedEdge}
          onDeleteEdge={deleteSelectedEdge}
          onCompareFullSources={handleCompareFullSources}
        />
      </div>
    </div>
  );
}
