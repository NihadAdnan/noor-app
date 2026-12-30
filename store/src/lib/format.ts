export function taka(n: number) {
  return "৳" + Math.round(n).toLocaleString("en-US");
}

export function discountPct(price: number, compareAt?: number | null) {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round((1 - price / compareAt) * 100);
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

/** Bangla numerals, as typed on a Bangla keyboard, become 0–9. */
export const latinDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

/** Accepts 01XXXXXXXXX, 1XXXXXXXXX, +8801XXXXXXXXX; returns 01XXXXXXXXX or null. */
export function normalizeBdPhone(input: string) {
  const digits = latinDigits(input).replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("880")) local = local.slice(3);
  if (local.length === 10 && local.startsWith("1")) local = "0" + local;
  return /^01[3-9]\d{8}$/.test(local) ? local : null;
}

export function formatPhone(p: string) {
  return `+880 ${p.slice(1, 5)} ${p.slice(5, 8)} ${p.slice(8)}`;
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

export function formatDateTime(d: Date) {
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}
