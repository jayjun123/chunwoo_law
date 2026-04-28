import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Copy, ExternalLink } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchLawDetailApi } from "@/services/searchApi";
import type { LawSearchResult } from "@/types/search";

export interface ResultDetailPanelProps {
  item: LawSearchResult | null;
  highlightTerms: string[];
  /** 사용자가 특정 조문을 지목했을 때, 해당 조문은 “통째로” 보여주기 */
  articleTargets?: string[];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeForMatch(s: string): string {
  return s.replace(/\s+/g, "").trim();
}

function termMatch(text: string, term: string): boolean {
  const t = normalizeForMatch(text);
  const q = normalizeForMatch(term);
  if (!q) return false;
  return t.includes(q);
}

function matchedNeedles(text: string, needles: string[]): string[] {
  const hit: string[] = [];
  for (const n of needles) {
    if (termMatch(text, n)) hit.push(n);
  }
  return hit;
}

function termToLooseWhitespaceRegex(term: string): string | null {
  // "소방관진입창" -> "소\\s*방\\s*관\\s*진\\s*입\\s*창" 형태로 만들어
  // "소방관 진입창", "소방 관진입창" 같은 띄어쓰기 변형도 매칭
  const compact = normalizeForMatch(term);
  if (!compact || compact.length < 2) return null;
  const chars = Array.from(compact).map((ch) => escapeRegex(ch));
  return chars.join("\\s*");
}

function buildFocusedText(full: string, terms: string[]): string {
  const lines = full.split("\n");
  const needles = terms.map((t) => t.trim()).filter((t) => t.length >= 2);
  if (!needles.length) return full;

  const hitIdx = new Set<number>();
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (needles.some((t) => termMatch(line, t))) {
      for (let k = Math.max(0, i - 1); k <= Math.min(lines.length - 1, i + 1); k += 1) {
        hitIdx.add(k);
      }
    }
  }

  if (hitIdx.size === 0) return full;

  const sorted = [...hitIdx].sort((a, b) => a - b);
  const chunks: string[] = [];
  let start = sorted[0]!;
  let prev = sorted[0]!;
  for (let i = 1; i < sorted.length; i += 1) {
    const cur = sorted[i]!;
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    chunks.push(lines.slice(start, prev + 1).join("\n"));
    start = cur;
    prev = cur;
  }
  chunks.push(lines.slice(start, prev + 1).join("\n"));

  return chunks.join("\n\n…\n\n").trim();
}

