# LawScope — 법령 검색 어시스턴트

## 한 번에 실행 (권장)

저장소 루트에서:

```bash
npm install
npm run dev
```

- 웹 UI: `http://localhost:5173` (Vite)
- API: `http://localhost:8787` — 프론트는 개발 시 `/api`를 자동으로 API로 넘깁니다.

## 환경 변수

1. `.env.example`을 복사해 루트에 `.env` 파일을 만듭니다.
2. `GEMINI_API_KEY`에 Google AI Studio 등에서 발급한 키를 넣습니다.  
   키가 없으면 질의 구조화는 **규칙 기반 데모**로 동작하고, 검색 결과 카드는 샘플 데이터입니다.

선택 변수: `GEMINI_MODEL`, `PORT`(기본 8787).

배포 시 프론트만 외부 API를 쓰려면 `web/.env`에 `VITE_API_BASE_URL=https://당신의-API-주소` 를 설정합니다.

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | API + 웹 동시 개발 |
| `npm run dev:api` | API만 |
| `npm run dev:web` | 웹만 (API가 켜져 있어야 검색 동작) |
| `npm run build` | server·web 빌드 |
| `npm start` | 빌드된 API 서버 실행 (`server/dist`) |
