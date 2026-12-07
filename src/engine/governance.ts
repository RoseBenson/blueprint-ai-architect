import type { Plan } from "./plan";

export type Status = "idea" | "planned" | "building" | "live" | "retired";
export const STATUSES: { id: Status; label: string }[] = [
  { id: "idea", label: "Idea" }, { id: "planned", label: "Planned" }, { id: "building", label: "Building" }, { id: "live", label: "Live" }, { id: "retired", label: "Retired" },
];

/** The register entry for one AI system. Typed in by a person, so treat it as a note, not a record of truth. */
export interface Gov { owner: string; status: Status; nextReview: string; notes: string }
export const emptyGov = (): Gov => ({ owner: "", status: "planned", nextReview: "", notes: "" });

export type ReviewArea = "technical" | "security" | "legal" | "privacy" | "business" | "clinical" | "modelrisk" | "safety" | "equality";
export interface AreaInfo { id: ReviewArea; label: string; who: string }
export const AREAS: AreaInfo[] = [
  { id: "technical", label: "Technical architecture", who: "Usually an engineering lead or architect" },
  { id: "security", label: "Security", who: "Usually a security specialist" },
  { id: "legal", label: "Legal and compliance", who: "Usually legal counsel or a compliance officer" },
  { id: "privacy", label: "Data protection and privacy", who: "Usually a data protection officer or privacy lead" },
  { id: "business", label: "Business owner (scope and value)", who: "The person accountable for the outcome" },
  { id: "clinical", label: "Clinical safety", who: "Usually a clinical safety officer" },
  { id: "modelrisk", label: "Model risk", who: "Usually the model risk or validation function" },
  { id: "safety", label: "Machinery and functional safety", who: "Usually a safety engineer" },
  { id: "equality", label: "Equality and public-sector duties", who: "Usually an equality or policy lead" },
];
export const areaInfo = (id: string): AreaInfo => AREAS.find((a) => a.id === id) ?? AREAS[0];

export type Outcome = "approved" | "changes" | "rejected";
export const OUTCOMES: { id: Outcome; label: string }[] = [{ id: "approved", label: "Approved" }, { id: "changes", label: "Changes needed" }, { id: "rejected", label: "Not approved" }];

/** One recorded review. The fingerprint says which answers and cost assumptions it covered. */
export interface Review { area: ReviewArea; name: string; role: string; date: string; outcome: Outcome; comment: string; fingerprint: string; /** An edit check over the other fields. Empty on records made before it existed. */ seal: string }

function hash16(s: string): string {
  let a = 0x811c9dc5, b = 0x9747b28c;
  for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 0x01000193) >>> 0; b = Math.imul(b ^ s.charCodeAt(i), 0x85ebca6b) >>> 0; b ^= b >>> 13; }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}
/**
 * An edit check, not a signature. Anyone who can run this code can recompute it, so it only reveals records that were changed by hand
 * (for example in a backup file) without anyone recalculating the check. It cannot prove who made a record.
 */
export const sealReview = (r: Omit<Review, "seal">): string => hash16(JSON.stringify([r.area, r.name, r.role, r.date, r.outcome, r.comment, r.fingerprint]));
export const isAltered = (r: Review): boolean => r.seal !== "" && r.seal !== sealReview(r);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n) : "");
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export function cleanGov(raw: unknown): Gov {
  const g = emptyGov();
  if (!isObj(raw)) return g;
  g.owner = text(raw.owner, 80);
  g.notes = text(raw.notes, 500);
  if (STATUSES.some((s) => s.id === raw.status)) g.status = raw.status as Status;
  if (isDate(raw.nextReview)) g.nextReview = raw.nextReview;
  return g;
}

export function cleanReviews(raw: unknown): Review[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Review[] = [];
  for (const r of raw) {
    if (!isObj(r) || !AREAS.some((a) => a.id === r.area) || !OUTCOMES.some((o) => o.id === r.outcome) || !isDate(r.date)) continue;
    if (seen.has(r.area as string)) continue; // one record per area: the latest
    seen.add(r.area as string);
    out.push({ area: r.area as ReviewArea, name: text(r.name, 80), role: text(r.role, 80), date: r.date, outcome: r.outcome as Outcome, comment: text(r.comment, 500), fingerprint: text(r.fingerprint, 16), seal: text(r.seal, 16) });
  }
  return out.slice(0, AREAS.length);
}

function stable(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (isObj(v)) return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v) ?? "null";
}

/** A short hash of the answers and the cost assumptions in force. When it changes, earlier sign-offs no longer describe the plan. */
export function fingerprint(plan: Plan): string {
  const s = stable([plan.profile, plan.assumptions]);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** Which reviews this kind of system should have before launch. A suggestion, not a legal list. */
export function requiredReviews(plan: Plan): ReviewArea[] {
  const p = plan.profile;
  const out: ReviewArea[] = ["technical", "security", "legal", "business"];
  if (p.sensitivity !== "public" && p.sensitivity !== "internal") out.push("privacy");
  if (p.industry === "healthcare") out.push("clinical");
  if (p.industry === "finance" || p.industry === "insurance") out.push("modelrisk");
  if (p.industry === "manufacturing") out.push("safety");
  if (p.industry === "public") out.push("equality");
  return out;
}

export type ReviewStatus = "not reviewed" | "in review" | "changes requested" | "approved" | "out of date";
export interface ReviewState {
  required: ReviewArea[];
  status: ReviewStatus;
  /** Required areas with a current approval. */
  approved: number;
  /** Areas whose record covers an older version of the plan. */
  stale: ReviewArea[];
  /** Areas whose record no longer matches its edit check. */
  altered: ReviewArea[];
}

export function reviewState(plan: Plan, reviews: Review[]): ReviewState {
  const fp = fingerprint(plan);
  const required = requiredReviews(plan);
  const cur = reviews.filter((r) => r.fingerprint === fp);
  const stale = reviews.filter((r) => r.fingerprint !== fp).map((r) => r.area);
  const approved = required.filter((a) => cur.some((r) => r.area === a && r.outcome === "approved")).length;
  let status: ReviewStatus;
  if (!reviews.length) status = "not reviewed";
  else if (cur.some((r) => r.outcome !== "approved")) status = "changes requested";
  else if (approved === required.length) status = "approved";
  else if (!cur.length) status = "out of date";
  else status = "in review";
  const altered = reviews.filter(isAltered).map((r) => r.area);
  return { required, status, approved, stale, altered };
}

export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