function renderHighlightedText(text: string, terms: string[]): JSX.Element {
  const needles = terms.map((t) => t.trim()).filter((t) => t.length >= 2);
  if (!needles.length) {
    return <>{text}</>;
  }

  const parts = needles
    .map((t) => termToLooseWhitespaceRegex(t))
    .filter((x): x is string => Boolean(x));
  const pattern = parts.length
    ? new RegExp(`(${parts.join("|")})`, "g")
    : new RegExp(`(${needles.map(escapeRegex).join("|")})`, "g");

  const html = escapeHtml(text).replace(pattern, (m) => {
    return `<mark class="rounded-sm bg-amber-300/70 px-1 py-0.5 text-slate-900 dark:bg-amber-300/60">${m}</mark>`;
  });
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function ResultDetailPanel({ item, highlightTerms, articleTargets }: ResultDetailPanelProps) {
  const [open, setOpen] = useState(true);
  const [detailText, setDetailText] = useState<string | null>(null);
  const [detailArticles, setDetailArticles] = useState<
    Array<{ key?: string; label: string; title?: string; body: string }>
  >([]);
  const [detailStatus, setDetailStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [detailError, setDetailError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"focused" | "full">("focused");
  const [prioritizeHighlights, setPrioritizeHighlights] = useState(true);
  const [hasHighlightMark, setHasHighlightMark] = useState(false);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOpen(true);
    setDetailText(null);
    setDetailArticles([]);
    setDetailStatus("idle");
    setDetailError(null);
    setViewMode("focused");
    setPrioritizeHighlights(true);
    setHasHighlightMark(false);
  }, [item?.id]);

  const lawId = useMemo(() => {
    if (!item?.id) return null;
    if (!item.id.startsWith("nlapi-")) return null;
    const v = item.id.slice("nlapi-".length).trim();
    return /^\d+$/.test(v) ? v : null;
  }, [item?.id]);

  useEffect(() => {
    let cancelled = false;
    async function run(): Promise<void> {
      if (!item || !lawId) return;
      setDetailStatus("loading");
      setDetailError(null);
      try {
        const out = await fetchLawDetailApi(lawId);
        if (cancelled) return;
        if (!out.ok) {
          setDetailStatus("error");
          setDetailError(out.error ?? "detail_fetch_failed");
          return;
        }
        setDetailText(out.contentText);
        setDetailArticles(out.articles ?? []);
        setDetailStatus("success");
      } catch (e) {
        if (cancelled) return;
        setDetailStatus("error");
        setDetailError(e instanceof Error ? e.message : "detail_fetch_failed");
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [item, lawId]);

  const fullText = detailText ?? item?.fullText ?? "";

  function baseArticleKey(label: string): string | null {
    // 예: "제18조", "제18조의2" → "18"
    const m = label.match(/제\s*(\d+)\s*조/);
    return m?.[1] ?? null;
  }

  const focusedArticleGroups = useMemo(() => {
    if (!detailArticles.length) return null;
    const needles = Array.from(
      new Set(highlightTerms.map((t) => t.trim()).filter((t) => t.length >= 2)),
    );
    if (!needles.length) return null;

    const hitBase = new Set<string>();
    const baseScore = new Map<string, number>();
    const baseCovered = new Map<string, Set<string>>();
    for (const a of detailArticles) {
      const text = `${a.label} ${a.title ?? ""} ${a.body}`;
      const hits = matchedNeedles(text, needles);
      if (hits.length <= 0) continue;
      const base = baseArticleKey(a.label);
      if (!base) continue;
      hitBase.add(base);
      baseScore.set(base, (baseScore.get(base) ?? 0) + hits.length);
      const set = baseCovered.get(base) ?? new Set<string>();
      for (const h of hits) set.add(h);
      baseCovered.set(base, set);
    }
    if (hitBase.size === 0) return null;

    const groups: Array<{
      base: string;
      items: typeof detailArticles;
      score: number;
      coveredCount: number;
      coversAll: boolean;
    }> = [];
    const byBase = new Map<string, Array<(typeof detailArticles)[number]>>();
    for (const a of detailArticles) {
      const base = baseArticleKey(a.label);
      if (!base || !hitBase.has(base)) continue;
      const arr = byBase.get(base) ?? [];
      arr.push(a);
      byBase.set(base, arr);
    }
    for (const [base, items] of byBase.entries()) {
      const covered = baseCovered.get(base) ?? new Set<string>();
      const coveredCount = covered.size;
      groups.push({
        base,
        items,
        score: baseScore.get(base) ?? 0,
        coveredCount,
        coversAll: coveredCount >= needles.length,
      });
    }

    if (prioritizeHighlights) {
      // (1) 모든 검색어 포함 조문 → (2) 더 많이 포함 → (3) 하이라이트 라인 수 → (4) 조 번호
      groups.sort((g1, g2) => {
        if (g1.coversAll !== g2.coversAll) return g1.coversAll ? -1 : 1;
        if (g2.coveredCount !== g1.coveredCount) return g2.coveredCount - g1.coveredCount;
        if (g2.score !== g1.score) return g2.score - g1.score;
        return Number(g1.base) - Number(g2.base);
      });
    } else {
      // 원래 조 번호 순 (기본 정렬)
      groups.sort((g1, g2) => Number(g1.base) - Number(g2.base));
    }
    return groups;
  }, [detailArticles, highlightTerms, prioritizeHighlights]);

  const targetArticles = useMemo(() => {
    const targets = (articleTargets ?? []).map((t) => t.replace(/\s+/g, "").trim()).filter(Boolean);
    if (!targets.length) return null;
    if (!detailArticles.length) return null;

    const picked = detailArticles.filter((a) => {
      const label = a.label.replace(/\s+/g, "").trim();
      return targets.some((t) => label.includes(t));
    });
    return picked.length ? picked : null;
  }, [articleTargets, detailArticles]);

  useEffect(() => {
    // 사용자가 특정 조문을 지정한 경우에는 기본 보기 모드를 “전체”로 전환
    if ((articleTargets?.length ?? 0) > 0) {
      setViewMode("full");
    }
  }, [articleTargets]);

  const focusedText = useMemo(() => {
    // 사용자가 특정 조문을 지정했다면, 해당 조문(들)을 “통째로” 우선 출력
    if (targetArticles?.length) {
      const parts: string[] = [];
      for (const a of targetArticles) {
        const header = a.title ? `${a.label}(${a.title})` : a.label;
        parts.push(header, a.body, "");
      }
      return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }
    // 조문 배열이 있으면 “해당 조(제18조*)” 단위로 통째로 보여주기
    if (focusedArticleGroups?.length) {
      const parts: string[] = [];
      if (prioritizeHighlights) {
        const all = focusedArticleGroups.filter((g) => g.coversAll);
        const some = focusedArticleGroups.filter((g) => !g.coversAll);
        if (all.length) {
          parts.push("== 모든 검색어를 함께 포함한 조문 ==", "");
          for (const g of all) {
            for (const a of g.items) {
              const header = a.title ? `${a.label}(${a.title})` : a.label;
              parts.push(header, a.body, "");
            }
            parts.push("…", "");
          }
        }
        if (some.length) {
          parts.push("== 일부 검색어만 포함한 조문 ==", "");
          for (const g of some) {
            for (const a of g.items) {
              const header = a.title ? `${a.label}(${a.title})` : a.label;
              parts.push(header, a.body, "");
            }
            parts.push("…", "");
          }
        }
        return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
      }
      for (const g of focusedArticleGroups) {
        for (const a of g.items) {
          const header = a.title ? `${a.label}(${a.title})` : a.label;
          parts.push(header, a.body, "");
        }
        parts.push("…", "");
      }
      return parts.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    }
    // 없으면 기존 라인 기반 포커스
    return buildFocusedText(fullText, highlightTerms);
  }, [focusedArticleGroups, fullText, highlightTerms, targetArticles]);

  const shownText = viewMode === "full" ? fullText : focusedText;

  const scrollToFirstHighlight = () => {
    const root = contentScrollRef.current;
    if (!root) return;
    const mark = root.querySelector("mark");
    if (!mark) return;
    mark.scrollIntoView({ block: "center", inline: "nearest" });
  };

  useEffect(() => {
    // “필요한 것만 보기”에서 첫 하이라이트로 자동 이동
    if (viewMode !== "focused") return;
    const root = contentScrollRef.current;
    if (!root) return;
    const mark = root.querySelector("mark");
    setHasHighlightMark(Boolean(mark));
    if (!mark) return;
    // 렌더 직후 레이아웃이 안정된 다음 스크롤
    requestAnimationFrame(() => {
      mark.scrollIntoView({ block: "center", inline: "nearest" });
    });
  }, [shownText, viewMode]);

  if (!item) {
    return (
      <div className="flex min-h-[12rem] flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-400 bg-[var(--bg-card)] p-6 text-center dark:border-slate-600 lg:min-h-0 lg:h-full">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          결과 카드를 선택하면
        </p>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          조문·출처·원문이 이 영역에 표시됩니다.
        </p>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shownText);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-borderline bg-[var(--bg-card)] shadow-soft dark:border-slate-800 lg:h-full">
      <div className="shrink-0 space-y-2 border-b border-borderline p-4 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold leading-snug text-primary dark:text-slate-100">
              {item.lawTitle}
            </h2>
            <p className="font-mono text-sm text-slate-600 dark:text-slate-400">
              {item.articleRef}
            </p>
          </div>
          <Badge variant="trust" className="shrink-0">
            공식 근거 기반
          </Badge>
        </div>
        <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-600 dark:text-slate-400">소관부처</dt>
            <dd className="font-medium text-secondary dark:text-slate-200">
              {item.meta.agency}
            </dd>
          </div>
          <div>
            <dt className="text-slate-600 dark:text-slate-400">법령 종류</dt>
            <dd className="font-medium text-secondary dark:text-slate-200">
              {item.lawType}
            </dd>
          </div>
          {item.meta.promulgationDate ? (
            <div>
              <dt className="text-slate-600 dark:text-slate-400">공포일</dt>
              <dd className="font-medium text-secondary dark:text-slate-200">
                {item.meta.promulgationDate}
              </dd>
            </div>
          ) : null}
          {item.meta.effectiveDate ? (
            <div>
              <dt className="text-slate-600 dark:text-slate-400">시행일</dt>
              <dd className="font-medium text-secondary dark:text-slate-200">
                {item.meta.effectiveDate}
              </dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="accent" className="gap-1.5 text-xs" asChild>
            <a
              href={item.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="size-3.5" />
              공식 사이트에서 보기
            </a>
          </Button>
          {lawId ? (
            <Badge variant="outline" className="text-xs font-normal">
              본문 연동: {detailStatus === "loading"
                ? "불러오는 중…"
                : detailStatus === "success"
                  ? "완료"
                  : detailStatus === "error"
                    ? "실패"
                    : "대기"}
            </Badge>
          ) : null}
          <Badge variant="outline" className="text-xs font-normal">
            보기: {viewMode === "focused" ? "핵심만" : "전체"}
          </Badge>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          className="flex shrink-0 items-center justify-between border-b border-borderline bg-slate-50/90 px-4 py-2.5 text-left text-sm font-medium text-secondary dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          원문 전문
          <ChevronDown
            className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        {open ? (
          <>
            {detailStatus === "error" ? (
              <div className="border-b border-borderline bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-slate-800 dark:bg-amber-950/40 dark:text-amber-200">
                본문/조문을 불러오지 못해 목록 요약만 표시합니다.{" "}
                <span className="font-mono">{detailError}</span>
              </div>
            ) : null}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-borderline px-3 py-2 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant={viewMode === "focused" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setViewMode("focused")}
                >
                  필요한 것만 보기
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "full" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setViewMode("full")}
                >
                  전체 보기
                </Button>
                <Button
                  type="button"
                  variant={prioritizeHighlights ? "secondary" : "ghost"}
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => setPrioritizeHighlights((v) => !v)}
                  title="하이라이트가 걸린 조문을 위로 올려 정렬"
                >
                  하이라이트 우선
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={!hasHighlightMark}
                  onClick={scrollToFirstHighlight}
                  title={hasHighlightMark ? "첫 하이라이트로 이동" : "하이라이트가 없습니다"}
                >
                  하이라이트로 이동
                </Button>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 gap-1 text-xs"
                onClick={copy}
              >
                <Copy className="size-3.5" />
                복사
              </Button>
            </div>
            <div
              ref={contentScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-hidden"
            >
              <blockquote className="m-4 border-l-4 border-accent/40 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-secondary dark:bg-slate-900/60 dark:text-slate-300">
                <pre className="whitespace-pre-wrap font-sans">
                  {renderHighlightedText(shownText, highlightTerms)}
                </pre>
              </blockquote>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
