import { useMemo } from "react";
import { assessReadiness } from "../engine/readiness";
import type { Plan } from "../engine/plan";
import { DIMENSIONS, SCALE, STATEMENTS } from "../kb/readiness";
import type { Mode } from "../kb/types";
import { store, useStore } from "../store";
import { Pill } from "./Overview";

export default function ReadinessView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const s = useStore();
  const r = useMemo(() => assessReadiness(s.extras.ready, plan), [s.extras.ready, plan]);
  const answers = s.extras.ready;

  return (
    <div className="stack">
      <section className="card">
        <div className="between"><h2 className="h">Are you ready to build this?</h2>{r.answered > 0 && <button className="btn quiet" onClick={() => store.clearReady()}>Clear answers</button>}</div>
        <p className="fine">Twelve quick statements about your organisation. Answer honestly: the point is to find the gaps early, while they are cheap to fix. {r.answered}/{r.total} answered.</p>
        {r.verdict ? (
          <div className={"verdict " + r.verdict.level}>
            <Pill level={r.verdict.level} />
            <div><strong>{r.verdict.title}</strong><p>{r.verdict.text[mode]}</p></div>
          </div>
        ) : <p className="note">Answer at least six statements to see a verdict.</p>}
      </section>

      <section className="tiles">
        {r.dims.map((x) => (
          <div key={x.id} className="tile">
            <span className="k">{x.label}</span>
            <strong>{x.pct === null ? "–" : `${x.pct}%`}</strong>
            <div className="bar" aria-hidden><i style={{ width: `${x.pct ?? 0}%` }} /></div>
          </div>
        ))}
      </section>

      {DIMENSIONS.map((dm) => (
        <section key={dm.id} className="card">
          <h3>{dm.label}</h3>
          <p className="fine">{dm.blurb[mode]}</p>
          {STATEMENTS.filter((st) => st.dim === dm.id).map((st) => (
            <fieldset key={st.id} className="stmt">
              <legend>{st.text[mode]}</legend>
              <div className="scale" role="radiogroup" aria-label={st.text[mode]}>
                {SCALE.map((o) => (
                  <button key={o.value} className={"chip-btn" + (answers[st.id] === o.value ? " on" : "")} role="radio" aria-checked={answers[st.id] === o.value}
                    onClick={() => store.setReady(st.id, answers[st.id] === o.value ? null : o.value)}>{o.label}</button>
                ))}
              </div>
            </fieldset>
          ))}
        </section>
      ))}

      {r.actions.length > 0 && (
        <section className="card">
          <h2 className="h">What to do first</h2>
          <ol className="phases-lite">
            {r.actions.map((a) => (
              <li key={a.dim}><strong>{a.dim} ({a.pct}%).</strong> {a.fix[mode]} <span className="fine">{a.why[mode]}</span></li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
