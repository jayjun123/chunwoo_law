import { Info, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import type { LawTypeFilter, SearchModeUI } from "@/types/search";

const SUGGESTED = [
  "유리 공사 시 안전관리자 배치 기준은?",
  "건설현장 추락방망 설치 요건을 알려줘",
  "소규모 건축물의 바닥면적 산정 시 제외되는 면적은?",
];

const MODE_OPTIONS: { value: SearchModeUI; label: string }[] = [
  { value: "law_title", label: "법령명 검색" },
  { value: "law_body", label: "본문 검색" },
  { value: "both", label: "통합 검색" },
];

const FILTER_OPTIONS: LawTypeFilter[] = [
  "법률",
  "시행령",
  "시행규칙",
  "고시",
  "별표",
];

function InfoStripSearchLine() {
  return (
    <div
      className="space-y-2.5 rounded-lg border border-slate-600 bg-secondary px-3 py-3 shadow-soft dark:border-slate-600 dark:bg-slate-950"
      role="note"
    >
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-200">
        <Info className="mt-0.5 size-3.5 shrink-0 text-sky-400" aria-hidden />
        <span>
          <strong className="font-semibold text-white">
            질문과 직접 관련된 공식 근거 후보
          </strong>
          를 우선 표시합니다. 자동 추론·법률 결론은 제공하지 않습니다.
        </span>
      </p>
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
        <Info className="mt-0.5 size-3.5 shrink-0 text-teal-400" aria-hidden />
        <span>
          <strong className="font-semibold text-slate-100">
            검색된 법령에서 직접 일치한 표현
          </strong>
          을 발췌합니다. 미일치 시 결과가 비거나 일부만 표시될 수 있습니다.
        </span>
      </p>
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
        <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" aria-hidden />
        <span>
          <strong className="font-semibold text-slate-100">
            검색 결과가 부족한 경우
          </strong>
          추정으로 채우지 않고 종료합니다.
        </span>
      </p>
    </div>
  );
}

export interface SearchPanelProps {
  query: string;
  onQueryChange: (v: string) => void;
  onSubmit: () => void;
  mode: SearchModeUI;
  onModeChange: (m: SearchModeUI) => void;
  filters: LawTypeFilter[];
  onToggleFilter: (f: LawTypeFilter) => void;
  recent: string[];
  onPickRecent: (q: string) => void;
  disabled?: boolean;
}

export function SearchPanel({
  query,
  onQueryChange,
  onSubmit,
  mode,
  onModeChange,
  filters,
  onToggleFilter,
  recent,
  onPickRecent,
  disabled,
}: SearchPanelProps) {
  return (
    <Card className="shadow-soft">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold text-primary">
          검색 · 질문
        </CardTitle>
      </CardHeader>
      <CardContent className="flex h-full flex-col gap-4 pt-0">
        <div className="relative">
          <label htmlFor="law-query" className="sr-only">
            자연어 검색
          </label>
          <textarea
            id="law-query"
            rows={3}
            disabled={disabled}
            placeholder='예: 유리 공사 시 안전관리자 배치 기준은?'
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                onSubmit();
              }
            }}
            className={cn(
              "min-h-[88px] w-full resize-y rounded-lg border border-borderline bg-white px-3 py-2.5 pr-24 text-sm leading-relaxed text-secondary shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-accent focus:ring-2 focus:ring-accent/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500",
              disabled && "opacity-60",
            )}
          />
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={disabled}
            className="absolute bottom-2 right-2 gap-1.5"
            onClick={onSubmit}
          >
            <Search className="size-4" />
            검색
          </Button>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            검색 방식
          </p>
          <div className="flex flex-wrap gap-2">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={disabled}
                onClick={() => onModeChange(opt.value)}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  mode === opt.value
                    ? "border-primary bg-primary text-white dark:border-primary"
                    : "border-borderline bg-white text-secondary hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800",
                  disabled && "pointer-events-none opacity-50",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <Separator />

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
            법규 형태 필터
          </p>
          <div className="flex flex-wrap gap-2">
            {FILTER_OPTIONS.map((f) => {
              const on = filters.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  disabled={disabled}
                  onClick={() => onToggleFilter(f)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs transition-colors",
                    on
                      ? "border-accent bg-blue-50 text-accent dark:border-blue-600 dark:bg-blue-950 dark:text-blue-300"
                      : "border-borderline bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800",
                  )}
                >
                  {f}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
            선택하지 않으면 형태 필터 없이 검색합니다.
          </p>
        </div>

        <Separator />

        <div>
          <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            추천 질문
          </p>
          <ul className="space-y-1.5">
            {SUGGESTED.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  disabled={disabled}
                  className="w-full rounded-md border border-transparent px-2 py-1.5 text-left text-xs leading-snug text-slate-700 transition-colors hover:border-borderline hover:bg-slate-50 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800/80"
                  onClick={() => {
                    onQueryChange(s);
                  }}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {recent.length > 0 ? (
          <>
            <Separator />
            <div>
              <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                최근 검색어
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {recent.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      className="max-w-full truncate rounded-full border border-borderline bg-slate-50 px-2.5 py-1 text-xs text-secondary transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
                      onClick={() => onPickRecent(r)}
                    >
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : null}

        <div className="mt-auto pt-2">
          <Separator />
          <div className="pt-3">
            <InfoStripSearchLine />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
