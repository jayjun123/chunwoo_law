import { createRequire } from "node:module";
import type { ErrorObject } from "ajv";
import { LAW_QUERY_JSON_SCHEMA } from "./schema.js";

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Ajv = require("ajv") as typeof import("ajv").default;

const schemaForAjv = JSON.parse(JSON.stringify(LAW_QUERY_JSON_SCHEMA)) as object;

const ajv = new Ajv({ allErrors: true, strict: true });
const validateAjv = ajv.compile(schemaForAjv);

const REQUIRED_SNIPPETS = [
  "법령명",
  "조문번호 또는 별표번호",
  "원문 발췌",
  "공식 링크",
] as const;

function isNonEmptyString(s: unknown): s is string {
  return typeof s === "string" && s.trim().length > 0;
}

function stringArrayElements(
  arr: unknown,
): string[] | null {
  if (!Array.isArray(arr)) return null;
  const out: string[] = [];
  for (const v of arr) {
    if (!isNonEmptyString(v)) return null;
    out.push(v.trim());
  }
  return out;
}

export type StructuredLawQuery = {
  original_query: string;
  normalized_query: string;
  user_intent: string;
  domain: string;
  entities: string[];
  action_or_requirement: string;
  law_title_candidates: string[];
  title_search_terms: string[];
  body_search_terms: string[];
  synonyms: string[];
  filters: {
    agency_candidates: string[];
    law_type_candidates: string[];
  };
  search_mode: "law_title" | "law_body" | "both";
  uncertainty: string[];
  result_must_include: string[];
};

function formatAjvError(e: ErrorObject): string {
  return `${e.instancePath || "/"} ${e.message ?? ""}`.trim();
}

export function validateStructuredLawQuery(data: unknown):
  | { ok: true; value: StructuredLawQuery }
  | { ok: false; errors: string[] } {
  if (!validateAjv(data)) {
    const errs = (validateAjv.errors ?? []).map(formatAjvError);
    return { ok: false, errors: errs };
  }

  const d = data as Record<string, unknown>;
  const errors: string[] = [];

  const check = (key: string, val: unknown) => {
    if (!isNonEmptyString(val)) errors.push(`${key}_empty`);
  };
  check("original_query", d.original_query);
  check("normalized_query", d.normalized_query);
  check("user_intent", d.user_intent);
  check("action_or_requirement", d.action_or_requirement);

  const entities = stringArrayElements(d.entities);
  if (!entities?.length) errors.push("entities_empty");

  const titleTerms = stringArrayElements(d.title_search_terms);
  const bodyTerms = stringArrayElements(d.body_search_terms);
  if (!titleTerms) errors.push("title_search_terms_invalid");
  if (!bodyTerms) errors.push("body_search_terms_invalid");
  if (
    titleTerms &&
    bodyTerms &&
    titleTerms.length === 0 &&
    bodyTerms.length === 0
  ) {
    errors.push("both_search_term_arrays_empty");
  }

  if (!stringArrayElements(d.law_title_candidates)) {
    errors.push("law_title_candidates_invalid");
  }
  if (!stringArrayElements(d.synonyms)) errors.push("synonyms_invalid");
  const unc = stringArrayElements(d.uncertainty);
  if (!unc) errors.push("uncertainty_invalid");

  const rmi = stringArrayElements(d.result_must_include);
  if (!rmi?.length) errors.push("result_must_include_empty");
  else {
    const joined = rmi.join(" ");
    for (const req of REQUIRED_SNIPPETS) {
      if (!joined.includes(req)) {
        errors.push(`result_must_include_missing:${req}`);
      }
    }
  }

  const filters = d.filters as Record<string, unknown> | undefined;
  if (!filters || typeof filters !== "object") errors.push("filters_missing");
  else {
    if (!stringArrayElements(filters.agency_candidates)) {
      errors.push("agency_candidates_invalid");
    }
    if (!Array.isArray(filters.law_type_candidates)) {
      errors.push("law_type_candidates_invalid");
    }
  }

  const mode = d.search_mode;
  if (mode !== "law_title" && mode !== "law_body" && mode !== "both") {
    errors.push("search_mode_invalid");
  }

  if (errors.length) return { ok: false, errors };

  const value: StructuredLawQuery = {
    original_query: (d.original_query as string).trim(),
    normalized_query: (d.normalized_query as string).trim(),
    user_intent: (d.user_intent as string).trim(),
    domain: d.domain as string,
    entities: entities!,
    action_or_requirement: (d.action_or_requirement as string).trim(),
    law_title_candidates: stringArrayElements(d.law_title_candidates)!,
    title_search_terms: titleTerms!,
    body_search_terms: bodyTerms!,
    synonyms: stringArrayElements(d.synonyms)!,
    filters: {
      agency_candidates: stringArrayElements(
        (filters as { agency_candidates: unknown }).agency_candidates,
      )!,
      law_type_candidates: (filters as { law_type_candidates: string[] })
        .law_type_candidates,
    },
    search_mode: d.search_mode as StructuredLawQuery["search_mode"],
    uncertainty: unc!,
    result_must_include: rmi!,
  };

  return { ok: true, value };
}
