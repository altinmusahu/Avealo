# Route66 eSIM

Marketing site for Route66 eSIM, built with Next.js (App Router), TypeScript and CSS Modules.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
```

## Structure

- `app/` — root layout (fonts, metadata), global tokens in `globals.css`, the page
- `components/` — one component per section (`Hero`, `Destinations`, `HowItWorks`, `Plans`, `Cta`, `Footer`) plus `Navbar`, `BoardingPass`, `Phone`
- `lib/content.ts` — all copy and plan data; values in `[BRACKETS]` are placeholders from the design
- `lib/pattern.ts` — seeded barcode / QR patterns (deterministic, so SSR and client markup match)

Fonts: Archivo (variable width axis for the extra-wide display), Instrument Serif italic, JetBrains Mono — loaded via `next/font`.

## Database

PostgreSQL via Prisma 7. Schema in `prisma/schema.prisma`, migrations in `prisma/migrations/`, connection URL in `.env` (see `.env.example`), client in `lib/db.ts`.

```bash
cp .env.example .env   # then set DATABASE_URL
npm run db:deploy      # apply migrations
npm run db:migrate     # after editing schema.prisma: create + apply a new migration
npm run db:studio      # browse data
```

`prisma/migrations/20261102000000_init/migration.sql` is plain SQL and can also be run directly with `psql -f`.
