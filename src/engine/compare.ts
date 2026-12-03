import type { Plan } from "./plan";

export interface PlanDiff {
  onlyA: string[];
  onlyB: string[];
  shared: string[];
  risksA: string[];
  risksB: string[];
  sharedRisks: string[];
  decisionChanges: { title: string; a: string; b: string }[];
}

const names = (xs: { name: string }[]) => xs.map((x) => x.name);
const only = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));

/** Lists what differs between two plans: parts, risks and the choices made. */
export function comparePlans(a: Plan, b: Plan): PlanDiff {
  const ca = names(a.components), cb = names(b.components);
  const ra = a.risks.map((r) => r.title), rb = b.risks.map((r) => r.title);
  const decisionChanges = a.decisions
    .map((x) => ({ title: x.title, a: x.choice, b: b.decisions.find((y) => y.id === x.id)?.choice ?? "Not needed" }))
    .filter((x) => x.a !== x.b);
  for (const y of b.decisions) if (!a.decisions.some((x) => x.id === y.id)) decisionChanges.push({ title: y.title, a: "Not needed", b: y.choice });
  return {
    onlyA: only(ca, cb), onlyB: only(cb, ca), shared: ca.filter((x) => cb.includes(x)),
    risksA: only(ra, rb), risksB: only(rb, ra), sharedRisks: ra.filter((x) => rb.includes(x)),
    decisionChanges,
  };
}
