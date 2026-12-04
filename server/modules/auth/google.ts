import "server-only";
import { createHash, createPublicKey, randomBytes, verify } from "node:crypto";
import { z } from "zod";
import { safeNextPath } from "@/lib/api";

export const GOOGLE_FLOW_TTL = 600;
export const GOOGLE_LINK_PATH = "/account/settings/?section=security#sign-in";

/** How long the mobile app has to trade a one-time code for a session. */
export const GOOGLE_APP_CODE_TTL_MS = 2 * 60 * 1000;

/**
 * Where the mobile app may receive its one-time code: the app's own scheme,
 * or Expo Go during development. Never an http(s) page.
 */
const EXPO_GO_RETURN_URL = /^exps?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?\/--\/auth\/google$/;
export const googleAppReturnUrl = z
  .string()
  .max(300)
  .refine((url) => url === "avealo://auth/google" || EXPO_GO_RETURN_URL.test(url), "Unsupported return URL");

/** PKCE S256 challenge: base64url SHA-256, 43 characters. */
export const pkceChallenge = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid code challenge");

export const googleAppStartSchema = z
  .object({ returnUrl: googleAppReturnUrl, codeChallenge: pkceChallenge })
  .strict();

export const googleAppExchangeSchema = z
  .object({
    code: z.string().min(1).max(100),
    // RFC 7636: 43–128 unreserved characters.
    codeVerifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/, "Invalid code verifier"),
  })
  .strict();

const googleFlowBase = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  next: z.string(),
  expiresAt: z.number(),
  signup: z.boolean(),
  plan: z.string().optional(),
  linkSession: z.string().optional(),
});

export const googleFlowSchema = z.union([
  googleFlowBase.extend({ client: z.literal("web").optional() }),
  googleFlowBase.extend({ client: z.literal("app"), returnUrl: googleAppReturnUrl, codeChallenge: pkceChallenge }),
]);

export function googleSignInNotice(status: unknown) {
  switch (status) {
    case "existing":
      // Only reached now when the account is already linked to a different Google login.
      return "This email’s Avealo account is connected to a different Google account. Log in with that Google account or with your password.";
    case "cancelled":
      return "Google sign-in was cancelled.";
    case "failed":
      return "Google sign-in could not be completed. Please try again.";
  }
}

export function googleConfig() {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, GOOGLE_REDIRECT_URI: redirectUri } = process.env;
  if (!clientId || !clientSecret || !redirectUri) return null;
  const url = new URL(redirectUri);
  const secure = url.protocol === "https:";
  return {
    clientId, clientSecret, redirectUri, origin: url.origin,
    cookieName: secure ? "__Host-avealo_google_flow" : "avealo_google_flow",
    cookieOptions: { httpOnly: true, secure, sameSite: "lax" as const, path: "/" },
  };
}

export function googleDestination(next: unknown, origin: string) {
  const url = new URL(safeNextPath(next), origin);
  return url.origin === origin ? url : new URL("/account/esims/", origin);
}

export function randomGoogleSecret() {
  return randomBytes(32).toString("base64url");
}

export function googleChallenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

/** The mobile app's return URL with the result appended (?code=… or ?error=…). */
export function googleAppRedirect(returnUrl: string, name: "code" | "error", value: string) {
  const url = new URL(returnUrl);
  url.searchParams.set(name, value);
  return url;
}

const claimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  exp: z.number(),
  nonce: z.string(),
  sub: z.string().min(1),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  email_verified: z.literal(true),
  name: z.string().max(100).optional().catch(undefined),
});

export async function googleIdentity(
  config: NonNullable<ReturnType<typeof googleConfig>>,
  flow: z.infer<typeof googleFlowSchema>,
  code: string,
) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      code_verifier: flow.verifier,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
    }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Google token exchange failed");
  const { id_token } = z.object({ id_token: z.string() }).parse(await response.json());
  const [header, payload, signature, extra] = id_token.split(".");
  if (!header || !payload || !signature || extra !== undefined) throw new Error("Invalid Google ID token");
  const { kid } = z.object({ alg: z.literal("RS256"), kid: z.string() })
    .parse(JSON.parse(Buffer.from(header, "base64url").toString("utf8")));
  const keysResponse = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!keysResponse.ok) throw new Error("Google signing keys unavailable");
  const { keys } = z.object({ keys: z.array(z.object({
    kid: z.string(), kty: z.string(), n: z.string().optional(), e: z.string().optional(),
  })) }).parse(await keysResponse.json());
  const jwk = keys.find((key) => key.kid === kid && key.kty === "RSA");
  if (!jwk || !verify(
    "RSA-SHA256",
    Buffer.from(`${header}.${payload}`),
    createPublicKey({ key: jwk, format: "jwk" }),
    Buffer.from(signature, "base64url"),
  )) throw new Error("Invalid Google ID token signature");

  const claims = claimsSchema.parse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
  if (claims.aud !== config.clientId || claims.nonce !== flow.nonce || claims.exp <= Date.now() / 1000) {
    throw new Error("Invalid Google ID token claims");
  }
  return { subject: claims.sub, email: claims.email, name: claims.name };
}
