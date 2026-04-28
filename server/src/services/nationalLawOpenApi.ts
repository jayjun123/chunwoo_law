import type { LawHit } from "../data/mockLawResults.js";

const LAW_SEARCH_PATH = "/DRF/lawSearch.do";
const LAW_SERVICE_PATH = "/DRF/lawService.do";

/** 서버가 HTML/문구로 돌려주는 ‘목록·본문 미신청’ 안내 (JSON이 아닐 때 포함) */
export function detectOpenApiNotRegisteredMessage(raw: string): boolean {
  const s = raw.replace(/\s+/g, " ");
  if (/미신청된\s*(목록|본문)/.test(s)) return true;
  if (/목록\s*\/\s*본문에\s*대한\s*접근/.test(s)) return true;
  if (
    s.includes("OPEN API") &&
    s.includes("OPEN API 신청") &&
    s.includes("법령종류")
  )
    return true;
  return false;
}

function throwIfOpenApiNotRegistered(raw: string): void {
  if (detectOpenApiNotRegisteredMessage(raw)) {
    throw new Error("national_law_api_open_not_registered");
  }
}

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function formatYyyyMmDd(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  const n = typeof v === "number" ? v : Number.parseInt(String(v).trim(), 10);
  if (!Number.isFinite(n) || String(n).length !== 8) return undefined;
  const s = String(n);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

function normalizeLawKind(kindRaw: string): LawHit["lawType"] {
  const k = kindRaw.trim();
  if (!k) return "법률";
  if (k.includes("시행규칙")) return "시행규칙";
  if (k.includes("시행령") || k.includes("대통령령")) return "시행령";
  if (k.includes("별표")) return "별표";
  if (k.includes("고시") || k.includes("행정규칙") || k.includes("훈령"))
    return "고시";
  return "법률";
}

function dedupeRecords(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];
  for (const node of rows) {
    const idKey = String(node["법령ID"] ?? node["법령일련번호"] ?? "").trim();
    const dedupe = idKey || JSON.stringify(Object.keys(node).sort());
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push(node);
  }
  return out;
}

/** 공식 가이드상 `LawSearch.law` 배열(또는 단일 객체) 우선 */
function extractFromLawSearch(json: unknown): Record<string, unknown>[] {
  if (!json || typeof json !== "object") return [];
  const root = json as Record<string, unknown>;
  const containers: unknown[] = [
    root.LawSearch,
    root.lawSearch,
    root.LawService,
    root.LawList,
    root.lawList,
    root,
  ];

  for (const c of containers) {
    if (!c || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    const law = o.law;
    if (Array.isArray(law))
      return law.filter((x) => x && typeof x === "object") as Record<
        string,
        unknown
      >[];
    if (law && typeof law === "object" && !Array.isArray(law))
      return [law as Record<string, unknown>];
  }
  return [];
}

function walkCollectLawLike(value: unknown): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];

  function walk(v: unknown): void {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      for (const x of v) walk(x);
      return;
    }
    const o = v as Record<string, unknown>;
    const hasTitle =
      "법령명한글" in o ||
      "법령약칭명" in o ||
      typeof o["법령명한글"] === "string";
    const hasId =
      "법령ID" in o ||
      "법령일련번호" in o ||
      typeof o["법령ID"] === "number";
    if (hasTitle || hasId) found.push(o);
    for (const x of Object.values(o)) walk(x);
  }

  walk(value);
  return dedupeRecords(found);
}

