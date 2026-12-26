import { z } from "zod";
import { PLAN_ID_PATTERN } from "@/server/modules/catalogue/plan-id";

export const orderIdParams = z.object({ id: z.string().min(1).max(64) });

/** An eSIM, or an item still waiting for its eSIM ("pending-…"). */
export const esimIdParams = z.object({ id: z.string().regex(/^(?:pending-)?[a-z0-9]{1,64}$/) });

export const checkoutSchema = z.object({
  planId: z.string().max(100).regex(PLAN_ID_PATTERN),
  destination: z.string().min(1).max(100),
  /** The price the customer was shown, in cents. If it has changed since, the request is refused. */
  priceMinor: z.number().int().positive().optional(),
  /** "card" opens Paysera's card form directly; "other" shows every way to pay. */
  method: z.enum(["card", "other"]).default("other"),
  /** Guest checkout only: where the eSIM QR code and invoice are sent. Ignored when signed in. */
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")).optional(),
});

export const topUpSchema = z.object({
  optionId: z.string().max(100).regex(PLAN_ID_PATTERN),
  method: z.enum(["card", "other"]).default("other"),
  priceMinor: z.number().int().positive().optional(),
});
