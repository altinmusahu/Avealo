/** Display formatting shared by account pages. Fixed to en-GB until locales land. */

const LOCALE = "en-GB";
const DAY_MS = 24 * 60 * 60 * 1000;
// en-GB abbreviates September as "Sept"; the design uses three letters throughout.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NBSP = " "; // keeps "30 days" and "5 GB" on one line

/** 450, "EUR" → "€4.50" */
export function formatMoney(minor: number, currency: string) {
  return new Intl.NumberFormat(LOCALE, { style: "currency", currency }).format(minor / 100);
}

/** 3277 → "3.2"; 5120 → "5" (whole gigabytes drop the decimal). */
export function formatGb(mb: number) {
  const gb = mb / 1024;
  return Number.isInteger(gb) ? String(gb) : (Math.floor(gb * 10) / 10).toFixed(1);
}

/** "Explorer · 5 GB · 30 days" */
export function describePlan(planName: string, dataTotalMb: number | null, validityDays: number) {
  const data = dataTotalMb === null ? "Unlimited" : `${formatGb(dataTotalMb)}${NBSP}GB`;
  return `${planName} · ${data} · ${validityDays}${NBSP}days`;
}

/** "2 Nov 2026" */
export function formatDate(date: Date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "7 Nov, 18:40" */
export function formatDateTime(date: Date) {
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  const time = date.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

/** "Tuesday, 3 November" */
export function formatToday(date = new Date()) {
  const weekday = date.toLocaleDateString(LOCALE, { weekday: "long" });
  const dayMonth = date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" });
  return `${weekday}, ${dayMonth}`;
}

/** Whole days until `date`, rounded up, never negative. */
export function daysUntil(date: Date, now = Date.now()) {
  return Math.max(0, Math.ceil((date.getTime() - now) / DAY_MS));
}

/** "Lea Berisha" → "LB"; falls back to the email's first letter. */
export function initials(name: string | null, email: string) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return email[0]?.toUpperCase() ?? "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}
