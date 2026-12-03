import { useMemo } from "react";
import { money } from "../engine/format";
import type { Plan } from "../engine/plan";
import { RAMP_MONTHS, computeValue, defaultValueInputs, type ValueInputs } from "../engine/value";
import { VALUE_READING } from "../kb/caution";
import { industryById } from "../kb/industries";
import type { Mode } from "../kb/types";
import { store, useStore } from "../store";
import { Num } from "./CostView";

const signed = (n: number) => (n < 0 ? "-" : "") + money(Math.abs(n));

/** Cumulative net position over three years, with the break-even point marked. */
function Curve({ values, launch }: { values: number[]; launch: number }) {
  const W = 640, H = 200, P = 34;
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const x = (i: number) => P + (i / (values.length - 1)) * (W - P - 10);
  const y = (v: number) => 12 + (1 - (v - lo) / span) * (H - 36);
  const path = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const cross = values.findIndex((v) => v >= 0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={cross >= 0 ? `Cumulative net position turns positive in month ${cross + 1}` : "Cumulative net position stays below zero over three years"} className="curve">
      <line x1={P} x2={W - 10} y1={y(0)} y2={y(0)} stroke="#38557a" strokeDasharray="4 4" />
      {launch < values.length && <><line x1={x(launch - 1)} x2={x(launch - 1)} y1={12} y2={H - 24} stroke="#38557a" strokeDasharray="2 4" /><text x={x(launch - 1) + 6} y={22} fill="#8fa5c2" fontSize="11">Goes live, month {launch}</text></>}
      <path d={path} fill="none" stroke={values[values.length - 1] >= 0 ? "#34d399" : "#f87171"} strokeWidth="2.5" />
      {cross >= 0 && <><circle cx={x(cross)} cy={y(values[cross])} r="5" fill="#34d399" /><text x={x(cross) + 8} y={y(0) - 8} fill="#a7f3d0" fontSize="12">Pays back in month {cross + 1}</text></>}
      {[0, 11, 23, 35].map((i) => <text key={i} x={x(i)} y={H - 8} fill="#8fa5c2" fontSize="11" textAnchor="middle">Month {i + 1}</text>)}
      <text x={4} y={y(hi) + 4} fill="#8fa5c2" fontSize="11">{signed(hi)}</text>
      {lo < 0 && <text x={4} y={y(lo) + 4} fill="#8fa5c2" fontSize="11">{signed(lo)}</text>}
    </svg>
  );
}

