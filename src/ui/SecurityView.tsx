import { useMemo, useState } from "react";
import type { Plan } from "../engine/plan";
import { OWASP_EDITION, buildThreatModel } from "../engine/security";
import type { Level, Mode } from "../kb/types";
import { Pill } from "./Overview";

export default function SecurityView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const tm = useMemo(() => buildThreatModel(plan), [plan]);
  const [f, setF] = useState<Level | "all">("all");
  const keep = <T extends { level: Level }>(xs: T[]) => xs.filter((x) => f === "all" || x.level === f);
  const count = (l: Level) => tm.owasp.filter((x) => x.level === l).length + tm.stride.filter((x) => x.level === l).length;
  const elements = [...new Set(keep(tm.stride).map((r) => r.element))];

  return (
    <div className="stack">
      <div className="chips" role="group" aria-label="Filter threats by level">
        {(["all", "high", "medium", "low"] as const).map((l) => (
          <button key={l} className={"chip-btn" + (f === l ? " on" : "")} aria-pressed={f === l} onClick={() => setF(l)}>
            {l === "all" ? "All" : `${l[0].toUpperCase() + l.slice(1)} ${count(l)}`}
          </button>
        ))}
      </div>
      {tm.owasp.length > 0 && (
        <section className="card">
          <h2 className="h">Threats specific to AI (OWASP Top 10 for language-model applications)</h2>
          <p className="fine">The ones that apply to your design, worst first.</p>
          <p className="note">{OWASP_EDITION}</p>
          <div className="risks">
            {keep(tm.owasp).map((t) => (
              <article key={t.id} className={"card risk " + t.level}>
                <header><Pill level={t.level} /><h3>{t.code} · {t.title}</h3></header>
                <p><strong>Why it matters.</strong> {t.why[mode]}</p>
                <p><strong>What to do.</strong> {t.fix[mode]}</p>
                {t.parts.length > 0 && <p className="fine">Related parts of your design: {t.parts.map((x) => plan.components.find((c) => c.id === x)?.name ?? x).join(", ")}.</p>}
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="card">
        <h2 className="h">Threats by part of the system (STRIDE)</h2>
        <p className="fine">STRIDE is a standard checklist: spoofing, tampering, repudiation, information disclosure, denial of service and elevation of privilege.</p>
        {elements.map((el) => (
          <div key={el} className="stride-group">
            <h3>{el}</h3>
            <div className="table-wrap">
              <table className="cmp">
                <thead><tr><th scope="col">Level</th><th scope="col">Kind</th><th scope="col">Threat</th><th scope="col">What to do</th></tr></thead>
                <tbody>
                  {keep(tm.stride).filter((r) => r.element === el).map((r, i) => (
                    <tr key={i}><td><Pill level={r.level} /></td><td>{r.kind}</td><td>{r.threat[mode]}</td><td>{r.fix[mode]}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {tm.notes.map((n, i) => <p key={i} className="note">{n[mode]}</p>)}
      </section>
    </div>
  );
}
