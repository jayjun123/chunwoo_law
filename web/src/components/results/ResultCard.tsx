import type { ComponentProps } from "react";
import { motion } from "framer-motion";
import { ChevronRight, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LawSearchResult } from "@/types/search";

function lawTypeVariant(
  t: LawSearchResult["lawType"],
): ComponentProps<typeof Badge>["variant"] {
  switch (t) {
    case "법률":
      return "primary";
    case "시행령":
    case "시행규칙":
      return "accent";
    case "고시":
      return "warning";
    case "별표":
      return "outline";
    default:
      return "default";
  }
}

export interface ResultCardProps {
  item: LawSearchResult;
  selected: boolean;
  onSelect: () => void;
}

export function ResultCard({ item, selected, onSelect }: ResultCardProps) {
  const hitLabel =
    item.searchHitType === "law_title"
      ? "법령명 검색 일치"
      : "본문 검색 일치";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "rounded-lg border bg-[var(--bg-card)] shadow-soft transition-shadow",
        selected
          ? "border-accent ring-1 ring-accent/25 dark:border-blue-600"
          : "border-borderline hover:border-slate-300 hover:shadow-card dark:border-slate-800 dark:hover:border-slate-600",
      )}
    >
      <div className="flex flex-col gap-3 p-4">
        <button
          type="button"
          onClick={onSelect}
          className="flex w-full flex-col gap-3 text-left"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="text-[15px] font-semibold leading-snug text-primary dark:text-slate-100">
                {item.lawTitle}
              </h3>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {item.articleRef}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <Badge variant={lawTypeVariant(item.lawType)}>
                {item.lawType}
              </Badge>
              <Badge variant="trust">관련도 {item.relevance}%</Badge>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="font-normal">
              {hitLabel}
            </Badge>
            <Badge variant="outline" className="border-dashed font-normal">
              공식 근거 기반
            </Badge>
          </div>

          <blockquote className="border-l-2 border-slate-300 py-0.5 pl-3 text-sm leading-relaxed text-secondary dark:border-slate-600 dark:text-slate-300">
            {item.excerpt}
          </blockquote>
        </button>

        <div className="flex flex-wrap gap-2 border-t border-borderline pt-3 dark:border-slate-800">
          <Button
            type="button"
            variant={selected ? "accent" : "secondary"}
            size="sm"
            className="gap-1.5 text-xs"
            onClick={onSelect}
          >
            <ChevronRight className="size-3.5" />
            우측에서 원문 보기
          </Button>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs" asChild>
            <a
              href={item.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="size-3.5" />
              공식 링크
            </a>
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
