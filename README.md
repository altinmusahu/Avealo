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

## Backend

API lives in `app/api/**/route.ts`; the logic behind it in `server/`:

- `server/modules/<entity>/` — `*.schema.ts` (zod input), `*.types.ts`, `*.repository.ts` (Prisma only), `*.service.ts` (business rules)
- `server/container.ts` — wires repositories into services
- `server/core/` — domain errors, `route()` wrapper (error → JSON, CSRF origin check), pagination

Responses are `{ data }` / `{ data, meta }` on success and `{ error: { code, message, details? } }` on failure.

Auth uses an opaque session token in an httpOnly, SameSite=Lax cookie (`__Host-` prefixed in production); only its SHA-256 hash is stored in `sessions`. Passwords are hashed with scrypt.

Pages: `/login` (plus `/login?staff=1` for admins), `/sign-up`, `/verify-email` (6-digit code, 10-minute expiry, 60 s resend cooldown) and the signed-in area under `/account`. Account pages call `requireAccountUser()`, which redirects anonymous users to log in and unverified ones to `/verify-email`.

Emails go through the `Mailer` in `server/container.ts`. In development it's `ConsoleMailer`, which prints them (including verification codes) to the `npm run dev` terminal. Replace it with a real provider before launch.
