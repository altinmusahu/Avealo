import "server-only";
import {
  createHash,
  randomBytes,
  randomInt,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

// OWASP-recommended scrypt parameters (N=2^15, r=8, p=3 → 32 MiB per hash).
const SCRYPT = { N: 2 ** 15, r: 8, p: 3, keyLength: 64, saltLength: 16 };
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

function deriveKey(password: string, salt: Buffer, { N, r, p }: { N: number; r: number; p: number }) {
  const options: ScryptOptions = { N, r, p, maxmem: SCRYPT_MAXMEM };
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, SCRYPT.keyLength, options, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

/** Self-describing hash: `scrypt$N$r$p$salt$key`, so parameters can be raised later. */
export async function hashPassword(password: string) {
  const salt = randomBytes(SCRYPT.saltLength);
  const key = await deriveKey(password, salt, SCRYPT);
  const { N, r, p } = SCRYPT;
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, N, r, p, salt, key] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await deriveKey(password, Buffer.from(salt, "base64"), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** 256-bit random session token, sent to the browser in the cookie. */
export function generateSessionToken() {
  return randomBytes(32).toString("base64url");
}

/** What the database stores for session tokens and codes — a leak can't be replayed. */
export function sha256(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Six digits from a CSPRNG, zero-padded ("004821"). */
export function generateVerificationCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/** Constant-time comparison of two hex digests. */
export function digestsEqual(a: string, b: string) {
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
