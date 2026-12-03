import type { Mode } from "../kb/types";
import { CAUTION_TITLE } from "../kb/caution";
import { DEFAULT_ACCENT, isBranded, lighten, type Brand } from "./brand";
import type { Plan } from "./plan";
import type { Extras } from "./share";
import { buildSlides, type Slide } from "./slides";
import type { ValueInputs } from "./value";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
/** A cell with a line break shows its first line in bold. */
const cell = (s: string) => { const [a, ...rest] = s.split("\n"); return rest.length ? `<b>${esc(a)}</b><br>${esc(rest.join(" "))}` : esc(a); };
const note = (s: string) => (s.startsWith(CAUTION_TITLE + ".") ? `<p class="note"><b>${CAUTION_TITLE}.</b>${esc(s.slice(CAUTION_TITLE.length + 1))}</p>` : `<p class="note">${esc(s)}</p>`);

function body(s: Slide, svg: string): string {
  let h = "";
  if (s.lead) h += `<p class="lead">${esc(s.lead)}</p>`;
  if (s.paragraphs) h += s.paragraphs.map((x) => `<p>${esc(x)}</p>`).join("");
  if (s.stats) h += `<div class="stats">${s.stats.map((x) => `<div><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join("")}</div>`;
  if (s.bullets) h += li(s.bullets);
  if (s.table) {
    const t = s.table;
    const rows = t.rows.map((r, i) => `<tr>${r.map((c, j) => (j === 0 && t.firstColHeader) || (t.totalRow && i === t.rows.length - 1) ? `<th>${cell(c)}</th>` : `<td>${cell(c)}</td>`).join("")}</tr>`).join("");
    h += `<table>${t.head ? `<thead><tr>${t.head.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead>` : ""}<tbody>${rows}</tbody></table>`;
  }
  if (s.diagram) h += `<div class="diagram">${svg}</div>`;
  if (s.notes) h += s.notes.map(note).join("");
  return h;
}

/** A self-contained slide deck for a steering committee. Arrow keys move between slides, and Print gives one slide per page. */
export function toDeckHtml(plan: Plan, mode: Mode, svg: string, valueInputs: Partial<ValueInputs> = {}, date = new Date(), brand?: Brand, extras?: Extras): string {
  const slides = buildSlides(plan, mode, valueInputs, date, extras);
  const accent = brand?.accent ?? DEFAULT_ACCENT;
  const hi = lighten(accent, 0.45);
  const branded = isBranded(brand);
  const html = slides.map((s) => s.kind === "title"
    ? `<section class="slide title">${brand?.logo ? `<img class="logo" src="${esc(brand.logo)}" alt="${esc(brand.org || "Logo")}">` : ""}<p class="eyebrow">${esc(s.eyebrow ?? "")}</p><h1>${esc(s.title)}</h1>${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ""}<p class="meta">${esc(s.meta ?? "")}${brand?.org ? ` · ${esc(brand.org)}` : ""}</p>${(s.notes ?? []).map(note).join("")}</section>`
    : `<section class="slide ${s.diagram ? "wide" : ""}"><h2>${esc(s.title)}</h2>${body(s, svg)}</section>`);
  const foot = branded && (brand?.org || brand?.footer) ? `<p class="brandfoot">${esc([brand?.org, brand?.footer].filter(Boolean).join(" · "))}</p>` : "";

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(plan.profile.name)}: slides</title><style>
*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e6edf7;font:20px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.slide{min-height:100vh;padding:6vh 7vw;display:flex;flex-direction:column;justify-content:center;gap:14px;border-bottom:1px solid #1e2b40}
h1{font-size:3.2rem;margin:.2em 0}h2{font-size:2rem;margin:0 0 .4em;color:${hi}}.lead{font-size:1.35rem}.eyebrow{text-transform:uppercase;letter-spacing:.12em;color:${hi};font-size:.8rem}.meta,.note{color:#9fb3cc;font-size:.85rem}.note b{color:#f3e2a0}
.logo{max-height:70px;max-width:260px;object-fit:contain;align-self:flex-start;margin-bottom:10px;background:#fff;border-radius:8px;padding:6px}
.stats{display:flex;gap:18px;flex-wrap:wrap;margin:10px 0}.stats div{flex:1;min-width:180px;border:1px solid #274166;border-top:3px solid ${accent};border-radius:12px;padding:16px;background:#0e1b2e}.stats b{display:block;font-size:2rem;color:#fff}.stats span{color:#9fb3cc;font-size:.9rem}
table{border-collapse:collapse;width:100%;font-size:.8rem}th,td{border-bottom:1px solid #223450;padding:8px 10px;text-align:left;vertical-align:top}th{color:#bcd0e8;width:26%}thead th{color:${hi}}
ul{margin:6px 0 6px 22px}li{margin:6px 0}.diagram{background:#0b1a2b;border:1px solid #223450;border-radius:10px;padding:8px}.diagram svg{width:100%;height:auto;max-height:72vh;display:block}
.hint{position:fixed;right:12px;bottom:10px;color:#6f86a3;font-size:.75rem}.brandfoot{position:fixed;left:14px;bottom:10px;margin:0;color:#6f86a3;font-size:.75rem}
@page{size:landscape;margin:0}@media print{body{background:#0b1220;-webkit-print-color-adjust:exact;print-color-adjust:exact}.slide{height:100vh;min-height:0;break-after:page;overflow:hidden}.hint,.brandfoot{display:none}}
</style></head><body>
${html.join("\n")}
${foot}<p class="hint">Arrow keys or Page Up/Down to move. Print to save as PDF.</p>
<script>(function(){var s=[].slice.call(document.querySelectorAll('.slide'));function cur(){var y=window.scrollY+innerHeight/2,i=0;s.forEach(function(e,n){if(e.offsetTop<=y)i=n});return i}document.addEventListener('keydown',function(e){var i=cur();if(['ArrowRight','ArrowDown','PageDown',' '].indexOf(e.key)>=0){e.preventDefault();s[Math.min(s.length-1,i+1)].scrollIntoView({behavior:'smooth'})}if(['ArrowLeft','ArrowUp','PageUp'].indexOf(e.key)>=0){e.preventDefault();s[Math.max(0,i-1)].scrollIntoView({behavior:'smooth'})}})})();</script>
</body></html>`;
}


