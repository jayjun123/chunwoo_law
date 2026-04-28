import { useCallback, useMemo, useState } from "react";

import { AppHeader } from "@/components/layout/AppHeader";
import { FooterDisclaimer } from "@/components/layout/FooterDisclaimer";
import { ResultMainPanel } from "@/components/layout/ResultMainPanel";
import { SearchPanel } from "@/components/layout/SearchPanel";
import { ResultDetailPanel } from "@/components/results/ResultDetailPanel";
import { useRecentQueries } from "@/hooks/useRecentQueries";
import { runSearchApi } from "@/services/searchApi";
import type {
  LawSearchResult,
  LawTypeFilter,
  SearchMeta,
  SearchModeUI,
  SearchStatus,
  StructuredQuerySummary,
} from "@/types/search";

export default function App() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<SearchModeUI>("both");
  const [filters, setFilters] = useState<LawTypeFilter[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [userQuestion, setUserQuestion] = useState("");
  const [summary, setSummary] = useState<StructuredQuerySummary | undefined>();
  const [results, setResults] = useState<LawSearchResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchMeta, setSearchMeta] = useState<SearchMeta | undefined>();
  const [highlightDisabled, setHighlightDisabled] = useState<string[]>([]);

  const { recent, push } = useRecentQueries();

  const selected = useMemo(
    () => results.find((r) => r.id === selectedId) ?? null,
    [results, selectedId],
  );

  const highlightCandidates = useMemo(() => {
    // 원문에서 “딱 필요한 정보”를 강조하려면 본문 검색어를 우선 적용
    const stop = new Set([
      "기준",
      "규정",
      "요건",
      "방법",
      "대상",
      "적용",
      "관련",
      "등",
      "및",
      "수",
      "때",
      "경우",
      "설치",
      "표시",
    ]);
    const terms = (summary?.bodyTerms ?? [])
      .map((t) => t.trim())
      .filter(Boolean)
      .filter((t) => t.length >= 2)
      .filter((t) => !stop.has(t))
      .slice(0, 24);
    return Array.from(new Set(terms));
  }, [summary?.bodyTerms]);

  const effectiveHighlightTerms = useMemo(() => {
    if (!highlightCandidates.length) return [];
    if (!highlightDisabled.length) return highlightCandidates;
    const off = new Set(highlightDisabled.map((x) => x.trim()).filter(Boolean));
    return highlightCandidates.filter((t) => !off.has(t));
  }, [highlightCandidates, highlightDisabled]);

  const toggleHighlightTerm = useCallback((term: string) => {
    const t = term.trim();
    if (!t) return;
    setHighlightDisabled((prev) => {
      const set = new Set(prev);
      if (set.has(t)) set.delete(t); // 다시 켜기
      else set.add(t); // 끄기
      return Array.from(set);
    });
  }, []);

  const resetHighlightsToDefault = useCallback(() => {
    setHighlightDisabled([]);
  }, []);

  const toggleFilter = useCallback((f: LawTypeFilter) => {
    setFilters((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f],
    );
  }, []);

  const runSearch = useCallback(async () => {
    const q = query.trim();
    if (!q) {
      setStatus("idle");
      setSummary(undefined);
      setResults([]);
      setSelectedId(null);
      setUserQuestion("");
      setErrorMessage(undefined);
      setSearchMeta(undefined);
      return;
    }

    setStatus("loading");
    setErrorMessage(undefined);
    setSearchMeta(undefined);

    try {
      const { summary: s, results: list, meta } = await runSearchApi(
        q,
        mode,
        filters,
      );
      setUserQuestion(q);
      setSummary(s);
      setResults(list);
      setSelectedId(list[0]?.id ?? null);
      setSearchMeta(meta);
      setStatus(list.length === 0 ? "empty" : "success");
      // 새 검색이면 하이라이트 선택 초기화(기본: 후보 전체)
      setHighlightDisabled([]);
      // 검색이 안 된(0건) 질의는 최근 검색어에 넣지 않음
      if (list.length > 0) push(q);
    } catch (e) {
      setStatus("error");
      setErrorMessage(
        e instanceof Error ? e.message : "알 수 없는 오류가 발생했습니다.",
      );
      setResults([]);
      setSelectedId(null);
      setSearchMeta(undefined);
    }
  }, [query, mode, filters, push]);

  const onPickRecent = useCallback((q: string) => {
    setQuery(q);
  }, []);

  return (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-[var(--bg-page)]">
      <AppHeader />

      <main className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col px-4 py-3 lg:min-h-0 lg:px-6 lg:py-4">
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[280px_minmax(0,1fr)_minmax(260px,380px)] lg:gap-5 lg:overflow-hidden">
          <aside className="order-1 min-h-0 lg:h-full lg:overflow-y-auto lg:pr-1 scrollbar-hidden">
            <div className="mx-auto w-full max-w-[520px] lg:max-w-none">
              <SearchPanel
                query={query}
                onQueryChange={setQuery}
                onSubmit={runSearch}
                mode={mode}
                onModeChange={setMode}
                filters={filters}
                onToggleFilter={toggleFilter}
                recent={recent}
                onPickRecent={onPickRecent}
                disabled={status === "loading"}
              />
            </div>
          </aside>

          <section className="order-2 min-h-0 min-w-0 lg:order-none lg:h-full lg:overflow-y-auto lg:overflow-x-hidden scrollbar-hidden">
            <ResultMainPanel
              userQuestion={userQuestion}
              status={status}
              errorMessage={errorMessage}
              summary={summary}
              results={results}
              selectedId={selectedId}
              onSelect={setSelectedId}
              searchMeta={searchMeta}
              highlightCandidates={highlightCandidates}
              highlightSelected={effectiveHighlightTerms}
              onToggleHighlight={toggleHighlightTerm}
              onResetHighlight={resetHighlightsToDefault}
            />
          </section>

          <aside className="order-3 flex min-h-0 min-w-0 flex-col lg:order-none lg:h-full lg:overflow-hidden">
            <ResultDetailPanel
              item={selected}
              highlightTerms={effectiveHighlightTerms}
              articleTargets={summary?.articleTargets ?? []}
            />
          </aside>
        </div>
      </main>

      <div className="pointer-events-none fixed bottom-3 right-4 z-50 select-none">
        <p className="text-xs font-semibold tracking-[0.18em] text-slate-600 dark:text-slate-400">
          천 우 건 업 주 식 회 사
        </p>
      </div>

      <FooterDisclaimer />
    </div>
  );
}
