import type {
  LawSearchResult,
  LawTypeFilter,
  SearchMeta,
  SearchModeUI,
  StructuredQuerySummary,
} from "@/types/search";

export interface SearchApiResult {
  summary: StructuredQuerySummary;
  results: LawSearchResult[];
  meta?: SearchMeta;
}

export interface LawDetailApiResult {
  ok: boolean;
  lawId: string;
  lawName?: string;
  contentText: string;
  articles: Array<{
    key?: string;
    label: string;
    title?: string;
    body: string;
  }>;
  error?: string;
}

function apiUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  if (raw) return `${raw.replace(/\/$/, "")}/api/search`;
  return "/api/search";
}

function lawDetailUrl(lawId: string): string {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  if (raw) return `${raw.replace(/\/$/, "")}/api/law/${encodeURIComponent(lawId)}`;
  return `/api/law/${encodeURIComponent(lawId)}`;
}

/** 백엔드 검색 API (프록시 또는 절대 URL). 실패 시 에러 throw */
export async function runSearchApi(
  query: string,
  mode: SearchModeUI,
  filters: LawTypeFilter[],
): Promise<SearchApiResult> {
  const res = await fetch(apiUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, mode, filters }),
  });

  const payload: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const msg =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof (payload as { error: unknown }).error === "string"
        ? (payload as { error: string }).error
        : `요청 실패 (${res.status})`;
    throw new Error(msg);
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    !("summary" in payload) ||
    !("results" in payload)
  ) {
    throw new Error("invalid_response_shape");
  }

  const { summary, results, meta } = payload as SearchApiResult;
  return {
    summary,
    results,
    meta,
  };
}

export async function fetchLawDetailApi(lawId: string): Promise<LawDetailApiResult> {
  const res = await fetch(lawDetailUrl(lawId), {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      payload &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof (payload as { error: unknown }).error === "string"
        ? (payload as { error: string }).error
        : `요청 실패 (${res.status})`;
    throw new Error(msg);
  }
  if (!payload || typeof payload !== "object" || !("ok" in payload)) {
    throw new Error("invalid_detail_response_shape");
  }
  return payload as LawDetailApiResult;
}
