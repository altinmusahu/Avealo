# Sitemap audit and migration plan

Audited on 29 December 2026, against the live site and commit `c25aebc`, before any code was changed.
Every URL in the live sitemap was requested once, without cookies or a language preference, as a search engine would.

## Summary

The existing sitemap is healthy: no broken, redirected, duplicate or noindex URLs. The work is therefore a
restructuring (one file into an index with 40 files) plus four corrections. **No URL is removed, renamed or redirected.**

## What exists today

| | |
| --- | --- |
| Sitemap | One file, `https://avealo.com/sitemap.xml`, built on request by `app/sitemap.ts` |
| URLs | 1,940 = 194 pages × 10 languages (`baseline-2026-12-29.txt`) |
| Fixed pages | 10: home, `/esim/`, `/esim/countries/`, `/esim/regions/`, guide, compatible devices, FAQ, contact, terms, privacy |
| Destinations | 184: 160 countries, 22 regions, 2 global (`global`, `global-lite`) |
| Data source | `getCatalogue()`: bundles and plans on sale, synced hourly from Keepgo, kept in memory for 60 seconds |
| Languages | `LOCALES` in `lib/i18n/config.ts` |
| hreflang | In each page's `<head>`, from `languageAlternates()` in `lib/seo.ts`; not in the sitemap |
| robots.txt | `app/robots.ts`; points to `https://avealo.com/sitemap.xml` |

### URL conventions (kept as they are)

- English has no prefix: `/esim/france/`. `/en/…` redirects there (308).
- Other languages use their code: `/de/`, `/fr/`, `/it/`, `/es/`, `/pt/`, `/ru/`, `/ja/`, `/zh/`, `/ar/`.
- Slugs are English in every language: `/de/esim/france/`.
- Every URL ends in `/`. `www` and `http` redirect to `https://avealo.com` (301).
- Simplified Chinese lives at `/zh/`. `/zh-CN/` doesn't exist (404) and isn't needed.

## Results of the crawl

| Check | Result |
| --- | --- |
| HTTP 200 | 1,940 of 1,940 |
| `index, follow`, no `X-Robots-Tag` | 1,940 of 1,940 |
| Canonical points to itself | 1,940 of 1,940 |
| hreflang includes itself and is reciprocal | 1,940 of 1,940 |
| hreflang targets outside the sitemap | 0 |
| Duplicate URLs | 0 |
| Destinations on sale but missing from the sitemap | 0 of 184 |
| URLs of the earlier 5-language sitemap (970) that disappeared | 0 |

Portuguese, Russian, Japanese, Chinese and Arabic went live during the audit. The numbers above are from after that release.

Correctly left out: `/image-credits/`, login, sign-up, password, checkout and account pages (noindex).

## Issues found

| # | Issue | Effect | Plan |
| --- | --- | --- | --- |
| 1 | If the database can't be read, the sitemap answers 200 with only the fixed pages | Search engines are told that 1,840 pages are gone | Answer 503, so they keep the previous copy |
| 2 | No `lastmod` anywhere | Search engines can't tell what changed | Add it where a true date exists |
| 3 | Chinese is announced as `zh` | Doesn't say Simplified; the requirement is `zh-CN` | Change the hreflang code only; URLs stay at `/zh/` |
| 4 | Nothing reports a new page that was never added to the sitemap | A page can be forgotten | Automated test |
| 5 | During a database outage, destination pages answer 200 with `noindex` | A long outage could drop pages from Google | Not part of the sitemap; **needs a separate decision** |
| 6 | `/plans/…` (old URLs) takes two redirects: first the slash, then the new page | Harmless | Leave |
| 7 | `/es/contact/` and `/pt/contact/` have the same title, "Contacto" | Harmless: the word is the same | Leave |

## Migration plan

1. `https://avealo.com/sitemap.xml` keeps its address and becomes the index, so robots.txt and Search Console need no change.
2. It lists `sitemap-{pages|countries|regions|global}-{language}.xml`: 4 × 10 = 40 files. File names use the hreflang
   code (`zh-CN`), page URLs keep their prefix (`/zh/`).
3. Files are built from the language list, the catalogue and the route list. Empty ones are never listed. A file that
   reaches 50,000 URLs or 50 MB continues in `…-2.xml`.
4. hreflang stays in the HTML only. It is already complete there, and a second copy in the XML could contradict it.
   It was also taken out of the sitemap on purpose on 28 December, because browsers then show the file as plain text.
5. `lastmod`: a destination uses the latest change to its plans or prices, the directories and home page the latest of
   their destinations, and the legal pages their "last updated" date. Other pages get none, because no true date is
   known, and Google advises leaving it out rather than guessing.
6. Before release, the new sitemap is compared with the baseline on a production build.

**Going back:** revert the release commit. No data, URL or database change is involved.
