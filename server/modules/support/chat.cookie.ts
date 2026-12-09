import "server-only";
import { cookies } from "next/headers";

/** Holds the visitor's chat access token; the database only stores its SHA-256. */
const SUPPORT_COOKIE = "avealo_support";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

export async function readSupportToken() {
  return (await cookies()).get(SUPPORT_COOKIE)?.value ?? null;
}

export async function setSupportToken(token: string) {
  (await cookies()).set(SUPPORT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}
