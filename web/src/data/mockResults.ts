import type { LawSearchResult, StructuredQuerySummary } from "@/types/search";

export const MOCK_RESULTS: LawSearchResult[] = [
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

export function buildMockSummary(q: string): StructuredQuerySummary {
  return {
    normalizedQuery:
      q.trim() ||
      "유리 공사 시 안전관리자 배치 및 산업안전보건 관련 요건",
    titleTerms: ["산업안전보건법", "시행령", "안전관리자"],
    bodyTerms: ["유리", "안전관리자", "배치", "고소 작업"],
    domainLabel: "산업안전",
  };
}
