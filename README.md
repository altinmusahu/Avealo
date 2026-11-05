# Avealo

Travel eSIM site and account area for Avealo, built with Next.js (App Router), TypeScript and CSS Modules.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
```

## Structure

Components hold markup only; every stylesheet lives under `styles/`, in a folder that mirrors `components/`.

```
app/                 routes only (pages, layouts, API route handlers)
  (site)/            public pages sharing the site header + footer:
                     /, /plans, /plans/[slug], /help, /contact, /devices
components/
  ui/                shared primitives: Logo, CodeTile, Badge, Breadcrumb, Accordion,
                     Toast, CopyButton, icons
  layout/            SiteHeader, SiteFooter, AccountNav
  marketing/         landing sections: Hero, BrandScene, HowItWorks, AppShowcase,
                     PhoneMockup, Destinations, AppPromo, Plans, FinalCta, CtaBanner
  plans/             plan catalogue (filters, cards) and plan detail sections
  auth/  account/  esim/  settings/
styles/
  globals.css        imports tokens.css, base.css, utilities.css
  tokens.css         brand colours, gradients, radii, shadows (the only place hex values live)
  base.css           reset and typography defaults
  utilities.css      .container, .display, .accent, .eyebrow, .btn, scroll reveal
  ui/ layout/ marketing/ auth/ account/ esim/ settings/   one *.module.css per component
  pages/             page-level styles for app routes
public/brand/        Avealo logo mark (small and large PNG)
lib/content.ts       landing copy, nav and footer links; values in [BRACKETS] are design placeholders
lib/catalogue.ts     the 26 destinations / super plans behind /plans (swap for the plans tables later)
lib/help.ts          help-centre articles · lib/devices.ts  eSIM-compatible phone lists
lib/account/mock.ts  mock data for the account area (swap for services later)
```

Fonts: Montserrat (headlines), Inter (body) and JetBrains Mono (eyebrows, codes), loaded via `next/font`. Headlines put their second line in `<span className="accent">`, which renders the brand gradient.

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

The contact form posts to `/api/contact` (`server/modules/support/`). It emails the support inbox set in `SUPPORT_EMAIL` (defaults to `support@avealo.example`) with the customer as Reply-To, and allows 5 messages per IP every 10 minutes. The limiter lives in memory, so move it to a shared store once the app runs on more than one instance.

`/robots.txt` and `/sitemap.xml` come from `app/robots.ts` and `app/sitemap.ts`. Both are generated at build time and use `SITE_URL` (e.g. `https://avealo.com`; defaults to `http://localhost:3000`), so set it in the build environment. The sitemap lists only public pages: home, plans, every plan page, devices, help and contact.
