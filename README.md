# Krikbuzz Live

Real-time cricket match centre built with Next.js, Express, WebSockets, TypeScript, SQLite/PostgreSQL, and Redis.

## Features

- Live score and ball-by-ball match updates
- Synchronous missed-ball replay for WebSocket reconnections
- Over-range predictions and live fan leaderboard
- Grounded AI commentary and match Q&A
- AI-assisted or deterministic fan-chat moderation
- Fan, admin, and match-simulator workflows
- Optional Redis Pub/Sub for horizontal scaling
- SQLite local persistence with PostgreSQL support

## Tech Stack

| Area | Technology |
|---|---|
| Frontend | Next.js 15, React, TypeScript, Tailwind CSS, Zustand, TanStack Query |
| Backend | Express 5, TypeScript, `ws`, Zod, JWT, bcrypt |
| Data | SQLite (Node.js built-in), PostgreSQL/Prisma, Redis |
| Shared code | Shared TypeScript DTOs and event contracts |
| Testing | Node.js test runner and TypeScript/TSX |

## Project Structure

```text
.
├── apps/
│   ├── api/       # Express API, WebSocket server, simulator, and services
│   └── web/       # Next.js web application
├── packages/
│   └── shared/    # Shared types and contracts
├── prisma/        # PostgreSQL schema
├── tests/         # Unit, integration, contract, and load tests
├── docker-compose.yml
└── .env.example
```

## Requirements

- Node.js 22.13 or newer
- npm
- Docker and Docker Compose for PostgreSQL/Redis (optional)

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

   The default SQLite configuration requires no external database. Replace `JWT_SECRET` and the admin credentials for a production deployment.

3. Build the shared workspace:

   ```bash
   npm run build --workspace=@krikbuzz/shared
   ```

4. Start the development servers:

   ```bash
   npm run dev
   ```

- Web app: http://localhost:3000
- API: http://localhost:4000
- WebSocket: `ws://localhost:4000/ws?matchId=demo&since=0`

The default seed admin is `admin@krikbuzz.live` / `Admin@Krikbuzz2026`. Change these values in `.env` before deploying.

## Docker

To start PostgreSQL and Redis:

```bash
docker compose up -d postgres redis
```

Then set `DB_PROVIDER=postgres`, `DATABASE_URL`, and `REDIS_URL` in `.env`, and initialize Prisma:

```bash
npm run prisma:generate
npm run prisma:push
```

## Testing

```bash
npm test                 # Cricket scoring and prediction tests
npm run test:integration # API, auth, RBAC, chat, AI, and replay tests
npm run test:contract    # API contract tests
npm run test:all         # Unit, integration, and contract tests
npm run test:load        # Load test (run with the API running)
```

## Environment

Key settings are documented in [`.env.example`](.env.example):

- `DB_PROVIDER=sqlite` or `postgres`
- `SQLITE_PATH` for local SQLite storage
- `DATABASE_URL` for PostgreSQL
- `REDIS_URL` for Redis Pub/Sub and distributed rate limiting
- `OPENROUTER_API_KEY` or `GEMINI_API_KEY` for AI features
- `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`

AI keys are optional. When no provider is configured, deterministic fallbacks are used for commentary, match Q&A, and moderation.

## Engineering Guarantees

- Missed deliveries are read and replayed before the socket is registered for live events, preventing a reconnect gap.
- Deliveries are persisted and broadcast before asynchronous commentary is generated.
- Match answers use stored match data for numbers rather than asking the AI to fabricate statistics.
- Unsupported match questions are refused.
- Redis-backed Pub/Sub and sliding-window rate limiting can be enabled for multi-instance deployments.

## Deploy to Vercel (Frontend)

Deploy `apps/web` to Vercel:

1. Import this repository into Vercel.
2. Set **Root Directory** to `apps/web`.
3. Keep default build/install overrides empty — [`apps/web/vercel.json`](apps/web/vercel.json) automatically installs workspace dependencies from the repo root and builds `@krikbuzz/shared` before `@krikbuzz/web`.
4. Add environment variables:
   - `NEXT_PUBLIC_API_URL` (e.g. `https://your-api.railway.app`)
   - `NEXT_PUBLIC_WS_URL` (e.g. `wss://your-api.railway.app`)

Deploy `apps/api` separately on a persistent Node.js host (Railway, Render, Fly.io, or Docker) because the match simulator and WebSocket server require a long-running process.
