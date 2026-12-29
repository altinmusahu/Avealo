/**
 * Checks the sitemaps of a running site the way a search engine reads them:
 *   - robots.txt names the index; the index and every file answer 200 as valid XML, within the protocol's limits
 *   - every URL is listed once, in the file of its own language and category
 *   - every destination on sale (/api/catalogue/) is listed in every language
 *   - every page answers 200, is indexable, is its own canonical, and its hreflang links are complete and reciprocal
 *   - with --baseline, which URLs were kept, added and removed since that list
 *
 *   npm run sitemap:check                                      the live site
 *   npm run sitemap:check -- --via http://localhost:3000       a local production build
 *   npm run sitemap:check -- --baseline docs/sitemap/baseline-2026-12-29.txt
 *   npm run sitemap:check -- --save urls.txt                   writes the current URLs, for a later --baseline
 *   npm run sitemap:check -- --files-only                      skips the pages: a few seconds
 *
 * Exits non-zero when something is wrong. A removed URL counts as wrong.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values: options } = parseArgs({
  options: {
    site: { type: "string", default: "https://avealo.com" },
    via: { type: "string" },
    baseline: { type: "string" },
    save: { type: "string" },
    concurrency: { type: "string", default: "10" },
    "files-only": { type: "boolean", default: false },
  },
});
const site = options.site.replace(/\/+$/, "");
const via = (options.via ?? site).replace(/\/+$/, "");
const problems = [];
const problem = (text) => problems.push(text);

/** Fetches a public URL, through --via if given, without following redirects. */
async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(via + url.slice(site.length), { redirect: "manual", headers: { "user-agent": "sitemap-check" }, signal: AbortSignal.timeout(30_000) });
      const result = { status: response.status, headers: response.headers, body: await response.text() };
      if (response.status < 500 || attempt === 3) return result;
    } catch (error) {
      if (attempt === 3) return { status: 0, headers: new Headers(), body: "", error };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
  }
}

async function each(items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Number(options.concurrency) }, async () => {
    while (queue.length) await work(queue.shift());
  }));
}

// Our own output has one fixed shape, so anything else, malformed XML included, fails to match.
const LASTMOD = String.raw`(?:<lastmod>(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)</lastmod>)?`;
const LOC = String.raw`<loc>((?:[^<>&\s"']|&(?:amp|lt|gt|quot|apos);)+)</loc>`;
function readXml(body, root, item) {
  const entry = `<${item}>${LOC}${LASTMOD}</${item}>\\n`;
  const whole = new RegExp(`^<\\?xml version="1\\.0" encoding="UTF-8"\\?>\\n<${root} xmlns="http://www\\.sitemaps\\.org/schemas/sitemap/0\\.9">\\n((?:${entry})+)</${root}>\\n$`);
  const inner = body.match(whole)?.[1];
  return inner ? [...inner.matchAll(new RegExp(entry, "g"))].map(([, loc, lastmod]) => ({ loc: loc.replace(/&amp;/g, "&"), lastmod })) : null;
}

async function readFile(url, root, item) {
  const { status, headers, body } = await get(url);
  if (status !== 200) {
    problem(`${url}: HTTP ${status}`);
    return [];
  }
  if (!/^application\/xml\b/.test(headers.get("content-type") ?? "")) problem(`${url}: content type ${headers.get("content-type")}`);
  if (/noindex/i.test(headers.get("x-robots-tag") ?? "")) problem(`${url}: X-Robots-Tag noindex`);
  const entries = readXml(body, root, item);
  if (!entries) {
    problem(`${url}: not a valid, non-empty <${root}>`);
    return [];
  }
  if (entries.length > 50_000) problem(`${url}: ${entries.length} URLs`);
  if (Buffer.byteLength(body) > 50_000_000) problem(`${url}: larger than 50 MB`);
  for (const { loc, lastmod } of entries) {
    if (!loc.startsWith(`${site}/`)) problem(`${url}: ${loc} is not on ${site}`);
    if (lastmod && Date.parse(lastmod) > Date.now() + 60_000) problem(`${url}: ${loc} changes in the future (${lastmod})`);
  }
  return entries;
}

// ── robots.txt and the files ──
const robots = await get(`${site}/robots.txt`);
if (!robots.body.split("\n").some((line) => line.trim() === `Sitemap: ${site}/sitemap.xml`)) problem("robots.txt doesn't name the sitemap index");

