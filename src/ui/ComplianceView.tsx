import { useMemo, useState } from "react";
import { assessCompliance } from "../engine/compliance";
import type { Plan } from "../engine/plan";
import { industryById } from "../kb/industries";
import { CONFIDENCE_LABEL, SOURCES_NOTE } from "../kb/caution";
import type { Mode } from "../kb/types";

const TIER = {
  high: { label: "High-risk", cls: "high", blurb: "The strictest category. It brings formal duties before and after launch." },
  limited: { label: "Limited-risk", cls: "medium", blurb: "Mainly transparency duties: people must know they are dealing with AI." },
  minimal: { label: "Minimal-risk", cls: "low", blurb: "No special approvals, but general duties and good practice still apply." },
} as const;
const STATUS = { design: ["In the design", "low"], add: ["Add this part", "high"], org: ["Organisational action", "medium"] } as const;
const NEED: Record<string, string> = { likely: "Likely required", recommended: "Recommended", "if applicable": "If applicable" };

export default function ComplianceView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const c = useMemo(() => assessCompliance(plan), [plan]);
  const t = TIER[c.tier];
  const ind = industryById(plan.profile.industry);
  const [open, setOpen] = useState<string | null>(null);
  const todo = c.checklist.filter((x) => x.status === "to do").length;

  return (
    <div className="stack">
      <section className="card tier">
        <p className="eyebrow">Likely EU AI Act category</p>
        <div className="row-gap"><span className={"pill " + t.cls}>{t.label}</span><span className="fine">{t.blurb}</span></div>
        <ul className="plain">{c.reasons.map((r, i) => <li key={i}><strong>{r.certainty === "likely" ? "Likely: " : "Possible: "}</strong>{r.text[mode]}</li>)}</ul>
        <p className="fine">{c.roles[mode]}</p>
        <p className="fine timing"><strong>Dates.</strong> {c.timing[mode]}</p>
        <p className="note"><strong>Guidance only, not legal advice.</strong> The Act and national rules change and have phased application dates, so confirm the current position with your legal and compliance advisers.</p>
      </section>

      <section className="card">
        <h2 className="h">What that category requires</h2>
        <ul className="req">{c.obligations.map((o) => <li key={o.title}><strong>{o.title}</strong><span>{o.text[mode]}</span></li>)}</ul>
        <p className="fine"><strong>Banned uses.</strong> {c.prohibited[mode]}</p>
      </section>

      {c.regs.length > 0 && (
        <section className="card">
          <h2 className="h">Rules for {ind.label.toLowerCase()}</h2>
          <p className="fine">These sector rules may apply depending on your country and exactly how the system is used. Each one shows where it applies and how well we could check it. {SOURCES_NOTE}</p>
          <div className="regs">
            {c.regs.map((r) => (
              <article key={r.id} className="reg">
                <h3>{r.name}</h3>
                <p>{r.scope[mode]}</p>
                <p><strong>What to do.</strong> {r.actions[mode]}</p>
                {r.watch && <p className="watch"><strong>Check this.</strong> {r.watch}</p>}
                <div className="reg-meta"><span className="tag">Applies to: {r.where}</span><span className={"tag conf-" + r.verified}>{CONFIDENCE_LABEL[r.verified]}</span></div>
                {r.sources.length > 0 && <p className="srcs">Sources: {r.sources.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>)}</p>}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <h2 className="h">Frameworks and standards</h2>
        <p className="fine">Each control shows whether a part of your architecture already covers it.</p>
        {c.frameworks.map((f) => (
          <div key={f.id} className="fw">
            <button className="fw-head" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? null : f.id)}>
              <span><strong>{f.name}</strong><small>{f.why[mode]}</small></span>
              <span className="pill medium">{NEED[f.need]}</span>
            </button>
            {open === f.id && (
              <ul className="ctrl">
                {f.controls.map((k, i) => (
                  <li key={i}><span className={"pill " + STATUS[k.status][1]}>{STATUS[k.status][0]}</span><span><strong>{k.ref}.</strong> {k.text[mode]}</span></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="h">Before launch: {todo} things to do</h2>
        <ul className="ctrl">
          {c.checklist.map((x) => (
            <li key={x.title}><span className={"pill " + (x.status === "in design" ? "low" : "medium")}>{x.status === "in design" ? "In the design" : "To do"}</span><span><strong>{x.title}.</strong> {x.text[mode]}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
