import type { Archetype } from "../kb/archetypes";
import type { CostAssumptions, CostResult, Profile } from "../kb/types";

export const VOLUME_PER_DAY: Record<string, number> = { tiny: 50, small: 500, medium: 10_000, large: 200_000, huge: 2_000_000 };
const SCALE = ["tiny", "small", "medium", "large", "huge"];
const byScale = (p: Profile, vals: number[]) => vals[Math.max(0, SCALE.indexOf(p.volume))] ?? vals[1];

/** Placeholders only. Real prices vary by supplier and change often, so the app asks people to edit them. */
export const DEFAULT_PRICES: CostAssumptions["price"] = {
  small: { in: 0.3, out: 1.2 },
  mid: { in: 3, out: 15 },
  frontier: { in: 12, out: 60 },
};

export type Tier = CostResult["tier"];

/** Which model size suits this project. The reasons are given to the reader in decisions.ts. */
export function chooseTier(p: Profile, archs: Archetype[]): Tier {
  const ids = new Set(archs.map((a) => a.id));
  if (!archs.some((a) => a.llm)) return "mid";
  if ((ids.has("classifier") || ids.has("moderation")) && ids.size === 1) return "small";
  if (ids.has("voice") && p.latency === "instant") return "small";
  if (ids.has("agent") && p.stakes !== "low") return "frontier";
  if (p.stakes === "high") return "frontier";
  if (p.volume === "huge") return "small";
  return "mid";
}

export function defaultAssumptions(p: Profile, archs: Archetype[]): CostAssumptions {
  const primary = archs[0];
  const llmArchs = archs.filter((a) => a.llm);
  // the main pattern carries the full per-request load; each extra pattern adds a smaller share
  const extra = (f: (a: Archetype) => number) => llmArchs.slice(primary.llm ? 1 : 0).reduce((s, a) => s + 0.3 * f(a), 0);
  const own = (f: (a: Archetype) => number) => (primary.llm ? f(primary) : 0);
  const calls = Math.max(1, own((a) => a.tokens.calls) + extra((a) => a.tokens.calls));
  const perCall = (f: (a: Archetype) => number) => (own(f) + extra(f)) / calls;
  const reviewShare = p.oversight === "always" ? 1 : p.oversight === "sampled" ? byScale(p, [0.1, 0.1, 0.05, 0.01, 0.005]) : 0; // spot-checks shrink as volume grows
  return {
    requestsPerDay: VOLUME_PER_DAY[p.volume] ?? 500,
    calls: Math.round(calls * 10) / 10,
    inTokens: Math.round(perCall((a) => a.tokens.in)),
    outTokens: Math.round(perCall((a) => a.tokens.out)),
    retrievalTokens: Math.round(perCall((a) => a.tokens.retrieval)),
    cacheHitPct: p.freshness === "live" ? 0 : p.volume === "large" || p.volume === "huge" ? 20 : 8,
    price: structuredClone(DEFAULT_PRICES),
    callCost: archs.reduce((s, a, i) => s + a.callCost * (i === 0 ? 1 : 0.5), 0),
    reviewShare,
    reviewMinutes: archs.some((a) => a.id === "copilot" || a.id === "docproc") ? 3 : 1.5,
    reviewRate: 40,
    weeklyRate: 3500,
    maintainFte: p.volume === "large" || p.volume === "huge" || archs.some((a) => a.id === "agent") ? 1 : p.volume === "tiny" || p.volume === "small" ? 0.2 : 0.5,
    annualFteCost: 140_000,
  };
}

const DAYS = 30.4;

/** Person-weeks to a first production release, scaled for the project's difficulty. */
export function effortWeeks(p: Profile, archs: Archetype[]): number {
  let w = archs.reduce((s, a, i) => s + (i === 0 ? a.effortWeeks : a.effortWeeks * 0.4), 0);
  if (p.integration === "actions") w *= 1.25;
  if (p.sensitivity === "regulated" || p.sensitivity === "secret") w *= 1.25;
  w *= p.languages === "many" ? 1.25 : p.languages === "few" ? 1.1 : 1;
  if (p.freshness === "live") w *= 1.15;
  if (p.hosting === "onprem") w *= 1.2;
  w *= p.team === "none" ? 1.4 : p.team === "devs" ? 1.15 : 1;
  return Math.round(w);
}

