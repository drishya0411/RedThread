import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ExternalLink,
  ArrowRight,
  Calendar,
  Newspaper,
  X,
} from 'lucide-react';
import { SEARCH_CATALOG } from '../data/sampleData';
import { useInvestigation } from '../context/InvestigationContext';
import type { ArticleCategory } from '../types/investigation';

const CATEGORIES: Array<'All' | ArticleCategory> = [
  'All',
  'News',
  'Articles',
  'Journals',
  'Blogs',
];

export function CaseSearchPage() {
  const navigate = useNavigate();
  const { sendArticlesToLab } = useInvestigation();
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | ArticleCategory>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SEARCH_CATALOG.filter((article) => {
      if (activeCategory !== 'All' && article.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.snippet.toLowerCase().includes(q) ||
        article.publisher.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q) ||
        article.date.includes(q)
      );
    });
  }, [activeCategory, query]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendToLab = () => {
    const selectedArticles = SEARCH_CATALOG.filter((article) =>
      selectedIds.includes(article.id)
    );
    if (selectedArticles.length < 2) return;
    sendArticlesToLab(selectedArticles);
    navigate('/contradictions');
  };

  return (
    <div className="page-container">
      <header
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          paddingTop: 10,
          paddingBottom: 28,
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: 24,
        }}
      >
        <div className="page-eyebrow">Source Discovery</div>
        <h1 className="page-title" style={{ fontSize: 30 }}>
          Case <span style={{ color: 'var(--red-bright)' }}>Search</span>
        </h1>
        <p className="page-subtitle" style={{ marginTop: 8 }}>
          Select 2 or more sources to send their snippets directly into the Contradiction
          Lab for pairwise AI cross-examination.
        </p>

        {/* Google-style prominent search bar */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 720,
            marginTop: 22,
          }}
        >
          <Search
            size={18}
            color="#a1a1aa"
            style={{
              position: 'absolute',
              left: 16,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="rt-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Koodathayi, Roy Thomas, cyanide autopsy, witness statements..."
            style={{
              padding: '14px 44px 14px 46px',
              fontSize: 15,
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                padding: 4,
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="pill-row" style={{ marginTop: 16, justifyContent: 'center' }}>
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`pill${activeCategory === category ? ' active' : ''}`}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          fontSize: 12.5,
          color: 'var(--text-secondary)',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <span>
          Showing <strong style={{ color: 'var(--text-primary)' }}>{filteredArticles.length}</strong>{' '}
          source record(s)
          {activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
          {selectedIds.length} selected {selectedIds.length < 2 ? '(select at least 2)' : '• ready'}
        </span>
      </div>

      {/* 3-Column Grid */}
      {filteredArticles.length === 0 ? (
        <div className="rt-card-static" style={{ textAlign: 'center', padding: 48 }}>
          <Search size={26} color="#71717a" />
          <div style={{ marginTop: 12, fontWeight: 700, fontSize: 16 }}>
            No sources matched your search
          </div>
          <div style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 13 }}>
            Clear the search bar or switch filter pills to inspect available records.
          </div>
        </div>
      ) : (
        <div className="grid-3">
          {filteredArticles.map((article) => {
            const isSelected = selectedIds.includes(article.id);
            return (
              <article
                key={article.id}
                className={`rt-card${isSelected ? ' rt-card-selected' : ''}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  cursor: 'pointer',
                }}
                onClick={() => toggleSelect(article.id)}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <label
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      className="rt-checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(article.id)}
                      aria-label={`Select ${article.title}`}
                    />
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: isSelected ? 'var(--red-bright)' : 'var(--text-dim)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      {isSelected ? 'Selected' : 'Select'}
                    </span>
                  </label>

                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10.5,
                      padding: '2px 7px',
                      backgroundColor: 'var(--bg-void)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {article.category}
                  </span>
                </div>

                <h3
                  style={{
                    margin: 0,
                    fontSize: 16,
                    fontWeight: 700,
                    lineHeight: 1.35,
                    color: 'var(--text-primary)',
                  }}
                >
                  {article.title}
                </h3>

                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                    display: '-webkit-box',
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {article.snippet}
                </p>

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: 11.5,
                      color: 'var(--text-dim)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Newspaper size={12} />
                      <span>{article.publisher}</span>
                    </span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <Calendar size={11} />
                      <span>{article.date}</span>
                    </span>
                  </div>

                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="btn btn-ghost btn-sm"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <span>Open Original Article</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sticky Action Bar when 2+ cards selected */}
      {selectedIds.length >= 2 && (
        <div className="sticky-action-bar" role="region" aria-label="Selected sources action bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                padding: '4px 10px',
                backgroundColor: 'var(--red-accent)',
                color: '#ffffff',
                fontWeight: 700,
              }}
            >
              {selectedIds.length} SELECTED
            </span>
            <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Ready to run pairwise cross-examination across{' '}
              <strong style={{ color: '#ffffff' }}>
                {(selectedIds.length * (selectedIds.length - 1)) / 2}
              </strong>{' '}
              pair(s).
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSendToLab}>
              <span>Send Selected Sources ({selectedIds.length}) → Contradiction Lab</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
