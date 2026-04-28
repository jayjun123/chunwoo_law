import type { StructuredLawQuery } from "./lawQuery/validate.js";
import { generateStructuredLawQuery } from "./lawQuery/generate.js";
import {
  MOCK_LAW_RESULTS,
  buildFallbackSummary,
  type LawHit,
} from "./data/mockLawResults.js";
import { fetchCurrentLawSearchList, fetchLawDetail } from "./services/nationalLawOpenApi.js";

export type SearchModeUi = "law_title" | "law_body" | "both";

export interface SearchBody {
  query: string;
  mode: SearchModeUi;
  filters: string[];
}

export interface SearchResponse {
  summary: {
    normalizedQuery: string;
    titleTerms: string[];
    bodyTerms: string[];
    domainLabel?: string;
    /** 사용자가 특정 조문(또는 조 번호군)을 지목한 경우. 예: ["제18조의2"] */
    articleTargets?: string[];
  };
  results: LawHit[];
  meta: {
    preprocessSource: "gemini" | "mock";
    preprocessError?: string;
    structured?: StructuredLawQuery;
    lawListSource?: "national_law_api" | "mock";
    lawApiError?: string;
    /** 화면에 그대로 보여줄 사용자용 안내(빈 결과·OC·파싱 등) */
    hintForUser?: string;
  };
}

function buildNationalLawApiQueryForScope(
  scope: 1 | 2,
  titleTerms: string[],
  bodyTerms: string[],
  fallback: string,
): string {
  if (scope === 1) {
    return (
      titleTerms
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 6)
        .join(" ") || fallback
    ).trim();
  }
  return (
    bodyTerms
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 14)
      .join(" ") || fallback
  ).trim();
}

function filterResults(
  hits: LawHit[],
  filters: string[],
): LawHit[] {
  if (!filters.length) return hits;
  return hits.filter((h) =>
    filters.includes(h.lawType),
  );
}

function truncateForHint(s: string, max = 220): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

function normalizeArticleLabel(raw: string): string | null {
  const s = raw.replace(/\s+/g, "");
  // "제18조의2", "제18조", "제18조2" 일부 변형을 최대한 흡수
  const m = s.match(/^제(\d+)조(?:의(\d+))?$/);
  if (!m) return null;
  const n = m[1];
  const sub = m[2];
  return sub ? `제${n}조의${sub}` : `제${n}조`;
}

