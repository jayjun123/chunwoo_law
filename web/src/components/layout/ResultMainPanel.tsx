import { AlertTriangle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LoadingState } from "@/components/states/LoadingState";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { ResultCard } from "@/components/results/ResultCard";
import type {
  LawSearchResult,
  SearchMeta,
  SearchStatus,
  StructuredQuerySummary,
} from "@/types/search";

export interface ResultMainPanelProps {
  userQuestion: string;
  status: SearchStatus;
  errorMessage?: string;
  summary?: StructuredQuerySummary;
  results: LawSearchResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  searchMeta?: SearchMeta;
  highlightCandidates: string[];
  highlightSelected: string[];
  onToggleHighlight: (term: string) => void;
  onResetHighlight: () => void;
}

export function ResultMainPanel({
  userQuestion,
  status,
  errorMessage,
  summary,
  results,
  selectedId,
  onSelect,
  searchMeta,
  highlightCandidates,
  highlightSelected,
  onToggleHighlight,
  onResetHighlight,
}: ResultMainPanelProps) {
  if (status === "loading") {
    return <LoadingState />;
  }

  if (status === "error") {
    return <ErrorState message={errorMessage} />;
  }

  if (status === "idle") {
    return (
      <EmptyState
        variant="idle"
        title="검색어를 입력해 주세요"
        description="국가법령정보 등 공식 소스에서 조회·발췌할 수 있는 형태로 질문을 구조화합니다."
      />
    );
  }

  if (status === "success" || status === "empty") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="trust" className="font-normal">
            공식 데이터 기반
          </Badge>
          <Badge variant="outline" className="font-normal">
            검색 결과 정리 화면
          </Badge>
          <span className="text-xs text-slate-600 dark:text-slate-400">
            AI 답변 아님 · 근거 탐색 보조
          </span>
          {searchMeta?.preprocessSource === "gemini" ? (
            <Badge variant="accent" className="font-normal">
              질의 구조화: LLM
            </Badge>
          ) : searchMeta?.preprocessSource === "mock" ? (
            <Badge variant="outline" className="font-normal">
              질의 구조화: 규칙 기반
            </Badge>
          ) : null}
          {searchMeta?.preprocessError ? (
            <span
              className="text-xs text-amber-700 dark:text-amber-300"
              title={searchMeta.preprocessError}
            >
              구조화 폴백됨
            </span>
          ) : null}
          {searchMeta?.lawListSource === "national_law_api" ? (
            <Badge variant="accent" className="font-normal">
              법령 목록: 국가법령 오픈API
            </Badge>
          ) : null}
          {searchMeta?.lawApiError ? (
            <span
              className="text-xs text-amber-700 dark:text-amber-300"
              title={searchMeta.lawApiError}
            >
              목록 API 폴백
            </span>
          ) : null}
        </div>

        {searchMeta?.hintForUser ? (
          <div
            className="flex gap-2 rounded-lg border border-amber-600/50 bg-amber-950/40 px-3 py-2.5 text-[12px] leading-relaxed text-amber-100 shadow-soft dark:border-amber-500/40 dark:bg-amber-950/60"
            role="status"
          >
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-amber-400"
              aria-hidden
            />
            <p>{searchMeta.hintForUser}</p>
          </div>
        ) : null}

        <Card className="shadow-soft">
          <CardContent className="space-y-3 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                검색 질의 요약
              </p>
              <p className="mt-1 text-sm font-medium text-primary dark:text-slate-100">
                {userQuestion || "—"}
              </p>
            </div>
            {summary ? (
              <div className="space-y-2 border-t border-borderline pt-3 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  정규화된 표현
                </p>
                <p className="text-sm leading-relaxed text-secondary dark:text-slate-300">
                  {summary.normalizedQuery}
                </p>
                {summary.domainLabel ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    도메인 분류:{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {summary.domainLabel}
                    </span>
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  <div className="min-w-[120px] flex-1 rounded-md border border-borderline bg-slate-50 px-2 py-2 dark:border-slate-700 dark:bg-slate-900/80">
                    <p className="text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-400">
                      법령명 검색어
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                      {summary.titleTerms.join(", ")}
                    </p>
                  </div>
                  <div className="min-w-[120px] flex-1 rounded-md border border-borderline bg-slate-50 px-2 py-2 dark:border-slate-700 dark:bg-slate-900/80">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-400">
                        본문 검색어
                      </p>
                      {highlightCandidates.length ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[10px]"
                          onClick={onResetHighlight}
                          title="하이라이트 선택을 기본값으로 되돌리기"
                        >
                          초기화
                        </Button>
                      ) : null}
                    </div>
                    {highlightCandidates.length ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {highlightCandidates.map((t) => {
                          const on = highlightSelected.includes(t);
                          return (
                            <button
                              key={t}
                              type="button"
                              className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                                on
                                  ? "border-accent bg-blue-50 text-accent dark:border-blue-600 dark:bg-blue-950 dark:text-blue-300"
                                  : "border-borderline bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                              }`}
                              onClick={() => onToggleHighlight(t)}
                              title={on ? "하이라이트 해제" : "하이라이트 선택"}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                        {summary.bodyTerms.join(", ") || "—"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {status === "empty" || results.length === 0 ? (
          <EmptyState
            variant="no-results"
            title="조건에 맞는 공식 근거가 없습니다"
            description={
              searchMeta?.hintForUser
                ? "위 노란색 안내와 검색 요약을 확인한 뒤, 필터·검색 방식을 조정해 보세요."
                : "필터를 넓히거나 검색 방식을 바꿔 다시 시도해 보세요. 추정으로 법령을 채우지 않습니다."
            }
          />
        ) : (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-primary dark:text-slate-100">
              관련 법령 · 조문 후보
            </h2>
            <ul className="space-y-3">
              {results.map((r) => (
                <li key={r.id}>
                  <ResultCard
                    item={r}
                    selected={selectedId === r.id}
                    onSelect={() => onSelect(r.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return null;
}
