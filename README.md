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
messages/            every text customers read, one JSON file per language (see Languages)
lib/content.ts       nav and footer links
lib/catalogue.ts     destination types and helpers; the plans come from the database
lib/help.ts          help-centre articles · lib/devices.ts  eSIM-compatible phone lists
```

Fonts: Montserrat (headlines), Inter (body) and JetBrains Mono (eyebrows, codes), loaded via `next/font`. Headlines put their second line in `<span className="accent">`, which renders the brand gradient.

## SEO

- **URLs** live in `lib/routes.ts` (`ROUTES`, `esimPath(slug)`). Every path ends in `/` (`trailingSlash: true`); old URLs (`/plans`, `/devices`, `/help`…) 301/308-redirect in `next.config.ts`.
- **Titles and descriptions** for fixed pages are edited in `seo.pages` in the language files (`messages/`); pages call `pageMetadata("faq")` (or `buildMetadata({...})` for destination pages), which sets the canonical, robots, Open Graph and Twitter tags.
- **Indexing is off until launch.** Set `SITE_INDEXABLE=true` in the production build environment when ready. This removes the site-wide `X-Robots-Tag` and enables indexing on public pages that opt in. Auth, account, admin, and image credits pages retain their own indexing rules.
- **Structured data**: builders in `lib/schema.ts`, rendered with `<JsonLd>`. `<Breadcrumb>` emits its own `BreadcrumbList`.
- **Sitemap / robots**: `/sitemap.xml` is an index of one file per category and language (`/sitemap-countries-de.xml`; pages, countries, regions, global), built by `lib/sitemap.ts` from the languages, the catalogue and the fixed pages in its `PAGES` list. `app/robots.ts` points to it. Addresses use `SITE_URL`, which defaults to `https://avealo.com`. See *Sitemap* below.
- **Mobile app badges**: Set `APP_STORE_URL` and `GOOGLE_PLAY_URL` in the build environment after verifying each Avealo listing and its advertised features. Each badge stays disabled until its store listing URL is set.

### Sitemap

- **New country, region or global plan:** nothing to do. It is listed within a minute of going on sale and disappears when it is withdrawn. A multi-country bundle gets a proper name and address in `server/modules/catalogue/destinations.ts`.
- **New language:** add it as described under *Languages*. Its four files, its hreflang links and its place in the index follow by themselves. `hreflang` in `LOCALE_META` is the code search engines see and the file name uses (`zh-CN`); the URL prefix stays the language's own code (`/zh/`).
- **New fixed page:** add it to `PAGES` in `lib/sitemap.ts`. `npm test` fails until you do.
- **lastmod** is only given where the date is true: the last plan or price change for destinations and the pages listing them, `lib/legal-dates.ts` for the terms and privacy policy.
- **hreflang** is only in each page's `<head>` (`languageAlternates` in `lib/seo.ts`). Don't add it to the sitemap too.
- While the catalogue can't be read, sitemaps answer 503, so search engines keep the copy they have. With `SITE_INDEXABLE` off they answer 404.
- **After a deployment:** `npm run sitemap:check` reads every sitemap and page of the live site and reports anything wrong (options are at the top of `scripts/check-sitemap.mjs`). The audit and the URLs before the change are in `docs/sitemap/`.

## Languages

English, German, French, Italian, Spanish, Portuguese, Russian, Japanese, Chinese (simplified) and Arabic. English has no prefix (`/esim/`); the others live under their code (`/de/esim/`). `lib/i18n/config.ts` lists them, and a cookie remembers the visitor's choice.

