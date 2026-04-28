export function LoadingState() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="검색 중">
      <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-borderline bg-[var(--bg-card)] p-4 dark:border-slate-800"
          >
            <div className="mb-3 h-5 w-[75%] max-w-md animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mb-2 h-3 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            <div className="space-y-2">
              <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
