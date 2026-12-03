import { VENDOR_CATEGORIES, type Product } from "../kb/vendors";
import { d, type Dual } from "../kb/types";
import type { Plan } from "./plan";

export interface Shortlist { part: string; partName: string; label: string; products: (Product & { why: string })[]; none?: boolean }

/** Which products can meet the hosting rule. Hosting 'any' allows everything. */
const allowed = (hosting: string, where: string) => (hosting === "onprem" ? where.includes("o") : hosting === "private" ? where.includes("p") || where.includes("o") : true);

/** For every part in the plan, a short list of example products that fit the hosting, team and budget answers. */
export function buildShortlist(plan: Plan): Shortlist[] {
  const p = plan.profile;
  const hosting = p.sensitivity === "secret" ? "onprem" : p.sensitivity === "regulated" && p.hosting === "any" ? "private" : p.hosting;
  const preferManaged = p.team === "none" || p.budget === "low";
  const preferOpen = p.team === "ml" && p.budget !== "low";
  const out: Shortlist[] = [];
  for (const c of plan.components) {
    const cat = VENDOR_CATEGORIES.find((x) => x.part === c.id);
    if (!cat) continue;
    const fit = cat.products.filter((x) => allowed(hosting, x.where));
    const rank = (x: Product) => (preferManaged ? (x.kind === "open source" ? 1 : 0) : preferOpen ? (x.kind === "open source" ? 0 : 1) : x.kind === "cloud platform" ? 0 : 1);
    const sorted = [...fit].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
    out.push({
      part: c.id, partName: c.name, label: cat.label,
      none: sorted.length === 0,
      products: sorted.map((x) => ({
        ...x,
        why: !x.where.includes("a") && hosting === "any" ? "Runs in your own environment" : hosting !== "any" && x.where.includes("p") ? "Can stay inside your cloud boundary" : x.kind === "open source" ? "Open source, no licence fee" : x.kind === "source available" ? "Source is available; check the licence terms" : x.kind === "managed" ? "Quickest to start" : "Fits clouds you may already use",
      })),
    });
  }
  return out;
}

export const hostingNote = (plan: Plan): Dual => {
  const p = plan.profile;
  if (p.sensitivity === "secret" || p.hosting === "onprem") return d("Because your data must stay on hardware you control, only products that can run on your own hardware are shown.", "On-premises or secret-data constraint: shortlist limited to products deployable on your own infrastructure.");
  if (p.hosting === "private" || p.sensitivity === "regulated") return d("Because your data must stay inside your own cloud boundary, products with private options are shown.", "Private-endpoint or in-tenancy constraint: shortlist favours products with private connectivity or self-hosting.");
  return d("Any hosting is allowed, so hosted services are shown first for a quick start.", "No hosting restriction: managed and hosted options are available.");
};
