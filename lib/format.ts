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

/** 3277 → "3.2"; 1843 → "1.8"; 5120 → "5" (whole gigabytes drop the decimal). */
export function formatGb(mb: number) {
  const gb = Math.round((mb / 1024) * 10) / 10;
  return Number.isInteger(gb) ? String(gb) : gb.toFixed(1);
}

/** 5120 → "5 GB"; 500 → "500 MB" */
export function formatData(mb: number) {
  return mb < 1024 ? `${Math.round(mb)}${NBSP}MB` : `${formatGb(mb)}${NBSP}GB`;
}

/** 30 → "30 days"; null → "No expiry" */
export function validityLabel(days: number | null) {
  return days === null ? "No expiry" : `${days}${NBSP}${days === 1 ? "day" : "days"}`;
}

/** "Explorer · 5 GB · 30 days" */
export function describePlan(planName: string, dataTotalMb: number | null, validityDays: number | null) {
  const data = dataTotalMb === null ? "Unlimited" : formatData(dataTotalMb);
  return `${planName} · ${data} · ${validityLabel(validityDays)}`;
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

/** "just now", "12 minutes ago", "2 hours ago", "6 days ago", "2 months ago" */
export function formatRelative(date: Date, now = Date.now()) {
  const seconds = Math.round((now - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "year"],
    [60 * 60 * 24 * 30, "month"],
    [60 * 60 * 24, "day"],
    [60 * 60, "hour"],
    [60, "minute"],
  ];
  const [size, unit] = units.find(([size]) => seconds >= size)!;
  const count = Math.floor(seconds / size);
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

/** "8941000000123456789" → "8941 0000 0012 3456 789" */
export function formatIccid(iccid: string) {
  return iccid.replace(/(.{4})(?=.)/g, "$1 ");
}
