/**
 * Checks every language file in messages/ against messages/en.json:
 *   - the same keys (nothing missing, nothing left over from removed text)
 *   - the same {placeholders} and <tags> in each message, so a translation
 *     can't drop a value or break a link
 *   - plural messages ({ one, other }) keep at least an "other" form
 *
 * Run with `npm run i18n:check`. Exits non-zero when something is off.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(import.meta.dirname, "..", "messages");
const read = (file) => JSON.parse(readFileSync(join(dir, file), "utf8"));
const source = read("en.json");
const PLURAL_FORMS = new Set(["zero", "one", "two", "few", "many", "other"]);

const isPlural = (value) =>
  value && typeof value === "object" && !Array.isArray(value) && "other" in value &&
  Object.keys(value).every((key) => PLURAL_FORMS.has(key));

/** Placeholders and tag names in a message, sorted, e.g. ["<link>", "{count}"]. */
const tokens = (text) => [...text.matchAll(/\{\w+\}|<\/?\w+>/g)].map((m) => m[0]).sort().join(" ");

function compare(en, other, path, problems) {
  if (isPlural(en)) {
    if (!isPlural(other)) return problems.push(`${path}: expected plural forms like { "one", "other" }`);
    const expected = tokens(en.other);
    for (const [form, text] of Object.entries(other)) {
      if (tokens(text) !== expected) problems.push(`${path}.${form}: placeholders "${tokens(text)}" ≠ English "${expected}"`);
    }
    return;
  }
  if (typeof en === "string") {
    if (typeof other !== "string") return problems.push(`${path}: expected text`);
    if (tokens(en) !== tokens(other)) problems.push(`${path}: placeholders "${tokens(other)}" ≠ English "${tokens(en)}"`);
    if (!other.trim()) problems.push(`${path}: empty translation`);
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(other) || other.length !== en.length) return problems.push(`${path}: expected a list of ${en.length}`);
    en.forEach((item, index) => compare(item, other[index], `${path}[${index}]`, problems));
    return;
  }
  if (!other || typeof other !== "object") return problems.push(`${path}: missing`);
  for (const key of Object.keys(en)) {
    if (!(key in other)) problems.push(`${path}.${key}: missing`);
    else compare(en[key], other[key], `${path}.${key}`, problems);
  }
  for (const key of Object.keys(other)) if (!(key in en)) problems.push(`${path}.${key}: not in English (remove it)`);
}

let failed = false;
for (const file of readdirSync(dir).filter((name) => name.endsWith(".json") && name !== "en.json").sort()) {
  const problems = [];
  compare(source, read(file), file.replace(".json", ""), problems);
  if (problems.length) {
    failed = true;
    console.error(`✗ ${file}: ${problems.length} problem(s)\n  ${problems.join("\n  ")}`);
  } else console.log(`✓ ${file}`);
}
process.exit(failed ? 1 : 0);
