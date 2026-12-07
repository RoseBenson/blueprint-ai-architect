import { toMermaid } from "./diagram";
import { assessCompliance } from "./compliance";
import { buildEvalPlan } from "./evalplan";
import { assessReadiness } from "./readiness";
import { CAUTION, CAUTION_TITLE, CONFIDENCE_LABEL, REVIEWED } from "../kb/caution";
import { VENDORS_NOTE } from "../kb/vendors";
import { buildThreatModel } from "./security";
import { buildSequence, toMermaidSequence } from "./sequence";
import { emptyExtras, type Extras } from "./share";
import { computeValue, defaultValueInputs } from "./value";
import { buildShortlist, hostingNote } from "./vendors";
import { VENDORS_REVIEWED } from "../kb/vendors";
import { adviseDeployment } from "./deploy";
import { DEPLOY_REVIEWED, HANDOVER_CHECKLIST, METHODS } from "../kb/deploy";
import { DEFAULT_ACCENT, darken, type Brand } from "./brand";
import { staleSentence } from "./freshness";
import { areaInfo, OUTCOMES, reviewState, STATUSES } from "./governance";
import { industryById } from "../kb/industries";
import { money, range } from "./format";
import type { Plan } from "./plan";
import { QUESTIONS, optionLabel } from "../kb/questions";
import type { Mode } from "../kb/types";

export type Block =
  | { t: "h1" | "h2" | "h3" | "p" | "note"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "diagram" }
  | { t: "code"; text: string };

const LEVEL = { high: "High", medium: "Medium", low: "Low" } as const;

function answerLabel(plan: Plan, qid: (typeof QUESTIONS)[number]["id"]): string {
  const v = plan.profile[qid];
  return Array.isArray(v) ? v.map((x) => optionLabel(qid, x)).join("; ") : optionLabel(qid, String(v));
}

