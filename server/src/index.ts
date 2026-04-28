import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadedEnvPaths: string[] = [];
for (const p of [resolve(__dirname, "../../.env"), resolve(__dirname, "../.env")]) {
  if (existsSync(p)) {
    loadEnv({ path: p });
    loadedEnvPaths.push(p);
  }
}
import cors from "cors";
import express from "express";

import type { SearchBody } from "./searchHandler.js";
import { handleSearch } from "./searchHandler.js";
import { fetchLawDetail } from "./services/nationalLawOpenApi.js";

const PORT = Number(process.env.PORT) || 8787;
const app = express();

app.use(
  cors({
    origin: [
      /^http:\/\/localhost:\d+$/,
      /^http:\/\/127\.0\.0\.1:\d+$/,
    ],
    credentials: false,
  }),
);
app.use(express.json({ limit: "1mb" }));

function maskOc(v: string | undefined): string | null {
  const s = v?.trim();
  if (!s) return null;
  if (s.length <= 4) return `${"*".repeat(s.length)}`;
  const head = s.slice(0, 2);
  const tail = s.slice(-2);
  return `${head}${"*".repeat(Math.max(0, s.length - 4))}${tail}`;
}

app.get("/api/health", (_req, res) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const ocRaw = process.env.LAW_GO_KR_OC?.trim();
  const lawGoKrOcConfigured = Boolean(ocRaw);
  const geminiModelRaw = process.env.GEMINI_MODEL?.trim();

  res.json({
    ok: true,
    geminiConfigured,
    geminiModel: geminiModelRaw?.length ? geminiModelRaw : null,
    lawGoKrOcConfigured,
    lawGoKrOcPreview: maskOc(ocRaw),
    lawGoKrOcLength: ocRaw?.length ?? 0,
    envFilesLoaded: loadedEnvPaths,
  });
});

app.post("/api/search", async (req, res) => {
  try {
    const body = req.body as SearchBody;
    const out = await handleSearch(body, {
      geminiApiKey: process.env.GEMINI_API_KEY?.trim(),
      geminiModel: process.env.GEMINI_MODEL?.trim(),
      lawGoKrOc: process.env.LAW_GO_KR_OC?.trim(),
    });
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({
      error: e instanceof Error ? e.message : "internal_error",
    });
  }
});

app.get("/api/law/:lawId", async (req, res) => {
  const oc = process.env.LAW_GO_KR_OC?.trim();
  if (!oc) {
    res.status(400).json({
      error: "LAW_GO_KR_OC_missing",
    });
    return;
  }
  const lawId = String(req.params.lawId ?? "").trim();
  try {
    const out = await fetchLawDetail({ oc, lawId });
    res.json({ ok: true, ...out });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "national_law_api_failed";
    res.status(500).json({ ok: false, error: msg });
  }
});

app.listen(PORT, () => {
  const g = Boolean(process.env.GEMINI_API_KEY?.trim());
  const oc = Boolean(process.env.LAW_GO_KR_OC?.trim());
  console.log(`[law-scope-server] http://localhost:${PORT}`);
  console.log(
    `  GEMINI_API_KEY: ${g ? "loaded" : "missing (rules-based preprocess)"}`,
  );
  console.log(
    `  LAW_GO_KR_OC: ${oc ? "loaded (national law list API)" : "missing (mock list)"}`,
  );
  console.log(
    `  GEMINI_MODEL: ${process.env.GEMINI_MODEL?.trim() || "(default in code)"}`,
  );
});
