import type { Edge, Node } from '@xyflow/react';

export type Severity = 'HIGH' | 'MEDIUM' | 'LOW';

export type ArticleCategory = 'News' | 'Articles' | 'Journals' | 'Blogs';

export interface CaseSourceRef {
  badge: string;
  title: string;
  publisher: string;
  date: string;
  url: string;
}

export interface TimelineEvent {
  id: string;
  date: string;
  year: string;
  time: string;
  area: string;
  title: string;
  description: string;
  sources: string[];
  hasConflict: boolean;
  conflictNote?: string;
}

export type CorkNodeKind = 'person' | 'location' | 'event' | 'evidence' | 'note';

export interface CorkNodeData extends Record<string, unknown> {
  label: string;
  kind: CorkNodeKind;
  note: string;
  isConflict?: boolean;
  isUserCreated?: boolean;
  timestamp?: string;
}

export interface CorkEdgeData extends Record<string, unknown> {
  label?: string;
  isConflict?: boolean;
  isUserCreated?: boolean;
  userNote?: string;
  sourceA?: string;
  quoteA?: string;
  sourceUrlA?: string;
  sourceB?: string;
  quoteB?: string;
  sourceUrlB?: string;
  reason?: string;
  severity?: Severity;
  contradictionPct?: number;
}

export type CorkNode = Node<CorkNodeData, 'evidenceNode'>;
export type CorkEdge = Edge<CorkEdgeData>;

export type DossierStatus =
  | 'OPEN INVESTIGATION'
  | 'SOLVED'
  | 'UNSOLVED'
  | 'CONVICTED'
  | 'ACQUITTED'
  | 'UNDER TRIAL';

export interface GeneratedDossierTimelineItem {
  date: string;
  time?: string | null;
  area: string;
  event: string;
  source: string;
  conflict: boolean;
}

export interface GeneratedDossierNode {
  id: string;
  type: CorkNodeKind;
  label: string;
  note: string;
}

export interface GeneratedDossierEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  isConflict: boolean;
  sourceA?: string | null;
  quoteA?: string | null;
  sourceB?: string | null;
  quoteB?: string | null;
  reason?: string | null;
  severity?: Severity | null;
  contradictionPct?: number | null;
}

export interface GeneratedDossierResponse {
  title: string;
  victims: string[];
  accused: string[];
  location: string;
  status: DossierStatus;
  summary: string;
  timeline: GeneratedDossierTimelineItem[];
  corkboardNodes: GeneratedDossierNode[];
  corkboardEdges: GeneratedDossierEdge[];
}

export interface CaseRecord {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  victims: string[];
  accused: string[];
  location: string;
  status: string;
  span: string;
  lastUpdated: string;
  summary: string;
  sources: CaseSourceRef[];
  timeline: TimelineEvent[];
  defaultNodes: CorkNode[];
  defaultEdges: CorkEdge[];
}

export interface SearchArticle {
  id: string;
  caseId: string;
  category: ArticleCategory;
  title: string;
  snippet: string;
  publisher: string;
  date: string;
  url: string;
}

export interface SourceItem {
  id: string;
  label: string;
  title: string;
  snippet: string;
  url: string;
}

export interface ConflictDetail {
  topic: string;
  quote_a: string;
  quote_b: string;
  reason: string;
}

export interface AgreementDetail {
  topic: string;
  summary: string;
}

export interface PairAnalysisResult {
  pair_id: string;
  source_a: SourceItem;
  source_b: SourceItem;
  total_shared_claims: number;
  conflicting_claims: number;
  contradiction_pct: number;
  severity: Severity;
  summary: string;
  conflicts: ConflictDetail[];
  agreements: AgreementDetail[];
}

export interface AnalyzeResponse {
  model: string;
  pairs_analyzed: number;
  results: PairAnalysisResult[];
}
