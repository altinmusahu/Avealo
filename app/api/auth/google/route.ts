import { NextResponse, type NextRequest } from "next/server";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { readSessionToken } from "@/server/modules/auth/auth.cookie";
import { sha256 } from "@/server/modules/auth/auth.crypto";
import { UserRole } from "@/lib/generated/prisma/enums";
import {
  GOOGLE_FLOW_TTL, GOOGLE_LINK_PATH,
  googleAppStartSchema, googleChallenge, googleConfig, googleDestination, randomGoogleSecret,
} from "@/server/modules/auth/google";

export async function GET(request: NextRequest) {
  const config = googleConfig();
  if (!config) return new Response("Google sign-in is unavailable.", { status: 503 });
  const params = request.nextUrl.searchParams;
  let app: { client: "app"; returnUrl: string; codeChallenge: string } | undefined;
  if (params.get("client") === "app") {
    // Mobile app flow (started via POST /api/auth/google/app/): the result goes back to the app, not a cookie.
    const parsed = googleAppStartSchema.safeParse({
      returnUrl: params.get("returnUrl"),
      codeChallenge: params.get("codeChallenge"),
    });
    if (!parsed.success) return new Response("Invalid Google sign-in request.", { status: 400 });
    app = { client: "app", ...parsed.data };
  }
  let linkSession: string | undefined;
  if (!app && params.get("link") === "1") {
    const session = await getCurrentSession();
    const token = await readSessionToken();
    if (!token || !session?.user.emailVerified || session.user.role !== UserRole.CUSTOMER) {
      return NextResponse.redirect(new URL("/account/settings/", config.origin));
    }
    linkSession = sha256(token);
  }

  const destination = googleDestination(params.get("next"), config.origin);
  const flow = {
    state: randomGoogleSecret(),
    nonce: randomGoogleSecret(),
    verifier: randomGoogleSecret(),
    next: linkSession ? GOOGLE_LINK_PATH : destination.pathname + destination.search + destination.hash,
    expiresAt: Date.now() + GOOGLE_FLOW_TTL * 1000,
    signup: params.get("signup") === "1",
    plan: params.get("plan")?.slice(0, 100),
    linkSession,
    ...app,
  };
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: googleChallenge(flow.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(config.cookieName, JSON.stringify(flow), {
    ...config.cookieOptions,
    maxAge: GOOGLE_FLOW_TTL,
  });
  return response;
}
