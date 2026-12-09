# Claude handoff: English Exam Prep

## Product
A Korean-language web app for preparing middle-school (grade 8) English exam worksheets. It creates and stores study sheets, vocabulary and grammar materials, reading/writing practice, tests, answer keys, and school-specific mock exams. Student and teacher output are separated. The web interface is React + Vite; the API is Express; persistent records use PostgreSQL via Drizzle.

## What is included
- The full tracked pnpm workspace source, including the web app, API server, database schemas, OpenAPI contract and generated clients/Zod validators, shared AI integration package, and workspace scripts.
- The auxiliary Replit mockup-sandbox package is retained because it is part of the workspace lockfile; it is not required by the user-facing app.
- `public/fonts/` and its font license are included.

## Not included
- Replit secrets or any `.env` values. No credentials are embedded in this archive.
- PostgreSQL records / saved worksheets, uploaded files in `attached_assets/`, `node_modules`, build output, caches, or Git history. Database schema source is included, but application data must be exported and migrated separately if it is needed.

## Required external configuration
Configure these in the destination's secret/environment manager; do not commit their values:
- `DATABASE_URL`: a PostgreSQL database for the destination app.
- `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`: the app currently uses Replit's OpenAI-compatible integration. Outside Replit, configure an OpenAI-compatible provider endpoint and credentials supported by that provider.
- `PORT` and `BASE_PATH`: the API and Vite require these at startup/build time. In this workspace the Replit web port is `24363`, API port is `8080`, and app base path is `/`.

## Local development
Use Node.js 24.x and pnpm 10.x (the versions used to prepare this source bundle).

1. Install dependencies from the workspace root: `pnpm install`.
2. Create/provision a PostgreSQL database and set `DATABASE_URL` plus the AI integration variables above.
3. Start the API in one terminal: `PORT=8080 pnpm --filter @workspace/api-server run dev`.
4. Start the web app in another terminal: `PORT=24363 BASE_PATH=/ pnpm --filter @workspace/english-exam-prep run dev`.
5. The frontend calls `/api`. Replit routes that path to the API automatically; on another host, configure a development proxy and production reverse proxy so `/api/*` reaches the API service on port 8080.

Do not run schema push against a production or valuable database without reviewing the target and planned changes. For a fresh development database, inspect `lib/db/src/schema/` and `lib/db/drizzle.config.ts` first, then use `pnpm --filter @workspace/db run push` if appropriate.

## Important source-of-truth and product constraints
- `lib/api-spec/openapi.yaml` is the API contract source of truth. After changing it, run `pnpm --filter @workspace/api-spec run codegen`, then typecheck.
- Keep print and direct PDF download as separate actions. Preserve the A4 page-by-page layout, embedded/self-hosted Korean font, and distinct student/teacher exports.
- The vocabulary test asks for the Korean meaning and expects the English word; the worksheet's full vocabulary list is in scope.
- Keep the English reading quiz at exactly 10 questions.
- Existing records and saved worksheet material should be preserved when adding new generated sections.

## Suggested first prompt for Claude

> Continue development from this existing English Exam Prep codebase. First inspect the full project and this handoff, then report the architecture, required external services, and any migration blockers. Do not rewrite the app from scratch or remove existing features. Keep the pnpm workspace structure, PostgreSQL/Drizzle data model, OpenAPI contract and generated-client workflow intact. Before changing anything, make the app runnable outside Replit by adding the required local `/api` proxy and deployment routing, while preserving current Replit support. Never put credentials or student worksheet data into source control. Ask me before any destructive database operation. Run typecheck and a production build after changes.
