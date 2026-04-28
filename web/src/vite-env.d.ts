/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 비우면 동일 출처 `/api` + Vite 프록시(개발) */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
