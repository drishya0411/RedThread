import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  GitCompareArrows,
  Clock,
  Share2,
  AlertTriangle,
  MapPin,
  Plus,
  X,
  ArrowRight,
  FolderOpen,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useInvestigation } from '../context/InvestigationContext';
import type {
  CaseRecord,
  CorkEdge,
  CorkNode,
  GeneratedDossierResponse,
  TimelineEvent,
} from '../types/investigation';

const API_BASE = 'http://localhost:8000';

function parseDossierDate(rawDate: string): { date: string; year: string } {
  const cleaned = rawDate.trim();
  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, year, monthIdx, day] = isoMatch;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const m = months[Number(monthIdx) - 1] ?? monthIdx;
    return { date: `${m} ${Number(day)}`, year };
  }
  const ymMatch = cleaned.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const [, year, monthIdx] = ymMatch;
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const m = months[Number(monthIdx) - 1] ?? monthIdx;
    return { date: m, year };
  }
  const yearOnly = cleaned.match(/(\d{4})/);
  return {
    date: cleaned || 'Date Unspecified',
    year: yearOnly ? yearOnly[1] : String(new Date().getFullYear()),
  };
}

function layoutCorkboardNodes(
  nodes: GeneratedDossierResponse['corkboardNodes'],
  conflictNodeIds: Set<string>
): CorkNode[] {
  const cols = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(nodes.length))));
  const xStep = 310;
  const yStep = 200;

  return nodes.map((node, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    return {
      id: node.id,
      type: 'evidenceNode',
      position: {
        x: 60 + col * xStep,
        y: 50 + row * yStep,
      },
      data: {
        label: node.label,
        kind: node.type,
        note: node.note,
        isConflict: conflictNodeIds.has(node.id),
        isUserCreated: false,
      },
    };
  });
}

