import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    proxy: {
      "/api": {
        // dev API 프록시. 기본은 8787이지만, 포트 충돌 시 환경변수로 바꿀 수 있음.
        // 예) Windows PowerShell:
        //   $env:VITE_API_PROXY_TARGET="http://127.0.0.1:8788"; npm run dev
        target:
          process.env.VITE_API_PROXY_TARGET?.trim() ||
          `http://127.0.0.1:${process.env.VITE_API_PORT?.trim() || "8787"}`,
        changeOrigin: true,
      },
    },
  },
});
