/** UI 검색 모드 — 백엔드 `search_mode`와 매핑 */
export type SearchModeUI = "law_title" | "law_body" | "both";

export type LawTypeFilter = "법률" | "시행령" | "시행규칙" | "고시" | "별표";

export type LawTypeLabel = LawSearchResult["lawType"];

/** 구조화 질의 요약 — 전처리 API 연동 시 채움 */
export interface StructuredQuerySummary {
  normalizedQuery: string;
  titleTerms: string[];
  bodyTerms: string[];
  domainLabel?: string;
  /** 사용자가 특정 조문을 지목한 경우. 예: ["제18조의2"] */
  articleTargets?: string[];
}

export interface LawSearchResult {
  id: string;
  lawTitle: string;
  articleRef: string;
  lawType: "법률" | "시행령" | "시행규칙" | "고시" | "별표";
  /** 0–100 */
  relevance: number;
  searchHitType: "law_title" | "law_body";
  excerpt: string;
  officialUrl: string;
  fullText: string;
  meta: {
    agency: string;
    effectiveDate?: string;
    promulgationDate?: string;
  };
}

export type SearchStatus = "idle" | "loading" | "success" | "empty" | "error";

/** /api/search 응답의 meta */
export interface SearchMeta {
  preprocessSource: "gemini" | "mock";
  preprocessError?: string;
  lawListSource?: "national_law_api" | "mock";
  lawApiError?: string;
  /** 빈 결과·목업·OC 등 사용자에게 보여 줄 안내 문구 */
  hintForUser?: string;
}

export interface SearchSessionState {
  query: string;
  mode: SearchModeUI;
  filters: LawTypeFilter[];
  status: SearchStatus;
  errorMessage?: string;
  summary?: StructuredQuerySummary;
  results: LawSearchResult[];
  selectedId: string | null;
}
