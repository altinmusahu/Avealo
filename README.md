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
                     /, /esim/, /esim/[slug]/, /faq/, /contact/, /compatible-devices/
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
lib/catalogue.ts     the 26 destinations / super plans behind /esim/ (swap for the plans tables later)
lib/help.ts          help-centre articles · lib/devices.ts  eSIM-compatible phone lists
lib/account/mock.ts  mock data for the account area (swap for services later)
```

Fonts: Montserrat (headlines), Inter (body) and JetBrains Mono (eyebrows, codes), loaded via `next/font`. Headlines put their second line in `<span className="accent">`, which renders the brand gradient.

## SEO

- **URLs** live in `lib/routes.ts` (`ROUTES`, `esimPath(slug)`). Every path ends in `/` (`trailingSlash: true`); old URLs (`/plans`, `/devices`, `/help`…) 301/308-redirect in `next.config.ts`.
- **Titles and descriptions** for fixed pages are edited in `PAGE_SEO` in `lib/seo.ts`; pages call `pageMetadata("faq")` (or `buildMetadata({...})` for destination pages), which sets the canonical, robots, Open Graph and Twitter tags.
- **Indexing is off until launch.** Every page renders `noindex, follow` unless `SITE_INDEXABLE=true` is set in the environment. Set it in production when the site is ready to rank.
- **Structured data**: builders in `lib/schema.ts`, rendered with `<JsonLd>`. `<Breadcrumb>` emits its own `BreadcrumbList`.
- **Sitemap / robots**: `app/sitemap.ts` (add a page's key to `PAGES` when it's built; destinations are added automatically) and `app/robots.ts`.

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

Emails go through the `Mailer` in `server/container.ts`:

- `RESEND_API_KEY` set → real email via Resend, sent from `MAIL_FROM` (e.g. `Avealo <hello@avealo.com>`). The domain must be verified in Resend; without `MAIL_FROM` it uses Resend's test sender `onboarding@resend.dev`, which only delivers to your own Resend account address.
- no key → `ConsoleMailer`, which prints emails (including verification codes) to the `npm run dev` terminal.

If sending fails, the API answers `503 EMAIL_NOT_SENT` and the unsent verification code is discarded, so "resend code" works straight away.

After verifying, people land on the plan they picked (`/sign-up?plan=japan-5gb` → `/plans/japan`), on `/plans` if they didn't pick one, or back where they were heading (`/verify-email?next=…`).

The contact form posts to `/api/contact` (`server/modules/support/`). It emails the support inbox set in `SUPPORT_EMAIL` (defaults to `support@avealo.example`) with the customer as Reply-To, and allows 5 messages per IP every 10 minutes. The limiter lives in memory, so move it to a shared store once the app runs on more than one instance.

`/robots.txt` is the static file `app/robots.txt` (edit it directly; it names `https://avealo.com`). `/sitemap.xml` is generated by `app/sitemap.ts` at build time and uses `SITE_URL`, which defaults to `https://avealo.com`; set it in the build environment only if the domain changes. The sitemap lists only public pages: home, plans, every plan page, devices, help and contact.

## Admin panel

The admin panel lives in `app/admin` but is only served on its own host, **adminpanel.avealo.com** (locally: http://adminpanel.localhost:3000 — `*.localhost` resolves to your machine, no hosts-file edit needed). `proxy.ts` rewrites that host's paths onto `app/admin` (`/orders/` → `app/admin/(panel)/orders`), allows only `/api/admin/*` as its API, and answers 404 for `/admin` and `/api/admin` on every other host. Change the hostnames with `ADMIN_HOSTS` (comma-separated, no scheme or port).

Protection is layered; no layer relies on another:

- **proxy.ts** — host gating, redirect to `/login/` when there's no session cookie, `noindex` / no-framing headers, a disallow-all `robots.txt`.
- **Pages** — every page calls `requireAdminPage()` (host + valid session + verified `ADMIN` role, checked in the database on each request).
- **API** — every route is wrapped in `adminRoute()` (host + `requireAdmin()` + required same-site `Origin` on writes + an `[admin]` log line per write).
- **Sessions** — the session cookie is host-only, so a session from avealo.com never reaches the admin host. Admin sign-in (`/api/admin/auth/login`) only accepts verified admins (others get the same "invalid email or password"), is rate-limited to 10 attempts per IP per 15 minutes, and issues a browser-session cookie the server expires after 12 hours. Changing someone's role signs them out everywhere.

Setup:

1. Apply the `archivedAt` column for plans: `npm run db:migrate` (or `npx prisma db push` if the database was created with `db push`).
2. Make yourself an admin (an existing, email-verified account): `UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';` — or use `npm run db:studio`.
3. Refunds and cancelling open payments call Stripe and need `STRIPE_SECRET_KEY`; without it those actions explain that Stripe isn't configured.

Not connected yet (shown disabled in the UI): syncing usage and importing plans from the eSIM provider. "Retry fulfilment" and "Replay event" put records back in the queue (`PENDING` / `RECEIVED`) for the fulfilment and webhook workers to pick up.

## Password reset

"Forgot password?" on `/login` → `/forgot-password` emails a link to `/reset-password/?token=…` (`server/modules/auth/password-reset.service.ts`). The link carries `<userId>.<secret>`; only sha256(secret) is stored, in `verifications`. It works once, expires after 30 minutes, and a newer link replaces older ones. The customer form says "This email doesn’t exist" for unknown emails (a deliberate choice: it reveals which emails have accounts, and the limits below slow down bulk checking); the admin-host form always answers the same way so it never reveals who is staff. There's a 1-minute cooldown per account and 5 requests per IP per 15 minutes. Setting the new password signs the user out everywhere, marks the email verified, and adds an email + password login to Google/Apple-only accounts.

- **Customer links point to `SITE_URL`** — set it to the address customers actually use (e.g. `https://avealo.com`), otherwise the link in the email goes to the wrong site.
- **Admin panel:** the admin host has its own `/forgot-password` and `/reset-password`. They only email admin accounts, and the link points back to the admin host. In Customers, **Send password reset** emails that user a link (admins get an admin-host link, customers a `SITE_URL` link).
