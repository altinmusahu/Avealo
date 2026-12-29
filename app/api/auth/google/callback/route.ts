import { NextResponse, type NextRequest } from "next/server";
import { requestLocale } from "@/lib/i18n/request";
import { authService } from "@/server/container";
import { ConflictError } from "@/server/core/errors";
import { getClientMeta, readSessionToken, setSessionCookie } from "@/server/modules/auth/auth.cookie";
import { sha256 } from "@/server/modules/auth/auth.crypto";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import {
  GOOGLE_LINK_PATH, googleAppRedirect, googleConfig, googleDestination, googleFlowSchema, googleIdentity,
} from "@/server/modules/auth/google";

export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config) return new Response("Google sign-in is unavailable.", { status: 503 });
  const { origin, cookieName, cookieOptions } = config;
  const params = request.nextUrl.searchParams;
  const rawFlow = request.cookies.get(cookieName)?.value;
  const parsed = googleFlowSchema.safeParse(parseCookie(rawFlow));
  const flow = parsed.success ? parsed.data : undefined;

  function finish(url: URL) {
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
    return response;
  }

  function fail(status: string) {
    if (flow?.client === "app") return finish(googleAppRedirect(flow.returnUrl, "error", status));
    const path = flow?.linkSession ? GOOGLE_LINK_PATH : flow?.signup ? "/sign-up/" : "/login/";
    const url = new URL(path, origin);
    url.searchParams.set("google", status);
    if (flow && !flow.linkSession) {
      url.searchParams.set("next", flow.next);
      if (flow.signup && flow.plan) url.searchParams.set("plan", flow.plan);
    }
    return finish(url);
  }

  if (!flow || flow.expiresAt <= Date.now() || flow.state !== params.get("state")) return fail("failed");
  if (params.get("error") === "access_denied") return fail("cancelled");
  const code = params.get("code");
  if (!code || params.has("error")) return fail("failed");

  try {
    const identity = await googleIdentity(config, flow, code);
    if (flow.client === "app") {
      // No cookie for the app: it trades this one-time code (plus its PKCE verifier) for a session.
      const appCode = await authService.issueGoogleAppCode(identity, flow.codeChallenge);
      return finish(googleAppRedirect(flow.returnUrl, "code", appCode));
    }
    if (flow.linkSession) {
      const token = await readSessionToken();
      const session = await getCurrentSession();
      if (!token || sha256(token) !== flow.linkSession || !session) return fail("link-failed");
      await authService.linkGoogle(session.user, identity);
      const url = new URL(GOOGLE_LINK_PATH, config.origin);
      url.searchParams.set("google", "linked");
      return finish(url);
    }
    const session = await authService.loginWithGoogle(identity, getClientMeta(request), requestLocale(request));
    await setSessionCookie(session.token, session.expiresAt, session.persistent);
    return finish(googleDestination(flow.next, config.origin));
  } catch (error) {
    // The page only says "couldn't be completed"; the real reason goes to the server logs.
    console.error("Google sign-in failed:", error);
    if (flow.linkSession) return fail("link-failed");
    return fail(error instanceof ConflictError ? "existing" : "failed");
  }
}

function parseCookie(value?: string): unknown {
  try {
    return JSON.parse(value ?? "null");
  } catch {
    return null;
  }
}
