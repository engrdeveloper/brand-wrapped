import type { Currency } from "./types.ts";

const SYMBOL: Record<Currency, string> = { EUR: "€", USD: "$", GBP: "£" };

export function money(value: number, currency: Currency, digits?: number): string {
  const d = digits ?? (Math.abs(value) >= 100 ? 0 : 2);
  const fixed = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${value < 0 ? "−" : ""}${SYMBOL[currency] ?? ""}${fixed}`;
}

export function compactMoney(value: number, currency: Currency): string {
  if (Math.abs(value) < 10_000) return money(value, currency, 0);
  return `${SYMBOL[currency] ?? ""}${compact(value)}`;
}

export function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (abs >= 10_000) return `${trim(value / 1_000, 0)}k`;
  if (abs >= 1_000) return `${trim(value / 1_000)}k`;
  return Math.round(value).toLocaleString("en-US");
}

function trim(value: number, digits = 1) {
  return value.toFixed(digits).replace(/\.0$/, "");
}

export function int(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits).replace(/\.0$/, "")}%`;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// "table bookings via DM" -> "bookings", "trial sign-ups" -> "sign-ups", "orders" -> "orders"
export function resultShort(label: string): string {
  const head = label.split(/\s+via\s+/)[0] ?? label;
  const words = head.split(" ");
  return words[words.length - 1] ?? label;
}
