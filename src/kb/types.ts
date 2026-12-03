/** Text that reads differently for each audience. Plain is for business readers, tech is for engineers. */
export type Mode = "plain" | "tech";
export interface Dual { plain: string; tech: string }
/** Short helper so the knowledge files stay readable. */
export const d = (plain: string, tech: string): Dual => ({ plain, tech });
export const pick = (x: Dual, m: Mode): string => x[m];

export interface Option { id: string; label: string; hint?: Dual }
export type Group = "Goal" | "Data" | "Constraints" | "Team";
export interface Question {
  id: keyof Profile;
  group: Group;
  text: Dual;
  help: Dual;
  multi?: boolean;
  options: Option[];
  /** Used when the person skips the question. */
  fallback: string | string[];
}

/** Everything the architect needs to know. Every field has a sensible default, so a partial interview still works. */
export interface Profile {
  name: string;
  summary: string;
  industry: string;
  goals: string[];
  users: string;
  volume: string;
  knowledge: string[];
  dataSize: string;
  freshness: string;
  stakes: string;
  sensitivity: string;
  hosting: string;
  latency: string;
  integration: string;
  team: string;
  budget: string;
  timeline: string;
  oversight: string;
  languages: string;
}
export type Answers = Partial<Profile>;

export type Layer = "users" | "experience" | "orchestration" | "intelligence" | "knowledge" | "integration" | "governance";
export interface Component {
  id: string;
  name: string;
  layer: Layer;
  desc: Dual;
  /** Typical ways to get it: build it, or use a managed service. Described by kind, so the advice does not go stale. */
  options: Dual;
  /** Where data flows next. Only links to components that are in the design are drawn. */
  to: string[];
}

export type Level = "high" | "medium" | "low";
export interface Risk { id: string; title: string; level: Level; why: Dual; fix: Dual }

export interface Decision { id: string; title: string; choice: string; why: Dual; alternative: Dual }

export interface CostLine { label: string; monthly: number; note: Dual }
export interface CostAssumptions {
  requestsPerDay: number;
  /** Model calls behind one request (agents make several). */
  calls: number;
  inTokens: number;
  outTokens: number;
  retrievalTokens: number;
  cacheHitPct: number;
  /** Dollars per million tokens, for each model size. These are placeholders to edit, not quotes. */
  price: Record<"small" | "mid" | "frontier", { in: number; out: number }>;
  callCost: number;
  /** Share of requests a person looks at, how long each look takes, and what an hour of their time costs. */
  reviewShare: number;
  reviewMinutes: number;
  reviewRate: number;
  weeklyRate: number;
  maintainFte: number;
  annualFteCost: number;
}
export interface CostResult {
  lines: CostLine[];
  monthlyLikely: number;
  monthlyLow: number;
  monthlyHigh: number;
  buildWeeks: number;
  buildCost: number;
  firstYear: number;
  tier: "small" | "mid" | "frontier";
}

export interface Phase { name: string; weeks: number; goal: Dual; steps: Dual[]; exit: Dual }
