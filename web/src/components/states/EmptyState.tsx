import { FileQuestion, Search } from "lucide-react";

export interface EmptyStateProps {
  variant: "idle" | "no-results";
  title: string;
  description: string;
}

export function EmptyState({ variant, title, description }: EmptyStateProps) {
  const Icon = variant === "idle" ? Search : FileQuestion;
  return (
    <div
      className="flex flex-col items-center justify-center rounded-lg border border-dashed border-borderline bg-[var(--bg-card)] px-6 py-16 text-center dark:border-slate-700"
      role="status"
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
        <Icon className="size-6 text-slate-600 dark:text-slate-400" aria-hidden />
      </div>
      <h2 className="text-base font-semibold text-primary dark:text-slate-100">
        {title}
      </h2>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}
