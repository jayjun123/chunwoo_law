import { AlertTriangle } from "lucide-react";

export interface ErrorStateProps {
  message?: string;
}

export function ErrorState({ message }: ErrorStateProps) {
  return (
    <div
      className="rounded-lg border border-amber-200 bg-warn/80 px-4 py-6 dark:border-amber-900/50 dark:bg-amber-950/40"
      role="alert"
    >
      <div className="flex gap-3">
        <AlertTriangle className="size-5 shrink-0 text-amber-800 dark:text-amber-300" />
        <div>
          <h2 className="font-semibold text-amber-950 dark:text-amber-100">
            검색 처리 중 오류
          </h2>
          <p className="mt-1 text-sm text-amber-900/90 dark:text-amber-200/90">
            {message ??
              "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요."}
          </p>
        </div>
      </div>
    </div>
  );
}
