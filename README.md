# Route66 eSIM

Travel eSIM store: website, REST API (`/api/v1`) and background worker.

| Path               | What                                                          |
| ------------------ | ------------------------------------------------------------- |
| `apps/web`         | Next.js — landing page, account area, REST API               |
| `apps/worker`      | Node process running background jobs (pg-boss)                |
| `packages/db`      | Prisma 7 schema, migrations, seed, client                     |
| `packages/core`    | Business logic: services, repositories, providers, jobs, env |
| `packages/shared`  | Zod schemas, DTOs, enums — safe to import from React Native  |
| `packages/config`  | Shared tsconfig / ESLint config                               |

## Local setup

Requires Node 22+, pnpm 12, Docker.

```bash
pnpm install
cp .env.example .env          # then fill BETTER_AUTH_SECRET and the Stripe test keys
pnpm db:up                    # Postgres 16 on localhost:5433
pnpm db:migrate               # apply migrations
pnpm db:seed                  # catalogue, test coupon, admin user (idempotent)
pnpm dev                      # web on :3000 + worker
```

Checks: `pnpm typecheck && pnpm lint && pnpm test`.
