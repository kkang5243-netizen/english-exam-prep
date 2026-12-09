# 배포·이전 안내 (Replit 없이 실행)

## 구성
브라우저 → 단일 Node 서비스(Express): `/`는 빌드된 화면, `/api/...`는 API → PostgreSQL(Neon)
이미지·PDF 업로드는 서버가 받아 바로 OpenAI로 인식하고 파일은 저장하지 않으므로 별도 파일 저장소가 필요 없습니다.

| 단계 | 명령 |
|---|---|
| 설치 | `pnpm install --frozen-lockfile --prod=false` (Render에는 pnpm이 이미 있음. `npm install -g`는 읽기 전용 오류로 실패) |
| 빌드 | `pnpm run build:node` |
| DB 스키마 | `pnpm run db:push` (빈 DB에 테이블 생성. 기존 데이터를 지우지 않음. `push-force` 금지) |
| 시작 | `pnpm run start:node` |
| 상태 확인 | `GET /api/healthz` |

루트 `build`는 기존 그대로입니다(mockup-sandbox 타입 오류 때문에 실패하므로 배포에는 `build:node` 사용).

## 비밀값 (Render 화면에 입력)
| 이름 | 설명 |
|---|---|
| `DATABASE_URL` | Neon **새 프로젝트**의 연결 주소(Connection pooling 끈 것). ELT 앱 DB와 공유하지 않음 |
| `OPENAI_API_KEY` | OpenAI API 키. 사용 모델: gpt-5.4, gpt-5.4-mini |

Replit에서는 기존 `AI_INTEGRATIONS_OPENAI_*` 값이 그대로 우선 사용됩니다.

## 배포 순서 (무료)
1. Neon → New Project(이름 `english-exam-prep`, Singapore) → Connect → pooling 끈 주소 복사.
2. Render → + New → Blueprint → 이 저장소 → `DATABASE_URL`, `OPENAI_API_KEY` 입력 → Apply.
3. `https://<서비스이름>.onrender.com/api/healthz`가 `{"status":"ok"}`인지 확인.

## 기존 자료 이전 (Replit 앱은 끄지 않은 채)
이 앱의 학습지·시험지·폴더는 모두 Replit의 PostgreSQL에 있습니다(브라우저 저장 아님).
새 앱이 한 번 배포되어 Neon에 빈 테이블이 만들어진 뒤 진행합니다.

1. Replit 프로젝트 → **Shell** 탭에서 백업 파일 생성(원본은 바뀌지 않음):
   ```bash
   pg_dump --data-only --no-owner --no-privileges "$DATABASE_URL" > exam-backup.sql
   ls -lh exam-backup.sql
   ```
   이 파일은 Replit Files에서 내려받아 따로 보관해 두세요.
2. 같은 Shell에서 Neon으로 복원(따옴표 안에 Neon 주소를 붙여 넣기. 화면 공유·채팅에 올리지 않기):
   ```bash
   psql "Neon_연결_주소" -v ON_ERROR_STOP=1 -f exam-backup.sql
   ```
3. 새 주소에서 저장된 워크시트·시험지·학교별 모의고사·폴더 수가 Replit과 같은지 확인.
4. 확인 전까지 Replit 앱·DB를 삭제하지 않습니다.

복원은 **새로 만든 빈 Neon DB에 한 번만** 실행합니다. 새 앱에서 시험 삼아 저장한 자료가 있으면 번호가 겹쳐 오류가 날 수 있으니, 이전 전에는 새 앱에 저장하지 마세요.

## 로컬 개발
```bash
PORT=8080 pnpm --filter @workspace/api-server run dev                       # 터미널 1
API_PROXY_TARGET=http://localhost:8080 PORT=3000 BASE_PATH=/ pnpm --filter @workspace/english-exam-prep run dev   # 터미널 2
```

## 이번에 바꾼 것
- `lib/integrations-openai-ai-server/src/config.ts`(추가) 및 client 3곳: Replit 키가 없으면 `OPENAI_API_KEY` 사용, 주소 미지정 시 OpenAI 기본 주소.
- `artifacts/api-server/src/app.ts`: 빌드된 화면 제공 + 화면 경로 처리(`/api` 제외).
- `artifacts/english-exam-prep/vite.config.ts`: `API_PROXY_TARGET`이 있을 때만 개발용 `/api` 프록시.
- 루트 스크립트 `build:node`/`start:node`/`db:push`, `render.yaml`, `.env.example`, `DEPLOY.md`.
- 기능·화면·데이터 구조·OpenAPI 계약은 바꾸지 않았습니다. Replit 실행 방식도 유지됩니다.
