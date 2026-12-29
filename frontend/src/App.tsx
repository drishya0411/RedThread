import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { InvestigationProvider } from './context/InvestigationContext';
import { Sidebar } from './components/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { TimelinePage } from './pages/TimelinePage';
import { CorkboardPage } from './pages/CorkboardPage';
import { CaseSearchPage } from './pages/CaseSearchPage';
import { ContradictionLabPage } from './pages/ContradictionLabPage';

export function App() {
  return (
    <InvestigationProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Sidebar />
          <main className="main-viewport">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/timeline" element={<TimelinePage />} />
              <Route path="/corkboard" element={<CorkboardPage />} />
              <Route path="/search" element={<CaseSearchPage />} />
              <Route path="/contradictions" element={<ContradictionLabPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </InvestigationProvider>
  );
}

export default App;
