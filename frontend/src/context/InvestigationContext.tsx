import React, { createContext, useContext, useEffect, useState } from 'react';
import { SAMPLE_CASES, indexToSourceLabel } from '../data/sampleData';
import type {
  CaseRecord,
  PairAnalysisResult,
  SearchArticle,
  SourceItem,
} from '../types/investigation';

interface InvestigationContextValue {
  cases: CaseRecord[];
  activeCaseId: string;
  activeCase: CaseRecord;
  setActiveCaseId: (id: string) => void;
  addCase: (newCase: CaseRecord) => void;
  labSources: SourceItem[];
  setLabSources: React.Dispatch<React.SetStateAction<SourceItem[]>>;
  sendArticlesToLab: (articles: SearchArticle[]) => void;
  pendingLabPair: PairAnalysisResult | null;
  openComparisonInLab: (pair: PairAnalysisResult) => void;
  clearPendingLabPair: () => void;
  deviceId: string;
  apiOnline: boolean | null;
}

const InvestigationContext = createContext<InvestigationContextValue | null>(null);

const DEVICE_ID_KEY = 'redthread_device_id';
const LAB_SOURCES_KEY = 'redthread_lab_sources';
const CUSTOM_CASES_KEY = 'redthread_custom_cases';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'local-dev';
  }
}

export function InvestigationProvider({ children }: { children: React.ReactNode }) {
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());

  const [cases, setCases] = useState<CaseRecord[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_CASES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CaseRecord[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return [...SAMPLE_CASES, ...parsed];
        }
      }
    } catch {
      // ignore invalid storage
    }
    return SAMPLE_CASES;
  });

  const [activeCaseId, setActiveCaseId] = useState<string>(SAMPLE_CASES[0].id);

  const [labSources, setLabSources] = useState<SourceItem[]>(() => {
    try {
      const raw = sessionStorage.getItem(LAB_SOURCES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SourceItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [pendingLabPair, setPendingLabPair] = useState<PairAnalysisResult | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(LAB_SOURCES_KEY, JSON.stringify(labSources));
    } catch {
      // ignore
    }
  }, [labSources]);

  useEffect(() => {
    let cancelled = false;

    const checkHealth = async () => {
      try {
        const res = await fetch('http://localhost:8000/health', {
          method: 'GET',
        });
        if (!cancelled) setApiOnline(res.ok);
      } catch {
        if (!cancelled) setApiOnline(false);
      }
    };

    checkHealth();
    const timer = window.setInterval(checkHealth, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const addCase = (newCase: CaseRecord) => {
    setCases((prev) => {
      const updated = [...prev, newCase];
      const customOnly = updated.filter(
        (item) => !SAMPLE_CASES.some((sample) => sample.id === item.id)
      );
      try {
        localStorage.setItem(CUSTOM_CASES_KEY, JSON.stringify(customOnly));
      } catch {
        // ignore
      }
      return updated;
    });
    setActiveCaseId(newCase.id);
  };

  const sendArticlesToLab = (articles: SearchArticle[]) => {
    const mapped: SourceItem[] = articles.map((article, idx) => ({
      id: article.id,
      label: indexToSourceLabel(idx),
      title: article.title,
      snippet: article.snippet,
      url: article.url,
    }));
    setPendingLabPair(null);
    setLabSources(mapped);
  };

  const openComparisonInLab = (pair: PairAnalysisResult) => {
    setLabSources([pair.source_a, pair.source_b]);
    setPendingLabPair(pair);
  };

  const clearPendingLabPair = () => {
    setPendingLabPair(null);
  };

  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];

  return (
    <InvestigationContext.Provider
      value={{
        cases,
        activeCaseId,
        activeCase,
        setActiveCaseId,
        addCase,
        labSources,
        setLabSources,
        sendArticlesToLab,
        pendingLabPair,
        openComparisonInLab,
        clearPendingLabPair,
        deviceId,
        apiOnline,
      }}
    >
      {children}
    </InvestigationContext.Provider>
  );
}

export function useInvestigation() {
  const ctx = useContext(InvestigationContext);
  if (!ctx) {
    throw new Error('useInvestigation must be used inside InvestigationProvider');
  }
  return ctx;
}
