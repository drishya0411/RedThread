import { useEffect, useMemo, useState } from 'react';
import {
  GitCompareArrows,
  Plus,
  Trash2,
  Loader2,
  AlertTriangle,
  ExternalLink,
  X,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { useInvestigation } from '../context/InvestigationContext';
import { DEFAULT_LAB_SOURCES, indexToSourceLabel } from '../data/sampleData';
import { SeverityBadge } from '../components/SeverityBadge';
import type {
  AnalyzeResponse,
  PairAnalysisResult,
  Severity,
  SourceItem,
} from '../types/investigation';

const API_BASE = 'http://localhost:8000';

export function ContradictionLabPage() {
  const { labSources, setLabSources, pendingLabPair, clearPendingLabPair } =
    useInvestigation();

  const [results, setResults] = useState<PairAnalysisResult[]>([]);
  const [modelUsed, setModelUsed] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCorkboard, setFromCorkboard] = useState(false);

  const [pairFilter, setPairFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | Severity>('ALL');
  const [activePair, setActivePair] = useState<PairAnalysisResult | null>(null);

  useEffect(() => {
    if (!pendingLabPair) return;
    setLabSources([pendingLabPair.source_a, pendingLabPair.source_b]);
    setResults([pendingLabPair]);
    setModelUsed('Corkboard Verified Thread');
    setPairFilter(pendingLabPair.pair_id);
    setSeverityFilter('ALL');
    setError(null);
    setFromCorkboard(true);
    clearPendingLabPair();
  }, [clearPendingLabPair, pendingLabPair, setLabSources]);

  const addManualSource = () => {
    setLabSources((prev) => {
      const nextIdx = prev.length;
      const newSource: SourceItem = {
        id: `manual-${Date.now().toString(36)}-${nextIdx}`,
        label: indexToSourceLabel(nextIdx),
        title: '',
        snippet: '',
        url: '',
      };
      return [...prev, newSource];
    });
  };

  const loadSampleSet = () => {
    setLabSources(DEFAULT_LAB_SOURCES.map((s) => ({ ...s })));
    setResults([]);
    setFromCorkboard(false);
    setError(null);
    setPairFilter('ALL');
    setSeverityFilter('ALL');
  };

  const updateSource = (id: string, patch: Partial<SourceItem>) => {
    setLabSources((prev) =>
      prev.map((src) => (src.id === id ? { ...src, ...patch } : src))
    );
  };

  const removeSource = (id: string) => {
    setLabSources((prev) =>
      prev
        .filter((src) => src.id !== id)
        .map((src, idx) => ({ ...src, label: indexToSourceLabel(idx) }))
    );
  };

  const validSources = useMemo(
    () =>
      labSources.filter(
        (s) => s.title.trim().length > 0 && s.snippet.trim().length > 0
      ),
    [labSources]
  );

  const handleAnalyze = async () => {
    setError(null);
    if (validSources.length < 2) {
      setError('Please provide at least 2 sources with both a title and a snippet.');
      return;
    }

    setLoading(true);
    try {
      const normalized = validSources.map((s, idx) => ({
        id: s.id,
        label: s.label || indexToSourceLabel(idx),
        title: s.title.trim(),
        snippet: s.snippet.trim(),
        url: s.url.trim(),
      }));

      const res = await fetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sources: normalized }),
      });

      const rawText = await res.text();
      let payload: Record<string, unknown> | null = null;
      try {
        payload = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
      } catch {
        payload = null;
      }

      if (!res.ok) {
        const detail =
          (payload && typeof payload.detail === 'string' && payload.detail) ||
          rawText ||
          `Request failed with HTTP ${res.status}`;
        throw new Error(detail);
      }

      const data = payload as unknown as AnalyzeResponse;
      setResults(data.results ?? []);
      setModelUsed(data.model ?? '');
      setFromCorkboard(false);
      setPairFilter('ALL');
      setSeverityFilter('ALL');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach RedThread backend at http://localhost:8000.'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredResults = useMemo(() => {
    return results.filter((row) => {
      if (pairFilter !== 'ALL' && row.pair_id !== pairFilter) return false;
      if (severityFilter !== 'ALL' && row.severity !== severityFilter) return false;
      return true;
    });
  }, [pairFilter, results, severityFilter]);

  const highCount = results.filter((r) => r.severity === 'HIGH').length;
  const mediumCount = results.filter((r) => r.severity === 'MEDIUM').length;
  const lowCount = results.filter((r) => r.severity === 'LOW').length;
  const avgPct =
    results.length > 0
      ? Math.round(
          results.reduce((sum, r) => sum + r.contradiction_pct, 0) / results.length
        )
      : 0;

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Pairwise Cross-Examination</div>
          <h1 className="page-title">Contradiction Lab</h1>
          <p className="page-subtitle">
            Compare pre-loaded sources from Case Search or manually pasted snippets.
            Every pair is strictly cross-examined by Gemini with backend-calculated
            contradiction percentages.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost" onClick={loadSampleSet}>
            <Sparkles size={14} />
            <span>Load Sample Conflict Set</span>
          </button>
          <button type="button" className="btn" onClick={addManualSource}>
            <Plus size={14} />
            <span>Add Source</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleAnalyze}
            disabled={loading || validSources.length < 2}
          >
            {loading ? (
              <>
                <Loader2 size={15} className="spin" />
                <span>Analyzing Pairs...</span>
              </>
            ) : (
              <>
                <GitCompareArrows size={15} />
                <span>Run Cross-Examination</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Source Input Deck */}
      <section style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div className="rt-label" style={{ margin: 0 }}>
            Input Sources ({labSources.length})
          </div>
          {labSources.length > 0 && (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={() => {
                setLabSources([]);
                setResults([]);
                setError(null);
              }}
            >
              Clear Sources
            </button>
          )}
        </div>

        {labSources.length === 0 ? (
          <div
            className="rt-card-static"
            style={{
              textAlign: 'center',
              padding: '38px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <GitCompareArrows size={28} color="#ef4444" />
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              No sources loaded yet
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 500 }}>
              Select 2+ articles from <strong>Case Search</strong>, add sources manually,
              or load the built-in 3-source Koodathayi conflict set to test immediately.
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={loadSampleSet}>
                <Sparkles size={13} />
                <span>Load Sample Conflict Set</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={addManualSource}>
                <Plus size={13} />
                <span>Paste Manual Source</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid-3">
            {labSources.map((src, idx) => (
              <div
                key={src.id}
                className="rt-card-static"
                style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 16 }}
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
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--red-bright)',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {src.label || indexToSourceLabel(idx)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '4px 7px' }}
                    onClick={() => removeSource(src.id)}
                    aria-label={`Remove ${src.label}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div>
                  <label className="rt-label" htmlFor={`src-title-${src.id}`}>
                    Title
                  </label>
                  <input
                    id={`src-title-${src.id}`}
                    className="rt-input"
                    value={src.title}
                    onChange={(e) => updateSource(src.id, { title: e.target.value })}
                    placeholder="Article headline or witness record title"
                  />
                </div>

                <div>
                  <label className="rt-label" htmlFor={`src-snippet-${src.id}`}>
                    Snippet / Excerpt
                  </label>
                  <textarea
                    id={`src-snippet-${src.id}`}
                    className="rt-textarea"
                    style={{ minHeight: 108 }}
                    value={src.snippet}
                    onChange={(e) => updateSource(src.id, { snippet: e.target.value })}
                    placeholder="Paste the exact factual excerpt to cross-examine..."
                  />
                </div>

                <div>
                  <label className="rt-label" htmlFor={`src-url-${src.id}`}>
                    URL (optional)
                  </label>
                  <input
                    id={`src-url-${src.id}`}
                    className="rt-input"
                    value={src.url}
                    onChange={(e) => updateSource(src.id, { url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Error Display */}
      {error && (
        <div className="alert-error" style={{ marginBottom: 24 }} role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong style={{ color: '#ffffff', display: 'block', marginBottom: 3 }}>
              Cross-Examination Error
            </strong>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Preloaded from Corkboard Notice */}
      {fromCorkboard && (
        <div
          className="alert-info"
          style={{
            marginBottom: 20,
            borderColor: 'var(--red-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong style={{ color: '#ffffff' }}>Loaded from Corkboard: </strong>
            Showing the pre-loaded source pair and verified comparison row below. Click the row
            for side-by-side quotes, or click <strong>Run Cross-Examination</strong> to re-analyze
            live with Gemini.
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setFromCorkboard(false)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Results Section */}
      {results.length > 0 && (
        <section>
          <div className="stats-grid" style={{ marginBottom: 20 }}>
            <div className="stat-card">
              <div className="stat-label">Pairs Analyzed</div>
              <div className="stat-value">{results.length}</div>
              <div className="stat-meta">Model: {modelUsed || 'gemini-3.5-flash-lite'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">High Severity (60–100%)</div>
              <div className="stat-value red">{highCount}</div>
              <div className="stat-meta">Major factual divergence</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Medium Severity (30–59%)</div>
              <div className="stat-value">{mediumCount}</div>
              <div className="stat-meta">Partial claim conflict</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Avg Contradiction</div>
              <div className="stat-value">{avgPct}%</div>
              <div className="stat-meta">{lowCount} low-severity pair(s)</div>
            </div>
          </div>

          {/* Filter Dropdowns */}
          <div
            className="rt-card-static"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              marginBottom: 16,
              padding: '14px 18px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <label className="rt-label" htmlFor="pair-filter" style={{ marginBottom: 4 }}>
                  Filter by Pair
                </label>
                <select
                  id="pair-filter"
                  className="rt-select"
                  style={{ width: 'auto', minWidth: 230, padding: '7px 10px' }}
                  value={pairFilter}
                  onChange={(e) => setPairFilter(e.target.value)}
                >
                  <option value="ALL">All Pairs ({results.length})</option>
                  {results.map((r) => (
                    <option key={r.pair_id} value={r.pair_id}>
                      {r.source_a.label} vs {r.source_b.label} ({r.contradiction_pct}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="rt-label" htmlFor="severity-filter" style={{ marginBottom: 4 }}>
                  Severity
                </label>
                <select
                  id="severity-filter"
                  className="rt-select"
                  style={{ width: 'auto', minWidth: 160, padding: '7px 10px' }}
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | Severity)}
                >
                  <option value="ALL">All Severities</option>
                  <option value="HIGH">HIGH (60–100%)</option>
                  <option value="MEDIUM">MEDIUM (30–59%)</option>
                  <option value="LOW">LOW (0–29%)</option>
                </select>
              </div>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
              Click any comparison row to inspect exact conflicting quotes side by side.
            </div>
          </div>

          {/* 3-Column Comparison Header */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1.35fr) 210px',
              padding: '8px 20px',
              fontFamily: 'var(--font-mono)',
              fontSize: 10.5,
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'var(--text-dim)',
            }}
          >
            <span>Column 1 — Source A</span>
            <span>Column 2 — Source B</span>
            <span>Column 3 — Severity / %</span>
          </div>

          {/* Comparison Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredResults.length === 0 ? (
              <div className="rt-card-static" style={{ textAlign: 'center', padding: 32 }}>
                No pairs match the selected filter criteria.
              </div>
            ) : (
              filteredResults.map((row) => (
                <button
                  key={row.pair_id}
                  type="button"
                  className="contradiction-row"
                  onClick={() => setActivePair(row)}
                >
                  <div className="contradiction-cell">
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: 'var(--red-bright)',
                        marginBottom: 4,
                        fontWeight: 700,
                      }}
                    >
                      {row.source_a.label}
                    </div>
                    <div
                      style={{
                        fontSize: 14.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        lineHeight: 1.35,
                      }}
                    >
                      {row.source_a.title}
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {row.source_a.snippet}
                    </div>
                  </div>

                  <div className="contradiction-cell">
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: 'var(--red-bright)',
                        marginBottom: 4,
                        fontWeight: 700,
                      }}
                    >
                      {row.source_b.label}
                    </div>
                    <div
                      style={{
                        fontSize: 14.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        lineHeight: 1.35,
                      }}
                    >
                      {row.source_b.title}
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {row.source_b.snippet}
                    </div>
                  </div>

                  <div
                    className="contradiction-cell"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <SeverityBadge severity={row.severity} />
                    <div
                      style={{
                        fontSize: 30,
                        fontWeight: 800,
                        lineHeight: 1,
                        color:
                          row.severity === 'HIGH'
                            ? '#ef4444'
                            : row.severity === 'MEDIUM'
                              ? '#ca8a04'
                              : '#a1a1aa',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {row.contradiction_pct}%
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                      {row.conflicting_claims} / {row.total_shared_claims} shared claims
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      )}

      {/* Detail Modal */}
      {activePair && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pair-modal-title"
          onClick={() => setActivePair(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <SeverityBadge severity={activePair.severity} />
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {activePair.contradiction_pct}% contradiction
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-dim)' }}>
                    ({activePair.conflicting_claims} / {activePair.total_shared_claims} claims)
                  </span>
                </div>
                <h2 id="pair-modal-title" style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
                  {activePair.source_a.label} vs {activePair.source_b.label}
                </h2>
              </div>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setActivePair(null)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="alert-info">
                <strong style={{ color: '#ffffff' }}>Assessment: </strong>
                {activePair.summary}
              </div>

              {/* Source links row */}
              <div className="grid-2" style={{ gap: 12 }}>
                {[activePair.source_a, activePair.source_b].map((src) => (
                  <div
                    key={src.id}
                    style={{
                      padding: 12,
                      backgroundColor: 'var(--bg-void)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: 'var(--red-bright)',
                        fontWeight: 700,
                      }}
                    >
                      {src.label}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 4 }}>
                      {src.title}
                    </div>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          marginTop: 6,
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <span>Open Original Article</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                ))}
              </div>

              {/* Conflicting Quotes Side by Side */}
              <div>
                <div
                  className="rt-label"
                  style={{ color: 'var(--red-bright)', marginBottom: 10 }}
                >
                  Conflicting Quotes ({activePair.conflicts.length})
                </div>

                {activePair.conflicts.length === 0 ? (
                  <div
                    style={{
                      padding: 18,
                      backgroundColor: 'var(--bg-void)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      fontSize: 13,
                    }}
                  >
                    No direct textual contradictions were detected between these two snippets.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {activePair.conflicts.map((conflict, idx) => (
                      <div
                        key={`${conflict.topic}-${idx}`}
                        style={{
                          backgroundColor: 'var(--bg-void)',
                          border: '1px solid var(--red-accent)',
                          padding: 16,
                        }}
                      >
                        <div
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 11,
                            fontWeight: 700,
                            color: 'var(--red-bright)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: 10,
                          }}
                        >
                          Conflict {idx + 1} — {conflict.topic}
                        </div>

                        <div className="grid-2" style={{ gap: 12 }}>
                          <blockquote
                            style={{
                              margin: 0,
                              padding: '10px 12px',
                              backgroundColor: 'rgba(127, 29, 29, 0.16)',
                              borderLeft: '2px solid var(--red-bright)',
                              fontSize: 13,
                              lineHeight: 1.55,
                              color: '#ffffff',
                            }}
                          >
                            <div
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 10,
                                color: 'var(--red-soft)',
                                marginBottom: 4,
                              }}
                            >
                              {activePair.source_a.label}
                            </div>
                            “{conflict.quote_a}”
                          </blockquote>

                          <blockquote
                            style={{
                              margin: 0,
                              padding: '10px 12px',
                              backgroundColor: 'rgba(127, 29, 29, 0.16)',
                              borderLeft: '2px solid var(--red-bright)',
                              fontSize: 13,
                              lineHeight: 1.55,
                              color: '#ffffff',
                            }}
                          >
                            <div
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 10,
                                color: 'var(--red-soft)',
                                marginBottom: 4,
                              }}
                            >
                              {activePair.source_b.label}
                            </div>
                            “{conflict.quote_b}”
                          </blockquote>
                        </div>

                        <div
                          style={{
                            marginTop: 12,
                            paddingTop: 10,
                            borderTop: '1px solid var(--border-subtle)',
                            fontSize: 13,
                            color: 'var(--text-secondary)',
                            lineHeight: 1.5,
                          }}
                        >
                          <strong style={{ color: '#ffffff' }}>Why they disagree: </strong>
                          {conflict.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Corroborating Agreements */}
              {activePair.agreements.length > 0 && (
                <div>
                  <div className="rt-label" style={{ marginBottom: 10 }}>
                    Corroborating Claims ({activePair.agreements.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {activePair.agreements.map((ag, idx) => (
                      <div
                        key={`${ag.topic}-${idx}`}
                        style={{
                          padding: '10px 14px',
                          backgroundColor: 'var(--bg-void)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          gap: 10,
                          alignItems: 'flex-start',
                        }}
                      >
                        <FileCheck2 size={15} color="#a1a1aa" style={{ flexShrink: 0, marginTop: 2 }} />
                        <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                          <strong style={{ color: '#ffffff' }}>{ag.topic}: </strong>
                          <span style={{ color: 'var(--text-secondary)' }}>{ag.summary}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