function mapCorkboardEdges(edges: GeneratedDossierResponse['corkboardEdges']): CorkEdge[] {
  return edges.map((edge) => {
    const isConflict = Boolean(edge.isConflict);
    return {
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: edge.label,
      animated: false,
      style: isConflict
        ? { stroke: '#ef4444', strokeWidth: 2.5 }
        : { stroke: '#71717a', strokeWidth: 1.5 },
      labelStyle: isConflict
        ? { fill: '#fca5a5', fontSize: 10, fontWeight: 700 }
        : { fill: '#a1a1aa', fontSize: 10 },
      labelBgStyle: isConflict
        ? { fill: '#18181b', stroke: '#dc2626' }
        : { fill: '#111113', stroke: '#3f3f46' },
      data: {
        label: edge.label,
        isConflict,
        isUserCreated: false,
        sourceA: edge.sourceA ?? undefined,
        quoteA: edge.quoteA ?? undefined,
        sourceB: edge.sourceB ?? undefined,
        quoteB: edge.quoteB ?? undefined,
        reason: edge.reason ?? undefined,
        severity: isConflict ? edge.severity ?? 'MEDIUM' : 'LOW',
        contradictionPct: isConflict
          ? typeof edge.contradictionPct === 'number'
            ? edge.contradictionPct
            : 50
          : 0,
      },
    };
  });
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { cases, activeCaseId, setActiveCaseId, addCase } = useInvestigation();
  const [showNewModal, setShowNewModal] = useState(false);

  const [caseName, setCaseName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const totalEvents = cases.reduce((sum, item) => sum + item.timeline.length, 0);
  const totalConflicts = cases.reduce(
    (sum, item) => sum + item.timeline.filter((ev) => ev.hasConflict).length,
    0
  );
  const totalSources = cases.reduce((sum, item) => sum + item.sources.length, 0);

  const openCaseView = (caseId: string, route: string) => {
    setActiveCaseId(caseId);
    navigate(route);
  };

  const closeNewModal = () => {
    if (generating) return;
    setShowNewModal(false);
    setGenerateError(null);
  };

  const handleGenerateDossier = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = caseName.trim();
    if (!trimmedName) return;

    setGenerating(true);
    setGenerateError(null);

    try {
      const res = await fetch(`${API_BASE}/api/dossier/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ case_name: trimmedName }),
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

      const dossier = payload as unknown as GeneratedDossierResponse;

      const slug = dossier.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const id = `${slug || 'case'}-${Date.now().toString(36)}`;

      const timelineEvents: TimelineEvent[] = (dossier.timeline ?? []).map((item, idx) => {
        const { date, year } = parseDossierDate(item.date);
        const sourceBadge = item.source?.trim() || '[1]';
        return {
          id: `${id}-ev-${idx + 1}`,
          date,
          year,
          time: item.time?.trim() || 'Time Unspecified',
          area: item.area?.trim() || dossier.location,
          title: item.event.length > 72 ? `${item.event.slice(0, 69).trim()}...` : item.event,
          description: item.event,
          sources: [sourceBadge],
          hasConflict: Boolean(item.conflict),
          conflictNote: item.conflict
            ? 'Conflicting timestamp or account reported across public sources. Open the Corkboard to inspect linked quotes.'
            : undefined,
        };
      });

      const years = timelineEvents
        .map((ev) => ev.year)
        .filter((y) => /^\d{4}$/.test(y))
        .sort();
      const span =
        years.length > 1 && years[0] !== years[years.length - 1]
          ? `${years[0]} – ${years[years.length - 1]}`
          : years[0] ?? String(new Date().getFullYear());

      const uniqueBadges = Array.from(
        new Set(timelineEvents.flatMap((ev) => ev.sources))
      ).sort();

      const conflictNodeIds = new Set<string>();
      (dossier.corkboardEdges ?? []).forEach((edge) => {
        if (edge.isConflict) {
          conflictNodeIds.add(edge.source);
          conflictNodeIds.add(edge.target);
        }
      });

      const newCase: CaseRecord = {
        id,
        code: `RT-${new Date().getFullYear()}-${String(cases.length + 1).padStart(3, '0')}`,
        title: dossier.title || trimmedName,
        subtitle: 'AI-Generated Investigation Dossier',
        victims: dossier.victims ?? [],
        accused: dossier.accused ?? [],
        location: dossier.location || 'Location pending verification',
        status: dossier.status || 'OPEN INVESTIGATION',
        span,
        lastUpdated: new Date().toISOString().slice(0, 10),
        summary: dossier.summary,
        sources: uniqueBadges.map((badge) => ({
          badge,
          title: `${dossier.title} — Reference Record ${badge}`,
          publisher: 'AI Dossier Synthesis',
          date: new Date().toISOString().slice(0, 10),
          url: `https://www.google.com/search?q=${encodeURIComponent(dossier.title)}`,
        })),
        timeline: timelineEvents,
        defaultNodes: layoutCorkboardNodes(dossier.corkboardNodes ?? [], conflictNodeIds),
        defaultEdges: mapCorkboardEdges(dossier.corkboardEdges ?? []),
      };

      addCase(newCase);
      setCaseName('');
      setShowNewModal(false);
      navigate('/timeline');
    } catch (err) {
      setGenerateError(
        err instanceof Error
          ? err.message
          : 'Unable to reach RedThread backend at http://localhost:8000.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const statButtonStyle: React.CSSProperties = {
    textAlign: 'left',
    width: '100%',
    cursor: 'pointer',
    font: 'inherit',
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <div className="page-eyebrow">Command Overview</div>
          <h1 className="page-title">Investigation Dashboard</h1>
          <p className="page-subtitle">
            Reconstruct multi-source timelines, map conflicting claims on the corkboard,
            and run pairwise Gemini cross-examination.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => navigate('/contradictions')}
          >
            <GitCompareArrows size={15} />
            <span>Open Contradiction Lab</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/search')}
          >
            <Search size={15} />
            <span>New Case Search</span>
          </button>
        </div>
      </header>

      <section className="stats-grid" aria-label="Investigation metrics">
        <button
          type="button"
          className="stat-card"
          style={statButtonStyle}
          onClick={() =>
            document.getElementById('saved-cases')?.scrollIntoView({ behavior: 'smooth' })
          }
        >
          <div className="stat-label">Saved Cases</div>
          <div className="stat-value">{cases.length}</div>
          <div className="stat-meta">Active dossiers on device</div>
        </button>

        <button
          type="button"
          className="stat-card"
          style={statButtonStyle}
          onClick={() => navigate('/timeline')}
        >
          <div className="stat-label">Timeline Events</div>
          <div className="stat-value">{totalEvents}</div>
          <div className="stat-meta">Chronologically indexed entries</div>
        </button>

        <button
          type="button"
          className="stat-card"
          style={statButtonStyle}
          onClick={() => navigate('/contradictions')}
        >
          <div className="stat-label">Timestamp Conflicts</div>
          <div className="stat-value red">{totalConflicts}</div>
          <div className="stat-meta">Flagged for cross-examination</div>
        </button>

        <button
          type="button"
          className="stat-card"
          style={statButtonStyle}
          onClick={() => navigate('/search')}
        >
          <div className="stat-label">Indexed Sources</div>
          <div className="stat-value">{totalSources}</div>
          <div className="stat-meta">Reference badges verified</div>
        </button>
      </section>

      <section id="saved-cases" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FolderOpen size={17} color="#ef4444" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: '0.02em' }}>
              Saved &amp; Recent Cases
            </h2>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowNewModal(true)}
          >
            <Plus size={14} />
            <span>New Case Dossier</span>
          </button>
        </div>

        <div className="grid-2">
          {cases.map((item) => {
            const conflicts = item.timeline.filter((ev) => ev.hasConflict).length;
            const isActive = item.id === activeCaseId;

            return (
              <article
                key={item.id}
                className={`rt-card${isActive ? ' rt-card-selected' : ''}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        color: 'var(--text-dim)',
                      }}
                    >
                      <span>{item.code}</span>
                      <span>•</span>
                      <span>{item.span}</span>
                    </div>
                    <h3
                      style={{
                        margin: '6px 0 0',
                        fontSize: 20,
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {item.title}
                    </h3>
                    <div style={{ fontSize: 12.5, color: 'var(--red-bright)', marginTop: 3, fontWeight: 600 }}>
                      {item.subtitle}
                    </div>
                  </div>

                  {conflicts > 0 && (
                    <span className="severity-badge severity-HIGH">
                      <AlertTriangle size={12} />
                      <span>{conflicts} Conflicts</span>
                    </span>
                  )}
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 13.5,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                  }}
                >
                  {item.summary}
                </p>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: 10,
                    padding: '12px 14px',
                    backgroundColor: 'var(--bg-void)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 12.5,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: 'var(--text-dim)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      Location
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                        color: 'var(--text-primary)',
                        marginTop: 3,
                        fontWeight: 500,
                      }}
                    >
                      <MapPin size={12} color="#ef4444" />
                      <span>{item.location}</span>
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: 'var(--text-dim)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      Status
                    </div>
                    <div
                      style={{
                        color: 'var(--text-primary)',
                        marginTop: 3,
                        fontWeight: 600,
                      }}
                    >
                      {item.status}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: 'var(--text-dim)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      Victims
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: 3 }}>
                      {item.victims.length > 0
                        ? `${item.victims.length} recorded`
                        : 'None listed'}
                    </div>
                  </div>
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        color: 'var(--text-dim)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      Accused / Suspects
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: 3 }}>
                      {item.accused.length > 0
                        ? item.accused[0].replace(/ \(.*\)$/, '')
                        : 'Pending'}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginTop: 'auto',
                    paddingTop: 4,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openCaseView(item.id, '/timeline')}
                    >
                      <Clock size={13} />
                      <span>Timeline</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openCaseView(item.id, '/corkboard')}
                    >
                      <Share2 size={13} />
                      <span>Corkboard</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => navigate('/search')}
                  >
                    <span>Find Sources</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {showNewModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-case-title"
          onClick={closeNewModal}
        >
          <div
            className="modal-panel"
            style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div className="page-eyebrow" style={{ marginBottom: 4 }}>
                  AI Dossier Generator
                </div>
                <h2 id="new-case-title" style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
                  Create New Case Dossier
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeNewModal}
                disabled={generating}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form className="modal-body" onSubmit={handleGenerateDossier}>
              <div className="alert-info">
                Enter just the <strong style={{ color: '#ffffff' }}>case name</strong>. RedThread
                will automatically reconstruct the victims, accused/suspects, location, status,
                chronological timeline, and conflict corkboard using Gemini.
              </div>

              <div>
                <label className="rt-label" htmlFor="case-name-input">
                  Case Name *
                </label>
                <input
                  id="case-name-input"
                  className="rt-input"
                  value={caseName}
                  onChange={(e) => setCaseName(e.target.value)}
                  placeholder="e.g., Aarushi Talwar double murder case"
                  autoFocus
                  disabled={generating}
                  required
                />
              </div>

              {generateError && (
                <div className="alert-error" role="alert">
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{generateError}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={closeNewModal}
                  disabled={generating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={generating || caseName.trim().length < 2}
                >
                  {generating ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      <span>Generating Dossier...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Generate Case Dossier</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}