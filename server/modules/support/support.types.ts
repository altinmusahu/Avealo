import type { z } from "zod";
import type { contactSchema, SUPPORT_TOPICS } from "./support.schema";

export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
export type ContactInput = z.infer<typeof contactSchema>;

export const SUPPORT_TOPIC_LABELS: Record<SupportTopic, string> = {
  "before-buying": "Before buying",
  installing: "Installing",
  "no-connection": "No connection",
  billing: "Billing & refunds",
  other: "Something else",
};
