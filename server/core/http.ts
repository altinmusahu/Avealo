import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/lib/generated/prisma/client";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { requestLocale } from "@/lib/i18n/request";
import { translateError } from "./error-messages";
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors";
import { MailDeliveryError } from "./mailer";
import type { Paginated } from "./pagination";

/**
 * Response envelope:
 *   success → { data }            (lists: { data, meta: { page, pageSize, total } })
 *   failure → { error: { code, message, details? } }
 */

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ data }, init);
}

export function created<T>(data: T) {
  return ok(data, { status: 201 });
}

export function noContent() {
  return new Response(null, { status: 204 });
}

export function paginated<T>({ items, ...meta }: Paginated<T>) {
  return Response.json({ data: items, meta });
}

// ─── Input parsing ──────────────────────────────────────────────────────────

function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError("Invalid request", z.flattenError(result.error));
  return result.data;
}

export async function parseBody<S extends z.ZodType>(req: Request, schema: S) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON");
  }
  return parse(schema, body);
}

export function parseQuery<S extends z.ZodType>(req: NextRequest, schema: S) {
  return parse(schema, Object.fromEntries(req.nextUrl.searchParams));
}

export async function parseParams<S extends z.ZodType>(params: Promise<unknown>, schema: S) {
  return parse(schema, await params);
}

// ─── Route wrapper ──────────────────────────────────────────────────────────

type Handler<Ctx> = (req: NextRequest, ctx: Ctx) => Promise<Response>;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Wraps a Route Handler: rejects cross-site writes (CSRF defence on top of
 * SameSite cookies) and maps thrown errors to the JSON error envelope, in the
 * visitor's language.
 */
export function route<Ctx>(handler: Handler<Ctx>): Handler<Ctx> {
  return async (req, ctx) => {
    try {
      if (!SAFE_METHODS.has(req.method)) assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      return toErrorResponse(err, requestLocale(req) ?? DEFAULT_LOCALE);
    }
  };
}

function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  // Non-browser clients (mobile apps, curl) don't send Origin; browsers always do on writes.
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (new URL(origin).host !== host) throw new ForbiddenError("Cross-origin request rejected");
}

async function toErrorResponse(err: unknown, locale: Locale) {
  const appError = toAppError(err);
  if (!appError) console.error(err);
  const { status, code, message, details } = appError ?? {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "Something went wrong",
    details: undefined,
  };
  return Response.json({ error: await translateError({ code, message, details }, locale) }, { status });
}

function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;
  if (err instanceof MailDeliveryError) {
    console.error(err.message);
    return new AppError(503, "EMAIL_NOT_SENT", "We couldn’t send the email right now — please try again in a moment");
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002":
        return new ConflictError("A record with these values already exists", err.meta?.target);
      case "P2003":
        return new ConflictError("Operation conflicts with a related record");
      case "P2025":
        return new NotFoundError();
    }
  }
  return null;
}