export default function ValueView({ plan, mode }: { plan: Plan; mode: Mode }) {
  const s = useStore();
  const defaults = useMemo(() => defaultValueInputs(plan), [plan]);
  const v: ValueInputs = { ...defaults, ...s.extras.value };
  const r = useMemo(() => computeValue(plan, v), [plan, s.extras.value, defaults]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<ValueInputs>) => store.setValue({ ...s.extras.value, ...patch });
  const ind = industryById(plan.profile.industry);
  const edited = Object.keys(s.extras.value).length > 0;
  const good = r.netMonthly > 0;

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile"><span className="k">Benefit per month</span><strong>{money(r.monthlyBenefit)}</strong><small>{Math.round(r.hoursSaved).toLocaleString()} hours of time{r.errorValue + r.otherValue > 0 ? " plus other benefits" : ""}</small></div>
        <div className="tile"><span className="k">Net per month</span><strong className={good ? "pos" : "neg"}>{signed(r.netMonthly)}</strong><small>After {money(r.running)} running cost</small></div>
        <div className="tile"><span className="k">Pays back in</span><strong>{r.payback === null ? "Not yet" : `${r.payback} months`}</strong><small>Months from the start. Build cost {money(r.build)}</small></div>
        <div className="tile"><span className="k">Three-year net</span><strong className={r.threeYearNet > 0 ? "pos" : "neg"}>{signed(r.threeYearNet)}</strong><small>{r.roi3 > 0 ? `${Math.round(r.roi3 * 100)}% return on total spend` : "Below break-even"}</small></div>
      </section>

      {r.lossDriven && (
        <p className="card note"><strong>This kind of system usually pays back through avoided losses or extra sales, not saved time.</strong> {ind.outcomes.slice(0, 2).map((o) => o[mode]).join("; ")}. Enter your own figures for mistakes avoided and extra income below. Until you do, the benefit shown is small.</p>
      )}
      {!good && !r.lossDriven && <p className="card note">On these assumptions the system does not pay for itself. That can be a useful answer: try a narrower scope, a higher-value task, or check that the time-saving figures are realistic.</p>}

      <section className="card">
        <h2 className="h">Cash position over three years</h2>
        <Curve values={r.curve} launch={r.launchMonth} />
        <p className="fine">Running total of benefit minus build and running cost. The build comes first, then benefits build up over about {RAMP_MONTHS} months after launch.{r.breakEvenAdoption !== null && ` The running cost is covered once about ${r.breakEvenAdoption}% of people use it.`}</p>
      </section>

      <section className="card">
        <h2 className="h">Three scenarios</h2>
        <div className="table-wrap">
          <table className="cmp">
            <thead><tr><th scope="col" /><th scope="col">Cautious</th><th scope="col">Likely</th><th scope="col">Optimistic</th></tr></thead>
            <tbody>
              <tr><th scope="row">Benefit per month</th>{r.scenarios.map((x) => <td key={x.label}>{money(x.benefit)}</td>)}</tr>
              <tr><th scope="row">Running cost per month</th>{r.scenarios.map((x) => <td key={x.label}>{money(x.running)}</td>)}</tr>
              <tr><th scope="row">Net per month</th>{r.scenarios.map((x) => <td key={x.label} className={x.net > 0 ? "win" : ""}>{signed(x.net)}</td>)}</tr>
              <tr><th scope="row">Pays back (from the start)</th>{r.scenarios.map((x) => <td key={x.label}>{x.payback === null ? "Not within three years" : `month ${x.payback}`}</td>)}</tr>
              <tr><th scope="row">Net over three years</th>{r.scenarios.map((x) => <td key={x.label} className={x.threeYear > 0 ? "win" : ""}>{signed(x.threeYear)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="fine">Cautious halves the benefit and raises costs by about a third. Optimistic raises the benefit by about a third.</p>
      </section>

      <section className="card">
        <div className="between"><h2 className="h">Assumptions you can change</h2>{edited && <button className="btn quiet" onClick={() => store.setValue({})}>Reset to suggested</button>}</div>
        <p className="fine">The suggested figures are deliberately cautious guesses for a {plan.archetypes[0].name.toLowerCase()} in {ind.id === "general" ? "any sector" : ind.label.toLowerCase()}. Replace them with measurements from your own organisation.</p>
        <div className="grid2">
          <Num label="Tasks or requests per month" hint="From your volume answer" value={v.tasksPerMonth} step={500} min={0} onChange={(x) => set({ tasksPerMonth: x })} />
          <Num label="Share that would otherwise need a person" suffix="%" value={v.humanSharePct} max={100} onChange={(x) => set({ humanSharePct: x })} />
          <Num label="Minutes saved on each of those" value={v.minutesSaved} step={0.5} onChange={(x) => set({ minutesSaved: x })} />
          <Num label="Share of people who actually use it" suffix="%" value={v.adoptionPct} max={100} onChange={(x) => set({ adoptionPct: x })} />
          <Num label="Share of saved time that becomes real savings" hint="Minutes saved are rarely all banked" suffix="%" value={v.realisationPct} max={100} onChange={(x) => set({ realisationPct: x })} />
          <Num label="Cost of an hour of their time" hint={`Starting point for ${ind.id === "general" ? "most sectors" : "your sector"}`} prefix="$" value={v.hourlyCost} step={1} onChange={(x) => set({ hourlyCost: x })} />
          <Num label="Mistakes or losses avoided per month" hint="Fraud caught, rework avoided, defects stopped" value={v.errorsAvoided} step={1} onChange={(x) => set({ errorsAvoided: x })} />
          <Num label="Cost of one such mistake or loss" prefix="$" value={v.costPerError} step={10} onChange={(x) => set({ costPerError: x })} />
          <Num label="Other benefit per month" hint="Extra sales, savings or avoided fees" prefix="$" value={v.otherMonthly} step={100} onChange={(x) => set({ otherMonthly: x })} />
        </div>
        <p className="note"><strong>Time saved is not always money saved.</strong> Studies of AI assistants find modest and widely varying gains, and self-reported time savings tend to exceed measured ones. Start cautious and replace these guesses with measurements from your own pilot. Further reading: {VALUE_READING.map((x, i) => <span key={x.url}>{i > 0 && "; "}<a href={x.url} target="_blank" rel="noopener noreferrer">{x.label}</a></span>)}.</p>
        <p className="note">Typical measures for this sector: {ind.outcomes.map((o) => o[mode].toLowerCase()).join("; ")}. Benefits are estimates, not promises. Agree the measure with the business owner before the pilot and check it afterwards.</p>
      </section>
    </div>
  );
}
