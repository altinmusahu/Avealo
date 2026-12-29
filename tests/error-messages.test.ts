import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { LOCALES } from "@/lib/i18n/config";
import { findErrorMessage } from "@/server/core/error-messages";
import { ConflictError, ForbiddenError, NotFoundError, TooManyRequestsError, UnauthorizedError } from "@/server/core/errors";
import { parseBody, route } from "@/server/core/http";

/** Only the mobile app, a developer or our own team can get these. */
const NOT_FOR_CUSTOMERS = [
  "Request body must be valid JSON",
  "Cross-origin request rejected",
  "Unsupported return URL",
  "Invalid code challenge",
  "Invalid code verifier",
  "Invalid or expired code",
  "Google sign-in is unavailable",
  "Too many sign-in attempts, try again later",
  "This user no longer exists",
  "A reset link was just sent — wait a minute before sending another",
  "You cannot change your own role",
  "The payment doesn’t match this order",
  "No email provider is configured",
  "Use one of the supported languages: 42",
];
const SKIPPED = /modules\/admin|modules\/keepgo|modules\/fulfilment|modules\/currency|app\/api\/(admin|webhooks)|core\/(paysera|mailer)|\.emails\.ts$/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith(".ts") && !SKIPPED.test(path) ? [path] : [];
  });
}

/** Every message in `new …Error(…)`, a field error or a validation rule, with ${values} as 42. */
function messagesIn(file: string) {
  const text = readFileSync(file, "utf8");
  const calls = [
    ...text.matchAll(/new (?!NotFound)\w+Error\(([\s\S]*?)\);/g),
    ...text.matchAll(/fieldErrors: \{([\s\S]*?)\}/g),
    ...text.matchAll(/\.(?:min|max|email|regex|refine|literal|enum)\(([^\n]*)/g),
    ...text.matchAll(/^const [A-Z_]+ = ("[^"]+");$/gm),
  ].map((match) => match[1]);
  return calls
    .flatMap((call) => [...call.matchAll(/"([^"]+)"|`([^`]+)`/g)].map((match) => (match[1] ?? match[2]).replace(/\$\{[^}]+\}/g, "42")))
    .filter((message) => /^[A-Z][^_]* /.test(message));
}

const request = (locale: string | null, body?: unknown) =>
  new Request("https://avealo.test/api/x/", {
    method: "POST",
    headers: locale ? { cookie: `a=1; avealo_locale=${locale}` } : {},
    body: JSON.stringify(body ?? {}),
  }) as never;

const answer = async (locale: string | null, error: Error) => {
  const response = await route(async () => {
    throw error;
  })(request(locale), {});
  return ((await response.json()) as { error: { code: string; message: string; details?: unknown } }).error;
};

describe("error messages", () => {
  it("are all in the language files", () => {
    const messages = new Set(["app/api", "server"].flatMap(sources).flatMap(messagesIn));
    for (const error of [new ConflictError(), new ForbiddenError(), new NotFoundError(), new TooManyRequestsError(), new UnauthorizedError()]) {
      messages.add(error.message);
    }
    expect(messages.size).toBeGreaterThan(50);
    expect([...messages].filter((message) => !NOT_FOR_CUSTOMERS.includes(message) && !findErrorMessage(message))).toEqual([]);
    expect(NOT_FOR_CUSTOMERS.filter((message) => findErrorMessage(message))).toEqual([]);
  });

  it("include everything that can be missing", () => {
    const files = ["app/api", "server"].flatMap(sources).map((file) => readFileSync(file, "utf8")).join("\n");
    const things = [...files.matchAll(/new NotFoundError\("([^"]+)"\)/g)].map((match) => `${match[1]} not found`);
    expect(things.length).toBeGreaterThan(5);
    expect(things.filter((message) => !findErrorMessage(message))).toEqual([]);
  });

  it("follow the visitor's language, and stay in English for the mobile app", async () => {
    const error = new TooManyRequestsError("You can request a new code in 42s", 42);
    expect((await answer("de", error)).message).toBe("Du kannst in 42 s einen neuen Code anfordern");
    expect(await answer("de", error)).toMatchObject({ code: "TOO_MANY_REQUESTS", details: { retryAfterSeconds: 42 } });
    expect((await answer(null, error)).message).toBe(error.message);
    expect((await answer("en", error)).message).toBe(error.message);
    expect((await answer("xx", error)).message).toBe(error.message);
  });

  it("translate what's wrong with each field", async () => {
    const schema = z.object({ email: z.email("Enter a valid email address"), name: z.string().max(3) });
    const handler = route(async (req) => Response.json(await parseBody(req, schema)));
    for (const locale of LOCALES) {
      const response = await handler(request(locale, { email: "nope", name: "Avealo" }), {});
      const { error } = await response.json();
      const { email, name } = error.details.fieldErrors;
      expect(email[0] === "Enter a valid email address").toBe(locale === "en");
      if (locale !== "en") expect(name[0]).toMatch(/3/);
      expect(name[0].startsWith("Too big")).toBe(locale === "en");
    }
  });
});
