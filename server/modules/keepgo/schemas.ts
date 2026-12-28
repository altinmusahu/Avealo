import "server-only";
import { z } from "zod";

/*
 * What Keepgo answers, limited to the fields we use. Unknown fields are
 * ignored, and anything optional may be missing or null.
 */

const number = z.union([z.number(), z.string().regex(/^-?\d+(?:\.\d+)?$/).transform(Number)]);
const optionalNumber = number.nullish().transform((value) => value ?? null);
const text = z.string().nullish().transform((value) => value || null);
const id = z.union([z.string(), z.number()]).transform(String);

export const refillSchema = z.object({
  title: text,
  amount_mb: optionalNumber,
  amount_days: optionalNumber,
  price_usd: number,
  voice_minutes: optionalNumber,
  sms_count: optionalNumber,
});
export type KeepgoRefill = z.output<typeof refillSchema>;

export const bundleSchema = z.object({
  id: number.pipe(z.number().int()),
  name: z.string(),
  bundle_type: z.string().nullish().transform((value) => value ?? ""),
  product_type: text,
  coverage: z.array(z.string()).nullish().transform((value) => value ?? []),
  refills: z.array(refillSchema).nullish().transform((value) => value ?? []),
  privacy_ip: text,
  kyc_required: z.boolean().nullish().transform((value) => value ?? false),
  block_tier: text,
});
export type KeepgoBundle = z.output<typeof bundleSchema>;

/** Only /bundles/{id} lists the networks; /bundles leaves them out. */
export const bundleNetworksSchema = z.object({
  bundle: z.object({
    networks: z
      .array(z.object({ title: z.string(), local_networks: z.array(z.string()).nullish() }))
      .nullish()
      .transform((value) => value ?? []),
  }),
});
export type KeepgoNetworks = z.output<typeof bundleNetworksSchema>["bundle"]["networks"];

export const bundlesSchema = z.object({ bundles: z.array(z.unknown()) });

const dataBundleSchema = z.object({
  id: optionalNumber,
  status: z.string(),
  allowed_usage_kb: optionalNumber,
  remaining_usage_kb: optionalNumber,
  assigned_at: text,
  expire_at: text,
});

/** The part of a line that both the API and the usage webhook carry. */
export const lineUsageSchema = z.object({
  iccid: id,
  status: z.string(),
  allowed_usage_kb: optionalNumber,
  remaining_usage_kb: optionalNumber,
  data_bundles: z.array(dataBundleSchema).nullish().transform((value) => value ?? []),
});
export type LineUsage = z.output<typeof lineUsageSchema>;

export const lineListItemSchema = lineUsageSchema.extend({ bundle: text });
export type LineListItem = z.output<typeof lineListItemSchema>;

export const linesSchema = z.object({
  sim_cards: z.object({
    current_page: number,
    last_page: number,
    total: number,
    items: z.array(lineListItemSchema),
  }),
});

export const lineDetailsSchema = z.object({
  sim_card: lineUsageSchema.extend({
    lpa_code: text,
    phone_number: text,
    bundle_id: optionalNumber,
    bundle: text,
    block_tier: text,
  }),
});
export type LineDetails = z.output<typeof lineDetailsSchema>["sim_card"];

const newLineSchema = z.object({ iccid: id, lpa_code: text, phone_number: text });
export type NewLine = z.output<typeof newLineSchema>;

export const createdLineSchema = z.object({
  sim_card: z.union([newLineSchema.transform((line) => [line]), z.array(newLineSchema)]),
  data_bundle_id: optionalNumber,
  transaction_id: id.nullish().transform((value) => value ?? null),
});

export const asyncAcceptedSchema = z.object({ request_id: z.string().min(1) });

export const refilledSchema = z.object({
  data_bundle_id: optionalNumber,
  transaction_id: id.nullish().transform((value) => value ?? null),
});

export const asyncResultSchema = z.object({
  status: z.string(),
  result: z
    .object({
      sim_cards: z.array(newLineSchema).nullish(),
      transaction_id: id.nullish(),
      reason: text,
      code: text,
    })
    .nullish(),
});

export const availableRefillsSchema = z.object({ available_refills: z.array(refillSchema) });
export const balanceSchema = z.object({ account_balance: number });

export const transactionSchema = z.object({
  created_at: text,
  status: text,
  amount: optionalNumber,
  transaction_id: id.nullish().transform((value) => value ?? null),
  reason: text,
});
export type KeepgoTransaction = z.output<typeof transactionSchema>;
export const transactionsSchema = z.object({ transactions: z.object({ data: z.array(transactionSchema) }) });

export const refundSchema = z.object({ status: z.string(), refund_id: id });

/** "2022-08-11 11:57:27" is UTC at Keepgo; without a zone JavaScript would read it as local time. */
export function keepgoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(/(?:Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}
