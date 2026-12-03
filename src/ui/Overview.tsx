import { money, range } from "../engine/format";
import type { Plan } from "../engine/plan";
import type { Level, Mode } from "../kb/types";
import { INDUSTRIES } from "../kb/industries";
import { store } from "../store";
import { AiCritique } from "./AiPanel";

export const LEVEL_LABEL: Record<Level, string> = { high: "High", medium: "Medium", low: "Low" };
export const Pill = ({ level }: { level: Level }) => <span className={"pill " + level}>{LEVEL_LABEL[level]}</span>;

export default function Overview({ plan, mode }: { plan: Plan; mode: Mode }) {
  const sector = INDUSTRIES.find((i) => i.id === plan.profile.industry);
  const { cost } = plan;
  const highs = plan.risks.filter((r) => r.level === "high").length;
  const main = plan.archetypes[0];
  return (
    <div className="stack">
      <section className="tiles" aria-label="Headline numbers">
        <div className="tile"><span className="k">Complexity</span><strong>{LEVEL_LABEL[plan.complexity]}</strong><small>{cost.buildWeeks} person-weeks to a first release</small></div>
        <div className="tile"><span className="k">Running cost</span><strong>{money(cost.monthlyLikely)}<em>/mo</em></strong><small>Likely {range(cost.monthlyLow, cost.monthlyHigh)}</small></div>
        <div className="tile"><span className="k">First year</span><strong>{money(cost.firstYear)}</strong><small>Build plus twelve months of running</small></div>
        <div className="tile"><span className="k">High risks</span><strong>{highs}</strong><small>{plan.risks.length} risks identified in total</small></div>
      </section>

      {sector && sector.id !== "general" && (
        <p className="card sector-note"><strong>{sector.label}.</strong> {sector.blurb[mode]} This plan includes sector-specific parts and risks. The Compliance tab lists the rules that may apply, and the Value tab starts from typical measures for this sector.</p>
      )}

      <section className="card">
        <p className="eyebrow">Recommended solution</p>
        <h2 className="big-h">{main.name}{plan.archetypes.length > 1 && <span className="plus"> + {plan.archetypes.slice(1).map((a) => a.name).join(" + ")}</span>}</h2>
        <p className="lead-sm">{main.tagline[mode]}</p>
        <p>{main.summary[mode]}</p>
        {plan.archetypes.slice(1).map((a) => (
          <div key={a.id} className="sub-pattern"><strong>Also: {a.name}.</strong> {a.tagline[mode]}</div>
        ))}
        {plan.later.length > 0 && <p className="fine">Worth adding later, once the first release works: {plan.later.map((a) => a.name.toLowerCase()).join(", ")}.</p>}
        <details className="scores">
          <summary>How I scored the options</summary>
          <ul>{plan.scores.filter((x) => x.score > 0).map((x) => <li key={x.id}><span>{x.name}</span><i style={{ width: `${(x.score / plan.scores[0].score) * 100}%` }} /><b>{x.score}</b></li>)}</ul>
          <p className="fine">Scores come from how strongly your goals point at each pattern, plus small adjustments for your data and constraints.</p>
        </details>
      </section>

      {plan.flags.length > 0 && (
        <section className="card flags">
          <h2 className="h">Worth reconsidering</h2>
          <ul>{plan.flags.map((f) => <li key={f.title}><Pill level={f.level} /><div><strong>{f.title}</strong><p>{f.text[mode]}</p></div></li>)}</ul>
        </section>
      )}

      <section>
        <h2 className="h">Key decisions</h2>
        <div className="decisions">
          {plan.decisions.map((dcs) => (
            <article key={dcs.id} className="card decision">
              <p className="eyebrow">{dcs.title}</p>
              <h3>{dcs.choice}</h3>
              <p>{dcs.why[mode]}</p>
              <p className="alt"><strong>If you disagree:</strong> {dcs.alternative[mode]}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card cta-card">
        <div>
          <h2 className="h">Next</h2>
          <p>Explore the diagram, adjust the cost assumptions, then export a proposal. Questions about any of it? Ask the architect.</p>
        </div>
        <div className="row-gap">
          <button className="btn primary" onClick={() => store.setTab("architecture")}>See the architecture</button>
          <button className="btn" onClick={() => store.setTab("value")}>Build the business case</button>
          <button className="btn" onClick={() => store.setTab("document")}>Get the proposal</button>
        </div>
      </section>

      <AiCritique plan={plan} />
    </div>
  );
}
