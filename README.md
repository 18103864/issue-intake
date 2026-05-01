# Issue Intake and Smart Summary System

A small full-stack app for triaging support issues. Submit a ticket, get an AI-generated summary and a suggested next action, and watch high-priority items flag themselves for escalation when they sit too long.

## Architecture

Monorepo, two folders.

- `backend/` — Express 5 + Prisma + Supabase Postgres in TypeScript. Small REST API. Calls Claude (`claude-haiku-4-5`) when an issue is created to generate the summary and next action. Falls back to a rules engine if the API key is missing or the call fails.
- `frontend/` — Next.js 16 (App Router) + Tailwind v4 + shadcn/ui + TanStack Query v5. Single-page dashboard. Create, list, filter, update.

The frontend talks to the backend over HTTP. The backend talks to Postgres and Anthropic.

## Setup

You'll need Node 20+, npm, a Supabase project, and (optionally) an Anthropic API key. Without the key, the rules fallback handles AI generation.

```bash
git clone <repo-url>
cd issue-intake
```

### Backend

```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, DIRECT_URL (both from Supabase), ANTHROPIC_API_KEY (optional)
npm install
npx prisma migrate dev --name init
npm run seed
npm run dev   # http://localhost:3000
```

### Frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev   # http://localhost:3001
```

Open http://localhost:3001.

## API endpoints

Base URL: `http://localhost:3000/api`

| Method | Path           | Description                                                            |
| ------ | -------------- | ---------------------------------------------------------------------- |
| POST   | `/issues`      | Create an issue. AI summary and next action are generated on insert.   |
| GET    | `/issues`      | List issues. Supports `?status=`, `?priority=`, `?category=` filters.  |
| GET    | `/issues/:id`  | Get one issue.                                                         |
| PATCH  | `/issues/:id`  | Update one or more fields. AI insights are not regenerated on update.  |
| GET    | `/health`      | Liveness check. Returns `{ ok: true }`.                                |

Every issue response includes a derived `escalated` boolean. It's `true` when priority is `HIGH` or `CRITICAL`, status is `OPEN` or `IN_PROGRESS`, and the issue is older than 24 hours.

### Error responses

Validation errors return HTTP 400 with `{ error: "ValidationError", details: [...] }`. Not-found returns HTTP 404 with `{ error: "NotFound", message }`.

## Key Decisions

**Express 5 + Prisma.** Node + TypeScript is the stack I move fastest in, and the brief left stack choice open. Prisma gives me typed queries, migrations, and DB-level enums without writing SQL ceremony.

**Postgres, not Mongo.** The data is relational. Status, priority, category are exactly the kind of fields you want as indexed columns and DB-level enums. I also wanted Supabase specifically because I've used it before and it removed all local DB setup.

**Singleton Prisma client.** First time I ran `tsx watch` without it, Supabase started rejecting connections inside a minute. Every file save was opening a new pool. The `globalThis` pattern is the standard fix. Worth mentioning because it's the kind of thing that bites you if you forget it.

**Escalation computed on read.** The rule depends on the current time, so storing it would mean a cron job to keep rows accurate. One helper function on the read path costs nothing at this scale and keeps the rule in one place. If I needed to filter by `escalated`, I'd revisit and probably make it a generated column.

**AI on create only.** Regenerating on every PATCH felt wasteful, especially since most updates are status changes that don't affect what the summary should say. The right version is "regenerate when description changes," which I flagged for later. For now, generate-on-create.

**Silent rules fallback.** If Anthropic times out, the user shouldn't see a 502 for what's essentially a nice-to-have field. The rules engine still produces something useful. The fallback gets a `console.warn` so ops can spot a pattern, and the `aiSource` field on the issue makes it visible per-record. In production I'd swap that for structured logs and a counter.

**One dashboard page.** It's one resource, one workflow. A detail route, a create route, and a list route would have meant three views showing the same data. The Dialog handles the detail case and keeps everything in one place.

**TanStack Query.** I needed cache invalidation after mutations, mutation state for the form, and a sensible stale time. Query gives you all three with a provider. SWR would have been fine. Hand-rolled hooks would not have been, not in the time I had.

## With more time

- Auth (Supabase Auth or NextAuth) and per-user issue scoping.
- Tests. Unit tests for `withEscalation` and the rules engine, integration tests for the routes, a Playwright smoke test for the dashboard.
- Dockerfile + docker-compose for one-command local dev.
- Supabase Realtime so the dashboard updates without refetching.
- Structured logging (pino) with request IDs.
- Rate limiting on `POST /api/issues` to protect the Claude call.
- CI: GitHub Actions running `tsc`, the test suite, and a Prisma migrate dry-run on PR.
- Regenerate AI insights when the description actually changes on update.
- A queue (BullMQ or Supabase queue) for the Claude call so creates aren't blocked on the model.
- Move the Anthropic call to a streaming SSE endpoint so the frontend can show progressive output.

## Sample requests

```bash
# Create an issue (AI insights generated automatically)
curl -X POST http://localhost:3000/api/issues \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Login broken on Safari",
    "description": "Users cannot log in via Safari 17. Button is unresponsive.",
    "priority": "HIGH",
    "category": "auth"
  }'

# List all issues
curl http://localhost:3000/api/issues

# Filter
curl "http://localhost:3000/api/issues?status=OPEN&priority=HIGH"

# Get one
curl http://localhost:3000/api/issues/<id>

# Update status
curl -X PATCH http://localhost:3000/api/issues/<id> \
  -H "Content-Type: application/json" \
  -d '{"status": "IN_PROGRESS"}'

# Validation error example (returns 400)
curl -X POST http://localhost:3000/api/issues \
  -H "Content-Type: application/json" \
  -d '{}'
```