function extractArticleTargetsFromQuery(q: string): string[] {
  const targets = new Set<string>();
  const raw = q.trim();
  if (!raw) return [];

  // 1) "제18조", "제18조의2" 직접 표기
  for (const m of raw.matchAll(/제\s*(\d+)\s*조\s*(?:의\s*(\d+))?/g)) {
    const label = normalizeArticleLabel(
      `제${m[1] ?? ""}조${m[2] ? `의${m[2]}` : ""}`,
    );
    if (label) targets.add(label);
  }

  // 2) "18(소방관 진입창의 기준)" 같은 입력 → "제18조"로 정규화
  //    (괄호 안 제목은 신뢰도가 낮아 매칭 키로는 쓰지 않고, 조 번호만 사용)
  const m2 = raw.match(/^\s*(\d{1,4})\s*\(/);
  if (m2?.[1]) {
    targets.add(`제${m2[1]}조`);
  }

  // 3) "18조", "18조의2" 형태 (제 생략)
  for (const m of raw.matchAll(/(^|[^\d])(\d{1,4})\s*조\s*(?:의\s*(\d+))?/g)) {
    const label = normalizeArticleLabel(
      `제${m[2] ?? ""}조${m[3] ? `의${m[3]}` : ""}`,
    );
    if (label) targets.add(label);
  }

  return [...targets];
}

const NOISE_TERMS = new Set([
  // 일반적인 완전 불용어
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
  "이상",
  "이하",
  "초과",
  "미만",
  "설치",
  "표시",
]);

// 구(phrase)를 만들면 안 되는 단어들(의미가 약해 false-negative를 유발)
// - "유리"처럼 단독으론 흔하지만 "안전 유리"처럼 붙으면 의미가 생기는 단어는 제외한다.
const PHRASE_BLOCK_TERMS = new Set([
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
  "이상",
  "이하",
  "초과",
  "미만",
  "설치",
  "표시",
]);

function normalizeKoreanToken(raw: string): string {
  let s = String(raw ?? "").trim();
  if (!s) return "";
  // 기호 제거
  s = s.replace(/[?!.,"'’”")(\[\]{}<>]/g, "").trim();
  // 공백 제거는 UI 하이라이트에도 영향이 있어 과도하게 하지 않음
  // 자주 붙는 질문형/종결 어미 제거
  s = s.replace(/(인가요|인가|나요|죠|요)$/u, "");
  // 조사/어미(간단 규칙) 제거: "부위는" -> "부위", "대상은" -> "대상"
  // 단, 너무 짧아지면 원문 유지
  const before = s;
  if (s.length >= 3) {
    s = s.replace(/(에서|으로|로서|로써|에게|까지|부터|마다)$/u, "");
    s = s.replace(/(은|는|이|가|을|를|에|의|와|과|로)$/u, "");
  }
  s = s.trim();
  if (s.length < 2) return before.trim();
  return s;
}

function extractPhrasesFromQuery(q: string): string[] {
  const cleaned = String(q ?? "")
    .replace(/[^\p{Script=Hangul}0-9\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];

  const tokens = cleaned
    .split(" ")
    .map((t) => normalizeKoreanToken(t))
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const phrases: string[] = [];
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const a = tokens[i]!;
    const b = tokens[i + 1]!;
    // "기준/요건/적용" 같은 불용어가 섞인 구는 오히려 false-negative를 만든다.
    // 예) "소방관진입창 기준"은 원문에 그대로 없을 가능성이 높음 → 구 필수 매칭 시 0건 발생
    if (PHRASE_BLOCK_TERMS.has(a) || PHRASE_BLOCK_TERMS.has(b)) continue;
    const phrase = `${a} ${b}`.trim();
    if (phrase.length < 4) continue;
    phrases.push(phrase);
  }
  return Array.from(new Set(phrases));
}

function sanitizeTerms(terms: string[], max: number): string[] {
  const out: string[] = [];
  for (const tRaw of terms) {
    const t = normalizeKoreanToken((tRaw ?? "").trim());
    if (!t) continue;
    if (t.length < 2) continue;
    if (NOISE_TERMS.has(t)) continue;
    out.push(t);
    if (out.length >= max) break;
  }
  return Array.from(new Set(out));
}

/** 국가법령 API 실패·빈 건수·파싱 실패 등 → 한국어 안내 */
function buildLawListHint(opts: {
  ocPresent: boolean;
  declaredTotal?: number;
  parsedRows: number;
  lawApiError?: string;
  /** 국가법령 API 호출이 throw 없이 끝난 경우 */
  apiFetchCompleted: boolean;
  /** 국가법령에서 0건이라 서버가 데모 목록으로 채운 경우 */
  nationalEmptyUsedMock: boolean;
  beforeFilter: number;
  afterFilter: number;
  filterCount: number;
}): string | undefined {
  const parts: string[] = [];

  if (opts.nationalEmptyUsedMock) {
    parts.push(
      "국가법령 목록 검색에서 실제 일치 건이 없어, 아래 목록은 데모용 예시입니다. 검색어·검색 방식(법령명/본문)을 바꿔 다시 시도하세요.",
    );
  }

  if (opts.ocPresent && opts.apiFetchCompleted) {
    if (opts.declaredTotal === 0 && !opts.nationalEmptyUsedMock) {
      parts.push(
        "국가법령 목록 검색 결과가 0건입니다. 검색어를 바꾸거나 검색 방식(법령명/본문)을 전환해 보세요.",
      );
    } else if (
      opts.declaredTotal !== undefined &&
      opts.declaredTotal > 0 &&
      opts.parsedRows === 0
    ) {
      parts.push(
        `국가법령 API는 검색건수 ${opts.declaredTotal}건을 알려줬지만, 응답 형식을 파싱하지 못했습니다. OC 인증 또는 API 응답 형식 변경 여부를 확인해 주세요.`,
      );
    } else if (
      opts.parsedRows === 0 &&
      opts.declaredTotal === undefined &&
      !opts.nationalEmptyUsedMock
    ) {
      parts.push(
        "국가법령 응답에서 법령 레코드를 찾지 못했습니다. OC(이용자코드) 승인·활성화 여부와 JSON 응답 여부를 확인해 주세요.",
      );
    }
  }

  if (opts.lawApiError?.includes("national_law_api_open_not_registered")) {
    parts.push(
      '현재 OC로는 목록·본문 API가 신청되지 않았거나, 신청했어도 [OPEN API 신청]에서 법령종류가 체크되지 않은 상태일 수 있습니다. open.law.go.kr 에 로그인한 뒤 [OPEN API] → [OPEN API 신청]→ 등록된 API 선택 후 법령종류를 체크했는지 확인하세요. 동일하면 법제처 안내처에 안내된 번호로 문의하세요.',
    );
  } else if (opts.lawApiError && opts.lawApiError !== "national_law_api_empty") {
    const err = opts.lawApiError;
    if (err.includes("national_law_api_invalid_json")) {
      parts.push(
        "국가법령 서버가 JSON이 아닌 응답(HTML·오류 페이지 등)을 돌려줬습니다. OC 인증값과 open.law.go.kr 승인 상태를 확인하세요.",
      );
    } else if (/national_law_api_http_\d+/.test(err)) {
      const m = err.match(/national_law_api_http_(\d+)/);
      parts.push(
        `국가법령 API HTTP 오류${m ? ` (${m[1]})` : ""}. 서버 점검·URL·방화벽을 확인해 주세요.`,
      );
    } else {
      parts.push(`목록 API 오류: ${truncateForHint(err)}`);
    }
  }

  if (
    opts.beforeFilter > 0 &&
    opts.afterFilter === 0 &&
    opts.filterCount > 0
  ) {
    parts.push(
      "선택한 법령 유형 필터 때문에 표시할 항목이 모두 제외되었을 수 있습니다. 필터를 해제하거나 줄여 보세요.",
    );
  }

  if (!parts.length) return undefined;
  return [...new Set(parts)].join(" ");
}

/** 키워드가 제목·발췌에 포함되면 관련도 가산 (데모용) */
function scoreHits(hits: LawHit[], keywords: string[]): LawHit[] {
  const kw = keywords.map((k) => k.trim()).filter(Boolean);
  if (!kw.length) return hits;

  return [...hits]
    .map((h) => {
      const text = `${h.lawTitle} ${h.excerpt}`;
      let bonus = 0;
      for (const k of kw) {
        if (text.includes(k)) bonus += 3;
      }
      const relevance = Math.min(99, h.relevance + bonus);
      return { ...h, relevance };
    })
    .sort((a, b) => b.relevance - a.relevance);
}

function normalizeForLooseMatch(s: string): string {
  return String(s ?? "").replace(/\s+/g, "").trim();
}

function anyTermMatches(text: string, terms: string[]): boolean {
  const t = normalizeForLooseMatch(text);
  if (!t) return false;
  for (const term of terms) {
    const q = normalizeForLooseMatch(term);
    if (!q || q.length < 2) continue;
    if (t.includes(q)) return true;
  }
  return false;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, limit) }, async () => {
    while (cursor < items.length) {
      const i = cursor;
      cursor += 1;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

export async function handleSearch(
  body: SearchBody,
  env: {
    geminiApiKey?: string;
    geminiModel?: string;
    lawGoKrOc?: string;
  },
): Promise<SearchResponse> {
  const q = (body.query ?? "").trim();
  const mode = body.mode ?? "both";
  const filters = Array.isArray(body.filters) ? body.filters : [];

  if (!q) {
    return {
      summary: buildFallbackSummary(""),
      results: [],
      meta: { preprocessSource: "mock", lawListSource: "mock" },
    };
  }

  let preprocessSource: "gemini" | "mock" = "mock";
  let preprocessError: string | undefined;
  let structured: StructuredLawQuery | undefined;

  let titleTerms: string[] = [];
  let bodyTerms: string[] = [];
  let normalizedQuery = q;
  let domainLabel: string | undefined;
  const articleTargets = extractArticleTargetsFromQuery(q);

  if (env.geminiApiKey) {
    try {
      structured = await generateStructuredLawQuery(q, mode, {
        apiKey: env.geminiApiKey,
        model: env.geminiModel,
      });
      preprocessSource = "gemini";
      titleTerms = structured.title_search_terms;
      bodyTerms = structured.body_search_terms;
      normalizedQuery = structured.normalized_query;
      domainLabel = structured.domain;
    } catch (e) {
      preprocessSource = "mock";
      preprocessError =
        e instanceof Error ? e.message : "gemini_preprocess_failed";
      const fb = buildFallbackSummary(q);
      titleTerms = fb.titleTerms;
      bodyTerms = fb.bodyTerms;
      normalizedQuery = fb.normalizedQuery;
      domainLabel = fb.domainLabel;
    }
  } else {
    const fb = buildFallbackSummary(q);
    titleTerms = fb.titleTerms;
    bodyTerms = fb.bodyTerms;
    normalizedQuery = fb.normalizedQuery;
    domainLabel = fb.domainLabel;
  }

  // 과다/노이즈 검색어 제거 (검색 품질 유지)
  titleTerms = sanitizeTerms(titleTerms, 8);
  // 사용자가 입력한 구(예: “안전 유리”, “접합 유리”)를 우선 포함
  const phraseTerms = extractPhrasesFromQuery(q);
  bodyTerms = sanitizeTerms([...phraseTerms, ...bodyTerms], 14);

  // 구(phrase)가 있으면, 구를 구성하는 단일 토큰(예: "안전", "접합")은 제거한다.
  // - "안전 유리" 검색에서 실제로는 "안전"만 흔히 매칭되어 엉뚱한 결과가 뜨는 문제 방지
  if (phraseTerms.length) {
    const parts = new Set(
      phraseTerms
        .flatMap((p) => p.split(/\s+/).map((x) => x.trim()))
        .filter((x) => x.length >= 2),
    );
    bodyTerms = bodyTerms.filter((t) => !parts.has(t));
    // phrase 자체가 제거되지 않도록 보장
    bodyTerms = sanitizeTerms([...phraseTerms, ...bodyTerms], 14);
  }

  const keywords = [...titleTerms, ...bodyTerms];

  let lawListSource: "national_law_api" | "mock" = "mock";
  let lawApiError: string | undefined;
  let nationalDeclaredTotal: number | undefined;
  let nationalParsedRows = 0;
  let apiFetchCompleted = false;
  let nationalEmptyUsedMock = false;

  let list: LawHit[];

  const oc = env.lawGoKrOc?.trim();
  if (oc) {
    try {
      const merged: LawHit[] = [];
      let declaredTotals: number[] = [];
      let parsedRowsSum = 0;

      const runOnce = async (search: 1 | 2, query: string) => {
        const outcome = await fetchCurrentLawSearchList({
          oc,
          query,
          search,
          display: 25,
        });
        apiFetchCompleted = true;
        if (typeof outcome.declaredTotal === "number") {
          declaredTotals.push(outcome.declaredTotal);
        }
        parsedRowsSum += outcome.parsedRows;
        merged.push(...outcome.hits);
        return outcome;
      };

      if (mode === "law_title") {
        await runOnce(1, buildNationalLawApiQueryForScope(1, titleTerms, bodyTerms, q));
      } else if (mode === "law_body") {
        // 본문 검색이 빈 경우가 잦아 제목검색으로 자동 폴백
        const primary = await runOnce(
          2,
          buildNationalLawApiQueryForScope(2, titleTerms, bodyTerms, q),
        );
        if (primary.hits.length === 0) {
          await runOnce(
            1,
            buildNationalLawApiQueryForScope(1, titleTerms, bodyTerms, q),
          );
        }
      } else {
        // both: 제목/본문 각각 조회 후 병합
        await runOnce(1, buildNationalLawApiQueryForScope(1, titleTerms, bodyTerms, q));
        await runOnce(2, buildNationalLawApiQueryForScope(2, titleTerms, bodyTerms, q));
      }

      // dedupe by id (nlapi-법령ID)
      const seen = new Set<string>();
      const deduped = merged.filter((h) => {
        if (seen.has(h.id)) return false;
        seen.add(h.id);
        return true;
      });

      nationalDeclaredTotal =
        declaredTotals.length > 0 ? Math.max(...declaredTotals) : undefined;
      nationalParsedRows = parsedRowsSum;

      if (deduped.length > 0) {
        list = deduped;
        lawListSource = "national_law_api";
      } else {
        lawApiError = "national_law_api_empty";
        nationalEmptyUsedMock = true;
        list = [...MOCK_LAW_RESULTS];
      }
    } catch (e) {
      lawApiError =
        e instanceof Error ? e.message : "national_law_api_failed";
      list = [...MOCK_LAW_RESULTS];
    }
  } else {
    list = [...MOCK_LAW_RESULTS];
  }

  const beforeFilter = list.length;
  list = filterResults(list, filters);
  const afterFilter = list.length;
  list = scoreHits(list, keywords);

  let hintForUser = buildLawListHint({
    ocPresent: Boolean(oc),
    declaredTotal: nationalDeclaredTotal,
    parsedRows: nationalParsedRows,
    lawApiError,
    apiFetchCompleted,
    nationalEmptyUsedMock,
    beforeFilter,
    afterFilter,
    filterCount: filters.length,
  });

  // 본문검색의 "실제 일치"가 0개인 결과(하이라이트도 0개인 케이스)를 제거
  // - 목록 API 점수만 높고 원문에는 단어가 없는 시행령/규칙 등이 잔뜩 뜨는 문제 방지
  const shouldValidateDetailMatch =
    Boolean(oc) &&
    lawListSource === "national_law_api" &&
    mode !== "law_title" &&
    bodyTerms.length > 0;

  if (shouldValidateDetailMatch) {
    const candidates = list.filter((h) => h.id.startsWith("nlapi-"));
    // 비용/속도 제한: 상위 후보부터 단계적으로 확장 검증 (false negative 감소)
    const BATCH = 10;
    const MAX_VALIDATE = 25;

    try {
      // phrase가 있으면 phrase를 "필수"로 보고 싶지만,
      // 불용어가 섞인 구는 만들지 않도록 위에서 필터링했으므로 그대로 사용한다.
      const mustMatchTerms = phraseTerms.length ? phraseTerms : bodyTerms;

      const okIds = new Set<string>();
      const checkedIds = new Set<string>();

      const validateOne = async (h: LawHit) => {
        checkedIds.add(h.id);
        const lawId = h.id.slice("nlapi-".length).trim();
        if (!/^\d+$/.test(lawId)) return { hit: h, ok: false };
        const detail = await fetchLawDetail({ oc: oc!, lawId });
        const hay =
          detail.articles
            .map((a) => `${a.label} ${a.title ?? ""} ${a.body}`)
            .join("\n") || detail.contentText;
        const ok = anyTermMatches(hay, mustMatchTerms);
        if (ok) okIds.add(h.id);
        return { hit: h, ok };
      };

      for (let start = 0; start < Math.min(MAX_VALIDATE, candidates.length); start += BATCH) {
        const batch = candidates.slice(start, start + BATCH);
        await mapLimit(batch, 3, async (h) => validateOne(h));
        // 하나라도 찾았으면 더 넓게는 안 보고 종료 (빠르게 응답)
        if (okIds.size > 0) break;
      }

      // 검증된 것 중 OK만 남김(=하이라이트 0개는 왼쪽에 표시하지 않음)
      const filtered = list.filter((h) => okIds.has(h.id));

      // 검증한 후보에서 일치가 하나도 없으면 "검색 안 됨"으로 처리
      if (filtered.length === 0) {
        list = [];
        hintForUser =
          hintForUser ||
          "본문에서 검색어가 직접 일치하는 조문을 찾지 못했습니다. 키워드를 바꾸거나(동의어/다른 표현), 검색 방식을 '통합 검색'으로 바꿔 보세요.";
      } else {
        list = filtered;
      }
    } catch (e) {
      // 상세 검증은 품질 개선용이므로 실패해도 목록은 유지
      const msg = e instanceof Error ? e.message : "detail_validate_failed";
      hintForUser =
        hintForUser ||
        `본문 일치 검증 중 오류가 발생해 목록 결과만 표시합니다. (${truncateForHint(msg)})`;
    }
  }

  if (!oc && !hintForUser && list.length && lawListSource === "mock") {
    hintForUser =
      "국가법령 오픈API 목록을 쓰려면 환경 변수 LAW_GO_KR_OC(이용자코드)를 설정해 주세요. 설정 전에는 데모용 목록만 표시됩니다.";
  }

  const includeStructured =
    process.env.INCLUDE_STRUCTURED_JSON === "1" && structured;

  return {
    summary: {
      normalizedQuery,
      titleTerms,
      bodyTerms,
      domainLabel,
      ...(articleTargets.length ? { articleTargets } : {}),
    },
    results: list,
    meta: {
      preprocessSource,
      preprocessError,
      lawListSource,
      ...(lawApiError ? { lawApiError } : {}),
      ...(hintForUser ? { hintForUser } : {}),
      ...(includeStructured && structured ? { structured } : {}),
    },
  };
}
