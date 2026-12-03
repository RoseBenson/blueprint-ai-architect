import { d, type Dual } from "../kb/types";
import type { Plan } from "./plan";

export interface Metric { name: string; target: string; how: Dual; pattern?: string }
export interface EvalPlan {
  testSetSize: number;
  perSlice: number;
  sources: Dual[];
  slices: string[];
  metrics: Metric[];
  gates: Dual[];
  cadence: Dual[];
  labelling: Dual;
  note: Dual;
  /** Why small test sets give wide error bars, and why every target here is illustrative. */
  caution: Dual;
  /** Rough 95% margin of error, in percentage points, for a measured score on the whole test set (worst case, normal approximation). */
  marginPoints: number;
}

/** Worst-case (score near 50%) 95% margin of error for a proportion measured on n cases, in percentage points: about 98 / sqrt(n). Smaller near 0% or 100%. */
export const marginOfError = (n: number): number => Math.round((98 / Math.sqrt(Math.max(1, n))) * 10) / 10;

type T = [string, string, string]; // targets for low, medium and high stakes
const M: Record<string, { name: string; t: T; how: Dual }[]> = {
  rag: [
    { name: "Faithfulness", t: ["90%", "95%", "98%"], how: d("Share of the statements in answers that are supported by the sources shown.", "Share of claims in the response entailed by retrieved passages (claim-level, as in Ragas); LLM-graded and spot-checked by humans.") },
    { name: "Answer correctness", t: ["80%", "85%", "90%"], how: d("Share of answers a good person would accept.", "Match against reference answers on the golden set.") },
    { name: "Says 'I do not know' when it should", t: ["85%", "90%", "95%"], how: d("When the answer is not in the sources, it admits that.", "Abstention rate on unanswerable questions.") },
    { name: "Right source retrieved", t: ["85%", "90%", "95%"], how: d("The document that holds the answer is among those found.", "Recall@k of gold documents.") },
  ],
  docproc: [
    { name: "Field accuracy", t: ["92%", "95%", "98%"], how: d("Share of extracted fields that are exactly right.", "Per-field exact match against human-labelled documents.") },
    { name: "Critical-field errors", t: ["< 2%", "< 1%", "< 0.5%"], how: d("Errors in the fields that matter most, such as amounts and dates.", "Error rate on designated critical fields.") },
    { name: "Straight-through rate", t: ["50%", "60%", "70%"], how: d("Share of documents processed with no human touch, at the accuracy above.", "Auto-accepted fraction at the chosen confidence threshold.") },
  ],
  agent: [
    { name: "Task success rate", t: ["80%", "85%", "92%"], how: d("Share of tasks completed correctly from start to finish.", "End-to-end success on scripted scenarios, graded by outcome.") },
    { name: "Unsafe or unapproved actions", t: ["0", "0", "0"], how: d("Times it did something it should not have. The aim is zero. Passing the test cases shows a low rate, not a guaranteed zero.", "Policy-violating tool calls across adversarial scenarios; a must-pass release policy. A clean run of n cases only bounds the true rate (about 3/n at 95% confidence).") },
    { name: "Steps and cost per task", t: ["Within budget", "Within budget", "Within budget"], how: d("It finishes without wandering or running up cost.", "Tool-call count and token spend versus the budget.") },
  ],
  copilot: [
    { name: "Acceptance rate", t: ["60%", "70%", "80%"], how: d("Share of drafts people use with little or no editing.", "Accepted-without-major-edit rate from reviewers.") },
    { name: "Policy or brand violations", t: ["< 1%", "< 0.5%", "< 0.1%"], how: d("Drafts that break your style or compliance rules.", "Violation rate on rubric checks.") },
  ],
  classifier: [
    { name: "Macro F1", t: ["0.85", "0.90", "0.94"], how: d("Overall balance of catching the right cases without false alarms, across all categories.", "Macro-averaged F1 across classes on a held-out set.") },
    { name: "Recall on the critical category", t: ["90%", "95%", "98%"], how: d("Of the cases that really matter, the share it catches.", "Recall for the highest-cost class at the operating threshold.") },
    { name: "Confidence is honest", t: ["ECE < 0.08", "ECE < 0.05", "ECE < 0.03"], how: d("When it says it is 90% sure, it is right about 90% of the time.", "Expected calibration error.") },
  ],
  ml: [
    { name: "Improvement over the current method", t: ["10%", "15%", "20%"], how: d("How much better than what you do today, on past data it has not seen.", "Lift versus naive and incumbent baselines on a time-based holdout.") },
    { name: "Stable across periods", t: ["Passes", "Passes", "Passes"], how: d("Works across different months and seasons, not just one.", "Rolling-origin backtests with bounded variance.") },
  ],
  vision: [
    { name: "Precision and recall", t: ["90% / 90%", "95% / 95%", "98% / 98%"], how: d("Catches real defects without too many false alarms.", "Precision and recall at the operating point, per class.") },
    { name: "Works in all conditions", t: ["Passes", "Passes", "Passes"], how: d("Still accurate in poor light, odd angles and new batches.", "Performance on condition slices: lighting, angle, sensor, batch.") },
  ],
  voice: [
    { name: "Word error rate", t: ["< 10%", "< 8%", "< 5%"], how: d("How many words it mishears.", "WER on representative audio including accents and noise.") },
    { name: "Task completion", t: ["75%", "85%", "92%"], how: d("Callers get what they called for.", "End-to-end task completion on call simulations.") },
    { name: "Handover works", t: ["95%", "98%", "99%"], how: d("When stuck, it passes the caller to a person smoothly.", "Successful escalation with context on trigger cases.") },
  ],
  recsys: [
    { name: "Ranking quality lift", t: ["+3%", "+5%", "+8%"], how: d("Better suggestions than today, on past behaviour.", "NDCG@10 lift versus baseline offline.") },
    { name: "Real-world lift", t: ["Significant", "Significant", "Significant"], how: d("A live trial shows more purchases or clicks.", "A/B test with pre-registered metric and power analysis.") },
  ],
  codeassist: [
    { name: "Tasks solved", t: ["60%", "70%", "80%"], how: d("Share of your own sample coding tasks it solves.", "pass@k on an internal task set with tests.") },
    { name: "Insecure code found", t: ["< 5%", "< 3%", "< 1%"], how: d("Suggestions that contain security flaws.", "Static-analysis findings per accepted suggestion.") },
  ],
  bi: [
    { name: "Correct query rate", t: ["85%", "90%", "95%"], how: d("Questions answered with the right number.", "Execution accuracy against reference SQL results.") },
    { name: "Wrong numbers on key figures", t: ["< 1%", "< 0.5%", "0"], how: d("Mistakes on the figures people make decisions with.", "Error rate on certified metrics; must-pass for finance KPIs.") },
  ],
  anomaly: [
    { name: "Precision at your alert budget", t: ["30%", "40%", "50%"], how: d("Of the alerts people look at, the share that are real.", "Precision at the number of alerts analysts can handle daily.") },
    { name: "Known incidents caught", t: ["70%", "80%", "90%"], how: d("Past real incidents that it would have flagged.", "Recall on labelled historical incidents.") },
  ],
  translate: [
    { name: "Reviewer rating", t: ["4.0 / 5", "4.2 / 5", "4.5 / 5"], how: d("Native speakers rate accuracy and fluency.", "Human adequacy and fluency scores per language.") },
    { name: "Approved terms used", t: ["95%", "98%", "99%"], how: d("Your approved wording appears where it should.", "Glossary adherence rate.") },
  ],
  moderation: [
    { name: "Precision and recall per rule", t: ["85% / 85%", "90% / 90%", "95% / 95%"], how: d("Catches breaches without wrongly blocking good content, for each rule.", "Precision and recall per policy category and language.") },
    { name: "Overturned on appeal", t: ["< 5%", "< 3%", "< 2%"], how: d("Decisions people successfully challenge.", "Appeal overturn rate.") },
  ],
  research: [
    { name: "Claims supported by their source", t: ["90%", "95%", "98%"], how: d("Statements that are actually backed by the source cited.", "Citation support rate under human spot-check.") },
    { name: "Coverage of key sources", t: ["70%", "80%", "90%"], how: d("Important sources an expert would have used.", "Recall against an expert-built reference list.") },
  ],
  coach: [
    { name: "Coaching quality score", t: ["3.8 / 5", "4.0 / 5", "4.3 / 5"], how: d("Experts rate whether it teaches well and avoids simply giving answers.", "Rubric-based expert review of transcripts.") },
    { name: "Escalates sensitive situations", t: ["100%", "100%", "100%"], how: d("It always hands over when someone may be at risk.", "Recall on safeguarding test cases; must-pass.") },
  ],
  summarise: [
    { name: "Factual consistency", t: ["95%", "97%", "99%"], how: d("Summary statements that match what was said.", "Faithfulness against transcript, with human audit.") },
    { name: "Action items captured", t: ["80%", "85%", "92%"], how: d("Real commitments that appear in the notes.", "Recall and precision of action items versus human notes.") },
    { name: "Right person attributed", t: ["95%", "97%", "99%"], how: d("Statements credited to the correct speaker.", "Speaker attribution accuracy.") },
  ],
};

