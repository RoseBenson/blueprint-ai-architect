import { useMemo } from "react";
import { buildPlan } from "../engine/plan";
import { comparePlans } from "../engine/compare";
import { money } from "../engine/format";
import { useStore, type Saved } from "../store";
import { LEVEL_LABEL } from "./Overview";

const count = (p: ReturnType<typeof buildPlan>, l: "high" | "medium" | "low") => p.risks.filter((r) => r.level === l).length;

export default function Compare({ a, b, onClose }: { a: Saved; b: Saved; onClose: () => void }) {
  const { mode } = useStore();
  const pa = useMemo(() => buildPlan(a.profile, a.overrides), [a]);
  const pb = useMemo(() => buildPlan(b.profile, b.overrides), [b]);
  const diff = useMemo(() => comparePlans(pa, pb), [pa, pb]);
  const rows: { k: string; va: string; vb: string; better?: "a" | "b" | "" }[] = [
    { k: "Lead solution", va: pa.archetypes[0]?.name ?? "None", vb: pb.archetypes[0]?.name ?? "None" },
    { k: "Supporting solutions", va: pa.archetypes.slice(1).map((x) => x.name).join(", ") || "None", vb: pb.archetypes.slice(1).map((x) => x.name).join(", ") || "None" },
    { k: "Complexity", va: LEVEL_LABEL[pa.complexity], vb: LEVEL_LABEL[pb.complexity] },
    { k: "Running cost per month", va: money(pa.cost.monthlyLikely), vb: money(pb.cost.monthlyLikely), better: pa.cost.monthlyLikely === pb.cost.monthlyLikely ? "" : pa.cost.monthlyLikely < pb.cost.monthlyLikely ? "a" : "b" },
    { k: "Cost to build", va: money(pa.cost.buildCost), vb: money(pb.cost.buildCost), better: pa.cost.buildCost === pb.cost.buildCost ? "" : pa.cost.buildCost < pb.cost.buildCost ? "a" : "b" },
    { k: "First-year total", va: money(pa.cost.firstYear), vb: money(pb.cost.firstYear), better: pa.cost.firstYear === pb.cost.firstYear ? "" : pa.cost.firstYear < pb.cost.firstYear ? "a" : "b" },
    { k: "Time to first release", va: `${pa.cost.buildWeeks} person-weeks`, vb: `${pb.cost.buildWeeks} person-weeks`, better: pa.cost.buildWeeks === pb.cost.buildWeeks ? "" : pa.cost.buildWeeks < pb.cost.buildWeeks ? "a" : "b" },
    { k: "Roadmap", va: `${pa.roadmap.length} phases, ${pa.roadmap.reduce((s, x) => s + x.weeks, 0)} weeks`, vb: `${pb.roadmap.length} phases, ${pb.roadmap.reduce((s, x) => s + x.weeks, 0)} weeks` },
    { k: "High risks", va: String(count(pa, "high")), vb: String(count(pb, "high")), better: count(pa, "high") === count(pb, "high") ? "" : count(pa, "high") < count(pb, "high") ? "a" : "b" },
    { k: "Medium risks", va: String(count(pa, "medium")), vb: String(count(pb, "medium")) },
    { k: "Parts in the architecture", va: String(pa.components.length), vb: String(pb.components.length) },
  ];
  const list = (xs: string[]) => (xs.length ? <ul className="plain">{xs.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="fine">None</p>);

  return (
    <section className="stack compare" aria-label="Plan comparison">
      <header className="row-gap between">
        <div><p className="eyebrow">Comparing</p><h2>{a.name} <span className="vs">vs</span> {b.name}</h2></div>
        <button className="btn" onClick={onClose}>Close comparison</button>
      </header>
      <div className="table-wrap">
        <table className="cmp">
          <thead><tr><th scope="col"></th><th scope="col">{a.name}</th><th scope="col">{b.name}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.k}>
                <th scope="row">{r.k}</th>
                <td className={r.better === "a" ? "win" : ""}>{r.va}{r.better === "a" && <small> (lower)</small>}</td>
                <td className={r.better === "b" ? "win" : ""}>{r.vb}{r.better === "b" && <small> (lower)</small>}</td>
              </tr>
            ))}
            {diff.decisionChanges.map((x) => (
              <tr key={x.title}><th scope="row">{x.title}</th><td>{x.a}</td><td>{x.b}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid2">
        <div className="card"><h3>Only in {a.name}</h3><h4>Parts</h4>{list(diff.onlyA)}<h4>Risks</h4>{list(diff.risksA)}</div>
        <div className="card"><h3>Only in {b.name}</h3><h4>Parts</h4>{list(diff.onlyB)}<h4>Risks</h4>{list(diff.risksB)}</div>
      </div>
      <div className="card"><h3>In both</h3><p className="fine">{diff.shared.length} parts and {diff.sharedRisks.length} risks are common to both plans.{mode === "tech" ? " Shared parts: " + diff.shared.join(", ") + "." : ""}</p></div>
    </section>
  );
}