- **Adding a language:** add its code to `LOCALES` and its entry to `LOCALE_META` in `lib/i18n/config.ts`, its texts as `messages/<code>.json`, and its loader in `lib/i18n/messages.ts`. `npm run typecheck` and `npm run i18n:check` list whatever is still missing.
- **Changing a text:** edit it in `messages/<code>.json`. English decides which texts exist: a missing one in another language is a type error, and `npm run i18n:check` also compares `{placeholders}` and `<tags>`.
- **Using a text:** `getMessages()` in server components, `useMessages()` in client components. Client texts that only some pages need are passed down with `<PageMessages namespaces={[…]}>` and read with `useNamespace()`.
- **Sizes, dates and prices** come from `lib/i18n/units.ts`, country names from the browser's own list (`lib/i18n/countries.ts`).
- **Error messages:** services throw plain English. The same sentence under `errors` in the language files is what gets translated (`server/core/error-messages.ts`); a test fails when one is missing. Requests without the language cookie, such as the mobile app's, get English.
- **Emails:** texts are under `emails`. A guest's order or chat remembers its language in `customer_languages`; until that migration is applied, emails sent later are in English.
- **Arabic** reads right to left: use logical CSS properties (`margin-inline-start`, `inset-inline-end`), and `[dir="rtl"]` where that isn't enough. Icons that point somewhere carry `data-directional` and flip by themselves.
- **English only:** the admin panel, emails to staff, and the PDF invoice (its fonts only have Western letters).

## eSIMs: Keepgo catalogue, checkout and delivery

