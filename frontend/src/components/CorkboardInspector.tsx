import {
  ArrowRight,
  Lock,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  StickyNote,
} from 'lucide-react';
import { SeverityBadge } from './SeverityBadge';
import type {
  CorkEdge,
  CorkNode,
  CorkNodeData,
  CorkNodeKind,
  PairAnalysisResult,
  Severity,
} from '../types/investigation';

interface CorkboardInspectorProps {
  selectedNode: CorkNode | null;
  selectedEdge: CorkEdge | null;
  sourceNode: CorkNode | null;
  targetNode: CorkNode | null;
  activeCaseId: string;
  nodeCount: number;
  edgeCount: number;
  onClose: () => void;
  onUpdateNode: (patch: Partial<CorkNodeData>) => void;
  onDeleteNode: () => void;
  onUpdateEdge: (patch: {
    label?: string;
    userNote?: string;
  }) => void;
  onDeleteEdge: () => void;
  onCompareFullSources: (pair: PairAnalysisResult) => void;
}

export function CorkboardInspector({
  selectedNode,
  selectedEdge,
  sourceNode,
  targetNode,
  activeCaseId,
  nodeCount,
  edgeCount,
  onClose,
  onUpdateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
  onCompareFullSources,
}: CorkboardInspectorProps) {
  const isNodeUserCreated = Boolean(selectedNode?.data.isUserCreated);
  const isEdgeUserCreated = Boolean(selectedEdge?.data?.isUserCreated);
  const isEdgeConflict = Boolean(selectedEdge?.data?.isConflict);

  const edgeSeverity: Severity = isEdgeConflict
    ? selectedEdge?.data?.severity === 'HIGH'
      ? 'HIGH'
      : selectedEdge?.data?.severity === 'LOW'
        ? 'LOW'
        : 'MEDIUM'
    : 'LOW';

  const edgePct = isEdgeConflict
    ? typeof selectedEdge?.data?.contradictionPct === 'number'
      ? selectedEdge.data.contradictionPct
      : edgeSeverity === 'HIGH'
        ? 70
        : 40
    : 0;

  const edgeSourceALabel = selectedEdge?.data?.sourceA?.trim() || 'Source A';
  const edgeQuoteA = selectedEdge?.data?.quoteA?.trim() || '';
  const edgeSourceBLabel = selectedEdge?.data?.sourceB?.trim() || 'Source B';
  const edgeQuoteB = selectedEdge?.data?.quoteB?.trim() || '';
  const edgeReason = selectedEdge?.data?.reason?.trim() || '';

  const handleCompareClick = () => {
    if (!selectedEdge) return;
    const threadLabel =
      typeof selectedEdge.label === 'string' && selectedEdge.label.trim()
        ? selectedEdge.label.trim()
        : isEdgeConflict
          ? 'Contested Claim'
          : 'Aligned Fact';

    const reasonText =
      edgeReason ||
      (isEdgeConflict
        ? 'Sources report conflicting statements on this claim.'
        : 'Both sources confirm the same underlying fact without dispute.');

    const pairId = `${selectedEdge.id}__a__b`;

    const pair: PairAnalysisResult = {
      pair_id: pairId,
      source_a: {
        id: `${selectedEdge.id}-src-a`,
        label: 'Source A',
        title: edgeSourceALabel,
        snippet: edgeQuoteA,
        url: selectedEdge.data?.sourceUrlA || '',
      },
      source_b: {
        id: `${selectedEdge.id}-src-b`,
        label: 'Source B',
        title: edgeSourceBLabel,
        snippet: edgeQuoteB,
        url: selectedEdge.data?.sourceUrlB || '',
      },
      total_shared_claims: 1,
      conflicting_claims: isEdgeConflict ? 1 : 0,
      contradiction_pct: edgePct,
      severity: edgeSeverity,
      summary: reasonText,
      conflicts: isEdgeConflict
        ? [
            {
              topic: threadLabel,
              quote_a: edgeQuoteA,
              quote_b: edgeQuoteB,
              reason: reasonText,
            },
          ]
        : [],
      agreements: isEdgeConflict
        ? []
        : [
            {
              topic: threadLabel,
              summary: reasonText,
            },
          ],
    };

    onCompareFullSources(pair);
  };

  return (
    <aside
      style={{
        width: 340,
        backgroundColor: 'var(--bg-surface)',
        borderLeft: '1px solid var(--border-subtle)',
        padding: 18,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        flexShrink: 0,
      }}
      aria-label="Node and thread inspector"
    >
      {/* Inspector Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div>
          <div className="rt-label" style={{ marginBottom: 4 }}>
            Inspector
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {selectedEdge
              ? 'Focus Mode active — press Esc or click empty canvas to restore.'
              : selectedNode
                ? 'Review verified facts or edit personal notes.'
                : 'Click any thread to inspect its proof card in Focus Mode.'}
          </div>
        </div>

        {(selectedNode || selectedEdge) && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '4px 7px' }}
            onClick={onClose}
            aria-label="Close inspector selection"
            title="Exit Focus Mode (Esc)"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Selected NODE */}
      {selectedNode && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              backgroundColor: 'var(--bg-void)',
              border: '1px solid var(--border-subtle)',
              gap: 8,
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                color: 'var(--text-dim)',
              }}
            >
              {selectedNode.id}
            </span>
            {isNodeUserCreated ? (
              <span className="badge-user-note">
                <StickyNote size={10} />
                USER NOTE
              </span>
            ) : (
              <span className="badge-ai-verified">
                <Lock size={9} />
                AI-VERIFIED
              </span>
            )}
          </div>

          {!isNodeUserCreated ? (
            /* Locked AI-Verified Node View */
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: 14,
                backgroundColor: 'var(--bg-void)',
                border: `1px solid ${selectedNode.data.isConflict ? '#dc2626' : '#27272a'}`,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  color: 'var(--text-dim)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                {selectedNode.data.kind}
                {selectedNode.data.timestamp ? ` • ${selectedNode.data.timestamp}` : ''}
              </div>

              <div
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: '#ffffff',
                  lineHeight: 1.3,
                }}
              >
                {selectedNode.data.label}
              </div>

              <div
                style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.55,
                }}
              >
                {selectedNode.data.note}
              </div>

              <div
                style={{
                  marginTop: 4,
                  paddingTop: 10,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11.5,
                  color: 'var(--text-dim)',
                }}
              >
                <Lock size={11} />
                <span>AI-verified fact is locked. You can drag this card or add your own Sticky Note.</span>
              </div>
            </div>
          ) : (
            /* Editable User Sticky Note / Hypothesis Card */
            <>
              <div>
                <label className="rt-label" htmlFor="node-label-input">
                  Sticky Note Title
                </label>
                <input
                  id="node-label-input"
                  className="rt-input"
                  value={selectedNode.data.label}
                  onChange={(e) => onUpdateNode({ label: e.target.value })}
                />
              </div>

              <div>
                <label className="rt-label" htmlFor="node-kind-select">
                  Card Type
                </label>
                <select
                  id="node-kind-select"
                  className="rt-select"
                  value={selectedNode.data.kind}
                  onChange={(e) =>
                    onUpdateNode({ kind: e.target.value as CorkNodeKind })
                  }
                >
                  <option value="note">Sticky Note / Hypothesis</option>
                  <option value="person">Person</option>
                  <option value="location">Location</option>
                  <option value="event">Event</option>
                  <option value="evidence">Evidence</option>
                </select>
              </div>

              <div>
                <label className="rt-label" htmlFor="node-note-input">
                  Hypothesis / Notes
                </label>
                <textarea
                  id="node-note-input"
                  className="rt-textarea"
                  style={{ minHeight: 120 }}
                  value={selectedNode.data.note}
                  onChange={(e) => onUpdateNode({ note: e.target.value })}
                  placeholder="Write your hypothesis, lead, or follow-up question..."
                />
              </div>

              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={onDeleteNode}
              >
                <Trash2 size={13} />
                <span>Delete My Note</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Selected EDGE */}
      {!selectedNode && selectedEdge && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Edge Header Card */}
          <div
            style={{
              padding: '10px 12px',
              backgroundColor: 'var(--bg-void)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#ffffff',
                }}
              >
                {typeof selectedEdge.label === 'string' && selectedEdge.label
                  ? selectedEdge.label
                  : isEdgeUserCreated
                    ? 'USER NOTE'
                    : 'CONNECTION'}
              </span>
              {isEdgeUserCreated ? (
                <span className="badge-user-note">
                  <StickyNote size={10} />
                  USER LAYER
                </span>
              ) : (
                <span className="badge-ai-verified">
                  <Lock size={9} />
                  AI-VERIFIED
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: 11.5,
                color: 'var(--text-secondary)',
                lineHeight: 1.4,
              }}
            >
              <strong style={{ color: '#ffffff' }}>
                {sourceNode?.data.label ?? selectedEdge.source}
              </strong>{' '}
              ↔{' '}
              <strong style={{ color: '#ffffff' }}>
                {targetNode?.data.label ?? selectedEdge.target}
              </strong>
            </div>
          </div>

          {isEdgeUserCreated ? (
            /* Editable User-Drawn Dashed Thread */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div className="rt-label">Thread Type</div>
                <div className="pill-row">
                  <button
                    type="button"
                    className={`pill${selectedEdge.label === 'MY THEORY' ? ' active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => onUpdateEdge({ label: 'MY THEORY' })}
                  >
                    MY THEORY
                  </button>
                  <button
                    type="button"
                    className={`pill${selectedEdge.label === 'USER NOTE' ? ' active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => onUpdateEdge({ label: 'USER NOTE' })}
                  >
                    USER NOTE
                  </button>
                </div>
              </div>

              <div>
                <label className="rt-label" htmlFor="edge-label-input">
                  Custom Label
                </label>
                <input
                  id="edge-label-input"
                  className="rt-input"
                  value={typeof selectedEdge.label === 'string' ? selectedEdge.label : ''}
                  onChange={(e) => onUpdateEdge({ label: e.target.value })}
                />
              </div>

              <div>
                <label className="rt-label" htmlFor="edge-note-input">
                  Personal Note
                </label>
                <textarea
                  id="edge-note-input"
                  className="rt-textarea"
                  style={{ minHeight: 90 }}
                  value={selectedEdge.data?.userNote ?? ''}
                  onChange={(e) => onUpdateEdge({ userNote: e.target.value })}
                  placeholder="Why do you think these two cards are connected?"
                />
              </div>

              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={onDeleteEdge}
              >
                <Trash2 size={13} />
                <span>Delete My Thread</span>
              </button>
            </div>
          ) : (
            /* Locked AI-Verified Proof Card (BOTH Conflicts AND Green LOW/0%!) */
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                padding: 14,
                backgroundColor: 'var(--bg-void)',
                border: `1px solid ${
                  isEdgeConflict
                    ? edgeSeverity === 'MEDIUM'
                      ? '#ca8a04'
                      : '#dc2626'
                    : '#15803d'
                }`,
              }}
            >
              {/* Severity Badge + Locked % */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <SeverityBadge severity={edgeSeverity} />
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 22,
                    fontWeight: 800,
                    lineHeight: 1,
                    color: isEdgeConflict
                      ? edgeSeverity === 'MEDIUM'
                        ? '#ca8a04'
                        : '#ef4444'
                      : '#86efac',
                  }}
                >
                  {edgePct}%
                </span>
              </div>

              {/* Lock Notice (Identical structured layout for BOTH conflicts and LOW/0% alignments) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-dim)',
                }}
              >
                {isEdgeConflict ? (
                  <>
                    <AlertTriangle
                      size={12}
                      color={edgeSeverity === 'MEDIUM' ? '#ca8a04' : '#ef4444'}
                    />
                    <span>AI-verified contradiction score is locked.</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={12} color="#86efac" />
                    <span>AI-verified alignment score is locked.</span>
                  </>
                )}
              </div>

              {/* Box 1: Source A Quote */}
              <div
                style={{
                  padding: '9px 11px',
                  borderLeft: `2px solid ${
                    isEdgeConflict
                      ? edgeSeverity === 'MEDIUM'
                        ? '#ca8a04'
                        : '#ef4444'
                      : '#15803d'
                  }`,
                  backgroundColor: isEdgeConflict
                    ? 'rgba(127, 29, 29, 0.15)'
                    : 'rgba(21, 128, 61, 0.1)',
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 9.5,
                    color: isEdgeConflict ? 'var(--red-soft)' : '#86efac',
                    marginBottom: 4,
                    fontWeight: 700,
                  }}
                >
                  {edgeSourceALabel}
                </div>
                <div style={{ color: '#ffffff' }}>
                  {edgeQuoteA ? (
                    <>“{edgeQuoteA}”</>
                  ) : (
                    <span style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
                      No corroborating excerpt stored on this edge.
                    </span>
                  )}
                </div>
              </div>

              {/* Box 2: Source B Quote */}
              <div
                style={{
                  padding: '9px 11px',
                  borderLeft: `2px solid ${
                    isEdgeConflict
                      ? edgeSeverity === 'MEDIUM'
                        ? '#ca8a04'
                        : '#ef4444'
                      : '#15803d'
                  }`,
                  backgroundColor: isEdgeConflict
                    ? 'rgba(127, 29, 29, 0.15)'
                    : 'rgba(21, 128, 61, 0.1)',
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 9.5,
                    color: isEdgeConflict ? 'var(--red-soft)' : '#86efac',
                    marginBottom: 4,
                    fontWeight: 700,
                  }}
                >
                  {edgeSourceBLabel}
                </div>
                <div style={{ color: '#ffffff' }}>
                  {edgeQuoteB ? (
                    <>“{edgeQuoteB}”</>
                  ) : (
                    <span style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
                      No corroborating excerpt stored on this edge.
                    </span>
                  )}
                </div>
              </div>

              {/* Footer line: Why they disagree / Why they agree */}
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.5,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <strong style={{ color: '#ffffff' }}>
                  {isEdgeConflict ? 'Why they disagree: ' : 'Why they agree: '}
                </strong>
                {edgeReason ||
                  (isEdgeConflict
                    ? 'Sources report differing factual claims or timestamps.'
                    : 'Both sources confirm the same underlying fact without dispute.')}
              </div>

              {/* One-Click Compare Full Sources Button */}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%', marginTop: 4 }}
                onClick={handleCompareClick}
              >
                <span>Compare Full Sources</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Default Empty Inspector */}
      {!selectedNode && !selectedEdge && (
        <div
          style={{
            padding: 15,
            backgroundColor: 'var(--bg-void)',
            border: '1px solid var(--border-subtle)',
            fontSize: 12.5,
            color: 'var(--text-dim)',
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: '#ffffff', display: 'block', marginBottom: 6 }}>
            Locked Facts + User Layer
          </strong>
          <div style={{ marginBottom: 10 }}>
            Cards and threads tagged <code>AI-VERIFIED</code> are locked so verified
            contradiction scores cannot be overwritten.
          </div>
          <div>
            Add your own <strong>Sticky Note</strong> or drag a dashed{' '}
            <code>MY THEORY</code> / <code>USER NOTE</code> line between any two cards. All
            positions and edits save per device for <code>{activeCaseId}</code>.
          </div>
        </div>
      )}

      {/* Footer count */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: 14,
          borderTop: '1px solid var(--border-subtle)',
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          color: 'var(--text-dim)',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>{nodeCount} nodes</span>
        <span>{edgeCount} threads</span>
      </div>
    </aside>
  );
}