/** 응답 JSON 상단 검색건수 (있을 때만) */
function extractDeclaredTotal(json: unknown): number | undefined {
  if (!json || typeof json !== "object") return undefined;
  const root = json as Record<string, unknown>;
  const buckets = [root.LawSearch, root.lawSearch, root];
  for (const b of buckets) {
    if (!b || typeof b !== "object") continue;
    const o = b as Record<string, unknown>;
    const raw =
      o.totalCnt ??
      o.TotalCnt ??
      o.totalcnt ??
      o["검색건수"];
    const n = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function extractLawRecords(json: unknown): Record<string, unknown>[] {
  const primary = extractFromLawSearch(json);
  if (primary.length) return dedupeRecords(primary);
  return walkCollectLawLike(json);
}

function pickLink(rec: Record<string, unknown>): string {
  const raw = String(rec["법령상세링크"] ?? "").trim();
  if (!raw) return "https://www.law.go.kr";
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return toPublicLawGoKrLink(raw);
  }
  if (raw.startsWith("/")) return toPublicLawGoKrLink(`https://www.law.go.kr${raw}`);
  return toPublicLawGoKrLink(`https://www.law.go.kr/${raw.replace(/^\//, "")}`);
}

function toPublicLawGoKrLink(fullUrl: string): string {
  try {
    const u = new URL(fullUrl);
    // 오픈API(DRF) 링크를 그대로 노출하면 “미신청된 목록/본문 접근” 안내가 뜰 수 있어
    // 사용자 클릭용 링크는 일반 법령 페이지로 변환한다.
    if (u.pathname.startsWith("/DRF/")) {
      const mst = u.searchParams.get("MST")?.trim();
      const id = u.searchParams.get("ID")?.trim();
      // MST(=lsiSeq)가 있으면 일반 상세 페이지로
      const lsiSeq = mst || id;
      if (lsiSeq && /^\d+$/.test(lsiSeq)) {
        return `https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${encodeURIComponent(lsiSeq)}`;
      }

      // DRF 링크라도 target=law + LM(법령명)로 연결된 케이스는
      // law.go.kr 검색 페이지로 폴백
      const lm = u.searchParams.get("LM")?.trim();
      if (lm) {
        return `https://www.law.go.kr/lsSc.do?query=${encodeURIComponent(lm)}`;
      }

      return "https://www.law.go.kr";
    }

    // 이미 일반 페이지인 경우 그대로
    return u.toString();
  } catch {
    return "https://www.law.go.kr";
  }
}

function mapRecordToLawHit(
  rec: Record<string, unknown>,
  idx: number,
  searchHitType: LawHit["searchHitType"],
): LawHit {
  const title = String(rec["법령명한글"] ?? rec["법령약칭명"] ?? "법령").trim();
  const kind = String(rec["법령구분명"] ?? "").trim();
  const agency = String(rec["소관부처명"] ?? "").trim();
  const lawType = normalizeLawKind(kind || "법률");

  const excerptParts = [kind, agency].filter(Boolean);
  const excerpt =
    excerptParts.length > 0
      ? `${excerptParts.join(" · ")}`
      : `${title} — 국가법령정보 목록 검색 결과입니다.`;

  const eff = formatYyyyMmDd(rec["시행일자"]);
  const prom = formatYyyyMmDd(rec["공포일자"]);

  const idNum = rec["법령ID"] ?? rec["법령일련번호"] ?? idx;
  const id = `nlapi-${String(idNum)}`;

  return {
    id,
    lawTitle: title,
    articleRef: "목록 검색",
    lawType,
    relevance: Math.max(55, 96 - idx * 2),
    searchHitType,
    excerpt,
    officialUrl: pickLink(rec),
    fullText: [
      `${title}`,
      "",
      kind ? `법령구분: ${kind}` : null,
      agency ? `소관부처: ${agency}` : null,
      eff ? `시행일자: ${eff}` : null,
      prom ? `공포일자: ${prom}` : null,
      "",
      "위 내용은 국가법령정보 오픈API 「현행법령 목록」 검색 결과입니다.",
      "조문 단위 원문은 상세 링크에서 확인하거나, 별도 본문 조회 API를 연결할 수 있습니다.",
    ]
      .filter(Boolean)
      .join("\n"),
    meta: {
      agency: agency || "—",
      effectiveDate: eff,
      promulgationDate: prom,
    },
  };
}

export interface FetchLawListOptions {
  oc: string;
  query: string;
  search: 1 | 2;
  display?: number;
}

export interface NationalLawListOutcome {
  hits: LawHit[];
  /** 응답에 포함된 경우 */
  declaredTotal?: number;
  /** 파서가 찾은 원시 레코드 수 */
  parsedRows: number;
  /** 디버그용 (민감정보 없음) */
  responseRootKeys?: string[];
}

export type NationalLawArticle = {
  key?: string;
  /** 예: 제42조 */
  label: string;
  /** 조문 제목(있으면) */
  title?: string;
  /** 조문 본문 */
  body: string;
};

export interface NationalLawDetailOutcome {
  lawId: string;
  lawName?: string;
  contentText: string;
  articles: NationalLawArticle[];
}

async function fetchTextBothSchemes(fullUrl: string): Promise<string> {
  try {
    const res = await fetch(fullUrl, {
      headers: { Accept: "application/json,text/plain,*/*" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok)
      throw new Error(`national_law_api_http_${res.status}`);
    return await res.text();
  } catch (first) {
    const httpUrl = fullUrl.replace(/^https:/i, "http:");
    if (httpUrl === fullUrl) throw first;
    const res = await fetch(httpUrl, {
      headers: { Accept: "application/json,text/plain,*/*" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok)
      throw new Error(`national_law_api_http_${res.status}`);
    return await res.text();
  }
}

/** 현행법령 목록 검색 API → 내부 결과 타입으로 매핑 */
export async function fetchCurrentLawSearchList(
  opts: FetchLawListOptions,
): Promise<NationalLawListOutcome> {
  const q = opts.query.trim().slice(0, 300);
  if (!q) {
    return { hits: [], parsedRows: 0 };
  }

  const buildUrl = (scheme: "https" | "http") => {
    const base = `${scheme}://www.law.go.kr${LAW_SEARCH_PATH}`;
    const url = new URL(base);
    url.searchParams.set("OC", opts.oc.trim());
    url.searchParams.set("target", "law");
    url.searchParams.set("type", "JSON");
    url.searchParams.set("search", String(opts.search));
    url.searchParams.set("query", q);
    url.searchParams.set("display", String(opts.display ?? 20));
    url.searchParams.set("page", "1");
    return url.toString();
  };

  const text = await fetchTextBothSchemes(buildUrl("https"));

  if (!text.trim()) {
    return { hits: [], parsedRows: 0, declaredTotal: 0 };
  }

  throwIfOpenApiNotRegistered(text);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throwIfOpenApiNotRegistered(text);
    const head = text.slice(0, 120).replace(/\s+/g, " ");
    throw new Error(
      `national_law_api_invalid_json: 응답이 JSON이 아닙니다(앞부분: ${head}…)`,
    );
  }

  if (detectOpenApiNotRegisteredMessage(JSON.stringify(json))) {
    throw new Error("national_law_api_open_not_registered");
  }

  const declaredTotal = extractDeclaredTotal(json);
  const keys =
    json && typeof json === "object"
      ? Object.keys(json as object).slice(0, 20)
      : [];

  const records = extractLawRecords(json);
  const hitType: LawHit["searchHitType"] =
    opts.search === 2 ? "law_body" : "law_title";

  const hits = records.map((r, i) => mapRecordToLawHit(r, i, hitType));

  return {
    hits,
    declaredTotal,
    parsedRows: records.length,
    responseRootKeys: keys,
  };
}

function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeHangLabel(raw: string): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  // "1" -> "제1항", "①" -> "제1항", "제1항" -> 그대로
  if (/^제\s*\d+\s*항$/.test(s)) return s.replace(/\s+/g, "");
  const m = s.match(/(\d+)/);
  if (m?.[1]) return `제${m[1]}항`;
  return null;
}

function normalizeLeadingNumbering(text: string, head: string): string {
  // head가 "제1항"이면 본문이 "① ① ..." 같이 시작할 수 있어 중복 제거
  const t = text.trimStart();
  if (!head) return t;
  if (head.startsWith("제") && head.endsWith("항")) {
    // "①", "1.", "1)", "(1)" 등
    return t.replace(/^((\(?\d+\)?[.)]?)|[①-⑳])\s+/, "");
  }
  // 호/목은 본문에 같은 접두가 반복될 수 있으니 동일 문자열 반복만 제거
  if (t.startsWith(head)) return t.slice(head.length).trimStart();
  return t;
}

function normalizeJoLabel(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "조문";
  // 이미 "제18조", "제18조의2" 같은 형식이면 그대로
  if (/^제\s*\d+\s*조(\s*의\s*\d+)?$/.test(s)) return s.replace(/\s+/g, "");
  // "18" -> "제18조"
  if (/^\d+$/.test(s)) return `제${s}조`;
  // "18의2" / "18-2" / "18_2" -> "제18조의2"
  const m = s.match(/^(\d+)\s*(?:의|[-_])\s*(\d+)$/);
  if (m?.[1] && m?.[2]) return `제${m[1]}조의${m[2]}`;
  return s;
}

function pick(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  return (obj as Record<string, unknown>)[key];
}

function contentOf(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (!v || typeof v !== "object") return undefined;
  const c = (v as Record<string, unknown>).content;
  return typeof c === "string" ? c : undefined;
}

function extractLawNameFromDetail(root: Record<string, unknown>): string | undefined {
  const law = pick(root, "법령");
  if (!law || typeof law !== "object") return undefined;
  const basic = pick(law, "기본정보");
  if (!basic || typeof basic !== "object") return undefined;
  return (
    (typeof (basic as Record<string, unknown>)["법령명_한글"] === "string"
      ? String((basic as Record<string, unknown>)["법령명_한글"])
      : undefined) ?? undefined
  );
}

function extractArticlesFromDetail(json: unknown): NationalLawArticle[] {
  if (!json || typeof json !== "object") return [];
  const root = json as Record<string, unknown>;
  const law = pick(root, "법령");
  if (!law || typeof law !== "object") return [];
  const jo = pick(law, "조문");
  if (!jo || typeof jo !== "object") return [];
  const units = pick(jo, "조문단위");
  if (!units) return [];

  const list = asArray(units as Record<string, unknown> | Record<string, unknown>[]);

  function formatHo(ho: Record<string, unknown>): string[] {
    const n = typeof ho["호번호"] === "string" ? String(ho["호번호"]).trim() : "";
    const c =
      (typeof ho["호내용"] === "string" ? String(ho["호내용"]) : "") ||
      contentOf(ho["호내용"]) ||
      "";
    const line = stripHtml(c);
    const head = n ? `${n}` : "";
    const clean = normalizeLeadingNumbering(line, head);
    const out = [`${head ? `${head} ` : ""}${clean}`.trim()].filter(Boolean);

    const mok = ho["목"];
    const mokList = asArray(mok as Record<string, unknown> | Record<string, unknown>[]);
    for (const m of mokList) {
      if (!m || typeof m !== "object") continue;
      const mn = typeof (m as Record<string, unknown>)["목번호"] === "string"
        ? String((m as Record<string, unknown>)["목번호"]).trim()
        : "";
      const mc =
        (typeof (m as Record<string, unknown>)["목내용"] === "string"
          ? String((m as Record<string, unknown>)["목내용"])
          : "") || contentOf((m as Record<string, unknown>)["목내용"]) || "";
      const ml = stripHtml(mc);
      const mHead = mn ? `${mn}` : "";
      const mClean = normalizeLeadingNumbering(ml, mHead);
      out.push(`  ${mHead ? `${mHead} ` : ""}${mClean}`.trimEnd());
    }
    return out;
  }

  function formatHang(hang: Record<string, unknown>): string[] {
    const n = typeof hang["항번호"] === "string" ? String(hang["항번호"]).trim() : "";
    const c =
      (typeof hang["항내용"] === "string" ? String(hang["항내용"]) : "") ||
      contentOf(hang["항내용"]) ||
      "";
    const line = stripHtml(c);
    const hangHead = normalizeHangLabel(n) ?? n;
    const clean = normalizeLeadingNumbering(line, hangHead);
    const out = [`${hangHead ? `${hangHead} ` : ""}${clean}`.trim()].filter(Boolean);

    const ho = hang["호"];
    const hoList = asArray(ho as Record<string, unknown> | Record<string, unknown>[]);
    for (const h of hoList) {
      if (!h || typeof h !== "object") continue;
      const lines = formatHo(h as Record<string, unknown>);
      for (const l of lines) out.push(`  ${l}`.trimEnd());
    }
    return out;
  }

  const out: NationalLawArticle[] = [];
  for (const u of list) {
    if (!u || typeof u !== "object") continue;
    const o = u as Record<string, unknown>;
    const labelRaw =
      (typeof o["조문번호"] === "string" ? String(o["조문번호"]).trim() : "") ||
      (typeof o["조문키"] === "string" ? String(o["조문키"]).trim() : "") ||
      "조문";
    const label = normalizeJoLabel(labelRaw);
    const title =
      (typeof o["조문제목"] === "string" ? String(o["조문제목"]).trim() : undefined) ??
      undefined;
    const bodyRaw =
      (typeof o["조문내용"] === "string" ? String(o["조문내용"]) : "") ||
      contentOf(o["조문내용"]) ||
      "";

    const bodyLines: string[] = [];
    const main = stripHtml(bodyRaw);
    if (main.trim().length) bodyLines.push(main.trim());

    // 항/호/목 구조가 있으면 함께 출력 (제18조의2처럼 본문이 항에 들어있는 케이스 대응)
    const hang = o["항"];
    const hangList = asArray(hang as Record<string, unknown> | Record<string, unknown>[]);
    for (const h of hangList) {
      if (!h || typeof h !== "object") continue;
      const lines = formatHang(h as Record<string, unknown>);
      if (lines.length) {
        if (bodyLines.length) bodyLines.push("");
        bodyLines.push(...lines);
      }
    }

    // 일부 법령은 항 없이 조문단위 바로 아래에 호/목이 붙음 (예: 제18조의2)
    const ho = o["호"];
    const hoList = asArray(ho as Record<string, unknown> | Record<string, unknown>[]);
    if (hoList.length) {
      if (bodyLines.length) bodyLines.push("");
      for (const h of hoList) {
        if (!h || typeof h !== "object") continue;
        const lines = formatHo(h as Record<string, unknown>);
        for (const l of lines) bodyLines.push(l);
      }
    }

    const body = bodyLines.join("\n").trim();
    if (body.trim().length === 0) continue;
    out.push({
      key: typeof o["조문키"] === "string" ? String(o["조문키"]) : undefined,
      label,
      title: title?.length ? title : undefined,
      body,
    });
  }
  return out;
}

/** 법령 단건(전문/조문) 조회: target=law&type=JSON&ID=... */
export async function fetchLawDetail(opts: {
  oc: string;
  lawId: string;
}): Promise<NationalLawDetailOutcome> {
  const lawId = String(opts.lawId).trim();
  if (!/^\d+$/.test(lawId)) {
    throw new Error("invalid_law_id");
  }
  const base = `https://www.law.go.kr${LAW_SERVICE_PATH}`;
  const url = new URL(base);
  url.searchParams.set("OC", opts.oc.trim());
  url.searchParams.set("target", "law");
  url.searchParams.set("type", "JSON");
  url.searchParams.set("ID", lawId);

  const text = await fetchTextBothSchemes(url.toString());
  if (!text.trim()) {
    throw new Error("national_law_api_empty_detail");
  }

  throwIfOpenApiNotRegistered(text);

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throwIfOpenApiNotRegistered(text);
    throw new Error("national_law_api_invalid_json");
  }

  if (detectOpenApiNotRegisteredMessage(JSON.stringify(json))) {
    throw new Error("national_law_api_open_not_registered");
  }

  const lawName = extractLawNameFromDetail(json as Record<string, unknown>);
  const articles = extractArticlesFromDetail(json);

  const contentText = [
    lawName ? `${lawName}` : `법령 ${lawId}`,
    "",
    articles.length
      ? `조문 ${articles.length}개`
      : "조문을 불러오지 못했습니다.",
    "",
    ...articles.flatMap((a) => {
      const header = a.title ? `${a.label}(${a.title})` : `${a.label}`;
      return [header, a.body, ""];
    }),
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    lawId,
    lawName,
    articles,
    contentText,
  };
}
