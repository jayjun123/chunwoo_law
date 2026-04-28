import { Scale } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/useTheme";

export function AppHeader() {
  const { dark, toggle } = useTheme();

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-borderline bg-[var(--bg-card)]/95 backdrop-blur dark:border-slate-800">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-4 px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-soft">
            <Scale className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight text-primary dark:text-slate-100">
                LawScope
              </h1>
              <span className="hidden text-slate-400 sm:inline dark:text-slate-500">
                |
              </span>
              <span className="hidden text-sm text-slate-600 sm:inline dark:text-slate-400">
                법령 검색 어시스턴트
              </span>
            </div>
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              공식 법령 기반 관계 조문 검색
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <Badge variant="trust" className="hidden font-normal sm:inline-flex">
            공식 데이터 기반
          </Badge>
          <Badge variant="warning" className="hidden font-normal md:inline-flex">
            법률 해석 아님
          </Badge>
          <Badge variant="outline" className="font-normal">
            Beta
          </Badge>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="text-xs"
            onClick={toggle}
            aria-pressed={dark}
          >
            {dark ? "라이트" : "다크"}
          </Button>
        </div>
      </div>
    </header>
  );
}
