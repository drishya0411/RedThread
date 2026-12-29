import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  Share2,
  Search,
  GitCompareArrows,
} from 'lucide-react';
import { useInvestigation } from '../context/InvestigationContext';

export function Sidebar() {
  const { activeCase, labSources, apiOnline } = useInvestigation();

  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <div className="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <circle cx="5" cy="6" r="2.5" stroke="#ffffff" strokeWidth="2" />
            <circle cx="19" cy="6" r="2.5" stroke="#ef4444" strokeWidth="2" />
            <circle cx="12" cy="18" r="2.5" stroke="#ef4444" strokeWidth="2" />
            <path d="M7.3 7.2L10.4 16" stroke="#ef4444" strokeWidth="1.8" />
            <path d="M16.7 7.2L13.6 16" stroke="#dc2626" strokeWidth="1.8" />
            <path d="M7.5 6H16.5" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="2 2" />
          </svg>
        </div>
        <div>
          <div className="brand-wordmark">
            <span className="brand-red">RED</span>
            <span className="brand-thread">THREAD</span>
          </div>
          <div className="brand-tagline">Timeline Reconstructor</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Workspace</div>

        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </NavLink>

        <div className="nav-sub-group" aria-label="Case views">
          <NavLink
            to="/timeline"
            className={({ isActive }) => `nav-sub-link${isActive ? ' active' : ''}`}
          >
            <Clock size={14} />
            <span>Timeline</span>
          </NavLink>
          <NavLink
            to="/corkboard"
            className={({ isActive }) => `nav-sub-link${isActive ? ' active' : ''}`}
          >
            <Share2 size={14} />
            <span>Corkboard</span>
          </NavLink>
        </div>

        <div className="nav-section-label" style={{ marginTop: 10 }}>
          Cross-Examination
        </div>

        <NavLink
          to="/search"
          className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        >
          <Search size={16} />
          <span>Case Search</span>
        </NavLink>

        <NavLink
          to="/contradictions"
          className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        >
          <GitCompareArrows size={16} />
          <span>Contradiction Lab</span>
          {labSources.length > 0 && (
            <span className="nav-badge" title={`${labSources.length} sources loaded`}>
              {labSources.length}
            </span>
          )}
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        <div className="api-status-row">
          <span
            className={`status-dot ${apiOnline ? 'online' : 'offline'}`}
            aria-hidden="true"
          />
          <span>
            {apiOnline === null
              ? 'CHECKING API...'
              : apiOnline
                ? 'API ONLINE :8000'
                : 'API OFFLINE :8000'}
          </span>
        </div>

        <div className="sidebar-case-pill">
          <div className="sidebar-case-pill-label">Active Case File</div>
          <div className="sidebar-case-pill-title" title={activeCase.title}>
            {activeCase.title}
          </div>
        </div>
      </div>
    </aside>
  );
}
