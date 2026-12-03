import { useState } from "react";
import type { Plan } from "../engine/plan";
import type { Level, Mode } from "../kb/types";
import { Pill } from "./Overview";

export function RisksView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const [f, setF] = useState<Level | "all">("all");
  const list = plan.risks.filter((r) => f === "all" || r.level === f);
  const count = (l: Level) => plan.risks.filter((r) => r.level === l).length;
  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Filter risks by level">
        {(["all", "high", "medium", "low"] as const).map((l) => (
          <button key={l} className={"chip-btn" + (f === l ? " on" : "")} aria-pressed={f === l} onClick={() => setF(l)}>
            {l === "all" ? `All ${plan.risks.length}` : `${l[0].toUpperCase() + l.slice(1)} ${count(l)}`}
          </button>
        ))}
      </div>
      <p className="fine">Ranked for your answers, worst first. Give each high risk a named owner before launch.</p>
      <div className="risks">
        {list.map((r) => (
          <article key={r.id} className={"card risk " + r.level}>
            <header><Pill level={r.level} /><h3>{r.title}</h3></header>
            <p><strong>Why it matters.</strong> {r.why[mode]}</p>
            <p><strong>What to do.</strong> {r.fix[mode]}</p>
          </article>
        ))}
        {!list.length && <p className="fine">No risks at this level for your answers.</p>}
      </div>
    </div>
  );
}

export function RoadmapView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const build = plan.roadmap.slice(0, 4);
  const total = build.reduce((s, p) => s + p.weeks, 0);
  return (
    <div className="stack">
      <section className="card">
        <h2 className="h">About {total} weeks to a hardened release</h2>
        <div className="timeline" role="img" aria-label={`Timeline: ${plan.roadmap.map((p) => `${p.name} ${p.weeks} weeks`).join(", ")}`}>
          {plan.roadmap.map((p, i) => (
            <div key={p.name} className={"seg s" + i + (i === 4 ? " ongoing" : "")} style={{ flexGrow: p.weeks }}>
              <b>{p.name}</b><span>{p.weeks} wk{i === 4 ? "+" : ""}</span>
            </div>
          ))}
        </div>
        <p className="fine">Durations reflect your timeline and team. The last phase never really ends: it is the habit of keeping it good.</p>
      </section>
      <ol className="phases">
        {plan.roadmap.map((p, i) => (
          <li key={p.name} className="card phase">
            <header><span className="phase-n">{i + 1}</span><div><h3>{p.name}</h3><p className="fine">About {p.weeks} weeks</p></div></header>
            <p className="goal">{p.goal[mode]}</p>
            <ul>{p.steps.map((s, j) => <li key={j}>{s[mode]}</li>)}</ul>
            <p className="exit"><strong>Done when:</strong> {p.exit[mode]}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