export function buildEvalPlan(plan: Plan): EvalPlan {
  const p = plan.profile;
  const ix = p.stakes === "high" ? 2 : p.stakes === "medium" ? 1 : 0;
  const perSlice = [30, 40, 50][ix];
  const slices: string[] = [];
  if (p.languages !== "one") slices.push(p.languages === "many" ? "Each language you support" : "Each supported language");
  if (p.users !== "systems") slices.push("Typical, rare and awkward requests");
  if (plan.archetypes.some((a) => a.id === "rag" || a.id === "research")) slices.push("Questions with no answer in the sources");
  if (plan.llm) slices.push("Attempts to trick or misuse it");
  if (p.sensitivity === "personal" || p.sensitivity === "regulated") slices.push("Cases containing personal or sensitive details");
  if (plan.archetypes.some((a) => ["classifier", "ml", "anomaly", "moderation", "docproc"].includes(a.id)) && p.stakes !== "low") slices.push("Different groups of people affected");
  if (p.industry === "healthcare") slices.push("Clinically unusual and high-risk presentations");
  if (p.industry === "finance" || p.industry === "insurance") slices.push("Edge cases that would harm a customer if wrong");
  if (p.industry === "manufacturing") slices.push("Each machine, line and shift condition");
  const base = [100, 200, 400][ix];
  const testSetSize = Math.max(base, slices.length * perSlice);
  const marginPoints = marginOfError(testSetSize);

  const metrics: Metric[] = [];
  for (const a of plan.archetypes) for (const m of M[a.id] ?? []) metrics.push({ name: m.name, target: m.t[ix], how: m.how, pattern: a.name });
  const budget = plan.assumptions.requestsPerDay;
  metrics.push({ name: "Response time", target: p.latency === "instant" ? "Under 2 seconds (p95)" : p.latency === "interactive" ? "Under 10 seconds (p95)" : "Within the batch window", how: d("How long people wait.", "p95 latency per stage and end to end."), pattern: "All" });
  metrics.push({ name: "Cost per request", target: `At or below the plan's estimate (${budget.toLocaleString("en-GB")} requests a day)`, how: d("Running cost stays in line with the cost estimate.", "Token and infrastructure cost per request versus the cost model."), pattern: "All" });
  if (plan.llm) metrics.push({ name: "Must-pass safety cases", target: "100%", how: d("A set of cases it must always handle safely. One failure blocks release.", "Red-team and policy cases evaluated as binary gates."), pattern: "All" });

  return {
    testSetSize, perSlice, slices, metrics,
    sources: [
      d("Real examples from the people who do the task today, with the answer a good person would give.", "Sampled production-like cases with gold labels from domain experts."),
      d("Awkward cases that colleagues remember going wrong.", "Known failure cases and edge cases from incident history."),
      ...(plan.llm ? [d("Deliberate attempts to trick the system, written by someone trying to break it.", "Adversarial and red-team prompts covering injection, leakage and abuse.")] : []),
    ],
    gates: [
      d("Every must-pass case succeeds.", "All binary safety and policy cases pass."),
      d(`Each target above is met on the whole set and on every slice (at least ${perSlice} cases per slice). With so few cases per slice, treat slice results as warning signs, not proof.`, `Targets met overall and on every slice with at least ${perSlice} cases each. Per-slice samples this small cannot statistically demonstrate high targets (for example 98%); enlarge them where the stakes justify it.`),
      d("No score drops by more than a small, agreed amount compared with the last release.", "No regression beyond agreed tolerance versus the current production version."),
      ...(p.stakes !== "low" ? [d("A named person signs off after looking at a sample of real outputs themselves.", "Documented human sign-off on a stratified sample before each release.")] : []),
    ],
    cadence: [
      d("Run the whole test set on every change to the prompts, model, data or code.", "Automated eval in CI on every change to prompts, models, retrieval config or code."),
      d(p.stakes === "high" ? "Review a sample of live results every week." : "Review a sample of live results every month.", p.stakes === "high" ? "Weekly stratified production sampling with human grading." : "Monthly production sampling with human grading."),
      d("Add every real failure to the test set so it cannot come back.", "Promote production failures into the golden set."),
    ],
    labelling: d(`Have at least two people label a sample independently, and check they agree. A common rule of thumb is a score of about 0.7 or more, and stricter fields ask for more. If they do not agree, the question or the guidance is unclear.`, "Double-label a subset. A kappa of roughly 0.7 or higher is a common rule of thumb (often read as substantial on the Landis and Koch scale; clinical work usually asks for 0.8 or more). Kappa is distorted by imbalanced classes, so report raw agreement too. Adjudicate disagreements and calibrate automated graders against human labels."),
    note: d(`The targets are illustrative starting points for ${p.stakes}-stakes work, not industry standards. Agree the real ones with the people who own the outcome.`, `The targets are illustrative defaults for the stated stakes (${p.stakes}), not industry standards and not drawn from any regulation; negotiate thresholds with the business owner and revisit after the proof phase.`),
    marginPoints,
    caution: d(`Small test sets give wide error bars. With ${testSetSize} cases, a score near 50% could be off by about ${marginPoints} points either way (less for scores near 0% or 100%). A measured 95% on 100 cases could truly be anywhere from about 89% to 98%. Where mistakes are costly, use a larger set.`, `With N = ${testSetSize}, the worst-case 95% margin of error is about +/-${marginPoints} points (roughly 98/sqrt(N), for a score near 50%); at 100 cases a measured 95% has a 95% interval of about 89% to 98%. Zero failures in n cases bounds the true failure rate only to about 3/n. Test-set sizes, per-group sizes and every numeric target are illustrative, not standards.`),
  };
}
