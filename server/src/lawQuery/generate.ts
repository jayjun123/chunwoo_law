import { GoogleGenAI } from "@google/genai";
import { buildLawQueryPrompt } from "./prompt.js";
import { LAW_QUERY_JSON_SCHEMA } from "./schema.js";
import {
  validateStructuredLawQuery,
  type StructuredLawQuery,
} from "./validate.js";

const MAX_HINT = 1500;

function modeHintFromUi(mode: string): string {
  switch (mode) {
    case "law_title":
      return "사용자가 법령명·제목 검색을 우선하도록 선택했습니다. search_mode는 가능하면 law_title 또는 both.";
    case "law_body":
      return "사용자가 본문·조문 검색을 우선하도록 선택했습니다. search_mode는 가능하면 law_body 또는 both.";
    default:
      return "사용자가 법령명과 본문을 함께 검색하도록 선택했습니다. search_mode는 both가 자연스러우면 both.";
  }
}

export async function generateStructuredLawQuery(
  userQuery: string,
  uiMode: string,
  options: { apiKey: string; model?: string },
): Promise<StructuredLawQuery> {
  const modelId = options.model ?? "gemini-2.0-flash";
  const ai = new GoogleGenAI({ apiKey: options.apiKey });

  let currentPrompt = buildLawQueryPrompt(
    userQuery,
    modeHintFromUi(uiMode),
  );
  let lastRaw = "";
  let lastErrors: string[] = [];

  for (let retry = 0; retry <= 1; retry++) {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: currentPrompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: LAW_QUERY_JSON_SCHEMA,
        temperature: 0,
      },
    });

    lastRaw = (response.text ?? "").trim();

    if (!lastRaw) {
      lastErrors = ["empty_model_response"];
    } else {
      try {
        const parsed: unknown = JSON.parse(lastRaw);
        const validated = validateStructuredLawQuery(parsed);
        if (validated.ok) return validated.value;
        lastErrors = validated.errors;
      } catch {
        lastErrors = ["json_parse_failed"];
      }
    }

    if (retry === 0) {
      const hint =
        lastErrors.join(", ").length > MAX_HINT
          ? `${lastErrors.join(", ").slice(0, MAX_HINT)}...(truncated)`
          : lastErrors.join(", ");
      currentPrompt += `\n\n[시스템 경고: 이전 시도에서 검증 오류가 발생했습니다. 수정하여 다시 작성하세요.]\n오류 내역: ${hint}`;
    }
  }

  throw new Error(
    `structured_law_query_failed: ${lastErrors.join(", ") || "unknown"}`,
  );
}
