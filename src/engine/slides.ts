import { CAUTION, CAUTION_TITLE, REVIEWED } from "../kb/caution";
import { industryById } from "../kb/industries";
import type { Mode } from "../kb/types";
import { DEPLOY_REVIEWED } from "../kb/deploy";
import { assessCompliance } from "./compliance";
import { adviseDeployment } from "./deploy";
import { money } from "./format";
import { staleSentence } from "./freshness";
import { areaInfo, OUTCOMES, reviewState, STATUSES } from "./governance";
import type { Plan } from "./plan";
import { emptyExtras, type Extras } from "./share";
import { computeValue, defaultValueInputs, type ValueInputs } from "./value";

/** One slide, described as plain content so the HTML deck and the PowerPoint file say the same thing. */
export interface Slide {
  kind?: "title";
  title: string;
  eyebrow?: string;
  lead?: string;
  paragraphs?: string[];
  bullets?: string[];
  stats?: { value: string; label: string }[];
  /** Cells may contain a line break: the first line is shown bold. */
  table?: { head?: string[]; rows: string[][]; firstColHeader?: boolean; totalRow?: boolean };
  notes?: string[];
  diagram?: boolean;
  meta?: string;
}

export function buildSlides(plan: Plan, mode: Mode, valueInputs: Partial<ValueInputs> = {}, date = new Date(), extras: Extras = emptyExtras()): Slide[] {
  const p = plan.profile;
  const main = plan.archetypes[0];
  const val = computeValue(plan, { ...defaultValueInputs(plan), ...valueInputs });
  const comp = assessCompliance(plan);
  const ind = industryById(p.industry);
  const highs = plan.risks.filter((r) => r.level === "high");
  const tierLabel = { high: "High-risk", limited: "Limited-risk (transparency duties)", minimal: "Minimal-risk" }[comp.tier];
  const stale = staleSentence(date);
  const s: Slide[] = [];

  s.push({ kind: "title", title: p.name, eyebrow: `AI solution proposal${p.industry !== "general" ? ` · ${ind.label}` : ""}`, lead: p.summary || undefined, meta: `Prepared ${date.toISOString().slice(0, 10)}`, notes: [`${CAUTION_TITLE}. ${CAUTION.overview[mode]}`] });
  s.push({ title: "What we recommend", lead: `${main.name}${plan.archetypes.length > 1 ? `, supported by ${plan.archetypes.slice(1).map((a) => a.name.toLowerCase()).join(" and ")}` : ""}.`, paragraphs: [main.tagline[mode]], stats: [
    { value: money(plan.cost.buildCost), label: `to build, about ${plan.cost.buildWeeks} person-weeks` },
    { value: money(plan.cost.monthlyLikely), label: "a month to run" },
    { value: money(plan.cost.firstYear), label: "first-year total" },
  ] });
  s.push({ title: "How it fits together", diagram: true });
  s.push({ title: "Key decisions", table: { rows: plan.decisions.slice(0, 6).map((x) => [x.title, `${x.choice}\n${x.why[mode]}`]), firstColHeader: true } });
  s.push({ title: "Cost and effort", table: { head: ["Item", "Per month"], rows: [...plan.cost.lines.map((l) => [l.label, money(l.monthly)]), ["Total, likely", money(plan.cost.monthlyLikely)]], firstColHeader: false, totalRow: true }, notes: [`Planning estimates from stated assumptions, not quotes. Likely range ${money(plan.cost.monthlyLow)} to ${money(plan.cost.monthlyHigh)} a month.`] });
  s.push({ title: "The business case", stats: [
    { value: money(val.monthlyBenefit), label: "benefit a month" },
    { value: val.payback === null ? "Not yet" : `Month ${val.payback}`, label: "when it has paid back, from the start" },
    { value: money(val.threeYearNet), label: "net over three years" },
  ], notes: [val.lossDriven ? "This kind of system usually pays back through avoided losses or extra sales. These figures use cautious defaults and should be replaced with your own." : "Based on editable assumptions. Replace the defaults with your own measurements before relying on them.", `${CAUTION_TITLE}. ${CAUTION.value[mode]}`] });
  s.push({ title: "Risks to manage", lead: highs.length ? `${highs.length} high ${highs.length === 1 ? "risk needs" : "risks need"} an owner before launch.` : "No high risks were found, but every risk needs an owner.", table: { rows: plan.risks.slice(0, 5).map((r) => [r.title, r.fix[mode]]), firstColHeader: true } });
  s.push({ title: "Regulation and compliance", lead: `Likely EU AI Act category: ${tierLabel}.`, bullets: comp.reasons.slice(0, 3).map((r) => r.text[mode]), paragraphs: ind.regs.length ? [`Sector rules to check: ${ind.regs.slice(0, 4).map((r) => r.name.split(" (")[0]).join("; ")}.`] : undefined, notes: [comp.timing[mode], `${CAUTION_TITLE}. ${CAUTION.compliance[mode]} Rules last checked ${REVIEWED}.`] });

  const rs = reviewState(plan, extras.reviews);
  const gov = extras.gov;
  if (gov.owner || extras.reviews.length) {
    const outcome = (a: string) => { const r = extras.reviews.find((x) => x.area === a); return !r ? "Not yet reviewed" : `${OUTCOMES.find((o) => o.id === r.outcome)?.label ?? r.outcome}${rs.stale.includes(r.area) ? " (plan changed since)" : ""}${rs.altered.includes(r.area) ? " (record edited after it was made)" : ""}\n${r.name || "Unnamed"}${r.role ? `, ${r.role}` : ""}, ${r.date}`; };
    s.push({ title: "Ownership and sign-off", lead: `Owner: ${gov.owner || "not yet named"}. Status: ${STATUSES.find((x) => x.id === gov.status)?.label ?? gov.status}.${gov.nextReview ? ` Next review: ${gov.nextReview}.` : ""}`, table: { head: ["Review", "Outcome and reviewer"], rows: rs.required.map((a) => [areaInfo(a).label, outcome(a)]), firstColHeader: true }, notes: [`${CAUTION_TITLE}. ${CAUTION.review[mode]}`] });
  }
  const dep = adviseDeployment(plan);
  s.push({ title: "Where it will run", lead: `Suggested starting route: ${dep.primary.platform.name}.`, bullets: [dep.primary.why[mode], ...dep.primary.checks.map((c) => c[mode]), ...(dep.alternatives.length ? [`Other options: ${dep.alternatives.map((r) => r.platform.name).join("; ")}.`] : []), ...(dep.restricted ? ["Your answers restrict hosting: security and legal should confirm regions and data terms first."] : []), "Handover: transfer the repository, copy it into the company's organisation, or offer a template, then re-create secrets and connections."], notes: [`${CAUTION_TITLE}. ${CAUTION.deploy[mode]} Platform facts last checked ${DEPLOY_REVIEWED}.`] });
  s.push({ title: "Roadmap", table: { head: ["Phase", "Weeks", "Done when"], rows: plan.roadmap.map((ph) => [ph.name, String(ph.weeks), ph.exit[mode]]), firstColHeader: true } });
  s.push({ title: "What we need from you", bullets: [
    "Agree the first use case and one measure of success.",
    "Name an accountable owner and a group of pilot users.",
    p.sensitivity !== "public" && p.sensitivity !== "internal" ? "Confirm data access and start the privacy and security review now." : "Confirm access to the data and systems involved.",
    "Approve the discovery phase so the plan can be tested on real examples.",
  ] });
  if (stale) s[s.length - 1].notes = [stale];
  return s;
}