/** The whole proposal as plain blocks. The wording follows the chosen audience. */
export function buildDoc(plan: Plan, mode: Mode, date = new Date(), extras: Extras = emptyExtras()): Block[] {
  const { profile: p, cost } = plan;
  const main = plan.archetypes[0];
  const b: Block[] = [];
  const ind = industryById(p.industry);
  const highRisks = plan.risks.filter((r) => r.level === "high").length;
  b.push({ t: "h1", text: p.name });
  b.push({ t: "note", text: `AI solution architecture proposal. Prepared ${date.toISOString().slice(0, 10)}. Written for ${mode === "plain" ? "business readers" : "technical readers"}.` });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.overview[mode]}` });

  b.push({ t: "h2", text: "Summary" });
  if (p.summary) b.push({ t: "p", text: p.summary });
  const also = plan.archetypes.slice(1).map((a) => a.name.toLowerCase());
  b.push({ t: "p", text: `We recommend a ${main.name.toLowerCase()}${also.length ? `, supported by ${also.join(" and ")}` : ""}. ${main.tagline[mode]}` });
  b.push({ t: "ul", items: [
    `Effort to a first production release: about ${cost.buildWeeks} person-weeks (${plan.complexity} complexity), around ${money(cost.buildCost)}.`,
    `Running cost: about ${money(cost.monthlyLikely)} a month, likely between ${money(cost.monthlyLow)} and ${money(cost.monthlyHigh)}.`,
    `First-year total: about ${money(cost.firstYear)}.`,
    highRisks === 0 ? "No high risks were identified, but every risk below still needs an owner." : `${highRisks} high ${highRisks === 1 ? "risk needs" : "risks need"} an owner before launch.`,
  ] });
  if (plan.flags.length) b.push({ t: "p", text: `Before committing, reconsider: ${plan.flags.slice(0, 3).map((f) => f.title.toLowerCase()).join("; ")}.` });

  b.push({ t: "h2", text: "What we heard" });
  b.push({ t: "table", head: ["Question", "Answer"], rows: QUESTIONS.map((q) => [q.text[mode], answerLabel(plan, q.id)]) });

  b.push({ t: "h2", text: "Recommended approach" });
  for (const a of plan.archetypes) {
    b.push({ t: "h3", text: a.name });
    b.push({ t: "p", text: a.summary[mode] });
  }
  if (plan.later.length) b.push({ t: "p", text: `Worth adding later, once the first release works: ${plan.later.map((a) => a.name.toLowerCase()).join(", ")}.` });

  b.push({ t: "h2", text: "Architecture" });
  b.push({ t: "diagram" });
  b.push({ t: "table", head: ["Part", "What it does", mode === "plain" ? "How to get it" : "Options and notes"], rows: plan.components.filter((c) => c.id !== "users").map((c) => [c.name, c.desc[mode], c.options[mode]]) });
  b.push({ t: "code", text: toMermaid(plan.components) });

  b.push({ t: "h2", text: "Key decisions" });
  for (const dcs of plan.decisions) {
    b.push({ t: "h3", text: `${dcs.title}: ${dcs.choice}` });
    b.push({ t: "p", text: dcs.why[mode] });
    b.push({ t: "p", text: `Alternative: ${dcs.alternative[mode]}` });
  }

  if (plan.flags.length) {
    b.push({ t: "h2", text: "Things to reconsider" });
    b.push({ t: "ul", items: plan.flags.map((f) => `${LEVEL[f.level]}: ${f.title}. ${f.text[mode]}`) });
  }

  b.push({ t: "h2", text: "Cost estimate" });
  b.push({ t: "table", head: ["Item", "Per month", "Notes"], rows: [...cost.lines.map((l) => [l.label, money(l.monthly), l.note[mode]]), ["Total, likely", money(cost.monthlyLikely), `Range ${range(cost.monthlyLow, cost.monthlyHigh)}`]] });
  b.push({ t: "p", text: `One-off build: about ${cost.buildWeeks} person-weeks at ${money(plan.assumptions.weeklyRate)} a week, roughly ${money(cost.buildCost)}.` });
  b.push({ t: "note", text: "These are planning estimates from stated assumptions, not quotes. Model prices are placeholders: check current supplier pricing and adjust the assumptions." });

  const val = computeValue(plan, { ...defaultValueInputs(plan), ...extras.value });
  const usd = (n: number) => money(Math.abs(n));
  b.push({ t: "h2", text: "Business case" });
  b.push({ t: "table", head: ["Measure", "Cautious", "Likely", "Optimistic"], rows: [
    ["Benefit per month", ...val.scenarios.map((s) => usd(s.benefit))],
    ["Running cost per month", ...val.scenarios.map((s) => usd(s.running))],
    ["Net per month", ...val.scenarios.map((s) => (s.net < 0 ? "-" : "") + usd(s.net))],
    ["Pays back (month, counted from the start)", ...val.scenarios.map((s) => (s.payback === null ? "Not within three years" : String(s.payback)))],
    ["Net over three years", ...val.scenarios.map((s) => (s.threeYear < 0 ? "-" : "") + usd(s.threeYear))],
  ] });
  b.push({ t: "note", text: val.lossDriven ? "This kind of system usually pays back through avoided losses or extra sales rather than saved time. The benefit shown uses cautious defaults and should be replaced with your own figures." : "The benefit is based on editable assumptions about how many tasks it handles, how much time each saves and what that time costs. Replace the defaults with your own measurements." });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.value[mode]}` });

  b.push({ t: "h2", text: "Risks and how to handle them" });
  b.push({ t: "table", head: ["Level", "Risk", "Why it matters", "What to do"], rows: plan.risks.map((r) => [LEVEL[r.level], r.title, r.why[mode], r.fix[mode]]) });

  const comp = assessCompliance(plan);
  const tierName = { high: "High-risk", limited: "Limited-risk (transparency duties)", minimal: "Minimal-risk" }[comp.tier];
  b.push({ t: "h2", text: "Regulation and compliance" });
  b.push({ t: "p", text: `Likely EU AI Act category: ${tierName}.` });
  b.push({ t: "ul", items: comp.reasons.map((r) => `${r.certainty === "likely" ? "Likely" : "Possible"}: ${r.text[mode]}`) });
  b.push({ t: "p", text: comp.roles[mode] });
  b.push({ t: "p", text: comp.timing[mode] });
  b.push({ t: "p", text: comp.prohibited[mode] });
  b.push({ t: "table", head: ["What the category requires", "In practice"], rows: comp.obligations.map((o) => [o.title, o.text[mode]]) });
  if (comp.regs.length) {
    b.push({ t: "h3", text: `Sector rules: ${ind.label}` });
    b.push({ t: "table", head: ["Rule", "Why it applies", "What to do", "Where it applies and how well it was checked"], rows: comp.regs.map((r) => [r.name, r.scope[mode], r.actions[mode], `${r.where}. ${CONFIDENCE_LABEL[r.verified]}.${r.watch ? ` Check: ${r.watch}` : ""}`]) });
  }
  b.push({ t: "h3", text: "Frameworks and standards" });
  b.push({ t: "table", head: ["Framework", "Need", "Control", "Status in this design"], rows: comp.frameworks.flatMap((f) => f.controls.map((c) => [f.name, f.need, `${c.ref}: ${c.text[mode]}`, c.status === "design" ? "Covered by a part of the design" : c.status === "add" ? "Add the part" : "Organisational action"])) });
  b.push({ t: "h3", text: "Before launch" });
  b.push({ t: "table", head: ["Action", "Status", "What it means"], rows: comp.checklist.map((c) => [c.title, c.status === "in design" ? "In the design" : "To do", c.text[mode]]) });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.compliance[mode]} Rules last checked ${REVIEWED}.` });

  const tm = buildThreatModel(plan);
  b.push({ t: "h2", text: "Security threat model" });
  if (tm.owasp.length) b.push({ t: "table", head: ["Level", "Threat", "Why it matters", "What to do"], rows: tm.owasp.map((t) => [LEVEL[t.level], `${t.code} ${t.title}`, t.why[mode], t.fix[mode]]) });
  b.push({ t: "table", head: ["Level", "Where", "Kind", "Threat", "What to do"], rows: tm.stride.map((r) => [LEVEL[r.level], r.element, r.kind, r.threat[mode], r.fix[mode]]) });
  for (const n of tm.notes) b.push({ t: "note", text: n[mode] });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.security[mode]}` });

  const ep = buildEvalPlan(plan);
  b.push({ t: "h2", text: "Evaluation plan" });
  b.push({ t: "p", text: `Build a test set of at least ${ep.testSetSize} cases, with at least ${ep.perSlice} in each group below.` });
  b.push({ t: "ul", items: ep.slices });
  b.push({ t: "table", head: ["Measure", "Starting target", "How it is measured"], rows: ep.metrics.map((m) => [m.name, m.target, m.how[mode]]) });
  b.push({ t: "h3", text: "Release gates" });
  b.push({ t: "ul", items: ep.gates.map((g) => g[mode]) });
  b.push({ t: "ul", items: ep.cadence.map((g) => g[mode]) });
  b.push({ t: "p", text: ep.labelling[mode] });
  b.push({ t: "note", text: ep.note[mode] });
  b.push({ t: "note", text: ep.caution[mode] });

  const seq = buildSequence(plan);
  b.push({ t: "h2", text: "How one request moves through the system" });
  b.push({ t: "ol", items: seq.steps.filter((s) => s.kind !== "note").map((s) => `${seq.participants.find((x) => x.id === s.from)?.name ?? s.from} to ${seq.participants.find((x) => x.id === s.to)?.name ?? s.to}: ${s.text[mode]}`) });
  b.push({ t: "code", text: toMermaidSequence(seq, mode) });

  const short = buildShortlist(plan);
  b.push({ t: "h2", text: "Example products to evaluate" });
  b.push({ t: "p", text: hostingNote(plan)[mode] });
  b.push({ t: "table", head: ["Part", "Examples to look at"], rows: short.filter((s) => s.products.length).map((s) => [s.label, s.products.map((x) => x.name).join("; ")]) });
  b.push({ t: "note", text: `Examples only, last reviewed ${VENDORS_REVIEWED}. Products and terms change quickly: check current capabilities, pricing and data terms, and run your own test set before choosing. ${VENDORS_NOTE}` });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.build[mode]}` });

  const adv = adviseDeployment(plan);
  b.push({ t: "h2", text: "Deployment and handover" });
  b.push({ t: "p", text: adv.shape[mode] });
  b.push({ t: "p", text: `Recommended starting route: ${adv.primary.platform.name}. ${adv.primary.why[mode]}` });
  if (adv.primary.checks.length) b.push({ t: "ul", items: adv.primary.checks.map((c) => c[mode]) });
  if (adv.alternatives.length) b.push({ t: "ul", items: adv.alternatives.map((r) => `${r.platform.name}: ${r.why[mode]}`) });
  if (adv.restricted) b.push({ t: "note", text: "The answers restrict where this can run. Have security and legal confirm hosting, regions and data terms before using a shared hosting service." });
  b.push({ t: "h3", text: "Handing it over" });
  b.push({ t: "table", head: ["Method", "Use it when", "What to re-check or rebuild"], rows: METHODS.map((x) => [x.name, x.when[mode], x.loses[mode]]) });
  b.push({ t: "table", head: ["Before and after handover", "Check"], rows: HANDOVER_CHECKLIST.flatMap((g) => g.items.map((it) => [g.title, it[mode]])) });
  b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.deploy[mode]} Platform facts last checked ${DEPLOY_REVIEWED}.` });

  const ready = assessReadiness(extras.ready, plan);
  if (ready.verdict) {
    b.push({ t: "h2", text: "Readiness" });
    b.push({ t: "p", text: `${ready.verdict.title}. ${ready.verdict.text[mode]}` });
    b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.readiness[mode]}` });
    b.push({ t: "table", head: ["Area", "Score"], rows: ready.dims.map((x) => [x.label, x.pct === null ? "Not answered" : `${x.pct}%`]) });
    if (ready.actions.length) b.push({ t: "ul", items: ready.actions.map((a) => `${a.dim}: ${a.fix[mode]}`) });
  }

  const rs = reviewState(plan, extras.reviews);
  const gov = extras.gov;
  if (gov.owner || extras.reviews.length || gov.nextReview) {
    b.push({ t: "h2", text: "Governance and sign-off" });
    b.push({ t: "table", head: ["Item", "Entry"], rows: [
      ["Owner", gov.owner || "Not yet named"],
      ["Status", STATUSES.find((s) => s.id === gov.status)?.label ?? gov.status],
      ["Next review", gov.nextReview || "Not set"],
      ...(gov.notes ? [["Notes", gov.notes]] : []),
    ] });
    b.push({ t: "table", head: ["Review", "Outcome", "Reviewer", "Date", "Comment"], rows: rs.required.map((a) => {
      const r = extras.reviews.find((x) => x.area === a);
      return [areaInfo(a).label, r ? `${OUTCOMES.find((o) => o.id === r.outcome)?.label ?? r.outcome}${rs.stale.includes(a) ? " (the plan has changed since)" : ""}${rs.altered.includes(a) ? " (record edited after it was made)" : ""}` : "Not yet reviewed", r ? [r.name, r.role].filter(Boolean).join(", ") || "Unnamed" : "", r?.date ?? "", r?.comment ?? ""];
    }) });
    b.push({ t: "note", text: `${CAUTION_TITLE}. ${CAUTION.review[mode]}` });
  }

  b.push({ t: "h2", text: "Roadmap" });
  plan.roadmap.forEach((ph, i) => {
    b.push({ t: "h3", text: `${i + 1}. ${ph.name} (about ${ph.weeks} weeks)` });
    b.push({ t: "p", text: ph.goal[mode] });
    b.push({ t: "ul", items: ph.steps.map((s) => s[mode]) });
    b.push({ t: "p", text: `Done when: ${ph.exit[mode]}` });
  });

  b.push({ t: "h2", text: "How to measure success" });
  b.push({ t: "ul", items: [...new Set(plan.archetypes.flatMap((a) => a.kpis.map((k) => k[mode])))] });
  for (const a of plan.archetypes) b.push({ t: "p", text: `${a.name}: ${a.eval[mode]}` });

  b.push({ t: "h2", text: "Common pitfalls" });
  b.push({ t: "ul", items: plan.archetypes.flatMap((a) => a.pitfalls.map((x) => `${a.name}: ${x[mode]}`)) });

  b.push({ t: "h2", text: "About this document" });
  b.push({ t: "p", text: "This proposal was generated by a rule-based architecture tool from the answers above. It encodes widely used practice, but it does not know your organisation. Treat it as a well-structured starting point for discussion, validate the estimates with your suppliers, and have legal, security and compliance specialists review anything that handles personal or regulated data. It is not legal advice. Rules and product facts were last checked " + REVIEWED + "; anything that has changed since is not reflected here." });
  const stale = staleSentence(date);
  if (stale) b.push({ t: "note", text: stale });
  return b;
}

export function toMarkdown(blocks: Block[]): string {
  const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
  const out: string[] = [];
  for (const k of blocks) {
    switch (k.t) {
      case "h1": out.push(`# ${k.text}`); break;
      case "h2": out.push(`## ${k.text}`); break;
      case "h3": out.push(`### ${k.text}`); break;
      case "p": out.push(k.text); break;
      case "note": out.push(`*${k.text}*`); break;
      case "ul": out.push(k.items.map((i) => `- ${i}`).join("\n")); break;
      case "ol": out.push(k.items.map((i, n) => `${n + 1}. ${i}`).join("\n")); break;
      case "table": out.push([`| ${k.head.map(cell).join(" | ")} |`, `| ${k.head.map(() => "---").join(" | ")} |`, ...k.rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n")); break;
      case "diagram": out.push("*The architecture diagram is in the HTML export. A text version follows the component table.*"); break;
      case "code": out.push("```mermaid\n" + k.text + "\n```"); break;
    }
  }
  return out.join("\n\n") + "\n";
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A self-contained page. Opening it and choosing Print gives a clean PDF. */
export function toHtml(blocks: Block[], svg: string, title: string, brand?: Brand): string {
  const accent = brand?.accent ?? DEFAULT_ACCENT;
  const head = brand?.logo || brand?.org ? `<div class="brand">${brand.logo ? `<img src="${esc(brand.logo)}" alt="${esc(brand.org || "Logo")}">` : ""}${brand.org ? `<b>${esc(brand.org)}</b>` : ""}</div>` : "";
  const foot = brand?.org || brand?.footer ? `<p class="brandfoot">${esc([brand?.org, brand?.footer].filter(Boolean).join(" · "))}</p>` : "";
  const body = blocks.map((k) => {
    switch (k.t) {
      case "h1": return `<h1>${esc(k.text)}</h1>`;
      case "h2": return `<h2>${esc(k.text)}</h2>`;
      case "h3": return `<h3>${esc(k.text)}</h3>`;
      case "p": return `<p>${esc(k.text)}</p>`;
      case "note": return `<p class="note">${esc(k.text)}</p>`;
      case "ul": return `<ul>${k.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
      case "ol": return `<ol>${k.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>`;
      case "table": return `<table><thead><tr>${k.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${k.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      case "diagram": return `<div class="diagram">${svg}</div>`;
      case "code": return "";
    }
  }).join("\n");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
body{font:15px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#17202e;max-width:900px;margin:32px auto;padding:0 20px}
h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:30px 0 8px;padding-bottom:4px;border-bottom:2px solid ${accent};color:${darken(accent, 0.35)}}.brand{display:flex;align-items:center;gap:12px;margin-bottom:10px}.brand img{max-height:56px;max-width:220px;object-fit:contain}.brandfoot{margin-top:28px;padding-top:8px;border-top:1px solid #cdd6df;color:#5b6877;font-size:12px}h3{font-size:16px;margin:18px 0 4px}
p{margin:6px 0}.note{color:#5b6877;font-size:13px}table{border-collapse:collapse;width:100%;margin:10px 0;font-size:13px}th,td{border:1px solid #cdd6df;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eaf2f6}
ul,ol{margin:6px 0 6px 20px;padding:0}li{margin:3px 0}.diagram{margin:12px 0;overflow:auto;border:1px solid #cdd6df;border-radius:8px;background:#0b1a2b;padding:8px}.diagram svg{width:100%;height:auto;display:block}
h2,h3,tr{break-inside:avoid}@media print{body{margin:0;max-width:none}.diagram{break-inside:avoid}}
</style></head><body>\n${head}${body}\n${foot}</body></html>`;
}