Avealo sells [Keepgo](https://www.keepgo.com/) eSIMs, bought from a prepaid USD balance. Everything runs in one service: `npm run start` serves the website and also starts the background worker (`server/background.ts`, from `instrumentation.ts`). The worker is the only thing that spends the balance: it buys eSIMs, sends their emails, and syncs the catalogue, usage and balance. It doesn't run in `npm run dev`, so a laptop never buys anything. The host must keep the process running (no app sleeping, no serverless).

Checkout closes by itself when Keepgo purchases are off, Paysera isn't configured, or the worker hasn't been seen for 30 minutes.

### Catalogue and prices

The worker reads bundles and costs from Keepgo every hour. The retail price is **cost + 20%, rounded up to the cent**, in USD. Change the markup, Paysera's fees and the low-balance alert under *Plans & pricing → Pricing & alerts* in the admin panel; a single plan can also have a fixed price. A plan that would lose money after payment fees is taken off sale unless an admin allows it. Costs never appear on public pages or in the customer API.

The networks each plan works on aren't in Keepgo's bundle list, only on each bundle's own page. The worker reads those 15 a minute, so they are complete about 20 minutes after the first start, and are read again every 6 hours.

To fill the shop from a price list before the worker's first sync: `npm run catalogue:import -- path/to/keepgo-prices.csv`. Those plans are visible but can't be bought until a live sync has confirmed them. Don't commit price lists: they show our costs.

### From payment to eSIM

1. `/checkout/` takes the price from the database, and the customer confirms that their phone supports eSIM. "Pay" creates a `PENDING` order and a Paysera payment link, open for 30 minutes.
2. Paysera's webhook (`/api/webhooks/paysera/`), the success page and a five-minute sweep each check the payment with Paysera. The first to see it paid marks the order `PAID` and queues one purchase per eSIM, in one transaction.
3. The worker takes one purchase at a time, saves its idempotency key and exact request, then calls Keepgo once.
4. The eSIM is saved, the order turns `FULFILLED`, and the QR code is emailed. A failed email is retried on its own and never leads to another purchase.

**Card window (optional).** With a Paysera Checkout *Classic* project set, "Card" opens Paysera's own card form over the checkout page. The result arrives at `/api/webhooks/paysera-classic/`. Leave the project's callback encryption off. It takes real cards only, its refunds are made in the Paysera account, and a lost callback can't be looked up afterwards.

Test payments: switch the Paysera project to Test Mode in the Merchant Portal. Test card `4111 1111 1111 1111`, expiry `03/30`, CVC `737`. **A test payment still buys a real eSIM when `KEEPGO_PURCHASES_ENABLED=true`.**

### Environment variables

Names are in `.env.example`. If the Keepgo values are inconsistent, the log says which one, and nothing is sold.

| Variable | What it's for |
| --- | --- |
| `KEEPGO_API_KEY`, `KEEPGO_ACCESS_TOKEN` | Keepgo API credentials. |
| `KEEPGO_WEBHOOK_SECRET` | Checks that webhooks come from Keepgo. Two values separated by a comma while changing it. |
| `KEEPGO_PURCHASES_ENABLED` | `true` lets the worker spend the balance. Anything else paid for waits. Default `false`. |
| `KEEPGO_BASE_URL` | Optional; defaults to `https://myaccount.keepgo.com/api/v2`. |
| `PAYSERA_CLIENT_ID`, `PAYSERA_CLIENT_SECRET` | Paysera Checkout API: Merchant Portal → project → Integrations → API credentials. |
| `PAYSERA_CLASSIC_PROJECT_ID`, `PAYSERA_CLASSIC_PASSWORD` | Optional card window. |
| `RESEND_API_KEY`, `MAIL_FROM` | Emails. In production nothing is sent without them, and the attempt fails instead of printing codes to the log. |

### Going live on Railway

1. Set the variables, with `KEEPGO_PURCHASES_ENABLED=false`.
2. Back up the database, then run the new `migration.sql` files in pgAdmin's query tool, each once. (`npm run db:deploy` does the same, but only on a database whose earlier migrations were all applied that way.)
3. Deploy. The log says `[worker] started`.
4. In Keepgo, add the webhook `https://<your domain>/api/webhooks/keepgo/`.
5. In the admin panel, check *Fulfilment* (balance, worker running) and *Plans & pricing* (last read from Keepgo). Set Paysera's fees and the alert email.
6. Set `KEEPGO_PURCHASES_ENABLED=true` and buy the cheapest suitable plan yourself.

### When something is stuck

Everything is under *Fulfilment* in the admin panel.

| Status | Meaning | What to do |
| --- | --- | --- |
| Pending, Submitting, Processing | On its way. | Nothing. |
| Awaiting balance | The Keepgo balance is too low. | Top up at Keepgo; it resumes by itself. |
| Unknown | Keepgo's answer was unclear, so it may have been charged. | Nothing at first: the worker looks it up, and repeats the identical request at most once. |
| Needs review | The worker couldn't tell what happened. | Find the order at Keepgo using the request id. If an eSIM was issued, attach its ICCID. Use *Order again* only once Keepgo confirms that nothing was issued. |
| Failed | Keepgo refused, or an admin gave up. | Retry if offered, otherwise refund the customer. |

- **Stop all buying:** set `KEEPGO_PURCHASES_ENABLED=false`. Paid orders wait and resume later.
- **Refunds:** the customer's refund (Paysera) and our own (Keepgo) are separate steps; the second is tracked on the eSIM.
- **Daily check:** compares Keepgo's lines and charges with our orders and emails anything that doesn't match.
- **Restarting or redeploying** is safe at any time: a purchase that was cut off is looked up, not repeated.

### Tests

`npm test` runs against a temporary PostgreSQL and a stand-in for Keepgo; it needs no credentials and spends nothing. Also: `npm run typecheck`, `npm run lint`, `npm run i18n:check`.

## Database

PostgreSQL via Prisma 7. Schema in `prisma/schema.prisma`, migrations in `prisma/migrations/`, connection URL in `.env` (see `.env.example`), client in `lib/db.ts`.

```bash
cp .env.example .env   # then set DATABASE_URL (or use .env.local for everything but the db: commands)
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

### API documentation

Open [Swagger UI](http://localhost:3000/api/docs/) to browse every operation in the [combined OpenAPI document](http://localhost:3000/api/openapi/). Import that JSON into your mobile project. After sign-up or login, retain the session cookie and send it on authenticated requests.

Swagger?s **Try it out** uses the current host?s browser session. To execute staff operations on the admin host, open the [same documentation on the admin host](http://adminpanel.localhost:3000/api/admin/docs/) after signing in as a verified administrator.

When adding or changing an API operation, update its entry in `server/openapi/customer.ts` or `server/openapi/admin.ts`. The documented JSON request fields reuse the route's Zod validators.

Auth uses an opaque session token in an httpOnly, SameSite=Lax cookie (`__Host-` prefixed in production); only its SHA-256 hash is stored in `sessions`. Passwords are hashed with scrypt.

Pages: `/login` (plus `/login?staff=1` for admins), `/sign-up`, `/verify-email` (6-digit code, 10-minute expiry, 60 s resend cooldown) and the signed-in area under `/account`. Account pages call `requireAccountUser()`, which redirects anonymous users to log in and unverified ones to `/verify-email`.

Emails go through the `Mailer` in `server/container.ts`:

- `RESEND_API_KEY` set → real email via Resend, sent from `MAIL_FROM` (e.g. `Avealo <hello@avealo.com>`). The domain must be verified in Resend; without `MAIL_FROM` it uses Resend's test sender `onboarding@resend.dev`, which only delivers to your own Resend account address.
- no key → `ConsoleMailer`, which prints emails (including verification codes) to the `npm run dev` terminal.

If sending fails, the API answers `503 EMAIL_NOT_SENT` and the unsent verification code is discarded, so "resend code" works straight away.

After verifying, people land on the plan they picked (`/sign-up?plan=japan-5gb` → `/plans/japan`), on `/plans` if they didn't pick one, or back where they were heading (`/verify-email?next=…`).

The contact form posts to `/api/contact` (`server/modules/support/`). It emails the support inbox set in `SUPPORT_EMAIL` (defaults to `support@avealo.example`) with the customer as Reply-To, and allows 5 messages per IP every 10 minutes. The limiter lives in memory, so move it to a shared store once the app runs on more than one instance.

## Admin panel

The admin panel lives in `app/admin` but is only served on its own host, **adminpanel.avealo.com** (locally: http://adminpanel.localhost:3000 — `*.localhost` resolves to your machine, no hosts-file edit needed). `proxy.ts` rewrites that host's paths onto `app/admin` (`/orders/` → `app/admin/(panel)/orders`), allows only `/api/admin/*` as its API, and answers 404 for `/admin` and `/api/admin` on every other host. Change the hostnames with `ADMIN_HOSTS` (comma-separated, no scheme or port).

Protection is layered; no layer relies on another:

- **proxy.ts** — host gating, redirect to `/login/` when there's no session cookie, `noindex` / no-framing headers, a disallow-all `robots.txt`.
- **Pages** — every page calls `requireAdminPage()` (host + valid session + verified `ADMIN` role, checked in the database on each request).
- **API** — every route is wrapped in `adminRoute()` (host + `requireAdmin()` + required same-site `Origin` on writes + an `[admin]` log line per write).
- **Sessions** — the session cookie is host-only, so a session from avealo.com never reaches the admin host. Admin sign-in (`/api/admin/auth/login`) only accepts verified admins (others get the same "invalid email or password"), is rate-limited to 10 attempts per IP per 15 minutes, and issues a browser-session cookie the server expires after 12 hours. Changing someone's role signs them out everywhere.

Setup:

1. Apply the migrations: `npm run db:deploy`.
2. Make yourself an admin (an existing, email-verified account): `UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';` — or use `npm run db:studio`.
3. Refunds and cancelling unpaid orders call Paysera and need the `PAYSERA_*` credentials; without them those actions explain that Paysera isn't configured. Paysera allows one refund per payment (full or partial).

## Password reset

"Forgot password?" on `/login` → `/forgot-password` emails a link to `/reset-password/?token=…` (`server/modules/auth/password-reset.service.ts`). The link carries `<userId>.<secret>`; only sha256(secret) is stored, in `verifications`. It works once, expires after 30 minutes, and a newer link replaces older ones. The customer form says "This email doesn’t exist" for unknown emails (a deliberate choice: it reveals which emails have accounts, and the limits below slow down bulk checking); the admin-host form always answers the same way so it never reveals who is staff. There's a 1-minute cooldown per account and 5 requests per IP per 15 minutes. Setting the new password signs the user out everywhere, marks the email verified, and adds an email + password login to Google/Apple-only accounts.

- **Customer links point to `SITE_URL`** — set it to the address customers actually use (e.g. `https://avealo.com`), otherwise the link in the email goes to the wrong site.
- **Admin panel:** the admin host has its own `/forgot-password` and `/reset-password`. They only email admin accounts, and the link points back to the admin host. In Customers, **Send password reset** emails that user a link (admins get an admin-host link, customers a `SITE_URL` link).
