import { DIMENSIONS, STATEMENTS, type DimId } from "../kb/readiness";
import { d, type Dual, type Level } from "../kb/types";
import type { Plan } from "./plan";

export interface DimScore { id: DimId; label: string; pct: number | null; answered: number; level: Level | null }
export interface Readiness {
  dims: DimScore[];
  overall: number | null;
  answered: number;
  total: number;
  verdict: { title: string; text: Dual; level: Level } | null;
  /** Weakest areas first, only where the score is below 60 percent. */
  actions: { dim: string; fix: Dual; why: Dual; pct: number }[];
}

const levelOf = (pct: number): Level => (pct >= 70 ? "low" : pct >= 45 ? "medium" : "high");

/** Scores the self-assessment. Unanswered statements are left out rather than counted as zero. */
export function assessReadiness(answers: Record<string, number>, plan?: Plan): Readiness {
  const valid = (id: string) => typeof answers[id] === "number" && answers[id] >= 0 && answers[id] <= 3;
  const dims: DimScore[] = DIMENSIONS.map((dm) => {
    const st = STATEMENTS.filter((s) => s.dim === dm.id);
    const got = st.filter((s) => valid(s.id));
    const pct = got.length ? Math.round((got.reduce((sum, s) => sum + answers[s.id], 0) / (got.length * 3)) * 100) : null;
    return { id: dm.id, label: dm.label, pct, answered: got.length, level: pct === null ? null : levelOf(pct) };
  });
  const scored = dims.filter((x) => x.pct !== null);
  const answered = dims.reduce((s, x) => s + x.answered, 0);
  const overall = scored.length ? Math.round(scored.reduce((s, x) => s + x.pct!, 0) / scored.length) : null;

  let verdict: Readiness["verdict"] = null;
  if (overall !== null && answered >= 6) {
    const data = dims.find((x) => x.id === "data")!.pct;
    const big = plan ? plan.complexity === "high" : false;
    if (data !== null && data < 40) verdict = { level: "high", title: "Fix the data first", text: d("The information the AI depends on is not ready. Spend the first weeks finding, cleaning and getting access to it before building anything.", "Data readiness is the binding constraint. Run a data sprint first; model work before that will not pay off.") };
    else if (overall >= 70) verdict = { level: "low", title: "Ready to start", text: d(big ? "You are well placed. Because the design is large, still begin with one narrow use case." : "You are well placed to begin. Follow the roadmap, starting with discovery.", "Readiness is good across dimensions. Proceed with the roadmap, scoping the first release tightly.") };
    else if (overall >= 45) verdict = { level: "medium", title: "Start small and close the gaps in parallel", text: d("Run a small pilot, and use the time to fix the weaker areas below. Do not roll out widely until they are improved.", "Proceed with a constrained pilot and treat the weak dimensions as workstreams with owners and dates.") };
    else verdict = { level: "high", title: "Prepare before you build", text: d("Too many foundations are missing. A short preparation phase will save you a failed project.", "Readiness is low across several dimensions. Invest in a preparation phase before committing build budget.") };
    if (big && overall < 60 && verdict.level !== "high") verdict = { ...verdict, text: d(verdict.text.plain + " The design is also large for your current readiness, so cut the first release back further.", verdict.text.tech + " The scoped design is large relative to readiness: reduce first-release scope.") };
  }
  const actions = dims
    .filter((x) => x.pct !== null && x.pct < 60)
    .sort((a, b) => a.pct! - b.pct!)
    .map((x) => { const dm = DIMENSIONS.find((y) => y.id === x.id)!; return { dim: dm.label, fix: dm.fix, why: dm.cost, pct: x.pct! }; });
  return { dims, overall, answered, total: STATEMENTS.length, verdict, actions };
}
