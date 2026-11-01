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