const files = await readFile(`${site}/sitemap.xml`, "sitemapindex", "sitemap");
/** URL → { category, language } of the file it is in */
const listed = new Map();
const counts = {};
let dated = 0;
await each(files, async ({ loc }) => {
  const [, category, language] = loc.slice(site.length).match(/^\/sitemap-(pages|countries|regions|global)-([a-z]{2}(?:-[A-Z]{2})?)(?:-\d+)?\.xml$/) ?? [];
  if (!category) return problem(`${loc}: unexpected file name`);
  for (const { loc: url, lastmod } of await readFile(loc, "urlset", "url")) {
    if (listed.has(url)) problem(`${url}: listed twice`);
    listed.set(url, { category, language });
    if (lastmod) dated++;
    counts[language] ??= { pages: 0, countries: 0, regions: 0, global: 0 };
    counts[language][category]++;
  }
});
console.log(`${files.length} files, ${listed.size} URLs, ${dated} with lastmod`);
console.table(Object.fromEntries(Object.entries(counts).sort()));

// ── Every destination on sale, in every language ──
const languages = Object.keys(counts);
const prefixes = new Map();
for (const [url, { category, language }] of listed) {
  // The shortest page URL of a language is its home page: "/" or "/de/".
  if (category === "pages" && !(prefixes.get(language)?.length <= url.length)) prefixes.set(language, url);
}
const catalogue = await get(`${site}/api/catalogue/`);
const destinations = catalogue.status === 200 ? JSON.parse(catalogue.body).data : [];
if (!destinations.length) problem(`/api/catalogue/: HTTP ${catalogue.status}, no destinations to compare with`);
const CATEGORY = { country: "countries", super: "regions", global: "global" };
const onSale = new Set();
for (const { slug, kind } of destinations) {
  for (const language of languages) {
    const url = `${prefixes.get(language)}esim/${slug}/`;
    onSale.add(url);
    const found = listed.get(url);
    if (!found) problem(`${url}: on sale but not listed`);
    else if (found.category !== CATEGORY[kind] || found.language !== language) problem(`${url}: in ${found.category}-${found.language}`);
  }
}
for (const [url, { category }] of listed) if (category !== "pages" && !onSale.has(url)) problem(`${url}: listed but not on sale`);

// ── The pages ──
if (!options["files-only"]) {
  const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"))?.[1];
  const alternates = new Map();
  await each(listed.keys(), async (url) => {
    const { status, headers, body } = await get(url);
    if (status !== 200) return problem(`${url}: HTTP ${status}`);
    const tags = body.match(/<(?:link|meta)\s[^>]*>/gi) ?? [];
    const directives = [headers.get("x-robots-tag") ?? "", ...tags.filter((tag) => /^(robots|googlebot)$/i.test(attribute(tag, "name") ?? "")).map((tag) => attribute(tag, "content"))];
    if (directives.some((value) => /noindex|none/i.test(value))) problem(`${url}: noindex`);
    const canonicals = tags.filter((tag) => attribute(tag, "rel") === "canonical").map((tag) => attribute(tag, "href"));
    if (canonicals.length !== 1 || canonicals[0] !== url) problem(`${url}: canonical ${canonicals.join(", ") || "missing"}`);
    const links = tags.filter((tag) => attribute(tag, "rel") === "alternate" && attribute(tag, "hreflang")).map((tag) => [attribute(tag, "hreflang"), attribute(tag, "href")]);
    if (new Set(links.map(([code]) => code)).size !== links.length) problem(`${url}: a language twice in hreflang`);
    alternates.set(url, Object.fromEntries(links));
  });
  for (const [url, links] of alternates) {
    const { language } = listed.get(url);
    if (links[language] !== url) problem(`${url}: hreflang ${language} is ${links[language] ?? "missing"}, not itself`);
    const missing = languages.filter((code) => !links[code]);
    if (missing.length) problem(`${url}: no hreflang for ${missing.join(", ")}`);
    if (links["x-default"] !== links.en) problem(`${url}: x-default is ${links["x-default"]}`);
    for (const [code, target] of Object.entries(links)) {
      if (code === "x-default") continue;
      if (listed.get(target)?.language !== code) problem(`${url}: hreflang ${code} → ${target}, which isn't listed for ${code}`);
      else if (alternates.has(target) && alternates.get(target)[language] !== url) problem(`${url}: ${target} doesn't link back`);
    }
  }
  console.log(`${alternates.size} pages read`);
}

// ── Before and after ──
if (options.save) writeFileSync(options.save, `${[...listed.keys()].sort().join("\n")}\n`);
if (options.baseline) {
  const before = new Set(readFileSync(options.baseline, "utf8").split("\n").filter(Boolean));
  const added = [...listed.keys()].filter((url) => !before.has(url));
  const removed = [...before].filter((url) => !listed.has(url));
  console.log(`Before ${before.size}, now ${listed.size}: ${before.size - removed.length} kept, ${added.length} added, ${removed.length} removed`);
  for (const url of added) console.log(`  + ${url}`);
  for (const url of removed) problem(`${url}: was in ${options.baseline}, now gone`);
}

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s)\n  ${problems.slice(0, 100).join("\n  ")}`);
  process.exit(1);
}
console.log("✓ No problems");
