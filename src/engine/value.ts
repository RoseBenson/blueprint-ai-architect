import { industryById } from "../kb/industries";
import type { Plan } from "./plan";

/** Everything the business case depends on. All of it is a guess until you replace it with measurements. */
export interface ValueInputs {
  /** How many requests or tasks the system will see each month. */
  tasksPerMonth: number;
  /** Share of those that would otherwise take a person's time, in percent. */
  humanSharePct: number;
  /** Minutes saved on each such task. */
  minutesSaved: number;
  /** Share of people who actually use it, in percent. */
  adoptionPct: number;
  /** Fully loaded cost of an hour of the people's time. */
  hourlyCost: number;
  /** Mistakes, losses or incidents avoided each month. */
  errorsAvoided: number;
  /** What one of those costs. */
  costPerError: number;
  /** Extra sales or savings each month that are not about time. */
  otherMonthly: number;
}

const MINUTES: Record<string, number> = { rag: 6, docproc: 8, agent: 10, copilot: 15, classifier: 2, ml: 10, vision: 3, voice: 6, recsys: 0.2, codeassist: 20, bi: 15, anomaly: 8, translate: 12, moderation: 1, research: 45, coach: 10, summarise: 25 };
const HUMAN: Record<string, number> = { rag: 30, docproc: 60, agent: 40, copilot: 40, classifier: 70, ml: 20, vision: 60, voice: 40, recsys: 5, codeassist: 25, bi: 30, anomaly: 20, translate: 50, moderation: 80, research: 40, coach: 20, summarise: 50 };
/** Patterns that usually pay back through avoided losses or extra sales rather than saved time. */
export const LOSS_DRIVEN = new Set(["ml", "anomaly", "recsys", "vision"]);
const VOLUME_FACTOR = [1, 1, 0.6, 0.15, 0.05];
const SCALE = ["tiny", "small", "medium", "large", "huge"];

export function defaultValueInputs(plan: Plan): ValueInputs {
  const main = plan.archetypes[0];
  const vf = VOLUME_FACTOR[Math.max(0, SCALE.indexOf(plan.profile.volume))] ?? 1;
  return {
    tasksPerMonth: Math.round(plan.assumptions.requestsPerDay * 30),
    humanSharePct: Math.max(1, Math.round((HUMAN[main.id] ?? 30) * vf)),
    minutesSaved: MINUTES[main.id] ?? 5,
    adoptionPct: plan.profile.users === "systems" ? 100 : 60,
    hourlyCost: industryById(plan.profile.industry).hourlyCost,
    errorsAvoided: 0,
    costPerError: 0,
    otherMonthly: 0,
  };
}

export interface Scenario { label: string; benefit: number; running: number; build: number; net: number; payback: number | null; threeYear: number }
export interface ValueResult {
  timeValue: number;
  hoursSaved: number;
  errorValue: number;
  otherValue: number;
  monthlyBenefit: number;
  running: number;
  netMonthly: number;
  build: number;
  /** Months to earn back the build cost, or null if it never does. */
  payback: number | null;
  threeYearNet: number;
  roi3: number;
  /** Adoption needed for the benefit to cover the running cost, in percent. */
  breakEvenAdoption: number | null;
  scenarios: Scenario[];
  /** Cumulative net position at the end of each month, for 36 months. */
  curve: number[];
  lossDriven: boolean;
}

const pay = (build: number, net: number) => (net > 0 ? Math.round((build / net) * 10) / 10 : null);

export function computeValue(plan: Plan, v: ValueInputs): ValueResult {
  const adoption = Math.min(100, Math.max(0, v.adoptionPct)) / 100;
  const hoursSaved = Math.max(0, v.tasksPerMonth) * (Math.min(100, Math.max(0, v.humanSharePct)) / 100) * adoption * Math.max(0, v.minutesSaved) / 60;
  const timeValue = hoursSaved * Math.max(0, v.hourlyCost);
  const errorValue = Math.max(0, v.errorsAvoided) * Math.max(0, v.costPerError) * adoption;
  const otherValue = Math.max(0, v.otherMonthly);
  const monthlyBenefit = timeValue + errorValue + otherValue;
  const running = plan.cost.monthlyLikely;
  const build = plan.cost.buildCost;
  const netMonthly = monthlyBenefit - running;
  const scenario = (label: string, bf: number, rf: number, cf: number): Scenario => {
    const benefit = monthlyBenefit * bf, run = running * rf, b = build * cf;
    const net = benefit - run;
    return { label, benefit, running: run, build: b, net, payback: pay(b, net), threeYear: net * 36 - b };
  };
  const curve: number[] = [];
  for (let m = 1; m <= 36; m++) curve.push(netMonthly * m - build);
  const perAdoption = adoption > 0 ? (timeValue + errorValue) / adoption : 0;
  const breakEvenAdoption = perAdoption > 0 ? Math.round(Math.max(0, (running - otherValue)) / perAdoption * 100) : null;
  return {
    timeValue, hoursSaved, errorValue, otherValue, monthlyBenefit, running, netMonthly, build,
    payback: pay(build, netMonthly),
    threeYearNet: netMonthly * 36 - build,
    roi3: build + running * 36 > 0 ? (monthlyBenefit * 36 - running * 36 - build) / (build + running * 36) : 0,
    breakEvenAdoption: breakEvenAdoption !== null && breakEvenAdoption > 100 ? null : breakEvenAdoption,
    scenarios: [scenario("Cautious", 0.5, 1.3, 1.3), scenario("Likely", 1, 1, 1), scenario("Optimistic", 1.3, 0.85, 0.9)],
    curve,
    lossDriven: LOSS_DRIVEN.has(plan.archetypes[0].id),
  };
}
