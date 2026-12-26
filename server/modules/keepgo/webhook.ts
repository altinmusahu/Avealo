import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const KEEPGO_SIGNATURE_HEADER = "x-keepgo-signature";
/** A failed delivery is repeated with its original time, sometimes more than an hour later. */
const TOLERANCE_MS = 2 * 60 * 60 * 1000;

const eventSchema = z.object({
  id: z.string().min(1).max(200),
  event: z.string().min(1).max(100),
  timestamp: z.string(),
  data: z.record(z.string(), z.unknown()).default({}),
});
export type KeepgoEvent = z.output<typeof eventSchema>;

export class WebhookRejectedError extends Error {}

/** base64(HMAC-SHA256(raw body, secret)); any of the secrets may have signed it. */
export function verifyKeepgoSignature(rawBody: string, signature: string | null, secrets: string[]) {
  const received = Buffer.from(signature?.trim() ?? "");
  let valid = false;
  for (const secret of secrets) {
    const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("base64"));
    if (received.length === expected.length && timingSafeEqual(received, expected)) valid = true;
  }
  return valid;
}

/**
 * Checks and reads a webhook from its exact bytes. Returns null for the Stripe
 * payment event, which Keepgo passes on in another shape and we don't use.
 */
export function readKeepgoWebhook(
  rawBody: string,
  signature: string | null,
  secrets: string[],
  now = Date.now(),
): KeepgoEvent | null {
  if (!verifyKeepgoSignature(rawBody, signature, secrets)) throw new WebhookRejectedError("Invalid signature");
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    throw new WebhookRejectedError("Invalid JSON");
  }
  // "stripe.paymentIntend.succeeded" is how Keepgo spells it; the raw event is typed "payment_intent.succeeded".
  const fields = json as { event?: unknown; type?: unknown } | null;
  const name = String(fields?.event ?? fields?.type ?? "");
  if (/^stripe\.|^payment_intent\./.test(name)) return null;

  const parsed = eventSchema.safeParse(json);
  if (!parsed.success) throw new WebhookRejectedError("Unexpected payload");
  const at = new Date(parsed.data.timestamp).getTime();
  if (Number.isNaN(at)) throw new WebhookRejectedError("Unexpected timestamp");
  if (Math.abs(now - at) > TOLERANCE_MS) throw new WebhookRejectedError("Event is too old");
  return parsed.data;
}
