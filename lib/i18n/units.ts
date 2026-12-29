/**
 * Data sizes, trip lengths and dates in a language, from the `units` messages.
 * Works in server and client components:
 *
 *   const u = units(locale, messages.units);
 *   u.size(5)          // "5 GB", "5 Go", "5 ГБ"
 *   u.validity(30)     // "30 days", "30 jours", "30 дней"
 *   u.plan(plan)       // "5 GB, 30 days"
 *
 * lib/format.ts and lib/admin/labels.ts are the English versions, used by the
 * admin panel, the invoice and the mobile API.
 */
import type { PlanOption } from "@/lib/catalogue";
import { formatMoney } from "@/lib/currency";
import { formatDate as englishDate } from "@/lib/format";
import { LOCALE_META, type Locale } from "./config";
import { format, plural } from "./format";
import type { Messages } from "./types";

/** Keeps "30 days" and "5 GB" on one line. */
const NBSP = "\u00a0";
const joined = (text: string) => text.replace(/(\d) /g, `$1${NBSP}`);

export function units(locale: Locale, t: Messages["units"]) {
  const { intl } = LOCALE_META[locale];
  const number = (value: number) => new Intl.NumberFormat(intl, { maximumFractionDigits: 1, useGrouping: false }).format(value);

  /** "5 GB", "500 MB", "Unlimited" */
  const size = (gb: number | null) => {
    if (gb === null) return t.unlimited;
    return joined(gb < 1 ? format(t.mb, { count: Math.round(gb * 1024) }) : format(t.gb, { count: number(gb) }));
  };
  /** Same, from megabytes. */
  const megabytes = (mb: number | null) => size(mb === null ? null : mb / 1024);
  /** "30 days" */
  const days = (count: number) => joined(plural(locale, count, t.days));

  return {
    number,
    size,
    megabytes,
    days,
    /** "41 countries" */
    countries: (count: number) => joined(plural(locale, count, t.countries)),
    /** "30 days", "No expiry" */
    validity: (count: number | null) => (count === null ? t.noExpiry : days(count)),
    /** "Explorer · 5 GB · 30 days" */
    describe: (name: string, mb: number | null, count: number | null) =>
      [name, megabytes(mb), count === null ? t.noExpiry : days(count)].join(" · "),
    /** "5 GB, 30 days", "Unlimited data, 7 days, calls & SMS" */
    plan: (plan: Pick<PlanOption, "dataGb" | "validityDays" | "details">) =>
      format(plan.details?.kind === "number" ? t.planNameCalls : t.planName, {
        data: plan.dataGb === null ? t.unlimitedData : size(plan.dataGb),
        validity: plan.validityDays === null ? t.noExpiryInline : days(plan.validityDays),
      }),
    /** 450, "EUR" → "€4.50", "4,50 €" */
    money: (minor: number, currency: string) => formatMoney(minor, intl, { currency }),
    /** "2 Nov 2026" */
    date: (date: Date) =>
      locale === "en"
        ? englishDate(date)
        : new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric" }).format(date),
    /** "2 November 2026" */
    longDate: (date: Date) => new Intl.DateTimeFormat(intl, { dateStyle: "long" }).format(date),
    /** "2 Nov" */
    shortDate: (date: Date) =>
      locale === "en"
        ? englishDate(date).replace(/ \d{4}$/, "")
        : new Intl.DateTimeFormat(intl, { day: "numeric", month: "short" }).format(date),
    /** "just now", "12 minutes ago", "2 months ago" */
    ago: (date: Date, now = Date.now()) => {
      const seconds = Math.round((now - date.getTime()) / 1000);
      const step = STEPS.find(([length]) => seconds >= length);
      if (!step) return t.justNow;
      return new Intl.RelativeTimeFormat(intl).format(-Math.floor(seconds / step[0]), step[1]);
    },
  };
}

const STEPS: [seconds: number, unit: Intl.RelativeTimeFormatUnit][] = [
  [60 * 60 * 24 * 365, "year"],
  [60 * 60 * 24 * 30, "month"],
  [60 * 60 * 24, "day"],
  [60 * 60, "hour"],
  [60, "minute"],
];
