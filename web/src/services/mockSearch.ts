import { buildMockSummary, MOCK_RESULTS } from "@/data/mockResults";
import type {
  LawSearchResult,
  LawTypeFilter,
  SearchModeUI,
  StructuredQuerySummary,
} from "@/types/search";

export interface MockSearchResponse {
  summary: StructuredQuerySummary;
  results: LawSearchResult[];
}

/** 실제 환경에서는 API 호출로 교체 */
export async function runMockSearch(
  query: string,
  _mode: SearchModeUI,
  filters: LawTypeFilter[],
): Promise<MockSearchResponse> {
  await new Promise((r) => setTimeout(r, 850));
  const q = query.trim();
  if (!q) {
    return { summary: buildMockSummary(""), results: [] };
  }

  let list = [...MOCK_RESULTS];
  if (filters.length > 0) {
    list = list.filter((x) =>
      filters.includes(x.lawType as LawTypeFilter),
    );
  }

  return {
    summary: buildMockSummary(q),
    results: list,
  };
}
