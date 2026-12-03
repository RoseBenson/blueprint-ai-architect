import { normalizeProfile } from "../kb/questions";
import type { CostAssumptions, Profile } from "../kb/types";
import { cleanGov, cleanReviews, emptyGov, type Gov, type Review } from "./governance";
import type { Cloud } from "./iac";
import type { ValueInputs } from "./value";

/** The extras that belong to a plan but are not interview answers. */
export interface Extras { value: Partial<ValueInputs>; ready: Record<string, number>; cloud: Cloud; /** Register entry for this system. */ gov: Gov; /** Recorded reviews, one per area. */ reviews: Review[] }
export const emptyExtras = (): Extras => ({ value: {}, ready: {}, cloud: "aws", gov: emptyGov(), reviews: [] });

export interface Shared { profile: Partial<Profile>; overrides: Partial<CostAssumptions>; extras: Extras }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const NUM = (v: unknown) => typeof v === "number" && Number.isFinite(v);

/** Keeps only numbers that make sense, so a link or backup cannot inject odd values. */
export function cleanExtras(raw: unknown): Extras {
  const out = emptyExtras();
  if (!isObj(raw)) return out;
  if (isObj(raw.value)) for (const [k, v] of Object.entries(raw.value)) if (NUM(v) && Math.abs(v as number) < 1e12) (out.value as Record<string, number>)[k] = v as number;
  if (isObj(raw.ready)) for (const [k, v] of Object.entries(raw.ready)) if (NUM(v) && (v as number) >= 0 && (v as number) <= 3) out.ready[k] = Math.round(v as number);
  if (raw.cloud === "aws" || raw.cloud === "azure" || raw.cloud === "gcp") out.cloud = raw.cloud;
  out.gov = cleanGov(raw.gov);
  out.reviews = cleanReviews(raw.reviews);
  return out;
}

const toB64 = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64 = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

/** A compact code that holds a whole plan, so it can be sent in a link. Nothing is stored on a server. */
export function encodeShare(x: Shared): string {
  return toB64(JSON.stringify({ v: 1, p: normalizeProfile(x.profile), o: x.overrides, e: x.extras }));
}

export function decodeShare(code: string): Shared | null {
  try {
    const o: unknown = JSON.parse(fromB64(code.trim()));
    if (!isObj(o) || o.v !== 1 || !isObj(o.p)) return null;
    const overrides: Partial<CostAssumptions> = {};
    if (isObj(o.o)) {
      for (const [k, v] of Object.entries(o.o)) if (NUM(v)) (overrides as Record<string, unknown>)[k] = v;
      const pr = o.o.price;
      if (isObj(pr) && ["small", "mid", "frontier"].every((t) => isObj(pr[t]) && NUM((pr[t] as Record<string, unknown>).in) && NUM((pr[t] as Record<string, unknown>).out))) overrides.price = pr as unknown as CostAssumptions["price"];
    }
    return { profile: normalizeProfile(o.p as Partial<Profile>), overrides, extras: cleanExtras(o.e) };
  } catch { return null; }
}

export const shareUrl = (base: string, x: Shared) => `${base}#plan=${encodeShare(x)}`;

export function codeFromHash(hash: string): string | null {
  const m = /[#&]plan=([A-Za-z0-9_-]+)/.exec(hash);
  return m ? m[1] : null;
}
