import { createHash } from "node:crypto";
import { z } from "zod";
import { EsimStatus, WebhookSource } from "@/lib/generated/prisma/enums";
import { checkoutService, megaEsim } from "@/server/container";
import { AppError } from "@/server/core/errors";
import { recordWebhook } from "@/server/modules/orders/webhooks";

/** eSIM lifecycle events → our eSIM status. */
const LIFECYCLE: Record<string, EsimStatus> = {
  "esim.active": EsimStatus.ACTIVE,
  "esim.used_up": EsimStatus.DEPLETED,
  "esim.expired": EsimStatus.EXPIRED,
  "esim.cancelled": EsimStatus.CANCELLED,
  "esim.revoked": EsimStatus.CANCELLED,
};

const eventSchema = z.object({
  event: z.string(),
  created: z.string().optional(),
  data: z
    .object({
      partner_ref: z.string().nullish(),
      iccid: z.string().nullish(),
      total_bytes: z.number().nullish(),
      used_bytes: z.number().nullish(),
    })
    .loose()
    .default({}),
});

/**
 * MegaEsim → us. Add https://<your domain>/api/webhooks/megaesim/ as a webhook
 * in the MegaEsim dashboard (events: "*") and put the signing secret it shows
 * once in MEGAESIM_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  try {
    megaEsim.verifyWebhook(rawBody, req.headers.get("x-megaesim-signature"));
  } catch (error) {
    const status = error instanceof AppError ? error.status : 400;
    return Response.json({ error: (error as Error).message }, { status });
  }
  const parsed = eventSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) return Response.json({ error: "Unexpected payload" }, { status: 400 });
  const { event, data } = parsed.data;

  // MegaEsim events carry no id; the body (which includes a timestamp) identifies a delivery.
  const externalId = createHash("sha256").update(rawBody).digest("hex");
  return recordWebhook(WebhookSource.ESIM_PROVIDER, externalId, event, parsed.data, async () => {
    if (event === "esim.ready" || event === "order.failed") {
      // Re-read the order from MegaEsim rather than trusting the payload's shape.
      if (data.partner_ref) await checkoutService.syncByPartnerRef(data.partner_ref);
      return Boolean(data.partner_ref);
    }
    if (data.iccid && event in LIFECYCLE) {
      await checkoutService.updateEsimStatus(data.iccid, LIFECYCLE[event]);
      return true;
    }
    if (data.iccid && event === "esim.low_data" && data.total_bytes != null && data.used_bytes != null) {
      await checkoutService.updateEsimStatus(data.iccid, EsimStatus.ACTIVE, {
        totalBytes: data.total_bytes,
        usedBytes: data.used_bytes,
      });
      return true;
    }
    return false;
  });
}