export function computeCost(p: Profile, archs: Archetype[], a: CostAssumptions, componentIds: Set<string>, tier: Tier): CostResult {
  const lines: CostResult["lines"] = [];
  const reqMonth = a.requestsPerDay * DAYS;
  const llm = archs.some((x) => x.llm);
  const selfHosted = p.hosting === "onprem" || p.sensitivity === "secret";
  const router = componentIds.has("router");

  if (llm) {
    const useful = 1 - Math.min(0.9, a.cacheHitPct / 100);
    const inTok = reqMonth * a.calls * (a.inTokens + a.retrievalTokens) * useful;
    const outTok = reqMonth * a.calls * a.outTokens * useful;
    const priceOf = (t: Tier) => a.price[t];
    // with a router, most traffic goes to the small model
    const blend = (k: "in" | "out") => (router && tier !== "small" ? 0.7 * priceOf("small")[k] + 0.3 * priceOf(tier)[k] : priceOf(tier)[k]);
    if (selfHosted) {
      lines.push({ label: "Self-hosted model servers", monthly: byScale(p, [1500, 2500, 6000, 25_000, 90_000]), note: { plain: "Rented or owned computers with graphics chips, running an open model inside your own walls. The per-word price below does not apply.", tech: "GPU capacity for an open-weights model, sized to volume with headroom. Per-token pricing is not used. Add serving-engineering effort." } });
    } else {
      const uplift = p.hosting === "private" ? 1.15 : 1;
      lines.push({ label: "Language model usage", monthly: ((inTok / 1e6) * blend("in") + (outTok / 1e6) * blend("out")) * uplift, note: { plain: `Pay-per-use charges for the AI's reading and writing${router ? ", with a cheap model taking most of the load" : ""}.`, tech: `${Math.round(inTok / 1e6)}M input and ${Math.round(outTok / 1e6)}M output tokens a month on the ${tier} tier${router ? " (70% routed to small)" : ""}${p.hosting === "private" ? ", with a private-endpoint premium" : ""}.` } });
    }
  }
  if (a.callCost > 0) lines.push({ label: "Per-use engines", monthly: reqMonth * a.callCost, note: { plain: "Charges for reading images or documents, speech and similar services.", tech: "OCR, speech, vision or scoring calls, priced per request." } });
  lines.push({ label: "Hosting and application", monthly: byScale(p, [60, 150, 500, 3000, 15_000]), note: { plain: "Servers and cloud services that run the application itself.", tech: "Compute, storage, networking and managed services for the app tier." } });
  if (componentIds.has("vector-db") || componentIds.has("search-index")) lines.push({ label: "Search and knowledge stores", monthly: byScale(p, [30, 100, 400, 2500, 10_000]) * (p.dataSize === "large" ? 2 : 1), note: { plain: "Storing your documents in a form the AI can search.", tech: "Vector and keyword index hosting, scaled with corpus size." } });
  if (componentIds.has("ml-model") || componentIds.has("mlops")) lines.push({ label: "Model training and serving", monthly: byScale(p, [100, 250, 900, 4000, 20_000]), note: { plain: "Computers that train and run your prediction model.", tech: "Scheduled training jobs plus batch or online inference." } });
  const modelCost = lines.reduce((s, l) => s + l.monthly, 0);
  lines.push({ label: "Monitoring and logging", monthly: Math.max(50, modelCost * 0.05), note: { plain: "Seeing what is happening: speed, errors and spending.", tech: "Tracing, metrics, log retention and alerting." } });
  if (a.reviewShare > 0) {
    const hours = (reqMonth * a.reviewShare * a.reviewMinutes) / 60;
    lines.push({ label: "People reviewing results", monthly: hours * a.reviewRate, note: { plain: `About ${Math.round(hours).toLocaleString()} hours a month of staff time checking results. This is often the biggest cost, and the main reason to automate the safe cases.`, tech: `${Math.round(hours).toLocaleString()} reviewer-hours a month at the stated share and handling time. Raise confidence thresholds to shrink it.` } });
  }
  lines.push({ label: "Ongoing care and improvement", monthly: (a.maintainFte * a.annualFteCost) / 12, note: { plain: "Someone keeping it healthy: fixing, tuning and adding to it.", tech: `${a.maintainFte} FTE of maintenance, evaluation and iteration.` } });

  const monthlyLikely = lines.reduce((s, l) => s + l.monthly, 0);
  const weeks = effortWeeks(p, archs);
  const buildCost = weeks * a.weeklyRate;
  return { lines, monthlyLikely, monthlyLow: monthlyLikely * 0.6, monthlyHigh: monthlyLikely * 1.9, buildWeeks: weeks, buildCost, firstYear: buildCost + monthlyLikely * 12, tier };
}
