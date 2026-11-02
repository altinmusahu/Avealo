import { randomUUID } from "node:crypto";
import { AppError, getLogger, toErrorResponse, type Logger } from "@route66/core";
import type { PageMeta } from "@route66/shared";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import { getSessionUser, type SessionUser } from "./session";

type AuthMode = "public" | "user" | "admin";

type RouteConfig<
  A extends AuthMode,
  P extends z.ZodType | undefined,
  Q extends z.ZodType | undefined,
  B extends z.ZodType | undefined,
> = {
  auth: A;
  params?: P;
  query?: Q;
  body?: B;
};

type Infer<S> = S extends z.ZodType ? z.output<S> : undefined;

export type RouteContext<A extends AuthMode, P, Q, B> = {
  req: NextRequest;
  params: Infer<P>;
  query: Infer<Q>;
  body: Infer<B>;
  user: A extends "public" ? SessionUser | null : SessionUser;
  requestId: string;
  log: Logger;
};

/** Next.js passes dynamic segments as a promise of strings. */
type NextRouteContext = { params: Promise<Record<string, string | string[] | undefined>> };

const REQUEST_ID = /^[\w-]{1,100}$/;

/**
 * The one wrapper every API route goes through: request id, auth / role check,
 * Zod parsing of params / query / body, AppError → HTTP mapping and access logging.
 * Handlers stay thin: parse → call a core service → return ok()/created()/page().
 */
export function withRoute<
  A extends AuthMode,
  P extends z.ZodType | undefined = undefined,
  Q extends z.ZodType | undefined = undefined,
  B extends z.ZodType | undefined = undefined,
>(config: RouteConfig<A, P, Q, B>, handler: (ctx: RouteContext<A, P, Q, B>) => Promise<Response>) {
  return async (req: NextRequest, next: NextRouteContext): Promise<Response> => {
    const started = performance.now();
    const incoming = req.headers.get("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    const log = getLogger().child({ requestId, method: req.method, path: req.nextUrl.pathname });

    let response: Response;
    try {
      const user = await getSessionUser(req);
      if (config.auth !== "public" && !user) throw AppError.unauthorized();
      if (config.auth === "admin" && user?.role !== "ADMIN") throw AppError.forbidden();

      const params = config.params ? config.params.parse(await next.params) : undefined;
      const query = config.query
        ? config.query.parse(Object.fromEntries(req.nextUrl.searchParams))
        : undefined;
      const body = config.body ? config.body.parse(await readJson(req)) : undefined;

      response = await handler({
        req,
        params,
        query,
        body,
        user,
        requestId,
        log: user ? log.child({ userId: user.id }) : log,
      } as RouteContext<A, P, Q, B>);
    } catch (error) {
      const mapped = toErrorResponse(error);
      if (!mapped.expected) log.error({ err: error }, "request failed");
      response = Response.json(mapped.body, { status: mapped.status });
    }

    response.headers.set("x-request-id", requestId);
    log.info(
      { status: response.status, durationMs: Math.round(performance.now() - started) },
      "request completed",
    );
    return response;
  };
}

async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw AppError.validation("Request body must be valid JSON");
  }
}

// ── Response helpers ──────────────────────────────────────────────────────────

export function ok<T>(data: T, init?: ResponseInit) {
  return Response.json({ data }, init);
}

export function created<T>(data: T) {
  return Response.json({ data }, { status: 201 });
}

export function page<T>(data: T[], meta: PageMeta) {
  return Response.json({ data, meta });
}

export function noContent() {
  return new Response(null, { status: 204 });
}
