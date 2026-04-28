/** Gemini responseJsonSchema + Ajv 검증용 (프로젝트 요구 스키마와 동일 구조) */
export const LAW_QUERY_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    original_query: { type: "string", minLength: 1 },
    normalized_query: { type: "string", minLength: 1 },
    user_intent: { type: "string", minLength: 1 },
    domain: {
      type: "string",
      enum: [
        "건설안전",
        "산업안전",
        "건축법규",
        "건축성능",
        "시설기준",
        "환경규제",
        "노동규정",
        "일반법령",
      ],
    },
    entities: {
      type: "array",
      items: { type: "string", minLength: 1 },
      minItems: 1,
    },
    action_or_requirement: { type: "string", minLength: 1 },
    law_title_candidates: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    title_search_terms: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    body_search_terms: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    synonyms: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    filters: {
      type: "object",
      additionalProperties: false,
      properties: {
        agency_candidates: {
          type: "array",
          items: { type: "string", minLength: 1 },
        },
        law_type_candidates: {
          type: "array",
          items: {
            type: "string",
            enum: [
              "법률",
              "시행령",
              "시행규칙",
              "행정규칙",
              "고시",
              "별표",
              "해설/기준불명",
            ],
          },
        },
      },
      required: ["agency_candidates", "law_type_candidates"],
    },
    search_mode: {
      type: "string",
      enum: ["law_title", "law_body", "both"],
    },
    uncertainty: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    result_must_include: {
      type: "array",
      items: { type: "string", minLength: 1 },
      minItems: 4,
    },
  },
  required: [
    "original_query",
    "normalized_query",
    "user_intent",
    "domain",
    "entities",
    "action_or_requirement",
    "law_title_candidates",
    "title_search_terms",
    "body_search_terms",
    "synonyms",
    "filters",
    "search_mode",
    "uncertainty",
    "result_must_include",
  ],
} as const;
