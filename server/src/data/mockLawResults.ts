/** 프론트 mockResults와 동일 — 공식 법령 API 연동 전까지 검색 결과 자리표시자 */
export type LawHit = {
  id: string;
  lawTitle: string;
  articleRef: string;
  lawType: "법률" | "시행령" | "시행규칙" | "고시" | "별표";
  relevance: number;
  searchHitType: "law_title" | "law_body";
  excerpt: string;
  officialUrl: string;
  fullText: string;
  meta: {
    agency: string;
    effectiveDate?: string;
    promulgationDate?: string;
  };
};

export const MOCK_LAW_RESULTS: LawHit[] = [
  {
    id: "r1",
    lawTitle: "산업안전보건법",
    articleRef: "제42조",
    lawType: "법률",
    relevance: 94,
    searchHitType: "law_body",
    excerpt:
      "사업주는 해당 사업장에서 안전관리자를 두어 산업재해 예방을 위한 업무를 수행하게 하여야 한다.",
    officialUrl: "https://www.law.go.kr",
    fullText: `제42조(안전관리자 등의 선임)

① 사업주는 해당 사업장에서 다음 각 호의 업무를 수행하게 하기 위하여 안전관리자 및 보건관리자를 두어야 한다.

② 안전관리자 및 보건관리자의 선임 기준과 업무 범위 등에 관하여 필요한 사항은 대통령령으로 정한다.`,
    meta: {
      agency: "고용노동부",
      effectiveDate: "2024-01-01",
      promulgationDate: "2023-06-15",
    },
  },
  {
    id: "r2",
    lawTitle: "산업안전보건법 시행령",
    articleRef: "제46조",
    lawType: "시행령",
    relevance: 88,
    searchHitType: "law_body",
    excerpt:
      "안전관리자로 선임할 수 있는 사람은 산업안전 분야에서 일정 기간 이상 실무 경험이 있는 자로 한다.",
    officialUrl: "https://www.law.go.kr",
    fullText: `제46조(안전관리자의 자격 등)

① 법 제42조제1항에 따른 안전관리자는 다음 각 호의 어느 하나에 해당하는 사람 중에서 사업주가 선임한다.

② 안전관리자의 업무 범위 및 배치 기준 등은 고용노동부장관이 정하여 고시한다.`,
    meta: {
      agency: "고용노동부",
      effectiveDate: "2024-01-01",
      promulgationDate: "2023-11-20",
    },
  },
  {
    id: "r3",
    lawTitle: "건설공사 안전관리 지침",
    articleRef: "별표 2",
    lawType: "고시",
    relevance: 72,
    searchHitType: "law_title",
    excerpt:
      "유리 설치 등 고소 작업 구간에는 안전관리자 또는 안전관리 지원 인력을 배치할 수 있다.",
    officialUrl: "https://www.law.go.kr",
    fullText: `(별표 2) 고소·개구부 등 위험구간 안전관리 인력 배치 기준\n\n1. 유리 패널 설치 작업이 있는 경우…\n2. 추락 위험이 있는 작업발판…`,
    meta: {
      agency: "국토교통부",
      effectiveDate: "2023-07-01",
    },
  },
];

export function buildFallbackSummary(query: string): {
  normalizedQuery: string;
  titleTerms: string[];
  bodyTerms: string[];
  domainLabel?: string;
} {
  const q = query.trim();
  const normalizedQuery = q || "법령 검색";

  const hasFire =
    /소방|화재|방화|피난|진입창|구조대|소방관/i.test(normalizedQuery);
  const hasSafety =
    /산업안전|안전보건|안전관리자|고소\s*작업|추락|작업자/i.test(normalizedQuery);
  const hasFallNet =
    /추락\s*방망|추락방망|추락\s*방지\s*망|추락방지망|안전\s*망|안전망/i.test(normalizedQuery);

  const domainLabel = hasFire
    ? "건축법규"
    : hasSafety
      ? "산업안전"
      : undefined;

  const titleTerms: string[] = [];
  const bodyTerms: string[] = [];

  if (hasFire) {
    titleTerms.push(
      "건축법",
      "건축법 시행령",
      "건축물의 피난·방화구조 등의 기준에 관한 규칙",
      "화재예방",
    );
    // "유리"처럼 너무 흔한 단어는 검색어 품질을 떨어뜨려 기본 키워드에서 제외
    bodyTerms.push("소방관진입창", "소방관 진입창", "진입창", "기준", "규격");
  } else if (hasSafety) {
    titleTerms.push("산업안전보건법", "산업안전보건법 시행령");
    if (hasFallNet) {
      // 사용자가 지목한 포인트(추락방망/추락방지망)를 최우선으로 본문 검색어에 배치
      bodyTerms.push(
        "추락방망",
        "추락 방망",
        "추락방지망",
        "추락 방지망",
        "안전망",
        "설치",
        "요건",
      );
    } else {
      bodyTerms.push("안전관리자", "배치", "고소 작업");
    }
  } else {
    // 일반적인 경우: 질문에서 의미 토큰을 뽑아 bodyTerms에 담아줌
    const tokens = Array.from(
      new Set(
        normalizedQuery
          .replace(/[^\p{Script=Hangul}0-9\s]/gu, " ")
          .split(/\s+/)
          .map((t) => t.trim())
          .filter((t) => t.length >= 2)
          .slice(0, 10),
      ),
    );
    bodyTerms.push(...tokens);
  }

  // 중복 제거 + 길이 제한
  const uniq = (arr: string[]) => Array.from(new Set(arr.map((x) => x.trim()).filter(Boolean)));

  return {
    normalizedQuery,
    titleTerms: uniq(titleTerms).slice(0, 8),
    bodyTerms: uniq(bodyTerms).slice(0, 14),
    domainLabel,
  };
}
