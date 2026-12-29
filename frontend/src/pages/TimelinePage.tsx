import { useMemo, useState } from 'react';
import {
  Search,
  AlertTriangle,
  MapPin,
  Clock,
  ExternalLink,
  Share2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useInvestigation } from '../context/InvestigationContext';

export function TimelinePage() {
  const navigate = useNavigate();
  const { cases, activeCase, setActiveCaseId } = useInvestigation();
  const [query, setQuery] = useState('');
  const [onlyConflicts, setOnlyConflicts] = useState(false);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeCase.timeline.filter((ev) => {
      if (onlyConflicts && !ev.hasConflict) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.area.toLowerCase().includes(q) ||
        ev.date.toLowerCase().includes(q) ||
        ev.year.toLowerCase().includes(q) ||
        ev.time.toLowerCase().includes(q) ||
        (ev.conflictNote ?? '').toLowerCase().includes(q) ||
        ev.sources.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [activeCase.timeline, onlyConflicts, query]);

  const conflictCount = activeCase.timeline.filter((ev) => ev.hasConflict).length;

  const sourceMap = useMemo(() => {
    const map = new Map<string, (typeof activeCase.sources)[number]>();
    activeCase.sources.forEach((s) => map.set(s.badge, s));
    return map;
  }, [activeCase.sources]);

  return (
    <div className="page-container">
      {/* Top Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 24,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 320px' }}>
          <Search
            size={16}
            color="#a1a1aa"
            style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="rt-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search timeline events, dates, areas, timestamps, or [source] badges..."
            style={{ paddingLeft: 40 }}
          />
        </div>

        {cases.length > 1 && (
          <select
            className="rt-select"
            style={{ width: 'auto', minWidth: 220 }}
            value={activeCase.id}
            onChange={(e) => setActiveCaseId(e.target.value)}
            aria-label="Select active case"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}

        <div className="pill-row">
          <button
            type="button"
            className={`pill${!onlyConflicts ? ' active' : ''}`}
            onClick={() => setOnlyConflicts(false)}
          >
            All Events ({activeCase.timeline.length})
          </button>
          <button
            type="button"
            className={`pill${onlyConflicts ? ' active' : ''}`}
            onClick={() => setOnlyConflicts(true)}
          >
            Conflicts Only ({conflictCount})
          </button>
        </div>
      </div>

      {/* Case Header Card */}
      <section
        className="rt-card-static"
        style={{
          borderTop: '2px solid var(--red-accent)',
          marginBottom: 28,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 18,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="page-eyebrow">
              {activeCase.code} • Chronological Reconstruction
            </div>
            <h1 className="page-title" style={{ fontSize: 26 }}>
              {activeCase.title}
            </h1>
            <p className="page-subtitle" style={{ marginTop: 6 }}>
              {activeCase.summary}
            </p>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => navigate('/corkboard')}
          >
            <Share2 size={15} />
            <span>Open Corkboard</span>
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: 14,
            paddingTop: 16,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div className="rt-label">Victim(s)</div>
            <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.55 }}>
              {activeCase.victims.length > 0 ? (
                activeCase.victims.map((v) => <div key={v}>{v}</div>)
              ) : (
                <span style={{ color: 'var(--text-dim)' }}>Not specified</span>
              )}
            </div>
          </div>

          <div>
            <div className="rt-label">Accused / Suspect(s)</div>
            <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.55 }}>
              {activeCase.accused.length > 0 ? (
                activeCase.accused.map((a) => <div key={a}>{a}</div>)
              ) : (
                <span style={{ color: 'var(--text-dim)' }}>Not specified</span>
              )}
            </div>
          </div>

          <div>
            <div className="rt-label">Location</div>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 6,
                fontSize: 13,
                color: 'var(--text-primary)',
                lineHeight: 1.5,
              }}
            >
              <MapPin size={14} color="#ef4444" style={{ marginTop: 2, flexShrink: 0 }} />
              <span>{activeCase.location}</span>
            </div>
          </div>

          <div>
            <div className="rt-label">Status</div>
            <div
              style={{
                fontSize: 12.5,
                fontFamily: 'var(--font-mono)',
                fontWeight: 600,
                color: 'var(--text-primary)',
                padding: '6px 10px',
                backgroundColor: 'var(--bg-void)',
                border: '1px solid var(--border-subtle)',
                display: 'inline-block',
              }}
            >
              {activeCase.status}
            </div>
            {conflictCount > 0 && (
              <div
                style={{
                  marginTop: 8,
                  fontSize: 12,
                  color: 'var(--red-bright)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <AlertTriangle size={13} />
                <span>{conflictCount} disputed timestamp(s) highlighted</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Vertical Chronological Timeline */}
      {filteredEvents.length === 0 ? (
        <div className="rt-card-static" style={{ textAlign: 'center', padding: 48 }}>
          <Clock size={26} color="#71717a" />
          <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16 }}>
            No matching timeline events
          </div>
          <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 13 }}>
            {activeCase.timeline.length === 0
              ? 'This case does not have indexed timeline entries yet.'
              : 'Try adjusting your search query or disabling the Conflicts Only filter.'}
          </div>
        </div>
      ) : (
        <div className="timeline-wrapper">
          {filteredEvents.map((ev) => (
            <article key={ev.id} className="timeline-item">
              <div
                className={`timeline-node${ev.hasConflict ? ' conflict' : ''}`}
                aria-hidden="true"
              />
              <div className={`timeline-card${ev.hasConflict ? ' conflict' : ''}`}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                    }}
                  >
                    <span
                      style={{
                        padding: '3px 8px',
                        backgroundColor: 'var(--bg-void)',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                      }}
                    >
                      {ev.date}, {ev.year}
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '3px 8px',
                        backgroundColor: ev.hasConflict
                          ? 'rgba(220, 38, 38, 0.22)'
                          : 'var(--bg-elevated)',
                        border: `1px solid ${ev.hasConflict ? '#dc2626' : '#27272a'}`,
                        color: ev.hasConflict ? '#fca5a5' : '#a1a1aa',
                        fontWeight: ev.hasConflict ? 700 : 500,
                      }}
                    >
                      <Clock size={12} />
                      <span>{ev.time}</span>
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <MapPin size={12} />
                      <span>{ev.area}</span>
                    </span>
                  </div>

                  {ev.hasConflict && (
                    <span className="severity-badge severity-HIGH">
                      <AlertTriangle size={11} />
                      <span>Conflicting Timestamp</span>
                    </span>
                  )}
                </div>

                <h3
                  style={{
                    margin: '12px 0 8px',
                    fontSize: 18,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  {ev.title}
                </h3>

                <p
                  style={{
                    margin: 0,
                    fontSize: 14,
                    lineHeight: 1.6,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {ev.description}
                </p>

                {ev.hasConflict && ev.conflictNote && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '10px 12px',
                      backgroundColor: 'rgba(127, 29, 29, 0.28)',
                      borderLeft: '2px solid var(--red-bright)',
                      fontSize: 12.5,
                      color: 'var(--red-soft)',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong style={{ color: '#ffffff' }}>Discrepancy: </strong>
                    {ev.conflictNote}
                  </div>
                )}

                <div
                  style={{
                    marginTop: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10.5,
                      color: 'var(--text-dim)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                    }}
                  >
                    Sources:
                  </span>
                  {ev.sources.map((badge) => {
                    const ref = sourceMap.get(badge);
                    return ref ? (
                      <a
                        key={badge}
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`source-tag${ev.hasConflict ? ' conflict' : ''}`}
                        title={`${ref.title} — ${ref.publisher} (${ref.date})`}
                      >
                        {badge}
                      </a>
                    ) : (
                      <span
                        key={badge}
                        className={`source-tag${ev.hasConflict ? ' conflict' : ''}`}
                      >
                        {badge}
                      </span>
                    );
                  })}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Source Reference Legend */}
      {activeCase.sources.length > 0 && (
        <section style={{ marginTop: 36 }}>
          <div className="rt-label" style={{ marginBottom: 12 }}>
            Source Reference Key
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            {activeCase.sources.map((src) => (
              <a
                key={src.badge}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rt-card"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: 14,
                }}
              >
                <div style={{ display: 'flex', gap: 10, minWidth: 0 }}>
                  <span className="source-tag" style={{ flexShrink: 0, alignSelf: 'flex-start' }}>
                    {src.badge}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                        color: 'var(--text-primary)',
                        lineHeight: 1.4,
                      }}
                    >
                      {src.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 3 }}>
                      {src.publisher} • {src.date}
                    </div>
                  </div>
                </div>
                <ExternalLink size={14} color="#a1a1aa" style={{ flexShrink: 0, marginTop: 2 }} />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
