/** Money for people to read: whole dollars under 10k, then compact (12.4k, 1.3M). */
export function money(n: number): string {
  if (!isFinite(n)) return "$0";
  const a = Math.abs(n);
  if (a >= 1e6) return `$${(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e4) return `$${(n / 1e3).toFixed(0)}k`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/** A rounded range like "$2.1k to $6.9k". */
export const range = (lo: number, hi: number) => `${money(lo)} to ${money(hi)}`;

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan";
