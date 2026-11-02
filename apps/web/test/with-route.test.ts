import { AppError } from "@route66/core";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { SessionUser } from "@/lib/session";
import { ok, withRoute } from "@/lib/with-route";

const session = vi.hoisted(() => ({ user: null as SessionUser | null }));
vi.mock("@/lib/session", () => ({ getSessionUser: async () => session.user }));

const customer: SessionUser = { id: "u1", email: "a@b.c", emailVerified: true, role: "CUSTOMER" };
const admin: SessionUser = { ...customer, id: "u2", role: "ADMIN" };

const noParams = { params: Promise.resolve({}) };

function request(url: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, "http://localhost"), init);
}

beforeEach(() => {
  session.user = null;
});

describe("withRoute", () => {
  it("wraps the handler result and echoes a valid incoming request id", async () => {
    const route = withRoute({ auth: "public" }, async () => ok({ hello: "world" }));
    const res = await route(request("/x", { headers: { "x-request-id": "abc-123" } }), noParams);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { hello: "world" } });
    expect(res.headers.get("x-request-id")).toBe("abc-123");
  });

  it("generates a request id when the incoming one is unsafe", async () => {
    const route = withRoute({ auth: "public" }, async () => ok(null));
    const res = await route(request("/x", { headers: { "x-request-id": "bad id\n" } }), noParams);
    expect(res.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("returns 401 for user routes without a session", async () => {
    const handler = vi.fn(async () => ok(null));
    const res = await withRoute({ auth: "user" }, handler)(request("/me"), noParams);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 403 for admin routes when the user is not an admin", async () => {
    session.user = customer;
    const res = await withRoute({ auth: "admin" }, async () => ok(null))(request("/a"), noParams);
    expect(res.status).toBe(403);
  });

  it("lets admins through and passes the user to the handler", async () => {
    session.user = admin;
    const route = withRoute({ auth: "admin" }, async ({ user }) => ok({ id: user.id }));
    const res = await route(request("/a"), noParams);
    expect(await res.json()).toEqual({ data: { id: "u2" } });
  });

  it("parses params, query and body with Zod", async () => {
    const route = withRoute(
      {
        auth: "public",
        params: z.object({ id: z.string() }),
        query: z.object({ limit: z.coerce.number() }),
        body: z.object({ name: z.string() }),
      },
      async ({ params, query, body }) => ok({ id: params.id, limit: query.limit, name: body.name }),
    );
    const res = await route(
      request("/x/42?limit=5", { method: "POST", body: JSON.stringify({ name: "Ana" }) }),
      { params: Promise.resolve({ id: "42" }) },
    );
    expect(await res.json()).toEqual({ data: { id: "42", limit: 5, name: "Ana" } });
  });

  it("returns 400 VALIDATION with field details for invalid input", async () => {
    const route = withRoute({ auth: "public", body: z.object({ email: z.email() }) }, async () =>
      ok(null),
    );
    const res = await route(
      request("/x", { method: "POST", body: JSON.stringify({ email: "nope" }) }),
      noParams,
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      error: { code: "VALIDATION", details: [{ path: "email" }] },
    });
  });

  it("returns 400 for a body that is not JSON", async () => {
    const route = withRoute({ auth: "public", body: z.object({}) }, async () => ok(null));
    const res = await route(request("/x", { method: "POST", body: "{oops" }), noParams);
    expect(res.status).toBe(400);
  });

  it("maps AppError codes to HTTP statuses", async () => {
    const route = withRoute({ auth: "public" }, async () => {
      throw AppError.conflict("Already exists");
    });
    const res = await route(request("/x"), noParams);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: "CONFLICT", message: "Already exists" } });
  });

  it("hides unexpected errors behind a generic 500", async () => {
    const route = withRoute({ auth: "public" }, async () => {
      throw new Error("db password is hunter2");
    });
    const res = await route(request("/x"), noParams);
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body.error.code).toBe("INTERNAL");
    expect(JSON.stringify(body)).not.toContain("hunter2");
  });
});
