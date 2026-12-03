import type { Mode } from "../kb/types";
import { industryById } from "../kb/industries";
import { CAUTION, CAUTION_TITLE, REVIEWED } from "../kb/caution";
import { assessCompliance } from "./compliance";
import { money } from "./format";
import type { Plan } from "./plan";
import { computeValue, defaultValueInputs, type ValueInputs } from "./value";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const slide = (title: string, body: string, cls = "") => `<section class="slide ${cls}"><h2>${esc(title)}</h2>${body}</section>`;

/** A self-contained slide deck for a steering committee. Arrow keys move between slides, and Print gives one slide per page. */
export function toDeckHtml(plan: Plan, mode: Mode, svg: string, valueInputs: Partial<ValueInputs> = {}, date = new Date()): string {
  const p = plan.profile;
  const main = plan.archetypes[0];
  const val = computeValue(plan, { ...defaultValueInputs(plan), ...valueInputs });
  const comp = assessCompliance(plan);
  const ind = industryById(p.industry);
  const highs = plan.risks.filter((r) => r.level === "high");
  const tierLabel = { high: "High-risk", limited: "Limited-risk (transparency duties)", minimal: "Minimal-risk" }[comp.tier];
  const slides: string[] = [];

  slides.push(`<section class="slide title"><p class="eyebrow">AI solution proposal${p.industry !== "general" ? ` · ${esc(ind.label)}` : ""}</p><h1>${esc(p.name)}</h1>${p.summary ? `<p class="lead">${esc(p.summary)}</p>` : ""}<p class="meta">Prepared ${date.toISOString().slice(0, 10)}</p><p class="note"><b>${CAUTION_TITLE}.</b> ${esc(CAUTION.overview[mode])}</p></section>`);
  slides.push(slide("What we recommend", `<p class="lead">${esc(main.name)}${plan.archetypes.length > 1 ? `, supported by ${esc(plan.archetypes.slice(1).map((a) => a.name.toLowerCase()).join(" and "))}` : ""}.</p><p>${esc(main.tagline[mode])}</p><div class="stats"><div><b>${esc(money(plan.cost.buildCost))}</b><span>to build, about ${plan.cost.buildWeeks} person-weeks</span></div><div><b>${esc(money(plan.cost.monthlyLikely))}</b><span>a month to run</span></div><div><b>${esc(money(plan.cost.firstYear))}</b><span>first-year total</span></div></div>`));
  slides.push(slide("How it fits together", `<div class="diagram">${svg}</div>`, "wide"));
  slides.push(slide("Key decisions", `<table><tbody>${plan.decisions.slice(0, 6).map((x) => `<tr><th>${esc(x.title)}</th><td><b>${esc(x.choice)}</b><br>${esc(x.why[mode])}</td></tr>`).join("")}</tbody></table>`));
  slides.push(slide("Cost and effort", `<table><thead><tr><th>Item</th><th>Per month</th></tr></thead><tbody>${plan.cost.lines.map((l) => `<tr><td>${esc(l.label)}</td><td>${esc(money(l.monthly))}</td></tr>`).join("")}<tr><th>Total, likely</th><th>${esc(money(plan.cost.monthlyLikely))}</th></tr></tbody></table><p class="note">Planning estimates from stated assumptions, not quotes. Likely range ${esc(money(plan.cost.monthlyLow))} to ${esc(money(plan.cost.monthlyHigh))} a month.</p>`));
  slides.push(slide("The business case", `<div class="stats"><div><b>${esc(money(val.monthlyBenefit))}</b><span>benefit a month</span></div><div><b>${val.payback === null ? "Not yet" : `Month ${val.payback}`}</b><span>when it has paid back, from the start</span></div><div><b>${esc(money(val.threeYearNet))}</b><span>net over three years</span></div></div>${val.lossDriven ? "<p class=\"note\">This kind of system usually pays back through avoided losses or extra sales. These figures use cautious defaults and should be replaced with your own.</p>" : "<p class=\"note\">Based on editable assumptions. Replace the defaults with your own measurements before relying on them.</p>"}<p class="note"><b>${CAUTION_TITLE}.</b> ${esc(CAUTION.value[mode])}</p>`));
  slides.push(slide("Risks to manage", `${highs.length ? `<p>${highs.length} high ${highs.length === 1 ? "risk needs" : "risks need"} an owner before launch.</p>` : "<p>No high risks were found, but every risk needs an owner.</p>"}<table><tbody>${plan.risks.slice(0, 5).map((r) => `<tr><th>${esc(r.title)}</th><td>${esc(r.fix[mode])}</td></tr>`).join("")}</tbody></table>`));
  slides.push(slide("Regulation and compliance", `<p class="lead">Likely EU AI Act category: ${esc(tierLabel)}.</p>${li(comp.reasons.slice(0, 3).map((r) => r.text[mode]))}${ind.regs.length ? `<p><b>Sector rules to check:</b> ${esc(ind.regs.slice(0, 4).map((r) => r.name.split(" (")[0]).join("; "))}.</p>` : ""}<p class="note">${esc(comp.timing[mode])}</p><p class="note"><b>${CAUTION_TITLE}.</b> ${esc(CAUTION.compliance[mode])} Rules last checked ${esc(REVIEWED)}.</p>`));
  slides.push(slide("Roadmap", `<table><thead><tr><th>Phase</th><th>Weeks</th><th>Done when</th></tr></thead><tbody>${plan.roadmap.map((ph) => `<tr><th>${esc(ph.name)}</th><td>${ph.weeks}</td><td>${esc(ph.exit[mode])}</td></tr>`).join("")}</tbody></table>`));
  slides.push(slide("What we need from you", li([
    "Agree the first use case and one measure of success.",
    "Name an accountable owner and a group of pilot users.",
    p.sensitivity !== "public" && p.sensitivity !== "internal" ? "Confirm data access and start the privacy and security review now." : "Confirm access to the data and systems involved.",
    "Approve the discovery phase so the plan can be tested on real examples.",
  ])));

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.name)}: slides</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e6edf7;font:20px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.slide{min-height:100vh;padding:6vh 7vw;display:flex;flex-direction:column;justify-content:center;gap:14px;border-bottom:1px solid #1e2b40}
h1{font-size:3.2rem;margin:.2em 0}h2{font-size:2rem;margin:0 0 .4em;color:#7dd3fc}.lead{font-size:1.35rem}.eyebrow{text-transform:uppercase;letter-spacing:.12em;color:#7dd3fc;font-size:.8rem}.meta,.note{color:#9fb3cc;font-size:.85rem}
.stats{display:flex;gap:18px;flex-wrap:wrap;margin:10px 0}.stats div{flex:1;min-width:180px;border:1px solid #274166;border-radius:12px;padding:16px;background:#0e1b2e}.stats b{display:block;font-size:2rem;color:#fff}.stats span{color:#9fb3cc;font-size:.9rem}
table{border-collapse:collapse;width:100%;font-size:.8rem}th,td{border-bottom:1px solid #223450;padding:8px 10px;text-align:left;vertical-align:top}th{color:#bcd0e8;width:26%}thead th{color:#7dd3fc}
ul{margin:6px 0 6px 22px}li{margin:6px 0}.diagram{background:#0b1a2b;border:1px solid #223450;border-radius:10px;padding:8px}.diagram svg{width:100%;height:auto;max-height:72vh;display:block}
.hint{position:fixed;right:12px;bottom:10px;color:#6f86a3;font-size:.75rem}
@page{size:landscape;margin:0}@media print{body{background:#0b1220;-webkit-print-color-adjust:exact;print-color-adjust:exact}.slide{height:100vh;min-height:0;break-after:page;overflow:hidden}.hint{display:none}}
</style></head><body>
${slides.join("\n")}
<p class="hint">Arrow keys or Page Up/Down to move. Print to save as PDF.</p>
<script>(function(){var s=[].slice.call(document.querySelectorAll('.slide'));function cur(){var y=window.scrollY+innerHeight/2,i=0;s.forEach(function(e,n){if(e.offsetTop<=y)i=n});return i}document.addEventListener('keydown',function(e){var i=cur();if(['ArrowRight','ArrowDown','PageDown',' '].indexOf(e.key)>=0){e.preventDefault();s[Math.min(s.length-1,i+1)].scrollIntoView({behavior:'smooth'})}if(['ArrowLeft','ArrowUp','PageUp'].indexOf(e.key)>=0){e.preventDefault();s[Math.max(0,i-1)].scrollIntoView({behavior:'smooth'})}})})();</script>
</body></html>`;
}
